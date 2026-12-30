import SwiftUI

struct HomeView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @EnvironmentObject private var brain: Brain
    @EnvironmentObject private var voice: Voice
    @EnvironmentObject private var calendar: CalendarReader
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var draft = ""
    @State private var showChat = false
    @FocusState private var typing: Bool

    private let suggestions = ["¿Qué tengo hoy?", "¿Qué tareas debo?", "¿A qué hora me duermo?", "¿Cuánto llevo ahorrado?"]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 18) {
                    if !typing { orb }
                    exchange
                    if !typing {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) { ForEach(suggestions, id: \.self) { s in Chip(title: s) { send(s, spoken: false) } } }
                        }
                        .contentMargins(.horizontal, 16, for: .scrollContent)
                        .padding(.horizontal, -16)
                        TimelineView(.everyMinute) { tl in HomeCards(now: tl.date) }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 12)
            }
            .scrollDismissesKeyboard(.immediately)
            .background { background }
            .safeAreaInset(edge: .bottom) { inputBar }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button { showChat = true } label: { Image(systemName: "text.bubble") }.accessibilityLabel("Conversación")
                }
                ToolbarItem(placement: .principal) {
                    Text("J.A.R.V.I.S.").font(.footnote.weight(.semibold)).tracking(6).foregroundStyle(Theme.text)
                }
                SettingsButton()
            }
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $showChat) { ChatSheet() }
        }
        .onAppear {
            voice.onCommand = { text in send(text, spoken: true) }
            startIfAsked()
        }
        .onChange(of: router.wantsToListen) { startIfAsked() }
        .onChange(of: store.data.settings.handsFree) { _, on in on ? voice.settle(handsFree: true) : voice.stop() }
        .onChange(of: router.tab) { _, tab in if tab != .jarvis, voice.phase == .waiting || voice.phase == .listening { voice.stop() } }
        .task(id: router.tab) {
            // Manos libres: espera su nombre mientras esta pantalla está abierta.
            if router.tab == .jarvis, store.data.settings.handsFree, store.data.profile.onboarded, voice.phase == .idle, !router.wantsToListen { await voice.waitForName() }
        }
    }

    private func startIfAsked() {
        guard router.wantsToListen else { return }
        router.wantsToListen = false
        Task {
            try? await Task.sleep(for: .milliseconds(400)) // deja que la app termine de abrir
            await voice.listen()
        }
    }

    private func send(_ text: String, spoken: Bool) {
        let clean = text.trimmed
        guard !clean.isEmpty, !brain.busy else { voice.settle(handsFree: store.data.settings.handsFree); return }
        draft = ""
        typing = false
        voice.thinking()
        Task {
            let tab = router.tab
            let answer = await brain.ask(clean)
            // Si mientras tanto empezó una clase, la respuesta queda escrita sin interrumpir al maestro.
            guard voice.classroom == nil else { return }
            let s = store.data.settings
            if s.voiceReplies || spoken {
                voice.speak(answer, settings: s, thenListen: spoken && s.keepListening && router.tab == tab)
            } else {
                voice.settle(handsFree: s.handsFree)
            }
        }
    }

    // MARK: Partes

    private var background: some View {
        ZStack {
            Theme.bg
            RadialGradient(colors: [Color(red: 0.06, green: 0.20, blue: 0.55).opacity(0.75), .clear], center: UnitPoint(x: 0.5, y: 0.2), startRadius: 10, endRadius: 440)
        }
        .ignoresSafeArea()
    }

    private var status: String {
        switch voice.phase {
        case .idle: "Tócame para hablar"
        case .waiting: "Di «Jarvis»"
        case .listening: "Escuchando"
        case .thinking: "Pensando"
        case .speaking: "Hablando"
        }
    }

    private var orb: some View {
        Button { voice.toggle(handsFree: store.data.settings.handsFree) } label: {
            VStack(spacing: 4) {
                Orb(phase: voice.phase, level: voice.level).frame(width: 264, height: 264)
                Text(status.uppercased()).font(.caption2.weight(.semibold)).tracking(3).foregroundStyle(voice.phase == .idle ? Theme.muted : Theme.accent)
                    .contentTransition(.opacity)
            }
        }
        .buttonStyle(.plain)
        .sensoryFeedback(.impact(weight: .light), trigger: voice.phase == .listening)
        .accessibilityLabel("Jarvis. \(status)")
        .accessibilityHint("Toca dos veces para hablar o detener")
    }

    /// Lo último que se dijo, como en una conversación.
    @ViewBuilder private var exchange: some View {
        let chat = store.data.chat
        VStack(spacing: 10) {
            if voice.phase == .listening, !voice.transcript.isEmpty {
                Text(voice.transcript).font(.title3).foregroundStyle(Theme.text).multilineTextAlignment(.center)
            } else if let p = voice.problem {
                Tip(text: p, icon: "mic.slash", color: Theme.red).card()
            } else if let last = chat.last {
                if let q = chat.last(where: { $0.role == .user }) {
                    Text(q.text).font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.center).lineLimit(2)
                }
                if last.role != .user {
                    Text(last.text)
                        .font(last.role == .notice ? .subheadline : .title3)
                        .foregroundStyle(last.role == .notice ? Theme.amber : Theme.text)
                        .multilineTextAlignment(.center)
                        .textSelection(.enabled)
                        .fixedSize(horizontal: false, vertical: true)
                    ActionList(actions: last.actions)
                    if brain.canUndo, !last.actions.isEmpty {
                        Button("Deshacer", systemImage: "arrow.uturn.backward") { withAnimation { brain.undo() } }.font(.subheadline)
                    }
                }
            } else {
                Text(greeting).font(.title3).foregroundStyle(Theme.text).multilineTextAlignment(.center)
            }
        }
        .padding(.horizontal, 8)
        .frame(maxWidth: .infinity)
        .animation(reduceMotion ? nil : .easeOut(duration: 0.25), value: chat.last?.id)
    }

    private var greeting: String {
        let h = Calendar.current.component(.hour, from: Date()), n = store.data.profile.callName
        return (h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches") + (n.isEmpty ? "." : ", \(n).") + " ¿En qué te ayudo?"
    }

    private var inputBar: some View {
        HStack(spacing: 10) {
            TextField("Escríbele a Jarvis", text: $draft, axis: .vertical)
                .lineLimit(1...4)
                .focused($typing)
                .submitLabel(.send)
                .onSubmit { send(draft, spoken: false) }
                .padding(.horizontal, 16).padding(.vertical, 11)
                .background(Theme.cardHi, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            Button {
                if draft.trimmed.isEmpty { typing = false; voice.toggle(handsFree: store.data.settings.handsFree) } else { send(draft, spoken: false) }
            } label: {
                Image(systemName: draft.trimmed.isEmpty ? (voice.phase == .listening ? "stop.fill" : "mic.fill") : "arrow.up")
                    .font(.headline).foregroundStyle(Theme.bg)
                    .frame(width: 44, height: 44)
                    .background(Theme.accent, in: Circle())
                    .contentTransition(.symbolEffect(.replace))
            }
            .disabled(brain.busy)
            .accessibilityLabel(draft.trimmed.isEmpty ? "Hablar" : "Enviar")
        }
        .padding(.horizontal, 16).padding(.top, 20).padding(.bottom, 8)
        // Tapa las tarjetas que pasan por debajo.
        .background { LinearGradient(stops: [.init(color: Theme.bg.opacity(0), location: 0), .init(color: Theme.bg, location: 0.35)], startPoint: .top, endPoint: .bottom).ignoresSafeArea() }
    }
}

struct ActionList: View {
    let actions: [String]
    var body: some View {
        if !actions.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                ForEach(actions, id: \.self) { a in
                    Label(a, systemImage: "checkmark.circle.fill").font(.subheadline).foregroundStyle(Theme.green)
                }
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
            .background(Theme.green.opacity(0.12), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
    }
}

/// Lo que importa ahora mismo: siguiente cosa, entregas, sueño y dinero.
struct HomeCards: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @EnvironmentObject private var calendar: CalendarReader
    let now: Date

    var body: some View {
        let agenda = Agenda(data: store.data, events: calendar.visible(store.data))
        VStack(spacing: 10) {
            if let n = next(agenda) {
                tile(n.icon, n.color, n.title, n.detail, wide: true) { router.open("dia") }
            }
            HStack(spacing: 10) {
                let pending = agenda.pending, late = agenda.overdue(now: now).count
                tile("checklist", late > 0 ? Theme.red : Theme.accent,
                     pending.isEmpty ? "Sin tareas" : "\(pending.count) \(pending.count == 1 ? "pendiente" : "pendientes")",
                     late > 0 ? "\(late) \(late == 1 ? "atrasada" : "atrasadas")" : pending.first.map { "Próxima: \(Fmt.day($0.due, now: now))" } ?? "Vas al corriente") { router.open("tareas") }
                let night = SleepPlanner(data: store.data).night(wakingOn: sleepDay)
                tile("moon.stars.fill", Theme.violet, "Duerme \(Fmt.time(night.bed))", "Despiertas \(Fmt.time(night.wake))") { router.open("sueno") }
            }
            HStack(spacing: 10) {
                let f = Finance(money: store.data.money, now: now)
                tile("banknote.fill", Theme.green, Fmt.money(f.available), "Disponible") { router.open("dinero") }
                tile("star.fill", Theme.amber, Fmt.money(f.saved), "Ahorrado") { router.open("metas") }
            }
        }
    }

    private var sleepDay: Date { Calendar.current.component(.hour, from: now) < 5 ? now : Calendar.current.adding(days: 1, to: now) }

    /// Lo que está pasando o lo que sigue hoy; si ya no hay nada, la próxima clase.
    private func next(_ agenda: Agenda) -> (icon: String, color: Color, title: String, detail: String)? {
        let m = Calendar.current.minute(now)
        let todays = agenda.items(on: now).filter { [.classSession, .gym, .activity, .calendar].contains($0.kind) && !($0.kind == .gym && $0.done) && $0.detail != "Todo el día" }
        if let i = todays.first(where: { ($0.end ?? $0.start) > m }) {
            let going = i.start <= m
            let when = going ? "Ahora, hasta las \(Fmt.time(i.end ?? i.start))" : "En \(Fmt.duration(i.start - m)), a las \(Fmt.time(i.start))"
            return (i.kind.icon, i.tint.color, i.title, [when, i.kind == .activity || i.kind == .calendar ? "" : i.detail].filter { !$0.isEmpty }.joined(separator: " · "))
        }
        guard let n = agenda.nextClass(now: now) else { return nil }
        let s = agenda.subject(n.session.subjectID)
        return (AgendaItem.Kind.classSession.icon, (s?.tint ?? .cyan).color, s?.name ?? "Clase", Fmt.dayTime(n.date, now: now).capitalizedFirst + (n.session.room.isEmpty ? "" : " · \(n.session.room)"))
    }

    private func tile(_ icon: String, _ color: Color, _ title: String, _ detail: String, wide: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                IconBadge(icon: icon, color: color)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.headline).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.7)
                    Text(detail).font(.caption).foregroundStyle(Theme.muted).lineLimit(1).minimumScaleFactor(0.8)
                }
                Spacer(minLength: 0)
            }
            .card(12)
        }
        .buttonStyle(.plain)
    }
}

