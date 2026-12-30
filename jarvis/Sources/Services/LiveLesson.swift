import SwiftUI

/// Da la clase: pide los pasos a la IA, los dice en voz alta, escribe en el pizarrón y atiende al alumno cuando habla.
@MainActor
final class LiveLesson: ObservableObject {
    enum Phase: Equatable {
        /// Preparando lo que sigue.
        case preparing
        case explaining, paused, listening
        /// Ya preguntó y espera al alumno.
        case waiting
        case finished
        case failed(String)
    }

    struct Written: Identifiable, Equatable { let id = UUID(); let item: BoardItem; let at = Date() }
    struct Page: Identifiable, Equatable { let id = UUID(); var items: [Written] = [] }

    @Published private(set) var phase: Phase = .preparing
    @Published private(set) var pages = [Page()]
    @Published private(set) var action: LessonAction?
    @Published private(set) var replies: [String] = []
    @Published private(set) var caption = ""
    /// Lo último que dijo el alumno.
    @Published private(set) var said = ""

    let id: UUID
    private let token = UUID()
    private var started = false, closed = false
    private let store = Store.shared, voice = Voice.shared
    private var steps: [LessonStep] = []
    private var index = -1
    /// Cosas del paso actual que ya están en el pizarrón.
    private var written = 0
    /// Pasos de esta respuesta que ya quedaron en los apuntes.
    private var saved = 0
    private var arriving = false
    private var closing = false
    /// Cuándo termina de escribirse lo último que puso.
    private var writingUntil = Date.distantPast
    private var failure: String?
    private var unsaid: [LessonStep] = []
    private var work: Task<Void, Never>?
    private var gap: Task<Void, Never>?
    private var turn = 0
    /// Cuánto más lento o rápido que en Ajustes.
    private var pace = 0.0

    init(id: UUID) { self.id = id }

    var session: TutorSession? { store.data.tutorSessions.first { $0.id == id } }
    /// Faltan cosas por decir de esta explicación.
    private var pending: Bool { index + 1 < steps.count || arriving }

    // MARK: Abrir y cerrar

    func start() {
        guard !started else { return }
        started = true
        voice.stop()
        let topic = session?.topic ?? ""
        voice.classroom = .init(lesson: token, words: topic.isEmpty ? [] : [topic],
                                heard: { [weak self] in self?.heard($0) },
                                silence: { [weak self] in self?.quiet() },
                                progress: { [weak self] in self?.progress($0, $1) },
                                spoken: { [weak self] in self?.spoken() },
                                interrupted: { [weak self] in self?.interrupted() })
        UIApplication.shared.isIdleTimerDisabled = true
        ask(Tutor.pending.removeValue(forKey: id) ?? "Sigamos la clase en el pizarrón: retoma donde íbamos.")
        said = "" // esa petición la armó la app
    }

    func close() {
        guard started, !closed else { return }
        closed = true
        save()
        turn += 1
        work?.cancel(); gap?.cancel()
        UIApplication.shared.isIdleTimerDisabled = false
        guard voice.classroom?.lesson == token else { return }
        voice.classroom = nil
        voice.hush()
        voice.stop()
    }

    // MARK: El alumno

    /// Cualquier petición: la IA decide si explica de otra forma, da un ejemplo, contesta, evalúa…
    func ask(_ text: String) {
        let text = text.trimmed
        guard !text.isEmpty, let i = store.data.tutorSessions.firstIndex(where: { $0.id == id }) else { return }
        unsaid = Array(steps.dropFirst(index + 1))
        save()
        store.data.tutorSessions[i].messages.append(ChatMessage(role: .user, text: text))
        store.data.tutorSessions[i].updatedAt = Date()
        said = text
        request()
    }

    func retry() { if index < 0 { request() } else { ask("Se cortó la conexión. Sigue donde te quedaste.") } }

    func raiseHand() {
        switch phase {
        case .listening: voice.toggle(handsFree: false)
        case .explaining, .paused, .waiting, .finished, .failed:
            gap?.cancel()
            voice.hush()
            listen()
        case .preparing: break
        }
    }

    func pause() {
        guard phase == .explaining || phase == .listening else { return }
        gap?.cancel()
        phase = phase == .explaining || pending ? .paused : .waiting
        voice.hush()
    }

    /// Retoma desde el paso en el que se quedó.
    func resume() {
        if index >= 0, index < steps.count { play() } else if pending { next() } else { ask("Entendí, sigue.") }
    }

    private func heard(_ text: String) {
        guard !text.trimmed.isEmpty else { quiet(); return }
        guard let c = LessonCommand.parse(text, answering: !pending && index + 1 >= steps.count) else { ask(text); return }
        switch c {
        case .pause: voice.hush(); phase = .paused
        case .resume: voice.hush(); resume()
        case .again: voice.hush(); if index >= 0 { play() } else { quiet() }
        case .slower: setPace(-0.05)
        case .faster: setPace(0.05)
        case .finish: ask("Terminemos la clase aquí.")
        }
    }

    func setPace(_ change: Double) {
        pace = max(-0.12, min(0.12, pace + change))
        // Repite lo que iba diciendo, ya con la nueva velocidad.
        guard phase == .explaining || phase == .listening else { return }
        voice.hush()
        if index >= 0, index < steps.count { play() } else { quiet() }
    }

    private func listen() {
        phase = .listening
        Task {
            await voice.listen()
            // Sin permiso o sin micrófono: queda escribir o tocar una opción.
            if voice.phase != .listening, phase == .listening { quiet() }
        }
    }

    private func quiet() {
        if phase == .finished { return }
        phase = index + 1 < steps.count || (arriving && index >= 0) ? .paused : .waiting
    }

