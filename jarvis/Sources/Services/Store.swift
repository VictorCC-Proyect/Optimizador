import SwiftUI
import Combine

/// Guarda todo en un JSON dentro de la app y una copia visible en Archivos › En mi iPhone › Jarvis.
@MainActor
final class Store: ObservableObject {
    static let shared = Store()

    @Published var data: AppData { didSet { if data != oldValue { changed() } } }
    /// Aviso para la interfaz si algo del guardado falló.
    @Published var problem: String?

    private let file: URL
    private var saveTask: Task<Void, Never>?
    private var syncTask: Task<Void, Never>?
    private var dirty = false
    let isDemo: Bool

    nonisolated static let folder: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Jarvis", isDirectory: true)
        try? FileManager.default.createDirectory(at: base.appendingPathComponent("adjuntos"), withIntermediateDirectories: true)
        return base
    }()
    nonisolated static let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    nonisolated static func attachment(_ name: String) -> URL { folder.appendingPathComponent("adjuntos").appendingPathComponent(name) }

    private init() {
        file = Self.folder.appendingPathComponent("datos.json")
        #if targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("-demo") {
            isDemo = true
            data = Demo.data(now: Date())
            return
        }
        #endif
        isDemo = false
        guard let raw = try? Data(contentsOf: file) else { data = AppData(); return }
        do {
            data = try StoreCodec.decode(raw)
        } catch {
            // No se pisa nada: el archivo ilegible se conserva aparte.
            data = AppData()
            let name = "jarvis-datos-dañados-\(Int(Date().timeIntervalSince1970)).json"
            try? raw.write(to: Self.documents.appendingPathComponent(name))
            problem = "No pude leer tus datos guardados. Dejé una copia en Archivos › Jarvis (\(name)); puedes restaurar un respaldo en Ajustes."
        }
    }

    private func changed() {
        guard !isDemo else { return }
        dirty = true
        saveTask?.cancel()
        saveTask = Task { try? await Task.sleep(for: .milliseconds(400)); if !Task.isCancelled { save() } }
        syncTask?.cancel()
        syncTask = Task { try? await Task.sleep(for: .seconds(1.5)); if !Task.isCancelled { await syncServices() } }
    }

    func save() {
        guard dirty, !isDemo else { return }
        do {
            try StoreCodec.encode(data).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            dirty = false
        } catch {
            problem = "No pude guardar: \(error.localizedDescription)"
        }
    }

    /// Reprograma avisos y alarmas con los datos actuales.
    func syncServices() async {
        guard !isDemo else { return }
        await Notifications.shared.sync(data)
        await Alarms.sync(data)
    }

    // MARK: Respaldo

    /// Una copia al día en la carpeta de la app que se ve en Archivos.
    func dailyBackup() {
        guard !isDemo, data.profile.onboarded else { return }
        let key = "ultimoRespaldo", today = Calendar.current.dayKey(Date())
        guard UserDefaults.standard.string(forKey: key) != today, let raw = try? StoreCodec.encode(data) else { return }
        if (try? raw.write(to: Self.documents.appendingPathComponent("Respaldo de Jarvis.json"), options: .atomic)) != nil {
            UserDefaults.standard.set(today, forKey: key)
        }
    }

    func exportBackup() -> URL? {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("Jarvis \(Calendar.current.dayKey(Date())).json")
        guard let raw = try? StoreCodec.encode(data), (try? raw.write(to: url, options: .atomic)) != nil else { return nil }
        return url
    }

    func restore(from url: URL) throws {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        let new = try StoreCodec.decode(Data(contentsOf: url))
        // Por si te arrepientes, lo que había antes queda guardado.
        if let old = try? StoreCodec.encode(data) {
            try? old.write(to: Self.documents.appendingPathComponent("Antes de restaurar.json"), options: .atomic)
        }
        data = new
    }

    // MARK: Edición

    func upsert<T: Identifiable>(_ item: T, in path: WritableKeyPath<AppData, [T]>) {
        if let i = data[keyPath: path].firstIndex(where: { $0.id == item.id }) { data[keyPath: path][i] = item }
        else { data[keyPath: path].append(item) }
    }

    func remove<T: Identifiable>(_ id: T.ID, from path: WritableKeyPath<AppData, [T]>) {
        data[keyPath: path].removeAll { $0.id == id }
    }

    func toggleTask(_ id: UUID) {
        guard let i = data.tasks.firstIndex(where: { $0.id == id }) else { return }
        data.tasks[i].doneAt = data.tasks[i].isDone ? nil : Date()
    }

    func deleteSubject(_ id: UUID) {
        data.classes.removeAll { $0.subjectID == id }
        for i in data.tasks.indices where data.tasks[i].subjectID == id { data.tasks[i].subjectID = nil }
        for i in data.topics.indices where data.topics[i].subjectID == id { data.topics[i].subjectID = nil }
        for i in data.flashcards.indices where data.flashcards[i].subjectID == id { data.flashcards[i].subjectID = nil }
        for i in data.tutorSessions.indices where data.tutorSessions[i].subjectID == id { data.tutorSessions[i].subjectID = nil }
        data.subjects.removeAll { $0.id == id }
    }

    func subject(_ id: UUID?) -> Subject? { id.flatMap { i in data.subjects.first { $0.id == i } } }
}

// MARK: - Clave de la IA (Llavero)

enum Keychain {
    private static let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "jarvis.gemini",
        kSecAttrAccount as String: "clave",
    ]

    static var key: String? {
        var q = query
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data,
              let s = String(data: d, encoding: .utf8), !s.isEmpty else { return nil }
        return s
    }

    @discardableResult
    static func set(_ value: String?) -> Bool {
        SecItemDelete(query as CFDictionary)
        guard let value, !value.isEmpty else { return true }
        var q = query
        q[kSecValueData as String] = Data(value.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
}
