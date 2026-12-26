#!/usr/bin/env bash
# Crea el proyecto de Android y le agrega la impresión, el ícono y el número de versión.
set -euo pipefail
npx cap add android
A=android-app/app/src/main
cp android/MainActivity.java android/ImpresoraPlugin.java android/SelectorArchivos.java "$A/java/mx/palomina/pos/"
for d in "$A"/res/mipmap-*dpi; do cp recursos/icon-chico.png "$d/ic_launcher.png"; cp recursos/icon-chico.png "$d/ic_launcher_round.png"; cp recursos/icon-frente.png "$d/ic_launcher_foreground.png"; done
# Permisos de impresoras, cámara para escanear y visibilidad de WhatsApp (Android 11 o superior la exige).
python3 - "$A/AndroidManifest.xml" <<'P'
import sys
f = sys.argv[1]; s = open(f).read()
s = s.replace('</manifest>', """
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.bluetooth" android:required="false" />
    <uses-feature android:name="android.hardware.usb.host" android:required="false" />
    <queries>
        <package android:name="com.whatsapp" />
        <package android:name="com.whatsapp.w4b" />
        <intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent>
    </queries>
</manifest>""")
open(f, 'w').write(s)
P
# Pantalla de arranque y fondo del ícono con el color de la marca.
python3 - "$A/res/values" <<'P'
import sys, os, re
d = sys.argv[1]; f = d + '/styles.xml'; s = open(f).read()
s, n = re.subn(r'(<style name="AppTheme.NoActionBarLaunch"[^>]*>)', r'\1\n        <item name="windowSplashScreenBackground">#0B1F46</item>', s)
s, k = re.subn(r'(<style name="AppTheme[^"]*"[^>]*[^/]>)', r'\1\n        <item name="android:windowBackground">@color/fondo_marca</item>', s)
s = s.replace('</resources>', '    <color name="fondo_marca">#0B1F46</color>\n</resources>')
assert n == 1 and k >= 2, (n, k); print(s); open(f, 'w').write(s)
f = d + '/ic_launcher_background.xml'
if os.path.exists(f): s = re.sub(r'#[0-9A-Fa-f]{6,8}', '#0B3FB8', open(f).read()); open(f, 'w').write(s)
P
sed -i -E "s/versionCode [0-9]+/versionCode ${1:-1}/; s/versionName \"[^\"]*\"/versionName \"1.7.${1:-1}\"/" android-app/app/build.gradle
npx cap sync android
