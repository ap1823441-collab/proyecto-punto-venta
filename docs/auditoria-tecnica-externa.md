# Auditoría técnica externa — PALOMINA POS

Fecha de corte: 21 de diciembre de 2026. Estado: propuesta funcional en ramas de revisión; no está desplegada ni conectada a producción.

## Alcance y evidencia

Se revisaron los árboles de archivos y el código de las dos propuestas vinculadas:

- Cliente: [proyecto-punto-venta, PR #1](https://github.com/ap1823441-collab/proyecto-punto-venta/pull/1), rama codex/palomina-pos-v04, revisión d7b5641d8ae96df73fbaca3355a04fcd46aec7f0.
- API/base de datos: [palomina-API, PR #1](https://github.com/ap1823441-collab/palomina-API/pull/1), rama codex/customer-feedback-api, revisión 8618e78dbc739d3fb2c8356eae8e1b23bc5cfbc6.

La inspección cubrió fuente, migraciones, configuración, documentación y resultados de GitHub Actions. No se tuvo acceso a un proyecto Supabase de staging, a datos de producción, a cuentas reales, ni a infraestructura desplegada. No se hizo pentest, análisis de dependencias, medición de carga, prueba de restauración ni prueba de hardware. Los riesgos de abajo son hallazgos de revisión estática y deben confirmarse durante revisión externa.

## Arquitectura actual

La interfaz es una SPA React/TypeScript/Vite. Supabase Auth administra el inicio de sesión; la clave publishable del navegador se usa para Auth. El navegador llama una API Express. La API valida el token consultando Supabase Auth y abre transacciones PostgreSQL usando un usuario de conexión al que se le otorga el rol sin inicio de sesión palomina_api. Las políticas RLS y las membresías filtran el acceso por negocio y rol. El formulario público de opiniones usa rutas públicas de la API; el inbox requiere sesión y permisos owner/admin/manager.

    Cliente React/TypeScript
      ├── Supabase Auth: sesión e identidad
      └── API Express: catálogo, caja, ventas y feedback
            ├── Supabase Auth /auth/v1/user: validación del token
            └── PostgreSQL: tablas, RLS, funciones transaccionales

## Arquitectura propuesta para operación comercial

1. Mantener ambientes separados de desarrollo, staging y producción, con proyectos y secretos independientes. La propuesta no configura ninguno.
2. Servir la SPA desde un hosting estático con HTTPS y cabeceras de seguridad. Ejecutar la API como servicio privado al que sólo llegue el frontend autorizado; usar TLS y credenciales PostgreSQL de privilegio mínimo.
3. Conservar RLS como segunda barrera de autorización. Las comprobaciones de rol del cliente son sólo de presentación; las políticas y funciones SQL deben ser la autoridad.
4. Añadir rate limit compartido y observabilidad con métricas, trazas y alertas. Mantener logs sin cuerpo de opiniones, contraseñas ni tokens.
5. Integrar proveedor de pagos, correo transaccional y facturación sólo después de elegir proveedores y validar sus flujos en staging. No marcar tarjeta/transferencia como pagadas sin confirmación del proveedor.
6. Definir respaldos, restauración probada, migraciones revisadas, retención de datos y un procedimiento de rollback antes del piloto.
7. Hacer que staging sea una puerta obligatoria: migraciones, smoke tests de navegador/API, roles, impuestos, conciliación, hardware, carga y recuperación deben pasar antes de solicitar el despliegue por un responsable.

## Inventario de archivos revisados

### API — 24 archivos en la revisión indicada

Configuración y documentación:

- .env.example — nombres de variables, sin valores privados.
- .github/workflows/ci.yml — CI con Node 24 y PostgreSQL 16.
- .gitignore — exclusiones de archivos locales.
- README.md — API, rutas, migraciones, límites y comandos.
- package.json — scripts y dependencias.
- database/STAGING_SETUP.md — preparación manual para Supabase de staging.

Base de datos:

- database/migrations/001_customer_feedback.sql — negocios, opiniones/quejas, rol de API, grants y RLS.
- database/migrations/002_identity_products.sql — membresías, roles, catálogo y RLS.
- database/migrations/003_sales_cash_shifts.sql — caja, ventas, partidas, inventario, checkout y cierre.
- database/migrations/004_feedback_inbox.sql — acceso y seguimiento privado de feedback.
- database/tests/customer-feedback.integration.mjs — aplicación de migraciones y pruebas PostgreSQL temporales.

Código y pruebas:

- src/auth.js — validación del token y transacción con identidad PostgreSQL.
- src/feedback.js — organización pública, validación, límite básico e inserción de feedback.
- src/feedback.test.js — pruebas de validación y límite.
- src/feedback.routes.test.js — pruebas HTTP del formulario público.
- src/feedback-inbox.js — lectura y actualización privada de feedback.
- src/feedback-inbox.test.js — pruebas del inbox.
- src/products.js — catálogo, validación y altas/ediciones.
- src/products.test.js — pruebas de validación.
- src/products.routes.test.js — pruebas HTTP de productos.
- src/sales.js — endpoints de turno, venta e historial.
- src/sales.test.js — pruebas de venta y caja.
- src/staff.js — composición de rutas privadas.
- src/server.js — Express, CORS, Helmet, pool, salud y cierre ordenado.

### Cliente web — 17 archivos en la revisión indicada

- .env.example — URL de API y variables publicables de Supabase.
- .github/workflows/ci.yml — compilación de cliente con Node 24.
- .gitignore — exclusiones locales.
- README.md — uso, límites y configuración.
- docs/v0.4-implementation-plan.md — estado, etapas y plan.
- index.html — entrada HTML de Vite.
- package.json — React, TypeScript, Vite y Supabase JS.
- src/FeedbackPage.tsx — formulario público de opiniones y quejas.
- src/HomePage.tsx — página inicial y estado de la propuesta.
- src/StaffPage.tsx — acceso, negocio, catálogo, caja, venta e inbox.
- src/api.ts — cliente HTTP tipado de la API.
- src/env.d.ts — tipos de variables Vite.
- src/main.tsx — montaje y rutas del cliente.
- src/styles.css — estilos y adaptación visual.
- src/supabase.ts — cliente de Supabase Auth.
- tsconfig.json — configuración TypeScript.
- vite.config.ts — configuración Vite.

No se observó un lockfile npm en ninguno de los dos árboles revisados.

## Funcionalidades implementadas en las ramas

API y datos:

- Autenticación de personal vía Supabase Auth y consulta de negocios con membresía activa.
- Roles owner, admin, manager, cashier y viewer; autorización por organización con RLS.
- Productos con SKU, código, precio, impuesto incluido/excluido, existencia y estado.
- Apertura y cierre de caja con efectivo esperado, contado y diferencia.
- Checkout transaccional: lee precios del servidor, bloquea productos, verifica existencia, calcula impuestos, registra partidas, descuenta stock y escribe movimientos.
- Clave idempotente de venta y consulta de ventas recientes.
- Formulario público de opinión/queja con calificación opcional, nombre/correo opcionales y consentimiento de contacto.
- Inbox privado para owner/admin/manager con estado y seguimiento guardado.

Cliente:

- Login, cambio entre negocios con membresía, permisos visuales por rol.
- Alta, edición y desactivación de productos; búsqueda y carrito.
- Caja, cobro en efectivo y cambio; registro manual de tarjeta/transferencia.
- Comprobante básico imprimible e historial limitado de ventas.
- Formulario público accesible por ruta y bandeja de opiniones/quejas.

## Funcionalidades pendientes antes de un piloto comercial

- Proyecto Supabase de staging, alta de cuentas, primera membresía, variables, API desplegada en staging y smoke tests reales.
- Pagos electrónicos procesados y conciliados con proveedor; actualmente tarjeta y transferencia sólo se registran manualmente.
- CFDI, reglas fiscales/contables revisadas y folios; el impuesto actual es una tasa configurable por producto, no una solución fiscal completa.
- Compras, devoluciones, anulaciones, descuentos auditables, ajuste de inventario con historial y reportes/conciliación.
- Detalle completo de venta en recibos; integración real con impresora y lector.
- Email de seguimiento; la respuesta guardada en el inbox no se envía.
- Límite de solicitudes compartido entre instancias, controles de abuso y política de privacidad/retención.
- Offline y sincronización; resolución de conflictos, respaldos y restauración probada.
- Pruebas de navegador/E2E, accesibilidad, concurrencia, carga y recuperación de fallos con staging.

## Pruebas ejecutadas y resultados

Evidencia de GitHub Actions sobre las revisiones listadas:

- API: npm test — pasó.
- API: npm run test:db — pasó contra PostgreSQL 16 efímero; el script aplica las cuatro migraciones y cubre permisos/RLS, feedback, catálogo, turnos, impuestos, stock e idempotencia.
- [Ejecución CI de API](https://github.com/ap1823441-collab/palomina-API/actions/runs/50872965782) — exitosa en la revisión API indicada.
- Cliente: npm install y npm run build — pasaron; build ejecuta TypeScript y Vite.
- [Ejecución CI del cliente](https://github.com/ap1823441-collab/proyecto-punto-venta/actions/runs/50870333488) — exitosa en la revisión UI indicada.

No se probaron migraciones en Supabase real, llamadas entre los servicios desplegados, procesadores, correo, carga concurrente, hardware ni restauración de respaldo. Los workflows usan npm install y no npm ci; como no hay lockfiles, la resolución de dependencias puede variar entre ejecuciones.

## Errores encontrados durante la auditoría

Los siguientes errores de CI se corrigieron en la rama de implementación API; la suite actual pasó:

1. La función SQL de apertura de caja tenía un delimitador de cuerpo incompleto. PostgreSQL fallaba al llegar a DECLARE en la siguiente función. Se cambió a un delimitador etiquetado y se volvió a ejecutar la integración.
2. La prueba de integración leía organizationResult antes de su declaración. La consulta se movió antes del primer uso.
3. Una expectativa de prueba no incluía dos productos añadidos para probar impuestos. Se ordenó el resultado y se ajustó la expectativa.

Hallazgos funcionales y de diseño pendientes:

- El historial en la interfaz convierte un error de carga de ventas en una lista vacía. Esto puede confundir “no hay ventas” con “no se pudieron consultar”; mostrar estado de error y opción de reintento.
- Los cambios de existencia mediante edición de producto no crean un movimiento de ajuste. Además, el stock inicial tampoco deja un movimiento. El saldo puede cambiar sin pista de auditoría.
- La respuesta de recibo contiene referencia y totales; no incluye partidas y no sustituye un ticket fiscal.
- La clave idempotente retorna la venta existente sin comprobar que el contenido de una segunda solicitud sea idéntico. Un uso accidental de la misma clave con otro carrito aparentaría confirmar el primer resultado. Vincular la clave a un hash de solicitud y rechazar conflictos.
- El cierre de caja no contempla devoluciones, retiros/depósitos ni otros movimientos; la diferencia sólo concilia apertura más ventas en efectivo soportadas hoy.

## Riesgos de seguridad y acciones recomendadas

Estos niveles son una priorización de ingeniería, no una evaluación CVSS.

| Nivel | Riesgo observado | Evidencia | Acción recomendada |
| --- | --- | --- | --- |
| Alto | Datos de contacto y mensajes se almacenan sin una política implementada de retención, eliminación ni procedimiento de solicitudes de privacidad. | database/migrations/001_customer_feedback.sql define nombre, correo, consentimiento y mensaje. | Definir aviso, propósito, plazo, borrado, acceso interno y auditoría; probarlo antes de capturar datos reales. |
| Medio | Rate limit en memoria por proceso no coordina instancias y no es defensa suficiente contra spam distribuido. | src/feedback.js crea un Map local por instancia. | Añadir límite compartido, instrumentación y pruebas bajo proxy/load balancer; revisar TRUST_PROXY_HOPS. |
| Medio | La URL de Supabase acepta HTTP además de HTTPS. Una configuración accidental en HTTP permitiría enviar el token de sesión sin TLS. | src/auth.js permite los protocolos http: y https:. | Exigir HTTPS fuera de desarrollo y validar la URL de configuración al arrancar. |
| Medio | Reutilizar la misma clave idempotente con un payload distinto devuelve la venta previa sin detectar la discrepancia. | database/migrations/003_sales_cash_shifts.sql busca por organization_id e idempotency_key y devuelve la fila existente. | Guardar y comparar hash canónico del payload; devolver conflicto si no coincide. |
| Medio | Los ajustes de stock por edición no generan stock_movements; faltará trazabilidad para discrepancias de inventario. | src/products.js admite actualizar stock_quantity; la migración registra movimientos de venta en checkout. | Usar endpoint transaccional de ajuste con motivo, actor, saldo anterior/nuevo y movimiento obligatorio. |
| Medio | CI no fija el árbol transitivo de dependencias ni ejecuta análisis de dependencias. | No hay package-lock.json y ambos workflows ejecutan npm install. | Generar lockfiles revisados, cambiar a npm ci y añadir escaneo de dependencias/SBOM a CI. |
| Bajo/medio | El cliente trata una falla al cargar ventas como historial vacío. | src/StaffPage.tsx captura el error de getSales y retorna un arreglo vacío. | Mostrar error visible, preservar datos anteriores y habilitar reintento. |
| Medio | No hay pruebas E2E/contrato entre cliente, API y proyecto Supabase configurado. | CI del cliente sólo compila; CI de API usa Postgres efímero y pruebas HTTP/unitarias. | Agregar smoke tests de staging y pruebas de contrato/E2E antes del piloto. |

La inspección no ejecutó un detector de secretos ni npm audit; la revisión manual de variables encontró archivos de ejemplo sin valores privados y uso de clave publishable en el cliente. Hace falta ejecutar escaneo de secretos y dependencias en la revisión externa. Las cabeceras TLS/CSP, firewall, permisos reales y respaldos dependen del hosting que todavía no está configurado.

## Reproducción local

Requisitos: Node.js 24 o superior, npm y PostgreSQL 16 para la integración de API.

API:

1. Clonar la rama auditada de API:

       git clone --branch codex/customer-feedback-api https://github.com/ap1823441-collab/palomina-API.git
       cd palomina-API
       npm install
       npm test

2. Iniciar una base temporal PostgreSQL 16 llamada palomina_test y ejecutar la integración:

       DATABASE_URL_TEST=postgresql://postgres:postgres@127.0.0.1:5432/palomina_test npm run test:db

   En PowerShell, define la variable con $env:DATABASE_URL_TEST="postgresql://postgres:postgres@127.0.0.1:5432/palomina_test" antes de ejecutar npm run test:db. El test prepara roles Auth simulados dentro de esa base; no conecta al proyecto de producción.

3. Para levantar API local integrada, completa .env con usuario PostgreSQL de privilegio mínimo, SUPABASE_URL, SUPABASE_ANON_KEY, CORS_ORIGINS y DATABASE_SSL según el entorno. Usa una cuenta/proyecto de staging; nunca claves privadas en Git. Luego:

       npm start

Cliente:

1. Clonar la rama auditada:

       git clone --branch codex/palomina-pos-v04 https://github.com/ap1823441-collab/proyecto-punto-venta.git
       cd proyecto-punto-venta
       npm install

2. Copiar .env.example a .env.local y configurar VITE_API_BASE_URL, VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY para staging. La clave publishable es pública; no uses service_role ni secretos en variables VITE_*.
3. Compilar y ejecutar:

       npm run build
       npm run dev

Para una prueba conjunta, seguir primero database/STAGING_SETUP.md en la rama de API, usar una organización de prueba y confirmar que CORS_ORIGINS coincide exactamente con el origen del cliente. Probar login, roles, catálogo, caja, venta, reintento de checkout, cierre e inbox. No apuntar esta configuración a producción.

## Solicitud de revisión externa

Priorizar revisión de: aislamiento tenant/RLS y grants; funciones SECURITY DEFINER y search_path; idempotencia; consistencia de inventario/caja; privacidad de feedback; rate limiting detrás del proxy; pruebas de integración; reproducción de dependencias; y criterios de staging. No integrar estos cambios a main ni desplegar producción como resultado de esta auditoría.
