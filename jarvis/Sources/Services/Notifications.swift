import SwiftUI
import UserNotifications

/// Programa los avisos que decide NotificationPlanner y atiende sus botones ("Ya la hice", "En 1 hora").
@MainActor
final class Notifications: NSObject, ObservableObject {
    static let shared = Notifications()
    @Published private(set) var status: UNAuthorizationStatus = .notDetermined

    private let center = UNUserNotificationCenter.current()
    /// Los avisos que no salen del plan (posponer, temporizador) llevan este prefijo y no se tocan al reprogramar.
    private static let keep = "libre-"

    func setup() {
        center.delegate = self
        let done = UNNotificationAction(identifier: "DONE", title: "Ya la hice", options: [], icon: UNNotificationActionIcon(systemImageName: "checkmark"))
        let doneReminder = UNNotificationAction(identifier: "DONE", title: "Listo", options: [], icon: UNNotificationActionIcon(systemImageName: "checkmark"))
        let went = UNNotificationAction(identifier: "GYM", title: "Hoy sí voy", options: [], icon: UNNotificationActionIcon(systemImageName: "figure.strengthtraining.traditional"))
        let later = UNNotificationAction(identifier: "LATER", title: "Recordar en 1 hora", options: [], icon: UNNotificationActionIcon(systemImageName: "clock"))
        center.setNotificationCategories([
            UNNotificationCategory(identifier: "TASK", actions: [done, later], intentIdentifiers: []),
            UNNotificationCategory(identifier: "REMINDER", actions: [doneReminder, later], intentIdentifiers: []),
            UNNotificationCategory(identifier: "GYM", actions: [went], intentIdentifiers: []),
            UNNotificationCategory(identifier: "OPEN", actions: [], intentIdentifiers: []),
        ])
        Task { await refresh() }
    }

    func refresh() async { status = await center.notificationSettings().authorizationStatus }

    @discardableResult
    func request() async -> Bool {
        let ok = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        await refresh()
        if ok { await sync(Store.shared.data) }
        return ok
    }

    func sync(_ data: AppData) async {
        await refresh()
        guard status == .authorized || status == .provisional else { return }
        let plan = NotificationPlanner(data: data, now: Date()).plan()
        let old = await center.pendingNotificationRequests().map(\.identifier).filter { !$0.hasPrefix(Self.keep) }
        guard !Task.isCancelled else { return }
        center.removePendingNotificationRequests(withIdentifiers: old)
        for n in plan { try? await center.add(Self.build(n)) }
        try? await center.setBadgeCount(Agenda(data: data).overdue(now: Date()).count)
    }

    private static func build(_ n: PlannedNotification) -> UNNotificationRequest {
        let c = UNMutableNotificationContent()
        c.title = n.title
        c.body = n.body
        c.sound = .default
        c.categoryIdentifier = n.category.rawValue
        c.threadIdentifier = n.section
        var info: [String: String] = ["section": n.section]
        if let r = n.ref { info["ref"] = r.uuidString }
        c.userInfo = info
        let trigger: UNCalendarNotificationTrigger
        switch n.when {
        case .once(let d):
            trigger = UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: d), repeats: false)
        case .weekly(let wd, let m):
            trigger = UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: m / 60, minute: m % 60, weekday: wd), repeats: true)
        }
        return UNNotificationRequest(identifier: n.id, content: c, trigger: trigger)
    }

    /// Aviso suelto dentro de `seconds` (temporizador de enfoque).
    func fire(_ id: String, title: String, body: String, after seconds: TimeInterval) {
        let c = UNMutableNotificationContent()
        c.title = title
        c.body = body
        c.sound = .default
        center.add(UNNotificationRequest(identifier: Self.keep + id, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: max(1, seconds), repeats: false)))
    }

    func cancel(_ id: String) { center.removePendingNotificationRequests(withIdentifiers: [Self.keep + id]) }

    fileprivate func handle(action: String, category: String, info: [String: String], content: UNNotificationContent) {
        let store = Store.shared
        let ref = info["ref"].flatMap(UUID.init)
        switch action {
        case "DONE":
            if category == "TASK", let i = store.data.tasks.firstIndex(where: { $0.id == ref }) { store.data.tasks[i].doneAt = Date() }
            if category == "REMINDER", let i = store.data.reminders.firstIndex(where: { $0.id == ref }) { store.data.reminders[i].done = true }
        case "GYM":
            let key = Calendar.current.dayKey(Date())
            if !store.data.gymLog.contains(key) { store.data.gymLog.append(key) }
        case "LATER":
            guard let c = content.mutableCopy() as? UNMutableNotificationContent else { return }
            center.add(UNNotificationRequest(identifier: Self.keep + UUID().uuidString, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 3600, repeats: false)))
        default:
            Router.shared.open(info["section"] ?? "jarvis")
        }
        store.save()
    }
}

extension Notifications: UNUserNotificationCenterDelegate {
    // Con las versiones `async` de estos métodos, iOS recibe la respuesta fuera del hilo principal y puede cerrar la app.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                            withCompletionHandler done: @escaping () -> Void) {
        Task { @MainActor in
            let content = response.notification.request.content
            Notifications.shared.handle(action: response.actionIdentifier, category: content.categoryIdentifier,
                                        info: content.userInfo as? [String: String] ?? [:], content: content)
            // Con la app cerrada iOS da pocos segundos: se reprograma antes de terminar.
            await Store.shared.syncServices()
            done()
        }
    }
}
