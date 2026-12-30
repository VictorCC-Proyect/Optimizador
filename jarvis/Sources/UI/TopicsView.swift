import SwiftUI

/// Bitácora de lo visto en clase, repasos espaciados y tarjetas.
struct TopicsView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @State private var editing: TopicDraft?
    @State private var quiz: QuizRequest?
    @State private var cards = false

    var body: some View {
        let now = Date(), cal = Calendar.current
        let agenda = Agenda(data: store.data)
        let missing = agenda.classes(on: now).filter { c in
            cal.at(c.start, on: now) <= now && !store.data.topics.contains { $0.subjectID == c.subjectID && cal.isDate($0.date, inSameDayAs: now) }
        }
        let due = store.data.topics.filter { $0.nextReview.map { $0 <= now } ?? false }.sorted { $0.nextReview! < $1.nextReview! }
        let dueCards = store.data.flashcards.filter { $0.due <= now }.count

        List {
            if !missing.isEmpty {
                Section("Hoy tuviste clase") {
                    ForEach(missing) { c in
                        let s = agenda.subject(c.subjectID)
                        Button { editing = TopicDraft(topic: nil, subjectID: c.subjectID) } label: {
                            Label("¿Qué viste en \(s?.name ?? "clase")?", systemImage: "square.and.pencil").foregroundStyle((s?.tint ?? .cyan).color)
                        }
                    }
                }.row()
            }
            Section {
                Button("Anotar un tema", systemImage: "plus.circle.fill") { editing = TopicDraft(topic: nil, subjectID: nil) }
                if !store.data.flashcards.isEmpty {
                    Button { cards = true } label: {
                        Label(dueCards > 0 ? "Repasar \(dueCards) \(dueCards == 1 ? "tarjeta" : "tarjetas")" : "Tarjetas al día (\(store.data.flashcards.count))", systemImage: "rectangle.on.rectangle.angled")
                    }.disabled(dueCards == 0)
                }
            }.row()
            if !due.isEmpty {
                Section { ForEach(due) { t in ReviewRow(topic: t) { quiz = QuizRequest(topic: t) } } } header: { Text("Toca repasar") } footer: {
                    Text("Cada repaso acertado se aleja más: 3, 7, 14, 30 y 60 días. Si no te acuerdas, vuelve mañana.")
                }.row()
            }
            if store.data.topics.isEmpty {
                Section { EmptyNote(icon: "brain", title: "¿Qué viste hoy en clase?", text: "Anota el tema y qué tanto le entendiste. Te lo explico, te hago quizzes y te recuerdo repasarlo antes de que se te olvide.") }.row()
            } else {
                let recent = store.data.topics.sorted { $0.date > $1.date }
                Section("Temas vistos") {
                    ForEach(recent.prefix(60)) { t in
                        Button { editing = TopicDraft(topic: t, subjectID: t.subjectID) } label: { TopicRow(topic: t) }.buttonStyle(.plain)
                            .swipeActions { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(t.id, from: \.topics) } }
                    }
                }.row()
            }
            if !store.data.quizzes.isEmpty {
                Section("Quizzes") {
                    ForEach(store.data.quizzes.suffix(10).reversed()) { q in
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(q.topic).lineLimit(1)
                                Text([store.subject(q.subjectID)?.name, Fmt.day(q.date)].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
                            }
                            Spacer()
                            Text("\(q.score)/\(q.total)").font(.headline.monospacedDigit()).foregroundStyle(q.score * 10 >= q.total * 7 ? Theme.green : Theme.amber)
                        }
                    }
                }.row()
            }
        }
        .jarvisList()
        .animation(.default, value: store.data.topics)
        .sheet(item: $editing) { TopicEditor(draft: $0) }
        .fullScreenCover(item: $quiz) { QuizView(request: $0) }
        .fullScreenCover(isPresented: $cards) { FlashcardsView() }
    }
}

struct TopicRow: View {
    @EnvironmentObject private var store: Store
    let topic: TopicLog
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: topic.understanding.icon).foregroundStyle(topic.understanding.color).accessibilityLabel(topic.understanding.title)
            VStack(alignment: .leading, spacing: 2) {
                Text(topic.title).lineLimit(2)
                Text([store.subject(topic.subjectID)?.name, Fmt.day(topic.date)].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
            }
            Spacer()
        }.contentShape(Rectangle())
    }
}

