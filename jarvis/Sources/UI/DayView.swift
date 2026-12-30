import SwiftUI
import Charts

struct DayView: View {
    @EnvironmentObject private var router: Router
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                PagePicker(page: $router.day)
                switch router.day {
                case .hoy: TimelinePage()
                case .gym: GymPage()
                case .sueno: SleepPage()
                case .habitos: HabitsPage()
                }
            }
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle("Mi día")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { SettingsButton() }
        }
    }
}

// MARK: - Línea del día

struct TimelinePage: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var calendar: CalendarReader
    @State private var date = Date()
    @State private var activity: ActivityDraft?
    @State private var reminder: ReminderDraft?
    @State private var focus = false

    var body: some View {
        let cal = Calendar.current, now = Date(), today = cal.isDateInToday(date)
        let agenda = Agenda(data: store.data, events: calendar.visible(store.data))
        let conflicts = agenda.conflicts(on: date)
        let gaps = agenda.gaps(on: date, min: 60, after: today ? cal.minute(now) : 0)
        List {
            DayStrip(date: $date).bareRow()
            if !conflicts.isEmpty { Section { ForEach(conflicts, id: \.self) { Tip(text: $0, icon: "exclamationmark.triangle.fill", color: Theme.red) } }.row() }
            Section(Fmt.longDay(date).capitalizedFirst) {
                ForEach(agenda.items(on: date)) { i in
                    TimelineRow(item: i, past: today && (i.end ?? i.start) < cal.minute(now)) { tap(i) }
                        .swipeActions {
                            if i.kind == .activity, let r = i.ref { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(r, from: \.activities) } }
                            if i.kind == .reminder, let r = i.ref { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(r, from: \.reminders) } }
                        }
                }
            }.row()
            if !gaps.isEmpty {
                Section {
                    ForEach(gaps) { g in
                        Button { activity = ActivityDraft(activity: nil, date: date, start: g.start, end: min(g.end, g.start + 60), kind: .estudio) } label: {
                            HStack {
                                Text("\(Fmt.time(g.start)) – \(Fmt.time(g.end))").monospacedDigit()
                                Spacer()
                                Text(Fmt.duration(g.minutes)).foregroundStyle(Theme.muted)
                                Image(systemName: "plus.circle").foregroundStyle(Theme.accent)
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain).accessibilityHint("Agrega algo en este hueco")
                    }
                } header: { Text("Tiempo libre") }.row()
            }
            Section {
                Button("Agregar al horario", systemImage: "calendar.badge.plus") { activity = ActivityDraft(activity: nil, date: date, start: 16 * 60, end: 17 * 60, kind: .personal) }
                Button("Recordarme algo", systemImage: "bell.badge") { reminder = ReminderDraft(reminder: nil) }
                Button("Modo enfoque", systemImage: "timer") { focus = true }
            }.row()
        }
        .jarvisList()
        .sheet(item: $activity) { ActivityEditor(draft: $0) }
        .sheet(item: $reminder) { ReminderEditor(draft: $0) }
        .sheet(isPresented: $focus) { FocusView() }
    }

    private func tap(_ i: AgendaItem) {
        switch i.kind {
        case .gym:
            let k = Calendar.current.dayKey(date)
            if store.data.gymLog.contains(k) { store.data.gymLog.removeAll { $0 == k } } else { store.data.gymLog.append(k) }
        case .task: if let r = i.ref { store.toggleTask(r) }
        case .reminder: if let r = i.ref, let n = store.data.reminders.firstIndex(where: { $0.id == r }) { store.data.reminders[n].done.toggle() }
        case .activity: if let a = store.data.activities.first(where: { $0.id == i.ref }) { activity = ActivityDraft(activity: a, date: date, start: a.start, end: a.end, kind: a.kind) }
        case .classSession: Router.shared.open("horario")
        case .wake, .bed: Router.shared.open("sueno")
        case .calendar: break
        }
    }
}

