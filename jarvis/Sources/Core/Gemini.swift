import Foundation

/// Formato de la API de Gemini (v1beta generateContent): armar peticiones, leer respuestas y elegir modelo.
enum Gemini {
    static let base = "https://generativelanguage.googleapis.com/v1beta"

    struct Call: Equatable {
        var id: String?
        var name: String
        var args: JSON
    }

    struct Reply: Equatable {
        /// Contenido original del modelo; se devuelve intacto en la siguiente petición.
        var content: JSON
        var text: String
        var calls: [Call]
        var finish: String?
    }

    enum Failure: Error, Equatable {
        case noKey, badKey, quota, unavailable, offline
        case blocked
        case server(Int, String)

        var message: String {
            switch self {
            case .noKey: "Falta tu clave gratis de Gemini. Ponla en Ajustes › Cerebro de IA."
            case .badKey: "Google rechazó la clave. Cópiala otra vez completa, sin espacios, en Ajustes › Cerebro de IA."
            case .quota: "Llegaste al límite gratis de Gemini. El límite por minuto se recupera solo; el diario, mañana."
            case .unavailable: "Los modelos gratis de Gemini no están respondiendo. Intenta en unos minutos."
            case .offline: "No tengo internet. Sin conexión puedo decirte tu agenda, tareas, sueño y dinero."
            case .blocked: "Gemini no quiso contestar eso. Prueba preguntándolo de otra forma."
            case .server(let code, let text): "Gemini respondió con un error (\(code)): \(text)"
            }
        }
    }

    // MARK: Petición

    static func text(_ role: String, _ text: String, inline: [(mime: String, base64: String)] = []) -> JSON {
        var parts: [JSON] = inline.map { ["inlineData": ["mimeType": .string($0.mime), "data": .string($0.base64)]] }
        parts.append(["text": .string(text)])
        return ["role": .string(role), "parts": .array(parts)]
    }

    static func results(_ list: [(call: Call, output: String)]) -> JSON {
        .init(objectWith: ["role": "user", "parts": .array(list.map { item in
            var r: [String: JSON] = ["name": .string(item.call.name), "response": ["result": .string(item.output)]]
            if let id = item.call.id { r["id"] = .string(id) }
            return ["functionResponse": .object(r)]
        })])
    }

    static func body(system: String, contents: [JSON], tools: [JSON] = [], schema: JSON? = nil, model: String, quick: Bool) -> JSON {
        var b: [String: JSON] = [
            "systemInstruction": ["parts": [["text": .string(system)]]],
            "contents": .array(contents),
        ]
        if !tools.isEmpty { b["tools"] = [["functionDeclarations": .array(tools)]] }
        var config: [String: JSON] = [:]
        if let schema {
            config["responseMimeType"] = "application/json"
            config["responseSchema"] = schema
        }
        // Los modelos anteriores a Gemini 3 rechazan thinkingLevel.
        if quick, let v = version(model), v >= 3 { config["thinkingConfig"] = ["thinkingLevel": "LOW"] }
        if !config.isEmpty { b["generationConfig"] = .object(config) }
        return .object(b)
    }

    // MARK: Respuesta

    static func parse(_ data: Data) throws -> Reply {
        try parse(JSONDecoder().decode(JSON.self, from: data))
    }

