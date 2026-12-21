// Recuperar contraseña con el correo de VISARKA.
// Genera el enlace de Firebase en el servidor y lo envía con la plantilla general de EmailJS;
// el botón abre la página propia de VISARKA (/cuenta/accion) para crear la nueva contraseña.
// Variables en Vercel:
//   FIREBASE_SERVICE_ACCOUNT  → JSON de la cuenta de servicio (Firebase → Configuración → Cuentas de servicio)
//   EMAILJS_PRIVATE_KEY       → Private Key de EmailJS (Account → API keys)
// Si falta alguna, responde 503 y la web usa el correo normal de Firebase.

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;
const SITIO = 'https://www.visarka.com';
const EMAILJS = { servicio: 'service_3othf3p', plantilla: 'template_lhfg6m8', publica: 'KkSIkwz5CJUR3QLzw' };
const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';
const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

function app() {
  if (getApps().length) return getApps()[0];
  return initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.EMAILJS_PRIVATE_KEY) return res.status(503).json({ error: 'No configurado' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const email = String(body.email || '').trim().toLowerCase();
  const volver = /^\/[a-z0-9/_-]*$/i.test(String(body.volver || '')) ? body.volver : '/acceso';
  if (!esCorreo(email)) return res.status(400).json({ error: 'Correo no válido' });

  let enlace;
  let nombre = '';
  try {
    const auth = getAuth(app());
    const usuario = await auth.getUserByEmail(email);
    nombre = String(usuario.displayName || '').split(' ')[0];
    enlace = await auth.generatePasswordResetLink(email, { url: `${SITIO}${volver}` });
  } catch (e) {
    // No revelamos si el correo tiene cuenta.
    if (String(e?.code || '').includes('user-not-found')) return res.status(200).json({ ok: true });
    console.error('recuperar: firebase', e?.code || e);
    return res.status(502).json({ error: 'No se pudo generar el enlace' });
  }

  const u = new URL(enlace);
  const accion = new URL(`${SITIO}/cuenta/accion`);
  for (const k of ['mode', 'oobCode', 'continueUrl', 'lang']) if (u.searchParams.get(k)) accion.searchParams.set(k, u.searchParams.get(k));

  const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: EMAILJS.servicio, template_id: EMAILJS.plantilla, user_id: EMAILJS.publica,
      accessToken: process.env.EMAILJS_PRIVATE_KEY,
      template_params: {
        to_email: email, to_name: nombre || 'Hola', asunto: 'Crea tu nueva contraseña de VISARKA',
        etiqueta: 'Seguridad', color: '#4f46e5', titulo: 'Crea tu nueva contraseña',
        mensaje: `Recibimos una solicitud para cambiar la contraseña de tu cuenta ${email}. Pulsa el botón para crear una nueva. Si no pediste este cambio, ignora este correo: tu contraseña sigue igual. El enlace vence en una hora.`,
        detalles_html: '', boton_texto: 'Crear nueva contraseña', boton_url: accion.toString(), boton_display: 'inline-block',
        logo_url: LOGO, sitio_url: SITIO, anio: String(new Date().getFullYear()),
      },
    }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (!r.ok) {
    console.error('recuperar: emailjs', r.status, await r.text());
    return res.status(502).json({ error: 'No se pudo enviar el correo' });
  }
  return res.status(200).json({ ok: true });
}
