// Mensajes automáticos de WhatsApp de las citas. La web llama aquí después de guardar una cita:
//   POST { citaId, evento } con evento: 'nueva' | 'pendiente' | 'confirmada' | 'finalizada'
// El servidor lee la cita en Firestore (no confía en lo que mande el navegador) y cada mensaje
// sale una sola vez por cita (queda marcado en cita.wa).
// Si WhatsApp no está configurado responde 503 y la web sigue igual (los correos ya salieron).

import {
  PLANTILLAS, db, whatsappListo, numero, negocioDe, lugarCita, fechaBonita, serviciosDe, nombreCliente,
  primerNombre, totalDe, telefonoCliente, enviarPlantilla,
} from './_whatsapp.js';

const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;
const EVENTOS = { nueva: ['agendada', 'nuevaNegocio'], pendiente: ['nuevaNegocio'], confirmada: ['agendada'], finalizada: ['finalizada'] };

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) { res.setHeader('Access-Control-Allow-Origin', origen); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!whatsappListo()) return res.status(503).json({ error: 'WhatsApp no configurado' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const citaId = String(body.citaId || '');
  const claves = EVENTOS[body.evento];
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(citaId) || !claves) return res.status(400).json({ error: 'Datos no válidos' });

  const base = db();
  const ref = base.doc(`citas/${citaId}`);
  let cita;
  let enviar = [];
  try {
    await base.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      if (!s.exists) return;
      cita = s.data();
      const estado = String(cita.estado || '').toLowerCase();
      if (cita.esBloqueo || estado === 'bloqueado') return;
      // Solo lo que corresponde al estado real de la cita.
      const valida = (k) => {
        if (k === 'finalizada') return ['finalizada', 'completada'].includes(estado) || cita.etapa === 'finalizada';
        if (k === 'agendada') return ['pendiente', 'confirmada', 'aceptada', 'en curso', 'en_curso'].includes(estado) && !(estado === 'pendiente' && cita.pago?.modo && cita.pago.modo !== 'establecimiento');
        return !['cancelada', 'cancelado'].includes(estado);
      };
      enviar = claves.filter((k) => !cita.wa?.[k] && valida(k));
      if (enviar.length) tx.update(ref, Object.fromEntries(enviar.map((k) => [`wa.${k}`, new Date()])));
    });
  } catch (e) {
    console.error('notificar: firestore', e?.message || e);
    return res.status(502).json({ error: 'No se pudo leer la cita', codigo: String(e?.code || '') });
  }
  if (!enviar.length) return res.status(200).json({ ok: true, enviados: [] });

  const n = await negocioDe(base, cita).catch(() => null);
  const pais = n?.pais || 'Colombia';
  const fecha = fechaBonita(cita.fecha || cita.fechaStr);
  const hora = cita.hora || '';
  const cliente = numero(telefonoCliente(cita), pais);
  const tareas = enviar.map(async (k) => {
    if (k === 'agendada' && cliente) {
      return enviarPlantilla(cliente, PLANTILLAS.agendada, [primerNombre(nombreCliente(cita)), lugarCita(cita, n), fecha, hora, serviciosDe(cita)]);
    }
    if (k === 'finalizada' && cliente) {
      return enviarPlantilla(cliente, PLANTILLAS.finalizada, [primerNombre(nombreCliente(cita)), n?.nombre || 'tu profesional']);
    }
    if (k === 'nuevaNegocio') {
      const tel = numero(n?.telefono, pais);
      if (!tel || tel === cliente) return null;
      const lugar = cita.direccionRegistrada ? 'Dirección registrada del cliente (mírala en tu agenda)'
        : [cita.direccion, cita.torreApto, cita.zona].filter(Boolean).join(', ') || (n?.tipo === 'establecimiento' ? n.nombre : 'Ver en tu agenda');
      return enviarPlantilla(tel, PLANTILLAS.nuevaNegocio, [nombreCliente(cita), telefonoCliente(cita) || 'Sin teléfono', fecha, hora, serviciosDe(cita), lugar, totalDe(cita)]);
    }
    return null;
  });
  const r = await Promise.allSettled(tareas);
  const fallos = r.map((x, i) => (x.status === 'rejected' ? enviar[i] : null)).filter(Boolean);
  if (fallos.length) await ref.update(Object.fromEntries(fallos.map((k) => [`waError.${k}`, String(r[enviar.indexOf(k)].reason?.message || 'error').slice(0, 200)]))).catch(() => {});
  return res.status(200).json({ ok: true, enviados: enviar.filter((k) => !fallos.includes(k)), fallos });
}
