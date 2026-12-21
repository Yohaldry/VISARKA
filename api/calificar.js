// Calificar un servicio desde el correo, sin iniciar sesión.
//
// 1) Quien finaliza la cita (profesional, establecimiento, su administradora o el admin) pide el enlace:
//      POST { accion: 'enlace', citaId }  con  Authorization: Bearer <idToken de Firebase>
//    → { url: 'https://www.visarka.com/calificar/<citaId>?t=<firma>' }
//    La firma es un HMAC del id de la cita con una clave que solo tiene el servidor.
// 2) La página /calificar lee los datos de la cita:   GET ?id=<citaId>&t=<firma>
// 3) Y guarda la calificación (una sola vez por cita):
//      POST { accion: 'calificar', id, t, estrellas, comentario, estrellasEst, comentarioEst }
//    · estrellas / comentario       → el profesional que atendió (colección calificaciones)
//    · estrellasEst / comentarioEst → el establecimiento, si la cita es de uno (calificacionesEstablecimientos)
// Variable en Vercel: FIREBASE_SERVICE_ACCOUNT (la misma del bot y de recuperar contraseña).

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './_whatsapp.js';

const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;
const SITIO = 'https://www.visarka.com';
const ID_OK = /^[A-Za-z0-9_-]{6,60}$/;

function clave() {
  const cuenta = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  return createHash('sha256').update(`visarka-calificar:${cuenta.private_key}`).digest();
}
const firmar = (id) => createHmac('sha256', clave()).update(String(id)).digest('base64url').slice(0, 24);
function firmaValida(id, t) {
  if (!ID_OK.test(String(id || '')) || typeof t !== 'string' || t.length !== 24) return false;
  const a = Buffer.from(firmar(id));
  const b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}

const finalizada = (c) => ['finalizada', 'completada'].includes(String(c?.estado || '').toLowerCase()) || c?.etapa === 'finalizada';
const nombreDe = (p) => [p?.nombre, p?.apellido].filter(Boolean).join(' ').trim();
const serviciosDe = (c) => (Array.isArray(c?.servicios) ? c.servicios.map((s) => s?.nombre || s).filter(Boolean).join(', ') : c?.servicio || '');
const fotoDe = (p) => p?.fotoPerfil || p?.foto || p?.fotoUrl || p?.imagen || '';
const limpiar = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 280);
const nota = (n) => (Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0);
const esperar = (ms) => new Promise((r) => { setTimeout(r, ms); });

// La cita puede tardar un instante en verse finalizada justo después de guardarla.
async function leerCita(base, id, exigirFinal) {
  for (let i = 0; i < 3; i += 1) {
    const s = await base.doc(`citas/${id}`).get();
    if (!s.exists) return null;
    if (!exigirFinal || finalizada(s.data())) return s.data();
    await esperar(900);
  }
  return null;
}

async function puedePedirEnlace(base, uid, cita) {
  if ([cita.barberoId, cita.profesionalId, cita.establecimientoId].includes(uid)) return true;
  const [admin, est, adm] = await Promise.all([
    base.doc(`admins/${uid}`).get(),
    cita.establecimientoId ? base.doc(`establecimientos/${cita.establecimientoId}`).get() : null,
    cita.establecimientoId ? base.doc(`administradorasLocal/${uid}`).get() : null,
  ]);
  if (admin.exists) return true;
  if (est?.exists && est.data().duenoId === uid) return true;
  return Boolean(adm?.exists && adm.data().establecimientoId === cita.establecimientoId && adm.data().activo !== false);
}