    static func parse(_ json: JSON) throws -> Reply {
        guard let candidate = json["candidates"]?[0] else {
            if json["promptFeedback"]?["blockReason"] != nil { throw Failure.blocked }
            return Reply(content: ["role": "model", "parts": []], text: "", calls: [], finish: nil)
        }
        let content = candidate["content"] ?? ["role": "model", "parts": []]
        let parts = content["parts"]?.array ?? []
        let text = parts.filter { $0["thought"]?.bool != true }.compactMap { $0["text"]?.string }.joined()
        let calls = parts.compactMap { p -> Call? in
            guard let f = p["functionCall"], let name = f["name"]?.string else { return nil }
            return Call(id: f["id"]?.string, name: name, args: f["args"] ?? [:])
        }
        let finish = candidate["finishReason"]?.string
        if text.isEmpty, calls.isEmpty, let finish, ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "RECITATION", "SPII"].contains(finish) {
            throw Failure.blocked
        }
        return Reply(content: content, text: text, calls: calls, finish: finish)
    }

    static func failure(status: Int, body: Data) -> Failure {
        let json = try? JSONDecoder().decode(JSON.self, from: body)
        // En streaming el error llega dentro de un arreglo.
        let error = json?["error"] ?? json?[0]?["error"]
        let text = error?["message"]?.string ?? ""
        let low = text.lowercased()
        if status == 401 || low.contains("api key not valid") || low.contains("api key expired") || low.contains("api_key_invalid") { return .badKey }
        if status == 429 { return .quota }
        if status == 503 || status == 500 || status == 504 || status == 404 { return .unavailable }
        return .server(status, String(text.prefix(200)))
    }

    /// Errores en los que vale la pena probar con otro modelo.
    static func shouldTryNext(_ f: Failure) -> Bool {
        switch f {
        case .quota, .unavailable: true
        case .server(let code, _): code == 400 || code == 403
        default: false
        }
    }

    // MARK: Modelos

    static func version(_ model: String) -> Double? {
        SpanishParser(now: Date()).match(#"gemini-(\d+(?:\.\d+)?)"#, model)?[1].flatMap(Double.init)
    }

    /// Nombres de modelos de texto que aceptan generateContent.
    static func models(from json: JSON) -> [String] {
        (json["models"]?.array ?? []).compactMap { m in
            guard let name = m["name"]?.string,
                  m["supportedGenerationMethods"]?.array?.contains("generateContent") == true else { return nil }
            return name.replacingOccurrences(of: "models/", with: "")
        }
    }

    /// Orden en que se prueban los modelos. `deep` = maestro (primero los más capaces del plan gratis);
    /// si no, asistente rápido (primero Flash-Lite, que tiene más cuota).
    static func rank(_ models: [String], deep: Bool) -> [String] {
        let banned = ["image", "tts", "audio", "live", "embedding", "robotics", "computer", "customtools", "transcribe", "pro", "argon", "exp"]
        func family(_ m: String) -> Int? {
            guard m.hasPrefix("gemini-"), !banned.contains(where: { m.contains($0) }) else { return nil }
            if m.contains("flash-lite") { return deep ? 1 : 0 }
            if m.contains("flash") || m.contains("hydrogen") { return deep ? 0 : 1 }
            return nil
        }
        let list = models.compactMap { m -> (name: String, family: Int, stable: Int, version: Double)? in
            guard let f = family(m) else { return nil }
            let alias = m.hasSuffix("-latest"), preview = m.contains("preview")
            return (m, f, preview ? 2 : alias ? 1 : 0, version(m) ?? 0)
        }
        let sorted = list.sorted {
            ($0.family, $0.stable, -$0.version, $0.name.count, $0.name) < ($1.family, $1.stable, -$1.version, $1.name.count, $1.name)
        }
        // Dos de la familia preferida, luego la otra, luego el resto: así un límite agotado no quema seis intentos.
        let first = sorted.filter { $0.family == 0 }.map(\.name), second = sorted.filter { $0.family == 1 }.map(\.name)
        let order = Array(first.prefix(2)) + Array(second.prefix(2)) + first.dropFirst(2) + second.dropFirst(2)
        return Array(order.prefix(6))
    }

    /// Si no se pudo pedir la lista, los alias que Google mantiene apuntando al modelo vigente.
    static func fallback(deep: Bool) -> [String] {
        deep ? ["gemini-flash-latest", "gemini-flash-lite-latest"] : ["gemini-flash-lite-latest", "gemini-flash-latest"]
    }

    /// Saca el JSON aunque venga envuelto en ```json … ```.
    static func extractJSON(_ text: String) -> Data? {
        guard let a = text.firstIndex(where: { $0 == "{" || $0 == "[" }),
              let b = text.lastIndex(where: { $0 == "}" || $0 == "]" }), a < b else { return nil }
        return Data(text[a...b].utf8)
    }
}

extension JSON {
    init(objectWith o: [String: JSON]) { self = .object(o) }
}
