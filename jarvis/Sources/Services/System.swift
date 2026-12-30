import SwiftUI
import EventKit
import AppIntents
#if canImport(AlarmKit)
import AlarmKit
#endif

// MARK: - Calendario del iPhone (solo lectura)

@MainActor
final class CalendarReader: ObservableObject {
    static let shared = CalendarReader()
    @Published private(set) var events: [CalendarEvent] = []
    private let ek = EKEventStore()

    var allowed: Bool { EKEventStore.authorizationStatus(for: .event) == .fullAccess }

    func request() async -> Bool {
        let ok = (try? await ek.requestFullAccessToEvents()) ?? false
        if ok { reload() }
        return ok
    }

    func reload() {
        guard allowed else { events = []; return }
        let cal = Calendar.current, start = cal.startOfDay(for: Date())
        let p = ek.predicateForEvents(withStart: cal.adding(days: -1, to: start), end: cal.adding(days: 21, to: start), calendars: nil)
        events = ek.events(matching: p).prefix(300).map {
            CalendarEvent(id: $0.eventIdentifier ?? UUID().uuidString, title: $0.title ?? "Evento", start: $0.startDate, end: $0.endDate, allDay: $0.isAllDay)
        }
    }

    func visible(_ data: AppData) -> [CalendarEvent] { data.settings.showCalendar ? events : [] }
}

// MARK: - Alarma para despertar (iOS 26 o posterior)

enum Alarms {
    static var supported: Bool {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { return true }
        #endif
        return false
    }

    private static let idsKey = "alarmas", planKey = "alarmasPlan"

    /// Días con clase o compromiso temprano, agrupados por hora.
    static func plan(_ data: AppData) -> [DayMinute: [Int]] {
        guard data.settings.wakeAlarm else { return [:] }
        var d = data
        if Agenda(data: data).onVacation(Date()) { d.classes = [] }
        let planner = SleepPlanner(data: d)
        var out: [DayMinute: [Int]] = [:]
        for wd in Week.ordered {
            let wake = planner.night(weekday: wd).wake
            if wake < data.sleep.freeDayWake { out[wake, default: []].append(wd) }
        }
        return out
    }

    /// true si quedó autorizado.
    static func request() async -> Bool {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            return (try? await AlarmManager.shared.requestAuthorization()) == .authorized
        }
        #endif
        return false
    }

    static func sync(_ data: AppData) async {
        #if canImport(AlarmKit)
        guard #available(iOS 26.0, *) else { return }
        let plan = plan(data)
        let signature = plan.sorted { $0.key < $1.key }.map { "\($0.key):\($0.value)" }.joined(separator: "|")
        let defaults = UserDefaults.standard
        guard signature != defaults.string(forKey: planKey) ?? "" else { return }
        for id in (defaults.stringArray(forKey: idsKey) ?? []).compactMap(UUID.init) { try? AlarmManager.shared.cancel(id: id) }
        defaults.set([String](), forKey: idsKey)
        guard plan.isEmpty || AlarmManager.shared.authorizationState == .authorized else { return }
        var ids: [String] = []
        for (minute, days) in plan {
            let id = UUID()
            let alert = AlarmPresentation.Alert(title: "Buenos días", stopButton: AlarmButton(text: "Ya desperté", textColor: .white, systemImageName: "sun.max.fill"))
            let attributes = AlarmAttributes<WakeMetadata>(presentation: AlarmPresentation(alert: alert), metadata: WakeMetadata(), tintColor: .cyan)
            let schedule = Alarm.Schedule.relative(.init(time: .init(hour: minute / 60, minute: minute % 60), repeats: .weekly(days.map(weekday))))
            if (try? await AlarmManager.shared.schedule(id: id, configuration: .alarm(schedule: schedule, attributes: attributes))) != nil { ids.append(id.uuidString) }
        }
        defaults.set(ids, forKey: idsKey)
        // Si alguna no se pudo programar, se vuelve a intentar en el próximo cambio.
        defaults.set(ids.count == plan.count ? signature : "pendiente", forKey: planKey)
        #endif
    }

    #if canImport(AlarmKit)
    @available(iOS 26.0, *)
    struct WakeMetadata: AlarmMetadata {}

    private static func weekday(_ n: Int) -> Locale.Weekday {
        [1: .sunday, 2: .monday, 3: .tuesday, 4: .wednesday, 5: .thursday, 6: .friday, 7: .saturday][n] ?? .monday
    }
    #endif
}

// MARK: - Siri y Atajos

struct TalkIntent: AppIntent {
    static let title: LocalizedStringResource = "Hablar con Jarvis"
    static let description = IntentDescription("Abre Jarvis ya escuchando. Ponlo en el toque posterior del iPhone para llamarlo con dos golpecitos.")
    static let openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        Router.shared.open("hablar")
        return .result()
    }
}

struct TodayIntent: AppIntent {
    static let title: LocalizedStringResource = "Qué tengo hoy"
    static let description = IntentDescription("Te dice clases, gym, entregas y recordatorios de hoy sin abrir la app.")

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        let data = Store.shared.data
        CalendarReader.shared.reload()
        return .result(dialog: "\(Agenda(data: data, events: CalendarReader.shared.visible(data)).brief(for: Date(), now: Date()))")
    }
}

struct AskIntent: AppIntent {
    static let title: LocalizedStringResource = "Pedirle algo a Jarvis"
    static let description = IntentDescription("Pregunta o pide algo: agregar tareas, gastos, recordatorios…")
    @Parameter(title: "Qué le pides", requestValueDialog: "¿Qué necesitas?") var request: String

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        let answer = await Brain.shared.ask(request)
        Store.shared.save()
        await Store.shared.syncServices()
        return .result(dialog: "\(answer.isEmpty ? "Estoy ocupado con otra cosa, dame un segundo." : answer)")
    }
}

struct JarvisShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: TalkIntent(), phrases: ["Habla con \(.applicationName)", "Hablar con \(.applicationName)", "Abre \(.applicationName) escuchando"],
                    shortTitle: "Hablar", systemImageName: "waveform")
        AppShortcut(intent: TodayIntent(), phrases: ["Qué tengo hoy en \(.applicationName)", "Mi día en \(.applicationName)", "Resumen de \(.applicationName)"],
                    shortTitle: "Qué tengo hoy", systemImageName: "sun.max")
        AppShortcut(intent: AskIntent(), phrases: ["Pídele algo a \(.applicationName)", "Pregúntale a \(.applicationName)", "Dile a \(.applicationName)"],
                    shortTitle: "Pedir algo", systemImageName: "text.bubble")
    }
}
