import SwiftUI

enum AppTab: String, Hashable { case jarvis, escuela, dia, dinero }
enum SchoolPage: String, CaseIterable, Identifiable {
    case horario = "Horario", tareas = "Tareas", temas = "Temas", maestro = "Maestro IA"
    var id: String { rawValue }
}
enum DayPage: String, CaseIterable, Identifiable {
    case hoy = "Mi día", gym = "Gym", sueno = "Sueño", habitos = "Hábitos"
    var id: String { rawValue }
}
enum MoneyPage: String, CaseIterable, Identifiable {
    case resumen = "Resumen", movimientos = "Movimientos", metas = "Metas"
    var id: String { rawValue }
}

/// Qué pantalla está abierta. También la usan Siri, los avisos y el propio Jarvis.
@MainActor
final class Router: ObservableObject {
    static let shared = Router()
    @Published var tab: AppTab = .jarvis
    @Published var school: SchoolPage = .horario
    @Published var day: DayPage = .hoy
    @Published var money: MoneyPage = .resumen
    @Published var showSettings = false
    /// Siri o un atajo pidió abrir la app escuchando.
    @Published var wantsToListen = false
    /// Sesión del maestro que hay que abrir.
    @Published var tutorSession: UUID?
    /// Clase en vivo que hay que empezar.
    @Published var lesson: UUID?

    func open(_ section: String) {
        showSettings = false
        switch section {
        case "horario", "escuela": tab = .escuela; school = .horario
        case "tareas": tab = .escuela; school = .tareas
        case "temas": tab = .escuela; school = .temas
        case "maestro": tab = .escuela; school = .maestro
        case "dia": tab = .dia; day = .hoy
        case "gym": tab = .dia; day = .gym
        case "sueno": tab = .dia; day = .sueno
        case "habitos": tab = .dia; day = .habitos
        case "dinero": tab = .dinero; money = .resumen
        case "movimientos": tab = .dinero; money = .movimientos
        case "metas": tab = .dinero; money = .metas
        case "hablar": tab = .jarvis; wantsToListen = true
        default: tab = .jarvis
        }
    }

    /// jarvis://tareas, jarvis://hablar…
    func open(_ url: URL) { if url.scheme == "jarvis" { open(url.host() ?? "jarvis") } }
}
