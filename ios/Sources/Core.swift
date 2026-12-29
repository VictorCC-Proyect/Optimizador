import SwiftUI
import Photos

// MARK: - Colores (mismo estilo que el Optimizador de la laptop)

enum Theme {
    static let bg = Color(red: 0.043, green: 0.071, blue: 0.125)
    static let card = Color(red: 0.082, green: 0.125, blue: 0.20)
    static let cardHi = Color(red: 0.12, green: 0.17, blue: 0.26)
    static let accent = Color(red: 0.96, green: 0.62, blue: 0.04)
    static let green = Color(red: 0.13, green: 0.77, blue: 0.37)
    static let blue = Color(red: 0.23, green: 0.51, blue: 0.96)
    static let red = Color(red: 0.94, green: 0.27, blue: 0.27)
    static let muted = Color(red: 0.58, green: 0.63, blue: 0.71)
}

struct CardModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

extension View {
    func card() -> some View { modifier(CardModifier()) }
}

struct RingView: View {
    var progress: Double
    var color: Color
    var lineWidth: CGFloat = 12
    var label: String
    var sublabel: String? = nil

    var body: some View {
        ZStack {
            Circle().stroke(Theme.cardHi, lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: max(0, min(1, progress)))
                .stroke(color, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.easeOut(duration: 0.6), value: progress)
            VStack(spacing: 2) {
                Text(label).font(.system(size: 22, weight: .bold, design: .rounded))
                if let sublabel {
                    Text(sublabel).font(.caption2).foregroundStyle(Theme.muted)
                }
            }
        }
    }
}

struct SectionHeader: View {
    let title: String
    var icon: String? = nil
    var body: some View {
        HStack(spacing: 8) {
            if let icon { Image(systemName: icon).foregroundStyle(Theme.accent) }
            Text(title).font(.headline)
            Spacer()
        }
        .padding(.top, 8)
    }
}

struct Chip: View {
    let title: String
    var icon: String? = nil
    var selected: Bool
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                if let icon { Image(systemName: icon).font(.caption) }
                Text(title).font(.subheadline.weight(.medium)).lineLimit(1)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(selected ? Theme.accent : Theme.cardHi)
            .foregroundStyle(selected ? Color.black : Color.white)
            .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Formato

enum Fmt {
    static func bytes(_ b: Int64) -> String {
        ByteCountFormatter.string(fromByteCount: b, countStyle: .file)
    }

    static func duration(_ seconds: Double) -> String {
        let s = Int(seconds.rounded())
        return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60)
                         : String(format: "%d:%02d", s / 60, s % 60)
    }
}

// MARK: - Información del dispositivo

enum DeviceInfo {
    static var identifier: String {
        var info = utsname()
        uname(&info)
        let bytes = withUnsafeBytes(of: info.machine) { Array($0) }
        return String(decoding: bytes.prefix { $0 != 0 }, as: UTF8.self)
    }

    static var name: String {
        let names = [
            "iPhone15,3": "iPhone 14 Pro Max", "iPhone15,2": "iPhone 14 Pro",
            "iPhone14,8": "iPhone 14 Plus", "iPhone14,7": "iPhone 14",
            "iPhone16,2": "iPhone 15 Pro Max", "iPhone16,1": "iPhone 15 Pro",
        ]
        return names[identifier] ?? UIDevice.current.model
    }

    /// (total, libre) en bytes
    static func storage() -> (total: Int64, free: Int64) {
        let url = URL(fileURLWithPath: NSHomeDirectory())
        let keys: Set<URLResourceKey> = [.volumeTotalCapacityKey, .volumeAvailableCapacityForImportantUsageKey]
        let values = try? url.resourceValues(forKeys: keys)
        let total = Int64(values?.volumeTotalCapacity ?? 0)
        let free = values?.volumeAvailableCapacityForImportantUsage ?? 0
        return (total, free)
    }
}

// MARK: - Permiso de Fotos

@MainActor
final class PhotoAccess: ObservableObject {
    @Published var status: PHAuthorizationStatus = PHPhotoLibrary.authorizationStatus(for: .readWrite)

    var granted: Bool { status == .authorized || status == .limited }

    func request() async {
        status = await PHPhotoLibrary.requestAuthorization(for: .readWrite)
    }
}

struct PhotoPermissionGate<Content: View>: View {
    @EnvironmentObject private var access: PhotoAccess
    @ViewBuilder var content: () -> Content

    var body: some View {
        if access.granted {
            VStack(spacing: 12) {
                if access.status == .limited {
                    Label("Solo tienes acceso a algunas fotos. Para analizar toda la fototeca: Ajustes › Optimizador › Fotos › Acceso total.",
                          systemImage: "exclamationmark.triangle")
                        .font(.footnote)
                        .foregroundStyle(Theme.accent)
                        .card()
                }
                content()
            }
        } else {
            VStack(spacing: 14) {
                Image(systemName: "photo.on.rectangle.angled")
                    .font(.system(size: 44))
                    .foregroundStyle(Theme.accent)
                Text("Necesito acceso a tus fotos")
                    .font(.headline)
                Text("Todo el análisis se hace dentro de tu iPhone. Ninguna foto sale del teléfono.")
                    .font(.subheadline)
                    .foregroundStyle(Theme.muted)
                    .multilineTextAlignment(.center)
                if access.status == .notDetermined {
                    Button("Permitir acceso") { Task { await access.request() } }
                        .buttonStyle(.borderedProminent)
                } else {
                    Button("Abrir Ajustes") {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    }
                    .buttonStyle(.borderedProminent)
                }
            }
            .frame(maxWidth: .infinity)
            .card()
        }
    }
}
