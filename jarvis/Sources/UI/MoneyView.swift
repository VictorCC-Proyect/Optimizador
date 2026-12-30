import SwiftUI
import Charts

struct MoneyView: View {
    @EnvironmentObject private var router: Router
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                PagePicker(page: $router.money)
                switch router.money {
                case .resumen: MoneySummary()
                case .movimientos: MovementsPage()
                case .metas: GoalsPage()
                }
            }
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle("Dinero")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { SettingsButton() }
        }
    }
}

struct MoneySummary: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @State private var adding: MovementDraft?
    @State private var recurring: RecurringDraft?

    var body: some View {
        let now = Date(), f = Finance(money: store.data.money, now: now)
        let waiting = store.data.money.recurring.filter { Calendar.current.startOfDay(for: $0.next) <= now }.sorted { $0.next < $1.next }
        List {
            Section {
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Disponible").font(.subheadline).foregroundStyle(Theme.muted)
                        Text(Fmt.money(f.available)).font(.system(size: 44, weight: .bold, design: .rounded)).foregroundStyle(f.available < 0 ? Theme.red : Theme.text).minimumScaleFactor(0.5).lineLimit(1)
                    }
                    HStack(spacing: 20) {
                        small("Ahorrado", f.saved)
                        small("Te falta para tus metas", f.stillNeeded)
                    }
                    HStack(spacing: 10) {
                        big("Gasto", "minus", Theme.amber) { adding = MovementDraft(transaction: nil, kind: .gasto) }
                        big("Ingreso", "plus", Theme.green) { adding = MovementDraft(transaction: nil, kind: .ingreso) }
                    }
                }.padding(.vertical, 8)
            }.row()
            if !waiting.isEmpty {
                Section("Por confirmar") {
                    ForEach(waiting) { r in
                        VStack(alignment: .leading, spacing: 10) {
                            HStack { Text(r.kind == .ingreso ? "¿Ya te cayó \(r.name)?" : "¿Ya pagaste \(r.name)?"); Spacer(); Text(Fmt.money(r.amount)).font(.headline.monospacedDigit()) }
                            HStack {
                                Chip(title: "Sí", icon: "checkmark", on: true) { withAnimation { store.data.money.confirm(r.id, now: Date(), cal: .current) } }
                                Chip(title: "Esta vez no") { withAnimation { store.data.money.skip(r.id, cal: .current) } }
                            }
                        }.padding(.vertical, 4)
                    }
                }.row()
            }
            Section("Tu plan") {
                Tip(text: f.advice, icon: "chart.line.uptrend.xyaxis", color: Theme.accent)
                if f.neededPerPayday > 0, let p = f.payday { Tip(text: "En tu próximo pago (\(Fmt.day(p.next))) aparta \(Fmt.money(f.neededPerPayday.rounded(.up))).", icon: "calendar.badge.clock", color: Theme.green) }
                if f.fixedIncome > 0 {
                    line("Entra al mes", f.fixedIncome); line("Gastos fijos", -f.fixedExpense); line("Otros gastos (30 días)", -f.variableExpense); line("Queda para metas", f.monthlyRoom, bold: true)
                }
            }.row()
            Section {
                ForEach(store.data.money.recurring.sorted { $0.next < $1.next }) { r in
                    Button { recurring = RecurringDraft(item: r) } label: {
                        HStack(spacing: 12) {
                            IconBadge(icon: r.category.icon, color: r.kind == .ingreso ? Theme.green : Theme.amber, size: 34)
                            VStack(alignment: .leading, spacing: 2) { Text(r.name); Text("\(r.frequency.title.components(separatedBy: " (")[0]) · próximo \(Fmt.day(r.next))").font(.caption).foregroundStyle(Theme.muted).lineLimit(1) }
                            Spacer()
                            Text("\(r.kind == .ingreso ? "+" : "−")\(Fmt.money(r.amount))").monospacedDigit()
                        }.contentShape(Rectangle())
                    }.buttonStyle(.plain).swipeActions { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(r.id, from: \.money.recurring) } }
                }
                Button("Agregar sueldo, beca o pago fijo", systemImage: "arrow.triangle.2.circlepath") { recurring = RecurringDraft(item: nil) }
            } header: { Text("Ingresos y pagos fijos") } footer: { Text("Te pregunto cuando llegue la fecha; nada se registra solo.") }.row()
            if !store.data.money.transactions.isEmpty {
                Section("Últimos 6 meses") { FlowChart(months: f.months()) }.row()
                let cats = f.byCategory(inMonthOf: now)
                if !cats.isEmpty {
                    Section("En qué se fue este mes") {
                        let top = cats.first!.amount
                        ForEach(cats, id: \.category) { c in
                            HStack(spacing: 12) {
                                Image(systemName: c.category.icon).frame(width: 24).foregroundStyle(Theme.muted).accessibilityHidden(true)
                                VStack(spacing: 6) {
                                    HStack { Text(c.category.title); Spacer(); Text(Fmt.money(c.amount)).monospacedDigit() }
                                    Bar(progress: c.amount / top, color: Theme.chartExpense)
                                }
                            }.padding(.vertical, 2).accessibilityElement(children: .combine)
                        }
                    }.row()
                }
            }
            Section {
                AmountField(title: "Saldo al empezar", amount: Binding(get: { store.data.money.initialBalance == 0 ? nil : store.data.money.initialBalance }, set: { store.data.money.initialBalance = $0 ?? 0 }))
            } footer: { Text("Lo que tenías en efectivo y tarjeta cuando empezaste a usar Jarvis.") }.row()
        }
        .jarvisList()
        .scrollDismissesKeyboard(.interactively)
        .sheet(item: $adding) { MovementEditor(draft: $0) }
        .sheet(item: $recurring) { RecurringEditor(draft: $0) }
    }

    private func small(_ t: String, _ v: Double) -> some View {
        VStack(alignment: .leading, spacing: 2) { Text(t).font(.caption).foregroundStyle(Theme.muted); Text(Fmt.money(v)).font(.title3.weight(.semibold).monospacedDigit()) }.accessibilityElement(children: .combine)
    }
    private func big(_ t: String, _ icon: String, _ c: Color, _ go: @escaping () -> Void) -> some View {
        Button(action: go) { Label(t, systemImage: icon).labelStyle(TightLabel()).font(.headline).foregroundStyle(c).frame(maxWidth: .infinity, minHeight: 48).background(c.opacity(0.16), in: RoundedRectangle(cornerRadius: 14)) }.buttonStyle(.plain)
    }
    private func line(_ t: String, _ v: Double, bold: Bool = false) -> some View {
        HStack { Text(t).foregroundStyle(bold ? Theme.text : Theme.muted); Spacer(); Text(Fmt.money(v.rounded())).monospacedDigit().foregroundStyle(bold && v < 0 ? Theme.red : Theme.text) }.fontWeight(bold ? .semibold : .regular)
    }
}

