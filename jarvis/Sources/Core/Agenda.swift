import Foundation

struct AgendaItem: Identifiable, Equatable {
    enum Kind: String { case wake, classSession, gym, activity, task, reminder, calendar, bed }
    var id: String
    var kind: Kind
    var title: String
    var detail = ""
    var start: DayMinute
    var end: DayMinute?
    var tint: Tint = .cyan
    var done = false
    var ref: UUID?
}

struct Gap: Equatable, Identifiable {
    var start: DayMinute
    var end: DayMinute
    var minutes: Int { end - start }
    var id: Int { start }
}

/// Evento del calendario del iPhone (solo lectura).
struct CalendarEvent: Equatable, Identifiable {
    var id: String
    var title: String
    var start: Date
    var end: Date
    var allDay: Bool
}

struct Agenda {
    let data: AppData
    var cal: Calendar = .current
    var events: [CalendarEvent] = []

    func subject(_ id: UUID?) -> Subject? { id.flatMap { i in data.subjects.first { $0.id == i } } }

    func onVacation(_ date: Date) -> Bool {
        guard let until = data.profile.vacationUntil else { return false }
        return cal.startOfDay(for: date) < cal.startOfDay(for: until)
    }

    func classes(on date: Date) -> [ClassSession] {
        guard !onVacation(date) else { return [] }
        return classes(weekday: cal.weekday(date))
    }

    func classes(weekday: Int) -> [ClassSession] {
        data.classes.filter { $0.weekday == weekday }.sorted { $0.start < $1.start }
    }

    func activities(on date: Date) -> [Activity] {
        let wd = cal.weekday(date)
        return data.activities.filter { a in
            if let d = a.date { return cal.isDate(d, inSameDayAs: date) }
            return a.weekdays.contains(wd)
        }.sorted { $0.start < $1.start }
    }

    func gym(on date: Date) -> GymDay? {
        let wd = cal.weekday(date)
        return data.gym.first { $0.weekday == wd }
    }

    var pending: [SchoolTask] { data.tasks.filter { !$0.isDone }.sorted { $0.due < $1.due } }

    func overdue(now: Date) -> [SchoolTask] { pending.filter { $0.due < now } }

    func tasks(dueOn date: Date) -> [SchoolTask] {
        data.tasks.filter { cal.isDate($0.due, inSameDayAs: date) }.sorted { $0.due < $1.due }
    }

    // MARK: Línea del día

    func items(on date: Date) -> [AgendaItem] {
        var out: [AgendaItem] = []
        let key = cal.dayKey(date)
        let night = SleepPlanner(data: data, cal: cal).night(wakingOn: date)
        out.append(AgendaItem(id: "wake", kind: .wake, title: "Despertar", detail: night.reason, start: night.wake, tint: .amber))

        for c in classes(on: date) {
            let s = subject(c.subjectID)
            out.append(AgendaItem(id: "class-\(c.id)", kind: .classSession, title: s?.name ?? "Clase",
                                  detail: [c.room, s?.teacher ?? ""].filter { !$0.isEmpty }.joined(separator: " · "),
                                  start: c.start, end: c.end, tint: s?.tint ?? .cyan, ref: c.id))
        }
        if let g = gym(on: date) {
            out.append(AgendaItem(id: "gym", kind: .gym, title: "Gym", detail: g.routine, start: g.start, end: g.end,
                                  tint: .green, done: data.gymLog.contains(key)))
        }
        for a in activities(on: date) {
            out.append(AgendaItem(id: "act-\(a.id)", kind: .activity, title: a.title, detail: !a.notes.isEmpty ? a.notes : a.kind.title.plain == a.title.plain ? "" : a.kind.title,
                                  start: a.start, end: a.end, tint: a.kind == .trabajo ? .blue : .violet, ref: a.id))
        }
        for t in tasks(dueOn: date) {
            out.append(AgendaItem(id: "task-\(t.id)", kind: .task, title: "Entrega: \(t.title)", detail: subject(t.subjectID)?.name ?? t.kind.title,
                                  start: cal.minute(t.due), tint: .red, done: t.isDone, ref: t.id))
        }
        for r in data.reminders where cal.isDate(r.date, inSameDayAs: date) {
            out.append(AgendaItem(id: "rem-\(r.id)", kind: .reminder, title: r.text, start: cal.minute(r.date), tint: .pink,
                                  done: r.done, ref: r.id))
        }
        for e in events where cal.isDate(e.start, inSameDayAs: date) {
            out.append(AgendaItem(id: "cal-\(e.id)-\(e.start.timeIntervalSince1970)", kind: .calendar, title: e.title,
                                  detail: e.allDay ? "Todo el día" : "Calendario",
                                  start: e.allDay ? 0 : cal.minute(e.start), end: e.allDay ? nil : max(cal.minute(e.start), cal.isDate(e.end, inSameDayAs: date) ? cal.minute(e.end) : 1439),
                                  tint: .teal))
        }
        let next = SleepPlanner(data: data, cal: cal).night(wakingOn: cal.adding(days: 1, to: date))
        // `bed` cuenta desde la medianoche de mañana: negativo = hoy en la noche, positivo = pasada la medianoche.
        out.append(AgendaItem(id: "bed", kind: .bed, title: "Dormir", detail: "para despertar a las \(Fmt.time(next.wake))",
                              start: next.bed + 1440, tint: .violet))
        return out.sorted { ($0.start, $0.id) < ($1.start, $1.id) }
    }

