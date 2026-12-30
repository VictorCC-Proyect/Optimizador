import Foundation

// Todo lo que Jarvis recuerda vive en `AppData` y se guarda como un solo JSON en el iPhone.
//
// Al agregar campos nuevos: en AppData, Profile, Settings, SleepSettings y Money basta con darles valor
// por defecto (StoreCodec los completa). En los demás tipos deben ser opcionales, para poder leer
// los datos guardados por versiones anteriores.

/// Minutos desde la medianoche (0...1439).
typealias DayMinute = Int

struct AppData: Codable, Equatable {
    var version = 1
    var profile = Profile()
    var settings = Settings()

    // Escuela
    var subjects: [Subject] = []
    var classes: [ClassSession] = []
    var tasks: [SchoolTask] = []
    var topics: [TopicLog] = []
    var flashcards: [Flashcard] = []
    var quizzes: [QuizResult] = []
    var tutorSessions: [TutorSession] = []

    // Día a día
    var gym: [GymDay] = []
    var gymLog: [String] = []
    var sleep = SleepSettings()
    var sleepLog: [SleepEntry] = []
    var activities: [Activity] = []
    var reminders: [Reminder] = []
    var habits: [Habit] = []

    // Dinero
    var money = Money()

    // Conversación con Jarvis
    var chat: [ChatMessage] = []
}

struct Profile: Codable, Equatable {
    var name = ""
    /// Cómo te llama Jarvis: "señor", "jefa", tu nombre…
    var treatment = ""
    var career = ""
    var school = ""
    var gradeMax: Double = 10
    var gradePass: Double = 6
    /// Mientras no llegue esta fecha no suenan los avisos de clases.
    var vacationUntil: Date?
    var onboarded = false

    var callName: String {
        let t = treatment.trimmingCharacters(in: .whitespaces)
        return t.isEmpty ? name.trimmingCharacters(in: .whitespaces) : t
    }
}

struct Settings: Codable, Equatable {
    var voiceReplies = true
    var voiceID: String?
    var speechRate: Double = 0.52
    var keepListening = true
    var handsFree = false
    /// Las finanzas solo viajan a la IA si se activa a propósito.
    var shareMoneyWithAI = false
    var showCalendar = false
    var wakeAlarm = false

    var notifyClasses = true
    var classLead = 15
    var notifyClassLog = true
    var notifyTasks = true
    var notifyReviews = true
    var notifyGym = true
    var notifySleep = true
    var notifyMorning = true
    var notifyMoney = true
    /// Hora de los avisos "un día antes", "dos días antes"…
    var reminderMinute: DayMinute = 19 * 60
}

// MARK: - Escuela

enum Tint: String, Codable, CaseIterable, Identifiable {
    case cyan, blue, violet, pink, amber, green, red, teal
    var id: String { rawValue }
}

struct Subject: Codable, Equatable, Identifiable {
    var id = UUID()
    var name: String
    var teacher = ""
    var tint: Tint = .cyan
    var absences = 0
    var maxAbsences = 0
    var grades: [Grade] = []
}

struct Grade: Codable, Equatable, Identifiable {
    var id = UUID()
    var name: String
    var score: Double
    /// Porcentaje que vale en la calificación final (0...100).
    var weight: Double
}

struct ClassSession: Codable, Equatable, Identifiable {
    var id = UUID()
    var subjectID: UUID
    /// 1 = domingo … 7 = sábado (igual que Calendar).
    var weekday: Int
    var start: DayMinute
    var end: DayMinute
    var room = ""
}

enum TaskKind: String, Codable, CaseIterable, Identifiable {
    case tarea, trabajo, proyecto, examen, exposicion, lectura
    var id: String { rawValue }
    var title: String {
        switch self {
        case .tarea: "Tarea"
        case .trabajo: "Trabajo"
        case .proyecto: "Proyecto"
        case .examen: "Examen"
        case .exposicion: "Exposición"
        case .lectura: "Lectura"
        }
    }
}

enum ReminderRule: String, Codable, CaseIterable, Identifiable {
    case semana, tresDias, dosDias, unDia, dosHoras, unaHora
    var id: String { rawValue }
    var title: String {
        switch self {
        case .semana: "1 semana antes"
        case .tresDias: "3 días antes"
        case .dosDias: "2 días antes"
        case .unDia: "1 día antes"
        case .dosHoras: "2 horas antes"
        case .unaHora: "1 hora antes"
        }
    }
    static let standard: [ReminderRule] = [.dosDias, .unDia, .dosHoras]
}

