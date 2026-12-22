# Envío por WhatsApp

## Lo que ya funciona sin credenciales
- **Android:** se usa la función oficial de compartir del sistema. WhatsApp se abre con el PDF o la imagen; la persona elige el contacto y toca Enviar.
- **Windows y Mac:** se copia el archivo y se abre el chat con `https://wa.me/<número>`. Se pega con Ctrl+V (⌘V) y se toca Enviar.
- **Chat con texto:** `https://wa.me/<número>?text=<mensaje>` abre el chat con el mensaje escrito.

WhatsApp no ofrece un enlace oficial que adjunte un archivo a un número. Por eso la app nunca dice «enviado»: solo la persona puede confirmarlo.
No se usan métodos no oficiales (bots de WhatsApp Web, automatización de pantalla), porque pueden provocar el bloqueo de la cuenta.

## Envío automático con WhatsApp Business Cloud API (no incluido)
Necesitas:
1. Un portafolio comercial de Meta y una app con el producto WhatsApp.
2. Una cuenta de WhatsApp Business y un número registrado. Guarda el **Phone Number ID**.
3. Un usuario del sistema con **token permanente** y los permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
4. **Plantillas aprobadas** para escribir primero al cliente. Los mensajes libres solo se permiten durante 24 horas después de que el cliente escribe.
5. El consentimiento del cliente para recibir mensajes.

Cómo se conectaría: la app manda el PDF a una función en tu servidor (por ejemplo, una Edge Function de Supabase); esa función lo sube a `/<PHONE_NUMBER_ID>/media` y lo envía por `/<PHONE_NUMBER_ID>/messages`.
El token se guarda **solo como secreto del servidor**. Nunca en la app, en GitHub ni en un chat. Meta cobra según el tipo de mensaje; revisa sus precios vigentes.

Documentación: https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started
