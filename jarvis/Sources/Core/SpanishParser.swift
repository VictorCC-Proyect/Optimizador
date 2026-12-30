import Foundation

/// Entiende fechas, horas y cantidades dictadas en español sin internet.
struct SpanishParser {
    var cal: Calendar = .current
    var now: Date

    private static let numbers: [String: Int] = [
        "una": 1, "uno": 1, "un": 1, "dos": 2, "tres": 3, "cuatro": 4, "cinco": 5, "seis": 6, "siete": 7, "ocho": 8,
        "nueve": 9, "diez": 10, "once": 11, "doce": 12, "quince": 15, "veinte": 20, "treinta": 30, "media": 30, "cuarto": 15,
    ]

    /// Hora del texto: "a las 7", "7:30 pm", "a las ocho y media de la noche".
    func time(in text: String) -> DayMinute? {
        let t = text.plain
        let words = Self.numbers.keys.sorted { $0.count > $1.count }.joined(separator: "|")
        let patterns = [
            #"\ba las? (\d{1,2}|\#(words))(?:[:.](\d{2})| y (\d{1,2}|\#(words)))?\s*(am|a\.m\.?|pm|p\.m\.?|de la manana|de la tarde|de la noche)?"#,
            #"\b(\d{1,2}):(\d{2})()\s*(am|a\.m\.?|pm|p\.m\.?|de la manana|de la tarde|de la noche)?"#,
            #"\b(\d{1,2})()()\s*(am|a\.m\.?|pm|p\.m\.?)(?=\W|$)"#,
        ]
        for p in patterns {
            guard let g = match(p, t) else { continue }
            guard var h = value(g[1]), h < 24 else { continue }
            let m = value(g[2]) ?? value(g[3]) ?? 0
            guard m < 60 else { continue }
            let suffix = g[4] ?? ""
            if suffix.hasPrefix("p") || suffix.contains("tarde") || suffix.contains("noche") {
                if h < 12 { h += 12 }
            } else if suffix.hasPrefix("a") || suffix.contains("manana") {
                if h == 12 { h = 0 }
            } else if h >= 1 && h <= 6 {
                h += 12 // "a las 5" casi siempre es de la tarde
            }
            return h * 60 + m
        }
        return nil
    }

