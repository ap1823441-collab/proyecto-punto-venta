#!/usr/bin/env bash
# Explica por qué la app no muestra su pantalla: foto, ventana activa, registro propio y pila del hilo principal.
P=mx.palomina.pos
echo "== ventana"; adb shell dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' ; adb shell dumpsys activity activities | grep -E 'mResumed|topResumed' | head -5
echo "== carga"; adb shell cat /proc/loadavg; adb shell uiautomator dump /sdcard/d.xml; adb shell cat /sdcard/d.xml | head -c 1500; echo
PID=$(adb shell pidof $P | tr -d '\r')
echo "== registro de la app $PID"; adb logcat -d --pid="${PID:-1}" | tail -70 | cut -c1-260
adb root > /dev/null; sleep 3; adb wait-for-device
echo "== hilo principal"; adb shell debuggerd -b "$PID" 2>&1 | grep -A30 'sysTid='"$PID" | head -40
adb exec-out screencap -p | base64 -w 3000 | sed 's/^/IMGD /'
