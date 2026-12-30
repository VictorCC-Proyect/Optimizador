import SwiftUI

#if targetEnvironment(simulator)

/// Datos inventados para probar la interfaz en el simulador (argumento -demo). No se incluyen en el iPhone.
enum Demo {
    static func data(now: Date) -> AppData {
        let cal = Calendar.current
        var d = AppData()
        d.profile = Profile(name: "Alex", treatment: "jefe", career: "Ingeniería", school: "", onboarded: true)
        let bio = Subject(name: "Cálculo", teacher: "Dra. Salas", tint: .cyan, absences: 2, maxAbsences: 6, grades: [Grade(name: "Parcial 1", score: 8.5, weight: 30), Grade(name: "Tareas", score: 9, weight: 20)])
        let ana = Subject(name: "Historia", teacher: "Dr. Ruiz", tint: .violet, absences: 4, maxAbsences: 5, grades: [Grade(name: "Parcial 1", score: 5.5, weight: 40)])
        let die = Subject(name: "Programación", teacher: "Mtra. León", tint: .amber)
        let est = Subject(name: "Estadística", tint: .green)
        d.subjects = [bio, ana, die, est]
        func c(_ s: Subject, _ days: [Int], _ a: Int, _ b: Int, _ r: String) { d.classes += days.map { ClassSession(subjectID: s.id, weekday: $0, start: a, end: b, room: r) } }
        c(bio, [2, 4, 6], 420, 510, "B204"); c(ana, [3, 5], 420, 540, "A203"); c(die, [2, 4], 540, 660, "A101"); c(est, [3, 5], 560, 650, "C12"); c(die, [6], 660, 750, "Lab 1")
        let wd = cal.weekday(now)
        if wd == 1 || wd == 7 { c(bio, [wd], 600, 690, "B204") }
        d.tasks = [
            SchoolTask(title: "Proyecto: optimizar una caja", subjectID: bio.id, kind: .trabajo, due: cal.at(1200, on: cal.adding(days: 1, to: now)), important: true, insist: true, subtasks: [Subtask(title: "Planteamiento", done: true), Subtask(title: "Conclusiones")]),
            SchoolTask(title: "Segundo parcial", subjectID: ana.id, kind: .examen, due: cal.at(480, on: cal.adding(days: 5, to: now)), important: true),
            SchoolTask(title: "Programa con ciclos", subjectID: die.id, due: cal.at(1439, on: cal.adding(days: 3, to: now))),
            SchoolTask(title: "Ejercicios de probabilidad", subjectID: est.id, due: cal.at(1200, on: cal.adding(days: -1, to: now))),
            SchoolTask(title: "Leer capítulo 4", subjectID: bio.id, kind: .lectura, due: cal.at(780, on: now), doneAt: now),
        ]
        d.topics = [
            TopicLog(subjectID: bio.id, date: cal.adding(days: -3, to: now), title: "Derivadas", notes: "regla de la potencia: baja el exponente y réstale 1", understanding: .masOMenos, nextReview: cal.startOfDay(for: now)),
            TopicLog(subjectID: ana.id, date: cal.adding(days: -2, to: now), title: "Causas de la Revolución", understanding: .nada, nextReview: cal.adding(days: 1, to: now)),
            TopicLog(subjectID: die.id, date: cal.adding(days: -5, to: now), title: "Arreglos y listas", understanding: .bien, stage: 2, nextReview: cal.adding(days: 4, to: now)),
        ]
        d.flashcards = [Flashcard(subjectID: bio.id, topic: "Derivadas", front: "¿Cuál es la derivada de x³?", back: "3x²: el exponente baja a multiplicar y se le resta 1.", due: now)]
        d.quizzes = [QuizResult(date: cal.adding(days: -1, to: now), subjectID: die.id, topic: "Arreglos y listas", score: 5, total: 6)]
        d.tutorSessions = [TutorSession(subjectID: bio.id, topic: "Derivadas", updatedAt: now, messages: [
            ChatMessage(role: .user, text: "Hoy vi «Derivadas» en clase. No entendí nada. Explícamelo desde cero, con ejemplos."),
            ChatMessage(role: .jarvis, text: "## La idea central\nUna derivada mide **qué tan rápido cambia algo** en un instante.\n\nPiensa en un coche: el odómetro dice *cuánto* llevas; el velocímetro dice *qué tan rápido* cambia.\n\n1. **Baja el exponente** a multiplicar.\n2. **Réstale 1** al exponente.\n\n| Función | Derivada |\n|---|---|\n| 5x | 5 |\n| x² | 2x |\n| **x³** | **3x²** |\n\n**Ejemplo:** si un balón sube según x², en el segundo 3 va a 2·3 = 6 metros por segundo.\n\n¿Cuál sería la derivada de x⁴?"),
        ])]
        d.gym = [2, 3, 4, 5, 6].map { GymDay(weekday: $0, start: 1080, end: 1170, routine: [2: "Push", 3: "Pull", 4: "Pierna", 5: "Hombro", 6: "Pierna"][$0]!) }
        d.gymLog = (1...4).map { cal.dayKey(cal.adding(days: -$0, to: now)) }
        for (i, m) in [430, 395, 465, 450, 380, 440].enumerated() { d.sleepLog.append(SleepEntry(day: cal.dayKey(cal.adding(days: -i, to: now)), bed: Fmt.wrap(360 - m), wake: 360)) }
        d.activities = [Activity(title: "Trabajo", kind: .trabajo, weekdays: [2, 4], start: 840, end: 1020)]
        d.reminders = [Reminder(text: "Comprar pollo y arroz", date: cal.at(1230, on: now))]
        d.habits = [Habit(name: "Vasos de agua", icon: "drop.fill", target: 8, log: [cal.dayKey(now): 5]), Habit(name: "Creatina", icon: "pills.fill", log: [cal.dayKey(now): 1, cal.dayKey(cal.adding(days: -1, to: now)): 1])]
        d.money.initialBalance = 800
        for back in 0..<6 {
            let m = cal.date(byAdding: .month, value: -back, to: now)!
            d.money.transactions.append(Transaction(kind: .ingreso, amount: 5200 - Double(back) * 150, category: .sueldo, note: "Trabajo", date: m))
            for (cat, v) in [(MoneyCategory.comida, 1250.0), (.transporte, 620), (.suplementos, 540), (.salidas, 700)] { d.money.transactions.append(Transaction(kind: .gasto, amount: v + Double(back * 37 % 200), category: cat, date: m)) }
        }
        d.money.recurring = [Recurring(name: "Trabajo", kind: .ingreso, amount: 2600, category: .sueldo, frequency: .quincenal, next: cal.adding(days: 2, to: now)), Recurring(name: "Gym", kind: .gasto, amount: 450, category: .gym, frequency: .mensual, next: now)]
        d.money.goals = [
            Goal(name: "Laptop", icon: "laptopcomputer", target: 14000, deadline: cal.adding(days: 240, to: now), deposits: [.init(date: now, amount: 4200, fromBalance: false), .init(date: now, amount: 1500)]),
            Goal(name: "Viaje a la playa", icon: "airplane", target: 5000, deadline: cal.adding(days: 100, to: now), deposits: [.init(date: now, amount: 1800)]),
        ]
        d.chat = [ChatMessage(role: .user, text: "Recuérdame comprar pollo a las 8:30 y anota que gasté 85 en el camión"),
                  ChatMessage(role: .jarvis, text: "Hecho. Te aviso a las 8:30 y ya desconté los 85 pesos. El camión no perdona.", actions: ["🔔 Comprar pollo · hoy a las 8:30 pm", "Gasto de $85 · Transporte"])]
        return d
    }

