# Auditoría: rediseño del Centro de Impresión PRO en Android (1.6.37)

Respaldo previo: versión `android-v1.5.29`, confirmación `00e4ecb`.

## Archivos

- **Nuevos:** `web/pro/movil.js`, `web/pro/movil.css` (pantalla de Android), `web/pro/marcos.js` (biblioteca), `pruebas/movil.py`, `pruebas/igual_pc.py`.
- **Modificados:** `web/index.html` (carga los nuevos), `web/pro/dibujo.js` (formas y marcos), `modelo.js` (candado), `editor.js` (respeta el candado), `pro.js` (tipo de papel), pruebas y guías.
- Sin cambios: base de datos, almacenamiento, motor de impresión, ventas e inventario.

## Pruebas

| Prueba | Resultado |
|---|---|
| Uso de la pantalla de Android, con PDF medido | 101 de 101 |
| Android 14 virtual con el APK firmado | 16 de 16 |
| Computadora antes y después | 139 pantallas, 0 diferencias |
| Pruebas anteriores del Centro PRO | 101 de 101 |

## Errores encontrados y corregidos

1. Los degradados de la primera versión tumbaban el Android virtual. Se quitaron todos.
2. Soltar un arrastre sobre «Duplicar página» agregaba una página. Bloqueado.
3. La hoja se podía arrastrar hasta perderla de vista. Ahora siempre queda una parte visible.
4. En teléfonos bajos, abrir un panel dejaba sin espacio al lienzo. Corregido.
5. El aviso superior tapaba el menú 9 segundos. Ahora dura 4.

## Pendiente

- Imprimir en papel con impresoras reales y medir con regla.
- Probar en teléfonos físicos.
- El tipo de papel solo se comprueba en impresoras de red. Con la ventana de Android se elige ahí.
- Diseños, marcos y stickers propios se guardan en cada teléfono.

# Fase 2 (1.7): 6 botones, hoja protegida, stickers aparte e IA Diseño

Respaldo: etiqueta `respaldo-1.6-antes-de-fase2`.

## Por qué cambiaba la hoja

1. «Página, Contorno, Circular» recortaba el documento completo. Se quitó de Android. Una hoja que ya quedó así muestra un aviso y se arregla con un toque.
2. «Stickers y etiquetas, Diseñar en el editor» abría el sticker en lugar de la hoja, con 5 × 5 cm y forma redonda. Ahora los stickers tienen su propio espacio y la hoja se aparta con su historial.
3. Además hay un candado en `editor.js`: solo «Página y papel», Deshacer o abrir otro diseño pueden cambiar ancho, alto o contorno.

## Cómo quedó separado

| Parte | Dónde vive |
|---|---|
| Documento: medida, márgenes, papel | `ProEd.p` y `p.imp` |
| Elementos | `p.pags[].els` |
| Diseños de sticker | `ProMod.registra`; no cambian después de crearse y la hoja solo los señala |
| Distribución | `ProMar.repartir`; solo calcula lugares |

## Archivos

- **Nuevos:** `web/pro/taller.js`, `web/pro/ia.js`, `servidor/funciones/disenar/`, `pruebas/disenar.mjs`, `docs/IA_DISENO.md`.
- **Modificados:** `movil.js` y `movil.css` (pantalla), `modelo.js`, `dibujo.js`, `editor.js`, `marcos.js`, `almacen.js`, `pro.js`, `index.html`, pruebas y publicación.

## Pruebas

| Prueba | Resultado |
|---|---|
| Pantalla de Android, con PDF medido | 134 de 134 |
| Servidor de IA contra una IA simulada | 10 de 10 |
| Pruebas anteriores del Centro PRO | 101 y 42, todas bien |
| Computadora antes y después | 139 pantallas, 0 diferencias |
| Android 14 virtual con el APK firmado (1.7.39) | 16 de 16 |

## Pendiente

- Probar la IA que dibuja con una clave real.
- Imprimir en papel y medir con regla; probar en teléfonos físicos.
- «Repetir en la hoja» acomoda sobre toda la página: si ya hay otras cosas, puede encimarse. «Agregar a hoja» sí respeta lo que ya está.
- Stickers y diseños se guardan en cada teléfono.

# Fotografías en Android

Respaldo: etiqueta `respaldo-1.7-antes-de-fotos`.

- **Nuevo:** `web/pro/fotos.js`. **Modificados:** `hojas.js` (cálculo por hoja), `pro.js` (enlace), `movil.css`, `index.html` y pruebas.
- El contador es fotografías por hoja. «Juegos de hojas» sigue aparte y abajo se lee la cuenta completa.
- «Llenar» y «Separación» salieron de Configuración de impresión.
- La vista previa, el PDF y la impresora usan el mismo cálculo, `ProHoj.plan`.
- **Nuevo:** `android/SelectorArchivos.java`: copia el archivo elegido antes de abrirlo, porque el acceso temporal de Android a veces caduca.
- Pruebas: 176 de 176 en Android simulado con PDF medido; computadora 139 pantallas, 0 diferencias.
- Android 14 virtual con el APK firmado (1.7.43): 17 de 17, incluida la elección de tres fotos reales.
