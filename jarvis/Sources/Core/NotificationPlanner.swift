import Foundation

struct PlannedNotification: Equatable, Identifiable {
    enum When: Equatable {
        case once(Date)
        case weekly(weekday: Int, minute: DayMinute)
    }
    enum Category: String { case task = "TASK", reminder = "REMINDER", gym = "GYM", open = "OPEN" }
    var id: String
    var title: String
    var body: String
    var when: When
    var category: Category = .open
    /// Sección que se abre al tocarla.
    var section: String
    var ref: UUID?
}

/// Decide qué avisos programar. iOS solo guarda 64 pendientes por app, así que lo semanal va como repetición
/// y lo demás (tareas, recordatorios, repasos) ocupa el resto, empezando por lo más cercano.
struct NotificationPlanner {
    static let limit = 60
    static let reservedForOnce = 22

    let data: AppData
    let now: Date
    var cal: Calendar = .current

    func plan() -> [PlannedNotification] {
        let once = onceCandidates().sorted { fireDate($0) < fireDate($1) }
        let weekly = weeklyCandidates()
        let weeklyRoom = Self.limit - min(once.count, Self.reservedForOnce)
        let chosenWeekly = Array(weekly.prefix(weeklyRoom))
        return chosenWeekly + once.prefix(Self.limit - chosenWeekly.count)
    }

    private func fireDate(_ n: PlannedNotification) -> Date {
        if case .once(let d) = n.when { return d }
        return .distantFuture
    }

    // MARK: Cada semana (en orden de importancia)

    func weeklyCandidates() -> [PlannedNotification] {
        var d = data
        let vacation = Agenda(data: data, cal: cal).onVacation(now)
        if vacation { d.classes = [] }
        let agenda = Agenda(data: d, cal: cal)
        let sleep = SleepPlanner(data: d, cal: cal)
        let s = data.settings
        var out: [PlannedNotification] = []

        func weekly(_ weekday: Int, _ minute: Int) -> PlannedNotification.When {
            .weekly(weekday: Week.shift(weekday, by: Int((Double(minute) / 1440).rounded(.down))), minute: Fmt.wrap(minute))
        }

        if s.notifyClasses {
            for c in d.classes.sorted(by: { ($0.weekday, $0.start) < ($1.weekday, $1.start) }) {
                out.append(classNotice(c, id: "class-\(c.id)", when: weekly(c.weekday, c.start - s.classLead), agenda: agenda))
            }
        }
        for a in d.activities where a.date == nil {
            guard let lead = a.lead else { continue }
            for wd in a.weekdays {
                out.append(.init(id: "act-\(a.id)-\(wd)", title: a.title, body: "Empieza a las \(Fmt.time(a.start)).",
                                 when: weekly(wd, a.start - lead), section: "dia"))
            }
        }
        if s.notifySleep {
            for wd in Week.ordered {
                let n = sleep.night(weekday: wd)
                out.append(.init(id: "bed-\(wd)", title: "🌙 Ve bajando el ritmo",
                                 body: "Duérmete a las \(Fmt.time(n.bed)) y despiertas a las \(Fmt.time(n.wake)) con \(Fmt.duration(n.sleepMinutes)) de sueño. Deja el celular.",
                                 when: weekly(wd, n.bed - 30), section: "dia"))
            }
        }
        if s.notifyGym {
            for g in d.gym {
                out.append(.init(id: "gym-\(g.weekday)", title: "🏋️ Gym a las \(Fmt.time(g.start))",
                                 body: g.routine.isEmpty ? "Prepara tu mochila y come algo ligero." : "Toca \(g.routine). Prepara tu mochila.",
                                 when: weekly(g.weekday, g.start - 45), category: .gym, section: "dia"))
            }
        }
        if s.notifyClassLog {
            for wd in Week.ordered {
                let list = agenda.classes(weekday: wd)
                guard let last = list.last else { continue }
                let names = unique(list.compactMap { agenda.subject($0.subjectID)?.name })
                out.append(.init(id: "log-\(wd)", title: "📝 ¿Qué viste hoy?",
                                 body: "Anota el tema de \(Agenda.join(names)) y lo repasamos juntos.",
                                 when: weekly(wd, last.end + 20), section: "temas"))
            }
        }
        if s.notifyMorning {
            for wd in Week.ordered {
                let n = sleep.night(weekday: wd)
                let list = agenda.classes(weekday: wd)
                var body = list.isEmpty ? "Hoy no tienes clases." :
                    "Hoy: \(Agenda.join(list.map { "\(agenda.subject($0.subjectID)?.name ?? "Clase") \(Fmt.time($0.start))" }))."
                if let g = d.gym.first(where: { $0.weekday == wd }) { body += " Gym \(Fmt.time(g.start))." }
                out.append(.init(id: "morning-\(wd)", title: greeting, body: body + " Ábreme para ver tus pendientes.",
                                 when: weekly(wd, n.wake + 5), section: "jarvis"))
            }
        }
        if s.notifyMoney, !(d.money.transactions.isEmpty && d.money.goals.isEmpty && d.money.recurring.isEmpty) {
            out.append(.init(id: "money-week", title: "💰 Cierre de la semana", body: "Revisa en qué se fue tu dinero y cuánto apartar para tus metas.",
                             when: .weekly(weekday: 1, minute: 19 * 60 + 30), section: "dinero"))
        }
        return out
    }

