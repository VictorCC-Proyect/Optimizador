import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var notifications: Notifications
    @EnvironmentObject private var calendar: CalendarReader
    @EnvironmentObject private var voice: Voice
    @Environment(\.dismiss) private var dismiss
    @State private var importing = false
    @State private var backup: URL?
    @State private var message: String?
    @State private var pendingRestore: URL?

    var body: some View {
        NavigationStack {
            List {
                BrainSection()
                Section("Tú") {
                    NamedField(title: "Nombre", text: $store.data.profile.name)
                    NamedField(title: "Cómo te digo", prompt: "señor, jefa, tu apodo…", text: $store.data.profile.treatment)
                    NamedField(title: "Carrera", text: $store.data.profile.career)
                    NamedField(title: "Escuela", text: $store.data.profile.school)
                    Picker("Escala de calificaciones", selection: $store.data.profile.gradeMax) { Text("0 a 10").tag(10.0); Text("0 a 100").tag(100.0) }
                        .onChange(of: store.data.profile.gradeMax) { old, new in store.data.profile.gradePass *= new / old }
                    HStack { Text("Se aprueba con"); Spacer(); TextField("6", value: $store.data.profile.gradePass, format: .number).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(width: 70) }
                }.row()
                Section {
                    Toggle("Contestar en voz alta", isOn: $store.data.settings.voiceReplies)
                    Picker("Voz", selection: $store.data.settings.voiceID) {
                        Text("Automática").tag(String?.none)
                        ForEach(Voice.voices, id: \.identifier) { v in Text("\(v.name) · \(v.language)\(v.quality == .premium ? " · premium" : v.quality == .enhanced ? " · mejorada" : "")").tag(String?.some(v.identifier)) }
                    }
                    HStack { Image(systemName: "tortoise").accessibilityHidden(true); Slider(value: $store.data.settings.speechRate, in: 0.4...0.62) { Text("Velocidad") }; Image(systemName: "hare").accessibilityHidden(true) }.foregroundStyle(Theme.muted)
                    Button("Probar voz", systemImage: "play.circle") { voice.speak("Sistemas en línea\(store.data.profile.callName.isEmpty ? "" : ", \(store.data.profile.callName)"). ¿Qué hacemos hoy?", settings: store.data.settings) }
                    Toggle("Seguir escuchando después de contestar", isOn: $store.data.settings.keepListening)
                    Toggle("Manos libres: di «Jarvis»", isOn: $store.data.settings.handsFree)
                } header: { Text("Voz") } footer: {
                    Text("Para una voz más natural descarga una mejorada en Ajustes del iPhone › Accesibilidad › Contenido leído › Voces › Español. Manos libres solo funciona con Jarvis abierto y gasta más batería; con la app cerrada usa «Oye Siri, habla con Jarvis».")
                }.row()
                notificationSection
                Section {
                    Toggle("Ver mi calendario del iPhone", isOn: Binding(get: { store.data.settings.showCalendar }, set: { on in
                        guard on else { store.data.settings.showCalendar = false; return }
                        Task { if await calendar.request() { store.data.settings.showCalendar = true } else { message = "Da permiso en Ajustes del iPhone › Jarvis › Calendarios." } }
                    }))
                } header: { Text("Calendario") } footer: { Text("Solo lectura. Jarvis usa los títulos y horas para contestarte, así que se incluyen en lo que se manda a Gemini.") }.row()
                Section {
                    Button("Crear respaldo", systemImage: "square.and.arrow.up") { backup = store.exportBackup() }
                    if let backup { ShareLink(item: backup) { Label("Compartir respaldo", systemImage: "square.and.arrow.up.on.square") } }
                    Button("Restaurar respaldo", systemImage: "arrow.counterclockwise") { importing = true }
                } header: { Text("Respaldo") } footer: { Text("Cada día se guarda una copia en Archivos › En mi iPhone › Jarvis. Si borras la app se borra también: comparte una copia a iCloud Drive de vez en cuando. No incluye tu clave ni las fotos.") }.row()
                Section {
                    Tip(text: "«Oye Siri, habla con Jarvis»", icon: "waveform", color: Theme.accent)
                    Tip(text: "«Oye Siri, qué tengo hoy en Jarvis»", icon: "sun.max", color: Theme.accent)
                    Tip(text: "Dos golpecitos atrás del iPhone: Ajustes › Accesibilidad › Tocar › Toque posterior › Hablar.", icon: "hand.tap", color: Theme.accent)
                } header: { Text("Llámalo desde donde sea") }.row()
                Section { LabeledContent("Versión", value: Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0") } footer: {
                    Text("Tus datos viven en este iPhone. A Google (Gemini) va lo que escribes o dictas, tu horario, tareas y temas para poder contestarte, y las fotos o PDF que adjuntes. El dictado puede usar los servidores de Apple.")
                }.row()
            }
            .jarvisList()
            .navigationTitle("Ajustes").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Listo") { dismiss() } } }
            .scrollDismissesKeyboard(.interactively)
        }
        .presentationBackground(Theme.bg)
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { if case .success(let u) = $0 { pendingRestore = u } }
        .confirmationDialog("¿Reemplazar tus datos actuales?", isPresented: Binding(get: { pendingRestore != nil }, set: { if !$0 { pendingRestore = nil } }), titleVisibility: .visible) {
            Button("Restaurar", role: .destructive) {
                guard let u = pendingRestore else { return }
                do { try store.restore(from: u); message = "Respaldo restaurado." } catch { message = "Ese archivo no es un respaldo de Jarvis." }
            }
        } message: { Text("Lo que tienes ahora queda guardado en Archivos › Jarvis › Antes de restaurar.") }
        .alert("Jarvis", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) { Button("OK") {} } message: { Text(message ?? "") }
        .onDisappear { if voice.phase == .speaking { voice.stop() } }
    }

    private var notificationSection: some View {
        Section {
            if notifications.status == .notDetermined { Button("Activar avisos", systemImage: "bell.badge") { Task { await notifications.request() } } }
            else if notifications.status == .denied {
                Button("Los avisos están bloqueados. Abrir Ajustes", systemImage: "bell.slash") { if let u = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(u) } }.foregroundStyle(Theme.amber)
            }
            Toggle("Clases", isOn: $store.data.settings.notifyClasses)
            if store.data.settings.notifyClasses { Stepper("Avisar \(store.data.settings.classLead) min antes", value: $store.data.settings.classLead, in: 0...90, step: 5) }
            Toggle("Tareas y entregas", isOn: $store.data.settings.notifyTasks)
            MinutePicker(title: "Hora de avisos de días antes", minute: $store.data.settings.reminderMinute)
            Toggle("«¿Qué viste hoy?» al salir de clases", isOn: $store.data.settings.notifyClassLog)
            Toggle("Repasos", isOn: $store.data.settings.notifyReviews)
            Toggle("Gym", isOn: $store.data.settings.notifyGym)
            Toggle("Hora de dormir", isOn: $store.data.settings.notifySleep)
            Toggle("Resumen al despertar", isOn: $store.data.settings.notifyMorning)
            Toggle("Pagos y cierre de semana", isOn: $store.data.settings.notifyMoney)
        } header: { Text("Avisos") }.row()
    }
}

