import Foundation

enum Week {
    /// Lunes primero.
    static let ordered = [2, 3, 4, 5, 6, 7, 1]
    static let names = [1: "domingo", 2: "lunes", 3: "martes", 4: "miércoles", 5: "jueves", 6: "viernes", 7: "sábado"]
    static let short = [1: "D", 2: "L", 3: "M", 4: "X", 5: "J", 6: "V", 7: "S"]

    static func name(_ weekday: Int) -> String { names[weekday] ?? "" }
    static func shift(_ weekday: Int, by days: Int) -> Int { ((weekday - 1 + days) % 7 + 7) % 7 + 1 }

    /// "lun a vie", "lunes y jueves"…
    static func summary(_ days: [Int]) -> String {
        let set = Set(days)
        if set.count == 7 { return "todos los días" }
        if set == [2, 3, 4, 5, 6] { return "lunes a viernes" }
        let list = ordered.filter(set.contains).map(name)
        guard let last = list.last else { return "" }
        return list.count == 1 ? last : list.dropLast().joined(separator: ", ") + " y " + last
    }
}

extension Calendar {
    func weekday(_ date: Date) -> Int { component(.weekday, from: date) }

    func minute(_ date: Date) -> DayMinute {
        let c = dateComponents([.hour, .minute], from: date)
        return (c.hour ?? 0) * 60 + (c.minute ?? 0)
    }

    /// El día de `date` a esa hora. Acepta minutos negativos o mayores de 1440 (otro día).
    func at(_ minute: DayMinute, on date: Date) -> Date {
        let days = Int((Double(minute) / 1440).rounded(.down))
        let m = minute - days * 1440
        let day = self.date(byAdding: .day, value: days, to: startOfDay(for: date)) ?? date
        return self.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: day) ?? day
    }

    func days(from a: Date, to b: Date) -> Int {
        dateComponents([.day], from: startOfDay(for: a), to: startOfDay(for: b)).day ?? 0
    }

    func adding(days: Int, to date: Date) -> Date { self.date(byAdding: .day, value: days, to: date) ?? date }

    func dayKey(_ date: Date) -> String {
        let c = dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}

enum Fmt {
    /// Sigue el formato de hora del iPhone.
    nonisolated(unsafe) static var uses24h: Bool = {
        let f = DateFormatter.dateFormat(fromTemplate: "j", options: 0, locale: .current) ?? "H"
        return !f.contains("a")
    }()

    static func wrap(_ minute: DayMinute) -> DayMinute { ((minute % 1440) + 1440) % 1440 }

    /// "7:05 am" o "19:05" según el reloj del iPhone.
    static func time(_ minute: DayMinute) -> String {
        let m = wrap(minute)
        if uses24h { return String(format: "%d:%02d", m / 60, m % 60) }
        let h = (m / 60) % 12 == 0 ? 12 : (m / 60) % 12
        return String(format: "%d:%02d %@", h, m % 60, m < 720 ? "am" : "pm")
    }

    static func time(_ date: Date, _ cal: Calendar = .current) -> String { time(cal.minute(date)) }

    static func duration(_ minutes: Int) -> String {
        let h = minutes / 60, m = minutes % 60
        if h == 0 { return "\(m) min" }
        return m == 0 ? "\(h) h" : "\(h) h \(m) min"
    }

    static func money(_ amount: Double) -> String {
        let n = NumberFormatter()
        n.numberStyle = .decimal
        n.locale = Locale(identifier: "es_MX")
        n.groupingSeparator = ","
        n.decimalSeparator = "."
        n.usesGroupingSeparator = true
        let rounded = (amount * 100).rounded() / 100
        let whole = rounded == rounded.rounded()
        n.minimumFractionDigits = whole ? 0 : 2
        n.maximumFractionDigits = whole ? 0 : 2
        return (rounded < 0 ? "-$" : "$") + (n.string(from: NSNumber(value: abs(rounded))) ?? "\(abs(rounded))")
    }

    static func number(_ value: Double) -> String {
        value == value.rounded() ? String(Int(value)) : String(format: "%.1f", value)
    }

    static func day(_ date: Date, _ cal: Calendar = .current, now: Date = Date()) -> String {
        switch cal.days(from: now, to: date) {
        case 0: return "hoy"
        case 1: return "mañana"
        case 2: return "pasado mañana"
        case -1: return "ayer"
        case 3...6: return "el " + Week.name(cal.weekday(date))
        default: return "el " + longDay(date, cal)
        }
    }

    /// "jueves 7 de enero"
    static func longDay(_ date: Date, _ cal: Calendar = .current) -> String {
        let months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
                      "septiembre", "octubre", "noviembre", "diciembre"]
        let c = cal.dateComponents([.day, .month], from: date)
        return "\(Week.name(cal.weekday(date))) \(c.day ?? 0) de \(months[(c.month ?? 1) - 1])"
    }

    static func dayTime(_ date: Date, _ cal: Calendar = .current, now: Date = Date()) -> String {
        "\(day(date, cal, now: now)) a las \(time(date, cal))"
    }
}

extension String {
    var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }

    /// Minúsculas y sin acentos, para comparar texto dictado.
    var plain: String {
        let map: [Character: Character] = ["á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u", "ü": "u", "ñ": "n"]
        return String(lowercased().precomposedStringWithCanonicalMapping.map { map[$0] ?? $0 })
    }

    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}
