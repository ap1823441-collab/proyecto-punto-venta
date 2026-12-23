# Auditoría: conexión y administración de impresoras (23 de diciembre de 2026)

## Por qué no dejaba agregar otras marcas
Con la versión 1.7.43 y seis equipos de prueba, solo entró el que se comporta como la Brother.

| Causa | Corrección |
|---|---|
| Solo hablaba IPP 2.0 | Si la impresora no lo entiende, usa IPP 1.1 y lo recuerda |
| Pedía siempre las respuestas en español | Si lo rechaza, pide en inglés |
| Rechazaba la conexión protegida | Usa IPPS y recuerda la identidad de la impresora |
| Solo probaba cinco rutas | Usa la que anuncia la impresora, la que escribas y otras comunes |
| En Android ignoraba los anuncios con dirección IPv6 | Toma la IPv4 del mismo equipo y además busca por Bonjour directo |
| Una impresora de hojas sin IPP se trataba como térmica | Se identifica por SNMP y se registra para imprimir con la ventana del sistema |

## Protocolos
- **Buscar:** mDNS/Bonjour y DNS-SD (`_ipp`, `_ipps`, `_pdl-datastream`, `_printer`), WSD, SNMP y, solo si la persona toca «Buscar más a fondo», revisión de los puertos 631, 9100 y 515 de la red propia. Todo lo hace código nativo, no el navegador.
- **Imprimir directo:** IPP, IPPS (incluye IPP Everywhere, AirPrint y Mopria cuando la impresora acepta PDF, PWG, URF o JPEG) y ESC/POS para tickets.
- **Con el sistema:** ventana de Android (servicios Mopria, HP, Epson, Canon, Brother…) e impresoras instaladas en Windows y Mac.

## Las 16 pruebas pedidas
«Virtual» = contra programas que contestan como impresora. **Ninguna prueba física se ha hecho y ninguna se da por aprobada.**

| # | Prueba | Resultado |
|---|---|---|
| 1 | Varias marcas | Virtual: Brother, Canon, HP (2), Epson, Kyocera y Ricoh. No son sus modelos reales |
| 2 | Descubrimiento automático | Virtual |
| 3 | Alta manual por IP | Virtual y en Android virtual |
| 4 | IPP / IPPS | Virtual y en Android virtual |
| 5 | Servicios de Android | Abre la ventana. Sin probar con un servicio de marca |
| 6 | Varias registradas | Virtual, siete a la vez |
| 7 | Cambiar la predeterminada | Virtual |
| 8 | Eliminar | Virtual, pide confirmar |
| 9 | Reconectar | Virtual, incluso si cambió de dirección |
| 10 | Desconectada | Virtual |
| 11 | Fotografía | Virtual, en Canon y HP |
| 12 | PDF | Virtual |
| 13 | Color y blanco y negro | Virtual: se respeta lo que informa la impresora. El tono real, sin probar |
| 14 | Distintos tamaños | Virtual |
| 15 | Trabajos duplicados | Virtual: un envío a la vez y sin reintento si se corta |
| 16 | Sin red | Virtual: avisa y no inventa el estado |

## Detección y alta
- **Detectadas solas en la prueba:** Brother, Canon, HP protegida, Epson y Ricoh. HP LaserJet y Kyocera no se anunciaban: salieron con «Buscar más a fondo».
- **Agregadas a mano en la prueba:** HP LaserJet, Kyocera y la térmica.

## Límites
- Android no permite que una app lea la lista de impresoras instaladas ni que confirme si el papel salió desde su ventana. Tampoco permite elegir la impresora por la persona.
- Las redes de invitados o con «aislamiento de clientes» bloquean la búsqueda y la conexión.
- La búsqueda cubre la red a la que está conectado el equipo, no otras subredes.
- Las impresoras que piden usuario y contraseña no se conectan directo.
- Muchas impresoras traen SNMP apagado: en ese caso el estado no se inventa, se indica que no lo informan.
- Las que solo aceptan PCL, PostScript o un lenguaje propio necesitan su controlador o servicio.

## Pendiente
Probar con la Brother, la HP y las demás impresoras reales: conexión, tamaño exacto, color, dos caras, papel fotográfico, Bluetooth y USB.
