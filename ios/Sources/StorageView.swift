import SwiftUI
import Photos

struct StorageView: View {
    @EnvironmentObject private var analyzer: StorageAnalyzer
    @EnvironmentObject private var scanner: DuplicateScanner
    @Binding var tab: AppTab

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 14) {
                    deviceCard
                    PhotoPermissionGate {
                        if analyzer.isRunning {
                            VStack(alignment: .leading, spacing: 8) {
                                ProgressView(value: analyzer.progress).tint(Theme.accent)
                                Text(analyzer.status).font(.footnote).foregroundStyle(Theme.muted)
                            }
                            .card()
                        } else if analyzer.report == nil {
                            Button { analyzer.analyze() } label: {
                                Label("Analizar mi iPhone", systemImage: "waveform.path.ecg")
                                    .frame(maxWidth: .infinity).fontWeight(.semibold)
                            }
                            .buttonStyle(.borderedProminent)
                            .controlSize(.large)
                        }
                        if let report = analyzer.report, !analyzer.isRunning {
                            breakdown(report)
                            SectionHeader(title: "Qué puedes hacer", icon: "lightbulb")
                            ForEach(analyzer.suggestions(duplicateBytes: scanner.hasScanned ? scanner.selectedBytes : nil)) { s in
                                suggestionRow(s)
                            }
                            Button("Volver a analizar") { analyzer.analyze() }
                                .padding(.top, 4)
                        }
                    }
                    SectionHeader(title: "Más espacio fuera de Fotos", icon: "checklist")
                    ForEach(StorageTips.all) { tip in
                        TipRow(tip: tip)
                    }
                }
                .padding()
            }
            .background(Theme.bg)
            .navigationTitle("Espacio")
        }
    }

    private var deviceCard: some View {
        let device = analyzer.device
        let s: (Int64, Int64) = analyzer.report.map { ($0.total, $0.free) } ?? (device.total, device.free)
        let used = Double(max(0, s.0 - s.1)) / Double(max(1, s.0))
        return HStack(spacing: 18) {
            RingView(progress: used, color: used > 0.9 ? Theme.red : used > 0.75 ? Theme.accent : Theme.green,
                     label: "\(Int(used * 100))%", sublabel: "usado")
                .frame(width: 104, height: 104)
            VStack(alignment: .leading, spacing: 6) {
                Text(DeviceInfo.name).font(.headline)
                Text("\(Fmt.bytes(s.1)) libres").font(.title3.weight(.bold)).foregroundStyle(Theme.green)
                Text("de \(Fmt.bytes(s.0))").font(.subheadline).foregroundStyle(Theme.muted)
                if used > 0.9 {
                    Text("Con menos del 10 % libre el iPhone se vuelve lento y la cámara puede fallar.")
                        .font(.caption).foregroundStyle(Theme.red)
                }
            }
        }
        .card()
    }

    private func breakdown(_ r: StorageReport) -> some View {
        let total = Double(max(1, r.total))
        let parts = [
            UsagePart(name: "Fotos", bytes: r.photoBytes, color: Theme.blue),
            UsagePart(name: "Videos", bytes: r.videoBytes, color: Theme.accent),
            UsagePart(name: "Apps, mensajes y sistema", bytes: r.otherBytes, color: Theme.muted),
        ]
        return VStack(alignment: .leading, spacing: 10) {
            GeometryReader { geo in
                HStack(spacing: 2) {
                    ForEach(parts) { part in
                        Rectangle().fill(part.color)
                            .frame(width: max(2, geo.size.width * Double(part.bytes) / total))
                    }
                    Spacer(minLength: 0)
                }
            }
            .frame(height: 14)
            .background(Theme.cardHi)
            .clipShape(Capsule())
            ForEach(parts) { part in
                HStack {
                    Circle().fill(part.color).frame(width: 10, height: 10)
                    Text(part.name).font(.subheadline)
                    Spacer()
                    Text(Fmt.bytes(part.bytes)).font(.subheadline.weight(.semibold))
                }
            }
            Text("\(r.photoCount) fotos · \(r.videoCount) videos")
                .font(.caption).foregroundStyle(Theme.muted)
        }
        .card()
    }

    @ViewBuilder
    private func suggestionRow(_ s: Suggestion) -> some View {
        let content = HStack(alignment: .top, spacing: 12) {
            Image(systemName: s.icon)
                .font(.title3)
                .foregroundStyle(Theme.accent)
                .frame(width: 30)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(s.title).font(.subheadline.weight(.semibold))
                    Spacer()
                    if s.bytes > 0 {
                        Text(Fmt.bytes(s.bytes)).font(.subheadline.weight(.bold)).foregroundStyle(Theme.green)
                    }
                }
                Text(s.detail).font(.caption).foregroundStyle(Theme.muted)
                    .multilineTextAlignment(.leading)
            }
            if s.actionable {
                Image(systemName: "chevron.right").foregroundStyle(Theme.muted).padding(.top, 4)
            }
        }
        .card()

        switch s.action {
        case .review(let items):
            NavigationLink {
                AssetReviewView(title: s.title, items: items)
            } label: { content }
            .buttonStyle(.plain)
        case .duplicates:
            Button { tab = .duplicates } label: { content }.buttonStyle(.plain)
        case .info:
            content
        }
    }
}