/// Ingresos y gastos por mes, lado a lado.
struct FlowChart: View {
    let months: [MonthFlow]
    @State private var selected: String?

    private func label(_ d: Date) -> String { ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][Calendar.current.component(.month, from: d) - 1] }

    var body: some View {
        let m = months.first { label($0.start) == selected } ?? months.last!
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 18) {
                key("Ingresos", m.income, Theme.chartIncome)
                key("Gastos", m.expense, Theme.chartExpense)
                Spacer()
                Text(label(m.start).capitalizedFirst).font(.subheadline).foregroundStyle(Theme.muted)
            }
            Chart {
                ForEach(months) { x in
                    bar(x, "Ingresos", x.income, Theme.chartIncome)
                    bar(x, "Gastos", x.expense, Theme.chartExpense)
                }
            }
            .chartXScale(domain: months.map { label($0.start) })
            .chartYAxis { AxisMarks(values: .automatic(desiredCount: 3)) { v in
                AxisGridLine().foregroundStyle(Theme.line.opacity(0.6))
                AxisValueLabel { if let d = v.as(Double.self) { Text(d >= 100_000 ? "$\(Fmt.number(d / 1000)) mil" : Fmt.money(d)).font(.caption2).foregroundStyle(Theme.muted) } }
            } }
            .chartXAxis { AxisMarks { AxisValueLabel().foregroundStyle(Theme.muted) } }
            .chartXSelection(value: $selected)
            .frame(height: 170)
            Text("Toca un mes para ver sus montos.").font(.caption2).foregroundStyle(Theme.muted)
        }.padding(.vertical, 6)
    }

    private func bar(_ x: MonthFlow, _ kind: String, _ v: Double, _ c: Color) -> some ChartContent {
        BarMark(x: .value("Mes", label(x.start)), y: .value("Pesos", v), width: 14)
            .foregroundStyle(c).position(by: .value("Tipo", kind), span: 32)
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: 4, topTrailingRadius: 4))
            .accessibilityLabel("\(kind) \(label(x.start))").accessibilityValue(Fmt.money(v))
    }

    private func key(_ t: String, _ v: Double, _ c: Color) -> some View {
        HStack(spacing: 6) {
            RoundedRectangle(cornerRadius: 3).fill(c).frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 0) { Text(t).font(.caption).foregroundStyle(Theme.muted); Text(Fmt.money(v)).font(.subheadline.weight(.semibold).monospacedDigit()) }
        }.accessibilityElement(children: .combine)
    }
}

