// Correos desde el servidor con la plantilla general de VISARKA (EmailJS, clave privada en Vercel).
// Variable en Vercel: EMAILJS_PRIVATE_KEY.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const EMAILJS = { servicio: 'service_3othf3p', plantilla: 'template_lhfg6m8', publica: 'KkSIkwz5CJUR3QLzw' };
export const SITIO = 'https://www.visarka.com';
const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

export const correoListo = () => Boolean(process.env.EMAILJS_PRIVATE_KEY);
export const esCorreo = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(t || '').trim());
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function tablaDetalles(detalles = []) {
  const filas = detalles.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!filas.length) return '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:18px 0 4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px">${
    filas.map(([k, v], i) => `<tr><td style="padding:10px 16px;font:600 13px Arial,sans-serif;color:#64748b;${i ? 'border-top:1px solid #e2e8f0;' : ''}width:38%">${esc(k)}</td><td style="padding:10px 16px;font:700 14px Arial,sans-serif;color:#0f172a;${i ? 'border-top:1px solid #e2e8f0;' : ''}">${esc(v)}</td></tr>`).join('')
  }</table>`;
}
// Enlace secundario (texto pequeño) debajo de la tabla.
export const enlaceSecundario = (texto, url) => `<p style="margin:14px 0 0;text-align:center;font:600 13px Arial,sans-serif"><a href="${esc(url)}" style="color:#64748b;text-decoration:underline">${esc(texto)}</a></p>`;

export async function enviarCorreoServidor({ para, nombre = '', asunto, titulo, mensaje, detalles = [], extraHtml = '', boton = null, etiqueta = 'Notificación', color = '#2563eb' }) {
  if (!correoListo() || !esCorreo(para) || !asunto) return false;
  const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: EMAILJS.servicio, template_id: EMAILJS.plantilla, user_id: EMAILJS.publica, accessToken: process.env.EMAILJS_PRIVATE_KEY,
      template_params: {
        to_email: String(para).trim(), to_name: String(nombre || '').trim().split(' ')[0] || 'Hola', asunto, etiqueta, color,
        titulo: titulo || asunto, mensaje, detalles_html: tablaDetalles(detalles) + extraHtml,
        boton_texto: boton?.texto || '', boton_url: boton?.url || '', boton_display: boton?.texto ? 'inline-block' : 'none',
        logo_url: LOGO, sitio_url: SITIO, anio: String(new Date().getFullYear()),
      },
    }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (!r.ok) throw new Error(`emailjs ${r.status}: ${(await r.text()).slice(0, 120)}`);
  return true;
}

// Firma de los enlaces para confirmar asistencia (HMAC con una clave que solo tiene el servidor).
function clave() {
  const cuenta = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
  return createHash('sha256').update(`visarka-confirmar:${cuenta.private_key || ''}`).digest();
}
export const firmarConfirmacion = (id) => createHmac('sha256', clave()).update(String(id)).digest('base64url').slice(0, 24);
export function firmaConfirmacionValida(id, t) {
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(String(id || '')) || typeof t !== 'string' || t.length !== 24) return false;
  const a = Buffer.from(firmarConfirmacion(id)); const b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}
