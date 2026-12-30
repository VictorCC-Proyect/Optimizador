# 🔵 Jarvis para iPhone

Asistente personal con voz para la escuela, el día a día y el dinero. App nativa (SwiftUI) pensada para el **iPhone 14 Pro Max**; funciona en cualquier iPhone con iOS 17 o superior.

| Pestaña | Qué hace |
|---|---|
| 🔵 **Jarvis** | Háblale o escríbele: agrega tareas, clases, gastos, metas y recordatorios, y te dice qué tienes hoy. Muestra lo que hizo y puedes deshacerlo |
| 🎓 **Escuela** | **Horario** semanal (a mano o leyendo una foto), **Tareas** con recordatorios, faltas y calificaciones («¿cuánto necesito para pasar?»), **Temas** vistos con repasos y tarjetas, y **Maestro IA** que da la clase en vivo (explica con su voz mientras escribe en un pizarrón, y puedes interrumpirlo para pedir otro ejemplo, que lo explique distinto o lo que necesites), contesta por escrito, hace quizzes y lee fotos del pizarrón o PDF |
| 📅 **Mi día** | Línea del día, huecos libres y choques de horario, **Gym** con racha, **Sueño** (a qué hora dormir según tu primera clase), **Hábitos** y modo enfoque |
| 💵 **Dinero** | Disponible y ahorrado, ingresos y pagos fijos, gastos por categoría y **Metas** con cuánto apartar en cada pago |

## Instalar desde Windows (gratis)

Es igual que con el Optimizador; si ya tienes Sideloadly, empieza en el paso 1.

1. **Descarga la app**: GitHub › **Actions** › *Compilar Jarvis (iPhone)* › última ejecución con ✅ › artefacto **Jarvis-iPhone**. Descomprímelo y queda `Jarvis.ipa`.
2. Conecta el iPhone por cable, abre **Sideloadly**, arrastra `Jarvis.ipa`, usa el **mismo Apple ID** de siempre y pulsa **Start**.
3. Si el iPhone lo pide: **Ajustes › General › VPN y gestión de dispositivos** › tu correo › **Confiar**.

¿Primera vez con Sideloadly? Los pasos completos están en [`ios/README.md`](../ios/README.md#cómo-instalarla-desde-windows-gratis).

> Con una cuenta de Apple gratuita la app funciona **7 días** y solo puedes tener 3 apps instaladas así. Para renovarla vuelve a pulsar Start en Sideloadly **sin borrar la app**: tus datos se quedan. Si la borras, se borran; comparte un respaldo desde Ajustes de vez en cuando.

## Conectar el cerebro de IA (gratis)

1. En Jarvis abre **Ajustes › Cerebro de IA › Crear mi clave gratis en Google**.
2. Entra con tu cuenta de Google, toca **Create API key** y cópiala. No actives la facturación.
3. Pégala en Jarvis y toca **Guardar y probar**.

La clave se guarda en el Llavero del iPhone. **No la subas a GitHub ni la mandes por chat.** Sin clave siguen funcionando el horario, tareas, avisos, gym, sueño, dinero y las preguntas básicas.

Jarvis elige solo el modelo gratis más reciente y, si uno se queda sin cuota, usa el siguiente.

## Hablarle desde fuera de la app

- «Oye Siri, **habla con Jarvis**», «Oye Siri, **qué tengo hoy en Jarvis**».
- Dos golpecitos atrás del iPhone: **Ajustes › Accesibilidad › Tocar › Toque posterior** › atajo **Hablar**.

## Privacidad

- Los datos viven en el iPhone. Cada día se guarda una copia en **Archivos › En mi iPhone › Jarvis**.
- A Gemini se envía lo que escribes o dictas, tu horario, tareas y temas (para poder contestarte) y las fotos o PDF que adjuntes. En el plan gratis Google puede usar ese contenido para mejorar sus productos.
- Los montos de dinero **no** se envían, salvo que lo actives en Ajustes.
- La IA solo puede agregar o cambiar cosas; no existe ninguna función para borrar.

## Para desarrollar

```
Sources/Core       lógica sin interfaz: agenda, sueño, dinero, avisos, acciones de la IA (probada con `swift test`)
Sources/Services   guardado, Gemini, voz, notificaciones, calendario, alarmas, Siri
Sources/UI         pantallas
```

GitHub Actions corre las pruebas y compila `Jarvis.ipa` sin firmar. Con `[capturas]` en el mensaje del commit, o al ejecutarlo a mano, también fotografía cada pantalla en el simulador (artefacto **Jarvis-capturas**). En una Mac: `brew install xcodegen && cd jarvis && xcodegen generate && open Jarvis.xcodeproj`.
