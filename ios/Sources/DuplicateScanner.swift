import SwiftUI
import Photos
import Vision

struct PhotoItem: Identifiable {
    let id: String
    let asset: PHAsset
    var bytes: Int64 = 0
    var score: Double = 0
    var reasons: [String] = []
    var selected = false   // marcada para borrar
}

struct PhotoGroup: Identifiable {
    let id = UUID()
    var exact: Bool
    var items: [PhotoItem]

    var best: PhotoItem? { items.first }
    var selectedBytes: Int64 { items.filter(\.selected).reduce(0) { $0 + $1.bytes } }
    var selectedCount: Int { items.filter(\.selected).count }
}

@MainActor
final class DuplicateScanner: ObservableObject {
    enum Scope: String, CaseIterable, Identifiable {
        case months3 = "3 meses", year = "1 año", all = "Todo"
        var id: Self { self }

        var startDate: Date? {
            switch self {
            case .months3: return Calendar.current.date(byAdding: .month, value: -3, to: Date())
            case .year: return Calendar.current.date(byAdding: .year, value: -1, to: Date())
            case .all: return nil
            }
        }
    }

    @Published var groups: [PhotoGroup] = []
    @Published var isScanning = false
    @Published var progress: Double = 0
    @Published var status = ""
    @Published var scope: Scope = .year
    @Published var sensitivity: Double = 0.5
    @Published var hasScanned = false
    @Published var lastMessage: String?

    private var task: Task<Void, Never>?
    private var token = CancelToken()

    var selectedCount: Int { groups.reduce(0) { $0 + $1.selectedCount } }
    var selectedBytes: Int64 { groups.reduce(0) { $0 + $1.selectedBytes } }

    func start() {
        guard !isScanning else { return }
        task = Task { await run() }
    }

    func cancel() {
        token.cancelled = true
        task?.cancel()
    }

    private func run() async {
        isScanning = true
        token = CancelToken()
        let token = self.token
        progress = 0
        groups = []
        lastMessage = nil
        status = "Leyendo tu fototeca…"

        let options = PHFetchOptions()
        options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
        if let start = scope.startDate {
            options.predicate = NSPredicate(format: "creationDate >= %@", start as NSDate)
        }
        let fetch = PHAsset.fetchAssets(with: .image, options: options)
        var assets: [PHAsset] = []
        assets.reserveCapacity(fetch.count)
        fetch.enumerateObjects { asset, _, _ in assets.append(asset) }

        // Sensibilidad 0 = solo casi idénticas, 1 = también parecidas
        let threshold = Float(0.22 + sensitivity * 0.38)
        let report: (Double, String) -> Void = { [weak self] value, text in
            Task { @MainActor in
                self?.progress = value
                self?.status = text
            }
        }

        let result = await Task.detached(priority: .userInitiated) {
            DuplicateEngine.findGroups(assets, threshold: threshold, token: token, progress: report)
        }.value

        if token.cancelled {
            status = "Análisis cancelado"
        } else {
            groups = result
            hasScanned = true
            let photos = result.reduce(0) { $0 + $1.items.count }
            status = result.isEmpty
                ? "No encontré fotos duplicadas en \(assets.count) fotos. ¡Tu galería está limpia!"
                : "Revisé \(assets.count) fotos: \(result.count) grupos con \(photos) fotos."
        }
        progress = 1
        isScanning = false
    }

    func toggle(group: PhotoGroup.ID, item: PhotoItem.ID) {
        guard let g = groups.firstIndex(where: { $0.id == group }),
              let i = groups[g].items.firstIndex(where: { $0.id == item }) else { return }
        groups[g].items[i].selected.toggle()
    }

    func keepAll(group: PhotoGroup.ID) {
        guard let g = groups.firstIndex(where: { $0.id == group }) else { return }
        for i in groups[g].items.indices { groups[g].items[i].selected = false }
    }

