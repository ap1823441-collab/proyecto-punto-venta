# Centro de impresión

## Cómo está organizado
| Archivo | Para qué sirve |
|---|---|
| `web/motor/pagina.js` | Arma las páginas en milímetros. La vista previa, la impresión, el PDF y WhatsApp salen de aquí. |
| `web/motor/documentos.js` | Catálogo de documentos (tickets, etiquetas, reportes...). Para agregar uno, suma una entrada. |
| `web/motor/salida.js` | Convierte las páginas en PDF, JPEG, PWG Raster, URF y ESC/POS. |
| `web/motor/ipp.js` | Idioma IPP: capacidades, estado, envío y seguimiento del trabajo. |
| `web/motor/descubre.js` | Mensajes para encontrar impresoras: Bonjour (mDNS/DNS-SD), SNMP y WSD. |
| `web/motor/impresoras.js` | Administrador: búsqueda, identificación, estado, reconexión y envío. Una conexión nueva se agrega en `crudo` y `revisar`. |
| `web/motor/misimp.js`, `web/motor/misimp.css` | Pantalla «Mis impresoras», igual en Android y en computadora. |
| `web/motor/puente.js` | Une lo anterior con Android, Windows, Mac o navegador. |
| `web/centro.js`, `web/centro.css` | La ventana. |
| `android/ImpresoraPlugin.java` | Red, Bluetooth, USB, impresión del sistema y compartir en Android. |
| `escritorio/main.js`, `escritorio/red.js` | Lo mismo en Windows y Mac. |

## Conexiones
| Conexión | Android | Windows | Mac |
|---|---|---|---|
| WiFi o Ethernet con IPP o IPPS | Directa | Directa | Directa |
| De red sin IPP (solo 9100, LPD o WSD) | Ventana de Android | Instalada en el sistema | Instalada en el sistema |
| Térmica por red (ESC/POS, puerto 9100) | Directa | Directa | Directa |
| Térmica por Bluetooth | Directa, ya emparejada | Instalada en el sistema | Instalada en el sistema |
| Térmica por USB | Directa, con cable OTG | Instalada en el sistema | Instalada en el sistema |
| Impresora de hojas por USB | Ventana de Android | Instalada en el sistema | Instalada en el sistema |

Una impresora se marca como conectada solo si contesta el protocolo. «Detectada» significa que apareció en la red, nada más.
En IPP, «terminó» es lo que informó la impresora. En ESC/POS no existe confirmación de papel impreso: se consulta el estado después de enviar.

## Límites conocidos
- Si la impresora exige conexión protegida se usa IPPS. Como su certificado no lo firma nadie, se guarda su huella la primera vez y después se exige la misma. Si no la exige, IPP va sin cifrar dentro de tu red. Las que piden contraseña usan la ventana del sistema.
- SNMP (versión 1, comunidad «public») solo sirve para identificar y ver el estado. Nunca se usa para imprimir.
- Brother de etiquetas (QL, TD, PT): si no aceptan IPP ni ESC/POS necesitan el Brother Print SDK, que se descarga con la licencia de Brother. No está incluido.
- HP no se maneja con un SDK propio: se usa IPP o el controlador instalado.
- En Windows, el tipo de papel se fija en las preferencias de la impresora (botón «Abrir preferencias»).
- «Tamaño original» en fotos supone 300 puntos por pulgada.

## Pruebas
`bash pruebas/base.sh`, `python3 pruebas/servidor.py`, `pruebas/app.py`, `pruebas/centro.py`, `pruebas/impresoras.py`.
En GitHub: `pruebas/funciones_android.py` (Android virtual) y `pruebas/escritorio.js` (Windows y Mac).

## Pendiente de probar con equipo real
HP y Brother, papel fotográfico, dos caras, Bluetooth, USB y cajón de dinero.
