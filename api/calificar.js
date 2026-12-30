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
// La base de datos se usa por su API web (_firestoreRest.js): el SDK se queda colgado en Vercel.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { appAdmin, escribir, leer, marcaServidor } from './_firestoreRest.js';

const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const SITIO = 'https://www.visarka.com';
const ID_OK = /^[A-Za-z0-9_-]{6,60}$/;

function clave() {
  const cuenta = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  return createHash('sha256').update(`visarka-calificar:${cuenta.private_key}`).digest();
}
const firmar = (id) => createHmac('sha256', clave()).update(String(id)).digest('base64url').slice(0, 24);
// Enlace válido: firma del servidor (t) o clave privada que guardó quien finalizó la cita (k).
async function enlaceValido(id, t, k) {
  if (firmaValida(id, t)) return true;
  if (!ID_OK.test(String(id || '')) || typeof k !== 'string' || !/^[A-Za-z0-9_-]{24,64}$/.test(k)) return false;
  const doc = await leer(`tokensCalificar/${id}`);
  if (!doc || typeof doc.token !== 'string' || doc.token.length !== k.length) return false;
  return timingSafeEqual(Buffer.from(doc.token), Buffer.from(k));
}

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
async function leerCita(id, exigirFinal) {
  // Reintenta: la cita recién creada o finalizada puede tardar un momento en llegar al servidor.
  for (let i = 0; i < 4; i += 1) {
    const c = await leer(`citas/${id}`);
    if (c && (!exigirFinal || finalizada(c))) return c;
    if (i < 3) await esperar(1200);
  }
  return null;
}

async function puedePedirEnlace(uid, cita) {
  if ([cita.barberoId, cita.profesionalId, cita.establecimientoId].includes(uid)) return true;
  const [admin, est, adm] = await Promise.all([
    leer(`admins/${uid}`),
    cita.establecimientoId ? leer(`establecimientos/${cita.establecimientoId}`) : null,
    cita.establecimientoId ? leer(`administradorasLocal/${uid}`) : null,
  ]);
  if (admin) return true;
  if (est && est.duenoId === uid) return true;
  return Boolean(adm && adm.establecimientoId === cita.establecimientoId && adm.activo !== false);
}

// Igual que src/clientes/claveCliente.js: une la cita con el celular del cliente sin guardarlo a la vista.
const cyrb53 = (texto, semilla = 0) => {
  let h1 = 0xdeadbeef ^ semilla;
  let h2 = 0x41c6ce57 ^ semilla;
  for (let i = 0; i < texto.length; i += 1) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};
const digitos = (t) => String(t || '').replace(/\D/g, '').slice(-10);
const claveTelefono = (t) => { const d = digitos(t); return d.length >= 7 ? `t${cyrb53(`visarka-cliente:${d}`).toString(36)}` : ''; };