    static let quiz = [
        QuizQuestion(question: "¿Cuál es la derivada de x³?", options: ["x²", "3x²", "3x", "x⁴/4"], correct: 1, explanation: "El exponente baja a multiplicar y se le resta 1."),
        QuizQuestion(question: "¿Qué mide una derivada?", options: ["Un área", "Un promedio", "Un cambio instantáneo", "Una suma"], correct: 2, explanation: "Dice qué tan rápido cambia la función en un punto."),
    ]

    private static var args: [String] { ProcessInfo.processInfo.arguments }
    /// Con -abajo, las listas arrancan al final para fotografiar lo que no cabe.
    static var bottom: Bool { args.contains("-abajo") }

    /// Hojas y pantallas internas que no están en una pestaña.
    @MainActor static var screen: AnyView? {
        guard let i = args.firstIndex(of: "-screen"), args.indices.contains(i + 1) else { return nil }
        let d = Store.shared.data
        switch args[i + 1] {
        case "clase": return AnyView(NavigationStack { TutorChat(id: d.tutorSessions[0].id) })
        case "quiz": return AnyView(QuizView(request: QuizRequest(topic: d.topics[0])))
        case "tarjetas": return AnyView(FlashcardsView())
        case "enfoque": return AnyView(FocusView())
        case "materia": return AnyView(NavigationStack { SubjectDetail(id: d.subjects[0].id) })
        case "editar-tarea": return AnyView(TaskEditor(draft: TaskDraft(task: d.tasks[0])))
        case "editar-meta": return AnyView(GoalEditor(draft: GoalDraft(goal: d.money.goals[0])))
        case "foto": return AnyView(ImportView(focus: .clases))
        default: return nil
        }
    }
}
#endif

extension View {
    @ViewBuilder func demoScroll() -> some View {
        #if targetEnvironment(simulator)
        if Demo.bottom { defaultScrollAnchor(.bottom) } else { self }
        #else
        self
        #endif
    }
}
