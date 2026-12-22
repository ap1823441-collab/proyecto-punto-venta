# Auditoría y plan (diciembre de 2026)

Se revisó todo el código que ya funcionaba (Android 1.1.12 y computadora 1.1.6) contra la Propuesta Integral. No se reemplazó la aplicación: se conservó el código, los datos y las funciones, y se corrigió por módulos.

## Qué se encontró y qué se hizo

| # | Hallazgo | Riesgo | Estado |
|---|---|---|---|
| 1 | En «solo este equipo», todo se guardaba en un espacio de unos 5 MB y se reescribía completo en cada venta | Perder ventas al llenarse | Corregido: base local (IndexedDB). Los datos anteriores se copian, se cuenta que estén todos y la copia vieja no se borra |
| 2 | La venta y las existencias se guardaban por separado | Venta sin descontar mercancía si se cerraba a la mitad | Corregido: todo o nada |
| 3 | El ticket sin cobrar y los tickets en espera se perdían al cerrar | Volver a capturar | Corregido: se recuperan. Cada ticket nace con su número y no se registra dos veces |
| 4 | No se guardaba el precio de cada producto vendido | Tickets sin importes y margen inexacto | Corregido. Las ventas viejas se muestran como aproximadas |
| 5 | No había apertura de caja, entradas ni salidas; el efectivo esperado ignoraba los gastos | Cortes que no cuadran | Corregido |
| 6 | No quedaba registro de quién cancelaba o ajustaba | Robo hormiga sin rastro | Corregido: bitácora. En la nube el autor lo pone el servidor y nadie puede borrarla |
| 7 | Contraseñas locales con cifrado débil y sin límite de intentos | Adivinarlas | Corregido: PBKDF2 y bloqueo por intentos. Las viejas se refuerzan al entrar |
| 8 | Los cajeros recibían los costos en su equipo | Fuga de información | Corregido en el servidor |
| 9 | Se podían repetir códigos de barras | Cobrar otro producto | Corregido |
| 10 | Cada cambio redibujaba todas las pantallas | Lentitud al crecer | Corregido: probado con 20 000 ventas y 2 000 productos |
| 11 | Compras de un producto a la vez, sin proveedores ni órdenes | Control manual | Corregido |

## Arquitectura

| Parte | Archivo |
|---|---|
| Datos y reglas | `web/app.js` |
| Pantallas de módulos | `web/modulos.js` |
| Diseño | `web/tema.css`, `web/iconos.js`, `web/centro.css` |
| Sincronización sin internet | `web/nube.js` |
| Seguridad y permisos por negocio | `servidor/instalar.sql` |
| Documentos, códigos de barras e impresoras | `web/motor/` |
| Conexión con cada sistema | `android/`, `escritorio/` |

## Fases

1. **Base segura, diseño y navegación**: hecha.
2. **Venta, inventario, compras, clientes, caja y reportes**: hecha.
3. **Escáner, etiquetas con código e historial de impresión**: hecha en pruebas virtuales. Falta equipo físico.
4. **Nube real**: falta instalar las tablas en Supabase, con permiso del dueño, y probar con dos equipos.
5. **Prueba piloto en la papelería**: impresoras HP y Brother, lector y WhatsApp reales.
6. **Venta a otros negocios**: falta firma comercial de Windows y Mac, Google Play, cobro de suscripción, aviso de privacidad y soporte.

## Límites conocidos

- Hay una caja por negocio. Varias cajas con cortes separados quedan para otra fase.
- El servidor no recalcula el precio ni el descuento de cada venta; la bitácora y los reportes permiten revisarlos.
- La clave del modo «solo este equipo» impide entrar a la app, pero no cifra los datos del aparato.
- El historial de impresión es de cada equipo.
- La nube guarda los cambios de una misma ficha según quién la guardó al último. Las existencias no: esas se suman y restan.
- La app no emite facturas del SAT.
