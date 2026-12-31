import UIKit
import WebKit

/// Muestra los juegos a pantalla completa y los conecta con el iPhone: vibración, guardado, giro y pantalla encendida.
final class GameViewController: UIViewController {
    private var web: WKWebView!
    private let scripts = WKUserContentController()
    private let guardado = Guardado()
    private let vibra = Vibracion()
    private var giros: UIInterfaceOrientationMask = [.portrait, .landscapeLeft, .landscapeRight]
    private var fallas = 0

    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { giros }
    // La barra de inicio pide dos deslizadas: así no te saca del juego sin querer.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Fondo")

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Archivos(), forURLScheme: Archivos.esquema)
        config.userContentController = scripts
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.suppressesIncrementalRendering = true
        scripts.add(self, name: "alebria")

        web = WKWebView(frame: view.bounds, configuration: config)
        web.navigationDelegate = self
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .clear
        web.isMultipleTouchEnabled = true
        web.allowsLinkPreview = false
        web.allowsBackForwardNavigationGestures = false
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        cargar()

        let avisos = NotificationCenter.default
        avisos.addObserver(self, selector: #selector(energia), name: .NSProcessInfoPowerStateDidChange, object: nil)
        avisos.addObserver(self, selector: #selector(acomodar), name: UIResponder.keyboardDidHideNotification, object: nil)
    }

    private func cargar() {
        scripts.removeAllUserScripts()
        let ahorro = ProcessInfo.processInfo.isLowPowerModeEnabled
        let inicio = "window.__LPM__=\(ahorro);window.__ALEBRIA_SAVE__=\(guardado.leer() ?? "null");"
        scripts.addUserScript(WKUserScript(source: inicio, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Para las pruebas: se puede abrir directo en una pantalla con "-pantalla …"
        let pantalla = UserDefaults.standard.string(forKey: "pantalla").map { "#" + $0 } ?? ""
        web.load(URLRequest(url: URL(string: "\(Archivos.esquema)://juegos/index.html\(pantalla)")!))
    }

    // El modo de ahorro baja a 30 cuadros por segundo: el juego debe saberlo para no bajar la calidad de más.
    @objc private func energia() {
        let ahorro = ProcessInfo.processInfo.isLowPowerModeEnabled
        DispatchQueue.main.async { self.web.evaluateJavaScript("window.__LPM__=\(ahorro)") }
    }

    @objc private func acomodar() { web.scrollView.setContentOffset(.zero, animated: false) }

    private func girar(_ modo: String) {
        switch modo {
        case "portrait": giros = .portrait
        case "landscape": giros = [.landscapeLeft, .landscapeRight]
        default: giros = [.portrait, .landscapeLeft, .landscapeRight]
        }
        setNeedsUpdateOfSupportedInterfaceOrientations()
        view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: giros)) { _ in }
    }
}

extension GameViewController: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let datos = message.body as? [String: Any], let tipo = datos["t"] as? String else { return }
        switch tipo {
        case "haptic": vibra.toca(datos["type"] as? String ?? "light", fuerza: datos["k"] as? Double ?? 1)
        case "save": if let json = datos["json"] as? String { guardado.escribir(json) }
        case "orientation": girar(datos["mode"] as? String ?? "any")
        case "awake": UIApplication.shared.isIdleTimerDisabled = datos["on"] as? Bool ?? false
        case "ready": fallas = 0
        default: break
        }
    }
}

extension GameViewController: WKNavigationDelegate {
    // Si iOS cierra la parte gráfica por falta de memoria, vuelve a abrir desde lo último guardado.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        fallas += 1
        DispatchQueue.main.asyncAfter(deadline: .now() + (fallas > 3 ? 3 : 0.2)) { self.cargar() }
    }

    // Nada de internet: solo se permite abrir los archivos de la propia app.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == Archivos.esquema ? .allow : .cancel)
    }
}
