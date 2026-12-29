import SwiftUI

@main
struct OptimizadorApp: App {
    @StateObject private var access = PhotoAccess()
    @StateObject private var scanner = DuplicateScanner()
    @StateObject private var analyzer = StorageAnalyzer()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(access)
                .environmentObject(scanner)
                .environmentObject(analyzer)
                .preferredColorScheme(.dark)
                .tint(Theme.accent)
        }
    }
}

enum AppTab: Hashable { case home, duplicates, storage, camera }

struct RootView: View {
    @State private var tab: AppTab = .home

    var body: some View {
        TabView(selection: $tab) {
            HomeView(tab: $tab)
                .tabItem { Label("Inicio", systemImage: "bolt.fill") }
                .tag(AppTab.home)
            DuplicatesView()
                .tabItem { Label("Duplicadas", systemImage: "square.on.square") }
                .tag(AppTab.duplicates)
            StorageView(tab: $tab)
                .tabItem { Label("Espacio", systemImage: "internaldrive") }
                .tag(AppTab.storage)
            CameraTipsView()
                .tabItem { Label("Cámara", systemImage: "camera") }
                .tag(AppTab.camera)
        }
    }
}

struct HomeView: View {
    @Binding var tab: AppTab
    @EnvironmentObject private var scanner: DuplicateScanner
    @EnvironmentObject private var analyzer: StorageAnalyzer
    @State private var storage = DeviceInfo.storage()

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    header
                    featureCard(icon: "square.on.square", color: Theme.blue,
                                title: "Fotos duplicadas",
                                text: scanner.hasScanned
                                    ? "\(scanner.groups.count) grupos · \(Fmt.bytes(scanner.selectedBytes)) por liberar"
                                    : "Encuentra fotos repetidas y elige la mejor de cada grupo.",
                                target: .duplicates)
                    featureCard(icon: "internaldrive", color: Theme.green,
                                title: "Analizar espacio",
                                text: analyzer.report.map { "\(Fmt.bytes($0.photoBytes + $0.videoBytes)) en fotos y videos" }
                                    ?? "Descubre qué ocupa tu iPhone y cómo liberar espacio.",
                                target: .storage)
                    featureCard(icon: "camera.aperture", color: Theme.accent,
                                title: "Consejos de cámara",
                                text: "Ajustes ideales del 14 Pro Max según qué, dónde, hora, luz y clima.",
                                target: .camera)
                    privacyNote
                }
                .padding()
            }
            .background(Theme.bg)
            .navigationTitle("Optimizador")
            .onAppear { storage = DeviceInfo.storage() }
        }
    }

    private var header: some View {
        let used = Double(max(0, storage.total - storage.free)) / Double(max(1, storage.total))
        return HStack(spacing: 18) {
            RingView(progress: used, color: used > 0.9 ? Theme.red : used > 0.75 ? Theme.accent : Theme.green,
                     lineWidth: 14, label: "\(Int(used * 100))%", sublabel: "almacenamiento")
                .frame(width: 120, height: 120)
            VStack(alignment: .leading, spacing: 6) {
                Text(DeviceInfo.name).font(.title3.weight(.bold))
                Text("\(Fmt.bytes(storage.free)) libres")
                    .font(.headline).foregroundStyle(Theme.green)
                Text("de \(Fmt.bytes(storage.total))")
                    .font(.subheadline).foregroundStyle(Theme.muted)
            }
        }
        .card()
    }

    private func featureCard(icon: String, color: Color, title: String, text: String, target: AppTab) -> some View {
        Button { tab = target } label: {
            HStack(spacing: 14) {
                Image(systemName: icon)
                    .font(.title2)
                    .foregroundStyle(color)
                    .frame(width: 48, height: 48)
                    .background(color.opacity(0.15))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).font(.headline)
                    Text(text).font(.caption).foregroundStyle(Theme.muted)
                        .multilineTextAlignment(.leading)
                }
                Spacer()
                Image(systemName: "chevron.right").foregroundStyle(Theme.muted)
            }
            .card()
        }
        .buttonStyle(.plain)
    }

    private var privacyNote: some View {
        Label("Tus fotos se analizan solo dentro del iPhone. Nada se sube a internet; lo único que se consulta en línea es el clima.",
              systemImage: "lock.shield")
            .font(.caption)
            .foregroundStyle(Theme.muted)
            .padding(.horizontal, 4)
    }
}