struct Subtask: Codable, Equatable, Identifiable {
    var id = UUID()
    var title: String
    var done = false
}

struct SchoolTask: Codable, Equatable, Identifiable {
    var id = UUID()
    var title: String
    var subjectID: UUID?
    var kind: TaskKind = .tarea
    var due: Date
    var notes = ""
    var important = false
    var rules: [ReminderRule] = ReminderRule.standard
    /// Avisa todos los días desde 3 días antes hasta que se marque como hecha.
    var insist = false
    var subtasks: [Subtask] = []
    var createdAt = Date()
    var doneAt: Date?

    var isDone: Bool { doneAt != nil }
}

enum Understanding: Int, Codable, CaseIterable, Identifiable {
    case nada = 0, masOMenos, bien
    var id: Int { rawValue }
    var title: String {
        switch self {
        case .nada: "No entendí"
        case .masOMenos: "Más o menos"
        case .bien: "Lo entendí"
        }
    }
}

struct TopicLog: Codable, Equatable, Identifiable {
    var id = UUID()
    var subjectID: UUID?
    var date: Date
    var title: String
    var notes = ""
    var understanding: Understanding = .masOMenos
    var stage = 0
    var nextReview: Date?
}

struct Flashcard: Codable, Equatable, Identifiable {
    var id = UUID()
    var subjectID: UUID?
    var topic: String
    var front: String
    var back: String
    var stage = 0
    var due: Date
}

struct QuizResult: Codable, Equatable, Identifiable {
    var id = UUID()
    var date: Date
    var subjectID: UUID?
    var topic: String
    var score: Int
    var total: Int
    var missed: [String] = []
}

struct TutorSession: Codable, Equatable, Identifiable {
    var id = UUID()
    var subjectID: UUID?
    var topic: String
    var updatedAt: Date
    var messages: [ChatMessage] = []
}

struct ChatMessage: Codable, Equatable, Identifiable {
    enum Role: String, Codable { case user, jarvis, notice }
    struct Attachment: Codable, Equatable {
        var file: String
        var mime: String
        var name: String
    }
    var id = UUID()
    var role: Role
    var text: String
    var date = Date()
    /// Lo que Jarvis hizo de verdad ("Tarea agregada: …").
    var actions: [String] = []
    var attachments: [Attachment] = []
}

// MARK: - Día a día

struct GymDay: Codable, Equatable, Identifiable {
    var weekday: Int
    var start: DayMinute
    var end: DayMinute
    var routine = ""
    var id: Int { weekday }
}

struct SleepSettings: Codable, Equatable {
    /// Minutos para arreglarte y desayunar antes de salir.
    var prep = 60
    /// Minutos de camino.
    var commute = 30
    /// Hora para despertar los días sin compromisos.
    var freeDayWake: DayMinute = 8 * 60 + 30
    /// Ciclos de ~90 min que quieres dormir (5 = 7.5 h).
    var cycles = 5
    /// Minutos que tardas en quedarte dormido.
    var latency = 15
}

struct SleepEntry: Codable, Equatable, Identifiable {
    /// Día en que despertaste, "yyyy-MM-dd".
    var day: String
    var bed: DayMinute
    var wake: DayMinute
    /// 1...5
    var quality = 3
    var id: String { day }

    var minutes: Int {
        let m = wake - bed
        return m > 0 ? m : m + 1440
    }
}

enum ActivityKind: String, Codable, CaseIterable, Identifiable {
    case trabajo, estudio, comida, personal, otro
    var id: String { rawValue }
    var title: String {
        switch self {
        case .trabajo: "Trabajo"
        case .estudio: "Estudio"
        case .comida: "Comida"
        case .personal: "Personal"
        case .otro: "Otro"
        }
    }
}

/// Algo del horario que no es clase ni gym. Con `weekdays` se repite cada semana; con `date` pasa una vez.
struct Activity: Codable, Equatable, Identifiable {
    var id = UUID()
    var title: String
    var kind: ActivityKind = .personal
    var date: Date?
    var weekdays: [Int] = []
    var start: DayMinute
    var end: DayMinute
    var notes = ""
    var lead: Int? = 15
}

struct Reminder: Codable, Equatable, Identifiable {
    var id = UUID()
    var text: String
    var date: Date
    var done = false
}

struct Habit: Codable, Equatable, Identifiable {
    var id = UUID()
    var name: String
    var icon = "checkmark.circle"
    /// Veces al día (8 vasos de agua, 1 lectura…).
    var target = 1
    /// "yyyy-MM-dd" → veces hechas.
    var log: [String: Int] = [:]
}