/// Clave de Gemini, prueba y privacidad.
struct BrainSection: View {
    @EnvironmentObject private var store: Store
    @State private var draft = ""
    @State private var saved = Keychain.key != nil
    @State private var checking = false
    @State private var result: (ok: Bool, text: String)?
    @State private var choice = GeminiClient.choice

    var body: some View {
        Section {
            if saved {
                Label("Clave guardada en el Llavero", systemImage: "checkmark.seal.fill").foregroundStyle(Theme.green)
                Picker("Modelo", selection: $choice) {
                    Text("Automático").tag(String?.none)
                    ForEach(Gemini.rank(GeminiClient.known, deep: true), id: \.self) { Text($0).tag(String?.some($0)) }
                }.onChange(of: choice) { GeminiClient.choice = choice }
                Button("Quitar clave", role: .destructive) { Keychain.set(nil); saved = false; result = nil }
            } else {
                Link(destination: URL(string: "https://aistudio.google.com/apikey")!) { Label("1. Crear mi clave gratis en Google", systemImage: "arrow.up.right.square") }
                SecureField("2. Pega aquí tu clave", text: $draft).textInputAutocapitalization(.never).autocorrectionDisabled()
                Button { check() } label: { HStack { if checking { ProgressView().padding(.trailing, 6) }; Text(checking ? "Probando…" : "3. Guardar y probar") } }.disabled(draft.trimmed.isEmpty || checking)
            }
            if let result { Tip(text: result.text, icon: result.ok ? "checkmark.circle.fill" : "exclamationmark.triangle", color: result.ok ? Theme.green : Theme.red) }
            Toggle("Compartir mis montos con la IA", isOn: $store.data.settings.shareMoneyWithAI)
        } header: { Text("Cerebro de IA") } footer: {
            Text("En la página de Google toca «Create API key», cópiala y pégala. No actives la facturación. Google pide ser mayor de edad y, en el plan gratis, puede usar lo que envías para mejorar sus productos: no le cuentes cosas muy privadas. Con los montos apagados, las preguntas de dinero se contestan dentro del iPhone.")
        }.row()
    }

