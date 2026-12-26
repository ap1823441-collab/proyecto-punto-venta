# PALOMINA PRICE

## Dónde se guarda

Todo vive en la misma base de PALOMINA POS (IndexedDB en el equipo y, si hay nube, la tabla `registros` de Supabase). No hay una segunda base ni se copia el inventario. No hizo falta migrar datos.

| Tipo | Qué es | Se puede cambiar |
|---|---|---|
| `p` | Producto del inventario | Sí. El precio, solo un administrador |
| `f` | Ficha del catálogo maestro. `pid` la enlaza con su producto | Sí. Se archiva, no se borra |
| `q` | Cotización: proveedor, precio, enlace, fecha y fuente | No. Solo se comprueba o se anula |
| `i` | Investigación: qué se buscó, cuándo y con qué fuente | No |
| `h` | Historial de costo y precio | No |
| `x` | Propuesta de precio | Solo la aprueba un administrador |
| `g`, `r`, `o` | Compras, proveedores y órdenes que ya existían | Como antes |

En Supabase el servidor hace cumplir estas reglas. Para consultar con SQL hay tres vistas: `catalogo_maestro`, `cotizaciones` e `historial_precios`.

## Módulos

`web/price/`: `price-normalizer` (nombres, variantes, piezas y medidas), `price-catalog` (búsqueda y repetidos), `price-imports` (costo real e importación), `price-comparator` (precios, orden y precios raros), `price-history` (cambios y cuándo comprar), `provider-connectors` (tiendas y asistentes), `price-engine` (búsqueda simultánea) y `price-search` (pantalla). `web/precios.js` los reúne.

## Búsqueda simultánea

Todas las fuentes elegidas se consultan a la vez. Cada una tiene límite de tiempo y, si se puede, reintentos. Si una falla, las demás siguen y la falla queda en **Configuración > Datos y respaldo > Registro de errores**. La misma búsqueda se recuerda 12 horas para no gastar otra consulta.

| Fuente | Necesita |
|---|---|
| Proveedores guardados | Nada. Funciona sin internet |
| Google Shopping | Nube y `SERPAPI_KEY` |
| Mayoristas en México e internacionales (IA) | Nube y `ANTHROPIC_API_KEY` |
| Amazon, Alibaba y demás tiendas | Nada: abren la búsqueda y tú anotas el precio |

## Cómo compara

- Lee del nombre cuántas piezas trae («caja con 12», «docena») y cuánto mide (kilo, litro o metro). «100 hojas» o «24 colores» describen el producto, no son piezas.
- Raya y cuadro, carta y oficio, colores, durezas y medidas distintas nunca se toman como el mismo producto.
- Marca como raro lo que cuesta menos del 40 % o más del 250 % de lo normal. Eso y lo que parece otro producto llega desmarcado.
- Un precio en dólares sin tipo de cambio no se convierte ni se compara.

## Cálculos

- **Costo real** = (mercancía + envío + impuestos no recuperables + otros gastos + seguro, arancel, IVA de importación y aduana) ÷ piezas.
- **Margen** = ganancia ÷ precio de venta. **Recargo** = ganancia ÷ costo.
- **Mínimo** = costo ÷ (1 − margen mínimo). **Recomendado** = costo ÷ (1 − margen deseado). **Mayor margen** suma 10 puntos, sin pasar del precio más alto visto si es posible.
- **Competitivo** = 3 % abajo de la mediana del mercado de los últimos 90 días, nunca menor que el mínimo ni mayor que el recomendado. Sin datos de mercado usa el punto medio y lo avisa.
- **Mejor equilibrio** (100 puntos): precio 50, entrega 20, confianza 15, compra mínima 10 y disponibilidad 5.
- Un dato que falta se muestra como «sin dato». Nunca se toma como cero.

## Tipos de precio

- **Comprobado**: una persona abrió la página o habló con el proveedor.
- **Publicado**: tiene enlace y fecha.
- **Estimación**: no tiene enlace. No gana comparaciones si hay algo mejor.

## Búsqueda automática (opcional)

Mercado Libre pide credenciales para buscar desde un sistema, y copiar páginas de tiendas con un robot puede ir contra sus condiciones. Por eso se usa un buscador con inteligencia artificial que corre en Supabase. Cada resultado debe tener un enlace que de verdad salió en la búsqueda.

1. Instala `servidor/instalar.sql`.
2. Publica la función `servidor/funciones/investigar` en Supabase, con verificación de sesión activada.
3. En **Edge Functions > Secrets** crea las que quieras usar: `SERPAPI_KEY` (Google Shopping), `ANTHROPIC_API_KEY` (IA y fotos) y `BANXICO_TOKEN` (dólar del día). Nunca van en la app ni en el repositorio.
4. Opcional: `TOPE_DIARIO` (60 consultas por negocio) y `MODELO`.

La búsqueda cuesta 10 dólares por cada 1 000 búsquedas más el uso del modelo. Cada investigación hace hasta 6.