private struct UsagePart: Identifiable {
    var id: String { name }
    let name: String
    let bytes: Int64
    let color: Color
}

// MARK: - Revisar y borrar una categoría

struct AssetReviewView: View {
    let title: String
    @State var items: [SizedAsset]
    @State private var selected: Set<String> = []
    @State private var confirm = false
    @State private var message: String?
    @EnvironmentObject private var analyzer: StorageAnalyzer

    private let columns = [GridItem(.adaptive(minimum: 104), spacing: 4)]

    var selectedBytes: Int64 { items.filter { selected.contains($0.id) }.reduce(0) { $0 + $1.bytes } }

    var body: some View {
        ScrollView {
            if let message {
                Text(message).font(.footnote).foregroundStyle(Theme.green).card().padding(.horizontal)
            }
            LazyVGrid(columns: columns, spacing: 4) {
                ForEach(items) { item in
                    ZStack(alignment: .topTrailing) {
                        AssetThumb(asset: item.asset, side: 120)
                            .frame(minWidth: 0, maxWidth: .infinity)
                            .aspectRatio(1, contentMode: .fit)
                            .clipped()
                            .opacity(selected.contains(item.id) ? 0.55 : 1)
                        Image(systemName: selected.contains(item.id) ? "checkmark.circle.fill" : "circle")
                            .font(.title3)
                            .foregroundStyle(selected.contains(item.id) ? Theme.red : .white)
                            .shadow(radius: 2)
                            .padding(5)
                    }
                    .overlay(alignment: .bottomLeading) {
                        Text(item.asset.mediaType == .video
                             ? "\(Fmt.duration(item.asset.duration)) · \(Fmt.bytes(item.bytes))"
                             : Fmt.bytes(item.bytes))
                            .font(.caption2.weight(.semibold))
                            .padding(.horizontal, 5).padding(.vertical, 2)
                            .background(.black.opacity(0.6))
                            .clipShape(Capsule())
                            .padding(4)
                    }
                    .onTapGesture {
                        if selected.contains(item.id) { selected.remove(item.id) } else { selected.insert(item.id) }
                    }
                }
            }
            .padding(.bottom, 90)
        }
        .background(Theme.bg)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button(selected.count == items.count ? "Ninguna" : "Todas") {
                    selected = selected.count == items.count ? [] : Set(items.map(\.id))
                }
            }
        }
        .overlay(alignment: .bottom) {
            if !selected.isEmpty {
                Button { confirm = true } label: {
                    Label("Borrar \(selected.count) · \(Fmt.bytes(selectedBytes))", systemImage: "trash")
                        .fontWeight(.semibold)
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Theme.red)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .padding()
            }
        }
        .alert("¿Borrar \(selected.count) elementos?", isPresented: $confirm) {
            Button("Borrar", role: .destructive) { Task { await deleteSelected() } }
            Button("Cancelar", role: .cancel) {}
        } message: {
            Text("Irán a \"Eliminado recientemente\". Vacía ese álbum en Fotos para liberar el espacio al momento.")
        }
    }

    private func deleteSelected() async {
        let chosen = items.filter { selected.contains($0.id) }
        let bytes = selectedBytes
        if await PhotoDeleter.delete(chosen.map(\.asset)) {
            let ids = Set(chosen.map(\.id))
            items.removeAll { ids.contains($0.id) }
            selected = []
            analyzer.remove(ids)
            message = "Listo: \(chosen.count) borrados (\(Fmt.bytes(bytes)))."
        }
    }
}

