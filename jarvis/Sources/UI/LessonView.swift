import SwiftUI

/// Clase en vivo: el maestro explica con su voz, escribe en el pizarrón y te escucha.
struct LessonView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @EnvironmentObject private var voice: Voice
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scene
    @StateObject private var lesson: LiveLesson
    /// Abre los apuntes de la clase al cerrar.
    let notes: (UUID) -> Void
    @State private var draft = ""
    @State private var writing = false
    @State private var quiz: QuizRequest?
    @FocusState private var typing: Bool

    init(id: UUID, notes: @escaping (UUID) -> Void) {
        _lesson = StateObject(wrappedValue: LiveLesson(id: id))
        self.notes = notes
    }

    #if targetEnvironment(simulator)
    init(preview: LiveLesson) { _lesson = StateObject(wrappedValue: preview); notes = { _ in } }
    #endif

    private let requests = ["No entendí, explícamelo de otra forma", "Dame otro ejemplo", "Más fácil", "Hazme una pregunta", "Hazme un resumen"]

    var body: some View {
        NavigationStack {
            VStack(spacing: 14) {
                BoardView(pages: lesson.pages)
                teacher
                options
                if writing { field } else { controls }
            }
            .padding(.horizontal, 14)
            .padding(.bottom, 8)
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle(lesson.session?.topic ?? "Clase")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Salir") { leave() } }
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button("Hablar más despacio", systemImage: "tortoise") { lesson.setPace(-0.05) }
                        Button("Hablar más rápido", systemImage: "hare") { lesson.setPace(0.05) }
                        Button("Hazme un quiz", systemImage: "questionmark.bubble") { openQuiz() }.disabled(lesson.phase == .preparing)
                        Button("Ver la clase por escrito", systemImage: "doc.plaintext") { openNotes() }
                    } label: { Image(systemName: "ellipsis.circle") }.accessibilityLabel("Más opciones")
                }
            }
        }
        .fullScreenCover(item: $quiz) { QuizView(request: $0) }
        .onAppear { if !isPreview { lesson.start() } }
        .onDisappear { if quiz == nil { lesson.close() } }
        .onChange(of: scene) { _, s in if s == .background { lesson.pause() } }
        // Otra pantalla pidió abrirse: Siri, un aviso o el resultado del quiz.
        .onChange(of: router.tab) { leave() }
        .onChange(of: router.school) { leave() }
        .onChange(of: router.tutorSession) { if router.tutorSession != nil { leave() } }
        .animation(.easeOut(duration: 0.25), value: lesson.phase)
    }

    private var isPreview: Bool {
        #if targetEnvironment(simulator)
        return Demo.still
        #else
        return false
        #endif
    }

    private func openQuiz() { lesson.pause(); if let s = lesson.session, !s.messages.isEmpty { quiz = QuizRequest(session: s) } }
    private func openNotes() { let id = lesson.id; leave(); notes(id) }
    /// Suelta la voz de inmediato, sin esperar a que termine la animación de cierre.
    private func leave() { lesson.close(); dismiss() }

    // MARK: El maestro

    private var orbPhase: Voice.Phase {
        switch lesson.phase {
        case .preparing: .thinking
        case .explaining: .speaking
        case .listening: .listening
        case .paused, .waiting, .finished, .failed: .idle
        }
    }

    private var line: (text: String, color: Color) {
        switch lesson.phase {
        case .preparing: (lesson.said.isEmpty ? "Preparando la clase…" : "«\(lesson.said)»", Theme.muted)
        case .explaining: (lesson.caption, Theme.text)
        case .paused: ("En pausa. Toca seguir o pregúntame lo que quieras.", Theme.muted)
        case .listening: (voice.transcript.isEmpty ? "Te escucho…" : voice.transcript, Theme.accent)
        case .waiting: (voice.problem ?? "¿Qué dices? Toca una opción, háblame o escríbeme.", voice.problem == nil ? Theme.muted : Theme.amber)
        case .finished: ("Clase terminada. Los apuntes ya quedaron guardados.", Theme.green)
        case .failed(let m): (m, Theme.red)
        }
    }

    private var teacher: some View {
        HStack(spacing: 12) {
            Orb(phase: orbPhase, level: voice.level).frame(width: 66, height: 66)
            VStack(alignment: .leading, spacing: 3) {
                // Qué entendió el maestro que necesitas.
                if let a = lesson.action, lesson.phase != .preparing { Text(a.title).font(.caption.weight(.bold)).foregroundStyle(Chalk.yellow) }
                Text(line.text).font(.subheadline.weight(.medium)).foregroundStyle(line.color).lineLimit(4).minimumScaleFactor(0.8)
                    .contentTransition(.opacity)
            }.frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(minHeight: 92) // fijo, para que el pizarrón no cambie de tamaño
    }

    // MARK: Qué puede pedir

    @ViewBuilder private var options: some View {
        switch lesson.phase {
        case .waiting, .listening, .paused, .explaining, .preparing:
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    if lesson.phase == .waiting || lesson.phase == .listening {
                        ForEach(lesson.replies, id: \.self) { r in Chip(title: r, on: true) { lesson.ask(r) } }
                        Chip(title: "Entendí, sigue", icon: "forward.fill") { lesson.ask("Entendí, sigue.") }
                    }
                    ForEach(requests, id: \.self) { r in Chip(title: r) { lesson.ask(r) } }
                }
            }
            .contentMargins(.horizontal, 14, for: .scrollContent)
            .padding(.horizontal, -14)
            .disabled(lesson.phase == .preparing)
            .opacity(lesson.phase == .preparing ? 0.4 : 1)
        case .finished:
            HStack(spacing: 8) {
                Chip(title: "Hazme un quiz", icon: "questionmark.bubble", on: true) { openQuiz() }
                Chip(title: "Ver apuntes", icon: "doc.plaintext") { openNotes() }
                Spacer()
            }
        case .failed:
            HStack { Chip(title: "Reintentar", icon: "arrow.clockwise", on: true) { lesson.retry() }; Spacer() }
        }
    }

    // MARK: Botones

    private var controls: some View {
        HStack(spacing: 12) {
            round(lesson.phase == .paused ? "play.fill" : "pause.fill", lesson.phase == .paused ? "Seguir" : "Pausa") { if lesson.phase == .paused { lesson.resume() } else { lesson.pause() } }
                .disabled(![.explaining, .paused, .listening].contains(lesson.phase))
            Button { lesson.raiseHand() } label: {
                Label(lesson.phase == .listening ? (voice.transcript.isEmpty ? "Te escucho" : "Enviar") : lesson.phase == .explaining ? "Levantar la mano" : "Hablar",
                      systemImage: lesson.phase == .listening ? "waveform" : lesson.phase == .explaining ? "hand.raised.fill" : "mic.fill")
                    .font(.headline).foregroundStyle(Theme.bg).frame(maxWidth: .infinity, minHeight: 54)
                    .background(Theme.accent.opacity(lesson.phase == .preparing ? 0.35 : 1), in: Capsule())
            }
            .buttonStyle(.plain)
            .disabled(lesson.phase == .preparing)
            .sensoryFeedback(.impact, trigger: lesson.phase == .listening)
            round("keyboard", "Escribir") { lesson.pause(); writing = true; typing = true }
        }
    }

    private func round(_ icon: String, _ label: String, _ act: @escaping () -> Void) -> some View {
        Button(action: act) { Image(systemName: icon).font(.headline).foregroundStyle(Theme.text).frame(width: 54, height: 54).background(Theme.cardHi, in: Circle()) }
            .buttonStyle(.plain).accessibilityLabel(label)
    }

    private var field: some View {
        HStack(alignment: .bottom, spacing: 10) {
            round("mic.fill", "Mejor hablar") { writing = false; typing = false }
            TextField("Escríbele al maestro", text: $draft, axis: .vertical).lineLimit(1...4).focused($typing)
                .padding(.horizontal, 16).padding(.vertical, 16).background(Theme.cardHi, in: RoundedRectangle(cornerRadius: 27, style: .continuous))
            Button { lesson.ask(draft); draft = ""; typing = false; writing = false } label: {
                Image(systemName: "arrow.up").font(.headline).foregroundStyle(Theme.bg).frame(width: 54, height: 54).background(Theme.accent, in: Circle())
            }.buttonStyle(.plain).disabled(draft.trimmed.isEmpty || lesson.phase == .preparing).accessibilityLabel("Enviar")
        }
    }
}

/// Qué tanto se entendió un tema.
struct UnderstandingPicker: View {
    @Binding var level: Understanding

    var body: some View {
        HStack(spacing: 8) {
            ForEach(Understanding.allCases) { u in
                Button { level = u } label: {
                    VStack(spacing: 6) {
                        Image(systemName: u.icon).font(.title2)
                        Text(u.title).font(.caption.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
                    }
                    .foregroundStyle(level == u ? Theme.bg : u.color)
                    .frame(maxWidth: .infinity, minHeight: 64)
                    .background(level == u ? u.color : Theme.cardHi, in: RoundedRectangle(cornerRadius: 14))
                }.buttonStyle(.plain).accessibilityAddTraits(level == u ? .isSelected : [])
            }
        }
    }
}
