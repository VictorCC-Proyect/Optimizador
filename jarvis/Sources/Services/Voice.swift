import SwiftUI
import AVFoundation
import Speech

/// Oído y voz de Jarvis. Todo pasa en el iPhone o con el dictado de Apple; a la IA solo llega el texto.
@MainActor
final class Voice: NSObject, ObservableObject {
    static let shared = Voice()

    enum Phase: Equatable { case idle, waiting, listening, thinking, speaking }

    @Published private(set) var phase: Phase = .idle
    @Published private(set) var transcript = ""
    @Published private(set) var level: Double = 0
    @Published var problem: String?

    /// Se llama con lo que dijiste cuando terminas de hablar.
    var onCommand: ((String) -> Void)?

    /// Mientras hay una clase en vivo, lo que oye y lo que dice le toca al maestro y no a la pantalla principal.
    struct Classroom {
        /// Clase que lo puso, para que al cerrarse no quite el de otra.
        let lesson: UUID
        /// Palabras del tema, para que el dictado las reconozca.
        var words: [String]
        var heard: (String) -> Void
        var silence: () -> Void
        /// Avance de lo que está diciendo: posición y largo en UTF-16.
        var progress: (Int, Int) -> Void
        var spoken: () -> Void
        /// Algo de fuera cortó la voz: una llamada o salir de la app.
        var interrupted: () -> Void
    }
    var classroom: Classroom?

