#!/usr/bin/env bash
# Arma el receptor de prueba sin Gradle.
set -euo pipefail
cd "$(dirname "$0")"; T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); P=$(ls -d "$ANDROID_HOME"/platforms/android-3[4-9]* | sort -V | tail -1)/android.jar; S=/tmp/receptor; rm -rf $S; mkdir -p $S/c
javac -source 11 -target 11 -nowarn -classpath "$P" -d $S/c Receptor.java
"$T/d8" --lib "$P" --min-api 24 --output $S $(find $S/c -name '*.class')
"$T/aapt2" link -I "$P" --manifest AndroidManifest.xml -o $S/r.apk
(cd $S && zip -q r.apk classes.dex)
"$T/zipalign" -f 4 $S/r.apk $S/a.apk
keytool -genkeypair -keystore $S/k.p12 -storetype PKCS12 -storepass prueba -alias p -keyalg RSA -keysize 2048 -validity 5 -dname CN=Prueba
"$T/apksigner" sign --ks $S/k.p12 --ks-pass pass:prueba --out /tmp/receptor.apk $S/a.apk
