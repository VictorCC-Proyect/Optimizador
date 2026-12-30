import SwiftUI
import PhotosUI
import UniformTypeIdentifiers

/// Conversaciones con el maestro: crear, enviar y generar material.
@MainActor
final class Tutor: ObservableObject {
    @Published var partial = ""
    @Published var busy = false
    @Published var error: String?
    private var work: Task<Void, Never>?

    /// Abre (o crea) la sesión de un tema. Con `level` arranca pidiendo la explicación; con `first` manda ese mensaje.
    static func open(topic: String, subject: UUID?, notes: String = "", level: Understanding? = nil, first: String? = nil) -> UUID {
        let store = Store.shared
        var ask = first
        if ask == nil, let level {
            let start = "Hoy vi «\(topic)» en clase."
            let noted = notes.trimmed.isEmpty ? "" : " Esto apunté: \(notes.trimmed)."
            switch level {
            case .nada: ask = "\(start)\(noted) No entendí nada. Explícamelo desde cero, con ejemplos."
            case .masOMenos: ask = "\(start)\(noted) Entendí más o menos. Acláramelo con ejemplos y dime qué suele confundir."
            case .bien: ask = "\(start)\(noted) Creo que lo entendí. Refuérzalo: resume lo clave y ponme un caso práctico para comprobarlo."
            }
        }
        var id: UUID
        if !topic.isEmpty, let old = store.data.tutorSessions.first(where: { $0.topic.plain == topic.plain && $0.subjectID == subject }) { id = old.id }
        else {
            let s = TutorSession(subjectID: subject, topic: topic, updatedAt: Date())
            store.data.tutorSessions.append(s)
            id = s.id
        }
        if let ask { pending[id] = ask }
        return id
    }

    /// Mensajes que se mandan solos al abrir la sesión.
    static var pending: [UUID: String] = [:]

    /// Historial para la IA; las fotos solo viajan con los últimos mensajes para no gastar de más.
    nonisolated static func contents(_ messages: [ChatMessage]) -> [JSON] {
        var recent = messages.filter { $0.role != .notice }.suffix(16)
        while recent.first?.role == .jarvis { recent.removeFirst() }
        let withFiles = Set(recent.filter { !$0.attachments.isEmpty }.suffix(3).map(\.id))
        return recent.map { m in
            let files = withFiles.contains(m.id) ? m.attachments.compactMap { a -> (String, String)? in
                (try? Data(contentsOf: Store.attachment(a.file))).map { (a.mime, $0.base64EncodedString()) }
            } : []
            return Gemini.text(m.role == .user ? "user" : "model", m.text, inline: files)
        }
    }

    func send(_ text: String, attachments: [ChatMessage.Attachment] = [], to id: UUID) {
        guard !busy else { return }
        let store = Store.shared
        guard let i = store.data.tutorSessions.firstIndex(where: { $0.id == id }) else { return }
        let body = text.trimmed.isEmpty ? "Explícame lo que hay en esto." : text.trimmed
        store.data.tutorSessions[i].messages.append(ChatMessage(role: .user, text: body, attachments: attachments))
        store.data.tutorSessions[i].updatedAt = Date()
        if store.data.tutorSessions[i].topic.isEmpty { store.data.tutorSessions[i].topic = String(body.prefix(60)) }
        run(id)
    }

    /// Pide la respuesta al último mensaje (también sirve para reintentar).
    func run(_ id: UUID) {
        let store = Store.shared
        guard !busy, let s = store.data.tutorSessions.first(where: { $0.id == id }) else { return }
        busy = true; error = nil; partial = ""
        work = Task {
            defer { busy = false; partial = "" }
            do {
                let system = Prompts(data: store.data, now: Date()).tutor(subject: store.subject(s.subjectID), topic: s.topic)
                let answer = try await GeminiClient().stream(system: system, contents: Self.contents(s.messages)) { [weak self] in self?.partial = $0 }
                add(answer, to: id)
            } catch {
                // Si ya había llegado parte de la explicación, se conserva.
                if partial.count > 80 { add(partial, to: id) }
                if !(error is CancellationError) { self.error = (error as? Gemini.Failure)?.message ?? error.localizedDescription }
            }
        }
    }

