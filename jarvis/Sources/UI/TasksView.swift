import SwiftUI

struct TasksView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var notifications: Notifications
    @State private var editing: TaskDraft?
    @State private var importing = false
    @State private var showDone = false

    private struct Group: Identifiable { var id: String; var tasks: [SchoolTask] }

    private func groups(now: Date) -> [Group] {
        let cal = Calendar.current, list = Agenda(data: store.data).pending
        func pick(_ name: String, _ f: (SchoolTask) -> Bool) -> Group { Group(id: name, tasks: list.filter(f)) }
        let d: (SchoolTask) -> Int = { cal.days(from: now, to: $0.due) }
        return [
            pick("Atrasadas") { $0.due < now },
            pick("Hoy") { $0.due >= now && d($0) == 0 },
            pick("Mañana") { d($0) == 1 },
            pick("Próximos 7 días") { (2...7).contains(d($0)) },
            pick("Más adelante") { d($0) > 7 },
        ].filter { !$0.tasks.isEmpty }
    }

    var body: some View {
        let done = store.data.tasks.filter(\.isDone).sorted { $0.doneAt! > $1.doneAt! }
        List {
            NotificationBanner()
            Section {
                Button("Agregar tarea o trabajo", systemImage: "plus.circle.fill") { editing = TaskDraft(task: nil) }
                Button("Pasar tareas de una foto o de Notas", systemImage: "doc.viewfinder") { importing = true }
            }.row()
            let g = groups(now: Date())
            if g.isEmpty {
                Section { EmptyNote(icon: "checkmark.seal", title: "Todo entregado", text: "Agrega una tarea y te aviso antes de que se venza.") }.row()
            }
            ForEach(g) { group in
                Section(group.id) { ForEach(group.tasks) { t in TaskRow(task: t) { editing = TaskDraft(task: t) } } }.row()
            }
            if !done.isEmpty {
                Section {
                    DisclosureGroup("Hechas (\(done.count))", isExpanded: $showDone) {
                        ForEach(done.prefix(40)) { t in TaskRow(task: t) { editing = TaskDraft(task: t) } }
                    }
                }.row()
            }
        }
        .jarvisList()
        .animation(.default, value: store.data.tasks)
        .sheet(item: $editing) { TaskEditor(draft: $0) }
        .sheet(isPresented: $importing) { ImportView(focus: .tareas) }
    }
}

struct NotificationBanner: View {
    @EnvironmentObject private var notifications: Notifications
    var body: some View {
        if notifications.status == .denied || notifications.status == .notDetermined {
            Section {
                VStack(alignment: .leading, spacing: 10) {
                    Tip(text: "Los avisos están apagados, así que no te puedo recordar nada.", icon: "bell.slash.fill", color: Theme.amber)
                    Button(notifications.status == .denied ? "Abrir Ajustes del iPhone" : "Activar avisos") {
                        if notifications.status == .denied, let u = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(u) }
                        else { Task { await notifications.request() } }
                    }.font(.subheadline.bold())
                }
            }.row()
        }
    }
}

struct TaskRow: View {
    @EnvironmentObject private var store: Store
    let task: SchoolTask
    let open: () -> Void

    var body: some View {
        let subject = store.subject(task.subjectID)
        let late = !task.isDone && task.due < Date()
        HStack(spacing: 12) {
            Button { withAnimation { store.toggleTask(task.id) } } label: {
                Image(systemName: task.isDone ? "checkmark.circle.fill" : "circle").font(.title2)
                    .foregroundStyle(task.isDone ? Theme.green : (subject?.tint ?? .cyan).color)
                    .frame(width: 36, height: 44)
            }
            .buttonStyle(.plain)
            .sensoryFeedback(.success, trigger: task.isDone) { _, new in new }
            .accessibilityLabel(task.isDone ? "Marcar como pendiente" : "Marcar como hecha")
            Button(action: open) {
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 6) {
                        if task.important, !task.isDone { Image(systemName: "exclamationmark.circle.fill").foregroundStyle(Theme.amber).font(.subheadline).accessibilityLabel("Importante") }
                        Text(task.title).strikethrough(task.isDone).foregroundStyle(task.isDone ? Theme.muted : Theme.text).lineLimit(2)
                    }
                    HStack(spacing: 6) {
                        Label([subject?.name, Fmt.dayTime(task.due)].compactMap { $0 }.joined(separator: " · "), systemImage: task.kind.icon).labelStyle(TightLabel())
                        if !task.subtasks.isEmpty { Text("\(task.subtasks.filter(\.done).count)/\(task.subtasks.count)") }
                    }
                    .font(.caption).foregroundStyle(late ? Theme.red : Theme.muted).lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }.buttonStyle(.plain)
        }
        .swipeActions(edge: .trailing) { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(task.id, from: \.tasks) } }
        .swipeActions(edge: .leading) { Button(task.isDone ? "Pendiente" : "Hecha", systemImage: "checkmark") { store.toggleTask(task.id) }.tint(.green) }
    }
}