    private var greeting: String {
        let n = data.profile.callName
        return n.isEmpty ? "☀️ Buenos días" : "☀️ Buenos días, \(n)"
    }

    private func classNotice(_ c: ClassSession, id: String, when: PlannedNotification.When, agenda: Agenda) -> PlannedNotification {
        let s = agenda.subject(c.subjectID)
        return .init(id: id, title: "🎓 \(s?.name ?? "Clase") a las \(Fmt.time(c.start))",
                     body: c.room.isEmpty ? "Empieza en \(data.settings.classLead) min." : "Empieza en \(data.settings.classLead) min en \(c.room).",
                     when: when, section: "escuela")
    }

    private func unique(_ list: [String]) -> [String] {
        var seen = Set<String>()
        return list.filter { seen.insert($0).inserted }
    }

    // MARK: Una sola vez

    func onceCandidates() -> [PlannedNotification] {
        let agenda = Agenda(data: data, cal: cal)
        let s = data.settings
        var out: [PlannedNotification] = []
        func add(_ n: PlannedNotification) { if fireDate(n) > now { out.append(n) } }

        if s.notifyTasks {
            for t in data.tasks where !t.isDone {
                let subject = agenda.subject(t.subjectID)?.name
                let head = subject.map { "\($0): \(t.title)" } ?? t.title
                var days = Set<Int>()
                for rule in t.rules {
                    guard let date = date(for: rule, due: t.due) else { continue }
                    if let d = daysBefore(rule) { days.insert(d) }
                    add(.init(id: "task-\(t.id)-\(rule.rawValue)", title: "\(t.kind == .examen ? "📖" : "📚") \(head)",
                              body: "\(t.kind.title) para \(relative(t.due, from: date)) a las \(Fmt.time(t.due, cal)).",
                              when: .once(date), category: .task, section: "tareas", ref: t.id))
                }
                if t.insist {
                    for back in (0...3) where !days.contains(back) {
                        let date = cal.at(s.reminderMinute, on: cal.adding(days: -back, to: t.due))
                        guard date < t.due else { continue }
                        add(.init(id: "task-\(t.id)-insist\(back)", title: "⏳ ¿Ya terminaste? \(head)",
                                  body: "Es para \(relative(t.due, from: date)) a las \(Fmt.time(t.due, cal)). Márcala cuando la acabes y dejo de insistir.",
                                  when: .once(date), category: .task, section: "tareas", ref: t.id))
                    }
                }
                let after = cal.date(byAdding: .hour, value: 2, to: t.due) ?? t.due
                add(.init(id: "task-\(t.id)-late", title: "¿Entregaste \(t.title)?", body: "Márcala como hecha o cámbiale la fecha.",
                          when: .once(after), category: .task, section: "tareas", ref: t.id))
            }
        }
        for r in data.reminders where !r.done {
            add(.init(id: "rem-\(r.id)", title: "🔔 \(r.text)", body: "Me pediste que te lo recordara.", when: .once(r.date),
                      category: .reminder, section: "dia", ref: r.id))
        }
        for a in data.activities {
            guard let day = a.date, let lead = a.lead else { continue }
            add(.init(id: "act-\(a.id)", title: a.title, body: "Empieza a las \(Fmt.time(a.start)).\(a.notes.isEmpty ? "" : " \(a.notes)")",
                      when: .once(cal.at(a.start - lead, on: day)), section: "dia"))
        }
        if s.notifyReviews {
            var byDay: [Date: [String]] = [:]
            for t in data.topics {
                guard let d = t.nextReview else { continue }
                byDay[max(cal.startOfDay(for: d), cal.startOfDay(for: now)), default: []].append(t.title)
            }
            for (day, titles) in byDay {
                add(.init(id: "review-\(cal.dayKey(day))", title: "🧠 Toca repasar",
                          body: "\(Agenda.join(Array(titles.prefix(3))))\(titles.count > 3 ? " y \(titles.count - 3) más" : ""). Te hago un quiz rápido.",
                          when: .once(cal.at(17 * 60 + 30, on: day)), section: "temas"))
            }
        }
        if s.notifyMoney {
            let goalsShare = Finance(money: data.money, now: now, cal: cal).neededPerPayday
            for r in data.money.recurring {
                let isPay = r.kind == .ingreso
                let extra = isPay && goalsShare > 0 ? " Aparta \(Fmt.money(goalsShare.rounded(.up))) para tus metas." : ""
                add(.init(id: "rec-\(r.id)", title: isPay ? "💵 ¿Ya te cayó \(r.name)?" : "🧾 Toca pagar \(r.name)",
                          body: "\(Fmt.money(r.amount)). Confírmalo en la app para que cuadre tu saldo.\(extra)",
                          when: .once(cal.at(11 * 60, on: r.next)), section: "dinero"))
            }
        }
        if let until = data.profile.vacationUntil, agenda.onVacation(now) {
            add(.init(id: "vacation", title: "🎒 Mañana regresas a clases", body: "Ábreme para reactivar los avisos de tu horario y acomodar el sueño.",
                      when: .once(cal.at(18 * 60, on: cal.adding(days: -1, to: until))), section: "escuela"))
            if s.notifyClasses {
                // La primera semana se programa desde ahora por si no abres la app antes.
                for offset in 0..<7 {
                    let day = cal.adding(days: offset, to: until)
                    for c in agenda.classes(on: day) {
                        add(classNotice(c, id: "class-\(c.id)", when: .once(cal.at(c.start - s.classLead, on: day)), agenda: agenda))
                    }
                }
            }
        }
        return out
    }

    private func daysBefore(_ rule: ReminderRule) -> Int? {
        switch rule {
        case .semana: 7
        case .tresDias: 3
        case .dosDias: 2
        case .unDia: 1
        case .dosHoras, .unaHora: nil
        }
    }

    func date(for rule: ReminderRule, due: Date) -> Date? {
        if let d = daysBefore(rule) { return cal.at(data.settings.reminderMinute, on: cal.adding(days: -d, to: due)) }
        // Entregas de madrugada o temprano: el aviso de "horas antes" pasa a la noche anterior.
        if cal.minute(due) < 9 * 60 { return rule == .dosHoras ? cal.at(21 * 60, on: cal.adding(days: -1, to: due)) : nil }
        return cal.date(byAdding: .hour, value: rule == .dosHoras ? -2 : -1, to: due)
    }

    private func relative(_ due: Date, from date: Date) -> String { Fmt.day(due, cal, now: date) }
}