// MARK: - Movimientos

struct MovementsPage: View {
    @EnvironmentObject private var store: Store
    @State private var editing: MovementDraft?

    var body: some View {
        let cal = Calendar.current
        let list = store.data.money.transactions.sorted { $0.date > $1.date }
        let days = Dictionary(grouping: list.prefix(300)) { cal.startOfDay(for: $0.date) }.sorted { $0.key > $1.key }
        List {
            Section {
                Button("Agregar gasto", systemImage: "minus.circle.fill") { editing = MovementDraft(transaction: nil, kind: .gasto) }
                Button("Agregar ingreso", systemImage: "plus.circle.fill") { editing = MovementDraft(transaction: nil, kind: .ingreso) }
            }.row()
            if list.isEmpty { Section { EmptyNote(icon: "list.bullet.rectangle", title: "Sin movimientos", text: "También puedes decirme «gasté 80 en tacos» o «me pagaron 2500».") }.row() }
            ForEach(days, id: \.key) { day, items in
                Section(Fmt.day(day).capitalizedFirst) {
                    ForEach(items) { t in
                        Button { editing = MovementDraft(transaction: t, kind: t.kind) } label: {
                            HStack(spacing: 12) {
                                IconBadge(icon: t.category.icon, color: t.kind == .ingreso ? Theme.green : Theme.amber, size: 34)
                                VStack(alignment: .leading, spacing: 2) { Text(t.note.isEmpty ? t.category.title : t.note).lineLimit(1); if !t.note.isEmpty { Text(t.category.title).font(.caption).foregroundStyle(Theme.muted) } }
                                Spacer()
                                Text("\(t.kind == .ingreso ? "+" : "−")\(Fmt.money(t.amount))").font(.body.monospacedDigit().weight(.semibold)).foregroundStyle(t.kind == .ingreso ? Theme.green : Theme.text)
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain).swipeActions { Button("Eliminar", systemImage: "trash", role: .destructive) { store.remove(t.id, from: \.money.transactions) } }
                    }
                }.row()
            }
        }.jarvisList().animation(.default, value: store.data.money.transactions)
    .sheet(item: $editing) { MovementEditor(draft: $0) }
    }
}

struct MovementDraft: Identifiable { let id = UUID(); let transaction: Transaction?; let kind: TransactionKind }

struct MovementEditor: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    let draft: MovementDraft
    @State private var kind: TransactionKind
    @State private var amount: Double?
    @State private var category: MoneyCategory
    @State private var note: String
    @State private var date: Date
    @FocusState private var focused: Bool

    init(draft: MovementDraft) {
        self.draft = draft
        let t = draft.transaction
        _kind = State(initialValue: t?.kind ?? draft.kind)
        _amount = State(initialValue: t?.amount)
        _category = State(initialValue: t?.category ?? (draft.kind == .ingreso ? .sueldo : .comida))
        _note = State(initialValue: t?.note ?? "")
        _date = State(initialValue: t?.date ?? Date())
    }