    /// Día del texto: hoy, mañana, el viernes, en 3 días. nil si no menciona ninguno.
    func day(in text: String) -> Date? {
        let t = text.plain.replacingOccurrences(of: "de la manana", with: "")
        let today = cal.startOfDay(for: now)
        if t.contains("pasado manana") { return cal.adding(days: 2, to: today) }
        if match(#"\bmanana\b"#, t) != nil { return cal.adding(days: 1, to: today) }
        if match(#"\bhoy\b|esta (tarde|noche)"#, t) != nil { return today }
        if let g = match(#"\ben (\d+|\#(Self.numbers.keys.joined(separator: "|"))) dias?\b"#, t), let n = value(g[1]) {
            return cal.adding(days: n, to: today)
        }
        for (wd, name) in Week.names where match("\\b\(name.plain)\\b", t) != nil {
            let diff = (wd - cal.weekday(now) + 7) % 7
            return cal.adding(days: diff == 0 ? 7 : diff, to: today)
        }
        return nil
    }

    /// Momento futuro: combina día y hora; "en 20 minutos", "en 2 horas".
    func moment(in text: String) -> Date? {
        let t = text.plain
        if let g = match(#"\ben (\d+|\#(Self.numbers.keys.joined(separator: "|"))) (minutos?|horas?)\b"#, t), let n = value(g[1]) {
            return now.addingTimeInterval(Double(n) * (g[2]!.hasPrefix("h") ? 3600 : 60))
        }
        guard let minute = time(in: text) else { return nil }
        if let d = day(in: text) { return cal.at(minute, on: d) }
        let today = cal.at(minute, on: now)
        return today > now ? today : cal.at(minute, on: cal.adding(days: 1, to: now))
    }

    /// Cantidad de dinero: "150 pesos", "$1,200.50", "2 mil".
    func amount(in text: String) -> Double? {
        let t = text.plain
        guard let g = match(#"\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(mil)?\b"#, t),
              let raw = g[1], let v = Double(raw.replacingOccurrences(of: ",", with: "")) else { return nil }
        return g[2] == nil ? v : v * 1000
    }

    func value(_ s: String?) -> Int? {
        guard let s, !s.isEmpty else { return nil }
        return Int(s) ?? Self.numbers[s]
    }

    func match(_ pattern: String, _ text: String) -> [String?]? {
        guard let re = try? NSRegularExpression(pattern: pattern),
              let m = re.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) else { return nil }
        return (0..<max(5, m.numberOfRanges)).map { i in
            i < m.numberOfRanges ? Range(m.range(at: i), in: text).map { String(text[$0]) } : nil
        }
    }
}

/// Palabra de activación "Jarvis".
enum WakeWord {
    static let variants = ["jarvis", "yarvis", "jarbis", "yarbis", "charvis", "harvis", "jarvi", "garvis"]

    /// Si el texto llama a Jarvis, devuelve lo que se dijo después (puede ser vacío).
    static func command(in text: String) -> String? {
        let words = text.split(separator: " ", omittingEmptySubsequences: true)
        guard let i = words.lastIndex(where: { w in
            let clean = String(w).plain.filter(\.isLetter)
            return variants.contains(clean)
        }) else { return nil }
        return words[(i + 1)...].joined(separator: " ").trimmed
    }
}

/// Respuestas y acciones que no necesitan internet ni clave de IA.
struct LocalBrain {
    var cal: Calendar = .current
    var now: Date
    var events: [CalendarEvent] = []

    struct Reply: Equatable {
        var text: String
        var actions: [String] = []
        var isMoney = false
    }

    /// `moneyOnly`: solo contesta temas de dinero (para no mandarlos a la IA).
    func answer(_ raw: String, data: inout AppData, moneyOnly: Bool = false) -> Reply? {
        let t = raw.plain
        let p = SpanishParser(cal: cal, now: now)
        let has: (String) -> Bool = { p.match($0, t) != nil }

        // Movimientos: "gasté 150 en comida", "me pagaron 2500"
        if let amount = p.amount(in: raw) {
            let spent = has(#"\b(gaste|pague|compre|me gaste|se me fueron)\b"#)
            let earned = has(#"\b(gane|me pagaron|me depositaron|me dieron|cobre|recibi|me cayo|me cayeron)\b"#)
            if spent || earned {
                let kind: TransactionKind = spent ? .gasto : .ingreso
                let cat = Self.category(for: t, kind: kind)
                data.money.transactions.append(Transaction(kind: kind, amount: amount, category: cat, note: raw.trimmed, date: now))
                let left = Finance(money: data.money, now: now, cal: cal).available
                return Reply(text: "Anotado. Te quedan \(Fmt.money(left)) disponibles.",
                             actions: ["\(kind.title) de \(Fmt.money(amount)) en \(cat.title)"], isMoney: true)
            }
            if has(#"\b(ahorre|aparte|abone|abona|aparta|guarda|guarde|mete)\b"#), !data.money.goals.isEmpty {
                let i = data.money.goals.firstIndex { t.contains($0.name.plain) } ?? (data.money.goals.count == 1 ? 0 : nil)
                guard let i else { return Reply(text: "¿A cuál meta? Tienes \(Agenda.join(data.money.goals.map(\.name))).", isMoney: true) }
                data.money.goals[i].deposits.append(.init(date: now, amount: amount))
                let g = data.money.goals[i]
                return Reply(text: g.isComplete ? "¡Meta cumplida! Ya juntaste \(Fmt.money(g.saved)) para \(g.name)." : "Listo. \(g.name) va en \(Fmt.money(g.saved)) de \(Fmt.money(g.target)); te faltan \(Fmt.money(g.remaining)).",
                             actions: ["\(Fmt.money(amount)) a \(g.name)"], isMoney: true)
            }
        }
        if has(#"\b(ahorrad|ahorro|ahorrar|cuanto (dinero )?tengo|dinero|saldo|mis metas|cuanto me (falta|queda) para|finanzas|gastado)"#),
           !has(#"\b(que es|que son|explica|que significa)\b"#) {
            return Reply(text: Finance(money: data.money, now: now, cal: cal).summary, isMoney: true)
        }
        if moneyOnly { return nil }

        let agenda = Agenda(data: data, cal: cal, events: events)

        if has(#"\b(recuerdame|recordarme|acuerdame|avisame)\b"#) {
            guard let when = p.moment(in: raw), when > now else { return Reply(text: "¿A qué hora te lo recuerdo?") }
            let text = Self.reminderText(raw)
            data.reminders.append(Reminder(text: text, date: when))
            return Reply(text: "Listo, te aviso \(Fmt.dayTime(when, cal, now: now)).", actions: ["Recordatorio: \(text)"])
        }
        if has(#"\b(siguiente|proxima) clase\b|\bque clase (tengo|sigue|me toca)\b"#) {
            guard let n = agenda.nextClass(now: now) else { return Reply(text: "No tienes clases en los próximos días.") }
            let s = agenda.subject(n.session.subjectID)
            let place = n.session.room.isEmpty ? "" : " en \(n.session.room)"
            return Reply(text: n.ongoing ? "Ahora estás en \(s?.name ?? "clase")\(place), termina a las \(Fmt.time(n.session.end))."
                                         : "Sigue \(s?.name ?? "clase") \(Fmt.dayTime(n.date, cal, now: now))\(place).")
        }
        if has(#"\b(dormir|dormirme|duermo|acostarme|despertar|despertarme|levantarme)\b"#) {
            let target = cal.minute(now) < 5 * 60 ? now : cal.adding(days: 1, to: now)
            return Reply(text: SleepPlanner(data: data, cal: cal).summary(for: target))
        }
        if has(#"\b(tareas?|pendientes?|entregas?|trabajos?|examen|examenes)\b"#), !has(#"\b(agrega|anota|apunta|nueva|nuevo|explica)\b"#) {
            let list = agenda.pending
            guard !list.isEmpty else { return Reply(text: "No tienes entregas pendientes.") }
            let text = list.prefix(5).map { "\($0.title)\(agenda.subject($0.subjectID).map { " de \($0.name)" } ?? ""), \($0.due < now ? "atrasada" : Fmt.dayTime($0.due, cal, now: now))" }
            return Reply(text: "Tienes \(list.count) \(list.count == 1 ? "pendiente" : "pendientes"): \(Agenda.join(text)).")
        }
        if has(#"\b(que tengo|mi dia|agenda|que hay|resumen|buenos dias|que me toca|mi horario)\b"#) {
            return Reply(text: agenda.brief(for: p.day(in: raw) ?? now, now: now))
        }
        if has(#"\bque hora es\b"#) { return Reply(text: "Son las \(Fmt.time(now, cal)).") }
        if has(#"^(hola|hey|que onda)\b"#) || has(#"\bquien eres\b"#) {
            let n = data.profile.callName
            return Reply(text: "Hola\(n.isEmpty ? "" : ", \(n)"). Soy Jarvis: llevo tus clases, tareas, gym, sueño y dinero. Pregúntame qué tienes hoy.")
        }
        return nil
    }

    static func category(for plain: String, kind: TransactionKind) -> MoneyCategory {
        let map: [(MoneyCategory, [String])] = kind == .ingreso
            ? [(.sueldo, ["sueldo", "quincena", "nomina", "trabajo", "pagaron"]), (.beca, ["beca"]),
               (.familia, ["papa", "mama", "abuel", "tio", "tia", "herman"]), (.ventas, ["vendi", "venta"])]
            : [(.suplementos, ["proteina", "creatina", "preentreno", "suplemento"]),
               (.comida, ["comida", "comer", "taco", "cena", "desayuno", "super", "cafe", "lonche", "restaurante", "pollo"]),
               (.transporte, ["uber", "didi", "camion", "gasolina", "metro", "transporte", "taxi", "pasaje"]),
               (.gym, ["gym", "gimnasio", "entrenador"]),
               (.escuela, ["escuela", "copias", "libro", "colegiatura", "uni", "impresion", "material"]),
               (.suscripciones, ["netflix", "spotify", "suscripcion", "icloud", "recarga"]),
               (.salidas, ["cine", "fiesta", "antro", "salida", "cerveza", "novia", "novio"]),
               (.ropa, ["ropa", "tenis", "playera", "pantalon", "zapatos"]),
               (.salud, ["doctor", "medicina", "farmacia", "dentista"]), (.casa, ["renta", "luz", "agua", "internet", "casa"])]
        return map.first { $0.1.contains { plain.contains($0) } }?.0 ?? .otro
    }

    static func reminderText(_ raw: String) -> String {
        var s = raw.trimmed
        let cuts = [#"(?i)^.*?\b(recu[eé]rdame|recordarme|acu[eé]rdame|av[ií]same)\b\s*(que|de)?\s*"#,
                    #"(?i)\s*\b(hoy|pasado mañana|mañana)\b(?! por)"#,
                    #"(?i)\s*\ben \w+ (minutos?|horas?|d[ií]as?)\b"#,
                    #"(?i)\s*\ba las? [\w:.]+( y \w+)?( ?(am|pm|a\.m\.?|p\.m\.?|de la mañana|de la tarde|de la noche))?"#,
                    #"(?i)\s*\bel (lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b"#]
        for c in cuts { s = s.replacingOccurrences(of: c, with: "", options: .regularExpression) }
        s = s.trimmingCharacters(in: CharacterSet(charactersIn: " ,.")).capitalizedFirst
        return s.isEmpty ? "Recordatorio" : s
    }
}