struct ReviewRow: View {
    @EnvironmentObject private var store: Store
    let topic: TopicLog
    let quiz: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            TopicRow(topic: topic)
            HStack(spacing: 8) {
                Chip(title: "Quiz", icon: "questionmark.bubble", on: true, action: quiz)
                Chip(title: "Me acuerdo") { store.review(topic.id, remembered: true) }
                Chip(title: "No me acuerdo") { store.review(topic.id, remembered: false) }
            }
        }.padding(.vertical, 4)
    }
}

extension Store {
    func review(_ id: UUID, remembered: Bool) {
        guard let i = data.topics.firstIndex(where: { $0.id == id }) else { return }
        let r = Review.next(stage: data.topics[i].stage, remembered: remembered, now: Date())
        data.topics[i].stage = r.stage
        data.topics[i].nextReview = r.date
        data.topics[i].understanding = remembered ? .bien : .masOMenos
    }
}

struct TopicDraft: Identifiable {
    let id = UUID()
    let topic: TopicLog?
    let subjectID: UUID?
}

struct TopicEditor: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @Environment(\.dismiss) private var dismiss
    let draft: TopicDraft
    @State private var t: TopicLog

    init(draft: TopicDraft) {
        self.draft = draft
        _t = State(initialValue: draft.topic ?? TopicLog(subjectID: draft.subjectID, date: Date(), title: ""))
    }

    var body: some View {
        EditorSheet(title: draft.topic == nil ? "Tema de clase" : "Tema", canSave: !t.title.trimmed.isEmpty, save: save) {
            Section {
                SubjectPicker(id: $t.subjectID)
                TextField("¿Qué tema vieron?", text: $t.title, axis: .vertical).font(.headline)
                DatePicker("Día", selection: $t.date, in: ...Date(), displayedComponents: .date)
            }
            Section("¿Le entendiste?") {
                HStack(spacing: 8) {
                    ForEach(Understanding.allCases) { u in
                        Button { t.understanding = u } label: {
                            VStack(spacing: 6) {
                                Image(systemName: u.icon).font(.title2)
                                Text(u.title).font(.caption.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
                            }
                            .foregroundStyle(t.understanding == u ? Theme.bg : u.color)
                            .frame(maxWidth: .infinity, minHeight: 64)
                            .background(t.understanding == u ? u.color : Theme.cardHi, in: RoundedRectangle(cornerRadius: 14))
                        }.buttonStyle(.plain).accessibilityAddTraits(t.understanding == u ? .isSelected : [])
                    }
                }
            }
            Section("Lo que recuerdas o apuntaste") { TextField("Ideas, dudas, ejemplos del profe…", text: $t.notes, axis: .vertical).lineLimit(3...12) }
            Section {
                Button(t.understanding == .bien ? "Guardar y reforzarlo con el maestro" : "Guardar y que me lo explique el maestro", systemImage: "brain.head.profile") {
                    save(); dismiss()
                    router.tutorSession = Tutor.open(topic: t.title, subject: t.subjectID, notes: t.notes, level: t.understanding)
                    router.open("maestro")
                }.disabled(t.title.trimmed.isEmpty)
            }
            if let old = draft.topic { Section { Button("Eliminar tema", role: .destructive) { store.remove(old.id, from: \.topics); dismiss() } } }
        }
    }

    private func save() {
        t.title = t.title.trimmed
        if draft.topic == nil || draft.topic?.understanding != t.understanding || t.nextReview == nil {
            let r = Review.first(t.understanding, now: Date())
            t.stage = r.stage; t.nextReview = r.date
        }
        store.upsert(t, in: \.topics)
    }
}

// MARK: - Quiz

struct QuizRequest: Identifiable {
    let id = UUID()
    var topicID: UUID?
    var subjectID: UUID?
    var topic: String
    var contents: [JSON]

