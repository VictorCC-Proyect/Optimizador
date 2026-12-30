import SwiftUI

@main
struct JarvisApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var store = Store.shared
    @StateObject private var router = Router.shared
    @StateObject private var brain = Brain.shared
    @StateObject private var voice = Voice.shared
    @StateObject private var calendar = CalendarReader.shared
    @StateObject private var notifications = Notifications.shared
    @Environment(\.scenePhase) private var scene

    @ViewBuilder private var root: some View {
        #if targetEnvironment(simulator)
        if let screen = Demo.screen { screen }
        else if Demo.bottom { Color.clear.overlay(alignment: .bottom) { RootView().frame(height: 1750) } }
        else { RootView() }
        #else
        RootView()
        #endif
    }

    var body: some Scene {
        WindowGroup {
            root
                .environmentObject(store).environmentObject(router).environmentObject(brain)
                .environmentObject(voice).environmentObject(calendar).environmentObject(notifications)
                .preferredColorScheme(.dark)
                .tint(Theme.accent)
                .environment(\.locale, Locale(identifier: "es_MX"))
                .onOpenURL { router.open($0) }
        }
        .onChange(of: scene) { _, phase in
            switch phase {
            case .active:
                calendar.reload()
                store.dailyBackup()
                Task { await store.syncServices() }
            case .background:
                voice.stop()
                store.save()
            default: break
            }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        Notifications.shared.setup()
        #if targetEnvironment(simulator)
        // Para las capturas automáticas: -screen tareas
        let args = ProcessInfo.processInfo.arguments
        if let i = args.firstIndex(of: "-screen"), args.indices.contains(i + 1) {
            if args[i + 1] == "ajustes" { Router.shared.showSettings = true } else { Router.shared.open(args[i + 1]) }
        }
        #endif
        return true
    }
}

struct RootView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router

    var body: some View {
        TabView(selection: $router.tab) {
            HomeView().tabItem { Label("Jarvis", systemImage: "circle.hexagongrid.fill") }.tag(AppTab.jarvis)
            SchoolView().tabItem { Label("Escuela", systemImage: "graduationcap.fill") }.tag(AppTab.escuela)
                .badge(Agenda(data: store.data).overdue(now: Date()).count)
            DayView().tabItem { Label("Mi día", systemImage: "calendar.day.timeline.left") }.tag(AppTab.dia)
            MoneyView().tabItem { Label("Dinero", systemImage: "banknote.fill") }.tag(AppTab.dinero)
        }
        .sheet(isPresented: $router.showSettings) { SettingsView() }
        .fullScreenCover(isPresented: Binding(get: { !store.data.profile.onboarded }, set: { _ in })) { OnboardingView() }
        .alert("Aviso", isPresented: Binding(get: { store.problem != nil }, set: { if !$0 { store.problem = nil } })) {
            Button("Entendido") {}
        } message: { Text(store.problem ?? "") }
    }
}

struct SettingsButton: ToolbarContent {
    @EnvironmentObject private var router: Router
    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button { router.showSettings = true } label: { Image(systemName: "gearshape") }.accessibilityLabel("Ajustes")
        }
    }
}