    private func add(_ text: String, to id: UUID) {
        guard let j = Store.shared.data.tutorSessions.firstIndex(where: { $0.id == id }) else { return }
        Store.shared.data.tutorSessions[j].messages.append(ChatMessage(role: .jarvis, text: text))
        Store.shared.data.tutorSessions[j].updatedAt = Date()
    }

    func stop() { work?.cancel() }

    func makeCards(_ s: TutorSession) async -> Int {
        guard !busy else { return 0 }
        busy = true; error = nil
        defer { busy = false }
        do {
            let store = Store.shared
            let system = Prompts(data: store.data, now: Date()).tutor(subject: store.subject(s.subjectID), topic: s.topic)
            let r = try await GeminiClient().generate(system: system, contents: Self.contents(s.messages) + [Gemini.text("user", Prompts.cardsRequest(count: 8))], schema: Prompts.cardsSchema, deep: true)
            let cards = CardParser.parse(r.reply.text)
            store.data.flashcards += cards.map { Flashcard(subjectID: s.subjectID, topic: s.topic, front: $0.front, back: $0.back, due: Date()) }
            if cards.isEmpty { error = "No llegaron tarjetas. Intenta otra vez." }
            return cards.count
        } catch {
            self.error = (error as? Gemini.Failure)?.message ?? error.localizedDescription
            return 0
        }
    }

    static func delete(_ s: TutorSession) {
        for a in s.messages.flatMap(\.attachments) { try? FileManager.default.removeItem(at: Store.attachment(a.file)) }
        Store.shared.remove(s.id, from: \.tutorSessions)
    }
}

struct TutorHome: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @State private var topic = ""
    @State private var subjectID: UUID?
    @State private var open: SessionLink?
    @State private var level = Understanding.nada
    @State private var lesson: SessionLink?

    struct SessionLink: Hashable, Identifiable { let id: UUID }

    var body: some View {
        List {
            if Keychain.key == nil, !store.isDemo { KeyBanner() }
            Section {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(spacing: 14) {
                        Orb(phase: .idle, level: 0).frame(width: 64, height: 64)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Tu maestro particular").font(.headline)
                            Text("Te lo explico con mi voz y un pizarrón, o por escrito.").font(.subheadline).foregroundStyle(Theme.muted).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    if !store.data.subjects.isEmpty {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(store.data.subjects) { s in Chip(title: s.name, on: subjectID == s.id, tint: s.tint.color) { subjectID = subjectID == s.id ? nil : s.id } }
                            }
                        }
                    }
                    TextField("¿Qué tema vemos?", text: $topic, axis: .vertical)
                        .padding(14).background(Theme.cardHi, in: RoundedRectangle(cornerRadius: 14))
                    Text("¿Qué tanto le entendiste?").font(.subheadline.weight(.semibold))
                    UnderstandingPicker(level: $level)
                    Button { startClass() } label: {
                        Label(level == .bien ? "Dame un repaso en el pizarrón" : "Empezar la clase en el pizarrón", systemImage: "person.wave.2.fill").font(.headline).frame(maxWidth: .infinity, minHeight: 38)
                    }.buttonStyle(.borderedProminent).foregroundStyle(topic.trimmed.isEmpty ? Theme.muted : Theme.bg).disabled(topic.trimmed.isEmpty)
                    Text("O por escrito").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted)
                    Flow {
                        Chip(title: "Explícame desde cero", icon: "lightbulb") { start("Explícame «%@» desde cero, con ejemplos.") }
                        Chip(title: "Resumen para examen", icon: "doc.plaintext") { start("Hazme un resumen de «%@» para examen: conceptos clave, lo que suelen preguntar y errores comunes.") }
                        Chip(title: "Yo te lo explico", icon: "person.wave.2") { start("Te voy a explicar «%@» con mis palabras para que me corrijas. Primero dime en una frase qué debería cubrir mi explicación.") }
                        Chip(title: "Chat libre", icon: "text.bubble") { open = SessionLink(id: Tutor.open(topic: topic.trimmed, subject: subjectID)); topic = "" }
                    }
                }.padding(.vertical, 6)
            }.row()
            let list = store.data.tutorSessions.filter { !$0.messages.isEmpty }.sorted { $0.updatedAt > $1.updatedAt }
            if !list.isEmpty {
                Section("Clases anteriores") {
                    ForEach(list) { s in
                        Button { open = SessionLink(id: s.id) } label: {
                            HStack(spacing: 12) {
                                Circle().fill((store.subject(s.subjectID)?.tint ?? .cyan).color).frame(width: 10, height: 10)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(s.topic).lineLimit(1)
                                    Text([store.subject(s.subjectID)?.name, Fmt.day(s.updatedAt)].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
                                }
                                Spacer()
                                Image(systemName: "chevron.right").font(.caption).foregroundStyle(Theme.muted)
                            }.contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .swipeActions { Button("Eliminar", systemImage: "trash", role: .destructive) { Tutor.delete(s) } }
                    }
                }.row()
            }
        }
        .jarvisList()
        .scrollDismissesKeyboard(.interactively)
        .navigationDestination(item: $open) { TutorChat(id: $0.id) }
        .fullScreenCover(item: $lesson) { l in LessonView(id: l.id) { id in Task { try? await Task.sleep(for: .milliseconds(500)); open = SessionLink(id: id) } } }
        .onAppear { follow() }
        .onChange(of: router.tutorSession) { follow() }
        .onChange(of: router.lesson) { follow() }
    }

    private func follow() {
        // Limpia las clases que se abrieron y nunca se usaron.
        let empty = store.data.tutorSessions.filter { $0.messages.isEmpty && $0.id != router.tutorSession && Tutor.pending[$0.id] == nil && $0.id != open?.id }
        for s in empty { store.remove(s.id, from: \.tutorSessions) }
        if let id = router.lesson {
            router.lesson = nil
            // Espera a que se cierre la hoja desde la que se pidió: iOS no deja abrir dos a la vez.
            Task { try? await Task.sleep(for: .milliseconds(600)); lesson = SessionLink(id: id) }
        }
        guard let id = router.tutorSession else { return }
        router.tutorSession = nil
        // La navegación se ignora si la vista apenas está entrando.
        Task { try? await Task.sleep(for: .milliseconds(150)); open = SessionLink(id: id) }
    }

    private func startClass() {
        let t = topic.trimmed
        guard !t.isEmpty else { return }
        lesson = SessionLink(id: Tutor.open(topic: t, subject: subjectID, level: level))
        topic = ""
    }

    private func start(_ template: String) {
        let t = topic.trimmed
        guard !t.isEmpty else { return }
        open = SessionLink(id: Tutor.open(topic: t, subject: subjectID, first: template.replacingOccurrences(of: "%@", with: t)))
        topic = ""
    }
}

