import Foundation

struct GoalPlan: Identifiable, Equatable {
    var goal: Goal
    var perMonth: Double?
    var perWeek: Double?
    var perPayday: Double?
    var late: Bool
    var id: UUID { goal.id }
}

struct MonthFlow: Identifiable, Equatable {
    var start: Date
    var income: Double
    var expense: Double
    var id: Date { start }
}

struct Finance {
    let money: Money
    var now: Date
    var cal: Calendar = .current

    // MARK: Totales

    /// Dinero para gastar: lo que entró menos lo que salió y lo que apartaste para metas.
    var available: Double {
        let flow = money.transactions.reduce(0) { $0 + ($1.kind == .ingreso ? $1.amount : -$1.amount) }
        let moved = money.goals.flatMap(\.deposits).filter(\.fromBalance).reduce(0) { $0 + $1.amount }
        return money.initialBalance + flow - moved
    }

    var saved: Double { money.goals.reduce(0) { $0 + $1.saved } }
    var stillNeeded: Double { money.goals.reduce(0) { $0 + $1.remaining } }

    func total(_ kind: TransactionKind, inMonthOf date: Date) -> Double {
        money.transactions.filter { $0.kind == kind && cal.isDate($0.date, equalTo: date, toGranularity: .month) }
            .reduce(0) { $0 + $1.amount }
    }

    func byCategory(inMonthOf date: Date) -> [(category: MoneyCategory, amount: Double)] {
        var sums: [MoneyCategory: Double] = [:]
        for t in money.transactions where t.kind == .gasto && cal.isDate(t.date, equalTo: date, toGranularity: .month) {
            sums[t.category, default: 0] += t.amount
        }
        return sums.map { ($0.key, $0.value) }.sorted { $0.1 == $1.1 ? $0.0.rawValue < $1.0.rawValue : $0.1 > $1.1 }
    }

    func months(_ count: Int = 6) -> [MonthFlow] {
        let first = cal.date(from: cal.dateComponents([.year, .month], from: now)) ?? now
        return (0..<count).reversed().compactMap { cal.date(byAdding: .month, value: -$0, to: first) }
            .map { MonthFlow(start: $0, income: total(.ingreso, inMonthOf: $0), expense: total(.gasto, inMonthOf: $0)) }
    }

    // MARK: Plan

    private func monthly(_ kind: TransactionKind) -> Double {
        money.recurring.filter { $0.kind == kind }.reduce(0) { $0 + $1.amount * $1.frequency.perMonth }
    }

    var fixedIncome: Double { monthly(.ingreso) }
    var fixedExpense: Double { monthly(.gasto) }

    /// Gasto variable al mes, según los últimos 30 días (sin contar los gastos fijos ya registrados).
    var variableExpense: Double {
        let from = cal.adding(days: -30, to: now)
        let names = Set(money.recurring.filter { $0.kind == .gasto }.map(\.name))
        return money.transactions.filter { $0.kind == .gasto && $0.date > from && $0.date <= now && !names.contains($0.note) }
            .reduce(0) { $0 + $1.amount }
    }

    /// Lo que te puede quedar cada mes para metas.
    var monthlyRoom: Double { fixedIncome - fixedExpense - variableExpense }

    var payday: Recurring? { money.recurring.filter { $0.kind == .ingreso }.min { $0.next < $1.next } }

    func plan(_ goal: Goal) -> GoalPlan {
        guard let deadline = goal.deadline, goal.remaining > 0 else {
            return GoalPlan(goal: goal, perMonth: nil, perWeek: nil, perPayday: nil, late: false)
        }
        let days = cal.days(from: now, to: deadline)
        guard days > 0 else { return GoalPlan(goal: goal, perMonth: nil, perWeek: nil, perPayday: nil, late: true) }
        let perDay = goal.remaining / Double(days)
        // Con menos de una semana (o un mes) por delante no tiene sentido pedir más de lo que falta.
        let week = min(goal.remaining, perDay * 7), month = min(goal.remaining, perDay * 365 / 12)
        let pay = payday.map { min(goal.remaining, perDay * 365 / 12 / $0.frequency.perMonth) }
        return GoalPlan(goal: goal, perMonth: month, perWeek: week, perPayday: pay, late: false)
    }

