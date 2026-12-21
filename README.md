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
