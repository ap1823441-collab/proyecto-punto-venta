# Marca COBRIVO

**COBRIVO POS** es el programa. **COBRIVO PRICE** es el investigador de precios. El nombre del negocio (por ejemplo, el de tu papelería) es un dato de cada dueño y se cambia en Configuración.

## Archivos

| Archivo | Uso |
|---|---|
| `web/marca/logo-horizontal.svg`, `logo-horizontal-claro.svg` | Logo principal, para fondo claro y oscuro |
| `web/marca/logo-vertical.svg`, `logo-vertical-claro.svg` | Logo vertical |
| `web/marca/simbolo.svg`, `simbolo-claro.svg` | Símbolo solo |
| `recursos/icon.png`, `icon-chico.png`, `icon-frente.png` | Icono de Windows y Mac, Android y Android adaptable |

Símbolo: una «C» que rodea un código de barras que crece. Colores: azul `#1667FF`, verde `#00C48C`, tinta `#0B1220`. Letra: Outfit (licencia abierta OFL, incluida).

## Cambiar el nombre

Los textos salen de `web/marca.js`. También hay que cambiar `package.json`, `capacitor.config.json`, los dos flujos de GitHub y los SVG.

## Lo que no se cambió a propósito

`mx.palomina.pos` (identificador de Android y Windows), `palomina://` y la base local `palomina-local` son nombres internos que nadie ve. Cambiarlos haría que el teléfono instalara otra app distinta, vacía, sin los datos de antes. En Windows, si existe la carpeta de datos anterior, el programa la sigue usando.

## Pendiente del dueño

Una búsqueda en internet no encontró otro producto llamado COBRIVO. Eso no es un registro de marca. Antes de gastar en publicidad revisa el nombre en el IMPI y la disponibilidad del dominio.