    var body: some View {
        let cats = kind == .ingreso ? MoneyCategory.income : MoneyCategory.expense
        EditorSheet(title: draft.transaction == nil ? "Nuevo \(kind.title.lowercased())" : "Editar", canSave: (amount ?? 0) > 0, save: save) {
            Section {
                HStack {
                    Text("$").font(.system(size: 34, weight: .bold, design: .rounded)).foregroundStyle(Theme.muted)
                    TextField("0", value: $amount, format: .number.precision(.fractionLength(0...2))).keyboardType(.decimalPad).font(.system(size: 40, weight: .bold, design: .rounded)).focused($focused)
                }
                if draft.transaction != nil { Picker("Tipo", selection: $kind) { ForEach(TransactionKind.allCases) { Text($0.title).tag($0) } }.pickerStyle(.segmented) }
            }
            Section("Categoría") { Flow { ForEach(cats) { c in Chip(title: c.title, icon: c.icon, on: category == c) { category = c } } }.padding(.vertical, 6) }
            Section {
                TextField("Nota (opcional)", text: $note)
                DatePicker("Fecha", selection: $date, in: ...Date(), displayedComponents: .date)
            }
            if let old = draft.transaction { Section { Button("Eliminar", role: .destructive) { store.remove(old.id, from: \.money.transactions); dismiss() } } }
        }
        .onAppear { if draft.transaction == nil { focused = true } }
        .onChange(of: kind) { _, k in if !(k == .ingreso ? MoneyCategory.income : MoneyCategory.expense).contains(category) { category = .otro } }
    }

    private func save() {
        var t = draft.transaction ?? Transaction(kind: kind, amount: 0, date: date)
        t.kind = kind; t.amount = amount ?? 0; t.category = category; t.note = note.trimmed; t.date = date
        store.upsert(t, in: \.money.transactions)
    }
}

struct RecurringDraft: Identifiable { let id = UUID(); let item: Recurring? }

struct RecurringEditor: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    let draft: RecurringDraft
    @State private var r: Recurring
    @State private var amount: Double?

    init(draft: RecurringDraft) {
        self.draft = draft
        _r = State(initialValue: draft.item ?? Recurring(name: "", kind: .ingreso, amount: 0, category: .sueldo, frequency: .quincenal, next: Date()))
        _amount = State(initialValue: draft.item?.amount)
    }

    var body: some View {
        EditorSheet(title: draft.item == nil ? "Ingreso o pago fijo" : "Editar", canSave: !r.name.trimmed.isEmpty && (amount ?? 0) > 0, save: { r.name = r.name.trimmed; r.amount = amount ?? 0; store.upsert(r, in: \.money.recurring) }) {
            Section {
                Picker("Tipo", selection: $r.kind) { Text("Me pagan").tag(TransactionKind.ingreso); Text("Yo pago").tag(TransactionKind.gasto) }.pickerStyle(.segmented)
                TextField(r.kind == .ingreso ? "Trabajo, beca, mesada…" : "Gym, Spotify, plan del celular…", text: $r.name).font(.headline)
                AmountField(title: "Cantidad", amount: $amount)
            }
            Section {
                Picker("Cada cuándo", selection: $r.frequency) { ForEach(Frequency.allCases) { Text($0.title).tag($0) } }
                DatePicker("Próxima fecha", selection: $r.next, displayedComponents: .date)
                Picker("Categoría", selection: $r.category) { ForEach(r.kind == .ingreso ? MoneyCategory.income : MoneyCategory.expense) { Text($0.title).tag($0) } }
            }
            if let old = draft.item { Section { Button("Eliminar", role: .destructive) { store.remove(old.id, from: \.money.recurring); dismiss() } } }
        }
        .onChange(of: r.kind) { _, k in r.category = k == .ingreso ? .sueldo : .suscripciones }
    }
}

// MARK: - Metas

struct GoalsPage: View {
    @EnvironmentObject private var store: Store
    @State private var editing: GoalDraft?
    @State private var deposit: Goal?

