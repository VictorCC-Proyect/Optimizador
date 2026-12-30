import SwiftUI

/// Conversación con el asistente: decide qué se contesta en el iPhone y qué va a la IA, y ejecuta las acciones.
@MainActor
final class Brain: ObservableObject {
    static let shared = Brain()
    @Published private(set) var busy = false
    @Published private(set) var canUndo = false

    private var before: AppData?
    private var after: AppData?
    private let store = Store.shared

    var hasKey: Bool { Keychain.key != nil }

    /// Contesta y devuelve el texto para decirlo en voz alta.
    @discardableResult
    func ask(_ raw: String) async -> String {
        let text = raw.trimmed
        guard !text.isEmpty, !busy else { return "" }
        busy = true
        defer { busy = false }
        let snapshot = store.data
        append(ChatMessage(role: .user, text: String(text.prefix(4000))))

        let answer = await respond(to: text)
        append(answer)
        if answer.actions.isEmpty {
            canUndo = false
        } else {
            before = snapshot
            after = store.data
            canUndo = true
        }
        return answer.text
    }

    private func append(_ m: ChatMessage) {
        store.data.chat.append(m)
        if store.data.chat.count > 80 { store.data.chat.removeFirst(store.data.chat.count - 80) }
    }

    /// Deshace lo último que hizo Jarvis, solo si no has cambiado nada después.
    func undo() {
        guard canUndo, let before, store.data == after else {
            canUndo = false
            append(ChatMessage(role: .notice, text: "Ya hubo otros cambios después; corrígelo directo en su sección."))
            return
        }
        let chat = store.data.chat
        store.data = before
        store.data.chat = chat
        append(ChatMessage(role: .notice, text: "Deshecho."))
        canUndo = false
    }

    private func respond(to text: String) async -> ChatMessage {
        let events = CalendarReader.shared.visible(store.data)
        let local = LocalBrain(now: Date(), events: events)
        // Con las finanzas privadas, los temas de dinero se resuelven aquí y nunca salen del iPhone.
        if !store.data.settings.shareMoneyWithAI, let r = local.answer(text, data: &store.data, moneyOnly: true) {
            return ChatMessage(role: .jarvis, text: r.text, actions: r.actions)
        }
        guard hasKey else {
            if let r = local.answer(text, data: &store.data) { return ChatMessage(role: .jarvis, text: r.text, actions: r.actions) }
            return ChatMessage(role: .notice, text: "Para contestar eso necesito mi cerebro de IA. Pon tu clave gratis en Ajustes › Cerebro de IA. Mientras tanto te digo tu agenda, tareas, sueño y dinero.")
        }
        var done: [String] = []
        do {
            return try await think(events: events, done: &done)
        } catch {
            let failure = error as? Gemini.Failure ?? .server(0, error.localizedDescription)
            // Si ya alcanzó a guardar algo, se dice; si no, se intenta contestar sin internet.
            if done.isEmpty, failure == .offline || failure == .quota || failure == .unavailable,
               let r = local.answer(text, data: &store.data) {
                return ChatMessage(role: .jarvis, text: r.text, actions: r.actions)
            }
            return ChatMessage(role: .notice, text: failure.message, actions: done)
        }
    }

    private func think(events: [CalendarEvent], done: inout [String]) async throws -> ChatMessage {
        let client = GeminiClient()
        var contents: [JSON] = history()
        var model: String?
        var section: String?

        for _ in 0..<6 {
            let system = Prompts(data: store.data, now: Date(), events: events).assistant
            let r = try await client.generate(system: system, contents: contents, tools: Actions.declarations, deep: false, pinned: model)
            model = r.model
            if r.reply.calls.isEmpty {
                if let section { Router.shared.open(section) }
                let text = r.reply.text.trimmed
                return ChatMessage(role: .jarvis, text: text.isEmpty ? (done.isEmpty ? "No supe qué contestar. ¿Me lo repites?" : "Listo.") : text, actions: done)
            }
            contents.append(r.reply.content)
            var results: [(Gemini.Call, String)] = []
            for call in r.reply.calls {
                let o = Actions(now: Date()).run(call.name, call.args, on: &store.data)
                if let c = o.chip { done.append(c) }
                if let s = o.section { section = s }
                results.append((call, o.output))
            }
            contents.append(Gemini.results(results))
        }
        return ChatMessage(role: .jarvis, text: done.isEmpty ? "Me enredé con eso. ¿Me lo dices en partes?" : "Listo.", actions: done)
    }

    /// Últimos mensajes, empezando siempre por uno tuyo.
    private func history() -> [JSON] {
        var recent = store.data.chat.filter { $0.role != .notice }.suffix(14)
        while recent.first?.role == .jarvis { recent.removeFirst() }
        return recent.map { Gemini.text($0.role == .user ? "user" : "model", $0.text) }
    }
}
