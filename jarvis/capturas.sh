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
  if ! xcrun simctl spawn "$SIM" launchctl list | grep -q "$ID"; then echo "::error::La app se cerró en la pantalla $name"; FAILED=1; fi
  xcrun simctl io "$SIM" screenshot --type=png "$OUT/$name.png" >/dev/null 2>&1
}
FAILED=0
shot 00-bienvenida 8
for s in jarvis horario tareas temas maestro dia gym sueno habitos dinero movimientos metas ajustes; do
  shot "$s" 4 -demo -screen "$s"
done
exit $FAILED
