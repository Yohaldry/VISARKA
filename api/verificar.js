// Correo de verificación con el diseño de VISARKA.
// La web manda el token de la sesión (Authorization: Bearer <idToken>); el servidor confirma quién es,
// genera el enlace de Firebase y lo envía con la plantilla general de EmailJS.
// El botón abre /cuenta/accion, la página propia de VISARKA que confirma el correo.
// Si falta configuración responde 503 y la web usa el correo normal de Firebase.

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { consultar, escribir, leer } from './_firestoreRest.js';
import { contarClientes, contarDomiciliosFinalizados, contarRegistros, requisitosPro } from '../src/components/verificacion/requisitos.js';

const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;
const SITIO = 'https://www.visarka.com';
const EMAILJS = { servicio: 'service_3othf3p', plantilla: 'template_lhfg6m8', publica: 'KkSIkwz5CJUR3QLzw' };
const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

function app() {
  if (getApps().length) return getApps()[0];
  return initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) { res.setHeader('Access-Control-Allow-Origin', origen); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  const cuerpo = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (cuerpo.accion === 'sello') return sello(req, res);
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.EMAILJS_PRIVATE_KEY) return res.status(503).json({ error: 'No configurado' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sin sesión' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const volver = /^\/[a-z0-9/_-]*$/i.test(String(body.volver || '')) ? body.volver : '/acceso';

  let email; let nombre = ''; let enlace;
  try {
    const auth = getAuth(app());
    const t = await auth.verifyIdToken(token);
    const usuario = await auth.getUser(t.uid);
    if (usuario.emailVerified) return res.status(200).json({ ok: true, yaVerificado: true });
    email = usuario.email;
    if (!email) return res.status(400).json({ error: 'La cuenta no tiene correo' });
    nombre = String(usuario.displayName || '').split(' ')[0];
    enlace = await auth.generateEmailVerificationLink(email, { url: `${SITIO}${volver}` });
  } catch (e) {
    const codigo = String(e?.code || '');
    if (codigo.includes('id-token')) return res.status(401).json({ error: 'Sesión vencida' });
    if (codigo.includes('too-many') || codigo.includes('limit')) return res.status(429).json({ error: 'Demasiados intentos' });
    console.error('verificar: firebase', codigo || e);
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
        to_email: email, to_name: nombre || 'Hola', asunto: 'Verifica tu correo en VISARKA',
        etiqueta: 'Verificación', color: '#0284c7', titulo: 'Confirma tu correo electrónico',
        mensaje: `Estás a un paso de usar tu panel de VISARKA. Pulsa el botón para confirmar que ${email} es tu correo. Así protegemos tu cuenta y te llegan los avisos de tus citas y pagos. Si no creaste una cuenta en VISARKA, ignora este correo.`,
        detalles_html: '', boton_texto: 'Verificar mi correo', boton_url: accion.toString(), boton_display: 'inline-block',
        logo_url: LOGO, sitio_url: SITIO, anio: String(new Date().getFullYear()),
      },
    }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (!r.ok) {
    console.error('verificar: emailjs', r.status, await r.text());
    return res.status(502).json({ error: 'No se pudo enviar el correo' });
  }
  return res.status(200).json({ ok: true });
}

// Check azul automático del profesional: el servidor vuelve a revisar cada requisito con los datos
// reales (no con lo que diga la app) y solo entonces marca la cuenta como verificada.
const unicos = (listas) => { const m = new Map(); listas.flat().forEach((x) => m.set(x.ruta, x.datos)); return [...m.values()]; };
async function sello(req, res) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(503).json({ error: 'No configurado' });
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sin sesión' });
  try {
    const auth = getAuth(app());
    const t = await auth.verifyIdToken(token);
    const uid = t.uid;
    const usuario = await auth.getUser(uid);
    const perfil = await leer(`profesionales/${uid}`);
    if (!perfil) return res.status(404).json({ error: 'No eres profesional' });
    if (perfil.verificado) return res.status(200).json({ ok: true, verificado: true });
    const [wallet, citas, refP, refE, certs] = await Promise.all([
      Promise.all(['barberId', 'barberoId'].map((c) => consultar('wallet', c, uid, 1000))).then(unicos),
      Promise.all(['barberoId', 'barberId'].map((c) => consultar('citas', c, uid, 1000))).then(unicos),
      Promise.all([consultar('profesionales', 'ref', uid, 5), usuario.email ? consultar('profesionales', 'ref', usuario.email, 5) : []]).then(unicos),
      Promise.all([consultar('establecimientos', 'ref', uid, 5), usuario.email ? consultar('establecimientos', 'ref', usuario.email, 5) : []]).then(unicos),
      consultar('certificadosVerif', 'profesionalId', uid, 20),
    ]);
    const requisitos = requisitosPro({
      correo: usuario.emailVerified || perfil.correoVerificado === true,
      celular: Boolean(usuario.phoneNumber) || perfil.telefonoVerificado === true,
      perfil: { ...perfil, email: perfil.email || usuario.email },
      registros: contarRegistros(wallet),
      domicilios: contarDomiciliosFinalizados(citas),
      clientes: contarClientes(wallet, citas),
      referidos: refP.length + refE.length,
      certificados: { aprobados: certs.filter((c) => c.datos?.estado === 'aprobado').length },
    });
    const faltan = requisitos.filter((r) => !r.ok).map((r) => r.id);
    if (faltan.length) return res.status(200).json({ ok: false, faltan });
    await escribir([{ actualizar: `profesionales/${uid}`, datos: { verificado: true, verificadoAuto: true, verificadoEn: new Date().toISOString(), ...(usuario.phoneNumber ? { telefonoVerificado: true } : {}) } }]);
    return res.status(200).json({ ok: true, verificado: true });
  } catch (e) {
    console.error('sello', e?.message || e);
    return res.status(500).json({ error: 'No se pudo revisar' });
  }
}
