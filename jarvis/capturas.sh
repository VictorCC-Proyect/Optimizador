#!/bin/bash
# Abre Jarvis en el simulador con datos de ejemplo y toma una captura de cada pantalla.
# Uso: ./capturas.sh ruta/a/Jarvis.app carpeta-de-salida
set -euo pipefail
APP="$1"; OUT="$2"; ID=com.victorcc.jarvis
mkdir -p "$OUT"
RUNTIME=$(xcrun simctl list runtimes ios -j | python3 -c 'import json,sys; r=[x for x in json.load(sys.stdin)["runtimes"] if x["isAvailable"]]; print(max(r,key=lambda x:[int(n) for n in x["version"].split(".")])["identifier"])')
SIM=$(xcrun simctl create jarvis-capturas com.apple.CoreSimulator.SimDeviceType.iPhone-14-Pro-Max "$RUNTIME")
trap 'xcrun simctl delete "$SIM" || true' EXIT
echo "Simulador: $RUNTIME"
xcrun simctl bootstatus "$SIM" -b >/dev/null
xcrun simctl status_bar "$SIM" override --time "9:41" --batteryState charged --batteryLevel 100 --cellularBars 4 || true
xcrun simctl ui "$SIM" appearance dark
xcrun simctl install "$SIM" "$APP"

shot() { # nombre, espera, argumentos…
  local name="$1" wait="$2"; shift 2
  xcrun simctl terminate "$SIM" "$ID" >/dev/null 2>&1 || true
  xcrun simctl launch "$SIM" "$ID" "$@" >/dev/null
  sleep "$wait"
  # Primero todo a una variable: con `grep -q` directo, el corte de la tubería parecía una caída.
  local running; running=$(xcrun simctl spawn "$SIM" launchctl list)
  if ! grep -q "$ID" <<<"$running"; then echo "::error::La app se cerró en la pantalla $name"; FAILED=1; fi
  xcrun simctl io "$SIM" screenshot --type=png "$OUT/$name.png" >/dev/null 2>&1
}
FAILED=0
shot 00-bienvenida 8
for s in jarvis horario tareas temas maestro dia gym sueno habitos dinero movimientos metas ajustes clase clase-viva clase-ejemplo clase-pregunta clase-tabla clase-ciclo quiz tarjetas enfoque materia editar-tarea editar-meta foto; do
  shot "$s" 4 -demo -screen "$s"
done
for s in horario temas dia gym sueno dinero; do
  shot "$s-abajo" 4 -demo -screen "$s" -abajo
done
# La clase de verdad, con voz: a los 5 s apenas empieza y a los 22 s ya debe haber avanzado sola.
shot clase-real-1 5 -demo -screen clase-real
shot clase-real-2 22 -demo -screen clase-real
shot clase-real-3 38 -demo -screen clase-real
shot clase-real-4 65 -demo -screen clase-real
exit $FAILED
