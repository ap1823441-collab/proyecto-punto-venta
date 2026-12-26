# Firma y publicación del APK

## Qué estuvo expuesto

- La contraseña del almacén de firma estuvo escrita en `.github/workflows/generar-apk.yml`, en un repositorio público, desde el 21 de diciembre de 2026. Sigue visible en el historial, por lo que se considera pública para siempre.
- La llave privada no se encontró en ninguna rama, en el historial ni en los ZIP que se subieron. Vive en el secreto `LLAVE_ANDROID`. Sin ella, la contraseña sola no permite firmar.

## Qué hacer

1. **Cambiar la contraseña del almacén.** La llave sigue siendo la misma, así que las actualizaciones siguen funcionando.
2. **No crear una llave de firma nueva** mientras la actual no se haya filtrado. Android rechazaría la actualización y habría que desinstalar la app, lo que borra los datos guardados solo en el equipo.

En una computadora con Java, en la carpeta donde está tu archivo `.p12`:

```
cp llave.p12 llave-nueva.p12
keytool -storepasswd -keystore llave-nueva.p12 -storetype PKCS12
keytool -list -keystore llave-nueva.p12 -storetype PKCS12
base64 -w0 llave-nueva.p12 > llave-base64.txt
```

Pide la contraseña anterior y dos veces la nueva. En Mac, el último comando es `base64 -i llave-nueva.p12 -o llave-base64.txt`.

En GitHub, **Settings > Secrets and variables > Actions**:

- `LLAVE_ANDROID`: el contenido de `llave-base64.txt`.
- `CLAVE_ANDROID`: la contraseña nueva.

Borra `llave-base64.txt` y guarda `llave-nueva.p12` y su contraseña en lugares distintos, fuera del repositorio y del chat. Si se pierde la llave no se podrá actualizar la app instalada.

## Cómo se publica

- Solo `main` recibe la llave real y solo `main` crea una versión pública.
- Las ramas `claude/**` compilan y se prueban con una llave temporal que se borra.
- Si en `main` falta `CLAVE_ANDROID`, la compilación se detiene y no publica nada.