extension AgendaItem.Kind {
    var icon: String {
        switch self {
        case .wake: "sunrise.fill"
        case .classSession: "graduationcap.fill"
        case .gym: "dumbbell.fill"
        case .activity: "calendar"
        case .task: "flag.fill"
        case .reminder: "bell.fill"
        case .calendar: "calendar.badge.clock"
        case .bed: "moon.stars.fill"
        }
    }
}

struct ChatSheet: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    @State private var confirm = false

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(spacing: 12) {
                        if store.data.chat.isEmpty { EmptyNote(icon: "text.bubble", title: "Sin mensajes", text: "Aquí queda lo que hables con Jarvis.") }
                        ForEach(store.data.chat) { m in ChatBubble(message: m).id(m.id) }
                    }
                    .padding(16)
                }
                .onAppear { if let id = store.data.chat.last?.id { proxy.scrollTo(id, anchor: .bottom) } }
            }
            .background(Theme.bg)
            .navigationTitle("Conversación")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } }
                ToolbarItem(placement: .destructiveAction) { Button("Borrar", role: .destructive) { confirm = true }.disabled(store.data.chat.isEmpty) }
            }
            .confirmationDialog("¿Borrar la conversación?", isPresented: $confirm, titleVisibility: .visible) {
                Button("Borrar conversación", role: .destructive) { store.data.chat = [] }
            } message: { Text("Tus tareas, clases y dinero no se tocan.") }
        }
        .presentationBackground(Theme.bg)
    }
}

