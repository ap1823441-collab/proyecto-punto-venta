# PALOMINA POS

Punto de venta web para Papelería Palomina y otros negocios. La interfaz está en React, TypeScript y Vite; la API Express consulta PostgreSQL y usa Supabase Auth para identidad. El código de esta etapa está en ramas de revisión, no desplegado.

## Funcionalidad incluida en la propuesta

- Acceso del personal con correo y contraseña de Supabase.
- Separación por negocio y roles owner, admin, manager, cashier y viewer.
- Alta, búsqueda y desactivación de productos con SKU, código de barras, precio, impuesto y existencia.
- Turno de caja con fondo inicial, ventas del turno, conteo final y diferencia.
- Carrito, cobro en efectivo, cambio, registro manual de tarjeta/transferencia e idempotencia para evitar duplicados.
- Venta, partidas, cálculo de impuesto e inventario en una función transaccional de PostgreSQL.
- Ruta pública `/feedback/:slug` para opiniones y quejas, con consentimiento para seguimiento por correo.
- Bandeja privada para propietario, administración y gerencia, con estado y notas de respuesta.

## Límites antes de uso comercial

La rama requiere un proyecto Supabase y una base de staging configurados por un administrador. No se incluyeron credenciales ni se aplicaron migraciones a producción. Todavía falta:

- Integración de terminal/procesador para cobrar tarjeta o validar transferencias.
- Facturación CFDI, folios fiscales y reglas contables.
- Operación offline. Aún no hay service worker, caché persistente ni cola durable; no se registran ventas sin conexión. Una solicitud de cobro incierta sí conserva su carga idempotente en `sessionStorage` para repetirla tras recargar la misma pestaña. Falta definir IndexedDB, revocación de sesión y conflictos de stock/caja.
- Integración verificada con lector de código e impresora fiscal/térmica.
- Edición completa de productos desde la interfaz y herramientas de compras, devoluciones y reportes.
- Envío de correo desde la bandeja de opiniones, rate limit compartido entre instancias y política de privacidad/retención.
- Prueba en staging con cuentas de personal reales y equipo físico.

El formulario guarda el mensaje. La bandeja registra el seguimiento; no envía correos. Las ventas de tarjeta y transferencia se anotan manualmente; el sistema no procesa esos pagos.

## Configuración

1. Usa Node.js 24 o superior.
2. Copia `.env.example` a `.env`.
3. Configura `VITE_API_BASE_URL`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Instala y compila:

```sh
npm ci
npm run build
npm run dev -- --mode staging
```

La clave publishable se puede incluir en el frontend. Nunca agregues `service_role`, contraseña de PostgreSQL ni cadenas privadas en variables `VITE_*`.

## API y base de datos

La API está en [palomina-API](https://github.com/ap1823441-collab/palomina-API). Las migraciones numeradas definen feedback, membresías, productos, caja, ventas e inbox. Se deben revisar y aplicar primero en una base temporal/de staging. Las funciones de checkout son transaccionales y validan precio, impuesto, existencia, rol y turno.

## Staging controlado en Windows 11

Crea `.env.staging` desde `.env.staging.example` y apunta la API, Supabase y el origen del navegador al proyecto de staging. Con el API disponible, ejecuta `npm run check:staging`; el preflight verifica `VITE_API_BASE_URL`, /health, CORS/Authorization y la consulta de un negocio de prueba. Guía completa: [STAGING_WINDOWS.md del repositorio API](https://github.com/ap1823441-collab/palomina-API/blob/codex/customer-feedback-api/docs/STAGING_WINDOWS.md). Resultados y bloqueos: [STAGING_PREPARATION_REPORT.md](https://github.com/ap1823441-collab/palomina-API/blob/codex/customer-feedback-api/docs/STAGING_PREPARATION_REPORT.md).

## Revisiones y verificaciones

- Interfaz: [propuesta de UI](https://github.com/ap1823441-collab/proyecto-punto-venta/pull/1)
- API y migraciones: [propuesta de API](https://github.com/ap1823441-collab/palomina-API/pull/1)

GitHub Actions ejecuta compilación de la interfaz, pruebas HTTP/unitarias y pruebas de PostgreSQL efímero. El éxito de CI no sustituye una validación con el proyecto Supabase, despliegue de staging y hardware reales.
