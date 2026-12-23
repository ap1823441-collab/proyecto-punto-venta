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