struct DayStrip: View {
    @Binding var date: Date
    var body: some View {
        let cal = Calendar.current
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(0..<14, id: \.self) { o in
                    let d = cal.adding(days: o, to: Date()), on = cal.isDate(d, inSameDayAs: date)
                    Button { date = d } label: {
                        VStack(spacing: 4) {
                            Text(o == 0 ? "HOY" : String(Week.name(cal.weekday(d)).prefix(3)).uppercased()).font(.caption2.weight(.semibold))
                            Text("\(cal.component(.day, from: d))").font(.title3.weight(.bold).monospacedDigit())
                        }
                        .foregroundStyle(on ? Theme.bg : Theme.text).frame(width: 54, height: 60)
                        .background(on ? Theme.accent : Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }.buttonStyle(.plain).accessibilityLabel(Fmt.longDay(d)).accessibilityAddTraits(on ? .isSelected : [])
                }
            }
        }
    }
}

struct TimelineRow: View {
    let item: AgendaItem
    let past: Bool
    let tap: () -> Void

    var body: some View {
        let checkable = [.gym, .task, .reminder].contains(item.kind)
        Button(action: tap) {
            HStack(spacing: 12) {
                VStack(alignment: .trailing, spacing: 1) {
                    Text(item.detail == "Todo el día" ? "—" : Fmt.time(item.start)).font(.subheadline.weight(.semibold).monospacedDigit())
                    if let e = item.end { Text(Fmt.time(e)).font(.caption.monospacedDigit()).foregroundStyle(Theme.muted) }
                }.frame(width: 64, alignment: .trailing)
                IconBadge(icon: item.kind.icon, color: item.tint.color, size: 34)
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.title).strikethrough(item.done && item.kind != .gym).lineLimit(2)
                    if !item.detail.isEmpty { Text(item.detail).font(.caption).foregroundStyle(Theme.muted).lineLimit(1) }
                }
                Spacer(minLength: 0)
                if checkable { Image(systemName: item.done ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(item.done ? Theme.green : Theme.muted) }
            }
            .opacity(past && !item.done ? 0.55 : 1)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .sensoryFeedback(.success, trigger: item.done) { _, new in new }
        .accessibilityValue(checkable ? (item.done ? "Hecho" : "Pendiente") : "")
    }
}

struct ActivityDraft: Identifiable {
    let id = UUID()
    let activity: Activity?
    let date: Date
    let start: DayMinute
    let end: DayMinute
    let kind: ActivityKind
}

struct ActivityEditor: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    let draft: ActivityDraft
    @State private var a: Activity
    @State private var weekly: Bool
    @State private var days: Set<Int>
    @State private var date: Date

    init(draft: ActivityDraft) {
        self.draft = draft
        let base = draft.activity ?? Activity(title: "", kind: draft.kind, date: draft.date, start: draft.start, end: draft.end)
        _a = State(initialValue: base)
        _weekly = State(initialValue: base.date == nil)
        _days = State(initialValue: Set(base.weekdays))
        _date = State(initialValue: base.date ?? draft.date)
    }

    var body: some View {
        EditorSheet(title: draft.activity == nil ? "Agregar al horario" : "Editar", canSave: !a.title.trimmed.isEmpty && a.end > a.start && (!weekly || !days.isEmpty), save: save) {
            Section {
                TextField("Trabajo, dentista, cena…", text: $a.title).font(.headline)
                Picker("Tipo", selection: $a.kind) { ForEach(ActivityKind.allCases) { Text($0.title).tag($0) } }
            }
            Section("Cuándo") {
                Toggle("Se repite cada semana", isOn: $weekly)
                if weekly { WeekdayPicker(days: $days) } else { DatePicker("Día", selection: $date, displayedComponents: .date) }
                MinutePicker(title: "Empieza", minute: $a.start)
                MinutePicker(title: "Termina", minute: $a.end)
                if a.end <= a.start { Text("Debe terminar después de empezar. Si cruza la medianoche, divídelo en dos.").font(.footnote).foregroundStyle(Theme.red) }
            }
            Section {
                Picker("Avisarme", selection: $a.lead) {
                    Text("No").tag(Int?.none)
                    ForEach([0, 5, 15, 30, 60], id: \.self) { Text($0 == 0 ? "A la hora" : "\($0) min antes").tag(Int?.some($0)) }
                }
                TextField("Notas", text: $a.notes, axis: .vertical)
            }
            if let old = draft.activity { Section { Button("Eliminar", role: .destructive) { store.remove(old.id, from: \.activities); dismiss() } } }
        }
    }

    private func save() {
        a.title = a.title.trimmed
        a.date = weekly ? nil : Calendar.current.startOfDay(for: date)
        a.weekdays = weekly ? Week.ordered.filter(days.contains) : []
        store.upsert(a, in: \.activities)
    }
}

