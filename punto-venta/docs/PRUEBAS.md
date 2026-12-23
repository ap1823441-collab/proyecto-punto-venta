# Pruebas

| Grupo | Qué comprueba | Comando |
|---|---|---|
| Servidor (Postgres real) | Permisos, negocios separados, costos ocultos, bitácora, ventas simultáneas | `bash pruebas/base.sh && python3 pruebas/servidor.py` |
| Negocio y nube | Dos equipos, sin internet, reintentos, usuarios, respaldo | `python3 pruebas/app.py` |
| Módulos | Venta, pago mixto, inventario, variantes, órdenes, clientes, caja, reportes, escáner, migración, 20 000 ventas | `python3 pruebas/modulos.py` |
| Precios: reglas | Búsqueda, repetidos, costo real, márgenes, comparación, Excel, 4 000 casos al azar | `node pruebas/precios.js` |
| Precios: motor | Piezas y medidas en 25 nombres, variantes, precios raros, importación, historial, búsqueda simultánea con fuentes rotas y lentas | `node pruebas/motor.js` |
| Precios: pantallas | Investigar, cotizar, importar, comparar, calcular, aprobar y pasar al inventario; también con dos usuarios en nube local | `python3 pruebas/catalogo.py` |
| Función en la nube | Precios sin enlace, Google, foto, dólar y errores. **Los servicios son simulados** | `node pruebas/investigar.mjs` |
| Centro PRO, cálculos | Medidas, QR, cotizador, capas, archivos dañados | `node pruebas/pro.js` |
| Centro PRO, pantalla | Editor, PDF al tamaño exacto, Word/Excel, fotos, stickers, ticket, historial, permisos, celular | `python3 pruebas/pro.py` |
| Centro PRO en Android | Paneles, marcos con candado, papel, acomodo, dedos, PDF en medida real, 10 tamaños de pantalla | `python3 pruebas/movil.py` |
| Computadora sin cambios | Compara 139 pantallas con otra copia del proyecto | `python3 pruebas/igual_pc.py CARPETA` |
| Centro de impresión | Documentos, vista previa igual al PDF, formatos, WhatsApp | `python3 pruebas/centro.py` |
| Impresoras | IPP, 9100, térmicas y errores | `python3 pruebas/impresoras.py` |
| Android virtual | APK firmado: actualización desde 1.1.12, venta, caja, cámara, impresión, archivos | En GitHub, antes de publicar |
| Windows y Mac | Programa real: venta, PDF, impresoras, portapapeles. En Windows, además, instala la 1.3 (con el nombre anterior), guarda datos y actualiza encima | En GitHub, antes de publicar |

Los resultados del Android virtual aparecen en las notas de cada versión.

## Pruebas físicas pendientes

- [ ] Google Shopping, IA, foto y dólar con claves reales
- [ ] Dictado por voz en un teléfono real
- [ ] HP y Brother: página de prueba, ticket, foto y etiqueta
- [ ] Térmica por Bluetooth y por USB
- [ ] Escanear productos reales con la cámara y con lector USB
- [ ] Enviar un ticket por WhatsApp real
- [ ] Dos equipos con Supabase real, con y sin internet
- [ ] Un día completo de ventas con corte de caja