struct KeyBanner: View {
    @EnvironmentObject private var router: Router
    var body: some View {
        Section {
            VStack(alignment: .leading, spacing: 10) {
                Tip(text: "Falta conectar el cerebro de IA. Es gratis y toma dos minutos.", icon: "key.fill", color: Theme.amber)
                Button("Poner mi clave") { router.showSettings = true }.font(.subheadline.bold())
            }
        }.row()
    }
}

struct TutorChat: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var voice: Voice
    @StateObject private var tutor = Tutor()
    let id: UUID
    @State private var draft = ""
    @State private var files: [ChatMessage.Attachment] = []
    @State private var photos: [PhotosPickerItem] = []
    @State private var pickPhotos = false
    @State private var camera = false
    @State private var pickFile = false
    @State private var quiz: QuizRequest?
    @State private var lesson = false
    @State private var note: String?
    @FocusState private var typing: Bool

    private var session: TutorSession? { store.data.tutorSessions.first { $0.id == id } }
    private let follow = [("No entendí, otra forma", "No entendí. Explícamelo de otra forma, más sencillo."), ("Más ejemplos", "Dame dos ejemplos más, distintos."),
                          ("Analogía", "Explícamelo con una analogía de la vida diaria."), ("Caso práctico", "Ponme un caso práctico para resolver y espera mi respuesta."),
                          ("Lo clave", "Dime lo clave en cinco puntos.")]

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: 14) {
                    if let s = session {
                        if s.messages.isEmpty { EmptyNote(icon: "brain.head.profile", title: "¿Por dónde empezamos?", text: "Escribe tu duda o manda una foto de tus apuntes, del pizarrón o un PDF.") }
                        ForEach(s.messages) { m in
                            ChatBubble(message: m).id(m.id).contextMenu {
                                Button("Copiar", systemImage: "doc.on.doc") { UIPasteboard.general.string = m.text }
                                Button("Leer en voz alta", systemImage: "speaker.wave.2") { voice.speak(m.text, settings: store.data.settings) }
                            }
                        }
                    }
                    if tutor.busy {
                        if tutor.partial.isEmpty {
                            HStack(spacing: 10) { Orb(phase: .thinking, level: 0).frame(width: 44, height: 44); Text("Pensando cómo explicarlo…").foregroundStyle(Theme.muted); Spacer() }
                        } else { ChatBubble(message: ChatMessage(role: .jarvis, text: tutor.partial)) }
                    }
                    if let e = tutor.error {
                        VStack(alignment: .leading, spacing: 10) {
                            Tip(text: e, icon: "exclamationmark.triangle", color: Theme.red)
                            if session?.messages.last?.role == .user { Button("Reintentar") { tutor.run(id) }.font(.subheadline.bold()) }
                        }.card()
                    }
                    if let note { Tip(text: note, icon: "checkmark.circle.fill", color: Theme.green).card() }
                    if !tutor.busy, session?.messages.last?.role == .jarvis {
                        Flow { ForEach(follow, id: \.0) { f in Chip(title: f.0) { tutor.send(f.1, to: id) } } }
                    }
                    Color.clear.frame(height: 1).id("fin")
                }.padding(16)
            }
            .scrollDismissesKeyboard(.interactively)
            .onChange(of: session?.messages.count) { withAnimation { proxy.scrollTo("fin", anchor: .bottom) } }
            .onAppear { proxy.scrollTo("fin", anchor: .bottom) }
        }
        .background(Theme.bg.ignoresSafeArea())
        .safeAreaInset(edge: .bottom) { input }
        .navigationTitle(session?.topic.isEmpty == false ? session!.topic : "Maestro")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button("Explícamelo en el pizarrón", systemImage: "person.wave.2") { voice.stop(); lesson = true }
                    Button("Hazme un quiz", systemImage: "questionmark.bubble") { if let s = session { quiz = QuizRequest(session: s) } }
                    Button("Crear tarjetas de estudio", systemImage: "rectangle.on.rectangle.angled") { cards() }
                    Button("Guardar como tema visto", systemImage: "bookmark") { log() }
                    if voice.phase == .speaking { Button("Callar", systemImage: "speaker.slash") { voice.stop() } }
                    else { Button("Leer la última respuesta", systemImage: "speaker.wave.2") { if let m = session?.messages.last(where: { $0.role == .jarvis }) { voice.speak(m.text, settings: store.data.settings) } } }
                } label: { Image(systemName: "ellipsis.circle") }
                .disabled(session?.messages.isEmpty ?? true || tutor.busy)
                .accessibilityLabel("Más opciones")
            }
        }
        .photosPicker(isPresented: $pickPhotos, selection: $photos, maxSelectionCount: 4, matching: .images)
        .onChange(of: photos) { _, items in load(items) }
        .fullScreenCover(isPresented: $camera) { CameraPicker { if let i = $0 { attach(i) } }.ignoresSafeArea() }
        .fileImporter(isPresented: $pickFile, allowedContentTypes: [.pdf]) { attachPDF($0) }
        .fullScreenCover(item: $quiz) { QuizView(request: $0) }
        .fullScreenCover(isPresented: $lesson) { LessonView(id: id) { _ in } }
        .onAppear { if let first = Tutor.pending.removeValue(forKey: id) { tutor.send(first, to: id) } }
        .onDisappear { if voice.phase == .speaking { voice.stop() } }
    }

    private var input: some View {
        VStack(spacing: 8) {
            if !files.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(files, id: \.file) { f in
                            Button { files.removeAll { $0.file == f.file }; try? FileManager.default.removeItem(at: Store.attachment(f.file)) } label: {
                                Label(f.name, systemImage: "xmark.circle.fill").font(.caption).padding(.horizontal, 10).padding(.vertical, 8).background(Theme.cardHi, in: Capsule())
                            }.buttonStyle(.plain).accessibilityLabel("Quitar \(f.name)")
                        }
                    }
                }
            }
            HStack(alignment: .bottom, spacing: 10) {
                Menu {
                    Button("Tomar foto", systemImage: "camera") { camera = true }.disabled(!UIImagePickerController.isSourceTypeAvailable(.camera))
                    Button("Elegir de Fotos", systemImage: "photo.on.rectangle") { pickPhotos = true }
                    Button("PDF", systemImage: "doc") { pickFile = true }
                } label: { Image(systemName: "plus").font(.headline).frame(width: 44, height: 44).background(Theme.cardHi, in: Circle()) }
                .accessibilityLabel("Adjuntar")
                TextField("Pregunta lo que sea", text: $draft, axis: .vertical).lineLimit(1...6).focused($typing)
                    .padding(.horizontal, 16).padding(.vertical, 11).background(Theme.cardHi, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                Button {
                    if tutor.busy { tutor.stop() } else { tutor.send(draft, attachments: files, to: id); draft = ""; files = []; typing = false; note = nil }
                } label: {
                    Image(systemName: tutor.busy ? "stop.fill" : "arrow.up").font(.headline).foregroundStyle(Theme.bg).frame(width: 44, height: 44).background(Theme.accent, in: Circle())
                }
                .disabled(!tutor.busy && draft.trimmed.isEmpty && files.isEmpty)
                .accessibilityLabel(tutor.busy ? "Detener" : "Enviar")
            }
        }.padding(.horizontal, 16).padding(.vertical, 8).background(Theme.bg)
    }

    private func cards() {
        guard let s = session else { return }
        Task { let n = await tutor.makeCards(s); if n > 0 { note = "\(n) tarjetas listas en Temas." } }
    }

    private func log() {
        guard let s = session else { return }
        if store.data.topics.contains(where: { $0.title.plain == s.topic.plain && $0.subjectID == s.subjectID }) { note = "Ese tema ya estaba en tu bitácora."; return }
        let r = Review.first(.masOMenos, now: Date())
        store.data.topics.append(TopicLog(subjectID: s.subjectID, date: Date(), title: s.topic, stage: r.stage, nextReview: r.date))
        note = "Guardado en Temas. Te recuerdo repasarlo mañana."
    }

    private func attach(_ image: UIImage) { if let a = Attachments.save(image) { files.append(a) } }

    private func load(_ items: [PhotosPickerItem]) {
        guard !items.isEmpty else { return }
        photos = []
        Task { for i in items { if let d = try? await i.loadTransferable(type: Data.self), let img = UIImage(data: d) { attach(img) } } }
    }

    private func attachPDF(_ r: Result<URL, Error>) {
        guard case .success(let url) = r else { return }
        do { files.append(try Attachments.savePDF(url)) } catch { tutor.error = (error as? Attachments.Failure)?.text ?? "No pude abrir ese PDF." }
    }
}

