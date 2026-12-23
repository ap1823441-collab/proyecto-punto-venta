#!/usr/bin/env bash
# Instala el APK en un Android virtual, lo abre y comprueba que la pantalla de entrada aparezca.
set -euo pipefail
P=mx.palomina.pos; mkdir -p prueba
adb install -r "$1"
adb shell settings put global hide_error_dialogs 1  # el inicio del teléfono virtual a veces se traba y su aviso tapa la app; los fallos propios se revisan en el registro
adb logcat -c
adb shell am start -W -n "$P/.MainActivity"
OK=no
for i in $(seq 1 20); do
  sleep 3
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1 || true
  adb shell uiautomator dump /sdcard/v.xml > /dev/null 2>&1 || true
  adb shell cat /sdcard/v.xml > prueba/pantalla.xml 2>/dev/null || true
  if grep -q "Usar solo en este equipo" prueba/pantalla.xml; then OK=si; break; fi
done
adb exec-out screencap -p > prueba/pantalla.png
[ "$OK" = si ] || bash "$(dirname "$0")/diagnostico.sh"
adb logcat -d > prueba/registro.txt
adb shell pidof "$P" || { echo "::error::La app se cerró sola"; grep -A25 'FATAL EXCEPTION' prueba/registro.txt; exit 1; }
[ "$OK" = si ] || { echo "::error::No apareció la pantalla de entrada"; grep -iE 'capacitor|chromium' prueba/registro.txt | tail -40; exit 1; }
echo "Instalada, abierta y mostrando la pantalla de entrada."
