import SwiftUI

struct SchoolView: View {
    @EnvironmentObject private var router: Router

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                PagePicker(page: $router.school)
                switch router.school {
                case .horario: ScheduleView()
                case .tareas: TasksView()
                case .temas: TopicsView()
                case .maestro: TutorHome()
                }
            }
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle("Escuela")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { SettingsButton() }
        }
    }
}

// MARK: - Horario

struct ScheduleView: View {
    @EnvironmentObject private var store: Store
    @State private var editing: ClassDraft?
    @State private var importing = false

    var body: some View {
        let agenda = Agenda(data: store.data)
        List {
            if store.data.classes.isEmpty {
                Section {
                    EmptyNote(icon: "calendar.badge.plus", title: "Arma tu horario", text: "Agrega tus clases a mano o mándame una foto o captura de tu horario y yo las acomodo.", button: "Leer mi horario de una foto") { importing = true }
                }.row()
            } else {
                WeekGrid { s in editing = ClassDraft(session: s) }.bareRow()
            }
            Section {
                Button("Agregar clase", systemImage: "plus.circle.fill") { editing = ClassDraft(session: nil) }
                if !store.data.classes.isEmpty { Button("Leer horario de una foto", systemImage: "camera.viewfinder") { importing = true } }
            }.row()

            if !store.data.classes.isEmpty {
                Section("Hoy") {
                    let today = agenda.classes(on: Date())
                    if today.isEmpty { Text(agenda.onVacation(Date()) ? "De vacaciones. Los avisos de clases están en pausa." : "Hoy no tienes clases.").foregroundStyle(Theme.muted) }
                    ForEach(today) { c in
                        Button { editing = ClassDraft(session: c) } label: { ClassRow(session: c, subject: agenda.subject(c.subjectID)) }.buttonStyle(.plain)
                    }
                }.row()
            }
            if !store.data.subjects.isEmpty {
                Section("Materias") {
                    ForEach(store.data.subjects) { s in
                        NavigationLink { SubjectDetail(id: s.id) } label: { SubjectRow(subject: s) }
                    }
                }.row()
            }
            VacationSection()
        }
        .jarvisList()
        .sheet(item: $editing) { ClassEditor(draft: $0) }
        .sheet(isPresented: $importing) { ImportView(focus: .clases) }
    }
}

struct ClassRow: View {
    let session: ClassSession
    let subject: Subject?
    var body: some View {
        HStack(spacing: 12) {
            RoundedRectangle(cornerRadius: 2).fill((subject?.tint ?? .cyan).color).frame(width: 4, height: 38)
            VStack(alignment: .leading, spacing: 2) {
                Text(subject?.name ?? "Clase").font(.headline)
                Text([session.room, subject?.teacher ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
            }
            Spacer()
            Text("\(Fmt.time(session.start)) – \(Fmt.time(session.end))").font(.subheadline.monospacedDigit()).foregroundStyle(Theme.muted)
        }
        .contentShape(Rectangle())
    }
}

struct SubjectRow: View {
    @EnvironmentObject private var store: Store
    let subject: Subject

    var body: some View {
        let g = GradeMath(grades: subject.grades, maxScore: store.data.profile.gradeMax, pass: store.data.profile.gradePass)
        HStack(spacing: 12) {
            Circle().fill(subject.tint.color).frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 2) {
                Text(subject.name)
                if subject.maxAbsences > 0 {
                    Text("Faltas: \(subject.absences) de \(subject.maxAbsences)").font(.caption)
                        .foregroundStyle(subject.absences >= subject.maxAbsences ? Theme.red : Theme.muted)
                }
            }
            Spacer()
            if let avg = g.average {
                Text(Fmt.number(avg)).font(.headline.monospacedDigit()).foregroundStyle(avg >= store.data.profile.gradePass ? Theme.green : Theme.red)
                    .accessibilityLabel("Promedio \(Fmt.number(avg))")
            }
        }
    }
}

struct VacationSection: View {
    @EnvironmentObject private var store: Store
    var body: some View {
        let on = Binding(get: { Agenda(data: store.data).onVacation(Date()) },
                         set: { store.data.profile.vacationUntil = $0 ? Calendar.current.adding(days: 7, to: Date()) : nil })
        Section {
            Toggle("Estoy de vacaciones", isOn: on)
            if on.wrappedValue {
                DatePicker("Regreso a clases", selection: Binding(get: { store.data.profile.vacationUntil ?? Date() }, set: { store.data.profile.vacationUntil = $0 }),
                           in: Calendar.current.adding(days: 1, to: Date())..., displayedComponents: .date)
            }
        } footer: { Text("Pausa los avisos de clases y ajusta tu hora de dormir hasta que regreses.") }
        .row()
    }
}

/// Horario de la semana en cuadrícula.
struct WeekGrid: View {
    @EnvironmentObject private var store: Store
    let onTap: (ClassSession) -> Void
    private let hour: CGFloat = 46