    private var engine = AVAudioEngine()
    private let synth = AVSpeechSynthesizer()
    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "es-MX")) ?? SFSpeechRecognizer(locale: Locale(identifier: "es-ES"))
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var timer: Task<Void, Never>?
    /// Cambia en cada escucha para ignorar resultados atrasados.
    private var turn = 0
    private var viaWakeWord = false
    private var tapInstalled = false
    private var relisten = false
    /// Lo que se está diciendo ahora; los avisos atrasados de frases anteriores se ignoran.
    private var utterance: ObjectIdentifier?

    private override init() {
        super.init()
        synth.delegate = self
        NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.stop() }
        }
    }

    // MARK: Permisos

    private func permitted() async -> Bool {
        let mic = await AVAudioApplication.requestRecordPermission()
        let speech = await Self.speechPermission()
        guard mic, speech else {
            problem = "Para oírte necesito el micrófono y el reconocimiento de voz: Ajustes del iPhone › Jarvis."
            return false
        }
        guard let recognizer, recognizer.isAvailable else {
            problem = "El dictado en español no está disponible en este momento. Puedes escribirme."
            return false
        }
        return true
    }

    private nonisolated static func speechPermission() async -> Bool {
        await withCheckedContinuation { c in SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0 == .authorized) } }
    }

    // MARK: Escuchar

    func toggle(handsFree: Bool) {
        switch phase {
        case .idle, .waiting: Task { await listen() }
        case .listening: transcript.isEmpty ? settle(handsFree: handsFree) : finish()
        case .speaking: phase = .idle; synth.stopSpeaking(at: .immediate); Task { await listen() }
        case .thinking: break
        }
    }

    /// Escucha una orden completa.
    func listen() async { await begin(.listening) }

    /// Espera a oír "Jarvis" (manos libres, solo con la app abierta).
    func waitForName() async { await begin(.waiting) }

    private func begin(_ mode: Phase) async {
        let inClass = classroom != nil
        // Si la clase se cerró mientras iOS pedía permiso, ya no hay que escuchar.
        guard phase != .thinking, await permitted(), inClass == (classroom != nil) else { return }
        stopCapture()
        if phase == .speaking { phase = .idle }
        synth.stopSpeaking(at: .immediate)
        turn += 1
        let id = turn
        transcript = ""
        viaWakeWord = false
        problem = nil

        do {
            let audio = AVAudioSession.sharedInstance()
            try audio.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP, .duckOthers])
            try audio.setActive(true)

            let req = SFSpeechAudioBufferRecognitionRequest()
            req.shouldReportPartialResults = true
            req.addsPunctuation = mode == .listening
            req.contextualStrings = ["Jarvis"] + Store.shared.data.subjects.map(\.name) + Store.shared.data.money.goals.map(\.name) + (classroom?.words ?? [])
            if mode == .waiting, recognizer?.supportsOnDeviceRecognition == true { req.requiresOnDeviceRecognition = true }
            request = req

            // Uno nuevo cada vez: así toma el micrófono actual aunque hayas conectado audífonos.
            engine = AVAudioEngine()
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else {
                problem = "No encuentro el micrófono."
                phase = .idle
                return
            }
            Self.tap(input, format, req) { [weak self] v in Task { @MainActor in self?.hear(v, id) } }
            tapInstalled = true
            engine.prepare()
            try engine.start()
            phase = mode
            if let recognizer {
                task = Self.recognize(recognizer, req) { [weak self] text, final, failed in
                    Task { @MainActor in self?.heard(text, final: final, failed: failed, id) }
                }
            }
            // Escuchando: 7 s para empezar a hablar (10 en clase, para pensar). En espera: se reinicia cada 50 s para no acumular audio.
            wait(mode == .waiting ? 50 : classroom == nil ? 7 : 10, id) { [weak self] in
                guard let self else { return }
                if mode == .waiting { Task { await self.waitForName() } } else { self.settle(handsFree: Store.shared.data.settings.handsFree) }
            }
        } catch {
            stopCapture()
            phase = .idle
            problem = "No pude abrir el micrófono: \(error.localizedDescription)"
        }
    }

    // Estos dos corren en hilos de audio: por eso van fuera del actor principal.
    private nonisolated static func tap(_ node: AVAudioInputNode, _ format: AVAudioFormat, _ req: SFSpeechAudioBufferRecognitionRequest, _ onLevel: @escaping @Sendable (Double) -> Void) {
        node.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            req.append(buffer)
            guard let ch = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return }
            var sum: Float = 0
            for i in 0..<Int(buffer.frameLength) { sum += ch[i] * ch[i] }
            let db = 20 * log10(max(sqrt(sum / Float(buffer.frameLength)), 1e-6))
            onLevel(Double(max(0, min(1, (db + 50) / 40))))
        }
    }

    private nonisolated static func recognize(_ r: SFSpeechRecognizer, _ req: SFSpeechAudioBufferRecognitionRequest, _ on: @escaping @Sendable (String?, Bool, Bool) -> Void) -> SFSpeechRecognitionTask {
        r.recognitionTask(with: req) { result, error in
            on(result?.bestTranscription.formattedString, result?.isFinal ?? false, error != nil)
        }
    }

    private func hear(_ v: Double, _ id: Int) {
        guard id == turn, phase == .listening || phase == .waiting else { return }
        level += (v - level) * 0.35
    }

    private func heard(_ text: String?, final: Bool, failed: Bool, _ id: Int) {
        guard id == turn else { return }
        if let text, !text.isEmpty {
            if phase == .waiting, let command = WakeWord.command(in: text) {
                phase = .listening
                viaWakeWord = true
                transcript = command
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                armSilence(command.isEmpty ? 6 : 1.6, id)
            } else if phase == .listening {
                let new = viaWakeWord ? (WakeWord.command(in: text) ?? transcript) : text
                if new != transcript { transcript = new; armSilence(classroom == nil ? 1.6 : 2.2, id) }
            }
        }
        guard final || failed else { return }
        if phase == .listening {
            transcript.isEmpty ? settle(handsFree: Store.shared.data.settings.handsFree) : finish()
        } else if phase == .waiting {
            stopCapture()
            wait(1, id) { [weak self] in Task { await self?.waitForName() } }
        }
    }

    private func armSilence(_ seconds: Double, _ id: Int) {
        wait(seconds, id) { [weak self] in
            guard let self, self.phase == .listening else { return }
            self.transcript.isEmpty ? self.settle(handsFree: Store.shared.data.settings.handsFree) : self.finish()
        }
    }

    private func wait(_ seconds: Double, _ id: Int, _ then: @escaping @MainActor () -> Void) {
        timer?.cancel()
        timer = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            guard !Task.isCancelled, let self, self.turn == id else { return }
            then()
        }
    }

    private func finish() {
        let text = transcript.trimmed
        stopCapture()
        phase = .thinking
        if let classroom { classroom.heard(text) } else { onCommand?(text) }
    }

    /// Vuelve al reposo, o a esperar su nombre si está el modo manos libres.
    func settle(handsFree: Bool) {
        stopCapture()
        phase = .idle
        if let classroom { release(); classroom.silence(); return }
        if handsFree, UIApplication.shared.applicationState == .active { Task { await waitForName() } } else { release() }
    }

    func stop() {
        relisten = false
        stopCapture()
        synth.stopSpeaking(at: .immediate)
        if phase != .thinking { phase = .idle }
        release()
        classroom?.interrupted()
    }

    /// Deja de hablar o de escuchar sin salir de la clase.
    func hush() {
        stopCapture()
        phase = .idle
        synth.stopSpeaking(at: .immediate)
    }

    private func stopCapture() {
        timer?.cancel()
        turn += 1
        if engine.isRunning { engine.stop() }
        if tapInstalled { engine.inputNode.removeTap(onBus: 0); tapInstalled = false }
        request?.endAudio()
        task?.cancel()
        request = nil
        task = nil
        level = 0
    }

    private func release() { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }

    // MARK: Hablar

    func thinking() { stopCapture(); phase = .thinking }

    /// Lee en voz alta. Con `thenListen` vuelve a escuchar al terminar, como una conversación.
    func speak(_ text: String, settings: Settings, thenListen: Bool = false) {
        let clean = Markdown.speech(text)
        guard !clean.isEmpty else { settle(handsFree: settings.handsFree); return }
        stopCapture()
        relisten = false
        synth.stopSpeaking(at: .immediate)
        let audio = AVAudioSession.sharedInstance()
        try? audio.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        try? audio.setActive(true)
        let u = AVSpeechUtterance(string: clean)
        u.voice = Self.voice(settings.voiceID)
        u.rate = Float(settings.speechRate)
        u.pitchMultiplier = 0.95
        relisten = thenListen
        phase = .speaking
        utterance = ObjectIdentifier(u)
        synth.speak(u)
    }

    static var voices: [AVSpeechSynthesisVoice] {
        AVSpeechSynthesisVoice.speechVoices()
            .filter { $0.language.hasPrefix("es") && !$0.voiceTraits.contains(.isNoveltyVoice) }
            .sorted { rank($0) == rank($1) ? $0.name < $1.name : rank($0) > rank($1) }
    }

    private static func rank(_ v: AVSpeechSynthesisVoice) -> Int {
        (v.quality == .premium ? 20 : v.quality == .enhanced ? 10 : 0) + (v.gender == .male ? 5 : 0) + (v.language == "es-MX" ? 2 : 0)
    }

    static func voice(_ id: String?) -> AVSpeechSynthesisVoice? {
        id.flatMap(AVSpeechSynthesisVoice.init(identifier:)) ?? voices.first ?? AVSpeechSynthesisVoice(language: "es-MX")
    }

    private func spoke(_ id: ObjectIdentifier, completed: Bool) {
        guard phase == .speaking, id == utterance, !synth.isSpeaking else { return }
        phase = .idle
        if let classroom { if completed { classroom.spoken() } else { classroom.interrupted() }; return }
        if completed, relisten { relisten = false; Task { await listen() } }
        else { settle(handsFree: Store.shared.data.settings.handsFree) }
    }
}

extension Voice: AVSpeechSynthesizerDelegate {
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) {
        let id = ObjectIdentifier(u)
        Task { @MainActor in self.spoke(id, completed: true) }
    }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) {
        let id = ObjectIdentifier(u)
        Task { @MainActor in self.spoke(id, completed: false) }
    }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, willSpeakRangeOfSpeechString range: NSRange, utterance u: AVSpeechUtterance) {
        let id = ObjectIdentifier(u), total = u.speechString.utf16.count
        Task { @MainActor in if id == self.utterance { self.classroom?.progress(range.location, total) } }
    }
}

private typealias Markdown = MarkdownBlock
