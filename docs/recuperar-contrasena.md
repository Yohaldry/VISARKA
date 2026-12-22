# Recuperar contraseña con diseño VISARKA

El correo lo genera `api/recuperar.js` (firebase-admin) y se envía con la plantilla general de EmailJS.

Variables en Vercel (Production):
- `FIREBASE_SERVICE_ACCOUNT`: JSON de la cuenta de servicio de Firebase.
- `EMAILJS_PRIVATE_KEY`: Private Key de EmailJS.

En EmailJS → Account → Security → API Settings: modo **Hybrid** con «Require Private Key for server-side requests».

Si falta algo, el servidor responde 503 y la web usa el correo normal de Firebase.
