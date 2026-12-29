import Foundation

// MARK: - Opciones

enum Subject: String, CaseIterable, Identifiable {
    case retrato, selfie, grupo, comida, paisaje, ciudad, mascota, accion, gym, macro, noche, documento, concierto, video
    var id: Self { self }

    var title: String {
        switch self {
        case .retrato: return "Retrato"
        case .selfie: return "Selfie"
        case .grupo: return "Grupo"
        case .comida: return "Comida"
        case .paisaje: return "Paisaje"
        case .ciudad: return "Ciudad / edificios"
        case .mascota: return "Mascota"
        case .accion: return "Movimiento / deporte"
        case .gym: return "Gym / progreso físico"
        case .macro: return "Detalles (macro)"
        case .noche: return "Cielo / noche"
        case .documento: return "Documentos / apuntes"
        case .concierto: return "Concierto / evento"
        case .video: return "Video"
        }
    }

    var icon: String {
        switch self {
        case .retrato: return "person.crop.square"
        case .selfie: return "person.crop.circle"
        case .grupo: return "person.3"
        case .comida: return "fork.knife"
        case .paisaje: return "mountain.2"
        case .ciudad: return "building.2"
        case .mascota: return "pawprint"
        case .accion: return "figure.run"
        case .gym: return "dumbbell"
        case .macro: return "leaf"
        case .noche: return "moon.stars"
        case .documento: return "doc.text.viewfinder"
        case .concierto: return "music.mic"
        case .video: return "video"
        }
    }
}

enum Place: String, CaseIterable, Identifiable {
    case exterior, ventana, interior, playa, nieve, evento, gimnasio, restaurante
    var id: Self { self }

    var title: String {
        switch self {
        case .exterior: return "Exterior"
        case .ventana: return "Interior con ventana"
        case .interior: return "Interior (focos)"
        case .playa: return "Playa / agua"
        case .nieve: return "Montaña / nieve"
        case .evento: return "Fiesta / concierto"
        case .gimnasio: return "Gimnasio"
        case .restaurante: return "Restaurante / café"
        }
    }

    var icon: String {
        switch self {
        case .exterior: return "tree"
        case .ventana: return "window.vertical.closed"
        case .interior: return "lightbulb"
        case .playa: return "beach.umbrella"
        case .nieve: return "snowflake"
        case .evento: return "music.note"
        case .gimnasio: return "dumbbell"
        case .restaurante: return "cup.and.saucer"
        }
    }

    var isIndoor: Bool { [.ventana, .interior, .evento, .gimnasio, .restaurante].contains(self) }
}

enum Moment: String, CaseIterable, Identifiable {
    case amanecer, manana, mediodia, tarde, atardecer, horaAzul, noche
    var id: Self { self }

    var title: String {
        switch self {
        case .amanecer: return "Hora dorada (mañana)"
        case .manana: return "Mañana"
        case .mediodia: return "Mediodía"
        case .tarde: return "Tarde"
        case .atardecer: return "Hora dorada (atardecer)"
        case .horaAzul: return "Hora azul"
        case .noche: return "Noche"
        }
    }

    var icon: String {
        switch self {
        case .amanecer: return "sunrise"
        case .manana: return "sun.min"
        case .mediodia: return "sun.max"
        case .tarde: return "sun.min"
        case .atardecer: return "sunset"
        case .horaAzul: return "moon.haze"
        case .noche: return "moon"
        }
    }

    var isDark: Bool { self == .noche || self == .horaAzul }

    static func from(elevation: Double, rising: Bool) -> Moment {
        switch elevation {
        case ..<(-6): return .noche
        case ..<0: return .horaAzul
        case ..<8: return rising ? .amanecer : .atardecer
        case ..<40: return rising ? .manana : .tarde
        default: return .mediodia
        }
    }
}

enum Light: String, CaseIterable, Identifiable {
    case solFuerte, dorada, nublado, sombra, contraluz, ventana, calida, poca, neon
    var id: Self { self }