    init(topic t: TopicLog) {
        topicID = t.id; subjectID = t.subjectID; topic = t.title
        contents = [Gemini.text("user", "Hoy repaso el tema «\(t.title)».\(t.notes.isEmpty ? "" : " Mis apuntes: \(t.notes)")\n\n\(Prompts.quizRequest(count: 5))")]
    }

    init(session s: TutorSession, count: Int = 6) {
        topicID = nil; subjectID = s.subjectID; topic = s.topic.isEmpty ? "Clase con el maestro" : s.topic
        contents = Tutor.contents(s.messages) + [Gemini.text("user", Prompts.quizRequest(count: count))]
    }
}

struct QuizView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @Environment(\.dismiss) private var dismiss
    let request: QuizRequest
    @State private var questions: [QuizQuestion] = []
    @State private var index = 0
    @State private var picked: Int?
    @State private var score = 0
    @State private var missed: [String] = []
    @State private var error: String?
    @State private var saved = false

    var body: some View {
        NavigationStack {
            Group {
                if let error {
                    EmptyNote(icon: "exclamationmark.bubble", title: "No pude hacer el quiz", text: error, button: "Intentar de nuevo") { self.error = nil; Task { await load() } }
                } else if questions.isEmpty {
                    VStack(spacing: 16) {
                        Orb(phase: .thinking, level: 0).frame(width: 180, height: 180)
                        Text("Preparando preguntas…").foregroundStyle(Theme.muted)
                    }
                } else if index < questions.count {
                    question(questions[index])
                } else {
                    results
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle(request.topic)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } } }
        }
        .task { if questions.isEmpty { await load() } }
    }

    private func load() async {
        #if targetEnvironment(simulator)
        if store.isDemo { questions = Demo.quiz; return }
        #endif
        do {
            let system = Prompts(data: store.data, now: Date()).tutor(subject: store.subject(request.subjectID), topic: request.topic)
            let r = try await GeminiClient().generate(system: system, contents: request.contents, schema: Prompts.quizSchema, deep: true)
            questions = QuizQuestion.parse(r.reply.text)
            if questions.isEmpty { error = "La respuesta llegó incompleta." }
        } catch is CancellationError {
        } catch let e { error = (e as? Gemini.Failure)?.message ?? e.localizedDescription }
    }

    private func question(_ q: QuizQuestion) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Pregunta \(index + 1) de \(questions.count)").font(.subheadline).foregroundStyle(Theme.muted)
                    Spacer()
                    Text("\(score) bien").font(.subheadline.monospacedDigit()).foregroundStyle(Theme.green)
                }
                Bar(progress: Double(index) / Double(questions.count), color: Theme.accent)
                Text(q.question).font(.title3.weight(.semibold)).padding(.vertical, 6).fixedSize(horizontal: false, vertical: true)
                ForEach(Array(q.options.enumerated()), id: \.offset) { i, o in
                    let right = picked != nil && i == q.correct, wrong = picked == i && i != q.correct
                    Button { pick(i, q) } label: {
                        HStack(spacing: 12) {
                            Text(o).multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
                            Spacer()
                            if right { Image(systemName: "checkmark.circle.fill").foregroundStyle(Theme.green) }
                            if wrong { Image(systemName: "xmark.circle.fill").foregroundStyle(Theme.red) }
                        }
                        .foregroundStyle(Theme.text).padding(16).frame(maxWidth: .infinity, alignment: .leading)
                        .background(right ? Theme.green.opacity(0.18) : wrong ? Theme.red.opacity(0.18) : Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }.buttonStyle(.plain).disabled(picked != nil)
                }
                if picked != nil {
                    if !q.explanation.isEmpty { Tip(text: q.explanation).card() }
                    Button { next() } label: { Text(index + 1 == questions.count ? "Ver resultado" : "Siguiente").frame(maxWidth: .infinity, minHeight: 32) }
                        .buttonStyle(.borderedProminent).foregroundStyle(Theme.bg)
                }
            }.padding(20)
        }
        .sensoryFeedback(trigger: picked) { _, new in new == nil ? nil : new == q.correct ? .success : .error }
    }

    private func pick(_ i: Int, _ q: QuizQuestion) {
        withAnimation(.easeOut(duration: 0.2)) { picked = i }
        if i == q.correct { score += 1 } else { missed.append(q.question) }
    }

    private func next() {
        withAnimation { index += 1; picked = nil }
        guard index == questions.count, !saved else { return }
        saved = true
        store.data.quizzes.append(QuizResult(date: Date(), subjectID: request.subjectID, topic: request.topic, score: score, total: questions.count, missed: missed))
        if let id = request.topicID { store.review(id, remembered: score * 10 >= questions.count * 7) }
    }

    private var results: some View {
        let ratio = Double(score) / Double(max(1, questions.count))
        return VStack(spacing: 18) {
            ProgressRing(progress: ratio, color: ratio >= 0.7 ? Theme.green : Theme.amber, width: 14).frame(width: 150, height: 150)
                .overlay { Text("\(score)/\(questions.count)").font(.system(size: 34, weight: .bold, design: .rounded)) }
            Text(ratio == 1 ? "Perfecto." : ratio >= 0.7 ? "Bien. Ya casi lo dominas." : "Hay que darle otra vuelta.").font(.title3.bold())
            if !missed.isEmpty {
                Button("Que el maestro me explique lo que fallé") {
                    let ask = "En el quiz fallé estas preguntas:\n\(missed.map { "- \($0)" }.joined(separator: "\n"))\nExplícame cada una con otro ejemplo."
                    router.tutorSession = Tutor.open(topic: request.topic, subject: request.subjectID, first: ask)
                    router.open("maestro"); dismiss()
                }.buttonStyle(.borderedProminent).foregroundStyle(Theme.bg)
            }
            Button("Terminar") { dismiss() }.padding(.top, 4)
        }.padding(24)
    }
}

