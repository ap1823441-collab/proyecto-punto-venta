# PALOMINA POS: guía de instalación

Haz los tres pasos una sola vez. Los nombres de los botones pueden cambiar un poco.

## 1. Crear la nube (Supabase)
1. Crea una cuenta gratis en supabase.com y un proyecto nuevo. Guarda la contraseña de la base.
2. Abre **SQL Editor**, pega todo el contenido de `servidor/instalar.sql` y toca **Run**.
3. En **Authentication > Sign In / Providers > Email**, apaga **Confirm email** y guarda.
4. En **Project Settings > API Keys**, copia la **Publishable key** (empieza con `sb_publishable_`). Copia también la dirección del proyecto (`https://....supabase.co`). Nunca uses la clave *secret*.

## 2. Crear el APK (GitHub)
1. En **Settings > Secrets and variables > Actions** crea el secreto `LLAVE_ANDROID` con el contenido de tu archivo de llave.
2. **Actions > Generar APK PALOMINA POS > Run workflow**. El APK firmado queda en **Releases**.

Guarda la llave en un lugar seguro y nunca la subas como archivo: sin ella no podrás actualizar la app.

## 3. Conectar
1. En la computadora: **Conectar varios equipos**, pega dirección y clave, y toca **Crear cuenta nueva > Administrador**.
2. Otro equipo tuyo: **Configuración > Negocio > Copiar código de conexión**, y entra con tu mismo correo.
3. Un usuario u otro administrador: **Configuración > Usuarios > Crear usuario o administrador**. Escribe nombre, correo, contraseña y permiso, y mándale el código que aparece. Si prefieres que elija su propia contraseña, usa **Invitar con código**.
4. Otro negocio: **Mis negocios > Crear otro negocio**. Sus datos quedan separados. Si quieres un servidor aparte, crea otro proyecto de Supabase y conéctalo con otra instalación.
5. Tus datos anteriores: **Configuración > Datos y respaldo > Recuperar**. Hazlo una sola vez.

## Avisos
- Windows y Mac avisan que el programa no está firmado. Windows: **Más información > Ejecutar de todas formas**. Mac: **Configuración > Privacidad y seguridad > Abrir de todos modos**.
- El plan gratis de Supabase no hace respaldos y se pausa tras una semana sin uso. Descarga tu respaldo a diario.
- Los costos solo llegan a quien tiene permiso de productos, compras o finanzas.

## Más información
- [Centro de Impresión PRO](docs/CENTRO_PRO.md)
- [Centro de impresión](docs/IMPRESION.md)
- [WhatsApp](docs/WHATSAPP.md)
- [PALOMINA PRICE: precios y proveedores](docs/PRECIOS.md)
- [Marca e identidad](docs/MARCA.md)
- [Auditoría y plan](docs/AUDITORIA.md)
- [Compatibilidad de impresoras](docs/COMPATIBILIDAD.md)
- [Pruebas](docs/PRUEBAS.md)

## Pruebas (para programadores)
`bash pruebas/base.sh && python3 pruebas/servidor.py && python3 pruebas/app.py && python3 pruebas/modulos.py && node pruebas/precios.js && node pruebas/motor.js && node pruebas/investigar.mjs && python3 pruebas/catalogo.py && python3 pruebas/centro.py && python3 pruebas/impresoras.py`
