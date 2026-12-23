# Centro de Impresión PRO

Está dentro del mismo punto de venta. Usa el mismo carrito, las mismas ventas, usuarios e impresoras.

## Instalar

No pide nada extra: viene en el APK y en los programas de Windows y Mac 1.5. Se instala encima de la versión anterior y conserva los datos. Después, el administrador debe entrar a **Impresión > Tarifas**, poner sus precios y tocar **Guardar tarifas**.

## Qué hace

| Sección | Funciones |
|---|---|
| Diseñar y editar | Texto, imágenes, figuras, líneas, iconos, stickers, QR, código de barras y tablas. Mover, estirar, girar, recortar, transparencia, sombra, borde, degradado, alinear, duplicar, agrupar, bloquear, ocultar, renombrar y ordenar capas. Deshacer y rehacer. Varias páginas. Reglas, guías, margen y cuadrícula en mm, cm o pulgadas |
| Impresión rápida | Documentos del negocio y cobro de copias hechas fuera de la app |
| Documentos | PDF, Word (.docx), Excel (.xlsx), texto, JPG, PNG y WEBP. Juntar, ordenar, girar, duplicar y eliminar páginas |
| Fotografías | Infantil, credencial, pasaporte, 3 × 4 cm, 4 × 6 in y a medida. Encuadre, brillo, contraste, saturación y acomodo en la hoja |
| Stickers y etiquetas | Círculo, cuadro, rectángulo, escolares, producto y a medida. Cantidad, separación y margen |
| Plantillas | 21 incluidas y las que guardes |
| Historial | Cliente, fecha, tamaño, cantidad, precio y estado. Reabre el trabajo |
| Tarifas | Papel, color, tipo de papel, calidad, dos caras, acabados y descuentos. Solo el administrador las cambia |

**Agregar al ticket** crea el concepto con su cantidad y precio en el carrito de Vender. No crea productos ni mueve el inventario.

## Archivos (`web/pro/`)

`medidas` hojas y acomodo · `modelo` capas e historial de cambios · `dibujo` pinta las páginas · `editor` lienzo · `hojas` arma la impresión · `cotizador` precios · `almacen` guarda en el equipo · `documentos` y `oficina` abren archivos · `plantillas` · `qr` · `pro` une todo con el punto de venta.

## Librerías

- **pdf.js** (Apache 2.0): ya estaba. Muestra los PDF.
- **pdf-lib**, edición @cantoo 2.6.5 (MIT): nueva. Junta, ordena y gira PDF sin convertirlos en foto, así el texto no pierde calidad. Va incluida; no necesita internet.
- **Letras** con licencia abierta OFL, en `web/pro/letras`.

## Límites

- Word: no se respetan igual cuadros de texto, columnas, notas al pie ni WordArt. Excel: no se dibujan gráficas. La app avisa. Si el acomodo debe ser idéntico, guarda el archivo como PDF.
- No abre .doc, .xls ni PowerPoint. Guárdalos como PDF.
- Un PDF con protección se puede imprimir desde Impresión rápida, pero no modificar.
- Los diseños se exportan como imagen de 300 puntos por pulgada dentro del PDF. Los documentos conservan su texto.
- Los diseños, plantillas e historial se guardan en cada equipo. No pasan por la nube: usa **Archivo > Exportar proyecto**. Las tarifas y las ventas sí se sincronizan.
- Máximo 150 MB por archivo y 600 páginas.
- La app solo informa lo que contesta el sistema o la impresora. Si se abrió la ventana de impresión, dice eso y no «impreso».
