# Bot de WhatsApp de VISARKA

Qué hace:

| Momento | A quién | Mensaje |
|---|---|---|
| Se agenda una cita | Cliente | `visarka_cita_agendada` |
| Se agenda una cita | Establecimiento o profesional | `visarka_nueva_cita` |
| 12 h antes de la cita | Cliente | `visarka_recordatorio_cita` con botones «Sí, asistiré» / «No podré ir» |
| El cliente toca «Sí, asistiré» | Cliente | Confirmación. En el panel la cita queda **confirmada por el cliente** |
| El cliente toca «No podré ir» | Negocio | `visarka_cliente_no_asistira`. En el panel sale «El cliente avisó que no asistirá» |
| Se finaliza la cita | Cliente | `visarka_cita_finalizada` (gracias + calificar + perfil) |
| Alguien escribe al número | Quien escribe | Respuesta del asistente Ark con IA (necesita `ANTHROPIC_API_KEY`) |

Archivos: `api/_whatsapp.js`, `api/notificar.js`, `api/whatsapp.js` (webhook), `api/recordatorios.js`,
`.github/workflows/recordatorios-whatsapp.yml`.

## 1. Plantillas (Meta → WhatsApp Manager → Plantillas de mensajes)

Categoría **Utilidad**, idioma **Español (es)**. El nombre debe ser exactamente el indicado.

**visarka_cita_agendada**
```
Hola {{1}} 👋, tu cita {{2}} quedó agendada ✅

📅 {{3}}
🕒 {{4}}
✂️ {{5}}

¿Quieres cambiar algo? Inicia sesión como cliente en VISARKA: https://www.visarka.com/acceso/cliente
Si aún no tienes contraseña, toca «Olvidé mi contraseña» y créala con tu correo.
```

**visarka_nueva_cita**
```
📅 Nueva cita en VISARKA

👤 Cliente: {{1}}
📞 Teléfono: {{2}}
🗓️ Fecha: {{3}}
🕒 Hora: {{4}}
✂️ Servicios: {{5}}
📍 Lugar: {{6}}
💰 Total: {{7}}

Mírala en tu agenda: https://www.visarka.com/acceso
```

**visarka_recordatorio_cita** — botones de respuesta rápida: `Sí, asistiré` y `No podré ir` (en ese orden)
```
Hola {{1}} 👋, te recordamos tu cita {{2}} el {{3}} a las {{4}}.

¿Nos confirmas tu asistencia?
```

**visarka_cita_finalizada**
```
¡Gracias por tu visita, {{1}}! 🎉

Fue un gusto atenderte en {{2}}. Ya puedes calificar tu experiencia y ver todos tus movimientos en tu perfil de cliente de VISARKA:
https://www.visarka.com/acceso/cliente
```

**visarka_cliente_no_asistira**
```
⚠️ Aviso de VISARKA: {{1}} avisó que no podrá asistir a su cita del {{2}} a las {{3}}.

Puedes liberar ese horario en tu agenda: https://www.visarka.com/acceso
```

## 2. Variables en Vercel (Settings → Environment Variables, Production)

| Variable | Valor |
|---|---|
| `WHATSAPP_TOKEN` | Token permanente del usuario del sistema (ver paso 4) |
| `WHATSAPP_PHONE_ID` | `1606761412514784` (cambia cuando pongas el número real) |
| `WHATSAPP_VERIFY_TOKEN` | Una palabra secreta inventada por ti, p. ej. `visarka-bot-2026` |
| `WHATSAPP_APP_SECRET` | Meta → Configuración de la app → Básica → Clave secreta de la app |
| `CRON_SECRET` | Otra clave larga inventada por ti |
| `ANTHROPIC_API_KEY` | Para que el bot responda preguntas con IA |

`FIREBASE_SERVICE_ACCOUNT` ya está. Después de guardar, vuelve a publicar (Redeploy).

## 3. Webhook (Meta → WhatsApp → Configuración)

- URL de devolución de llamada: `https://www.visarka.com/api/whatsapp`
- Token de verificación: el mismo valor de `WHATSAPP_VERIFY_TOKEN`
- Campos del webhook: suscribirse a **messages**

## 4. Token permanente

Business Settings → Usuarios del sistema → Agregar (Administrador) → Asignar activos: la app «VISARKA Bot»
(control total) → Generar token → permisos `whatsapp_business_messaging` y `whatsapp_business_management`, caducidad «Nunca».

## 5. Recordatorios cada 15 minutos

GitHub → repositorio → Settings → Secrets and variables → Actions → New repository secret:
`CRON_SECRET` con el mismo valor que en Vercel. El flujo «Recordatorios de WhatsApp» corre solo.

## 6. Número real

Con el número de prueba solo llegan mensajes a los números agregados como destinatarios. Para todos los
clientes: agrega tu número real en WhatsApp Manager, verifica el negocio y cambia `WHATSAPP_PHONE_ID`.

_Variables configuradas en Vercel: 21/12/2026._