struct TaskDraft: Identifiable {
    let id = UUID()
    let task: SchoolTask?
}

struct TaskEditor: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @Environment(\.dismiss) private var dismiss
    let draft: TaskDraft
    @State private var t: SchoolTask
    @State private var newStep = ""
    @State private var plan: [Activity] = []
    @State private var planned = false

    init(draft: TaskDraft) {
        self.draft = draft
        let cal = Calendar.current
        _t = State(initialValue: draft.task ?? SchoolTask(title: "", due: cal.at(23 * 60 + 59, on: cal.adding(days: 1, to: Date()))))
    }

    var body: some View {
        EditorSheet(title: draft.task == nil ? "Nueva tarea" : "Editar", canSave: !t.title.trimmed.isEmpty, save: save) {
            Section {
                TextField("¿Qué te dejaron?", text: $t.title, axis: .vertical).font(.headline)
                Picker("Tipo", selection: $t.kind) { ForEach(TaskKind.allCases) { Label($0.title, systemImage: $0.icon).tag($0) } }
                SubjectPicker(id: $t.subjectID)
                DatePicker("Entrega", selection: $t.due)
                Toggle("Importante", isOn: $t.important)
            }
            Section {
                Flow { ForEach(ReminderRule.allCases) { r in
                    Chip(title: r.title, on: t.rules.contains(r)) { if t.rules.contains(r) { t.rules.removeAll { $0 == r } } else { t.rules.append(r) } }
                } }.padding(.vertical, 4)
                Toggle("Insistir cada día hasta que la termine", isOn: $t.insist)
            } header: { Text("Recordatorios") } footer: {
                Text("Los avisos de días antes llegan a las \(Fmt.time(store.data.settings.reminderMinute)). Si la entrega es antes de las \(Fmt.time(540)), el aviso de 2 horas pasa a la noche anterior.")
            }
            Section("Pasos") {
                ForEach($t.subtasks) { $s in
                    HStack {
                        Button { s.done.toggle() } label: { Image(systemName: s.done ? "checkmark.circle.fill" : "circle").foregroundStyle(s.done ? Theme.green : Theme.muted) }.buttonStyle(.plain)
                        TextField("Paso", text: $s.title)
                    }
                }.onDelete { t.subtasks.remove(atOffsets: $0) }
                TextField("Agregar paso", text: $newStep).onSubmit { addStep() }.submitLabel(.next)
            }
            Section("Notas") { TextField("Formato, equipo, plataforma…", text: $t.notes, axis: .vertical).lineLimit(2...8) }
            if t.due > Date() {
                Section {
                    if planned {
                        Tip(text: "Listo: \(plan.count) \(plan.count == 1 ? "sesión agregada" : "sesiones agregadas") a tu día.", icon: "checkmark.circle.fill", color: Theme.green)
                    } else if plan.isEmpty {
                        Button("Buscar horas libres para hacerla", systemImage: "wand.and.stars") {
                            plan = Agenda(data: store.data, events: CalendarReader.shared.visible(store.data)).studyPlan(for: t, now: Date())
                            noRoom = plan.isEmpty
                        }
                        if noRoom { Text("No encontré huecos de una hora antes de la entrega.").font(.footnote).foregroundStyle(Theme.amber) }
                    } else {
                        ForEach(plan) { a in Text("\(Fmt.day(a.date!).capitalizedFirst), \(Fmt.time(a.start)) – \(Fmt.time(a.end))") }
                        Button("Agregar estas sesiones a mi día", systemImage: "calendar.badge.plus") { store.data.activities += plan; planned = true }
                    }
                } header: { Text("Plan de trabajo") } footer: { Text("Uso los huecos entre tus clases, gym y actividades de los días anteriores.") }
            }
            if let old = draft.task {
                Section {
                    Button("Pedir ayuda al maestro", systemImage: "brain.head.profile") {
                        save(); dismiss()
                        router.tutorSession = Tutor.open(topic: t.title, subject: t.subjectID); router.open("maestro")
                    }
                    Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(old.id, from: \.tasks); dismiss() }
                }
            }
        }
    }

    @State private var noRoom = false

    private func addStep() {
        guard !newStep.trimmed.isEmpty else { return }
        t.subtasks.append(Subtask(title: newStep.trimmed)); newStep = ""
    }

    private func save() {
        addStep()
        t.title = t.title.trimmed
        store.upsert(t, in: \.tasks)
    }
}
