# Pruebas

| Grupo | Qué comprueba | Comando |
|---|---|---|
| Servidor (Postgres real) | Permisos, negocios separados, costos ocultos, bitácora, ventas simultáneas | `bash pruebas/base.sh && python3 pruebas/servidor.py` |
| Negocio y nube | Dos equipos, sin internet, reintentos, usuarios, respaldo | `python3 pruebas/app.py` |
| Módulos | Venta, pago mixto, inventario, variantes, órdenes, clientes, caja, reportes, escáner, migración, 20 000 ventas | `python3 pruebas/modulos.py` |
| Precios: reglas | Búsqueda, repetidos, costo real, márgenes, comparación, Excel, 4 000 casos al azar | `node pruebas/precios.js` |
| Precios: pantallas | Investigar, cotizar, importar, comparar, calcular, aprobar y pasar al inventario; también con dos usuarios en nube local | `python3 pruebas/catalogo.py` |
| Búsqueda automática | Descarta precios sin enlace encontrado y errores del buscador. **El buscador es simulado** | `node pruebas/investigar.mjs` |
| Centro de impresión | Documentos, vista previa igual al PDF, formatos, WhatsApp | `python3 pruebas/centro.py` |
| Impresoras | IPP, 9100, térmicas y errores | `python3 pruebas/impresoras.py` |
| Android virtual | APK firmado: actualización desde 1.1.12, venta, caja, cámara, impresión, archivos | En GitHub, antes de publicar |
| Windows y Mac | Programa real: venta, PDF, impresoras, portapapeles | En GitHub, antes de publicar |

Los resultados del Android virtual aparecen en las notas de cada versión.

## Pruebas físicas pendientes

- [ ] Búsqueda automática de precios con clave real
- [ ] HP y Brother: página de prueba, ticket, foto y etiqueta
- [ ] Térmica por Bluetooth y por USB
- [ ] Escanear productos reales con la cámara y con lector USB
- [ ] Enviar un ticket por WhatsApp real
- [ ] Dos equipos con Supabase real, con y sin internet
- [ ] Un día completo de ventas con corte de caja
