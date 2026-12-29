import SwiftUI
import Photos
import Vision

// MARK: - Carga de imágenes

enum PhotoLoader {
    static let caching = PHCachingImageManager()

    /// Miniatura para mostrar en pantalla.
    static func thumbnail(_ asset: PHAsset, side: CGFloat) async -> UIImage? {
        await withCheckedContinuation { cont in
            let opts = PHImageRequestOptions()
            opts.deliveryMode = .highQualityFormat
            opts.resizeMode = .fast
            opts.isNetworkAccessAllowed = true
            caching.requestImage(for: asset, targetSize: CGSize(width: side, height: side),
                                 contentMode: .aspectFill, options: opts) { image, _ in
                cont.resume(returning: image)
            }
        }
    }

    /// Imagen para analizar (síncrona, se usa desde hilos de fondo).
    static func cgImage(_ asset: PHAsset, side: CGFloat) -> CGImage? {
        func request(_ mode: PHImageRequestOptionsDeliveryMode, network: Bool) -> CGImage? {
            let opts = PHImageRequestOptions()
            opts.isSynchronous = true
            opts.deliveryMode = mode
            opts.resizeMode = .fast
            opts.isNetworkAccessAllowed = network
            var result: CGImage?
            PHImageManager.default().requestImage(for: asset, targetSize: CGSize(width: side, height: side),
                                                  contentMode: .aspectFit, options: opts) { image, _ in
                result = image?.cgImage
            }
            return result
        }
        return request(.highQualityFormat, network: false) ?? request(.fastFormat, network: false)
    }
}

struct AssetThumb: View {
    let asset: PHAsset
    var side: CGFloat
    @State private var image: UIImage?

    var body: some View {
        ZStack {
            Theme.cardHi
            if let image {
                Image(uiImage: image).resizable().scaledToFill()
            } else {
                ProgressView()
            }
        }
        .frame(width: side, height: side)
        .clipped()
        .task(id: asset.localIdentifier) {
            image = await PhotoLoader.thumbnail(asset, side: side * 3)
        }
    }
}

// MARK: - Tamaño en disco

enum AssetFiles {
    static func size(of resource: PHAssetResource) -> Int64 {
        (resource.value(forKey: "fileSize") as? NSNumber)?.int64Value ?? 0
    }

    static func size(_ asset: PHAsset) -> Int64 {
        PHAssetResource.assetResources(for: asset).reduce(0) { $0 + size(of: $1) }
    }
}

// MARK: - Análisis de imagen

/// Imagen en escala de grises para medir nitidez y exposición.
struct GrayImage {
    let width: Int
    let height: Int
    let pixels: [UInt8]

    init?(_ image: CGImage, width w: Int, height h: Int) {
        var buffer = [UInt8](repeating: 0, count: w * h)
        let ok = buffer.withUnsafeMutableBytes { raw -> Bool in
            guard let ctx = CGContext(data: raw.baseAddress, width: w, height: h, bitsPerComponent: 8,
                                      bytesPerRow: w, space: CGColorSpaceCreateDeviceGray(),
                                      bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
            ctx.interpolationQuality = .medium
            ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
            return true
        }
        guard ok else { return nil }
        width = w
        height = h
        pixels = buffer
    }

    init?(_ image: CGImage, maxSide: Int) {
        let scale = min(1.0, Double(maxSide) / Double(max(image.width, image.height)))
        self.init(image, width: max(3, Int(Double(image.width) * scale)),
                  height: max(3, Int(Double(image.height) * scale)))
    }

    /// Varianza del laplaciano: cuanto más alta, más nítida la foto.
    var sharpness: Double {
        var sum = 0.0, sumSq = 0.0, n = 0.0
        pixels.withUnsafeBufferPointer { p in
            for y in 1..<(height - 1) {
                let row = y * width
                for x in 1..<(width - 1) {
                    let i = row + x
                    let lap = 4 * Double(p[i]) - Double(p[i - 1]) - Double(p[i + 1])
                        - Double(p[i - width]) - Double(p[i + width])
                    sum += lap
                    sumSq += lap * lap
                    n += 1
                }
            }
        }
        guard n > 0 else { return 0 }
        let mean = sum / n
        return sumSq / n - mean * mean
    }

    /// Brillo medio (0-1) y fracción de píxeles quemados o negros.
    var exposure: (mean: Double, clipped: Double) {
        var total = 0, clipped = 0
        for v in pixels {
            total += Int(v)
            if v < 6 || v > 249 { clipped += 1 }
        }
        let n = Double(max(1, pixels.count))
        return (Double(total) / n / 255.0, Double(clipped) / n)
    }

    /// Hash perceptual (dHash) de 64 bits.
    static func dHash(_ image: CGImage) -> UInt64 {
        guard let small = GrayImage(image, width: 9, height: 8) else { return 0 }
        var hash: UInt64 = 0
        var bit: UInt64 = 1
        for y in 0..<8 {
            for x in 0..<8 {
                if small.pixels[y * 9 + x] > small.pixels[y * 9 + x + 1] { hash |= bit }
                bit <<= 1
            }
        }
        return hash
    }
}

enum VisionTools {
    /// "Huella" de la imagen para comparar qué tan parecidas son dos fotos.
    static func featurePrint(_ image: CGImage) -> VNFeaturePrintObservation? {
        let request = VNGenerateImageFeaturePrintRequest()
        request.revision = VNGenerateImageFeaturePrintRequestRevision2
        let handler = VNImageRequestHandler(cgImage: image, options: [:])
        try? handler.perform([request])
        return request.results?.first
    }

    static func distance(_ a: VNFeaturePrintObservation, _ b: VNFeaturePrintObservation) -> Float {
        var d: Float = .greatestFiniteMagnitude
        try? a.computeDistance(&d, to: b)
        return d
    }

    /// Calidad de la cara (ojos abiertos, enfoque, expresión). nil si no hay caras.
    static func faceQuality(_ image: CGImage) -> Double? {
        let request = VNDetectFaceCaptureQualityRequest()
        let handler = VNImageRequestHandler(cgImage: image, options: [:])
        try? handler.perform([request])
        let values = (request.results ?? []).compactMap { $0.faceCaptureQuality }.map(Double.init)
        guard !values.isEmpty else { return nil }
        return values.reduce(0, +) / Double(values.count)
    }
}

// MARK: - Borrado

enum PhotoDeleter {
    /// Borra las fotos (iOS pide confirmación). Van a "Eliminado recientemente".
    static func delete(_ assets: [PHAsset]) async -> Bool {
        guard !assets.isEmpty else { return true }
        do {
            try await PHPhotoLibrary.shared().performChanges {
                PHAssetChangeRequest.deleteAssets(assets as NSArray)
            }
            return true
        } catch {
            return false
        }
    }
}
