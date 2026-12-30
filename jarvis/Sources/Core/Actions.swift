import Foundation

/// Las "manos" de Jarvis: lo único que la IA puede hacer con tus datos. No existe ninguna para borrar.
struct Actions {
    var cal: Calendar = .current
    var now: Date

    struct Outcome: Equatable {
        /// Lo que se le contesta a la IA.
        var output: String
        /// Lo que se muestra en el chat. nil si no cambió nada.
        var chip: String?
        var section: String?
    }

    // MARK: Declaraciones para Gemini

    private static func fn(_ name: String, _ description: String, _ props: [(String, JSON)], required: [String]) -> JSON {
        ["name": .string(name), "description": .string(description),
         "parameters": ["type": "OBJECT", "properties": .object(Dictionary(props) { a, _ in a }),
                        "required": .array(required.map { .string($0) })]]
    }
    private static func str(_ d: String) -> JSON { ["type": "STRING", "description": .string(d)] }
    private static func num(_ d: String) -> JSON { ["type": "NUMBER", "description": .string(d)] }
    private static func pick(_ d: String, _ options: [String]) -> JSON {
        ["type": "STRING", "description": .string(d), "enum": .array(options.map { .string($0) })]
    }
    private static let days: JSON = ["type": "ARRAY", "description": "Días de la semana en español",
                                     "items": ["type": "STRING", "enum": .array(Week.ordered.map { .string(Week.name($0)) })]]

    static let declarations: [JSON] = [
        fn("agregar_tarea", "Guarda una tarea, trabajo, proyecto, examen, exposición o lectura con recordatorios automáticos.", [
            ("titulo", str("Qué hay que hacer")), ("materia", str("Nombre de la materia, si se sabe")),
            ("tipo", pick("Tipo", TaskKind.allCases.map(\.rawValue))),
            ("entrega", str("Fecha y hora local de entrega, formato yyyy-MM-dd'T'HH:mm. Si no dijo hora usa 23:59")),
            ("notas", str("Detalles: formato, equipo, plataforma")), ("importante", ["type": "BOOLEAN"]),
            ("insistir", ["type": "BOOLEAN", "description": "true si pide que se le insista diario hasta terminarla"]),
        ], required: ["titulo", "entrega"]),
        fn("completar_tarea", "Marca una tarea pendiente como hecha.", [("titulo", str("Título aproximado de la tarea"))], required: ["titulo"]),
        fn("mover_tarea", "Cambia la fecha de entrega de una tarea.", [
            ("titulo", str("Título aproximado")), ("entrega", str("Nueva fecha y hora, yyyy-MM-dd'T'HH:mm")),
        ], required: ["titulo", "entrega"]),
        fn("agregar_clase", "Agrega una clase al horario semanal. Crea la materia si no existe.", [
            ("materia", str("Nombre de la materia")), ("dias", days), ("inicio", str("HH:mm en 24 horas")), ("fin", str("HH:mm en 24 horas")),
            ("salon", str("Salón o edificio")), ("docente", str("Nombre del docente")),
        ], required: ["materia", "dias", "inicio", "fin"]),
        fn("registrar_tema", "Guarda el tema que vio en una clase y programa sus repasos.", [
            ("materia", str("Materia")), ("tema", str("Tema visto")), ("notas", str("Resumen breve de lo que contó")),
            ("comprension", pick("Qué tanto entendió", ["nada", "mas_o_menos", "bien"])),
        ], required: ["tema"]),
        fn("agregar_movimiento", "Registra un ingreso o un gasto de dinero.", [
            ("tipo", pick("Tipo", ["ingreso", "gasto"])), ("cantidad", num("Pesos, número positivo")),
            ("categoria", pick("Categoría", MoneyCategory.allCases.map(\.rawValue))), ("nota", str("En qué o de quién")),
        ], required: ["tipo", "cantidad"]),
        fn("crear_meta", "Crea una meta de ahorro.", [
            ("nombre", str("Para qué ahorra")), ("cantidad", num("Costo total en pesos")), ("fecha", str("Fecha límite yyyy-MM-dd, si la dijo")),
            ("ya_tiene", num("Cuánto ya tenía guardado para eso")),
        ], required: ["nombre", "cantidad"]),
        fn("abonar_meta", "Aparta dinero para una meta de ahorro existente.", [
            ("meta", str("Nombre de la meta")), ("cantidad", num("Pesos a apartar")),
        ], required: ["meta", "cantidad"]),
        fn("configurar_gym", "Pone o cambia el horario del gym en esos días.", [
            ("dias", days), ("inicio", str("HH:mm")), ("fin", str("HH:mm")), ("rutina", str("Qué entrena, por ejemplo Pierna")),
        ], required: ["dias", "inicio", "fin"]),
        fn("agregar_actividad", "Agrega algo al horario que no es clase ni gym (trabajo, cita, comida, estudio). Con fecha pasa una vez; con dias se repite cada semana.", [
            ("titulo", str("Nombre")), ("tipo", pick("Tipo", ActivityKind.allCases.map(\.rawValue))),
            ("fecha", str("yyyy-MM-dd si es una sola vez")), ("dias", days), ("inicio", str("HH:mm")), ("fin", str("HH:mm")),
        ], required: ["titulo", "inicio", "fin"]),
        fn("agregar_recordatorio", "Avisa con una notificación a una hora exacta.", [
            ("texto", str("Qué recordar")), ("cuando", str("Fecha y hora local yyyy-MM-dd'T'HH:mm, en el futuro")),
        ], required: ["texto", "cuando"]),
        fn("registrar_sueno", "Guarda a qué hora se durmió anoche y a qué hora despertó hoy.", [
            ("durmio", str("HH:mm")), ("desperto", str("HH:mm")), ("calidad", num("1 a 5")),
        ], required: ["durmio", "desperto"]),
        fn("abrir_seccion", "Muestra una sección de la app.", [
            ("seccion", pick("Sección", ["horario", "tareas", "temas", "maestro", "dia", "sueno", "dinero", "metas"])),
        ], required: ["seccion"]),
    ]