    var body: some View {
        let f = Finance(money: store.data.money, now: Date())
        List {
            if store.data.money.goals.isEmpty {
                Section { EmptyNote(icon: "star", title: "¿Para qué quieres ahorrar?", text: "Ponle nombre, cuánto cuesta y para cuándo. Te digo cuánto apartar cada vez que te paguen.", button: "Crear meta") { editing = GoalDraft(goal: nil) } }.row()
            } else {
                Section { Tip(text: f.advice, icon: "chart.line.uptrend.xyaxis", color: Theme.accent) }.row()
                ForEach(store.data.money.goals) { g in GoalCard(plan: f.plan(g), deposit: { deposit = g }, edit: { editing = GoalDraft(goal: g) }) }
                Section { Button("Nueva meta", systemImage: "plus.circle.fill") { editing = GoalDraft(goal: nil) } }.row()
            }
        }
        .jarvisList()
        .sheet(item: $editing) { GoalEditor(draft: $0) }
        .sheet(item: $deposit) { DepositEditor(goal: $0) }
    }
}

struct GoalCard: View {
    let plan: GoalPlan
    let deposit: () -> Void
    let edit: () -> Void

    var body: some View {
        let g = plan.goal, color = g.isComplete ? Theme.green : Theme.amber
        Section {
            VStack(alignment: .leading, spacing: 14) {
                HStack(spacing: 14) {
                    ProgressRing(progress: g.progress, color: color, width: 7).frame(width: 58, height: 58).overlay { Image(systemName: g.isComplete ? "checkmark" : g.icon).foregroundStyle(color) }
                    VStack(alignment: .leading, spacing: 3) {
                        Text(g.name).font(.headline)
                        Text("\(Fmt.money(g.saved)) de \(Fmt.money(g.target))").font(.subheadline.monospacedDigit()).foregroundStyle(Theme.muted)
                    }
                    Spacer()
                    Text("\(Int(g.progress * 100))%").font(.title3.bold().monospacedDigit())
                }
                Text(message).font(.subheadline).foregroundStyle(plan.late ? Theme.red : Theme.text)
                HStack {
                    Chip(title: g.isComplete ? "Agregar más" : "Apartar", icon: "plus", on: !g.isComplete, action: deposit)
                    Chip(title: "Editar", icon: "pencil", action: edit)
                }
            }.padding(.vertical, 6)
        }.row()
    }

    private var message: String {
        let g = plan.goal
        if g.isComplete { return "¡Meta cumplida!" }
        if plan.late { return "Te faltan \(Fmt.money(g.remaining)) y la fecha ya pasó. Ponle una nueva." }
        guard let d = g.deadline, let w = plan.perWeek else { return "Te faltan \(Fmt.money(g.remaining)). Ponle fecha para saber cuánto apartar." }
        let each = plan.perPayday.map { "\(Fmt.money($0.rounded(.up))) cada pago" } ?? "\(Fmt.money(w.rounded(.up))) por semana"
        return "Te faltan \(Fmt.money(g.remaining)). Aparta \(each) para llegar \(Fmt.day(d))."
    }
}

struct GoalDraft: Identifiable { let id = UUID(); let goal: Goal? }