struct ReminderDraft: Identifiable { let id = UUID(); let reminder: Reminder? }

struct ReminderEditor: View {
    @EnvironmentObject private var store: Store
    let draft: ReminderDraft
    @State private var text = ""
    @State private var date = Date().addingTimeInterval(3600)

    var body: some View {
        EditorSheet(title: "Recordatorio", canSave: !text.trimmed.isEmpty && date > Date(), save: { store.data.reminders.append(Reminder(text: text.trimmed, date: date)) }) {
            Section {
                TextField("¿Qué te recuerdo?", text: $text).font(.headline)
                DatePicker("Cuándo", selection: $date, in: Date()...)
            }
        }.presentationDetents([.medium])
    }
}

/// Temporizador de estudio 25/5. Avisa aunque salgas de la app.
struct FocusView: View {
    @Environment(\.dismiss) private var dismiss
    @AppStorage("enfoqueFin") private var end: Double = 0
    @AppStorage("enfoqueMinutos") private var minutes = 25

    var body: some View {
        NavigationStack {
            TimelineView(.periodic(from: .now, by: 1)) { tl in
                let left = max(0, end - tl.date.timeIntervalSince1970), running = left > 0
                VStack(spacing: 28) {
                    ProgressRing(progress: running ? left / Double(minutes * 60) : 1, color: Theme.accent, width: 14).frame(width: 240, height: 240)
                        .overlay {
                            Text(running ? String(format: "%d:%02d", Int(left) / 60, Int(left) % 60) : "\(minutes):00")
                                .font(.system(size: 54, weight: .bold, design: .rounded).monospacedDigit())
                        }
                    if running {
                        Button("Terminar", role: .destructive) { end = 0; Notifications.shared.cancel("enfoque") }.buttonStyle(.bordered)
                    } else {
                        HStack { ForEach([5, 25, 50], id: \.self) { m in Chip(title: m == 5 ? "Descanso 5" : "\(m) min", on: minutes == m) { minutes = m } } }
                        Button {
                            end = Date().timeIntervalSince1970 + Double(minutes * 60)
                            Notifications.shared.fire("enfoque", title: minutes == 5 ? "Se acabó el descanso" : "Terminaste tu bloque", body: minutes == 5 ? "Vamos por otro bloque." : "Descansa 5 minutos y toma agua.", after: Double(minutes * 60))
                        } label: { Text("Empezar").frame(minWidth: 160, minHeight: 32) }.buttonStyle(.borderedProminent).foregroundStyle(Theme.bg)
                    }
                    Text("Pon el celular boca abajo. Te aviso cuando termine.").font(.subheadline).foregroundStyle(Theme.muted)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .navigationTitle("Modo enfoque").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } } }
            .background(Theme.bg.ignoresSafeArea())
        }
        .presentationBackground(Theme.bg)
        .presentationDetents([.large])
    }
}

// MARK: - Gym

struct GymPage: View {
    @EnvironmentObject private var store: Store
    @State private var adding = false