    // MARK: Ejecutar

    func run(_ name: String, _ a: JSON, on data: inout AppData) -> Outcome {
        switch name {
        case "agregar_tarea": return addTask(a, &data)
        case "completar_tarea": return completeTask(a, &data)
        case "mover_tarea": return moveTask(a, &data)
        case "agregar_clase": return addClass(a, &data)
        case "registrar_tema": return addTopic(a, &data)
        case "agregar_movimiento": return addTransaction(a, &data)
        case "crear_meta": return addGoal(a, &data)
        case "abonar_meta": return deposit(a, &data)
        case "configurar_gym": return setGym(a, &data)
        case "agregar_actividad": return addActivity(a, &data)
        case "agregar_recordatorio": return addReminder(a, &data)
        case "registrar_sueno": return logSleep(a, &data)
        case "abrir_seccion":
            guard let s = a["seccion"]?.string else { return .init(output: "Error: falta la sección") }
            return .init(output: "Abierta la sección \(s)", section: s)
        default: return .init(output: "Error: no existe la función \(name)")
        }
    }

    private func addTask(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let title = clean(a["titulo"]) else { return .init(output: "Error: falta el título") }
        guard let due = dateTime(a["entrega"]?.string) else { return .init(output: "Error: fecha de entrega no válida, usa yyyy-MM-ddTHH:mm") }
        if let same = d.tasks.first(where: { !$0.isDone && $0.title.plain == title.plain && cal.isDate($0.due, inSameDayAs: due) }) {
            return .init(output: "Esa tarea ya estaba guardada para \(Fmt.dayTime(same.due, cal, now: now)). No la dupliqué.")
        }
        var t = SchoolTask(title: title, due: due, createdAt: now)
        t.subjectID = clean(a["materia"]).map { subject($0, &d, create: true)!.id }
        t.kind = a["tipo"]?.string.flatMap(TaskKind.init) ?? .tarea
        t.notes = clean(a["notas"]) ?? ""
        t.important = a["importante"]?.bool ?? false
        t.insist = a["insistir"]?.bool ?? t.important
        d.tasks.append(t)
        let when = Fmt.dayTime(due, cal, now: now)
        return .init(output: "Guardada para \(when).\(due < now ? " Ojo: esa fecha ya pasó." : "")", chip: "\(t.kind.title): \(title) · \(when)")
    }