    func keepOnlyBest(group: PhotoGroup.ID) {
        guard let g = groups.firstIndex(where: { $0.id == group }) else { return }
        for i in groups[g].items.indices { groups[g].items[i].selected = i != 0 }
    }

    func deleteSelected() async {
        let assets = groups.flatMap { $0.items.filter(\.selected).map(\.asset) }
        let bytes = selectedBytes
        guard !assets.isEmpty else { return }
        if await PhotoDeleter.delete(assets) {
            let removed = Set(assets.map(\.localIdentifier))
            groups = groups.compactMap { group in
                var g = group
                g.items.removeAll { removed.contains($0.id) }
                return g.items.count > 1 ? g : nil
            }
            lastMessage = "Se borraron \(assets.count) fotos (\(Fmt.bytes(bytes))). Para liberar el espacio ya, vacía el álbum \"Eliminado recientemente\" en Fotos."
        } else {
            lastMessage = "No se borró nada."
        }
    }
}

// MARK: - Motor de búsqueda (se ejecuta fuera del hilo principal)

/// Bandera compartida para detener el análisis desde la interfaz.
final class CancelToken: @unchecked Sendable {
    var cancelled = false
}

enum DuplicateEngine {
    private struct Feature {
        let index: Int
        let date: Date
        let hash: UInt64
        let print: VNFeaturePrintObservation?
    }

    private struct UnionFind {
        var parent: [Int]
        init(_ n: Int) { parent = Array(0..<n) }
        mutating func find(_ x: Int) -> Int {
            var x = x
            while parent[x] != x {
                parent[x] = parent[parent[x]]
                x = parent[x]
            }
            return x
        }
        mutating func union(_ a: Int, _ b: Int) {
            let ra = find(a), rb = find(b)
            if ra != rb { parent[max(ra, rb)] = min(ra, rb) }
        }
    }

    /// Solo se comparan fotos tomadas con pocos minutos de diferencia (ráfagas,
    /// varias tomas de lo mismo). Las copias exactas se detectan en toda la fototeca.
    static let windowSeconds: TimeInterval = 15 * 60
    static let maxWindow = 40

    static func findGroups(_ assets: [PHAsset], threshold: Float, token: CancelToken,
                           progress: @escaping (Double, String) -> Void) -> [PhotoGroup] {
        let n = assets.count
        guard n > 1 else { return [] }
        var uf = UnionFind(n)
        var exactIndex: [String: Int] = [:]
        var hashes = [UInt64](repeating: 0, count: n)
        var window: [Feature] = []
        let batch = 24

        for start in stride(from: 0, to: n, by: batch) {
            if token.cancelled { return [] }
            let end = min(start + batch, n)
            var features = [Feature?](repeating: nil, count: end - start)
            features.withUnsafeMutableBufferPointer { pointer in
                let buffer = pointer
                DispatchQueue.concurrentPerform(iterations: end - start) { k in
                    let i = start + k
                    autoreleasepool {
                        guard let image = PhotoLoader.cgImage(assets[i], side: 300) else { return }
                        buffer[k] = Feature(index: i,
                                            date: assets[i].creationDate ?? .distantPast,
                                            hash: GrayImage.dHash(image),
                                            print: VisionTools.featurePrint(image))
                    }
                }
            }

            for case let f? in features {
                hashes[f.index] = f.hash
                // Copias exactas (misma imagen guardada dos veces, descargas repetidas…)
                let asset = assets[f.index]
                let key = "\(f.hash)-\(asset.pixelWidth)x\(asset.pixelHeight)"
                if let j = exactIndex[key] { uf.union(j, f.index) } else { exactIndex[key] = f.index }

                // Fotos parecidas tomadas casi al mismo tiempo
                window.removeAll { f.date.timeIntervalSince($0.date) > windowSeconds }
                for w in window {
                    if (w.hash ^ f.hash).nonzeroBitCount <= 4 {
                        uf.union(w.index, f.index)
                    } else if let a = w.print, let b = f.print, VisionTools.distance(a, b) < threshold {
                        uf.union(w.index, f.index)
                    }
                }
                window.append(f)
                if window.count > maxWindow { window.removeFirst(window.count - maxWindow) }
            }
            progress(Double(end) / Double(n) * 0.8, "Comparando \(end) de \(n) fotos…")
        }

        var clusters: [Int: [Int]] = [:]
        for i in 0..<n { clusters[uf.find(i), default: []].append(i) }
        let raw = clusters.values.filter { $0.count > 1 }

        var groups: [PhotoGroup] = []
        for (k, members) in raw.enumerated() {
            if token.cancelled { return [] }
            let exact = Set(members.map { hashes[$0] }).count == 1
            groups.append(score(members.map { assets[$0] }, exact: exact))
            progress(0.8 + 0.2 * Double(k + 1) / Double(max(1, raw.count)),
                     "Eligiendo la mejor foto de cada grupo (\(k + 1)/\(raw.count))…")
        }
        return groups.sorted { $0.selectedBytes > $1.selectedBytes }
    }

