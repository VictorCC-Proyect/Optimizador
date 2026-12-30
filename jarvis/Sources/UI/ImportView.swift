import SwiftUI
import PhotosUI

/// Lee un horario o una lista de tareas desde una foto, captura o texto pegado. Nada se guarda sin tu visto bueno.
struct ImportView: View {
    enum Focus { case clases, tareas }
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var router: Router
    @Environment(\.dismiss) private var dismiss
    let focus: Focus
    @State private var text = ""
    @State private var images: [UIImage] = []
    @State private var items: [PhotosPickerItem] = []
    @State private var camera = false
    @State private var busy = false
    @State private var error: String?
    @State private var found: [Found] = []

    struct Found: Identifiable {
        let id = UUID()
        var function: String
        var args: JSON
        var title: String
        var detail: String
        var on = true
    }

    var body: some View {
        NavigationStack {
            List {
                if Keychain.key == nil, !store.isDemo {
                    Section { Tip(text: "Para leer fotos necesito tu clave gratis de IA. Ponla en Ajustes › Cerebro de IA.", icon: "key.fill") }.row()
                }
                if found.isEmpty {
                    Section {
                        PhotosPicker(selection: $items, maxSelectionCount: 4, matching: .images) { Label("Elegir foto o captura", systemImage: "photo.on.rectangle") }
                        Button("Tomar foto", systemImage: "camera") { camera = true }.disabled(!UIImagePickerController.isSourceTypeAvailable(.camera))
                        if !images.isEmpty {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack { ForEach(Array(images.enumerated()), id: \.offset) { _, i in Image(uiImage: i).resizable().scaledToFill().frame(width: 84, height: 110).clipShape(RoundedRectangle(cornerRadius: 10)) } }
                            }.accessibilityLabel("\(images.count) fotos elegidas")
                        }
                    } footer: { Text(focus == .clases ? "Sirve la captura del portal de tu escuela o una foto del horario impreso." : "Sirve una captura de Notas, WhatsApp, Classroom o el pizarrón.") }.row()
                    Section("O pega el texto") {
                        TextField(focus == .clases ? "Lunes 7:00–9:00 Bioquímica salón B204…" : "gastro: receta baja en sodio, viernes\nfisio: reporte lunes 10 am…", text: $text, axis: .vertical).lineLimit(4...12)
                    }.row()
                    Section {
                        Button { Task { await read() } } label: {
                            HStack { if busy { ProgressView().padding(.trailing, 6) }; Text(busy ? "Leyendo…" : "Leer").frame(maxWidth: .infinity) }
                        }.disabled(busy || (images.isEmpty && text.trimmed.isEmpty))
                        if let error { Tip(text: error, icon: "exclamationmark.triangle", color: Theme.red) }
                    }.row()
                } else {
                    Section {
                        ForEach($found) { $f in
                            Toggle(isOn: $f.on) {
                                VStack(alignment: .leading, spacing: 2) { Text(f.title); Text(f.detail).font(.caption).foregroundStyle(Theme.muted) }
                            }
                        }
                    } header: { Text("Esto encontré") } footer: { Text("Revisa días y horas antes de guardar; la lectura de fotos puede equivocarse.") }.row()
                }
            }
            .jarvisList()
            .navigationTitle(focus == .clases ? "Leer horario" : "Pasar tareas")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancelar") { dismiss() } }
                if !found.isEmpty { ToolbarItem(placement: .confirmationAction) { Button("Guardar") { save(); dismiss() }.disabled(!found.contains(where: \.on)) } }
            }
        }
        .presentationBackground(Theme.bg)
        .onChange(of: items) { _, new in
            Task {
                var out: [UIImage] = []
                for i in new { if let d = try? await i.loadTransferable(type: Data.self), let img = UIImage(data: d) { out.append(img) } }
                images = out
            }
        }
        .fullScreenCover(isPresented: $camera) { CameraPicker { if let i = $0 { images.append(i) } }.ignoresSafeArea() }
    }

    private func read() async {
        busy = true; error = nil
        defer { busy = false }
        let inline = images.compactMap { Attachments.jpeg($0).map { ("image/jpeg", $0.base64EncodedString()) } }
        let ask = (focus == .clases ? "Extrae las clases de este horario." : "Extrae las tareas y trabajos.") + (text.trimmed.isEmpty ? "" : "\n\nTexto:\n\(text)")
        do {
            let r = try await GeminiClient().generate(system: Prompts(data: store.data, now: Date()).importer, contents: [Gemini.text("user", ask, inline: inline)], schema: Prompts.importSchema, deep: true)
            guard let raw = Gemini.extractJSON(r.reply.text), let json = try? JSONDecoder().decode(JSON.self, from: raw) else { throw Gemini.Failure.unavailable }
            found = list(json)
            if found.isEmpty { error = "No encontré \(focus == .clases ? "clases" : "tareas") ahí. Prueba con una foto más clara o pega el texto." }
        } catch let e { error = (e as? Gemini.Failure)?.message ?? e.localizedDescription }
    }

    /// Prueba cada elemento sobre una copia: solo se muestran los que de verdad se pueden guardar.
    private func list(_ json: JSON) -> [Found] {
        let actions = Actions(now: Date())
        var probe = store.data
        func check(_ fn: String, _ a: JSON, _ title: String?) -> Found? {
            let o = actions.run(fn, a, on: &probe)
            guard let chip = o.chip, let title else { return nil }
            return Found(function: fn, args: a, title: title, detail: chip)
        }
        let c = (json["clases"]?.array ?? []).compactMap { check("agregar_clase", $0, $0["materia"]?.string) }
        let t = (json["tareas"]?.array ?? []).compactMap { check("agregar_tarea", $0, $0["titulo"]?.string) }
        return focus == .clases ? c + t : t + c
    }

    private func save() {
        var d = store.data
        for f in found where f.on { _ = Actions(now: Date()).run(f.function, f.args, on: &d) }
        store.data = d
    }
}