    private func completeTask(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let i = findTask(a["titulo"]?.string, d) else { return .init(output: "Error: no encontré esa tarea. Pendientes: \(pendingTitles(d))") }
        d.tasks[i].doneAt = now
        return .init(output: "Marcada como hecha: \(d.tasks[i].title)", chip: "Hecha: \(d.tasks[i].title)")
    }

    private func moveTask(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let i = findTask(a["titulo"]?.string, d) else { return .init(output: "Error: no encontré esa tarea. Pendientes: \(pendingTitles(d))") }
        guard let due = dateTime(a["entrega"]?.string) else { return .init(output: "Error: fecha no válida") }
        d.tasks[i].due = due
        let when = Fmt.dayTime(due, cal, now: now)
        return .init(output: "\(d.tasks[i].title) ahora es \(when)", chip: "\(d.tasks[i].title) → \(when)")
    }

    private func addClass(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let name = clean(a["materia"]) else { return .init(output: "Error: falta la materia") }
        guard let s = minute(a["inicio"]), let e = minute(a["fin"]), e > s else { return .init(output: "Error: horas no válidas") }
        let days = weekdays(a["dias"])
        guard !days.isEmpty else { return .init(output: "Error: faltan los días") }
        let sub = subject(name, &d, create: true)!
        if let t = clean(a["docente"]), let i = d.subjects.firstIndex(where: { $0.id == sub.id }) { d.subjects[i].teacher = t }
        for wd in days {
            // Repetir la misma clase la corrige en vez de duplicarla.
            d.classes.removeAll { $0.subjectID == sub.id && $0.weekday == wd && $0.start < e && s < $0.end }
            d.classes.append(ClassSession(subjectID: sub.id, weekday: wd, start: s, end: e, room: clean(a["salon"]) ?? ""))
        }
        let text = "\(sub.name): \(Week.summary(days)) de \(Fmt.time(s)) a \(Fmt.time(e))"
        return .init(output: "Clase guardada. \(text)", chip: text)
    }

    private func addTopic(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let title = clean(a["tema"]) else { return .init(output: "Error: falta el tema") }
        let u: Understanding = ["nada": .nada, "bien": .bien][a["comprension"]?.string ?? ""] ?? .masOMenos
        let sid = clean(a["materia"]).map { subject($0, &d, create: true)!.id }
        let r = Review.first(u, now: now, cal: cal)
        d.topics.append(TopicLog(subjectID: sid, date: now, title: title, notes: clean(a["notas"]) ?? "", understanding: u, stage: r.stage, nextReview: r.date))
        return .init(output: "Tema guardado; primer repaso \(Fmt.day(r.date, cal, now: now)).", chip: "Tema: \(title) · repaso \(Fmt.day(r.date, cal, now: now))")
    }

    private func addTransaction(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let kind = a["tipo"]?.string.flatMap(TransactionKind.init) else { return .init(output: "Error: tipo debe ser ingreso o gasto") }
        guard let amount = a["cantidad"]?.number, amount > 0, amount < 1e9 else { return .init(output: "Error: cantidad no válida") }
        let cat = a["categoria"]?.string.flatMap(MoneyCategory.init) ?? .otro
        d.money.transactions.append(Transaction(kind: kind, amount: amount, category: cat, note: clean(a["nota"]) ?? "", date: now))
        let chip = "\(kind.title) de \(Fmt.money(amount)) · \(cat.title)"
        guard d.settings.shareMoneyWithAI else { return .init(output: "Registrado.", chip: chip) }
        return .init(output: "Registrado. Disponible: \(Fmt.money(Finance(money: d.money, now: now, cal: cal).available))", chip: chip)
    }

    private func addGoal(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let name = clean(a["nombre"]) else { return .init(output: "Error: falta el nombre") }
        guard let target = a["cantidad"]?.number, target > 0, target < 1e9 else { return .init(output: "Error: cantidad no válida") }
        var g = Goal(name: name, target: target, deadline: day(a["fecha"]?.string))
        if let have = a["ya_tiene"]?.number, have > 0 { g.deposits.append(.init(date: now, amount: have, fromBalance: false)) }
        d.money.goals.append(g)
        let p = Finance(money: d.money, now: now, cal: cal).plan(g)
        let tip = p.perWeek.map { " Son \(Fmt.money($0.rounded(.up))) por semana." } ?? ""
        return .init(output: "Meta creada.\(tip)", chip: "Meta: \(name) · \(Fmt.money(target))")
    }

