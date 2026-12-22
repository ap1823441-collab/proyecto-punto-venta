#!/usr/bin/env bash
# Crea el proyecto de Android y le agrega la impresión, el ícono y el número de versión.
set -euo pipefail
npx cap add android
A=android-app/app/src/main
cp android/MainActivity.java android/ImpresoraPlugin.java "$A/java/mx/palomina/pos/"
for d in "$A"/res/mipmap-*dpi; do cp recursos/icon-chico.png "$d/ic_launcher.png"; cp recursos/icon-chico.png "$d/ic_launcher_round.png"; cp recursos/icon-frente.png "$d/ic_launcher_foreground.png"; done
sed -i -E "s/versionCode [0-9]+/versionCode ${1:-1}/; s/versionName \"[^\"]*\"/versionName \"1.0.${1:-1}\"/" android-app/app/build.gradle
npx cap sync android