    var title: String {
        switch self {
        case .solFuerte: return "Sol directo"
        case .dorada: return "Luz dorada"
        case .nublado: return "Nublado / suave"
        case .sombra: return "Sombra"
        case .contraluz: return "Contraluz"
        case .ventana: return "Luz de ventana"
        case .calida: return "Focos / luz amarilla"
        case .poca: return "Poca luz"
        case .neon: return "Neón / luces de colores"
        }
    }

    var icon: String {
        switch self {
        case .solFuerte: return "sun.max.fill"
        case .dorada: return "sun.horizon"
        case .nublado: return "cloud"
        case .sombra: return "circle.lefthalf.filled"
        case .contraluz: return "person.and.background.dotted"
        case .ventana: return "window.vertical.open"
        case .calida: return "lightbulb.max"
        case .poca: return "moon"
        case .neon: return "sparkles"
        }
    }

    var isLow: Bool { self == .poca || self == .neon }
}

enum Weather: String, CaseIterable, Identifiable {
    case despejado, nublado, lluvia, niebla, nieve, viento, calor
    var id: Self { self }

    var title: String {
        switch self {
        case .despejado: return "Despejado"
        case .nublado: return "Nublado"
        case .lluvia: return "Lluvia"
        case .niebla: return "Niebla"
        case .nieve: return "Nieve / frío"
        case .viento: return "Viento"
        case .calor: return "Mucho calor"
        }
    }

    var icon: String {
        switch self {
        case .despejado: return "sun.max"
        case .nublado: return "cloud"
        case .lluvia: return "cloud.rain"
        case .niebla: return "cloud.fog"
        case .nieve: return "snowflake"
        case .viento: return "wind"
        case .calor: return "thermometer.sun"
        }
    }

    static func from(_ w: WeatherNow) -> Weather {
        switch w.code {
        case 45, 48: return .niebla
        case 51...67, 80...82, 95...99: return .lluvia
        case 71...77, 85, 86: return .nieve
        default: break
        }
        if w.wind > 35 { return .viento }
        if w.code == 3 || w.cloudCover > 70 { return .nublado }
        if w.temperature >= 33 { return .calor }
        return .despejado
    }
}

/// Luz probable según momento, clima y lugar (el usuario puede cambiarla).
func inferLight(moment: Moment, weather: Weather, place: Place) -> Light {
    if place == .evento { return moment.isDark ? .neon : .calida }
    if place == .ventana { return moment.isDark ? .calida : .ventana }
    if place.isIndoor { return .calida }
    if moment.isDark { return .poca }
    if [.nublado, .lluvia, .niebla, .nieve].contains(weather) { return .nublado }
    if moment == .amanecer || moment == .atardecer { return .dorada }
    return .solFuerte
}

// MARK: - Consejos

struct AdviceItem: Identifiable {
    let id = UUID()
    let icon: String
    let title: String
    let value: String
    let detail: String
}

struct Advice {
    var lens: AdviceItem
    var mode: AdviceItem
    var settings: [AdviceItem]
    var composition: [String]
    var avoid: [String]
    var extra: [String]
}