    private func deposit(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let amount = a["cantidad"]?.number, amount > 0, amount < 1e9 else { return .init(output: "Error: cantidad no válida") }
        guard let i = best(a["meta"]?.string, d.money.goals.map(\.name)) else {
            return .init(output: "Error: no encontré esa meta. Metas: \(d.money.goals.map(\.name).joined(separator: ", "))")
        }
        d.money.goals[i].deposits.append(.init(date: now, amount: amount))
        let g = d.money.goals[i]
        let chip = "\(Fmt.money(amount)) a \(g.name)"
        guard d.settings.shareMoneyWithAI else { return .init(output: g.isComplete ? "Apartado. ¡Meta cumplida!" : "Apartado.", chip: chip) }
        return .init(output: "Apartado. Lleva \(Fmt.money(g.saved)) de \(Fmt.money(g.target)).", chip: chip)
    }

    private func setGym(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let s = minute(a["inicio"]), let e = minute(a["fin"]), e > s else { return .init(output: "Error: horas no válidas") }
        let days = weekdays(a["dias"])
        guard !days.isEmpty else { return .init(output: "Error: faltan los días") }
        for wd in days {
            let old = d.gym.first { $0.weekday == wd }?.routine ?? ""
            d.gym.removeAll { $0.weekday == wd }
            d.gym.append(GymDay(weekday: wd, start: s, end: e, routine: clean(a["rutina"]) ?? old))
        }
        let text = "Gym \(Week.summary(days)) de \(Fmt.time(s)) a \(Fmt.time(e))"
        let warn = SleepPlanner(data: d, cal: cal).warnings().filter { $0.contains("gym") }
        return .init(output: ([text] + warn).joined(separator: ". "), chip: text)
    }

    private func addActivity(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let title = clean(a["titulo"]) else { return .init(output: "Error: falta el título") }
        guard let s = minute(a["inicio"]), let e = minute(a["fin"]), e > s else { return .init(output: "Error: horas no válidas") }
        let days = weekdays(a["dias"]), date = day(a["fecha"]?.string)
        guard date != nil || !days.isEmpty else { return .init(output: "Error: falta la fecha o los días") }
        let act = Activity(title: title, kind: a["tipo"]?.string.flatMap(ActivityKind.init) ?? .personal,
                           date: days.isEmpty ? date : nil, weekdays: days, start: s, end: e)
        d.activities.append(act)
        let when = days.isEmpty ? Fmt.day(date!, cal, now: now) : Week.summary(days)
        let probe = date ?? nextDate(days[0])
        let clash = Agenda(data: d, cal: cal).conflicts(on: probe).filter { $0.contains(title) }
        let text = "\(title) · \(when) de \(Fmt.time(s)) a \(Fmt.time(e))"
        return .init(output: (["Guardado: \(text)"] + clash.map { "Ojo: \($0)" }).joined(separator: ". "), chip: text)
    }

    private func addReminder(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let text = clean(a["texto"]) else { return .init(output: "Error: falta el texto") }
        guard let when = dateTime(a["cuando"]?.string) else { return .init(output: "Error: fecha no válida") }
        guard when > now else { return .init(output: "Error: esa hora ya pasó. Ahora son las \(Fmt.time(now, cal))") }
        d.reminders.append(Reminder(text: text, date: when))
        return .init(output: "Recordatorio puesto \(Fmt.dayTime(when, cal, now: now))", chip: "🔔 \(text) · \(Fmt.dayTime(when, cal, now: now))")
    }

    private func logSleep(_ a: JSON, _ d: inout AppData) -> Outcome {
        guard let b = minute(a["durmio"]), let w = minute(a["desperto"]) else { return .init(output: "Error: horas no válidas") }
        let e = SleepEntry(day: cal.dayKey(now), bed: b, wake: w, quality: min(5, max(1, Int(a["calidad"]?.number ?? 3))))
        d.sleepLog.removeAll { $0.day == e.day }
        d.sleepLog.append(e)
        return .init(output: "Registrado: \(Fmt.duration(e.minutes)) de sueño", chip: "Sueño: \(Fmt.duration(e.minutes))")
    }

