# 📱 Optimizador para iPhone

App nativa (SwiftUI) pensada para el **iPhone 14 Pro Max**. Funciona en cualquier iPhone con iOS 17 o superior.

| Pestaña | Qué hace |
|---|---|
| ⚡ **Inicio** | Espacio usado y libre, y accesos a todo |
| 🗂 **Duplicadas** | Encuentra fotos repetidas o casi iguales (ráfagas, varias tomas, copias guardadas dos veces), **elige la mejor** por nitidez, luz y caras (ojos abiertos) y marca las demás para borrar |
| 💾 **Espacio** | Analiza fotos y videos: capturas de pantalla, videos grandes, videos 4K60/ProRes, ProRAW, ráfagas ocultas, cámara lenta y Live Photos, cuánto liberarías y botones para revisar y borrar. También tiene una lista de trucos para WhatsApp, Mensajes, apps, Safari y más |
| 📷 **Cámara** | Consejos y ajustes para el 14 Pro Max según **qué** fotografías, **dónde**, **la hora** (calcula la hora dorada/azul con la posición del sol), **la luz** y **el clima** (lo consulta solo) |

🔒 Las fotos se analizan **solo dentro del iPhone**; no se sube nada. Lo único que se consulta en internet es el clima (Open-Meteo).
🗑 Lo que borras va a **Eliminado recientemente** (30 días para recuperarlo).

## Cómo instalarla desde Windows (gratis)

Apple no deja instalar apps fuera de la App Store sin firmarlas. Con **Sideloadly** se firman con tu propia cuenta de Apple (gratis).

1. **Descarga la app**: GitHub › Actions › *Compilar app iPhone* › última ejecución › artefacto **Optimizador-iPhone**. Descomprímelo y queda `Optimizador.ipa`.
2. **Instala iTunes e iCloud para Windows** desde los enlaces de la web de Sideloadly (las versiones de la web de Apple, *no* las de Microsoft Store).
3. **Instala Sideloadly** desde https://sideloadly.io
4. Conecta el iPhone por cable, desbloquéalo y toca **Confiar en esta computadora**.
5. Abre Sideloadly, arrastra `Optimizador.ipa`, escribe tu Apple ID y pulsa **Start**. Te pedirá tu contraseña de Apple y el código de verificación.
6. En el iPhone:
   - **Ajustes › General › VPN y gestión de dispositivos** › tu correo › **Confiar**.
   - **Ajustes › Privacidad y seguridad › Modo de desarrollador** › actívalo y reinicia.
7. Abre **Optimizador** y da permiso de **Acceso total** a Fotos.

> Con una cuenta gratuita la app funciona **7 días**. Para renovarla, conecta el iPhone y vuelve a pulsar Start en Sideloadly (no se pierde nada), o activa en Sideloadly la renovación automática por Wi-Fi.

## Compilar

GitHub Actions (macOS) genera el proyecto con XcodeGen y compila `Optimizador.ipa` sin firmar cada vez que cambia algo en `ios/`. En una Mac: `brew install xcodegen && cd ios && xcodegen generate && open Optimizador.xcodeproj`.
