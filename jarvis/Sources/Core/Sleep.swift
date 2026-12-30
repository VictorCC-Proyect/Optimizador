import Foundation

struct Night: Equatable {
    var wake: DayMinute
    /// Relativo a la medianoche del día en que despiertas: negativo = la noche anterior.
    var bed: DayMinute
    var bedLong: DayMinute
    var sleepMinutes: Int
    var reason: String
    /// Última hora recomendada para café, preentreno o energizantes.
    var caffeineCutoff: DayMinute
    var screensOff: DayMinute
}

/// Recomendaciones de sueño. Referencias: 7–9 h para adultos jóvenes (National Sleep Foundation) y ciclos de ~90 min,
/// que son un promedio, no una medida exacta de cada persona.
struct SleepPlanner {
    let data: AppData
    var cal: Calendar = .current

    func night(wakingOn date: Date) -> Night {
        let agenda = Agenda(data: data, cal: cal)
        let vacation = agenda.onVacation(date)
        let wd = cal.weekday(date)
        let own = data.activities.filter { a in
            if let d = a.date { return cal.isDate(d, inSameDayAs: date) }
            return a.weekdays.contains(wd)
        }
        return night(weekday: wd, classes: vacation ? [] : agenda.classes(weekday: wd), activities: own)
    }

    /// Para una semana "normal" (sin vacaciones ni actividades de una sola vez).
    func night(weekday: Int) -> Night {
        night(weekday: weekday, classes: Agenda(data: data, cal: cal).classes(weekday: weekday),
              activities: data.activities.filter { $0.date == nil && $0.weekdays.contains(weekday) })
    }

    private func night(weekday: Int, classes: [ClassSession], activities: [Activity]) -> Night {
        let s = data.sleep
        var wake = s.freeDayWake
        var reason = "Sin compromisos temprano"

        func consider(_ candidate: DayMinute, _ why: String) {
            if candidate < wake { wake = candidate; reason = why }
        }
        if let c = classes.first {
            let name = data.subjects.first { $0.id == c.subjectID }?.name ?? "clase"
            consider(c.start - s.commute - s.prep, "\(name) a las \(Fmt.time(c.start))")
        }
        if let g = data.gym.first(where: { $0.weekday == weekday }) {
            consider(g.start - 45, "gym a las \(Fmt.time(g.start))")
        }
        for a in activities where a.kind != .comida {
            consider(a.start - (a.kind == .trabajo ? s.commute + s.prep : 45), "\(a.title) a las \(Fmt.time(a.start))")
        }
        wake = max(wake, 0)
        let asleep = s.cycles * 90
        let bed = wake - asleep - s.latency
        return Night(wake: wake, bed: bed, bedLong: wake - 6 * 90 - s.latency, sleepMinutes: asleep, reason: reason,
                     caffeineCutoff: Fmt.wrap(bed - 8 * 60), screensOff: Fmt.wrap(bed - 45))
    }

    /// Avisos sobre la semana: poco sueño, gym muy tarde, horarios disparejos.
    func warnings() -> [String] {
        var out: [String] = []
        if data.sleep.cycles < 5 {
            out.append("Elegiste \(Fmt.duration(data.sleep.cycles * 90)) de sueño. A tu edad se recomiendan de 7 a 9 horas; sube a 5 ciclos cuando puedas.")
        }
        for g in data.gym.sorted(by: { $0.weekday < $1.weekday }) {
            let next = night(weekday: Week.shift(g.weekday, by: 1))
            let bed = next.bed + 1440
            if bed - g.end < 90 {
                out.append("El \(Week.name(g.weekday)) sales del gym a las \(Fmt.time(g.end)) y deberías dormir a las \(Fmt.time(bed)). Intenta entrenar antes o baja la intensidad al final.")
            }
        }
        let wakes = Week.ordered.map { night(weekday: $0).wake }
        if let lo = wakes.min(), let hi = wakes.max(), hi - lo > 120 {
            out.append("Entre tu día más temprano y el más tarde hay \(Fmt.duration(hi - lo)) de diferencia al despertar. Si la bajas a 1–2 horas, el lunes te cuesta menos.")
        }
        return out
    }

    /// Promedio de los últimos días registrados y cuánto debes.
    func recent(now: Date, days: Int = 7) -> (average: Int, debt: Int, count: Int)? {
        let keys = Set((0..<days).map { cal.dayKey(cal.adding(days: -$0, to: now)) })
        let list = data.sleepLog.filter { keys.contains($0.day) }
        guard !list.isEmpty else { return nil }
        let total = list.reduce(0) { $0 + $1.minutes }
        let goal = data.sleep.cycles * 90
        return (total / list.count, max(0, goal * list.count - total), list.count)
    }

    func summary(for date: Date) -> String {
        let n = night(wakingOn: date)
        return "Para despertar a las \(Fmt.time(n.wake)) (\(n.reason)), acuéstate a las \(Fmt.time(n.bed)): son \(Fmt.duration(n.sleepMinutes)) dormido más \(data.sleep.latency) min para conciliar el sueño. Si puedes, a las \(Fmt.time(n.bedLong)) duermes 9 horas."
    }
}

enum Streak {
    /// Días seguidos cumplidos hacia atrás. `expected` dice qué días contaban (los demás se saltan).
    static func count(done: Set<String>, now: Date, cal: Calendar, expected: (Date) -> Bool = { _ in true }) -> Int {
        var n = 0
        for back in 0..<730 {
            let day = cal.adding(days: -back, to: now)
            if done.contains(cal.dayKey(day)) { n += 1; continue }
            if back == 0 || !expected(day) { continue }
            break
        }
        return n
    }
}
