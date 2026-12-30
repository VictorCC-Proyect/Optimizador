#!/bin/bash
# Abre Alebria en el simulador y toma una captura de varias pantallas.
# Uso: ./capturas.sh ruta/a/Alebria.app carpeta-de-salida
set -euo pipefail
APP="$1"; OUT="$2"; ID=com.victorcc.alebria
mkdir -p "$OUT"
RUNTIME=$(xcrun simctl list runtimes ios -j | python3 -c 'import json,sys; r=[x for x in json.load(sys.stdin)["runtimes"] if x["isAvailable"]]; print(max(r,key=lambda x:[int(n) for n in x["version"].split(".")])["identifier"])')
SIM=$(xcrun simctl create alebria-capturas com.apple.CoreSimulator.SimDeviceType.iPhone-14-Pro-Max "$RUNTIME")
trap 'xcrun simctl delete "$SIM" || true' EXIT
echo "Simulador: $RUNTIME"
xcrun simctl bootstatus "$SIM" -b >/dev/null
xcrun simctl install "$SIM" "$APP"
FAILED=0
shot() { # nombre, pantalla, segundos de cada foto…
  local name="$1" pantalla="$2"; shift 2
  xcrun simctl terminate "$SIM" "$ID" >/dev/null 2>&1 || true
  xcrun simctl launch "$SIM" "$ID" -pantalla "$pantalla" >/dev/null
  local i=0
  for s in "$@"; do
    sleep "$s"; i=$((i + 1))
    xcrun simctl io "$SIM" screenshot --type=png "$OUT/$name-$i.png" >/dev/null 2>&1
  done
  local running; running=$(xcrun simctl spawn "$SIM" launchctl list)
  if ! grep -q "$ID" <<<"$running"; then echo "::error::La app se cerró en $name"; FAILED=1; fi
}
shot menu "" 25 15
for j in ${JUEGOS:-color}; do shot "$j" "demo=$j" 30 25; done
exit $FAILED