// MARK: - Tarjetas

struct FlashcardsView: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    @State private var queue: [Flashcard] = []
    @State private var flipped = false
    @State private var total = 0

    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                if let c = queue.first {
                    Bar(progress: Double(total - queue.count) / Double(max(1, total)), color: Theme.accent)
                    Spacer()
                    Button { withAnimation(.snappy) { flipped.toggle() } } label: {
                        VStack(spacing: 14) {
                            Text(flipped ? "RESPUESTA" : c.topic.uppercased()).font(.caption2.weight(.semibold)).tracking(2).foregroundStyle(Theme.muted).lineLimit(1)
                            Text(flipped ? c.back : c.front).font(.title3.weight(flipped ? .regular : .semibold)).multilineTextAlignment(.center).foregroundStyle(Theme.text)
                            if !flipped { Text("Toca para ver la respuesta").font(.caption).foregroundStyle(Theme.muted) }
                        }.frame(maxWidth: .infinity, minHeight: 260).card(24)
                    }.buttonStyle(.plain)
                    Spacer()
                    HStack(spacing: 12) {
                        answer("No me la sabía", Theme.red, false, c)
                        answer("Me la sabía", Theme.green, true, c)
                    }.opacity(flipped ? 1 : 0).disabled(!flipped)
                } else {
                    EmptyNote(icon: "checkmark.seal.fill", title: "Listo por hoy", text: "Las que fallaste vuelven mañana.", button: "Cerrar") { dismiss() }
                }
            }
            .padding(20).frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle("Tarjetas").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } }
                if let c = queue.first { ToolbarItem(placement: .destructiveAction) { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(c.id, from: \.flashcards); queue.removeFirst(); flipped = false } } }
            }
        }
        .onAppear { if total == 0 { queue = store.data.flashcards.filter { $0.due <= Date() }.shuffled(); total = queue.count } }
    }

    private func answer(_ title: String, _ color: Color, _ ok: Bool, _ c: Flashcard) -> some View {
        Button {
            var card = c
            let r = Review.next(stage: c.stage, remembered: ok, now: Date())
            card.stage = r.stage; card.due = r.date
            store.upsert(card, in: \.flashcards)
            withAnimation { queue.removeFirst(); flipped = false }
        } label: {
            Text(title).font(.headline).foregroundStyle(color).frame(maxWidth: .infinity, minHeight: 52).background(color.opacity(0.16), in: RoundedRectangle(cornerRadius: 16))
        }.buttonStyle(.plain)
    }
}