    var body: some View {
        let cal = Calendar.current, now = Date(), key = cal.dayKey(now)
        let days = Set(store.data.gym.map(\.weekday)), done = Set(store.data.gymLog)
        let streak = Streak.count(done: done, now: now, cal: cal) { days.contains(cal.weekday($0)) }
        List {
            if store.data.gym.isEmpty {
                Section { EmptyNote(icon: "dumbbell", title: "¿A qué hora entrenas?", text: "Dime tus días y horarios. Te aviso antes, llevo tu racha y ajusto tu hora de dormir.", button: "Poner horario") { adding = true } }.row()
            } else {
                Section {
                    HStack(spacing: 18) {
                        ProgressRing(progress: Double(weekCount(done)) / Double(max(1, days.count)), color: Theme.green, width: 10).frame(width: 84, height: 84)
                            .overlay { Text("\(weekCount(done))/\(days.count)").font(.headline.monospacedDigit()) }
                        VStack(alignment: .leading, spacing: 4) {
                            Text(streak > 0 ? "Racha de \(streak) \(streak == 1 ? "entreno" : "entrenos")" : "Empieza tu racha hoy").font(.headline)
                            Text("Esta semana").font(.subheadline).foregroundStyle(Theme.muted)
                        }
                        Spacer()
                    }.padding(.vertical, 6)
                    Button { if done.contains(key) { store.data.gymLog.removeAll { $0 == key } } else { store.data.gymLog.append(key) } } label: {
                        Label(done.contains(key) ? "Hoy ya entrenaste" : "Ya fui hoy", systemImage: done.contains(key) ? "checkmark.circle.fill" : "circle").foregroundStyle(done.contains(key) ? Theme.green : Theme.accent)
                    }.sensoryFeedback(.success, trigger: done.contains(key)) { _, n in n }
                }.row()
                Section("Tu semana") {
                    ForEach(store.data.gym.sorted { Week.ordered.firstIndex(of: $0.weekday)! < Week.ordered.firstIndex(of: $1.weekday)! }) { g in
                        NavigationLink { GymDayEditor(weekday: g.weekday) } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(Week.name(g.weekday).capitalizedFirst)
                                    if !g.routine.isEmpty { Text(g.routine).font(.caption).foregroundStyle(Theme.muted) }
                                }
                                Spacer()
                                Text("\(Fmt.time(g.start)) – \(Fmt.time(g.end))").font(.subheadline.monospacedDigit()).foregroundStyle(Theme.muted)
                            }
                        }
                        .swipeActions { Button("Quitar", systemImage: "trash", role: .destructive) { store.remove(g.weekday, from: \.gym) } }
                    }
                    Button("Cambiar varios días", systemImage: "calendar") { adding = true }
                }.row()
                let warn = SleepPlanner(data: store.data).warnings().filter { $0.contains("gym") }
                if !warn.isEmpty { Section { ForEach(warn, id: \.self) { Tip(text: $0, icon: "moon.zzz", color: Theme.violet) } }.row() }
                Section("Alrededor del entreno") {
                    if let g = store.data.gym.first(where: { $0.weekday == cal.weekday(now) }) ?? store.data.gym.first {
                        Tip(text: "Comida completa hacia las \(Fmt.time(g.start - 150)), o algo ligero con carbohidratos a las \(Fmt.time(g.start - 45)).", icon: "fork.knife", color: Theme.green)
                        Tip(text: "Al salir (\(Fmt.time(g.end))), proteína y carbohidratos en la siguiente comida. Lo que más cuenta es el total del día.", icon: "bolt.heart", color: Theme.green)
                        let cut = SleepPlanner(data: store.data).night(weekday: Week.shift(g.weekday, by: 1)).caffeineCutoff
                        if g.start > cut { Tip(text: "Ese día el preentreno con cafeína te quitaría sueño: lo ideal es no tomarlo después de las \(Fmt.time(cut)).", icon: "cup.and.saucer.fill", color: Theme.amber) }
                    }
                }.row()
            }
        }
        .jarvisList()
        .sheet(isPresented: $adding) { GymBulkEditor() }
    }

    private func weekCount(_ done: Set<String>) -> Int {
        let cal = Calendar.current, back = Week.ordered.firstIndex(of: cal.weekday(Date()))!
        return (0...back).filter { done.contains(cal.dayKey(cal.adding(days: -$0, to: Date()))) }.count
    }
}

struct GymDayEditor: View {
    @EnvironmentObject private var store: Store
    let weekday: Int
    var body: some View {
        if let i = store.data.gym.firstIndex(where: { $0.weekday == weekday }) {
            Form {
                Section {
                    TextField("Qué entrenas (Pierna, Push…)", text: $store.data.gym[i].routine)
                    MinutePicker(title: "Entro", minute: $store.data.gym[i].start)
                    MinutePicker(title: "Salgo", minute: $store.data.gym[i].end)
                    if store.data.gym[i].end <= store.data.gym[i].start { Text("La salida debe ser después de la entrada.").font(.footnote).foregroundStyle(Theme.red) }
                }.row()
            }.jarvisList().navigationTitle(Week.name(weekday).capitalizedFirst)
        }
    }
}

struct GymBulkEditor: View {
    @EnvironmentObject private var store: Store
    @State private var days: Set<Int> = [2, 3, 4, 5, 6]
    @State private var start = 18 * 60
    @State private var end = 19 * 60 + 30