// MARK: - Dinero

struct Money: Codable, Equatable {
    var initialBalance: Double = 0
    var transactions: [Transaction] = []
    var recurring: [Recurring] = []
    var goals: [Goal] = []
}

enum TransactionKind: String, Codable, CaseIterable, Identifiable {
    case ingreso, gasto
    var id: String { rawValue }
    var title: String { self == .ingreso ? "Ingreso" : "Gasto" }
}

enum MoneyCategory: String, Codable, CaseIterable, Identifiable {
    case sueldo, beca, familia, ventas
    case comida, transporte, escuela, gym, suplementos, salidas, ropa, casa, suscripciones, salud
    case otro
    var id: String { rawValue }
    var title: String {
        switch self {
        case .sueldo: "Sueldo"
        case .beca: "Beca"
        case .familia: "Familia"
        case .ventas: "Ventas"
        case .comida: "Comida"
        case .transporte: "Transporte"
        case .escuela: "Escuela"
        case .gym: "Gym"
        case .suplementos: "Suplementos"
        case .salidas: "Salidas"
        case .ropa: "Ropa"
        case .casa: "Casa"
        case .suscripciones: "Suscripciones"
        case .salud: "Salud"
        case .otro: "Otro"
        }
    }
    static let income: [MoneyCategory] = [.sueldo, .beca, .familia, .ventas, .otro]
    static let expense: [MoneyCategory] = [.comida, .transporte, .escuela, .gym, .suplementos, .salidas, .ropa,
                                           .casa, .suscripciones, .salud, .otro]
}

struct Transaction: Codable, Equatable, Identifiable {
    var id = UUID()
    var kind: TransactionKind
    var amount: Double
    var category: MoneyCategory = .otro
    var note = ""
    var date: Date
}

enum Frequency: String, Codable, CaseIterable, Identifiable {
    case semanal, catorcenal, quincenal, mensual
    var id: String { rawValue }
    var title: String {
        switch self {
        case .semanal: "Cada semana"
        case .catorcenal: "Cada 2 semanas"
        case .quincenal: "Quincenal (15 y fin de mes)"
        case .mensual: "Cada mes"
        }
    }
    var perMonth: Double {
        switch self {
        case .semanal: 52.0 / 12
        case .catorcenal: 26.0 / 12
        case .quincenal: 2
        case .mensual: 1
        }
    }
}

struct Recurring: Codable, Equatable, Identifiable {
    var id = UUID()
    var name: String
    var kind: TransactionKind
    var amount: Double
    var category: MoneyCategory = .otro
    var frequency: Frequency
    var next: Date
}

struct Goal: Codable, Equatable, Identifiable {
    struct Deposit: Codable, Equatable, Identifiable {
        var id = UUID()
        var date: Date
        /// Negativo = retiro.
        var amount: Double
        /// false = dinero que ya tenías guardado antes de usar la app (no se resta de lo disponible).
        var fromBalance = true
    }
    var id = UUID()
    var name: String
    var icon = "star.fill"
    var target: Double
    var deadline: Date?
    var deposits: [Deposit] = []

    var saved: Double { deposits.reduce(0) { $0 + $1.amount } }
    var remaining: Double { max(0, target - saved) }
    var progress: Double { target > 0 ? min(1, max(0, saved / target)) : 0 }
    var isComplete: Bool { target > 0 && saved >= target - 0.005 }
}

// MARK: - Guardado

enum StoreCodec {
    static func encode(_ data: AppData) throws -> Data {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        e.outputFormatting = [.sortedKeys]
        return try e.encode(data)
    }

    /// Lee los datos aunque los haya guardado una versión anterior: lo que falte toma su valor por defecto.
    static func decode(_ raw: Data) throws -> AppData {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        guard let saved = try JSONSerialization.jsonObject(with: raw) as? [String: Any],
              saved["profile"] != nil, saved["money"] != nil,
              let base = try JSONSerialization.jsonObject(with: encode(AppData())) as? [String: Any]
        else { throw CocoaError(.fileReadCorruptFile) }
        let merged = merge(base, saved)
        return try d.decode(AppData.self, from: JSONSerialization.data(withJSONObject: merged))
    }

    private static func merge(_ base: [String: Any], _ over: [String: Any]) -> [String: Any] {
        base.merging(over) { old, new in
            if let o = old as? [String: Any], let n = new as? [String: Any] { return merge(o, n) }
            return new
        }
    }
}
