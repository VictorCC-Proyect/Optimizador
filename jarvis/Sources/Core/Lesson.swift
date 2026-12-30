import Foundation

// La clase en vivo: el maestro habla y al mismo tiempo escribe en el pizarrón.

/// Algo escrito con gis.
enum BoardItem: Equatable {
    case title(String)
    case text(String)
    case formula(String)
    case step(String)
    case bullet(String)
    case example(String, [String])
    case table([[String]])
    /// Cajitas unidas con flechas; `loop` cuando la última regresa a la primera.
    case flow([String], loop: Bool)
    /// Una idea al centro con sus ramas.
    case map(String, [String])
    case bars([Bar])
    case question(String)

    struct Bar: Equatable { var label: String; var value: Double; var shown: String }

    init?(_ j: JSON) {
        func clean(_ s: String) -> String { s.replacingOccurrences(of: "**", with: "").replacingOccurrences(of: "`", with: "").trimmed }
        let text = clean(j["texto"]?.string ?? "")
        let lines = (j["lineas"]?.array ?? []).compactMap { $0.string.map(clean) }.filter { !$0.isEmpty }
        let one = text.isEmpty ? lines.first ?? "" : text

        switch (j["tipo"]?.string ?? "texto").plain {
        case "titulo": guard !one.isEmpty else { return nil }; self = .title(one)
        case "formula": guard !one.isEmpty else { return nil }; self = .formula(([text] + lines).filter { !$0.isEmpty }.joined(separator: "\n"))
        case "paso": guard !one.isEmpty else { return nil }; self = .step(one)
        case "punto": guard !one.isEmpty else { return nil }; self = .bullet(one)
        case "pregunta": guard !one.isEmpty else { return nil }; self = .question(one)
        case "ejemplo": guard !one.isEmpty else { return nil }; self = text.isEmpty ? .example("", lines) : .example(text, lines)
        case "tabla":
            let rows = lines.map { $0.trimmingCharacters(in: CharacterSet(charactersIn: "| ")).components(separatedBy: "|").map(clean) }
            guard let width = rows.map(\.count).max(), width > 1 else {
                guard !one.isEmpty else { return nil }
                self = .example(text, lines); return
            }
            self = .table(rows.map { $0 + Array(repeating: "", count: width - $0.count) })
        case "flujo", "ciclo":
            let nodes = lines.isEmpty ? text.components(separatedBy: "→").map(clean).filter { !$0.isEmpty } : lines
            guard nodes.count > 1 else { guard !one.isEmpty else { return nil }; self = .text(one); return }
            self = .flow(nodes, loop: j["tipo"]?.string?.plain == "ciclo")
        case "mapa":
            guard !one.isEmpty else { return nil }
            self = lines.isEmpty ? .text(one) : text.isEmpty ? .map(lines[0], Array(lines.dropFirst())) : .map(text, lines)
        case "barras":
            let bars = lines.compactMap { l -> Bar? in
                guard let i = l.lastIndex(of: ":") else { return nil }
                let shown = String(l[l.index(after: i)...]).trimmed
                let digits = shown.prefix { $0.isNumber || ".,".contains($0) }
                guard let v = Double(digits.replacingOccurrences(of: ",", with: "")), v >= 0 else { return nil }
                return Bar(label: String(l[..<i]).trimmed, value: v, shown: shown)
            }
            guard bars.count > 1 else { guard !one.isEmpty else { return nil }; self = .example(text, lines); return }
            self = .bars(bars)
        default:
            let all = ([text] + lines).filter { !$0.isEmpty }.joined(separator: "\n")
            guard !all.isEmpty else { return nil }
            self = .text(all)
        }
    }

    /// Segundos que tarda en escribirse un texto con gis.
    static func seconds(_ text: String) -> Double { min(2.2, 0.15 + Double(text.count) * 0.035) }

    /// Lo que tarda en quedar escrito completo; el maestro no pasa a lo siguiente antes de eso.
    var seconds: Double {
        func t(_ s: String?) -> Double { Self.seconds(s ?? "") }
        switch self {
        case .title(let s), .text(let s), .formula(let s), .step(let s), .bullet(let s), .question(let s): return t(s)
        case .example(let s, let l): return 0.3 + t(s) + (l.isEmpty ? 0 : Double(l.count - 1) * 0.9 + t(l.last))
        case .table(let r): return Double(r.count - 1) * 0.6 + (r.last?.map { t($0) }.max() ?? 0)
        case .flow(let n, let loop): return Double(n.count - 1) * 0.7 + t(n.last) + (loop ? 1.2 : 0)
        case .map(_, let l): return 0.6 + Double(max(0, l.count - 1)) * 0.7 + t(l.last)
        case .bars(let b): return Double(b.count) * 0.6 + 0.3
        }
    }