    var body: some View {
        let list = store.data.classes
        let days = [2, 3, 4, 5, 6] + (list.contains { $0.weekday == 7 } ? [7] : []) + (list.contains { $0.weekday == 1 } ? [1] : [])
        let first = (list.map(\.start).min() ?? 420) / 60, last = ((list.map(\.end).max() ?? 840) + 59) / 60
        let today = Calendar.current.weekday(Date())

        VStack(spacing: 6) {
            HStack(spacing: 4) {
                Color.clear.frame(width: 34, height: 1)
                ForEach(days, id: \.self) { d in
                    Text(Week.short[d]!).font(.caption.weight(.bold))
                        .foregroundStyle(d == today ? Theme.bg : Theme.muted)
                        .frame(width: 26, height: 26).background { if d == today { Circle().fill(Theme.accent) } }
                        .frame(maxWidth: .infinity)
                        .accessibilityLabel(Week.name(d))
                }
            }
            HStack(alignment: .top, spacing: 4) {
                ZStack(alignment: .topTrailing) {
                    ForEach(first...last, id: \.self) { h in
                        Text(Fmt.uses24h ? "\(h)" : "\(h % 12 == 0 ? 12 : h % 12)\(h < 12 ? "a" : "p")").font(.caption2.monospacedDigit()).foregroundStyle(Theme.muted)
                            .offset(y: CGFloat(h - first) * hour - 7)
                    }
                }
                .frame(width: 34, height: CGFloat(last - first) * hour, alignment: .topTrailing)
                ForEach(days, id: \.self) { d in
                    ZStack(alignment: .top) {
                        ForEach(first..<max(last, first + 1), id: \.self) { h in
                            Rectangle().fill(Theme.line.opacity(0.35)).frame(height: 0.5).offset(y: CGFloat(h - first) * hour)
                        }
                        ForEach(list.filter { $0.weekday == d }) { c in block(c, first, letters: days.count > 6 ? 7 : days.count > 5 ? 9 : 11) }
                    }
                    .frame(maxWidth: .infinity, minHeight: CGFloat(last - first) * hour, maxHeight: CGFloat(last - first) * hour, alignment: .top)
                }
            }
        }
        .padding(.top, 4)
        .card(12)
    }

    /// Acorta las palabras que no caben en la columna para que no se partan a la mitad.
    private func short(_ name: String, _ letters: Int) -> String {
        name.split(separator: " ").map { $0.count > letters ? String($0.prefix(letters - 2)) + "." : String($0) }.joined(separator: " ")
    }

    private func block(_ c: ClassSession, _ first: Int, letters: Int) -> some View {
        let s = store.subject(c.subjectID), color = (s?.tint ?? .cyan).color
        let height = max(22, CGFloat(c.end - c.start) / 60 * hour - 2)
        return Button { onTap(c) } label: {
            VStack(alignment: .leading, spacing: 1) {
                Text(short(s?.name ?? "Clase", letters)).font(.system(size: 10, weight: .bold)).lineLimit(height > 60 ? 4 : 2).minimumScaleFactor(0.8)
                if height > 40, !c.room.isEmpty { Text(c.room).font(.system(size: 9)).opacity(0.8).lineLimit(1) }
            }
            .foregroundStyle(Theme.text)
            .padding(4)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(color.opacity(0.28), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        }
        .buttonStyle(.plain)
        .frame(height: height)
        .offset(y: CGFloat(c.start - first * 60) / 60 * hour + 1)
        .accessibilityLabel("\(s?.name ?? "Clase"), \(Week.name(c.weekday)) \(Fmt.time(c.start))")
    }
}

struct ClassDraft: Identifiable {
    let id = UUID()
    let session: ClassSession?
}

struct ClassEditor: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    let draft: ClassDraft
    @State private var subjectID: UUID?
    @State private var newName = ""
    @State private var days: Set<Int> = []
    @State private var start = 8 * 60
    @State private var end = 9 * 60 + 30
    @State private var room = ""
    @State private var loaded = false

    private var name: String { newName.trimmed }

    var body: some View {
        EditorSheet(title: draft.session == nil ? "Nueva clase" : "Editar clase",
                    canSave: (subjectID != nil || !name.isEmpty) && !days.isEmpty && end > start, save: save) {
            Section("Materia") {
                if !store.data.subjects.isEmpty { SubjectPicker(id: $subjectID, none: "Nueva materia") }
                if subjectID == nil { TextField("Nombre de la materia", text: $newName) }
            }
            Section("Cuándo") {
                WeekdayPicker(days: $days)
                MinutePicker(title: "Empieza", minute: $start)
                MinutePicker(title: "Termina", minute: $end)
                if end <= start { Text("La hora de salida debe ser después de la de entrada.").font(.footnote).foregroundStyle(Theme.red) }
            }
            Section("Dónde") { TextField("Salón (opcional)", text: $room) }
            if let s = draft.session {
                Section { Button("Eliminar esta clase", role: .destructive) { store.remove(s.id, from: \.classes); dismiss() } }
            }
        }
        .onAppear {
            guard !loaded else { return }
            loaded = true
            if let s = draft.session { subjectID = s.subjectID; days = [s.weekday]; start = s.start; end = s.end; room = s.room }
        }
        .onChange(of: start) { old, new in if draft.session == nil || end <= new { end = min(1439, new + max(30, end - old)) } }
    }

