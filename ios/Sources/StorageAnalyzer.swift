import SwiftUI
import Photos

struct SizedAsset: Identifiable {
    var id: String { asset.localIdentifier }
    let asset: PHAsset
    let bytes: Int64
}

struct StorageReport {
    var total: Int64 = 0
    var free: Int64 = 0
    var photoCount = 0
    var photoBytes: Int64 = 0
    var videoCount = 0
    var videoBytes: Int64 = 0
    var screenshots: [SizedAsset] = []
    var bigVideos: [SizedAsset] = []          // > 200 MB
    var heavyVideos: [SizedAsset] = []        // muchos MB por minuto (4K 60 / ProRes)
    var proRAW: [SizedAsset] = []
    var burstExtras: [SizedAsset] = []
    var slowmo: [SizedAsset] = []
    var liveCount = 0
    var liveExtraBytes: Int64 = 0

    var used: Int64 { max(0, total - free) }
    var otherBytes: Int64 { max(0, used - photoBytes - videoBytes) }

    static func sum(_ items: [SizedAsset]) -> Int64 { items.reduce(0) { $0 + $1.bytes } }
}

struct Suggestion: Identifiable {
    enum Action { case duplicates, review([SizedAsset]), info }
    let id = UUID()
    let icon: String
    let title: String
    let detail: String
    let bytes: Int64
    let action: Action

    var actionable: Bool {
        if case .info = action { return false }
        return true
    }
}

@MainActor
final class StorageAnalyzer: ObservableObject {
    @Published var report: StorageReport?
    @Published var isRunning = false
    @Published var progress: Double = 0
    @Published var status = ""

    var device: (total: Int64, free: Int64) { DeviceInfo.storage() }

    func analyze() {
        guard !isRunning else { return }
        isRunning = true
        progress = 0
        status = "Midiendo tus fotos y videos…"
        let report: (Double, String) -> Void = { [weak self] value, text in
            Task { @MainActor in
                self?.progress = value
                self?.status = text
            }
        }
        Task {
            let result = await Task.detached(priority: .userInitiated) {
                StorageEngine.run(progress: report)
            }.value
            self.report = result
            self.isRunning = false
            self.status = ""
        }
    }

    func remove(_ ids: Set<String>) {
        guard var r = report else { return }
        let keep: (SizedAsset) -> Bool = { !ids.contains($0.id) }
        r.screenshots = r.screenshots.filter(keep)
        r.bigVideos = r.bigVideos.filter(keep)
        r.heavyVideos = r.heavyVideos.filter(keep)
        r.proRAW = r.proRAW.filter(keep)
        r.burstExtras = r.burstExtras.filter(keep)
        r.slowmo = r.slowmo.filter(keep)
        let storage = DeviceInfo.storage()
        r.total = storage.total
        r.free = storage.free
        report = r
    }

    func suggestions(duplicateBytes: Int64?) -> [Suggestion] {
        guard let r = report else { return [] }
        var list: [Suggestion] = []
        let shots = StorageReport.sum(r.screenshots)
        if !r.screenshots.isEmpty {
            list.append(Suggestion(icon: "rectangle.on.rectangle", title: "\(r.screenshots.count) capturas de pantalla",
                                   detail: "Casi siempre se toman para ver algo una vez. Revisa y borra las que ya no necesitas.",
                                   bytes: shots, action: .review(r.screenshots)))
        }
        if !r.bigVideos.isEmpty {
            list.append(Suggestion(icon: "film", title: "\(r.bigVideos.count) videos de más de 200 MB",
                                   detail: "Son los que más espacio ocupan. Pásalos a tu laptop, Google Drive o iCloud y bórralos del iPhone.",
                                   bytes: StorageReport.sum(r.bigVideos), action: .review(r.bigVideos)))
        }
        if !r.heavyVideos.isEmpty {
            list.append(Suggestion(icon: "speedometer", title: "\(r.heavyVideos.count) videos en 4K a 60 fps o ProRes",
                                   detail: "Ocupan 2-30 veces más por minuto. Graba en 4K a 30 fps (Ajustes › Cámara › Grabar video) salvo que de verdad necesites 60 fps.",
                                   bytes: StorageReport.sum(r.heavyVideos), action: .review(r.heavyVideos)))
        }
        if !r.proRAW.isEmpty {
            list.append(Suggestion(icon: "camera.aperture", title: "\(r.proRAW.count) fotos ProRAW",
                                   detail: "Cada foto ProRAW de 48 MP pesa ~75 MB (una normal ~3 MB). Úsalo solo si vas a editar en Lightroom; desactívalo en Ajustes › Cámara › Formatos.",
                                   bytes: StorageReport.sum(r.proRAW), action: .review(r.proRAW)))
        }
        if !r.burstExtras.isEmpty {
            list.append(Suggestion(icon: "square.stack.3d.down.right", title: "\(r.burstExtras.count) fotos ocultas de ráfagas",
                                   detail: "Al tomar una ráfaga, iOS guarda todas las fotos aunque solo veas una.",
                                   bytes: StorageReport.sum(r.burstExtras), action: .review(r.burstExtras)))
        }
        if !r.slowmo.isEmpty {
            list.append(Suggestion(icon: "slowmo", title: "\(r.slowmo.count) videos en cámara lenta",
                                   detail: "La cámara lenta graba hasta 240 cuadros por segundo y pesa mucho.",
                                   bytes: StorageReport.sum(r.slowmo), action: .review(r.slowmo)))
        }
        if r.liveCount > 50 {
            list.append(Suggestion(icon: "livephoto", title: "\(r.liveCount) Live Photos",
                                   detail: "Cada Live Photo guarda un video de 3 s junto a la foto. Desactívalo con el ícono ◎ de la cámara y en Ajustes › Cámara › Conservar configuración › Live Photo, para que no se vuelva a activar.",
                                   bytes: r.liveExtraBytes, action: .info))
        }
        if let duplicateBytes, duplicateBytes > 0 {
            list.append(Suggestion(icon: "square.on.square", title: "Fotos duplicadas y parecidas",
                                   detail: "Encontradas en la pestaña Duplicadas, listas para borrar.",
                                   bytes: duplicateBytes, action: .duplicates))
        } else {
            list.append(Suggestion(icon: "square.on.square", title: "Busca fotos duplicadas",
                                   detail: "Ráfagas y fotos repetidas suelen ocupar varios GB.",
                                   bytes: 0, action: .duplicates))
        }
        return list.sorted { $0.bytes > $1.bytes }
    }
}