    // MARK: Auxiliares

    private func clean(_ j: JSON?) -> String? {
        guard let s = j?.string?.trimmed, !s.isEmpty, s.lowercased() != "null" else { return nil }
        return String(s.prefix(500))
    }

    func minute(_ j: JSON?) -> DayMinute? {
        guard let s = j?.string else { return nil }
        let p = s.split(separator: ":").compactMap { Int($0.prefix(2)) }
        guard let h = p.first, (0..<24).contains(h) || (h == 24 && (p.count < 2 || p[1] == 0)) else { return nil }
        let m = p.count > 1 ? p[1] : 0
        return (0..<60).contains(m) ? min(h * 60 + m, 1439) : nil
    }

    func day(_ s: String?) -> Date? {
        guard let s else { return nil }
        let p = s.prefix(10).split(separator: "-").compactMap { Int($0) }
        guard p.count == 3, (2020...2100).contains(p[0]), (1...12).contains(p[1]), (1...31).contains(p[2]),
              let d = cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2])),
              cal.component(.day, from: d) == p[2] else { return nil }
        return d
    }

    func dateTime(_ s: String?) -> Date? {
        guard let s, let d = day(s) else { return nil }
        guard s.count >= 16 else { return cal.at(23 * 60 + 59, on: d) }
        return minute(.string(String(s.dropFirst(11).prefix(5)))).map { cal.at($0, on: d) }
    }

    private func weekdays(_ j: JSON?) -> [Int] {
        let names = Set((j?.array ?? []).compactMap { $0.string?.plain })
        return Week.ordered.filter { names.contains(Week.name($0).plain) }
    }

    private func nextDate(_ weekday: Int) -> Date { cal.adding(days: (weekday - cal.weekday(now) + 7) % 7, to: now) }

    func subject(_ name: String, _ d: inout AppData, create: Bool) -> Subject? {
        if let i = best(name, d.subjects.map(\.name)) { return d.subjects[i] }
        guard create else { return nil }
        let used = Set(d.subjects.map(\.tint))
        let s = Subject(name: name.capitalizedFirst, tint: Tint.allCases.first { !used.contains($0) } ?? Tint.allCases[d.subjects.count % Tint.allCases.count])
        d.subjects.append(s)
        return s
    }

    private func findTask(_ title: String?, _ d: AppData) -> Int? {
        let open = d.tasks.indices.filter { !d.tasks[$0].isDone }
        return best(title, open.map { "\(d.tasks[$0].title)" }).map { open[$0] }
    }

    private func pendingTitles(_ d: AppData) -> String {
        let t = d.tasks.filter { !$0.isDone }.map(\.title)
        return t.isEmpty ? "ninguna" : t.joined(separator: ", ")
    }

    /// Mejor coincidencia por nombre: exacta, contenida o por palabras en común. nil si hay empate o no se parece.
    func best(_ query: String?, _ options: [String]) -> Int? {
        guard let q = query?.plain.trimmed, !q.isEmpty else { return nil }
        let plain = options.map(\.plain)
        if let i = plain.firstIndex(of: q) { return i }
        let inside = plain.indices.filter { plain[$0].contains(q) || (plain[$0].count > 3 && q.contains(plain[$0])) }
        if inside.count == 1 { return inside[0] }
        let skip: Set<String> = ["de", "la", "el", "los", "las", "y", "del", "para", "tarea", "un", "una"]
        let words = Set(q.split(separator: " ").map(String.init)).subtracting(skip)
        let scored = plain.indices.map { i -> (Int, Double) in
            let w = Set(plain[i].split(separator: " ").map(String.init)).subtracting(skip)
            let hits = words.filter { a in w.contains { b in a == b || (a.count >= 5 && b.count >= 5 && a.prefix(5) == b.prefix(5)) } }.count
            return (i, w.isEmpty || words.isEmpty ? 0 : Double(hits) / Double(words.count))
        }.sorted { $0.1 > $1.1 }
        guard let top = scored.first, top.1 >= 0.6 else { return nil }
        if scored.count > 1, scored[1].1 == top.1 { return nil }
        return top.0
    }
}