struct ChatBubble: View {
    let message: ChatMessage

    var body: some View {
        let mine = message.role == .user
        HStack {
            if mine { Spacer(minLength: 48) }
            VStack(alignment: .leading, spacing: 8) {
                ForEach(message.attachments, id: \.file) { AttachmentView(attachment: $0) }
                if mine || message.role == .notice {
                    Text(message.text).foregroundStyle(message.role == .notice ? Theme.amber : Theme.text).textSelection(.enabled)
                } else {
                    MarkdownView(text: message.text)
                }
                ActionList(actions: message.actions)
            }
            .padding(14)
            .background(mine ? Color(red: 0.09, green: 0.26, blue: 0.52) : Theme.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            if !mine { Spacer(minLength: 0) }
        }
    }
}

struct AttachmentView: View {
    let attachment: ChatMessage.Attachment
    var body: some View {
        if attachment.mime.hasPrefix("image"), let img = UIImage(contentsOfFile: Store.attachment(attachment.file).path) {
            Image(uiImage: img).resizable().scaledToFill().frame(maxWidth: 220, maxHeight: 180).clipShape(RoundedRectangle(cornerRadius: 12))
                .accessibilityLabel("Foto adjunta")
        } else {
            Label(attachment.name, systemImage: "doc.richtext").font(.subheadline)
        }
    }
}