    // MARK: Elegir la mejor

    private struct Metrics {
        var sharp = 0.0
        var exposure = 0.0
        var face: Double?
        var pixels = 0.0
    }

    static func score(_ assets: [PHAsset], exact: Bool) -> PhotoGroup {
        var metrics: [Metrics] = []
        for asset in assets {
            var m = Metrics()
            m.pixels = Double(asset.pixelWidth * asset.pixelHeight)
            autoreleasepool {
                if let image = PhotoLoader.cgImage(asset, side: 640),
                   let gray = GrayImage(image, maxSide: 512) {
                    m.sharp = log(1 + gray.sharpness)
                    let e = gray.exposure
                    m.exposure = max(0, 1 - abs(e.mean - 0.48) * 2.2 - e.clipped * 1.5)
                    m.face = VisionTools.faceQuality(image)
                }
            }
            metrics.append(m)
        }

        func normalized(_ values: [Double]) -> [Double] {
            guard let lo = values.min(), let hi = values.max(), hi - lo > 1e-6 else {
                return values.map { _ in 1 }
            }
            return values.map { ($0 - lo) / (hi - lo) }
        }

        let sharpN = normalized(metrics.map(\.sharp))
        let expoN = normalized(metrics.map(\.exposure))
        let resN = normalized(metrics.map(\.pixels))
        let hasFaces = metrics.contains { $0.face != nil }
        let faceN = normalized(metrics.map { $0.face ?? 0 })

        var items: [PhotoItem] = []
        for (i, asset) in assets.enumerated() {
            var s = hasFaces
                ? 0.35 * sharpN[i] + 0.2 * expoN[i] + 0.35 * faceN[i] + 0.1 * resN[i]
                : 0.55 * sharpN[i] + 0.3 * expoN[i] + 0.15 * resN[i]
            if asset.isFavorite { s += 0.3 }
            if asset.hasAdjustments { s += 0.03 }
            var reasons: [String] = []
            if sharpN[i] >= 0.999 { reasons.append("la más nítida") }
            if expoN[i] >= 0.999 { reasons.append("mejor iluminada") }
            if hasFaces && faceN[i] >= 0.999 { reasons.append("mejores caras / ojos abiertos") }
            if resN[i] >= 0.999 && Set(metrics.map(\.pixels)).count > 1 { reasons.append("mayor resolución") }
            if asset.isFavorite { reasons.append("es favorita") }
            items.append(PhotoItem(id: asset.localIdentifier, asset: asset,
                                   bytes: AssetFiles.size(asset),
                                   score: min(100, s * 100), reasons: reasons))
        }
        items.sort { $0.score > $1.score }
        // Se marcan para borrar todas menos la mejor (las favoritas nunca se marcan solas)
        for i in items.indices.dropFirst() where !items[i].asset.isFavorite {
            items[i].selected = true
        }
        return PhotoGroup(exact: exact, items: items)
    }
}