    var plans: [GoalPlan] { money.goals.filter { !$0.isComplete && $0.target > 0 }.map(plan) }
    var neededPerMonth: Double { plans.reduce(0) { $0 + ($1.perMonth ?? 0) } }
    var neededPerPayday: Double { plans.reduce(0) { $0 + ($1.perPayday ?? 0) } }

    enum Verdict: Equatable { case noIncome, noGoals, fits(left: Double), tight(left: Double), short(missing: Double) }

    var verdict: Verdict {
        if fixedIncome <= 0 { return .noIncome }
        if neededPerMonth <= 0 { return .noGoals }
        let left = monthlyRoom - neededPerMonth
        if left < 0 { return .short(missing: -left) }
        return left < fixedIncome * 0.1 ? .tight(left: left) : .fits(left: left)
    }

    var advice: String {
        switch verdict {
        case .noIncome:
            return "Agrega cuánto ganas y cada cuándo te pagan para decirte cuánto apartar."
        case .noGoals:
            return "Ponle fecha a una meta y te digo cuánto apartar cada mes."
        case .fits(let left):
            return "Tus metas piden \(Fmt.money(neededPerMonth.rounded())) al mes y te alcanza: te quedarían unos \(Fmt.money(left.rounded())) libres."
        case .tight(let left):
            return "Te alcanza, pero justo: después de apartar \(Fmt.money(neededPerMonth.rounded())) al mes te quedan \(Fmt.money(left.rounded()))."
        case .short(let missing):
            var tip = "Tus metas piden \(Fmt.money(neededPerMonth.rounded())) al mes y te faltan \(Fmt.money(missing.rounded()))."
            if let top = byCategory(inMonthOf: now).first(where: { $0.category != .otro }) {
                tip += " Este mes lo que más gastaste fue \(top.category.title.lowercased()) (\(Fmt.money(top.amount.rounded())))."
            }
            return tip + " Mueve la fecha de una meta o recorta de ahí."
        }
    }

    /// Texto corto que se puede decir en voz alta.
    var summary: String {
        var s = "Tienes \(Fmt.money(available)) disponibles y \(Fmt.money(saved)) ahorrados."
        let active = plans
        if !active.isEmpty {
            s += " Para completar tus metas te faltan \(Fmt.money(active.reduce(0) { $0 + $1.goal.remaining }))."
            if let g = active.filter({ $0.perPayday ?? $0.perWeek != nil }).min(by: { ($0.goal.deadline ?? .distantFuture) < ($1.goal.deadline ?? .distantFuture) }) {
                s += g.perPayday.map { " Para \(g.goal.name) aparta \(Fmt.money($0.rounded(.up))) cada vez que te paguen." }
                    ?? g.perWeek.map { " Para \(g.goal.name) aparta \(Fmt.money($0.rounded(.up))) por semana." } ?? ""
            }
        }
        return s
    }

    static func advance(_ date: Date, _ f: Frequency, _ cal: Calendar) -> Date {
        switch f {
        case .semanal: return cal.adding(days: 7, to: date)
        case .catorcenal: return cal.adding(days: 14, to: date)
        case .mensual: return cal.date(byAdding: .month, value: 1, to: date) ?? date
        case .quincenal:
            let day = cal.component(.day, from: date)
            let last = cal.range(of: .day, in: .month, for: date)?.count ?? 30
            var c = cal.dateComponents([.year, .month, .hour, .minute], from: date)
            if day < 15 { c.day = 15; return cal.date(from: c) ?? date }
            if day < last { c.day = last; return cal.date(from: c) ?? date }
            let next = cal.adding(days: 1, to: date)
            c = cal.dateComponents([.year, .month, .hour, .minute], from: next)
            c.day = 15
            return cal.date(from: c) ?? date
        }
    }
}

extension Money {
    /// Registra un ingreso o gasto fijo que ya ocurrió y mueve su próxima fecha.
    mutating func confirm(_ id: UUID, now: Date, cal: Calendar) {
        guard let i = recurring.firstIndex(where: { $0.id == id }) else { return }
        let r = recurring[i]
        transactions.append(Transaction(kind: r.kind, amount: r.amount, category: r.category, note: r.name, date: now))
        recurring[i].next = Finance.advance(r.next, r.frequency, cal)
    }

    mutating func skip(_ id: UUID, cal: Calendar) {
        guard let i = recurring.firstIndex(where: { $0.id == id }) else { return }
        recurring[i].next = Finance.advance(recurring[i].next, recurring[i].frequency, cal)
    }
}