struct GoalEditor: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    let draft: GoalDraft
    @State private var g: Goal
    @State private var target: Double?
    @State private var already: Double?
    @State private var dated: Bool
    @State private var date: Date
    private let icons = ["star.fill", "laptopcomputer", "iphone", "airplane", "car.fill", "gamecontroller.fill", "tshirt.fill", "graduationcap.fill", "gift.fill", "cross.case.fill", "house.fill", "dumbbell.fill"]

    init(draft: GoalDraft) {
        self.draft = draft
        let g = draft.goal ?? Goal(name: "", target: 0)
        _g = State(initialValue: g)
        _target = State(initialValue: draft.goal?.target)
        _dated = State(initialValue: draft.goal == nil || g.deadline != nil)
        _date = State(initialValue: g.deadline ?? Calendar.current.adding(days: 180, to: Date()))
    }

    var body: some View {
        EditorSheet(title: draft.goal == nil ? "Nueva meta" : "Editar meta", canSave: !g.name.trimmed.isEmpty && (target ?? 0) > 0, save: save) {
            Section {
                TextField("Laptop, viaje, fondo de emergencia…", text: $g.name).font(.headline)
                AmountField(title: "Cuánto cuesta", amount: $target)
                if draft.goal == nil { AmountField(title: "Ya tengo guardado", amount: $already) }
            }
            Section {
                Toggle("Tiene fecha", isOn: $dated)
                if dated { DatePicker("Para cuándo", selection: $date, in: Calendar.current.adding(days: 1, to: Date())..., displayedComponents: .date) }
            }
            Section("Icono") {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 6), spacing: 10) {
                    ForEach(icons, id: \.self) { i in
                        Button { g.icon = i } label: { Image(systemName: i).foregroundStyle(g.icon == i ? Theme.bg : Theme.text).frame(width: 44, height: 44).background(g.icon == i ? Theme.amber : Theme.cardHi, in: Circle()) }.buttonStyle(.plain)
                    }
                }.padding(.vertical, 6)
            }
            if let old = draft.goal {
                if !old.deposits.isEmpty {
                    Section("Lo que has apartado") {
                        ForEach(g.deposits.sorted { $0.date > $1.date }) { d in
                            HStack { Text(Fmt.day(d.date).capitalizedFirst); if !d.fromBalance { Text("ya lo tenías").font(.caption).foregroundStyle(Theme.muted) }; Spacer(); Text(Fmt.money(d.amount)).monospacedDigit() }
                                .swipeActions { Button("Eliminar", systemImage: "trash", role: .destructive) { g.deposits.removeAll { $0.id == d.id } } }
                        }
                    }
                }
                Section { Button("Eliminar meta", role: .destructive) { store.remove(old.id, from: \.money.goals); dismiss() } } footer: { Text("Lo que apartaste desde tu saldo vuelve a estar disponible.") }
            }
        }
    }

    private func save() {
        g.name = g.name.trimmed
        g.target = target ?? 0
        g.deadline = dated ? Calendar.current.startOfDay(for: date) : nil
        if let a = already, a > 0, draft.goal == nil { g.deposits.append(.init(date: Date(), amount: a, fromBalance: false)) }
        store.upsert(g, in: \.money.goals)
    }
}

struct DepositEditor: View {
    @EnvironmentObject private var store: Store
    let goal: Goal
    @State private var amount: Double?
    @State private var out = false
    @State private var fromBalance = true
    @FocusState private var focused: Bool

    var body: some View {
        let f = Finance(money: store.data.money, now: Date())
        EditorSheet(title: goal.name, canSave: (amount ?? 0) > 0 && (!out || (amount ?? 0) <= goal.saved + 0.005), save: save) {
            Section {
                Picker("Acción", selection: $out) { Text("Apartar").tag(false); Text("Retirar").tag(true) }.pickerStyle(.segmented)
                HStack {
                    Text("$").font(.system(size: 34, weight: .bold, design: .rounded)).foregroundStyle(Theme.muted)
                    TextField("0", value: $amount, format: .number.precision(.fractionLength(0...2))).keyboardType(.decimalPad).font(.system(size: 40, weight: .bold, design: .rounded)).focused($focused)
                }
                if !out, let p = f.plan(goal).perPayday ?? f.plan(goal).perWeek { Chip(title: "Sugerido: \(Fmt.money(p.rounded(.up)))", icon: "wand.and.stars") { amount = p.rounded(.up) } }
            } footer: {
                Text(out ? "Tienes \(Fmt.money(goal.saved)) en esta meta." : "Disponible: \(Fmt.money(f.available)).\(fromBalance && (amount ?? 0) > f.available ? " Es más de lo que tienes disponible." : "")")
            }
            Section { Toggle(out ? "Regresarlo a mi disponible" : "Sale de mi disponible", isOn: $fromBalance) } footer: { Text(out ? "Apágalo si ya lo gastaste en tu meta." : "Apágalo si es dinero que no habías anotado, como un regalo.") }
        }
        .presentationDetents([.medium, .large])
        .onAppear { focused = true }
    }

    private func save() {
        guard let i = store.data.money.goals.firstIndex(where: { $0.id == goal.id }) else { return }
        store.data.money.goals[i].deposits.append(.init(date: Date(), amount: (out ? -1 : 1) * (amount ?? 0), fromBalance: fromBalance))
    }
}