/// Motor de reglas con lo que sabe hacer la cámara del iPhone 14 Pro Max:
/// principal 48 MP f/1.78 (1x y 2x), ultra gran angular 12 MP f/2.2 con macro (0.5x),
/// teleobjetivo 12 MP f/2.8 (3x), frontal 12 MP con autoenfoque, Photonic Engine,
/// modo Noche, ProRAW 48 MP, modo Cinematográfico 4K, modo Acción y ProRes.
enum CameraAdvisor {
    static func advice(subject: Subject, place: Place, moment: Moment, light: Light, weather: Weather) -> Advice {
        let low = light.isLow || (moment.isDark && !place.isIndoor)
        var settings: [AdviceItem] = []
        var composition: [String] = []
        var avoid: [String] = []
        var extra: [String] = []

        // ---------- Lente y modo por tema ----------
        var lens: AdviceItem
        var mode: AdviceItem
        switch subject {
        case .retrato:
            lens = low
                ? AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x",
                             detail: "Con poca luz usa 1x: es el sensor más grande y luminoso (f/1.78). El 3x necesita mucha más luz.")
                : AdviceItem(icon: "camera.aperture", title: "Lente", value: "2x (o 3x)",
                             detail: "El 2x (48 mm) favorece la cara sin deformarla. El 3x (77 mm) desenfoca más el fondo si tienes espacio para alejarte 2-3 m.")
            mode = AdviceItem(icon: "person.crop.square", title: "Modo", value: "Retrato",
                              detail: "Ajusta el desenfoque con el botón ƒ (f/2.8 a f/4 se ve natural). Puedes cambiar el enfoque y el desenfoque después en Fotos › Editar.")
            composition += ["Ojos en el tercio superior del encuadre (activa la cuadrícula).",
                            "Deja más espacio hacia donde mira la persona.",
                            "Fondo simple y lejos de la persona: así se desenfoca mejor."]
            avoid.append("No cortes a la persona en las articulaciones (rodillas, codos, muñecas).")
        case .selfie:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "Frontal (amplía con ↔︎)",
                              detail: "La frontal del 14 Pro tiene autoenfoque. Toca las flechas para abrir el encuadre en selfies de grupo.")
            mode = AdviceItem(icon: "person.crop.circle", title: "Modo", value: low ? "Foto (modo Noche)" : "Retrato",
                              detail: low ? "Con poca luz el Retrato pierde calidad: usa Foto y deja que se active el modo Noche."
                                          : "El modo Retrato desenfoca el fondo también en la cámara frontal.")
            composition += ["Sostén el iPhone un poco por encima de los ojos, brazo extendido.",
                            "La luz debe venir de frente o de lado, nunca de atrás."]
            settings.append(AdviceItem(icon: "arrow.left.and.right.righttriangle.left.righttriangle.right", title: "Espejo cámara frontal", value: "Activado",
                                       detail: "Ajustes › Cámara › Espejo cámara frontal: la foto sale como te ves en pantalla."))
        case .grupo:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x (0.5x si no caben)",
                              detail: "Usa 0.5x solo si no hay espacio: deforma a las personas de los bordes.")
            mode = AdviceItem(icon: "person.3", title: "Modo", value: "Foto + Live Photo",
                              detail: "Con Live Photo puedes elegir después el instante en que todos tienen los ojos abiertos (Editar › Live › Foto clave).")
            settings.append(AdviceItem(icon: "timer", title: "Temporizador", value: "3 s o 10 s",
                                       detail: "En los controles de la cámara: el iPhone toma una ráfaga de 10 fotos al terminar la cuenta."))
            composition.append("Pon a todos a la misma distancia del iPhone para que nadie salga borroso.")
        case .comida:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x o 2x",
                              detail: "Desde arriba (90°) para platos planos y bowls; a 45° para hamburguesas, pasteles o bebidas.")
            mode = AdviceItem(icon: "fork.knife", title: "Modo", value: "Foto",
                              detail: "Si te acercas mucho, el iPhone cambia solo a macro (aparece una flor amarilla).")
            settings.append(AdviceItem(icon: "camera.filters", title: "Estilo fotográfico", value: "Cálido o Vibrante",
                                       detail: "Desliza hacia arriba en el visor › ícono de estilos. Hace la comida más apetitosa."))
            composition += ["Luz de ventana de lado o desde atrás del plato: resalta texturas y brillo.",
                            "Limpia las orillas del plato y quita objetos que distraigan.",
                            "Para tus recetas de nutrición: mismo fondo y ángulo en todas da un look profesional."]
            avoid.append("No uses el flash: aplana la comida y crea brillos feos.")
        case .paisaje:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "0.5x, 1x o 3x",
                              detail: "0.5x para amplitud, 1x a 48 MP para máximo detalle, 3x para \"acercar\" montañas y comprimir capas.")
            mode = AdviceItem(icon: "mountain.2", title: "Modo", value: "Foto (o Pano)",
                              detail: "Para vistas muy anchas usa Pano y gira despacio siguiendo la flecha.")
            composition += ["Horizonte en el tercio superior o inferior, nunca a la mitad.",
                            "Incluye algo en primer plano (una roca, una persona) para dar profundidad."]
        case .ciudad:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "0.5x o 1x",
                              detail: "0.5x para edificios completos. Activa Ajustes › Cámara › Corrección de lente para que no se curven.")
            mode = AdviceItem(icon: "building.2", title: "Modo", value: low ? "Foto (modo Noche)" : "Foto",
                              detail: low ? "De noche apoya el iPhone en algo firme y deja que el modo Noche dure 3-10 s." : "Busca líneas que guíen la mirada (calles, puentes).")
            composition.append("Mantén las líneas verticales rectas: usa el nivel (Ajustes › Cámara › Nivel).")
        case .mascota:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: low ? "1x" : "2x",
                              detail: "Bájate a la altura de sus ojos. Con poca luz usa 1x para fotos más nítidas.")
            mode = AdviceItem(icon: "pawprint", title: "Modo", value: "Ráfaga o Live Photo",
                              detail: "Ráfaga: desliza el botón del obturador hacia la izquierda (o actívalo en Ajustes › Cámara › Usar subir volumen para ráfaga).")
            settings.append(AdviceItem(icon: "bolt", title: "Prioridad", value: "Captura más rápida",
                                       detail: "Ajustes › Cámara › Priorizar captura más rápida: no se pierde el momento."))
            composition.append("Enfoca en los ojos (toca sobre ellos). Haz un ruido para que mire a la cámara.")
        case .accion:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x",
                              detail: "El sensor principal capta más luz y congela mejor el movimiento que el 3x.")
            mode = AdviceItem(icon: "figure.run", title: "Modo", value: "Ráfaga (foto) / Modo Acción (video)",
                              detail: "Para video en movimiento activa el Modo Acción (ícono de persona corriendo): estabiliza como un gimbal.")
            composition.append("Deja espacio delante del sujeto en la dirección del movimiento.")
            if low { avoid.append("Con poca luz las fotos en movimiento salen movidas: busca más luz o graba video.") }
        case .gym:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x (nunca 0.5x)",
                              detail: "El 0.5x deforma el cuerpo y cambia proporciones. Para fotos de progreso usa 1x a unos 2 m, con el iPhone a la altura del pecho.")
            mode = AdviceItem(icon: "dumbbell", title: "Modo", value: "Foto + temporizador 10 s",
                              detail: "Apoya el iPhone en un tripié o en un banco y usa el temporizador para posar sin prisa.")
            composition += ["Fotos de progreso: mismo lugar, misma hora, misma luz y misma pose cada vez (frente, perfil, espalda). Así se nota el cambio real.",
                            "Luz de lado a 45° marca más la definición muscular; luz de frente la aplana.",
                            "Para revisar tu técnica graba video en cámara lenta (1080p a 240 fps) de lado."]
            avoid.append("Evita las luces del techo justo encima: hacen sombras en los ojos y abdomen.")
        case .macro:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "0.5x macro automático",
                              detail: "Acércate hasta 2 cm: el iPhone cambia solo al ultra gran angular (flor amarilla). Si no quieres el cambio, toca la flor.")
            mode = AdviceItem(icon: "leaf", title: "Modo", value: "Foto (macro)",
                              detail: "También funciona en video para texturas y comida en movimiento.")
            settings.append(AdviceItem(icon: "camera.macro", title: "Control de macro", value: "Activado",
                                       detail: "Ajustes › Cámara › Control de macro: muestra la flor para elegir cuándo usar macro."))
            composition.append("Truco: con el 3x desde 15-20 cm consigues un macro con fondo más desenfocado.")
            avoid.append("No tapes tu propia luz: con el iPhone tan cerca es fácil hacer sombra.")
        case .noche:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x",
                              detail: "El 1x (f/1.78) es el más luminoso. El 0.5x y el 3x pierden mucha calidad de noche.")
            mode = AdviceItem(icon: "moon.stars", title: "Modo", value: "Noche (automático)",
                              detail: "Cuando aparece el ícono amarillo de la luna, tócalo y sube el tiempo. Con el iPhone apoyado puede llegar a 30 s y captar estrellas.")
            composition.append("Incluye una silueta (árbol, edificio) para que el cielo tenga contexto.")
        case .documento:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x desde arriba",
                              detail: "Pon la hoja sobre una superficie oscura y el iPhone paralelo a ella.")
            mode = AdviceItem(icon: "doc.text.viewfinder", title: "Mejor herramienta", value: "Notas › Escanear documentos",
                              detail: "Abre Notas › 📎 › Escanear documentos: endereza la hoja, quita sombras y crea un PDF ligero (ideal para tus apuntes de la escuela).")
            composition.append("Copia texto de una foto con Texto en vivo: mantén presionado sobre el texto en Fotos.")
            avoid.append("Evita tu propia sombra sobre la hoja: ponte de espaldas a la ventana o lámpara.")
        case .concierto:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "2x (3x si hay mucha luz)",
                              detail: "El zoom digital más allá de 3x se ve con mucho ruido en escenarios oscuros.")
            mode = AdviceItem(icon: "music.mic", title: "Modo", value: "Foto / Video 4K 30",
                              detail: "Mantén presionado sobre el artista para bloquear enfoque y exposición (BLOQUEO AE/AF).")
            avoid.append("No uses flash: no llega al escenario y molesta a los demás.")
        case .video:
            lens = AdviceItem(icon: "camera.aperture", title: "Lente", value: "1x",
                              detail: "Cambia de lente antes de grabar, no durante: cada lente tiene colores un poco distintos.")
            mode = AdviceItem(icon: "video", title: "Modo", value: low ? "Video 4K 30 fps" : "Video 4K 30 / Cinematográfico",
                              detail: "Cinematográfico (4K 30) enfoca a las personas y desenfoca el fondo. Modo Acción si caminas o corres.")
            settings.append(AdviceItem(icon: "film", title: "Grabar video", value: "4K a 30 fps",
                                       detail: "Ajustes › Cámara › Grabar video. 4K a 60 ocupa el doble; úsalo solo para movimiento rápido. ProRes solo si vas a editar profesional (1 min ≈ 6 GB)."))
            composition.append("Mueve el iPhone despacio y con los codos pegados al cuerpo.")
        }

        // ---------- Formato y resolución ----------
        let detailSubjects: [Subject] = [.paisaje, .ciudad, .comida, .macro, .documento]
        if subject == .video {
            // sin formato de foto
        } else if low {
            settings.append(AdviceItem(icon: "square.grid.3x3", title: "Resolución", value: "Normal (12 MP)",
                                       detail: "Con poca luz el iPhone une 4 píxeles en 1 para captar más luz; 48 MP no aporta y ocupa más."))
        } else if detailSubjects.contains(subject) {
            settings.append(AdviceItem(icon: "square.grid.4x3.fill", title: "Resolución", value: "HEIF Max 48 MP",
                                       detail: "Ajustes › Cámara › Formatos › Control de resolución, y toca \"HEIF Max\" en la cámara. Más detalle para recortar (≈5-10 MB por foto). Solo funciona en 1x."))
        }

        // ---------- Exposición ----------
        var ev = 0.0
        switch light {
        case .solFuerte, .dorada: ev -= 0.3
        case .nublado, .sombra: ev += 0.3
        case .contraluz: ev += 0.7
        case .neon: ev -= 0.7
        default: break
        }
        if weather == .niebla || weather == .nieve || place == .nieve { ev += 0.7 }
        if place == .playa { ev -= 0.3 }
        if subject == .concierto || place == .evento { ev = min(ev, -0.7) }
        ev = max(-2, min(2, (ev * 10).rounded() / 10))
        let evText = ev == 0 ? "Sin cambio (0)" : String(format: "%+.1f", ev)
        settings.append(AdviceItem(icon: "plusminus.circle", title: "Exposición", value: evText,
                                   detail: ev == 0 ? "La medición automática funciona bien en esta situación."
                                       : "Toca para enfocar y desliza el sol ☀︎ hacia \(ev > 0 ? "arriba" : "abajo"). Para que se quede fijo, abre los controles (desliza hacia arriba en el visor) › ±."))

        // ---------- Flash ----------
        let flash: (String, String)
        if light == .contraluz && !low && subject != .paisaje {
            flash = ("Activado", "Rellena de luz la cara de la persona que tiene el sol detrás.")
        } else if light == .solFuerte && [.retrato, .grupo, .selfie].contains(subject) {
            flash = ("Activado (relleno)", "Quita las sombras duras del sol de mediodía en ojos y nariz.")
        } else {
            flash = ("Apagado", low ? "El modo Noche da fotos mucho más naturales que el flash." : "La luz natural se ve mejor.")
        }
        if subject != .video {
            settings.append(AdviceItem(icon: "bolt.fill", title: "Flash", value: flash.0, detail: flash.1))
        }

        // ---------- Live Photo ----------
        if subject != .video {
            let wantsLive = [.grupo, .mascota].contains(subject)
            settings.append(AdviceItem(icon: "livephoto", title: "Live Photo", value: wantsLive ? "Activado" : "Desactivado",
                                       detail: wantsLive ? "Te deja elegir el mejor instante después."
                                           : "Ahorra espacio (cada Live guarda un video de 3 s) y evita fotos movidas."))
        }

        // ---------- Estilo fotográfico según luz ----------
        switch light {
        case .sombra, .nublado:
            if subject != .comida {
                settings.append(AdviceItem(icon: "camera.filters", title: "Estilo fotográfico", value: "Vibrante o Cálido",
                                           detail: "La luz nublada y la sombra se ven azuladas y apagadas; estos estilos lo compensan."))
            }
        case .solFuerte where subject == .paisaje || subject == .ciudad:
            settings.append(AdviceItem(icon: "camera.filters", title: "Estilo fotográfico", value: "Contraste intenso",
                                       detail: "Cielos más profundos y colores con fuerza."))
        case .calida:
            settings.append(AdviceItem(icon: "camera.filters", title: "Estilo fotográfico", value: "Frío o Estándar",
                                       detail: "Compensa el tono naranja de los focos amarillos."))
        default:
            break
        }

        if [.paisaje, .ciudad, .documento, .comida, .gym].contains(subject) {
            settings.append(AdviceItem(icon: "grid", title: "Cuadrícula y nivel", value: "Activados",
                                       detail: "Ajustes › Cámara › Cuadrícula y Nivel: fotos derechas y mejor compuestas."))
        }

        // ---------- Luz ----------
        switch light {
        case .solFuerte:
            composition.append("Sol de mediodía: busca sombra abierta (bajo un árbol o un techo) para fotos de personas.")
            avoid.append("Que la persona mire al sol: entrecierra los ojos.")
        case .dorada:
            composition.append("Luz perfecta: pon el sol de lado o detrás del sujeto para un borde dorado en el pelo.")
            extra.append("La hora dorada dura poco: toma muchas fotos ahora, la luz cambia cada pocos minutos.")
        case .nublado:
            composition.append("La luz nublada es suave: ideal para retratos y comida, sin sombras duras.")
            avoid.append("No incluyas mucho cielo blanco: se ve quemado y sin detalle.")
        case .sombra:
            composition.append("En la sombra, coloca a la persona mirando hacia la zona iluminada: los ojos brillan.")
        case .contraluz:
            composition.append("Toca sobre la cara para exponer a la persona. Si quieres una silueta, toca el cielo y baja la exposición.")
        case .ventana:
            composition.append("Coloca al sujeto a 45° de la ventana. Una hoja blanca del otro lado rebota luz y suaviza sombras.")
            avoid.append("Apaga las luces del techo: mezclar luz de ventana y focos da colores raros.")
        case .calida:
            composition.append("Acércate a la fuente de luz más fuerte; una lámpara de lado da más volumen.")
            if subject != .video { extra.append("Si el modo Noche se activa en interiores, quédate quieto hasta que termine la cuenta.") }
        case .poca:
            composition.append("Apoya el iPhone en algo firme (pared, mesa, mochila) o usa tripié: más tiempo de modo Noche = menos ruido.")
            avoid.append("No uses zoom digital de noche: amplifica el ruido.")
        case .neon:
            composition.append("Baja la exposición para que los colores del neón no se saturen.")
        }

        // ---------- Clima ----------
        switch weather {
        case .lluvia:
            composition.append("Aprovecha los reflejos en charcos y calles mojadas, sobre todo de noche.")
            avoid.append("Seca la lente con un paño suave: una gota vuelve borrosa toda la foto.")
        case .niebla:
            composition.append("La niebla simplifica el fondo: busca siluetas y figuras aisladas.")
        case .nieve:
            extra.append("El frío agota la batería rápido: guarda el iPhone en un bolsillo interior entre fotos.")
        case .viento:
            avoid.append("Con viento usa Ráfaga para fotos y Modo Acción para video.")
        case .calor:
            avoid.append("Con mucho calor el iPhone puede apagar el flash o detener videos 4K: no lo dejes al sol.")
            avoid.append("Limpia la lente: el sudor y la grasa del bolsillo hacen fotos lechosas.")
        case .despejado, .nublado:
            break
        }

        // ---------- Lugar ----------
        switch place {
        case .playa:
            avoid.append("Protege el iPhone de arena y agua salada (no está hecho para agua de mar). Enjuágalo con agua dulce si se moja.")
            composition.append("Mantén el horizonte recto con el nivel.")
        case .gimnasio where subject != .gym:
            composition.append("Selfie en el espejo: limpia el espejo, usa 1x, apaga el flash y sostén el iPhone a la altura del pecho.")
        case .restaurante:
            composition.append("Pide una mesa junto a la ventana. Si no hay, usa la linterna del celular de un amigo de lado, no el flash.")
        case .evento where subject != .concierto:
            composition.append("Mantén presionado sobre la persona para bloquear enfoque y exposición: las luces cambian sin parar.")
        default:
            break
        }

        if moment == .horaAzul && !place.isIndoor {
            extra.append("Hora azul: el cielo aún tiene color y las luces de la ciudad ya están encendidas. Ideal para ciudad y retratos con luces de fondo.")
        }
        if moment == .mediodia && !place.isIndoor && subject == .paisaje {
            extra.append("A mediodía los paisajes salen planos: si puedes, vuelve en la hora dorada.")
        }

        // Siempre útil
        extra.append("Limpia la lente con tu playera o un paño antes de cada sesión: es el truco más ignorado.")
        if subject != .video && subject != .documento {
            extra.append("Si vas a editar en Lightroom, activa ProRAW (Ajustes › Cámara › Formatos). Ojo: cada foto pesa ~75 MB.")
        }

        return Advice(lens: lens, mode: mode, settings: settings, composition: composition, avoid: avoid, extra: extra)
    }
}
