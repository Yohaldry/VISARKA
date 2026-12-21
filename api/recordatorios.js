// Recordatorio de WhatsApp 12 horas antes de cada cita, con botones «Sí, asistiré» / «No podré ir».
// Lo llama un programador cada 15 minutos (GitHub Actions: .github/workflows/recordatorios-whatsapp.yml)
// con el encabezado  Authorization: Bearer <CRON_SECRET>.
// Cada cita recibe su recordatorio una sola vez (queda marcado en cita.wa.recordatorio).

import {
  PLANTILLAS, db, whatsappListo, numero, negocioDe, lugarCita, fechaBonita, nombreCliente, primerNombre,
  telefonoCliente, enviarPlantilla, inicioCita, hoyEn,
} from './_whatsapp.js';

const HORAS = 12;
const ACTIVAS = ['pendiente', 'confirmada', 'aceptada'];

export default async function handler(req, res) {
  const clave = process.env.CRON_SECRET;
  if (!clave || req.headers.authorization !== `Bearer ${clave}`) return res.status(401).json({ error: 'No autorizado' });
  if (!whatsappListo()) return res.status(503).json({ error: 'WhatsApp no configurado' });

  const base = db();
  // Hoy, mañana y pasado (cubre todas las zonas horarias).
  const dias = [...new Set([-1, 0, 1, 2].map((d) => hoyEn('America/Bogota', d)))];
  const snap = await base.collection('citas').where('fecha', 'in', dias).get();
  const ahora = Date.now();
  const resultado = { revisadas: snap.size, enviados: 0, fallos: 0 };
  const negocios = new Map();

  for (const s of snap.docs) {
    const cita = s.data();
    const estado = String(cita.estado || '').toLowerCase();
    if (cita.esBloqueo || !ACTIVAS.includes(estado) || cita.wa?.recordatorio || cita.confirmoCliente || cita.clienteNoAsistira) continue;
    if (!telefonoCliente(cita)) continue;

    const clave = cita.establecimientoId ? `e:${cita.establecimientoId}` : `p:${cita.profesionalId || cita.barberoId}`;
    if (!negocios.has(clave)) negocios.set(clave, await negocioDe(base, cita).catch(() => null));
    const n = negocios.get(clave);
    const inicio = inicioCita(cita, n?.pais);
    if (!inicio) continue;
    const faltan = (inicio.getTime() - ahora) / 36e5;
    // Entre 1 y 12 horas antes (si la reservaron con menos de 12 h, igual se recuerda).
    if (faltan > HORAS || faltan < 1) continue;
    const para = numero(telefonoCliente(cita), n?.pais);
    if (!para) continue;

    // Se marca antes de enviar para no repetir si dos ejecuciones se cruzan.
    const marcado = await base.runTransaction(async (tx) => {
      const x = await tx.get(s.ref);
      if (x.data()?.wa?.recordatorio) return false;
      tx.update(s.ref, { 'wa.recordatorio': new Date() });
      return true;
    }).catch(() => false);
    if (!marcado) continue;

    try {
      await enviarPlantilla(para, PLANTILLAS.recordatorio,
        [primerNombre(nombreCliente(cita)), lugarCita(cita, n), fechaBonita(cita.fecha || cita.fechaStr), cita.hora || ''],
        [`SI|${s.id}`, `NO|${s.id}`]);
      resultado.enviados++;
    } catch (e) {
      resultado.fallos++;
      await s.ref.update({ 'waError.recordatorio': String(e?.message || 'error').slice(0, 200) }).catch(() => {});
    }
  }
  return res.status(200).json(resultado);
}