    private func interrupted() {
        gap?.cancel()
        if phase == .explaining { phase = .paused } else if phase == .listening { quiet() }
    }

    // MARK: La respuesta de la IA

    private func request() {
        guard let s = session, let last = s.messages.last(where: { $0.role == .user }) else { return }
        turn += 1
        let turn = turn
        work?.cancel(); gap?.cancel()
        voice.hush()
        steps = []; index = -1; written = 0; saved = 0
        action = nil; replies = []; caption = ""; failure = nil; closing = false
        arriving = true
        phase = .preparing

        var contents = Tutor.contents(s.messages)
        if !unsaid.isEmpty { contents[contents.count - 1] = Gemini.text("user", Prompts.lessonMessage(last.text, unsaid: unsaid)) }
        let system = Prompts(data: store.data, now: Date()).lesson(subject: store.subject(s.subjectID), topic: s.topic)
        work = Task { [weak self] in
            do {
                #if targetEnvironment(simulator)
                let full = self?.store.isDemo == true ? Demo.lesson
                    : try await GeminiClient().stream(system: system, contents: contents, schema: Prompts.lessonSchema, quick: true) { [weak self] in self?.receive($0, turn) }
                #else
                let full = try await GeminiClient().stream(system: system, contents: contents, schema: Prompts.lessonSchema, quick: true) { [weak self] in self?.receive($0, turn) }
                #endif
                guard let self, self.turn == turn else { return }
                let t = LessonTurn.parse(full)
                self.receive(full, turn)
                self.replies = t.replies
                self.closing = t.done
                if self.steps.isEmpty { self.failure = "No supe cómo explicarlo. Intenta otra vez." }
            } catch {
                guard let self, self.turn == turn else { return }
                self.failure = (error as? Gemini.Failure)?.message ?? error.localizedDescription
            }
            guard let self, self.turn == turn else { return }
            self.arriving = false
            // Ya había terminado de decir lo que tenía y estaba esperando más.
            if self.phase == .preparing { self.next() }
        }
    }

    /// Los pasos se empiezan a explicar en cuanto llega el primero, sin esperar toda la respuesta.
    private func receive(_ text: String, _ turn: Int) {
        guard turn == self.turn else { return }
        let t = LessonTurn.parse(text)
        if let a = t.action { action = a }
        guard t.steps.count > steps.count else { return }
        steps += t.steps[steps.count...]
        if phase == .preparing { next() }
    }

    // MARK: Explicar

    private func next() {
        if index + 1 < steps.count {
            index += 1
            written = 0
            if steps[index].clear, !pages[pages.count - 1].items.isEmpty { pages.append(Page()) }
            play()
        } else if arriving {
            phase = .preparing
        } else {
            end()
        }
    }

    /// Dice el paso actual; si es una repetición, lo que ya estaba escrito se queda.
    private func play() {
        let step = steps[index]
        phase = .explaining
        caption = Caption.sentence(in: step.say, at: 0)
        if written == 0 { write(upTo: 1) }
        guard !step.say.isEmpty else {
            write(upTo: step.board.count)
            after(1 + max(1, writingUntil.timeIntervalSinceNow)) { $0.next() }
            return
        }
        var s = store.data.settings
        s.speechRate = max(0.32, min(0.62, s.speechRate + pace))
        voice.speak(step.say, settings: s)
    }

    private func write(upTo n: Int) {
        let board = steps[index].board
        while written < min(n, board.count) {
            pages[pages.count - 1].items.append(Written(item: board[written]))
            writingUntil = Date().addingTimeInterval(board[written].seconds)
            written += 1
        }
    }

    /// Reparte lo que se escribe a lo largo de lo que se dice.
    private func progress(_ at: Int, _ total: Int) {
        guard phase == .explaining, steps.indices.contains(index), total > 0 else { return }
        let step = steps[index]
        caption = Caption.sentence(in: step.say, at: at)
        write(upTo: 1 + Int(Double(at) / Double(total) * Double(step.board.count)))
    }

    private func spoken() {
        guard phase == .explaining, steps.indices.contains(index) else { return }
        write(upTo: steps[index].board.count)
        after(min(5, max(0.45, writingUntil.timeIntervalSinceNow + 0.3))) { $0.next() }
    }

    private func after(_ seconds: Double, _ then: @escaping @MainActor (LiveLesson) -> Void) {
        gap?.cancel()
        gap = Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            guard !Task.isCancelled, let self else { return }
            then(self)
        }
    }

    /// Terminó de explicar: pregunta y se queda escuchando.
    private func end() {
        save()
        if let failure { phase = .failed(failure) }
        else if closing { phase = .finished }
        else { listen() }
    }

    /// Guarda en los apuntes lo que alcanzó a explicar.
    private func save() {
        let told = min(index + 1, steps.count)
        guard told > saved, let i = store.data.tutorSessions.firstIndex(where: { $0.id == id }) else { return }
        store.data.tutorSessions[i].messages.append(ChatMessage(role: .jarvis, text: LessonStep.notes(Array(steps[saved..<told]))))
        store.data.tutorSessions[i].updatedAt = Date()
        saved = told
    }

    #if targetEnvironment(simulator)
    /// Pizarrón ya escrito, para las capturas.
    func preview(_ text: String, _ upTo: Int, _ phase: Phase) {
        let t = LessonTurn.parse(text)
        steps = t.steps; action = t.action
        for (i, s) in t.steps.prefix(upTo).enumerated() {
            if s.clear, i > 0 { pages.append(Page()) }
            index = i; written = 0; write(upTo: s.board.count); caption = s.say
        }
        if phase == .waiting { replies = t.replies }
        self.phase = phase
    }
    #endif
}
