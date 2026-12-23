// Acciones del administrador de VISARKA (requieren la sesión del administrador):
//   POST { accion: 'estado' }                       → estado en vivo de los servicios que usa VISARKA.
//   POST { accion: 'eliminar', tipo, id }           → borra por completo una cuenta (ver _eliminarCuenta.js).
//   POST { accion: 'correoVerificado', tipo, id }   → da por verificado el correo de la cuenta.
// Nunca devuelve claves ni tokens: solo si cada servicio responde.

import { createHash } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { appAdmin, escribir, leer } from './_firestoreRest.js';
import { eliminarCuenta } from './_eliminarCuenta.js';

const HUELLAS_ADMIN = ['858faed40e7fea13dff88e10372d9c6a14a9729751285278cd6cdfa2c9c4bc17'];
const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;

async function administrador(req) {
  const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!t) return null;
  const u = await getAuth(appAdmin()).verifyIdToken(t).catch(() => null);
  if (!u) return null;
  const huella = createHash('sha256').update(String(u.email || '').trim().toLowerCase()).digest('hex');
  return HUELLAS_ADMIN.includes(huella) || await leer(`admins/${u.uid}`).catch(() => null) ? u : null;
}

const CUOTA = 'La base de datos de VISARKA llegó a su límite diario (plan gratis Spark). Pasa el proyecto a Blaze o inténtalo después de la medianoche (hora del Pacífico).';

const conTiempo = (p, ms = 8000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tiempo agotado')), ms))]);

// Cada revisión responde { ok, detalle }. ok: true | false | null (no se puede revisar desde aquí).
async function revisar(fn) {
  try { return await conTiempo(fn()); } catch (e) { return { ok: false, detalle: String(e?.message || e).slice(0, 120) }; }
}

const REVISIONES = {
  firebase: async () => {
    try { await leer('admins/__estado__'); return { ok: true, detalle: 'Base de datos respondiendo' }; } catch (e) {
      if (e.code === 429) return { ok: false, detalle: 'Cuota de Firestore agotada: revisa la facturación (plan Blaze)' };
      return { ok: false, detalle: `Firestore respondió ${e.code || 'error'}` };
    }
  },
  emailjs: async () => (process.env.EMAILJS_PRIVATE_KEY
    ? { ok: null, detalle: 'Clave configurada. El cupo de correos se revisa en el panel de EmailJS' }
    : { ok: false, detalle: 'Falta EMAILJS_PRIVATE_KEY en Vercel' }),
  whatsapp: async () => {
    const { WHATSAPP_TOKEN: t, WHATSAPP_PHONE_ID: id } = process.env;
    if (!t || !id) return { ok: false, detalle: 'Faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_ID en Vercel' };
    const v = process.env.WHATSAPP_API_VERSION || 'v21.0';
    const r = await fetch(`https://graph.facebook.com/${v}/${id}?fields=display_phone_number,quality_rating`, { headers: { Authorization: `Bearer ${t}` } });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return { ok: true, detalle: `Número ${d.display_phone_number || ''} · calidad ${d.quality_rating || 'sin dato'}`.trim() };
    if (d?.error?.code === 190) return { ok: false, detalle: 'El token de WhatsApp venció: genera uno nuevo y cámbialo en Vercel' };
    return { ok: false, detalle: `Meta respondió ${r.status}: ${String(d?.error?.message || '').slice(0, 90)}` };
  },
  anthropic: async () => {
    const k = process.env.ANTHROPIC_API_KEY;
    if (!k) return { ok: false, detalle: 'Falta ANTHROPIC_API_KEY en Vercel' };
    const r = await fetch('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01' } });
    if (r.ok) return { ok: true, detalle: 'Clave válida. El saldo de créditos se revisa en la consola de Anthropic' };
    if (r.status === 401) return { ok: false, detalle: 'La clave de Anthropic no es válida o fue revocada' };
    return { ok: false, detalle: `Anthropic respondió ${r.status}` };
  },
  vercel: async () => ({ ok: true, detalle: 'Las funciones del servidor están respondiendo' }),
};

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) { res.setHeader('Access-Control-Allow-Origin', origen); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(503).json({ error: 'Servidor sin configurar' });
  if (!await administrador(req)) return res.status(401).json({ error: 'Solo el administrador' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (body.accion === 'estado') {
    const claves = Object.keys(REVISIONES);
    const r = await Promise.all(claves.map((k) => revisar(REVISIONES[k])));
    return res.status(200).json({ revisadoEn: new Date().toISOString(), servicios: Object.fromEntries(claves.map((k, i) => [k, r[i]])) });
  }
  if (body.accion === 'correoVerificado') {
    const id = String(body.id || '');
    const col = { profesional: 'profesionales', establecimiento: 'establecimientos' }[body.tipo];
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(id) || !col) return res.status(400).json({ error: 'Datos no válidos' });
    try {
      const datos = await leer(`${col}/${id}`);
      if (!datos) return res.status(404).json({ error: 'La cuenta no existe' });
      // Una sucursal usa la cuenta de su dueño.
      const uid = col === 'establecimientos' && datos.duenoId ? datos.duenoId : id;
      await getAuth(appAdmin()).updateUser(uid, { emailVerified: true });
      await escribir([{ actualizar: `${col}/${id}`, datos: { correoVerificado: true, correoVerificadoEn: new Date().toISOString() } }]);
      return res.status(200).json({ ok: true });
    } catch (e) {
      if (e?.code === 'auth/user-not-found') return res.status(404).json({ error: 'Esa cuenta no tiene acceso creado' });
      if (e?.code === 429) return res.status(503).json({ error: CUOTA });
      console.error('correoVerificado', e?.message || e);
      return res.status(500).json({ error: 'No se pudo marcar el correo' });
    }
  }
  if (body.accion === 'eliminar') {
    const id = String(body.id || '');
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(id) || !['profesional', 'establecimiento'].includes(body.tipo)) return res.status(400).json({ error: 'Datos no válidos' });
    try {
      const borrarAcceso = async (uid) => {
        try { await getAuth(appAdmin()).deleteUser(uid); return 'borrado'; } catch (e) { return String(e?.code || '').includes('user-not-found') ? 'sin acceso' : Promise.reject(e); }
      };
      const r = await eliminarCuenta({ tipo: body.tipo, id }, { borrarAcceso });
      return res.status(200).json({ ok: true, ...r });
    } catch (e) {
      if (e?.code === 429) return res.status(503).json({ error: CUOTA });
      console.error('admin eliminar', e?.code, e?.message);
      return res.status(e.code === 404 ? 404 : 502).json({ error: e.code === 404 ? 'La cuenta no existe' : 'No se pudo borrar todo; vuelve a intentarlo', detalle: String(e?.message || '').slice(0, 160) });
    }
  }
  return res.status(400).json({ error: 'Acción no válida' });
}