    private func save() {
        var id = subjectID
        if id == nil {
            var d = store.data
            id = Actions(now: Date()).subject(name, &d, create: true)?.id
            store.data = d
        }
        guard let id else { return }
        if let s = draft.session { store.remove(s.id, from: \.classes) }
        store.data.classes += days.map { ClassSession(subjectID: id, weekday: $0, start: start, end: end, room: room.trimmed) }
    }
}

// MARK: - Materia

struct SubjectDetail: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @Environment(\.dismiss) private var dismiss
    let id: UUID
    @State private var confirm = false
    @State private var editingClass: ClassDraft?

    private var subject: Binding<Subject> {
        Binding(get: { store.subject(id) ?? Subject(name: "") }, set: { if store.subject(id) != nil { store.upsert($0, in: \.subjects) } })
    }

    var body: some View {
        let s = subject.wrappedValue
        let math = GradeMath(grades: s.grades, maxScore: store.data.profile.gradeMax, pass: store.data.profile.gradePass)
        List {
            Section {
                TextField("Nombre", text: subject.name).font(.headline)
                TextField("Docente", text: subject.teacher)
                HStack(spacing: 10) {
                    ForEach(Tint.allCases) { t in
                        Button { subject.wrappedValue.tint = t } label: {
                            Circle().fill(t.color).frame(width: 28, height: 28)
                                .overlay { if s.tint == t { Image(systemName: "checkmark").font(.caption.bold()).foregroundStyle(Theme.bg) } }
                        }.buttonStyle(.plain).accessibilityLabel("Color \(t.rawValue)")
                    }
                }
            }.row()
            Section("Clases") {
                ForEach(store.data.classes.filter { $0.subjectID == id }.sorted { (Week.ordered.firstIndex(of: $0.weekday)!, $0.start) < (Week.ordered.firstIndex(of: $1.weekday)!, $1.start) }) { c in
                    Button { editingClass = ClassDraft(session: c) } label: {
                        HStack {
                            Text(Week.name(c.weekday).capitalizedFirst)
                            Spacer()
                            Text("\(Fmt.time(c.start)) – \(Fmt.time(c.end))\(c.room.isEmpty ? "" : " · \(c.room)")").foregroundStyle(Theme.muted)
                        }.contentShape(Rectangle())
                    }.buttonStyle(.plain)
                }
            }.row()
            Section("Faltas") {
                Stepper("Llevas \(s.absences)", value: subject.absences, in: 0...99)
                Stepper(s.maxAbsences == 0 ? "Límite: sin definir" : "Límite: \(s.maxAbsences)", value: subject.maxAbsences, in: 0...99)
                if s.maxAbsences > 0 {
                    let left = s.maxAbsences - s.absences
                    Tip(text: left > 0 ? "Te \(left == 1 ? "queda 1 falta" : "quedan \(left) faltas")." : "Llegaste al límite. No faltes más.", icon: left > 1 ? "checkmark.shield" : "exclamationmark.triangle",
                        color: left > 1 ? Theme.green : left > 0 ? Theme.amber : Theme.red)
                }
            }.row()
            Section {
                ForEach(subject.grades) { $g in
                    HStack {
                        TextField("Parcial, proyecto…", text: $g.name)
                        TextField("Calif.", value: $g.score, format: .number).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(width: 56)
                        TextField("%", value: $g.weight, format: .number).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(width: 44)
                        Text("%").foregroundStyle(Theme.muted)
                    }
                    .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
                }
                .onDelete { subject.wrappedValue.grades.remove(atOffsets: $0) }
                Button("Agregar calificación", systemImage: "plus") {
                    subject.wrappedValue.grades.append(Grade(name: "", score: 0, weight: max(0, min(30, 100 - math.weightDone))))
                }
                Text(math.summary).font(.subheadline)
            } header: { Text("Calificaciones") } footer: {
                Text("Calificación y cuánto vale. Escala de 0 a \(Fmt.number(store.data.profile.gradeMax)), se aprueba con \(Fmt.number(store.data.profile.gradePass)) (cámbialo en Ajustes).\(math.weightDone > 100.01 ? " Ojo: los porcentajes suman más de 100." : "")")
            }.row()
            Section {
                Button("Estudiar con el maestro", systemImage: "brain.head.profile") { router.tutorSession = Tutor.open(topic: "", subject: id); router.school = .maestro; dismiss() }
                Button("Eliminar materia", systemImage: "trash", role: .destructive) { confirm = true }
            }.row()
        }
        .jarvisList()
        .navigationTitle(s.name)
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $editingClass) { ClassEditor(draft: $0) }
        .confirmationDialog("¿Eliminar \(s.name)?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Eliminar materia y sus clases", role: .destructive) { dismiss(); store.deleteSubject(id) }
        } message: { Text("Se borran su horario y calificaciones. Las tareas y temas se quedan sin materia.") }
    }
}
