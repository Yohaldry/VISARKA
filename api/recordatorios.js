// Recordatorios 12 horas antes de cada cita:
//   · Correo al cliente con el botón «Sí, asistiré» (página /confirmar). Queda marcado en cita.correoConfirmacion.
//   · WhatsApp con botones «Sí, asistiré» / «No podré ir», si el bot está configurado.
// Lo llama un programador cada 15 minutos (GitHub Actions: .github/workflows/recordatorios-whatsapp.yml)
// con el encabezado  Authorization: Bearer <CRON_SECRET>.
// Cada cita recibe su recordatorio una sola vez (queda marcado en cita.wa.recordatorio).

import {
  PLANTILLAS, db, whatsappListo, numero, negocioDe, lugarCita, fechaBonita, nombreCliente, primerNombre,
  telefonoCliente, enviarPlantilla, inicioCita, hoyEn,
} from './_whatsapp.js';
import { consultar, escribir, leer } from './_firestoreRest.js';
import { SITIO, correoListo, enlaceSecundario, enviarCorreoServidor, esCorreo, firmarConfirmacion } from './_correo.js';

const HORAS = 12;
const ACTIVAS = ['pendiente', 'confirmada', 'aceptada'];

export default async function handler(req, res) {
  const clave = process.env.CRON_SECRET;
  if (!clave || req.headers.authorization !== `Bearer ${clave}`) return res.status(401).json({ error: 'No autorizado' });
  const correos = correoListo() && process.env.FIREBASE_SERVICE_ACCOUNT ? await recordatoriosPorCorreo().catch((e) => ({ error: String(e?.message || e).slice(0, 160) })) : 'no configurado';
  if (!whatsappListo()) return res.status(200).json({ correos, whatsapp: 'no configurado' });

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
  return res.status(200).json({ correos, whatsapp: resultado });
}

// ---------- Correo de confirmación (base de datos por su API web) ----------
const correoCliente = (c) => [c.clienteEmail, c.correo, c.email].find((x) => esCorreo(x)) || '';
async function negocioDeCita(cita, cache) {
  const est = cita.establecimientoId;
  const clave = est ? `establecimientos/${est}` : `profesionales/${cita.barberoId || cita.profesionalId || ''}`;
  if (!cache.has(clave)) {
    const d = clave.endsWith('/') ? null : await leer(clave).catch(() => null);
    cache.set(clave, d ? {
      tipo: est ? 'establecimiento' : 'profesional', nombre: est ? d.nombre || 'el establecimiento' : [d.nombre, d.apellido].filter(Boolean).join(' ') || 'tu profesional',
      email: [d.email, d.correo].find((x) => esCorreo(x)) || '', pais: d.pais || 'Colombia', direccion: d.direccion || '',
    } : null);
  }
  return cache.get(clave);
}

async function recordatoriosPorCorreo() {
  const dias = [...new Set([-1, 0, 1, 2].map((d) => hoyEn('America/Bogota', d)))];
  const citas = (await Promise.all(dias.map((d) => consultar('citas', 'fecha', d, 2000).catch(() => [])))).flat();
  const ahora = Date.now();
  const cache = new Map();
  const r = { revisadas: citas.length, enviados: 0, fallos: 0 };
  for (const { ruta, datos: cita } of citas) {
    const id = ruta.split('/')[1];
    const estado = String(cita.estado || '').toLowerCase();
    if (cita.esBloqueo || !ACTIVAS.includes(estado) || cita.correoConfirmacion?.enviado || cita.confirmoCliente || cita.clienteNoAsistira) continue;
    const para = correoCliente(cita);
    if (!para) continue;
    const n = await negocioDeCita(cita, cache);
    const inicio = inicioCita(cita, n?.pais);
    if (!inicio) continue;
    const faltan = (inicio.getTime() - ahora) / 36e5;
    if (faltan > HORAS || faltan < 1) continue;
    // Se marca antes de enviar para no repetir si dos ejecuciones se cruzan.
    await escribir([{ actualizar: ruta, datos: { correoConfirmacion: { enviado: new Date() } } }]);
    const t = firmarConfirmacion(id);
    const url = `${SITIO}/confirmar/${id}?t=${t}`;
    const lugar = lugarCita(cita, n);
    try {
      await enviarCorreoServidor({
        para, nombre: nombreCliente(cita), etiqueta: 'Tu cita', color: '#2563eb',
        asunto: `¿Asistirás a tu cita ${lugar}?`, titulo: 'Confirma tu asistencia',
        mensaje: `Hola, ${primerNombre(nombreCliente(cita))}. Tu cita es pronto. Confírmanos con un toque que asistirás, así ${n?.nombre || 'el negocio'} te espera con todo listo.`,
        detalles: [['Lugar', lugar], ['Fecha', fechaBonita(cita.fecha || cita.fechaStr)], ['Hora', cita.hora || ''], ['Servicios', serviciosTexto(cita)]],
        extraHtml: enlaceSecundario('No podré asistir', `${url}&r=no`),
        boton: { texto: 'Sí, asistiré', url },
      });
      r.enviados++;
    } catch (e) {
      r.fallos++;
      await escribir([{ actualizar: ruta, datos: { correoConfirmacion: { enviado: new Date(), error: String(e?.message || 'error').slice(0, 160) } } }]).catch(() => {});
    }
  }
  return r;
}
const serviciosTexto = (c) => (Array.isArray(c?.servicios) ? c.servicios.map((x) => x?.nombre || x).filter(Boolean).join(', ') : c?.servicio || '') || 'Servicio';