    /// Lo mismo en Markdown, para guardar los apuntes de la clase.
    var markdown: String {
        switch self {
        case .title(let t): return "## \(t)"
        case .text(let t): return t
        case .formula(let t): return t.components(separatedBy: "\n").map { "> **\($0)**" }.joined(separator: "\n")
        case .step(let t), .bullet(let t): return "- \(t)"
        case .question(let t): return "**\(t)**"
        case .example(let t, let l): return (["**Ejemplo:** \(t)".trimmed] + l.map { "- \($0)" }).joined(separator: "\n")
        case .table(let rows):
            guard let head = rows.first else { return "" }
            func line(_ r: [String]) -> String { "| " + r.joined(separator: " | ") + " |" }
            return ([line(head), line(head.map { _ in "---" })] + rows.dropFirst().map(line)).joined(separator: "\n")
        case .flow(let n, let loop): return n.joined(separator: " → ") + (loop ? " → \(n[0])" : "")
        case .map(let c, let l): return (["**\(c)**"] + l.map { "- \($0)" }).joined(separator: "\n")
        case .bars(let b): return b.map { "- \($0.label): \($0.shown)" }.joined(separator: "\n")
        }
    }
}

/// Lo que el maestro dice mientras escribe una o dos cosas.
struct LessonStep: Equatable {
    var say: String
    var board: [BoardItem]
    /// Borra el pizarrón antes de escribir.
    var clear = false

    init(say: String, board: [BoardItem], clear: Bool = false) { self.say = say; self.board = board; self.clear = clear }

    init?(_ j: JSON) {
        say = MarkdownBlock.speech(j["voz"]?.string ?? "")
        board = (j["pizarron"]?.array ?? []).compactMap(BoardItem.init).prefix(4).map { $0 }
        clear = j["borrar"]?.bool ?? false
        if say.isEmpty, board.isEmpty { return nil }
    }

    static func notes(_ steps: [LessonStep]) -> String {
        steps.map { ($0.board.map(\.markdown) + [$0.say]).filter { !$0.isEmpty }.joined(separator: "\n\n") }.joined(separator: "\n\n")
    }
}

/// Lo que el maestro decidió hacer con lo que pidió el alumno.
enum LessonAction: String, CaseIterable {
    case desdeCero = "desde_cero", repaso, otraForma = "otra_forma", masFacil = "mas_facil", ejemplo, profundizar, responder, evaluar, preguntar, resumir, continuar, terminar

    var title: String {
        switch self {
        case .desdeCero: "Desde cero"
        case .repaso: "Repaso"
        case .otraForma: "De otra forma"
        case .masFacil: "Más fácil"
        case .ejemplo: "Otro ejemplo"
        case .profundizar: "Más a fondo"
        case .responder: "Tu duda"
        case .evaluar: "Reviso tu respuesta"
        case .preguntar: "Te pregunto"
        case .resumir: "Resumen"
        case .continuar: "Seguimos"
        case .terminar: "Cierre"
        }
    }
}

struct LessonTurn: Equatable {
    var action: LessonAction?
    var steps: [LessonStep] = []
    /// Respuestas cortas que se pueden tocar.
    var replies: [String] = []
    var done = false