    var body: some View {
        EditorSheet(title: "Horario del gym", canSave: !days.isEmpty && end > start, save: save) {
            Section { WeekdayPicker(days: $days) } header: { Text("Días") } footer: { Text(store.data.gym.isEmpty ? "" : "Solo cambian los días que marques. Para quitar uno, deslízalo en la lista.") }
            Section("Horas") {
                MinutePicker(title: "Entro", minute: $start)
                MinutePicker(title: "Salgo", minute: $end)
            }
        }
        .presentationDetents([.medium, .large])
        .onAppear { if let g = store.data.gym.first { days = []; start = g.start; end = g.end } }
    }

    private func save() {
        let old = Dictionary(store.data.gym.map { ($0.weekday, $0.routine) }) { a, _ in a }
        store.data.gym = store.data.gym.filter { !days.contains($0.weekday) } + days.map { GymDay(weekday: $0, start: start, end: end, routine: old[$0] ?? "") }
    }
}

// MARK: - Sueño

struct SleepPage: View {
    @EnvironmentObject private var store: Store
    @State private var bed = 23 * 60
    @State private var wake = 7 * 60
    @State private var alarmDenied = false

    var body: some View {
        let cal = Calendar.current, now = Date()
        let planner = SleepPlanner(data: store.data)
        let target = cal.component(.hour, from: now) < 5 ? now : cal.adding(days: 1, to: now)
        let n = planner.night(wakingOn: target)
        let logged = store.data.sleepLog.contains { $0.day == cal.dayKey(now) }
        List {
            Section {
                VStack(spacing: 16) {
                    HStack {
                        big("Duérmete", n.bed, "moon.stars.fill", Theme.violet)
                        Image(systemName: "arrow.right").foregroundStyle(Theme.muted)
                        big("Despierta", n.wake, "sunrise.fill", Theme.amber)
                    }
                    Text("\(Fmt.duration(n.sleepMinutes)) de sueño · \(n.reason)").font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
                }.frame(maxWidth: .infinity).padding(.vertical, 8)
            } header: { Text("Esta noche") }.row()
            Section {
                Tip(text: "Última cafeína o preentreno: \(Fmt.time(n.caffeineCutoff)).", icon: "cup.and.saucer.fill")
                Tip(text: "Pantallas y luces fuertes fuera desde las \(Fmt.time(n.screensOff)).", icon: "iphone.slash", color: Theme.accent)
                Tip(text: "Si un día puedes, acuéstate a las \(Fmt.time(n.bedLong)) y duermes 9 horas.", icon: "plus.circle", color: Theme.green)
                ForEach(planner.warnings(), id: \.self) { Tip(text: $0, icon: "exclamationmark.triangle", color: Theme.amber) }
            }.row()
            Section(logged ? "Registro de hoy" : "¿Cómo dormiste anoche?") {
                MinutePicker(title: "Me dormí", minute: $bed)
                MinutePicker(title: "Desperté", minute: $wake)
                Button(logged ? "Actualizar" : "Guardar \(Fmt.duration(SleepEntry(day: "", bed: bed, wake: wake).minutes))", systemImage: "bed.double.fill") {
                    store.upsert(SleepEntry(day: cal.dayKey(now), bed: bed, wake: wake), in: \.sleepLog)
                }
            }.row()
            if !store.data.sleepLog.isEmpty { Section("Últimos 7 días") { SleepChart() }.row() }
            Section {
                ForEach(Week.ordered, id: \.self) { d in
                    let x = planner.night(weekday: d)
                    HStack {
                        Text(Week.name(d).capitalizedFirst)
                        Spacer()
                        Text("\(Fmt.time(x.bed)) → \(Fmt.time(x.wake))").monospacedDigit().foregroundStyle(Theme.muted)
                    }.accessibilityElement(children: .combine)
                }
            } header: { Text("Semana de clases") } footer: { Text("Dormir la noche anterior → despertar ese día.") }.row()
            Section {
                Stepper("Arreglarme: \(store.data.sleep.prep) min", value: $store.data.sleep.prep, in: 10...180, step: 5)
                Stepper("Camino: \(store.data.sleep.commute) min", value: $store.data.sleep.commute, in: 0...180, step: 5)
                Stepper("Tardo en dormirme: \(store.data.sleep.latency) min", value: $store.data.sleep.latency, in: 5...60, step: 5)
                Stepper("Sueño: \(Fmt.duration(store.data.sleep.cycles * 90))", value: $store.data.sleep.cycles, in: 4...6)
                MinutePicker(title: "Días libres despierto", minute: $store.data.sleep.freeDayWake)
            } header: { Text("Tus tiempos") } footer: {
                Text("Cuento ciclos de unos 90 minutos; es un promedio, no una medida exacta de tu cuerpo. Lo recomendado a tu edad son de 7 a 9 horas. Si duermes suficiente y sigues cansado por semanas, coméntalo con un médico.")
            }.row()
            if Alarms.supported {
                Section {
                    Toggle("Alarma para despertar", isOn: Binding(get: { store.data.settings.wakeAlarm }, set: { on in
                        guard on else { store.data.settings.wakeAlarm = false; return }
                        Task { if await Alarms.request() { store.data.settings.wakeAlarm = true } else { alarmDenied = true } }
                    }))
                } footer: { Text("Suena aunque el iPhone esté en silencio, los días con clase o compromiso temprano. Se ajusta sola con tu horario. Las primeras noches deja también tu alarma normal.") }.row()
            }
        }
        .jarvisList()
        .onAppear {
            if let e = store.data.sleepLog.first(where: { $0.day == cal.dayKey(now) }) { bed = e.bed; wake = e.wake }
            else { let y = planner.night(wakingOn: now); bed = Fmt.wrap(y.bed); wake = y.wake }
        }
        .alert("Sin permiso para alarmas", isPresented: $alarmDenied) { Button("Entendido") {} } message: { Text("Actívalo en Ajustes del iPhone › Jarvis › Alarmas.") }
    }