enum StorageEngine {
    static func run(progress: @escaping (Double, String) -> Void) -> StorageReport {
        var r = StorageReport()
        let storage = DeviceInfo.storage()
        r.total = storage.total
        r.free = storage.free

        let options = PHFetchOptions()
        options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
        let fetch = PHAsset.fetchAssets(with: options)
        let n = fetch.count
        var bigVideos: [SizedAsset] = []

        for i in 0..<n {
            autoreleasepool {
                let asset = fetch.object(at: i)
                let resources = PHAssetResource.assetResources(for: asset)
                var bytes: Int64 = 0
                var isRaw = false
                for res in resources {
                    let size = AssetFiles.size(of: res)
                    bytes += size
                    if res.type == .pairedVideo || res.type == .fullSizePairedVideo {
                        r.liveExtraBytes += size
                    }
                    if res.uniformTypeIdentifier == "com.adobe.raw-image" { isRaw = true }
                }
                let item = SizedAsset(asset: asset, bytes: bytes)

                switch asset.mediaType {
                case .image:
                    r.photoCount += 1
                    r.photoBytes += bytes
                    if asset.mediaSubtypes.contains(.photoScreenshot) { r.screenshots.append(item) }
                    if asset.mediaSubtypes.contains(.photoLive) { r.liveCount += 1 }
                    if isRaw { r.proRAW.append(item) }
                    if asset.representsBurst, let burstID = asset.burstIdentifier {
                        let burstOptions = PHFetchOptions()
                        burstOptions.includeAllBurstAssets = true
                        let burst = PHAsset.fetchAssets(withBurstIdentifier: burstID, options: burstOptions)
                        burst.enumerateObjects { frame, _, _ in
                            let picked = frame.burstSelectionTypes.contains(.userPick)
                                || frame.burstSelectionTypes.contains(.autoPick)
                            if frame.localIdentifier != asset.localIdentifier && !picked {
                                let size = AssetFiles.size(frame)
                                r.burstExtras.append(SizedAsset(asset: frame, bytes: size))
                                r.photoBytes += size
                            }
                        }
                    }
                case .video:
                    r.videoCount += 1
                    r.videoBytes += bytes
                    if bytes > 200_000_000 { bigVideos.append(item) }
                    if asset.mediaSubtypes.contains(.videoHighFrameRate) { r.slowmo.append(item) }
                    let minutes = asset.duration / 60
                    if minutes > 0.1 && Double(bytes) / minutes > 330_000_000 { r.heavyVideos.append(item) }
                default:
                    break
                }
            }
            if i % 150 == 0 || i == n - 1 {
                progress(Double(i + 1) / Double(max(1, n)), "Revisando \(i + 1) de \(n) fotos y videos…")
            }
        }
        r.bigVideos = bigVideos.sorted { $0.bytes > $1.bytes }
        r.screenshots.sort { $0.bytes > $1.bytes }
        r.proRAW.sort { $0.bytes > $1.bytes }
        r.heavyVideos.sort { $0.bytes > $1.bytes }
        return r
    }
}
