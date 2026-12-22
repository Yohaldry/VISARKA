// Confirmación de asistencia desde el correo de recordatorio (sin iniciar sesión).
//   GET  ?id=<citaId>&t=<firma>                    → datos de la cita para la página /confirmar
//   POST { id, t, respuesta: 'si' | 'no' }          → la cita queda confirmada por el cliente (o «no asistirá»)
//                                                     y el negocio recibe un correo con los datos del cliente.
// La firma es un HMAC del id de la cita con una clave que solo tiene el servidor (_correo.js).

import { escribir, leer } from './_firestoreRest.js';
import { SITIO, enviarCorreoServidor, esCorreo, firmaConfirmacionValida } from './_correo.js';

const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const FINAL = ['finalizada', 'finalizado', 'completada', 'completado'];
const servicios = (c) => (Array.isArray(c?.servicios) ? c.servicios.map((x) => x?.nombre || x).filter(Boolean).join(', ') : c?.servicio || '') || 'Servicio';
const nombreCliente = (c) => String(c?.clienteNombre || c?.nombreCliente || '').trim() || 'Cliente';
const fechaBonita = (f) => {
  const [y, m, d] = String(f || '').slice(0, 10).split('-').map(Number);
  if (!y) return String(f || '');
  const t = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const estadoDe = (c) => {
  const e = String(c?.estado || '').toLowerCase();
  if (FINAL.includes(e) || c?.etapa === 'finalizada') return 'finalizada';
  if (e.startsWith('cancel')) return 'cancelada';
  if (c?.clienteNoAsistira) return 'noAsistira';
  if (c?.confirmoCliente) return 'confirmada';
  return 'pendiente';
};

async function negocio(cita) {
  if (cita.establecimientoId) {
    const e = await leer(`establecimientos/${cita.establecimientoId}`).catch(() => null);
    return e && { tipo: 'establecimiento', nombre: e.nombre || 'Establecimiento', email: [e.email, e.correo].find(esCorreo) || '', foto: e.foto || '', direccion: e.direccion || '' };
  }
  const id = cita.barberoId || cita.profesionalId;
  const p = id ? await leer(`profesionales/${id}`).catch(() => null) : null;
  return p && { tipo: 'profesional', nombre: [p.nombre, p.apellido].filter(Boolean).join(' ') || 'Profesional', email: [p.email, p.correo].find(esCorreo) || '', foto: p.foto || p.fotoPerfil || '' };
}

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) { res.setHeader('Access-Control-Allow-Origin', origen); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET, POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.status(204).end(); }
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(503).json({ error: 'No configurado' });
  res.setHeader('Cache-Control', 'no-store');

  const body = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : (req.query || {});
  const id = String(body.id || '');
  if (!firmaConfirmacionValida(id, String(body.t || ''))) return res.status(403).json({ error: 'Enlace no válido' });

  try {
    const cita = await leer(`citas/${id}`);
    if (!cita || cita.esBloqueo) return res.status(404).json({ error: 'No encontramos esa cita' });
    const n = await negocio(cita);
    const datos = () => ({
      cliente: nombreCliente(cita).split(' ')[0], negocio: n?.nombre || '', tipo: n?.tipo || '', foto: n?.foto || '', direccion: n?.direccion || '',
      fecha: fechaBonita(cita.fecha || cita.fechaStr), hora: cita.hora || '', servicios: servicios(cita), estado: estadoDe(cita),
    });
    if (req.method === 'GET') return res.status(200).json(datos());
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

    const respuesta = body.respuesta === 'no' ? 'no' : 'si';
    const actual = estadoDe(cita);
    if (['finalizada', 'cancelada'].includes(actual)) return res.status(409).json({ error: `Esa cita ya está ${actual}.`, ...datos() });
    const yaIgual = (respuesta === 'si' && actual === 'confirmada') || (respuesta === 'no' && actual === 'noAsistira');
    if (yaIgual) return res.status(200).json({ ok: true, ...datos() });

    const estado = String(cita.estado || '').toLowerCase();
    const cambios = respuesta === 'si'
      ? { confirmoCliente: true, confirmoClienteEn: new Date(), confirmoPor: 'correo', clienteNoAsistira: false, ...(estado === 'pendiente' && !cita.anticipo && !(cita.pago?.modo && cita.pago.modo !== 'establecimiento') ? { estado: 'confirmada' } : {}) }
      : { clienteNoAsistira: true, clienteNoAsistiraEn: new Date(), confirmoCliente: false };
    await escribir([{ actualizar: `citas/${id}`, datos: cambios }]);
    Object.assign(cita, cambios);

    // Aviso al negocio con los datos del cliente.
    if (n?.email) {
      const tel = cita.clienteTelefono || cita.telefono || cita.telefonoCliente || '';
      const si = respuesta === 'si';
      await enviarCorreoServidor({
        para: n.email, nombre: n.nombre, etiqueta: 'Agenda', color: si ? '#16a34a' : '#dc2626',
        asunto: si ? `${nombreCliente(cita)} confirmó su asistencia · ${cita.hora || ''}` : `${nombreCliente(cita)} no podrá asistir`,
        titulo: si ? 'Tu cliente confirmó que asistirá' : 'Tu cliente no podrá asistir',
        mensaje: si ? 'La cita ya aparece como confirmada por el cliente en tu agenda de VISARKA.' : 'Puedes ofrecer ese espacio a otro cliente desde tu agenda.',
        detalles: [['Cliente', nombreCliente(cita)], ['Teléfono', tel], ['Correo', [cita.clienteEmail, cita.correo, cita.email].find(esCorreo) || ''], ['Fecha', fechaBonita(cita.fecha || cita.fechaStr)], ['Hora', cita.hora || ''], ['Servicios', servicios(cita)]],
        boton: { texto: 'Ver mi agenda', url: `${SITIO}${n.tipo === 'establecimiento' ? '/panelestablecimientos' : '/panelprofesionales'}` },
      }).catch((e) => console.error('confirmar: correo negocio', e?.message));
    }
    return res.status(200).json({ ok: true, ...datos() });
  } catch (e) {
    console.error('confirmar', e?.code, e?.message);
    return res.status(502).json({ error: 'No pudimos guardar tu respuesta. Intenta de nuevo.' });
  }
}
