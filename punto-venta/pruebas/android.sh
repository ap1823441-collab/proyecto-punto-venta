#!/usr/bin/env bash
# Instala el APK en un Android virtual, lo abre y comprueba que la pantalla de entrada aparezca.
set -euo pipefail
P=mx.palomina.pos; mkdir -p prueba
adb install -r "$1"
adb logcat -c
adb shell am start -W -n "$P/.MainActivity"
OK=no
for i in $(seq 1 20); do
  sleep 3
  adb shell uiautomator dump /sdcard/v.xml > /dev/null 2>&1 || true
  adb shell cat /sdcard/v.xml > prueba/pantalla.xml 2>/dev/null || true
  # El inicio del teléfono virtual a veces se traba y su aviso tapa la app: se toca «Wait».
  if grep -q "isn&apos;t responding\|isn't responding" prueba/pantalla.xml; then adb shell input tap $(python3 -c "import re;m=re.search(r'text=\"Wait\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',open('prueba/pantalla.xml').read());print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2)") || true; continue; fi
  if grep -q "Usar solo en este equipo" prueba/pantalla.xml; then OK=si; break; fi
done
adb exec-out screencap -p > prueba/pantalla.png
[ "$OK" = si ] || bash "$(dirname "$0")/diagnostico.sh"
adb logcat -d > prueba/registro.txt
adb shell pidof "$P" || { echo "::error::La app se cerró sola"; grep -A25 'FATAL EXCEPTION' prueba/registro.txt; exit 1; }
[ "$OK" = si ] || { echo "::error::No apareció la pantalla de entrada"; grep -iE 'capacitor|chromium' prueba/registro.txt | tail -40; exit 1; }
echo "Instalada, abierta y mostrando la pantalla de entrada."
