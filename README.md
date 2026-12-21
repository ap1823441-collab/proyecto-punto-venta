# PALOMINA POS

Sistema de punto de venta para Papelería Palomina, con arquitectura preparada para dar servicio a otros giros y negocios.

## Estado

Este repositorio estaba vacío. La versión 0.4 se reconstruirá aquí por etapas; los archivos de una entrega anterior mencionada en ChatGPT no están disponibles en este repositorio.

La API existente está en [palomina-API](https://github.com/ap1823441-collab/palomina-API). Su estado actual es una comprobación de infraestructura: todavía no implementa autenticación, negocios, productos, inventario ni ventas.

## Objetivo de 0.4

Conectar una interfaz con operaciones reales de la API y PostgreSQL:

- autenticación de empleados
- catálogo y existencias por negocio
- lector de códigos de barras
- carrito y descuentos
- cobros y folios de venta en el servidor
- comprobante imprimible
- controles para impedir ventas duplicadas

La base de datos de producción no se modifica desde esta etapa. No se deben subir secretos, cadenas PostgreSQL ni claves de Supabase a este repositorio.

## Entornos y principios

- País y moneda iniciales: México, MXN
- Uso: online y offline, con sincronización explícita
- Plataformas previstas: web, Windows y Android
- Primer piloto: Papelería Palomina
- Los datos de demostración nunca se presentan como ventas reales
- No habilitar cobros reales hasta completar pruebas de integración, aislamiento entre negocios y recuperación

## Siguiente etapa

Documentar el contrato entre la interfaz, la API y PostgreSQL antes de implementar el primer flujo completo de venta.


## Ejecutar en desarrollo

1. Requiere Node.js 24 LTS o superior.
2. Copia `.env.example` a `.env`.
3. Configura `VITE_API_BASE_URL` con la dirección de una API de prueba.
4. Ejecuta `npm install`, `npm run build` y `npm run dev`.

La ruta pública del formulario es `/feedback/:slug`. Requiere que la API tenga aplicada la migración de feedback en una base de desarrollo o staging y que exista un negocio activo con ese slug. Este cambio no configura ni modifica Supabase o Render.

## Estado de producto

Este branch implementa el formulario de opiniones y quejas y la página inicial. El flujo de caja, autenticación, catálogo, inventario, operación offline e inbox privada de feedback aún no están implementados. La página inicial no registra ventas ni muestra datos de demostración.