// MARK: - Consejos generales de almacenamiento

struct StorageTip: Identifiable {
    let id = UUID()
    let icon: String
    let title: String
    let steps: String
}

enum StorageTips {
    static let all: [StorageTip] = [
        StorageTip(icon: "trash.slash", title: "Vacía \"Eliminado recientemente\"",
                   steps: "Fotos › Álbumes › Eliminado recientemente › Seleccionar › Eliminar todo. Lo que borras se queda ahí 30 días ocupando espacio."),
        StorageTip(icon: "message", title: "WhatsApp",
                   steps: "WhatsApp › Ajustes › Almacenamiento y datos › Administrar almacenamiento: borra videos reenviados y archivos grandes. Desactiva \"Guardar en Fotos\" en Ajustes › Chats."),
        StorageTip(icon: "bubble.left.and.bubble.right", title: "Mensajes (iMessage)",
                   steps: "Ajustes › Apps › Mensajes › Conservar mensajes › 1 año. En Ajustes › General › Almacenamiento › Mensajes revisa \"Archivos adjuntos grandes\"."),
        StorageTip(icon: "arrow.down.app", title: "Desinstalar apps que no usas",
                   steps: "Ajustes › General › Almacenamiento del iPhone › activa \"Desinstalar apps no usadas\". Conserva tus datos y la app se reinstala al tocarla."),
        StorageTip(icon: "play.rectangle", title: "Descargas de streaming",
                   steps: "Netflix, Spotify, YouTube, Apple Music y Podcasts guardan descargas que olvidamos. Revisa la sección \"Descargas\" de cada app."),
        StorageTip(icon: "music.note", title: "Caché de TikTok e Instagram",
                   steps: "TikTok › Perfil › ☰ › Ajustes › Liberar espacio › Borrar caché. Instagram no tiene botón: desinstalar y reinstalar borra varios GB."),
        StorageTip(icon: "safari", title: "Safari",
                   steps: "Ajustes › Apps › Safari › Borrar historial y datos de sitios web. Revisa también Archivos › Descargas."),
        StorageTip(icon: "icloud", title: "Optimizar almacenamiento de Fotos",
                   steps: "Si usas Fotos en iCloud: Ajustes › Fotos › \"Optimizar almacenamiento\". Guarda versiones ligeras en el iPhone y las originales en iCloud."),
        StorageTip(icon: "camera", title: "Formato de cámara eficiente",
                   steps: "Ajustes › Cámara › Formatos › \"Alta eficiencia\" (HEIF/HEVC). Ocupa la mitad que \"Más compatible\" con la misma calidad."),
    ]
}

struct TipRow: View {
    let tip: StorageTip
    @State private var open = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button { withAnimation { open.toggle() } } label: {
                HStack {
                    Image(systemName: tip.icon).foregroundStyle(Theme.accent).frame(width: 28)
                    Text(tip.title).font(.subheadline.weight(.semibold))
                    Spacer()
                    Image(systemName: open ? "chevron.up" : "chevron.down").foregroundStyle(Theme.muted)
                }
            }
            .buttonStyle(.plain)
            if open {
                Text(tip.steps).font(.caption).foregroundStyle(Theme.muted)
            }
        }
        .card()
    }
}
