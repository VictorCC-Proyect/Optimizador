import XCTest
@testable import JarvisCore

final class CoreTests: XCTestCase {
    var cal: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "America/Mexico_City")!
        return c
    }()
    let bio = UUID(), gas = UUID()

    override func setUp() { Fmt.uses24h = true }

    func d(_ y: Int, _ m: Int, _ day: Int, _ h: Int = 0, _ min: Int = 0) -> Date {
        cal.date(from: DateComponents(year: y, month: m, day: day, hour: h, minute: min))!
    }

    /// Lunes 11 de enero de 2027, 12:00.
    var now: Date { d(2027, 1, 11, 12) }

    func sample() -> AppData {
        var a = AppData()
        a.subjects = [Subject(id: bio, name: "Química"), Subject(id: gas, name: "Programación web", tint: .amber)]
        for wd in [2, 4, 6] { a.classes.append(ClassSession(subjectID: bio, weekday: wd, start: 7 * 60, end: 9 * 60, room: "B204")) }
        a.classes.append(ClassSession(subjectID: gas, weekday: 2, start: 13 * 60, end: 15 * 60))
        a.gym = [2, 3, 4, 5, 6].map { GymDay(weekday: $0, start: 18 * 60, end: 19 * 60 + 30, routine: "Pierna") }
        return a
    }

    // MARK: Fechas

    func testWeekShift() {
        XCTAssertEqual(Week.shift(1, by: -1), 7)
        XCTAssertEqual(Week.shift(7, by: 1), 1)
        XCTAssertEqual(Week.summary([6, 2, 3, 4, 5]), "lunes a viernes")
        XCTAssertEqual(Week.summary([4, 2]), "lunes y miércoles")
    }

    func testAtHandlesOverflow() {
        XCTAssertEqual(cal.at(-30, on: now), d(2027, 1, 10, 23, 30))
        XCTAssertEqual(cal.at(1470, on: now), d(2027, 1, 12, 0, 30))
    }

    func testMoneyFormat() {
        XCTAssertEqual(Fmt.money(1234.5), "$1,234.50")
        XCTAssertEqual(Fmt.money(-1500), "-$1,500")
        XCTAssertEqual(Fmt.money(1_000_000), "$1,000,000")
    }

    // MARK: Agenda

    func testDayItemsAreOrdered() {
        let items = Agenda(data: sample(), cal: cal).items(on: now)
        XCTAssertEqual(items.first?.kind, .wake)
        XCTAssertEqual(items.last?.kind, .bed)
        XCTAssertEqual(items.map(\.start), items.map(\.start).sorted())
        XCTAssertEqual(items.filter { $0.kind == .classSession }.count, 2)
    }

    func testNextClassOngoingAndNextDay() {
        let a = Agenda(data: sample(), cal: cal)
        XCTAssertEqual(a.nextClass(now: d(2027, 1, 11, 8))?.ongoing, true)
        XCTAssertEqual(a.nextClass(now: now)?.session.subjectID, gas)
        XCTAssertEqual(a.nextClass(now: d(2027, 1, 11, 16))?.date, d(2027, 1, 13, 7))
    }

    func testVacationHidesClasses() {
        var data = sample()
        data.profile.vacationUntil = d(2027, 1, 18)
        let a = Agenda(data: data, cal: cal)
        XCTAssertTrue(a.classes(on: now).isEmpty)
        XCTAssertEqual(a.classes(on: d(2027, 1, 18)).count, 2)
    }

    func testGapsAndConflicts() {
        var data = sample()
        let a = Agenda(data: data, cal: cal)
        let gaps = a.gaps(on: now)
        XCTAssertTrue(gaps.contains(Gap(start: 9 * 60, end: 13 * 60)))
        XCTAssertTrue(gaps.contains(Gap(start: 15 * 60, end: 18 * 60)))
        XCTAssertTrue(a.conflicts(on: now).isEmpty)
        data.activities = [Activity(title: "Trabajo", kind: .trabajo, weekdays: [2], start: 14 * 60, end: 18 * 60 + 30)]
        XCTAssertEqual(Agenda(data: data, cal: cal).conflicts(on: now).count, 2)
    }

    func testStudyPlanUsesFreeTimeBeforeDue() {
        var data = sample()
        let t = SchoolTask(title: "Parcial", subjectID: bio, kind: .examen, due: d(2027, 1, 15, 7))
        data.tasks = [t]
        let plan = Agenda(data: data, cal: cal).studyPlan(for: t, now: now)
        XCTAssertEqual(plan.count, 4)
        for s in plan {
            XCTAssertGreaterThan(cal.at(s.start, on: s.date!), now)
            XCTAssertLessThan(cal.at(s.end, on: s.date!), t.due)
            var copy = data
            copy.activities = [s]
            XCTAssertTrue(Agenda(data: copy, cal: cal).conflicts(on: s.date!).isEmpty, "\(s)")
        }
    }

    // MARK: Sueño

    func testBedtimeForEarlyClass() {
        let n = SleepPlanner(data: sample(), cal: cal).night(wakingOn: d(2027, 1, 13))
        XCTAssertEqual(n.wake, 5 * 60 + 30) // clase 7:00 − 30 camino − 60 arreglarse
        XCTAssertEqual(Fmt.wrap(n.bed), 21 * 60 + 45) // 7.5 h + 15 min
        XCTAssertEqual(n.caffeineCutoff, 13 * 60 + 45)
    }

    func testFreeDayAndLateGymWarning() {
        var data = sample()
        XCTAssertEqual(SleepPlanner(data: data, cal: cal).night(weekday: 1).wake, data.sleep.freeDayWake)
        data.gym = [GymDay(weekday: 3, start: 20 * 60, end: 21 * 60 + 30)]
        XCTAssertTrue(SleepPlanner(data: data, cal: cal).warnings().contains { $0.contains("martes") })
    }

    func testSleepEntryAcrossMidnight() {
        XCTAssertEqual(SleepEntry(day: "x", bed: 23 * 60, wake: 6 * 60).minutes, 420)
        XCTAssertEqual(SleepEntry(day: "x", bed: 60, wake: 8 * 60).minutes, 420)
    }

    // MARK: Dinero

    func testBalanceAndGoals() {
        var m = Money()
        m.initialBalance = 500
        m.transactions = [Transaction(kind: .ingreso, amount: 3000, date: now), Transaction(kind: .gasto, amount: 700, category: .comida, date: now)]
        m.goals = [Goal(name: "Laptop", target: 12000, deadline: d(2027, 7, 11), deposits: [.init(date: now, amount: 2000, fromBalance: false), .init(date: now, amount: 300)])]
        m.recurring = [Recurring(name: "Trabajo", kind: .ingreso, amount: 2500, frequency: .quincenal, next: d(2027, 1, 15))]
        let f = Finance(money: m, now: now, cal: cal)
        XCTAssertEqual(f.available, 2500)
        XCTAssertEqual(f.saved, 2300)
        XCTAssertEqual(f.stillNeeded, 9700)
        XCTAssertEqual(f.fixedIncome, 5000)
        let p = f.plans[0]
        XCTAssertEqual(p.perMonth!, 9700 / 181 * 365 / 12, accuracy: 0.01)
        XCTAssertEqual(p.perPayday!, p.perMonth! / 2, accuracy: 0.01)
        XCTAssertEqual(f.verdict, .fits(left: 5000 - 700 - p.perMonth!))
    }

    func testShortVerdictAndLateGoal() {
        var m = Money()
        m.recurring = [Recurring(name: "Beca", kind: .ingreso, amount: 1000, frequency: .mensual, next: now)]
        m.goals = [Goal(name: "Viaje", target: 9000, deadline: d(2027, 3, 11)), Goal(name: "Vieja", target: 10, deadline: d(2026, 1, 1))]
        let f = Finance(money: m, now: now, cal: cal)
        guard case .short = f.verdict else { return XCTFail("\(f.verdict)") }
        XCTAssertTrue(f.plan(m.goals[1]).late)
    }

    func testGoalDueInDaysNeverAsksMoreThanRemaining() {
        var m = Money()
        m.goals = [Goal(name: "Tenis", target: 700, deadline: d(2027, 1, 14))]
        let p = Finance(money: m, now: now, cal: cal).plans[0]
        XCTAssertEqual(p.perWeek, 700)
        XCTAssertEqual(p.perMonth, 700)
    }

    func testQuincenaDates() {
        XCTAssertEqual(cal.dayKey(Finance.advance(d(2027, 1, 15), .quincenal, cal)), "2027-01-31")
        XCTAssertEqual(cal.dayKey(Finance.advance(d(2027, 1, 31), .quincenal, cal)), "2027-02-15")
        XCTAssertEqual(cal.dayKey(Finance.advance(d(2027, 2, 15), .quincenal, cal)), "2027-02-28")
        XCTAssertEqual(cal.dayKey(Finance.advance(d(2027, 1, 3), .quincenal, cal)), "2027-01-15")
    }

    func testConfirmRecurringDoesNotCountTwice() {
        var m = Money()
        m.recurring = [Recurring(name: "Spotify", kind: .gasto, amount: 129, frequency: .mensual, next: now)]
        m.confirm(m.recurring[0].id, now: now, cal: cal)
        let f = Finance(money: m, now: now.addingTimeInterval(60), cal: cal)
        XCTAssertEqual(f.available, -129)
        XCTAssertEqual(f.variableExpense, 0)
        XCTAssertEqual(cal.dayKey(m.recurring[0].next), "2027-02-11")
    }

    // MARK: Calificaciones y repaso

    func testNeededGrade() {
        let g = GradeMath(grades: [Grade(name: "P1", score: 5, weight: 30), Grade(name: "P2", score: 7, weight: 30)], maxScore: 10, pass: 6)
        XCTAssertEqual(g.average!, 6, accuracy: 0.001)
        XCTAssertEqual(g.needed(for: 8)!, (8 - 3.6) / 0.4, accuracy: 0.001)
        XCTAssertNil(GradeMath(grades: [Grade(name: "F", score: 9, weight: 100)], maxScore: 10, pass: 6).needed(for: 6))
    }

    func testReviewSteps() {
        XCTAssertEqual(cal.days(from: now, to: Review.next(stage: 0, remembered: true, now: now, cal: cal).date), 3)
        XCTAssertEqual(Review.next(stage: 4, remembered: false, now: now, cal: cal).stage, 0)
        XCTAssertEqual(Review.next(stage: 5, remembered: true, now: now, cal: cal).stage, 5)
    }

    func testStreakSkipsRestDays() {
        let done: Set<String> = ["2027-01-08", "2027-01-07", "2027-01-06"]
        let days: Set<Int> = [2, 3, 4, 5, 6]
        XCTAssertEqual(Streak.count(done: done, now: now, cal: cal) { days.contains(self.cal.weekday($0)) }, 3)
        XCTAssertEqual(Streak.count(done: done, now: now, cal: cal), 0)
    }

    // MARK: Avisos

    func testNotificationsNeverExceedLimit() {
        var data = sample()
        data.classes = (2...6).flatMap { wd in (0..<8).map { ClassSession(subjectID: bio, weekday: wd, start: 420 + $0 * 90, end: 500 + $0 * 90) } }
        data.tasks = (1...30).map { SchoolTask(title: "T\($0)", due: d(2027, 1, 12 + $0 % 15, 20), insist: true) }
        let plan = NotificationPlanner(data: data, now: now, cal: cal).plan()
        XCTAssertLessThanOrEqual(plan.count, NotificationPlanner.limit)
        XCTAssertEqual(Set(plan.map(\.id)).count, plan.count, "ids repetidos")
        let once = plan.filter { if case .once = $0.when { return true } else { return false } }
        XCTAssertEqual(once.count, NotificationPlanner.reservedForOnce)
        XCTAssertTrue(plan.contains { $0.id.hasPrefix("class-") })
    }

    func testTaskReminders() {
        var data = AppData()
        data.tasks = [SchoolTask(title: "Reporte", due: d(2027, 1, 14, 20))]
        let list = NotificationPlanner(data: data, now: now, cal: cal).onceCandidates()
        XCTAssertEqual(Set(list.map(\.when)), [.once(d(2027, 1, 12, 19)), .once(d(2027, 1, 13, 19)), .once(d(2027, 1, 14, 18)), .once(d(2027, 1, 14, 22))])
        data.tasks[0].doneAt = now
        XCTAssertTrue(NotificationPlanner(data: data, now: now, cal: cal).onceCandidates().isEmpty)
    }

    func testEarlyDueMovesToNightBefore() {
        let p = NotificationPlanner(data: AppData(), now: now, cal: cal)
        XCTAssertEqual(p.date(for: .dosHoras, due: d(2027, 1, 14, 7)), d(2027, 1, 13, 21))
        XCTAssertNil(p.date(for: .unaHora, due: d(2027, 1, 14, 7)))
    }

    func testBedtimeNoticeFallsOnPreviousDay() {
        let list = NotificationPlanner(data: sample(), now: now, cal: cal).weeklyCandidates()
        // Para despertar el lunes 5:30 el aviso es el domingo 21:15.
        XCTAssertEqual(list.first { $0.id == "bed-2" }?.when, .weekly(weekday: 1, minute: 21 * 60 + 15))
    }

    func testVacationSchedulesFirstWeekBack() {
        var data = sample()
        data.profile.vacationUntil = d(2027, 1, 18)
        let p = NotificationPlanner(data: data, now: now, cal: cal)
        XCTAssertFalse(p.weeklyCandidates().contains { $0.id.hasPrefix("class-") })
        let once = p.onceCandidates()
        XCTAssertTrue(once.contains { $0.when == .once(d(2027, 1, 18, 6, 45)) })
        XCTAssertTrue(once.contains { $0.id == "vacation" && $0.when == .once(d(2027, 1, 17, 18)) })
    }

    // MARK: Español sin internet

    func testParser() {
        let p = SpanishParser(cal: cal, now: now)
        XCTAssertEqual(p.time(in: "a las 7 de la mañana"), 420)
        XCTAssertEqual(p.time(in: "a las ocho y media de la noche"), 20 * 60 + 30)
        XCTAssertEqual(p.time(in: "a las 5"), 17 * 60)
        XCTAssertEqual(p.time(in: "nos vemos 18:45"), 18 * 60 + 45)
        XCTAssertNil(p.time(in: "gasté 150 en comida"))
        XCTAssertEqual(p.day(in: "el viernes"), d(2027, 1, 15))
        XCTAssertEqual(p.day(in: "mañana a las 7 de la mañana"), d(2027, 1, 12))
        XCTAssertNil(p.day(in: "a las 7 de la mañana"))
        XCTAssertEqual(p.moment(in: "en 20 minutos"), now.addingTimeInterval(1200))
        XCTAssertEqual(p.moment(in: "a las 10 de la mañana"), d(2027, 1, 12, 10))
        XCTAssertEqual(p.amount(in: "gasté $1,250.50 en ropa"), 1250.5)
        XCTAssertEqual(p.amount(in: "me pagaron 2 mil"), 2000)
    }

    func testLocalBrain() {
        var data = sample()
        let b = LocalBrain(cal: cal, now: now)
        XCTAssertEqual(b.answer("Gasté 150 pesos en tacos", data: &data)?.actions, ["Gasto de $150 en Comida"])
        XCTAssertEqual(b.answer("me pagaron 2500 del trabajo", data: &data)?.actions, ["Ingreso de $2,500 en Sueldo"])
        XCTAssertEqual(data.money.transactions.count, 2)
        XCTAssertEqual(b.answer("recuérdame comprar pollo mañana a las 6 de la tarde", data: &data)?.actions, ["Recordatorio: Comprar pollo"])
        XCTAssertEqual(data.reminders.first?.date, d(2027, 1, 12, 18))
        XCTAssertTrue(b.answer("¿Qué tengo hoy?", data: &data)!.text.contains("Programación"))
        XCTAssertTrue(b.answer("¿cuál es mi siguiente clase?", data: &data)!.text.contains("13:00"))
        XCTAssertTrue(b.answer("¿a qué hora me duermo?", data: &data)!.text.contains("acuéstate"))
        XCTAssertTrue(b.answer("¿cuánto tengo ahorrado?", data: &data)!.isMoney)
        XCTAssertNil(b.answer("explícame la glucólisis", data: &data))
        XCTAssertNil(b.answer("¿qué tengo hoy?", data: &data, moneyOnly: true))
        XCTAssertNil(b.answer("explícame qué es el ahorro energético", data: &data, moneyOnly: true))
    }

    func testWakeWord() {
        XCTAssertEqual(WakeWord.command(in: "oye Jarvis qué tengo hoy"), "qué tengo hoy")
        XCTAssertEqual(WakeWord.command(in: "Yarvis"), "")
        XCTAssertNil(WakeWord.command(in: "qué tengo hoy"))
    }

    // MARK: Acciones de la IA

    func testActionsAddTaskAndAvoidDuplicate() {
        var data = sample()
        let a = Actions(cal: cal, now: now)
        let args: JSON = ["titulo": "Reporte de práctica", "materia": "quimica", "tipo": "trabajo", "entrega": "2027-01-15T10:00"]
        XCTAssertNotNil(a.run("agregar_tarea", args, on: &data).chip)
        XCTAssertEqual(data.tasks[0].subjectID, bio)
        XCTAssertEqual(data.tasks[0].due, d(2027, 1, 15, 10))
        XCTAssertNil(a.run("agregar_tarea", args, on: &data).chip)
        XCTAssertEqual(data.tasks.count, 1)
        XCTAssertTrue(a.run("completar_tarea", ["titulo": "el reporte de la practica"], on: &data).chip != nil)
        XCTAssertTrue(data.tasks[0].isDone)
    }

    func testActionsRejectBadInput() {
        var data = sample()
        let before = data
        let a = Actions(cal: cal, now: now)
        for (n, j) in [("agregar_tarea", ["titulo": "x", "entrega": "mañana"]), ("agregar_movimiento", ["tipo": "gasto", "cantidad": -5]),
                       ("agregar_clase", ["materia": "X", "dias": ["lunes"], "inicio": "10:00", "fin": "09:00"]),
                       ("agregar_recordatorio", ["texto": "x", "cuando": "2020-01-01T10:00"]), ("borrar_todo", [:]),
                       ("agregar_tarea", ["titulo": "x", "entrega": "2027-02-31T10:00"])] as [(String, JSON)] {
            let o = a.run(n, j, on: &data)
            XCTAssertTrue(o.output.hasPrefix("Error"), "\(n): \(o)")
            XCTAssertNil(o.chip)
        }
        XCTAssertEqual(before, data)
    }

    func testActionsClassGymGoal() {
        var data = AppData()
        let a = Actions(cal: cal, now: now)
        _ = a.run("agregar_clase", ["materia": "economía", "dias": ["miércoles", "lunes"], "inicio": "07:00", "fin": "08:30", "salon": "A1"], on: &data)
        _ = a.run("agregar_clase", ["materia": "Economia", "dias": ["lunes"], "inicio": "07:30", "fin": "09:00"], on: &data)
        XCTAssertEqual(data.subjects.map(\.name), ["Economía"])
        XCTAssertEqual(data.classes.count, 2)
        _ = a.run("configurar_gym", ["dias": ["lunes", "martes"], "inicio": "18:00", "fin": "19:30", "rutina": "Push"], on: &data)
        XCTAssertEqual(data.gym.count, 2)
        _ = a.run("crear_meta", ["nombre": "Laptop", "cantidad": 15000, "fecha": "2027-08-01", "ya_tiene": 1000], on: &data)
        _ = a.run("abonar_meta", ["meta": "la laptop", "cantidad": 500], on: &data)
        XCTAssertEqual(data.money.goals[0].saved, 1500)
        XCTAssertEqual(Finance(money: data.money, now: now, cal: cal).available, -500)
    }

    func testMoneyIsPrivateByDefault() {
        var data = sample()
        data.money.transactions = [Transaction(kind: .ingreso, amount: 98765, date: now)]
        XCTAssertFalse(Prompts(data: data, now: now, cal: cal).assistant.contains("98,765"))
        XCTAssertFalse(Actions(cal: cal, now: now).run("agregar_movimiento", ["tipo": "gasto", "cantidad": 10], on: &data).output.contains("98"))
        data.settings.shareMoneyWithAI = true
        XCTAssertTrue(Prompts(data: data, now: now, cal: cal).assistant.contains("98,755"))
    }

    // MARK: Gemini

    func testParseReplyKeepsSignature() throws {
        let raw = #"{"candidates":[{"content":{"role":"model","parts":[{"text":"pienso","thought":true},{"functionCall":{"id":"a1","name":"agregar_tarea","args":{"titulo":"X"}},"thoughtSignature":"c2ln"},{"text":"Listo"}]},"finishReason":"STOP"}]}"#
        let r = try Gemini.parse(Data(raw.utf8))
        XCTAssertEqual(r.text, "Listo")
        XCTAssertEqual(r.calls, [Gemini.Call(id: "a1", name: "agregar_tarea", args: ["titulo": "X"])])
        XCTAssertEqual(r.content["parts"]?[1]?["thoughtSignature"]?.string, "c2ln")
        let back = Gemini.results([(r.calls[0], "ok")])
        XCTAssertEqual(back["parts"]?[0]?["functionResponse"]?["id"]?.string, "a1")
    }

    func testFailures() {
        func f(_ s: Int, _ m: String) -> Gemini.Failure { Gemini.failure(status: s, body: Data(#"{"error":{"message":"\#(m)"}}"#.utf8)) }
        XCTAssertEqual(f(400, "API key not valid. Please pass a valid API key."), .badKey)
        XCTAssertEqual(f(429, "quota"), .quota)
        XCTAssertEqual(f(503, "overloaded"), .unavailable)
        XCTAssertEqual(Gemini.failure(status: 429, body: Data(#"[{"error":{"message":"q"}}]"#.utf8)), .quota)
        XCTAssertThrowsError(try Gemini.parse(Data(#"{"promptFeedback":{"blockReason":"SAFETY"}}"#.utf8)))
    }

    func testModelRanking() {
        let all = ["gemini-2.5-flash", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-4-argon", "gemini-3-pro", "gemini-flash-latest",
                   "gemini-3.1-flash-image", "gemini-3-flash-preview", "gemini-2.5-flash-lite", "gemini-2.5-flash-preview-tts", "gemma-4", "gemini-flash-lite-latest"]
        let deep = Gemini.rank(all, deep: true), quick = Gemini.rank(all, deep: false)
        XCTAssertEqual(Array(deep.prefix(3)), ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"])
        XCTAssertEqual(Array(quick.prefix(3)), ["gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-3.8-flash"])
        XCTAssertFalse(deep.contains { $0.contains("argon") || $0.contains("image") || $0.contains("tts") || $0.contains("pro") })
        XCTAssertEqual(Gemini.version("gemini-3.8-flash"), 3.8)
    }

    func testQuizParsing() {
        let q = QuizQuestion.parse("```json\n{\"preguntas\":[{\"pregunta\":\"¿A?\",\"opciones\":[\"x\",\"y\",\"z\"],\"correcta\":1,\"explicacion\":\"e\"},{\"pregunta\":\"mala\",\"opciones\":[\"a\"],\"correcta\":4,\"explicacion\":\"\"}]}\n```")
        XCTAssertEqual(q.count, 1)
        XCTAssertEqual(q[0].options[q[0].correct], "y")
    }

    func testMarkdown() {
        let b = MarkdownBlock.parse("## Título\nHola **tú**\n\n- uno\n  - dos\n1. tres\n| A | B |\n|---|---|\n| 1 | 2 |\n```\ncode\n```\n> cita")
        XCTAssertEqual(b, [.heading(2, "Título"), .paragraph("Hola **tú**"), .bullet(0, "uno"), .bullet(1, "dos"), .numbered(1, "tres"),
                           .table([["A", "B"], ["1", "2"]]), .code("code"), .quote("cita")])
        XCTAssertEqual(MarkdownBlock.speech("## Hola\n- **uno** 🎉"), "Hola. uno.")
    }

    // MARK: Guardado

    func testRoundTripAndMigration() throws {
        var data = sample()
        data.tasks = [SchoolTask(title: "T", due: now, createdAt: now)]
        data.habits = [Habit(name: "Agua", log: ["2027-01-11": 3])]
        XCTAssertEqual(try StoreCodec.decode(StoreCodec.encode(data)), data)
        // Archivo de una versión vieja a la que le faltan campos.
        let old = #"{"profile":{"name":"Ana"},"money":{"initialBalance":50},"settings":{"classLead":10}}"#
        let m = try StoreCodec.decode(Data(old.utf8))
        XCTAssertEqual(m.profile.name, "Ana")
        XCTAssertEqual(m.settings.classLead, 10)
        XCTAssertTrue(m.settings.voiceReplies)
        XCTAssertEqual(m.money.initialBalance, 50)
        XCTAssertThrowsError(try StoreCodec.decode(Data("{}".utf8)))
    }

    // MARK: Clase en vivo

    private let turn = #"""
    {"accion":"otra_forma","pasos":[
      {"borrar":true,"voz":"Vamos de otra forma. Piensa en un **coche**.","pizarron":[{"tipo":"titulo","texto":"Derivada"},{"tipo":"formula","texto":"x² → 2x"}]},
      {"voz":"Mira la llave } y las \"comillas\".","pizarron":[{"tipo":"tabla","lineas":["Función | Derivada","x² | 2x","5"]},{"tipo":"barras","lineas":["Proteína: 30 g","Grasa: 1,200 mg","nada"]}]},
      {"voz":"","pizarron":[]},
      {"voz":"¿Cuál es la de equis al cubo?","pizarron":[{"tipo":"pregunta","texto":"¿x³?"},{"tipo":"ciclo","lineas":["A","B","C"]},{"tipo":"mapa","texto":"Centro","lineas":["Uno","Dos"]}]}
    ],"opciones":["3x²","x²"],"fin":false}
    """#

    func testLessonTurn() {
        let t = LessonTurn.parse(turn)
        XCTAssertEqual(t.action, .otraForma)
        XCTAssertEqual(t.steps.count, 3) // el paso vacío se ignora
        XCTAssertTrue(t.steps[0].clear)
        XCTAssertEqual(t.steps[0].say, "Vamos de otra forma. Piensa en un coche.")
        XCTAssertEqual(t.steps[0].board, [.title("Derivada"), .formula("x² → 2x")])
        XCTAssertEqual(t.steps[1].board[0], .table([["Función", "Derivada"], ["x²", "2x"], ["5", ""]]))
        XCTAssertEqual(t.steps[1].board[1], .bars([.init(label: "Proteína", value: 30, shown: "30 g"), .init(label: "Grasa", value: 1200, shown: "1,200 mg")]))
        XCTAssertEqual(t.steps[2].board, [.question("¿x³?"), .flow(["A", "B", "C"], loop: true), .map("Centro", ["Uno", "Dos"])])
        XCTAssertEqual(t.replies, ["3x²", "x²"])
        XCTAssertFalse(t.done)
        for b in t.steps.flatMap(\.board) { XCTAssertTrue((0.1...8).contains(b.seconds), "\(b)") }
        XCTAssertGreaterThan(t.steps[2].board[1].seconds, t.steps[2].board[0].seconds)
        XCTAssertTrue(LessonStep.notes(t.steps).contains("| Función | Derivada |\n| --- | --- |"))
    }

    /// Mientras la respuesta llega a pedazos, los pasos aparecen uno por uno y nunca cambian los que ya estaban.
    func testLessonStreaming() {
        let full = LessonTurn.parse(turn)
        var last: [LessonStep] = [], growth: [Int] = []
        for n in 0...turn.count {
            let steps = LessonTurn.parse(String(turn.prefix(n))).steps
            XCTAssertEqual(Array(steps.prefix(last.count)), last, "a los \(n) caracteres")
            if steps.count != last.count { growth.append(steps.count) }
            last = steps
        }
        XCTAssertEqual(growth, [1, 2, 3])
        XCTAssertEqual(last, full.steps)
        XCTAssertEqual(LessonTurn.parse(String(turn.prefix(120))).action, .otraForma)
        XCTAssertEqual(LessonTurn.parse("no es json").steps, [])
    }

    func testLessonCommands() {
        for (t, c) in [("Pausa", LessonCommand.pause), ("espérame tantito", .pause), ("Ya entendí, sigue", .resume), ("ok, continúa por favor", .resume), ("¿puedes repetir?", .again), ("Repítelo", .again),
                       ("no te escuché", .again), ("un poco más despacio", .slower), ("vas muy rápido", .slower), ("más rápido profe", .faster), ("Termina la clase", .finish)] {
            XCTAssertEqual(LessonCommand.parse(t), c, t)
        }
        // Esto lo tiene que interpretar el maestro, no una regla.
        for t in ["Aún no he entendido", "no entendí, repite con otro ejemplo", "¿para qué sirve?", "dame otro ejemplo", "¿y si es negativo?", "ya entendí", "explícamelo otra vez pero más fácil"] {
            XCTAssertNil(LessonCommand.parse(t), t)
        }
        // Si acaba de preguntar, estas palabras son una respuesta.
        for t in ["más rápido", "alto", "sigue"] { XCTAssertNil(LessonCommand.parse(t, answering: true), t) }
        XCTAssertEqual(LessonCommand.parse("habla más despacio", answering: true), .slower)
        XCTAssertEqual(LessonCommand.parse("no te oí", answering: true), .again)
    }

    func testCaption() {
        let t = "Hola, señor. Mide 3.5 metros. ¿Sí?"
        XCTAssertEqual(Caption.sentence(in: t, at: 0), "Hola, señor.")
        XCTAssertEqual(Caption.sentence(in: t, at: 15), "Mide 3.5 metros.")
        XCTAssertEqual(Caption.sentence(in: t, at: 24), "Mide 3.5 metros.")
        XCTAssertEqual(Caption.sentence(in: t, at: 31), "¿Sí?")
        XCTAssertEqual(Caption.sentence(in: t, at: 999), "")
        XCTAssertEqual(Caption.sentence(in: "sin punto", at: 4), "sin punto")
    }

    func testLessonInterruption() {
        let s = [LessonStep(say: "Falta la regla de la cadena.", board: [])]
        XCTAssertEqual(Prompts.lessonMessage("no entendí", unsaid: []), "no entendí")
        XCTAssertTrue(Prompts.lessonMessage("no entendí", unsaid: s).contains("regla de la cadena"))
    }

    /// Escribe peticiones de muestra para validarlas contra la API real (ver scripts en el README).
    func testDumpRequests() throws {
        guard let dir = ProcessInfo.processInfo.environment["DUMP_DIR"] else { return }
        var data = sample()
        data.tasks = [SchoolTask(title: "T", due: now)]
        let p = Prompts(data: data, now: now, cal: cal)
        let call = Gemini.Call(id: "a1", name: "agregar_tarea", args: ["titulo": "X"])
        let bodies: [String: JSON] = [
            "tools": Gemini.body(system: p.assistant, contents: [
                Gemini.text("user", "agrega tarea"),
                ["role": "model", "parts": [["functionCall": ["id": "a1", "name": "agregar_tarea", "args": ["titulo": "X"]], "thoughtSignature": "c2ln"]]],
                Gemini.results([(call, "ok")]),
            ], tools: Actions.declarations, model: "gemini-3.1-flash-lite", quick: true),
            "quiz": Gemini.body(system: p.tutor(subject: data.subjects[0], topic: "Glucólisis"), contents: [Gemini.text("user", Prompts.quizRequest(count: 5), inline: [("image/png", "aGk=")])],
                                schema: Prompts.quizSchema, model: "gemini-3.8-flash", quick: false),
            "lesson": Gemini.body(system: p.lesson(subject: data.subjects[0], topic: "Glucólisis"), contents: [Gemini.text("user", "Hoy vi esto")], schema: Prompts.lessonSchema, model: "gemini-3.8-flash", quick: true),
            "import": Gemini.body(system: p.importer, contents: [Gemini.text("user", "x")], schema: Prompts.importSchema, model: "gemini-3.8-flash", quick: false),
            "cards": Gemini.body(system: "x", contents: [Gemini.text("user", "x")], schema: Prompts.cardsSchema, model: "gemini-3.8-flash", quick: false),
        ]
        for (k, v) in bodies { try JSONEncoder().encode(v).write(to: URL(fileURLWithPath: "\(dir)/\(k).json")) }
    }
}

extension PlannedNotification.When: Hashable {
    public func hash(into h: inout Hasher) {
        switch self {
        case .once(let d): h.combine(d)
        case .weekly(let w, let m): h.combine(w); h.combine(m)
        }
    }
}
