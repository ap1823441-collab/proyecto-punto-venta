# Módulo PORTAL

El botón **PORTAL** abre el administrador de la página pública. Lo ven los administradores.

- El administrador vive en el servicio `palomina-API` (`/admin`). El punto de venta lo muestra dentro de un marco y le presta su sesión; no hay una segunda copia del código ni del inventario.
- Productos, clientes, ventas y existencias son los mismos del punto de venta. PORTAL solo agrega qué se publica, con qué descripción y en qué orden.
- La página pública no recibe precios, costos ni márgenes.
- Sin conexión a la nube, el módulo explica los pasos: respaldo, conectar con código, crear cuenta y pasar los datos. Los datos del equipo no se borran.
- Los pedidos aceptados se cobran en Vender. La existencia baja al cobrar.

Archivos: `web/portal.js`, y cambios en `web/index.html`, `web/app.js`, `web/nube.js`, `web/iconos.js` y `web/tema.css`.

## Comprobado
- Punto de venta y PORTAL juntos: 16 comprobaciones, con servidor y base de datos locales.
- Pantallas de computadora antes y después (139): solo cambia el menú lateral, por el botón nuevo. En celular vertical (390 × 844) no cambia ninguna.

## Sin comprobar
La conexión con el servicio publicado en Render, porque depende de claves que pone el dueño.
