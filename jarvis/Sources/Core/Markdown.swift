import Foundation

/// Markdown sencillo en bloques, para dibujar las explicaciones del maestro.
enum MarkdownBlock: Equatable {
    case heading(Int, String)
    case paragraph(String)
    case bullet(Int, String)
    case numbered(Int, String)
    case quote(String)
    case code(String)
    case table([[String]])
    case rule

    static func parse(_ text: String) -> [MarkdownBlock] {
        var out: [MarkdownBlock] = []
        var para: [String] = []
        var code: [String]?
        var table: [[String]] = []

        func flush() {
            if !para.isEmpty { out.append(.paragraph(para.joined(separator: "\n"))); para = [] }
            if !table.isEmpty { out.append(.table(table)); table = [] }
        }

        for raw in text.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n") {
            let line = raw.trimmingCharacters(in: .whitespaces)
            if line.hasPrefix("```") {
                if let c = code { out.append(.code(c.joined(separator: "\n"))); code = nil } else { flush(); code = [] }
                continue
            }
            if code != nil { code!.append(raw); continue }
            if line.isEmpty { flush(); continue }
            if line.hasPrefix("|") {
                if !para.isEmpty { flush() }
                let cells = line.trimmingCharacters(in: CharacterSet(charactersIn: "|")).components(separatedBy: "|").map { $0.trimmed }
                if !cells.allSatisfy({ !$0.isEmpty && $0.allSatisfy { "-: ".contains($0) } }) { table.append(cells) }
                continue
            }
            if !table.isEmpty { flush() }
            if ["---", "***", "___"].contains(line) { flush(); out.append(.rule); continue }
            let hashes = line.prefix { $0 == "#" }.count
            if (1...6).contains(hashes), line.dropFirst(hashes).first == " " {
                flush(); out.append(.heading(hashes, String(line.dropFirst(hashes)).trimmed)); continue
            }
            let indent = raw.prefix { $0 == " " || $0 == "\t" }.reduce(0) { $0 + ($1 == "\t" ? 4 : 1) } / 2
            if let mark = line.first, "-*•".contains(mark), line.dropFirst().first == " " {
                flush(); out.append(.bullet(min(indent, 3), String(line.dropFirst(2)).trimmed)); continue
            }
            let digits = line.prefix { $0.isNumber }
            if !digits.isEmpty, digits.count <= 3, let n = Int(digits), [".", ")"].contains(line.dropFirst(digits.count).first), line.dropFirst(digits.count + 1).first == " " {
                flush(); out.append(.numbered(n, String(line.dropFirst(digits.count + 2)).trimmed)); continue
            }
            if line.hasPrefix(">") { flush(); out.append(.quote(String(line.dropFirst()).trimmed)); continue }
            para.append(line)
        }
        if let c = code { out.append(.code(c.joined(separator: "\n"))) }
        flush()
        return out
    }

    /// Texto limpio para leerlo en voz alta.
    static func speech(_ text: String) -> String {
        parse(text).compactMap { b -> String? in
            switch b {
            case .heading(_, let t), .paragraph(let t), .bullet(_, let t), .numbered(_, let t), .quote(let t):
                let clean = t.replacingOccurrences(of: #"[*_`#]"#, with: "", options: .regularExpression)
                    .filter { c in !c.unicodeScalars.contains { $0.properties.isEmojiPresentation } }.trimmed
                guard let last = clean.last else { return nil }
                return ".!?:;".contains(last) ? clean : clean + "."
            case .table(let rows): return rows.dropFirst().map { $0.joined(separator: ", ") }.joined(separator: ". ").replacingOccurrences(of: "*", with: "")
            case .code, .rule: return nil
            }
        }.joined(separator: " ")
    }
}