    private func busy(on date: Date) -> [(title: String, start: Int, end: Int)] {
        var out: [(String, Int, Int)] = classes(on: date).map { (subject($0.subjectID)?.name ?? "Clase", $0.start, $0.end) }
        if let g = gym(on: date) { out.append(("Gym", g.start, g.end)) }
        out += activities(on: date).map { ($0.title, $0.start, $0.end) }
        for e in events where !e.allDay && cal.isDate(e.start, inSameDayAs: date) {
            out.append((e.title, cal.minute(e.start), cal.isDate(e.end, inSameDayAs: date) ? cal.minute(e.end) : 1440))
        }
        return out.filter { $0.2 > $0.1 }.sorted { $0.1 < $1.1 }
    }

    /// Huecos libres entre despertar y una hora antes de dormir.
    func gaps(on date: Date, min: Int = 45, after: DayMinute = 0) -> [Gap] {
        let planner = SleepPlanner(data: data, cal: cal)
        let start = max(planner.night(wakingOn: date).wake + data.sleep.prep, after)
        let end = Swift.min(1440, planner.night(wakingOn: cal.adding(days: 1, to: date)).bed + 1440) - 60
        var cursor = start
        var out: [Gap] = []
        for b in busy(on: date) {
            if b.start - cursor >= min, b.start <= end { out.append(Gap(start: cursor, end: b.start)) }
            cursor = max(cursor, b.end)
        }
        if end - cursor >= min { out.append(Gap(start: cursor, end: end)) }
        return out
    }

    /// Cosas que se enciman en un día: "Gym se encima con Cálculo (18:00)".
    func conflicts(on date: Date) -> [String] {
        let b = busy(on: date)
        var out: [String] = []
        for i in b.indices {
            for j in b.indices where j > i && b[j].start < b[i].end {
                out.append("\(b[j].title) se encima con \(b[i].title) (\(Fmt.time(b[j].start)))")
            }
        }
        return out
    }

    /// La clase que está pasando o la próxima en los siguientes 7 días.
    func nextClass(now: Date) -> (session: ClassSession, date: Date, ongoing: Bool)? {
        for offset in 0..<8 {
            let day = cal.adding(days: offset, to: now)
            for c in classes(on: day) {
                let start = cal.at(c.start, on: day), end = cal.at(c.end, on: day)
                if end > now { return (c, start, start <= now) }
            }
        }
        return nil
    }

    // MARK: Resumen hablado

    func brief(for date: Date, now: Date) -> String {
        let label = Fmt.day(date, cal, now: now)
        var parts: [String] = []
        let isToday = cal.isDate(date, inSameDayAs: now)

        let cls = classes(on: date).filter { !isToday || cal.at($0.end, on: date) > now }
        if cls.isEmpty {
            parts.append(onVacation(date) ? "Estás de vacaciones, sin clases \(label)." :
                         isToday && !classes(on: date).isEmpty ? "Ya terminaste tus clases de hoy." : "No tienes clases \(label).")
        } else {
            let list = cls.map { "\(subject($0.subjectID)?.name ?? "Clase") a las \(Fmt.time($0.start))\($0.room.isEmpty ? "" : " en \($0.room)")" }
            parts.append("\(label.capitalizedFirst) tienes \(cls.count == 1 ? "una clase" : "\(cls.count) clases"): \(Self.join(list)).")
        }
        if let g = gym(on: date), !isToday || cal.at(g.end, on: date) > now {
            parts.append("Gym de \(Fmt.time(g.start)) a \(Fmt.time(g.end))\(g.routine.isEmpty ? "" : ", toca \(g.routine)").")
        }
        let acts = activities(on: date).filter { !isToday || cal.at($0.end, on: date) > now }
        if !acts.isEmpty { parts.append("También: \(Self.join(acts.map { "\($0.title) a las \(Fmt.time($0.start))" })).") }
        let ev = events.filter { cal.isDate($0.start, inSameDayAs: date) }
        if !ev.isEmpty { parts.append("En tu calendario: \(Self.join(ev.prefix(4).map { $0.allDay ? $0.title : "\($0.title) a las \(Fmt.time($0.start, cal))" })).") }

        let due = tasks(dueOn: date).filter { !$0.isDone && $0.due >= now }
        if !due.isEmpty { parts.append("Entregas \(label): \(Self.join(due.map { "\($0.title) a las \(Fmt.time($0.due, cal))" })).") }
        let late = overdue(now: now)
        if isToday, !late.isEmpty { parts.append("Ojo: \(late.count == 1 ? "tienes 1 entrega atrasada" : "tienes \(late.count) entregas atrasadas"), \(Self.join(late.prefix(3).map(\.title))).") }
        let soon = pending.filter { $0.due > now && !cal.isDate($0.due, inSameDayAs: date) && cal.days(from: date, to: $0.due) <= 3 && cal.days(from: date, to: $0.due) > 0 }
        if !soon.isEmpty { parts.append("Se acerca: \(Self.join(soon.prefix(3).map { "\($0.title), \(Fmt.day($0.due, cal, now: now))" })).") }
        let rem = data.reminders.filter { !$0.done && $0.date >= now && cal.isDate($0.date, inSameDayAs: date) }
        if !rem.isEmpty { parts.append("Recordatorios: \(Self.join(rem.map { "\($0.text) a las \(Fmt.time($0.date, cal))" })).") }
        return parts.joined(separator: " ")
    }