    private func check() {
        let key = draft.trimmed
        checking = true; result = nil
        Task {
            defer { checking = false }
            do {
                let n = Gemini.rank(try await GeminiClient(key: key).refreshModels(), deep: true).count
                guard Keychain.set(key) else { result = (false, "La clave sirve, pero el iPhone no me dejó guardarla. Reinicia la app e intenta de nuevo."); return }
                saved = true; draft = ""
                result = (true, n > 0 ? "Conectado. Ya puedes hablar conmigo y con el maestro." : "Conectado.")
            } catch { result = (false, (error as? Gemini.Failure)?.message ?? error.localizedDescription) }
        }
    }
}

// MARK: - Bienvenida

struct OnboardingView: View {
    @EnvironmentObject private var store: Store
    @EnvironmentObject private var notifications: Notifications
    @State private var step = 0
    @State private var profile = Profile()
    @State private var vacation = false
    @State private var back = Calendar.current.adding(days: 7, to: Date())

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(spacing: 10) {
                        Orb(phase: step == 2 ? .speaking : .idle, level: 0).frame(width: 190, height: 190)
                        Text(["Soy Jarvis", "Conecta mi cerebro", "Para poder recordarte"][step]).font(.title.bold())
                        Text(["Llevo tu escuela, tu día y tu dinero. Primero dime quién eres.",
                              "Con una clave gratis de Google entiendo lo que me pides y te doy clases. Puedes hacerlo después en Ajustes.",
                              "Te aviso de clases, entregas, gym y hora de dormir."][step]).font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
                    }.frame(maxWidth: .infinity)
                }.bareRow()
                switch step {
                case 0:
                    Section {
                        TextField("Tu nombre", text: $profile.name).textContentType(.givenName)
                        TextField("Cómo te digo (señor, jefa, tu apodo…)", text: $profile.treatment)
                        TextField("Qué estudias", text: $profile.career)
                        TextField("Tu escuela (opcional)", text: $profile.school)
                    }.row()
                    Section {
                        Toggle("Estoy de vacaciones", isOn: $vacation)
                        if vacation { DatePicker("Regreso a clases", selection: $back, in: Calendar.current.adding(days: 1, to: Date())..., displayedComponents: .date) }
                    }.row()
                case 1: BrainSection()
                default:
                    Section {
                        if notifications.status == .authorized { Label("Avisos activados", systemImage: "checkmark.circle.fill").foregroundStyle(Theme.green) }
                        else { Button("Activar avisos", systemImage: "bell.badge.fill") { Task { await notifications.request() } } }
                    } footer: { Text("Después: agrega tu horario en Escuela (puedes mandarme una foto), tus horas de gym en Mi día y tus metas en Dinero.") }.row()
                }
                Section {
                    Button { next() } label: { Text(step == 2 ? "Empezar" : "Continuar").font(.headline).frame(maxWidth: .infinity, minHeight: 36) }
                        .buttonStyle(.borderedProminent).foregroundStyle(Theme.bg).disabled(step == 0 && profile.name.trimmed.isEmpty)
                }.bareRow()
            }
            .jarvisList()
            .scrollDismissesKeyboard(.interactively)
            .toolbar { if step > 0 { ToolbarItem(placement: .topBarLeading) { Button("Atrás") { withAnimation { step -= 1 } } } } }
        }
    }

    private func next() {
        if step == 0 {
            profile.vacationUntil = vacation ? back : nil
            store.data.profile = profile
        }
        if step < 2 { withAnimation { step += 1 } } else { store.data.profile.onboarded = true }
    }
}