    private func big(_ title: String, _ m: DayMinute, _ icon: String, _ color: Color) -> some View {
        VStack(spacing: 4) {
            Label(title, systemImage: icon).labelStyle(TightLabel()).font(.caption.weight(.semibold)).foregroundStyle(color)
            Text(Fmt.time(m)).font(.system(size: 34, weight: .bold, design: .rounded).monospacedDigit()).minimumScaleFactor(0.6).lineLimit(1)
        }.frame(maxWidth: .infinity).accessibilityElement(children: .combine)
    }
}

struct SleepChart: View {
    @EnvironmentObject private var store: Store
    @State private var selected: String?

    private struct Night: Identifiable { var id: String; var label: String; var hours: Double? }

    var body: some View {
        let cal = Calendar.current, goal = Double(store.data.sleep.cycles) * 1.5
        let nights = (0..<7).reversed().map { back -> Night in
            let d = cal.adding(days: -back, to: Date()), k = cal.dayKey(d)
            return Night(id: k, label: String(Week.name(cal.weekday(d)).prefix(3)).capitalizedFirst, hours: store.data.sleepLog.first { $0.day == k }.map { Double($0.minutes) / 60 })
        }
        VStack(alignment: .leading, spacing: 10) {
            if let r = SleepPlanner(data: store.data).recent(now: Date()) {
                let pick = nights.first { $0.label == selected }
                Text(pick.map { "\($0.label): \($0.hours.map { Fmt.duration(Int($0 * 60)) } ?? "sin registro")" } ?? "Promedio \(Fmt.duration(r.average))").font(.headline)
                Text(r.debt > 0 ? "Debes \(Fmt.duration(r.debt)) de sueño de \(r.count) \(r.count == 1 ? "noche" : "noches")." : "Vas al corriente con tu sueño.").font(.caption).foregroundStyle(Theme.muted)
            }
            Chart {
                ForEach(nights) { n in
                    if let h = n.hours {
                        BarMark(x: .value("Día", n.label), y: .value("Horas", h), width: 20)
                            .foregroundStyle(Theme.chartIncome).clipShape(UnevenRoundedRectangle(topLeadingRadius: 4, topTrailingRadius: 4))
                            .accessibilityLabel(n.label).accessibilityValue(Fmt.duration(Int(h * 60)))
                    }
                }
                RuleMark(y: .value("Meta", goal)).lineStyle(StrokeStyle(lineWidth: 1.5, dash: [6, 4])).foregroundStyle(Theme.muted)
                    .annotation(position: .top, alignment: .trailing) { Text("Meta \(Fmt.number(goal)) h").font(.caption2).foregroundStyle(Theme.muted) }
            }
            .chartXScale(domain: nights.map(\.label))
            .chartYScale(domain: 0...max(10, (nights.compactMap(\.hours).max() ?? 0) + 1))
            .chartYAxis { AxisMarks(values: [0, 4, 8]) { AxisGridLine().foregroundStyle(Theme.line.opacity(0.6)); AxisValueLabel().foregroundStyle(Theme.muted) } }
            .chartXAxis { AxisMarks { AxisValueLabel().foregroundStyle(Theme.muted) } }
            .chartXSelection(value: $selected)
            .frame(height: 160)
        }.padding(.vertical, 6)
    }
}