enum Attachments {
    struct Failure: Error { let text: String }

    /// Reduce la foto a 1600 px: suficiente para leer un pizarrón y ligera para mandar.
    static func jpeg(_ image: UIImage) -> Data? {
        let scale = min(1, 1600 / max(image.size.width, image.size.height, 1))
        let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1
        return UIGraphicsImageRenderer(size: size, format: f).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }.jpegData(compressionQuality: 0.72)
    }

    static func save(_ image: UIImage) -> ChatMessage.Attachment? {
        guard let d = jpeg(image) else { return nil }
        let name = UUID().uuidString + ".jpg"
        guard (try? d.write(to: Store.attachment(name))) != nil else { return nil }
        return .init(file: name, mime: "image/jpeg", name: "Foto")
    }

    static func savePDF(_ url: URL) throws -> ChatMessage.Attachment {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        let d = try Data(contentsOf: url)
        guard d.count < 12_000_000 else { throw Failure(text: "Ese PDF pesa más de 12 MB. Manda solo las páginas que necesitas.") }
        let name = UUID().uuidString + ".pdf"
        try d.write(to: Store.attachment(name))
        return .init(file: name, mime: "application/pdf", name: url.lastPathComponent)
    }
}

struct CameraPicker: UIViewControllerRepresentable {
    let done: (UIImage?) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let c = UIImagePickerController()
        c.sourceType = UIImagePickerController.isSourceTypeAvailable(.camera) ? .camera : .photoLibrary
        c.delegate = context.coordinator
        return c
    }
    func updateUIViewController(_ c: UIImagePickerController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ p: CameraPicker) { parent = p }
        func imagePickerController(_ p: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            parent.done(info[.originalImage] as? UIImage); parent.dismiss()
        }
        func imagePickerControllerDidCancel(_ p: UIImagePickerController) { parent.dismiss() }
    }
}
