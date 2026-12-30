import Foundation

/// Habla con Gemini usando tu propia clave. Si un modelo no responde o se acabó su cuota, prueba el siguiente.
struct GeminiClient {
    var key: String? = Keychain.key

    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 60
        c.timeoutIntervalForResource = 180
        c.waitsForConnectivity = false
        return URLSession(configuration: c)
    }()

    // MARK: Modelos

    private static let listKey = "modelos", listDateKey = "modelosFecha", choiceKey = "modeloElegido"

    /// Modelo fijado a mano en Ajustes; nil = automático.
    static var choice: String? {
        get { UserDefaults.standard.string(forKey: choiceKey) }
        set { UserDefaults.standard.set(newValue, forKey: choiceKey) }
    }
    static var known: [String] { UserDefaults.standard.stringArray(forKey: listKey) ?? [] }

    /// Pide la lista de modelos (sirve también para comprobar que la clave es válida).
    @discardableResult
    func refreshModels() async throws -> [String] {
        let data = try await fetch(request("\(Gemini.base)/models?pageSize=200", body: nil))
        let list = Gemini.models(from: try JSONDecoder().decode(JSON.self, from: data))
        UserDefaults.standard.set(list, forKey: Self.listKey)
        UserDefaults.standard.set(Date(), forKey: Self.listDateKey)
        return list
    }

    private func order(deep: Bool) async throws -> [String] {
        let old = (UserDefaults.standard.object(forKey: Self.listDateKey) as? Date).map { Date().timeIntervalSince($0) > 3 * 86400 } ?? true
        if Self.known.isEmpty || old {
            do { try await refreshModels() } catch let f as Gemini.Failure where f == .badKey || f == .noKey || f == .offline { throw f } catch {}
        }
        var list = Gemini.rank(Self.known, deep: deep)
        if list.isEmpty { list = Gemini.fallback(deep: deep) }
        if let c = Self.choice { list = [c] + list.filter { $0 != c } }
        return list
    }

    // MARK: Peticiones

    private func request(_ url: String, body: JSON?) throws -> URLRequest {
        guard let key else { throw Gemini.Failure.noKey }
        var r = URLRequest(url: URL(string: url)!)
        r.setValue(key, forHTTPHeaderField: "x-goog-api-key")
        if let body {
            r.httpMethod = "POST"
            r.setValue("application/json", forHTTPHeaderField: "content-type")
            r.httpBody = try JSONEncoder().encode(body)
        }
        return r
    }

    private func fetch(_ request: URLRequest) async throws -> Data {
        do {
            let (data, response) = try await Self.session.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard status == 200 else { throw Gemini.failure(status: status, body: data) }
            return data
        } catch let e as URLError {
            throw Self.map(e)
        }
    }

    private static func map(_ e: URLError) -> Error {
        switch e.code {
        case .cancelled: CancellationError()
        case .timedOut: Gemini.Failure.unavailable
        default: Gemini.Failure.offline
        }
    }

    /// Recorre los modelos hasta que uno conteste.
    private func attempt<T>(deep: Bool, pinned: String?, _ work: (String) async throws -> T) async throws -> (T, String) {
        if let pinned { return (try await work(pinned), pinned) }
        var last: Gemini.Failure = .unavailable
        for model in try await order(deep: deep) {
            do { return (try await work(model), model) }
            catch let f as Gemini.Failure {
                guard Gemini.shouldTryNext(f) else { throw f }
                if last != .quota { last = f } // "sin cuota" es la explicación más útil
            }
        }
        throw last
    }

    /// Respuesta completa. `pinned` mantiene el mismo modelo durante una cadena de funciones.
    func generate(system: String, contents: [JSON], tools: [JSON] = [], schema: JSON? = nil, deep: Bool, pinned: String? = nil) async throws -> (reply: Gemini.Reply, model: String) {
        try await attempt(deep: deep, pinned: pinned) { model in
            let body = Gemini.body(system: system, contents: contents, tools: tools, schema: schema, model: model, quick: !deep)
            return try Gemini.parse(try await fetch(request("\(Gemini.base)/models/\(model):generateContent", body: body)))
        }
    }

    /// Respuesta palabra por palabra. `onText` recibe el texto acumulado.
    func stream(system: String, contents: [JSON], schema: JSON? = nil, quick: Bool = false, onText: @escaping @MainActor (String) -> Void) async throws -> String {
        try await attempt(deep: true, pinned: nil) { model in
            let body = Gemini.body(system: system, contents: contents, schema: schema, model: model, quick: quick)
            do {
                let (bytes, response) = try await Self.session.bytes(for: request("\(Gemini.base)/models/\(model):streamGenerateContent?alt=sse", body: body))
                let status = (response as? HTTPURLResponse)?.statusCode ?? 0
                guard status == 200 else {
                    var raw = Data()
                    for try await b in bytes { raw.append(b); if raw.count > 20_000 { break } }
                    throw Gemini.failure(status: status, body: raw)
                }
                var text = ""
                for try await line in bytes.lines where line.hasPrefix("data:") {
                    let chunk = Data(line.dropFirst(5).trimmingCharacters(in: .whitespaces).utf8)
                    guard let json = try? JSONDecoder().decode(JSON.self, from: chunk) else { continue }
                    let piece: Gemini.Reply
                    do { piece = try Gemini.parse(json) } catch { if text.isEmpty { throw error } else { break } }
                    guard !piece.text.isEmpty else { continue }
                    text += piece.text
                    let now = text
                    await onText(now)
                }
                guard !text.isEmpty else { throw Gemini.Failure.unavailable }
                return text
            } catch let e as URLError {
                throw Self.map(e)
            }
        }.0
    }
}