const idCalificacion = (citaId, cita) => (ID_OK.test(String(cita?.solicitudId || '')) ? cita.solicitudId : citaId);

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) { res.setHeader('Access-Control-Allow-Origin', origen); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.status(204).end();
  }
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(503).json({ error: 'No configurado' });
  res.setHeader('Cache-Control', 'no-store');

  const base = db();
  try {
    if (req.method === 'GET') {
      const id = String(req.query?.id || '');
      if (!firmaValida(id, String(req.query?.t || ''))) return res.status(403).json({ error: 'Enlace no válido' });
      const cita = await leerCita(base, id, false);
      if (!cita || !finalizada(cita)) return res.status(404).json({ error: 'Servicio no encontrado' });
      const profId = cita.barberoId || cita.profesionalId || '';
      const [prof, est, cal, calEst] = await Promise.all([
        profId ? base.doc(`profesionales/${profId}`).get() : null,
        cita.establecimientoId ? base.doc(`establecimientos/${cita.establecimientoId}`).get() : null,
        base.doc(`calificaciones/${idCalificacion(id, cita)}`).get(),
        cita.establecimientoId ? base.doc(`calificacionesEstablecimientos/${id}`).get() : null,
      ]);
      const p = prof?.exists ? prof.data() : {};
      const e = est?.exists ? est.data() : null;
      return res.status(200).json({
        cliente: String(cita.clienteNombre || cita.nombreCliente || '').trim().split(' ')[0],
        servicios: serviciosDe(cita),
        fecha: cita.fecha || cita.fechaStr || '',
        hora: cita.hora || '',
        domicilio: !cita.establecimientoId,
        profesional: profId ? { nombre: nombreDe(p) || cita.profesionalNombre || cita.barberoNombre || 'Tu profesional', foto: fotoDe(p) } : null,
        establecimiento: e ? { nombre: e.nombre || cita.establecimientoNombre || 'El establecimiento', foto: e.logo || e.foto || e.fotoPerfil || '', ciudad: e.ciudad || '' } : null,
        calificado: Boolean(cal.exists),
        calificadoEst: Boolean(calEst?.exists),
      });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    if (body.accion === 'enlace') {
      const citaId = String(body.citaId || '');
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!ID_OK.test(citaId) || !token) return res.status(400).json({ error: 'Datos no válidos' });
      let uid;
      try { uid = (await getAuth().verifyIdToken(token)).uid; } catch { return res.status(401).json({ error: 'Sesión no válida' }); }
      const cita = await leerCita(base, citaId, true);
      if (!cita) return res.status(404).json({ error: 'La cita no está finalizada' });
      if (!(await puedePedirEnlace(base, uid, cita))) return res.status(403).json({ error: 'Sin permiso' });
      return res.status(200).json({ url: `${SITIO}/calificar/${citaId}?t=${firmar(citaId)}` });
    }

    if (body.accion === 'calificar') {
      const id = String(body.id || '');
      if (!firmaValida(id, String(body.t || ''))) return res.status(403).json({ error: 'Enlace no válido' });
      const estrellas = nota(body.estrellas);
      const estrellasEst = nota(body.estrellasEst);
      if (!estrellas && !estrellasEst) return res.status(400).json({ error: 'Elige de 1 a 5 estrellas' });
      const cita = await leerCita(base, id, false);
      if (!cita || !finalizada(cita)) return res.status(404).json({ error: 'Servicio no encontrado' });
      const profId = cita.barberoId || cita.profesionalId || '';
      const idCal = idCalificacion(id, cita);
      const comun = {
        citaId: id, clienteId: cita.clienteId || cita.clienteUid || '', clienteNombre: limpiar(cita.clienteNombre || cita.nombreCliente),
        servicio: serviciosDe(cita), origen: 'correo', creadoEn: FieldValue.serverTimestamp(),
      };
      const hecho = { profesional: false, establecimiento: false };
      await base.runTransaction(async (tx) => {
        const refP = base.doc(`calificaciones/${idCal}`);
        const refE = base.doc(`calificacionesEstablecimientos/${id}`);
        const [sp, se] = await Promise.all([tx.get(refP), cita.establecimientoId ? tx.get(refE) : null]);
        const cambios = {};
        if (estrellas && profId && !sp.exists) {
          const comentario = limpiar(body.comentario);
          tx.create(refP, { ...comun, barberoId: profId, establecimientoId: cita.establecimientoId || '', estrellas, comentario });
          Object.assign(cambios, { calificacion: estrellas, comentarioCalificacion: comentario });
          hecho.profesional = true;
        }
        if (estrellasEst && se && !se.exists) {
          const comentario = limpiar(body.comentarioEst);
          tx.create(refE, { ...comun, establecimientoId: cita.establecimientoId, barberoId: profId, estrellas: estrellasEst, comentario });
          Object.assign(cambios, { calificacionEstablecimiento: estrellasEst, comentarioEstablecimiento: comentario });
          hecho.establecimiento = true;
        }
        if (Object.keys(cambios).length) {
          tx.update(base.doc(`citas/${id}`), cambios);
          if (cita.solicitudId && ID_OK.test(cita.solicitudId) && hecho.profesional) {
            tx.set(base.doc(`serviciosenlinea/${cita.solicitudId}`), { calificacion: cambios.calificacion, comentarioCalificacion: cambios.comentarioCalificacion }, { merge: true });
          }
        }
      });
      if (!hecho.profesional && !hecho.establecimiento) return res.status(409).json({ error: 'Este servicio ya fue calificado' });
      return res.status(200).json({ ok: true, ...hecho });
    }
    return res.status(400).json({ error: 'Acción no válida' });
  } catch (e) {
    console.error('calificar', e?.code || e?.message || e);
    return res.status(502).json({ error: 'No se pudo completar' });
  }
}