// MARK: - Hábitos

struct HabitsPage: View {
    @EnvironmentObject private var store: Store
    @State private var name = ""
    @State private var target = 1
    private let ideas: [(String, String, Int)] = [("Vasos de agua", "drop.fill", 8), ("Leer 20 minutos", "book.fill", 1), ("Creatina", "pills.fill", 1), ("Tender la cama", "bed.double.fill", 1), ("Meditar", "leaf.fill", 1), ("Comidas completas", "fork.knife", 3)]

    var body: some View {
        let cal = Calendar.current, key = cal.dayKey(Date())
        List {
            if !store.data.habits.isEmpty {
                Section("Hoy") {
                    ForEach($store.data.habits) { $h in
                        let n = h.log[key] ?? 0, done = Set(h.log.filter { $0.value >= h.target }.keys), streak = Streak.count(done: done, now: Date(), cal: cal)
                        HStack(spacing: 12) {
                            IconBadge(icon: h.icon, color: n >= h.target ? Theme.green : Theme.accent)
                            VStack(alignment: .leading, spacing: 5) {
                                HStack { Text(h.name); Spacer(); if streak > 1 { Label("\(streak)", systemImage: "flame.fill").labelStyle(TightLabel()).font(.caption.bold()).foregroundStyle(Theme.amber).accessibilityLabel("Racha de \(streak) días") } }
                                if h.target > 1 { Bar(progress: Double(n) / Double(h.target), color: n >= h.target ? Theme.green : Theme.accent); Text("\(n) de \(h.target)").font(.caption).foregroundStyle(Theme.muted) }
                            }
                            if h.target > 1, n > 0 { Button { h.log[key] = n - 1 } label: { Image(systemName: "minus.circle").font(.title2).foregroundStyle(Theme.muted) }.buttonStyle(.plain).accessibilityLabel("Quitar uno") }
                            Button { h.log[key] = n >= h.target ? (h.target == 1 ? 0 : n + 1) : n + 1 } label: {
                                Image(systemName: n >= h.target ? "checkmark.circle.fill" : h.target > 1 ? "plus.circle.fill" : "circle").font(.title).foregroundStyle(n >= h.target ? Theme.green : Theme.accent)
                            }.buttonStyle(.plain).sensoryFeedback(.impact, trigger: n).accessibilityLabel(n >= h.target ? "Hecho" : "Marcar")
                        }
                        .swipeActions { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(h.id, from: \.habits) } }
                    }
                }.row()
            }
            let left = ideas.filter { i in !store.data.habits.contains { $0.name == i.0 } }
            if !left.isEmpty {
                Section("Ideas") {
                    Flow { ForEach(left, id: \.0) { i in Chip(title: i.0, icon: i.1) { withAnimation { store.data.habits.append(Habit(name: i.0, icon: i.1, target: i.2)) } } } }.padding(.vertical, 6)
                }.row()
            }
            Section("Crear el tuyo") {
                TextField("Nombre", text: $name)
                Stepper("\(target) \(target == 1 ? "vez" : "veces") al día", value: $target, in: 1...20)
                Button("Agregar hábito", systemImage: "plus") { store.data.habits.append(Habit(name: name.trimmed, target: target)); name = ""; target = 1 }.disabled(name.trimmed.isEmpty)
            }.row()
        }.jarvisList().scrollDismissesKeyboard(.interactively)
    }
}