// Desde el panel del cliente: la cita es suya si está a su nombre o lleva su celular.
async function esDelCliente(uid, cita) {
  if ([cita.clienteId, cita.clienteUid].includes(uid)) return true;
  const perfil = await leer(`clientes/${uid}`);
  const tel = digitos(perfil?.telefono);
  if (tel.length < 7) return false;
  return digitos(cita.clienteTelefono || cita.telefono) === tel || (cita.clienteClave && cita.clienteClave === claveTelefono(tel));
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

  try {
    if (req.method === 'GET' && req.query?.diag === '1') {
      // Diagnóstico sin datos: confirma que el servidor puede leer la base.
      const t0 = Date.now();
      try { await leer('tokensCalificar/diagnostico'); return res.status(200).json({ ok: true, ms: Date.now() - t0 }); } catch (e) { return res.status(200).json({ ok: false, ms: Date.now() - t0, codigo: e?.code || e?.name || 'error', detalle: e?.detalle || '' }); }
    }
    if (req.method === 'GET') {
      const id = String(req.query?.id || '');
      if (!(await enlaceValido(id, String(req.query?.t || ''), String(req.query?.k || '')))) return res.status(403).json({ error: 'Enlace no válido' });
      const cita = await leerCita(id, true);
      if (!cita || !finalizada(cita)) return res.status(404).json({ error: 'Servicio no encontrado' });
      const profId = cita.barberoId || cita.profesionalId || '';
      const [prof, est, cal, calEst] = await Promise.all([
        profId ? leer(`profesionales/${profId}`) : null,
        cita.establecimientoId ? leer(`establecimientos/${cita.establecimientoId}`) : null,
        leer(`calificaciones/${idCalificacion(id, cita)}`),
        cita.establecimientoId ? leer(`calificacionesEstablecimientos/${id}`) : null,
      ]);
      const p = prof || {};
      const e = est || null;
      return res.status(200).json({
        cliente: String(cita.clienteNombre || cita.nombreCliente || '').trim().split(' ')[0],
        servicios: serviciosDe(cita),
        fecha: cita.fecha || cita.fechaStr || '',
        hora: cita.hora || '',
        domicilio: !cita.establecimientoId,
        profesional: profId ? { nombre: nombreDe(p) || cita.profesionalNombre || cita.barberoNombre || 'Tu profesional', foto: fotoDe(p) } : null,
        establecimiento: e ? { nombre: e.nombre || cita.establecimientoNombre || 'El establecimiento', foto: e.logo || e.foto || e.fotoPerfil || '', ciudad: e.ciudad || '' } : null,
        calificado: Boolean(cal),
        calificadoEst: Boolean(calEst),
      });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    if (body.accion === 'enlace') {
      const citaId = String(body.citaId || '');
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!ID_OK.test(citaId) || !token) return res.status(400).json({ error: 'Datos no válidos' });
      let uid;
      try { uid = (await getAuth(appAdmin()).verifyIdToken(token)).uid; } catch { return res.status(401).json({ error: 'Sesión no válida' }); }
      // El enlace se firma aunque la finalización aún no haya llegado; al abrirlo se exige que esté finalizada.
      const cita = await leerCita(citaId, false);
      if (!cita) return res.status(404).json({ error: 'Cita no encontrada' });
      if (!(await puedePedirEnlace(uid, cita))) return res.status(403).json({ error: 'Sin permiso' });
      return res.status(200).json({ url: `${SITIO}/calificar/${citaId}?t=${firmar(citaId)}` });
    }

    if (body.accion === 'calificar' || body.accion === 'calificarCliente') {
      const id = String(body.id || '');
      let uidCliente = '';
      if (body.accion === 'calificarCliente') {
        const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
        if (!ID_OK.test(id) || !token) return res.status(400).json({ error: 'Datos no válidos' });
        let uid;
        try { uid = (await getAuth(appAdmin()).verifyIdToken(token)).uid; } catch { return res.status(401).json({ error: 'Sesión no válida' }); }
        const propia = await leerCita(id, false);
        if (!propia || !(await esDelCliente(uid, propia))) return res.status(403).json({ error: 'Este servicio no es tuyo' });
        uidCliente = uid;
      } else if (!(await enlaceValido(id, String(body.t || ''), String(body.k || '')))) return res.status(403).json({ error: 'Enlace no válido' });
      const estrellas = nota(body.estrellas);
      const estrellasEst = nota(body.estrellasEst);
      if (!estrellas && !estrellasEst) return res.status(400).json({ error: 'Elige de 1 a 5 estrellas' });
      const cita = await leerCita(id, false);
      if (!cita || !finalizada(cita)) return res.status(404).json({ error: 'Servicio no encontrado' });
      const profId = cita.barberoId || cita.profesionalId || '';
      const idCal = idCalificacion(id, cita);
      const comun = {
        citaId: id, clienteId: cita.clienteId || cita.clienteUid || uidCliente, clienteNombre: limpiar(cita.clienteNombre || cita.nombreCliente),
        servicio: serviciosDe(cita), origen: uidCliente ? 'panel' : 'correo', creadoEn: marcaServidor,
      };
      const [yaP, yaE] = await Promise.all([
        leer(`calificaciones/${idCal}`),
        cita.establecimientoId ? leer(`calificacionesEstablecimientos/${id}`) : true,
      ]);
      const hecho = { profesional: false, establecimiento: false };
      const ops = [];
      const cambios = {};
      if (estrellas && profId && !yaP) {
        const comentario = limpiar(body.comentario);
        ops.push({ crear: `calificaciones/${idCal}`, datos: { ...comun, barberoId: profId, establecimientoId: cita.establecimientoId || '', estrellas, comentario } });
        Object.assign(cambios, { calificacion: estrellas, comentarioCalificacion: comentario });
        hecho.profesional = true;
      }
      if (estrellasEst && !yaE) {
        const comentario = limpiar(body.comentarioEst);
        ops.push({ crear: `calificacionesEstablecimientos/${id}`, datos: { ...comun, establecimientoId: cita.establecimientoId, barberoId: profId, estrellas: estrellasEst, comentario } });
        Object.assign(cambios, { calificacionEstablecimiento: estrellasEst, comentarioEstablecimiento: comentario });
        hecho.establecimiento = true;
      }
      if (ops.length) {
        ops.push({ actualizar: `citas/${id}`, datos: cambios });
        if (hecho.profesional && ID_OK.test(String(cita.solicitudId || ''))) {
          ops.push({ combinar: `serviciosenlinea/${cita.solicitudId}`, datos: { calificacion: cambios.calificacion, comentarioCalificacion: cambios.comentarioCalificacion } });
        }
        const r = await escribir(ops);
        if (r.conflicto) return res.status(409).json({ error: 'Este servicio ya fue calificado' });
      }
      if (!hecho.profesional && !hecho.establecimiento) return res.status(409).json({ error: 'Este servicio ya fue calificado' });
      return res.status(200).json({ ok: true, ...hecho });
    }
    return res.status(400).json({ error: 'Acción no válida' });
  } catch (e) {
    console.error('calificar', e?.code, e?.message || e);
    return res.status(502).json({ error: 'No se pudo completar', codigo: String(e?.name === 'AbortError' ? 'TIEMPO' : e?.code || '') });
  }
}
