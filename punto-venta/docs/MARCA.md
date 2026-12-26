# Marca PALOMINA

**PALOMINA POS** es el programa. **PALOMINA PRICE** es el investigador de precios. El nombre del negocio (por ejemplo, el de tu papelería) es un dato de cada dueño y se cambia en Configuración.

## Archivos

| Archivo | Uso |
|---|---|
| `web/marca/logo-horizontal.svg`, `logo-horizontal-claro.svg` | Logo principal, para fondo claro y oscuro |
| `web/marca/logo-vertical.svg`, `logo-vertical-claro.svg` | Logo vertical |
| `web/marca/simbolo.svg`, `simbolo-claro.svg` | Símbolo solo |
| `recursos/icon.png`, `icon-chico.png`, `icon-frente.png` | Icono de Windows y Mac, Android y Android adaptable |

Símbolo: una «P» que rodea unas barras que crecen. Colores: azul `#1667FF`, verde `#00C48C`, tinta `#0B1220`. Letra: Outfit (licencia abierta OFL, incluida).

## Cambiar el nombre

Los textos salen de `web/marca.js`. También hay que cambiar `package.json`, `capacitor.config.json`, los dos flujos de GitHub y los SVG.

## Lo que no se cambió a propósito

El programa se llamó COBRIVO POS entre las versiones 1.4 y 1.7.55. Estos nombres internos no se cambian, porque de ellos dependen los datos guardados:

- `mx.palomina.pos` (identificador de Android y Windows), `palomina://` y la base local `palomina-local`.
- La base `cobrivo-pro` del centro de impresión y la marca `cobrivo` dentro de sus proyectos. Se siguen abriendo los archivos `.cobrivo`; los nuevos se guardan como `.palomina`.
- En Windows y Mac, si los datos están en la carpeta «COBRIVO POS», el programa la sigue usando.

## Pendiente del dueño

No se ha revisado el nombre como marca registrada. Antes de gastar en publicidad revísalo en el IMPI.
