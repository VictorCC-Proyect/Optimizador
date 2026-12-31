import UIKit
import WebKit

/// Entrega los archivos de los juegos que vienen dentro de la app.
final class Archivos: NSObject, WKURLSchemeHandler {
    static let esquema = "alebria"
    private let tipos = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "png": "image/png", "woff2": "font/woff2"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let base = Bundle.main.resourceURL?.appendingPathComponent("www", isDirectory: true) else {
            return task.didFailWithError(URLError(.badURL))
        }
        let ruta = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let archivo = base.appendingPathComponent(ruta).standardizedFileURL
        guard archivo.path.hasPrefix(base.standardizedFileURL.path), let datos = try? Data(contentsOf: archivo, options: .mappedIfSafe) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let tipo = tipos[archivo.pathExtension] ?? "application/octet-stream"
        let respuesta = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": tipo + "; charset=utf-8", "Content-Length": String(datos.count), "Cache-Control": "no-store"])!
        task.didReceive(respuesta)
        task.didReceive(datos)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Guarda el avance en el iPhone (con copia de respaldo por si algo se corta a la mitad).
final class Guardado {
    private let cola = DispatchQueue(label: "alebria.guardado", qos: .utility)
    private let archivo: URL
    private let respaldo: URL

    init() {
        let carpeta = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: carpeta, withIntermediateDirectories: true)
        archivo = carpeta.appendingPathComponent("alebria.json")
        respaldo = carpeta.appendingPathComponent("alebria.respaldo.json")
    }

    func leer() -> String? {
        cola.sync {
            for url in [archivo, respaldo] {
                guard let datos = try? Data(contentsOf: url), (try? JSONSerialization.jsonObject(with: datos)) != nil else { continue }
                return String(data: datos, encoding: .utf8)
            }
            return nil
        }
    }

    func escribir(_ json: String) {
        let datos = Data(json.utf8)
        let segundoPlano = UIApplication.shared.beginBackgroundTask()
        cola.async { [archivo, respaldo] in
            if let previo = try? Data(contentsOf: archivo), previo.count > 2 { try? previo.write(to: respaldo, options: .atomic) }
            try? datos.write(to: archivo, options: .atomic)
            DispatchQueue.main.async { UIApplication.shared.endBackgroundTask(segundoPlano) }
        }
    }
}

/// Vibración del iPhone.
final class Vibracion {
    private let golpes: [String: UIImpactFeedbackGenerator] = [
        "light": .init(style: .light), "medium": .init(style: .medium), "heavy": .init(style: .heavy),
        "soft": .init(style: .soft), "rigid": .init(style: .rigid),
    ]
    private let aviso = UINotificationFeedbackGenerator()
    private let seleccion = UISelectionFeedbackGenerator()

    init() { golpes.values.forEach { $0.prepare() } }

    func toca(_ tipo: String, fuerza: Double) {
        switch tipo {
        case "success": aviso.notificationOccurred(.success)
        case "warning": aviso.notificationOccurred(.warning)
        case "error": aviso.notificationOccurred(.error)
        case "select": seleccion.selectionChanged()
        default:
            guard let golpe = golpes[tipo] ?? golpes["light"] else { return }
            golpe.impactOccurred(intensity: min(1, max(0.1, fuerza)))
            golpe.prepare()
        }
    }
}