    /// Lee la respuesta aunque todavía esté llegando: solo toma los pasos que ya llegaron completos.
    static func parse(_ text: String) -> LessonTurn {
        var t = LessonTurn()
        if let raw = Gemini.extractJSON(text), let j = try? JSONDecoder().decode(JSON.self, from: raw), j["pasos"] != nil {
            t.steps = (j["pasos"]?.array ?? []).compactMap(LessonStep.init)
            t.action = j["accion"]?.string.flatMap { LessonAction(rawValue: $0) }
            t.replies = (j["opciones"]?.array ?? []).compactMap { $0.string?.trimmed }.filter { !$0.isEmpty }.prefix(4).map { $0 }
            t.done = j["fin"]?.bool ?? false
            return t
        }
        if let m = SpanishParser(now: Date()).match(#""accion"\s*:\s*"([a-z_]+)""#, text)?[1] { t.action = LessonAction(rawValue: m) }
        t.steps = objects(after: "\"pasos\"", in: text).compactMap { try? JSONDecoder().decode(JSON.self, from: Data($0.utf8)) }.compactMap(LessonStep.init)
        return t
    }

    /// Objetos ya cerrados del arreglo que sigue a `key` en un JSON a medias.
    static func objects(after key: String, in text: String) -> [Substring] {
        guard let k = text.range(of: key), let open = text[k.upperBound...].firstIndex(of: "[") else { return [] }
        var out: [Substring] = [], depth = 0, start = open, quoted = false, escaped = false
        var i = text.index(after: open)
        while i < text.endIndex {
            let c = text[i]
            if quoted {
                if escaped { escaped = false } else if c == "\\" { escaped = true } else if c == "\"" { quoted = false }
            } else {
                switch c {
                case "\"": quoted = true
                case "{": if depth == 0 { start = i }; depth += 1
                case "}": depth -= 1; if depth == 0 { out.append(text[start...i]) }
                case "]": if depth == 0 { return out }
                default: break
                }
            }
            i = text.index(after: i)
        }
        return out
    }
}

/// Órdenes sencillas que se atienden al instante, sin preguntarle a la IA. Todo lo demás lo interpreta el maestro.
enum LessonCommand: Equatable {
    case pause, resume, again, slower, faster, finish

    /// Con `answering` el maestro acaba de preguntar algo: «más rápido» o «alto» pueden ser la respuesta, así que solo se
    /// toman las órdenes inconfundibles.
    static func parse(_ text: String, answering: Bool = false) -> LessonCommand? {
        let filler: Set<String> = ["ok", "okay", "oye", "maestro", "maestra", "profe", "profesor", "jarvis", "por", "favor", "porfa", "porfavor", "ya", "si", "bueno", "va", "tantito", "poquito", "un", "poco", "me", "lo", "eso", "la", "el", "ahi", "ahorita", "entonces", "gracias", "a", "ver", "puedes", "podrias"]
        let words = text.plain.components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty && !filler.contains($0) }
        let said = words.joined(separator: " ")
        switch said {
        case "repite", "repiteme", "repitelo", "repitemelo", "repetir", "otra vez", "de nuevo", "no escuche", "no te escuche", "no te oi", "que dijiste", "como dijiste", "repite otra vez", "repitelo otra vez": return .again
        case "habla mas despacio", "habla mas lento", "ve mas despacio", "ve mas lento", "explica mas despacio", "vas muy rapido", "hablas muy rapido": return .slower
        case "habla mas rapido", "ve mas rapido", "vas muy lento", "hablas muy lento": return .faster
        case "termina clase", "terminar clase", "terminamos clase", "acaba clase", "acabamos clase", "cierra clase", "adios", "hasta aqui", "es todo": return .finish
        default: break
        }
        guard !answering else { return nil }
        switch said {
        case "pausa", "pausale", "espera", "esperame", "esperate", "aguanta", "detente", "alto", "para", "parale": return .pause
        case "sigue", "siguele", "seguir", "continua", "continuar", "continuale", "dale", "seguimos", "sigamos", "adelante", "siguiente", "sigue explicando", "sigue con clase", "entendi sigue", "entendi continua", "entendido sigue": return .resume
        case "mas despacio", "mas lento", "muy rapido", "despacio", "lento": return .slower
        case "mas rapido", "muy lento", "rapido": return .faster
        case "termina", "terminamos", "acabamos", "salir": return .finish
        default: return nil
        }
    }
}

enum Caption {
    /// La frase que se está diciendo, para los subtítulos. `offset` cuenta en UTF-16, como lo entrega la voz.
    static func sentence(in text: String, at offset: Int) -> String {
        let units = text.utf16
        guard let at = units.index(units.startIndex, offsetBy: max(0, offset), limitedBy: units.endIndex).flatMap({ $0.samePosition(in: text) }), at < text.endIndex else { return "" }
        func ends(_ i: String.Index) -> Bool {
            guard ".!?:;".contains(text[i]) else { return false }
            let n = text.index(after: i)
            return n == text.endIndex || text[n] == " " // «3.5» no corta la frase
        }
        var a = text.startIndex
        var i = text.startIndex
        while i < at { if ends(i) { a = text.index(after: i) }; i = text.index(after: i) }
        var b = at
        while b < text.endIndex, !ends(b) { b = text.index(after: b) }
        if b < text.endIndex { b = text.index(after: b) }
        return String(text[a..<b]).trimmed
    }
}
