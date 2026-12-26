# IA Diseño: qué hace y qué falta conectar

## Funciona sin internet ni claves

Acomodar todo, meter al margen, alinear y centrar, repartir stickers y quitar fondos lisos. Se calcula en el teléfono; no es inteligencia artificial en la nube.

## Necesita un servicio externo

Crear stickers y etiquetas, y sugerir colores, letras y composición. Usa la función `disenar` de Supabase, que ya está instalada. Para activarla:

1. Crea una clave en https://platform.claude.com y ponle saldo.
2. En Supabase, abre Edge Functions, luego Secrets, y agrega `ANTHROPIC_API_KEY`. Nunca la pongas en la app ni en GitHub.
3. En PALOMINA, conecta tu nube y entra con tu cuenta.

Opcionales: `TOPE_DISENO` (usos por día, 100 si no se pone) y `MODELO_DISENO`. El cupo diario se comparte con las investigaciones de PALOMINA PRICE. Cada dibujo cuenta como un uso.

## Límites

- Los dibujos son ilustraciones de trazos, no imágenes tipo fotografía. Para eso, o para quitar fondos con paisaje, hace falta contratar un servicio de imágenes. No está conectado.
- La función se probó contra una IA simulada. Falta probarla con una clave real.
- La IA nunca recibe ni cambia la medida de la hoja sin que la persona lo haga en «Página y papel».