    static func join(_ list: [String]) -> String {
        guard let last = list.last else { return "" }
        return list.count == 1 ? last : list.dropLast().joined(separator: ", ") + " y " + last
    }

    // MARK: Plan de estudio

    /// Reparte sesiones de estudio en los huecos libres de los días anteriores a una entrega o examen.
    func studyPlan(for task: SchoolTask, now: Date, minutes: Int = 60, maxSessions: Int = 4) -> [Activity] {
        let daysLeft = cal.days(from: now, to: task.due)
        guard daysLeft >= 0 else { return [] }
        // Primero los días más cercanos a la entrega, sin contar el mismo día (salvo que sea hoy).
        let offsets = daysLeft == 0 ? [0] : Array(max(0, daysLeft - 7)..<daysLeft).reversed()
        var out: [Activity] = []
        for o in offsets where out.count < maxSessions {
            let day = cal.adding(days: o, to: now)
            let after = o == 0 ? cal.minute(now) + 15 : 0
            guard let gap = gaps(on: day, min: minutes, after: after).max(by: { score($0) < score($1) }) else { continue }
            let start = Int((Double(gap.start + min(15, gap.minutes - minutes)) / 5).rounded(.up)) * 5
            guard start + minutes <= gap.end + 5 else { continue }
            if o == daysLeft { guard cal.at(start + minutes, on: day) < task.due else { continue } }
            out.append(Activity(title: "Estudiar: \(task.title)", kind: .estudio, date: cal.startOfDay(for: day),
                                start: start, end: start + minutes, notes: subject(task.subjectID)?.name ?? ""))
        }
        return out.sorted { ($0.date ?? now) < ($1.date ?? now) }
    }

    /// Prefiere huecos amplios, sin castigar los que simplemente son enormes.
    private func score(_ g: Gap) -> Int { min(g.minutes, 150) - (g.start >= 21 * 60 ? 60 : 0) }
}

/// Repaso espaciado para temas y tarjetas.
enum Review {
    static let steps = [1, 3, 7, 14, 30, 60]

    static func next(stage: Int, remembered: Bool, now: Date, cal: Calendar = .current) -> (stage: Int, date: Date) {
        let s = remembered ? min(stage + 1, steps.count - 1) : 0
        return (s, cal.adding(days: steps[s], to: cal.startOfDay(for: now)))
    }

    static func first(_ u: Understanding, now: Date, cal: Calendar = .current) -> (stage: Int, date: Date) {
        let s = u == .bien ? 1 : 0
        return (s, cal.adding(days: steps[s], to: cal.startOfDay(for: now)))
    }
}

/// "¿Cuánto necesito sacar?"
struct GradeMath {
    let grades: [Grade]
    let maxScore: Double
    let pass: Double

    var weightDone: Double { grades.reduce(0) { $0 + $1.weight } }
    /// Puntos ya asegurados sobre la calificación final.
    var earned: Double { grades.reduce(0) { $0 + $1.score * $1.weight / 100 } }
    var average: Double? { weightDone > 0 ? earned / weightDone * 100 : nil }

    /// Promedio que necesitas en lo que falta para llegar a `goal`. nil si ya no falta nada.
    func needed(for goal: Double) -> Double? {
        let left = 100 - weightDone
        guard left > 0.01 else { return nil }
        return max(0, (goal - earned) / left * 100)
    }

    var summary: String {
        guard let avg = average else { return "Agrega tus calificaciones para ver cómo vas." }
        guard let need = needed(for: pass) else {
            return earned >= pass - 0.001 ? "Aprobada con \(Fmt.number(earned))." : "Final: \(Fmt.number(earned)), por debajo de \(Fmt.number(pass))."
        }
        if need <= 0 { return "Vas en \(Fmt.number(avg)) y ya tienes asegurado el pase." }
        if need > maxScore { return "Vas en \(Fmt.number(avg)). Con lo que falta ya no alcanza para \(Fmt.number(pass)): habla con tu profe." }
        return "Vas en \(Fmt.number(avg)). Necesitas \(Fmt.number(need)) en lo que falta para pasar con \(Fmt.number(pass))."
    }
}
