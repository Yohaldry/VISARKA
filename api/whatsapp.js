// Webhook del bot de WhatsApp de VISARKA.
//   GET  → Meta valida el webhook (hub.verify_token = WHATSAPP_VERIFY_TOKEN).
//   POST → mensajes que llegan al número de VISARKA:
//     · Botón «Sí, asistiré» del recordatorio → la cita queda «confirmada por el cliente».
//     · Botón «No podré ir» → se marca en la cita y se avisa al negocio.
//     · Cualquier texto → responde «Ark», el asistente con IA que conoce VISARKA.
// La URL para Meta: https://www.visarka.com/api/whatsapp

import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { CONOCIMIENTO, ESQUEMA } from './_conocimiento.js';
import {
  PLANTILLAS, SITIO, db, whatsappListo, numero, mismoNumero, negocioDe, fechaBonita, nombreCliente, primerNombre,
  telefonoCliente, enviarPlantilla, enviarTexto,
} from './_whatsapp.js';

export const config = { api: { bodyParser: false } };

const MODELO = 'claude-opus-5-5';
const MAX_DIA = 40; // mensajes con IA por número al día
const HISTORIAL = 10;
const INSTRUCCION_WA = `Estás respondiendo por WhatsApp desde el número oficial de VISARKA. Quien escribe puede ser un cliente, un establecimiento o un profesional.
- Responde en texto plano de WhatsApp: corto (máximo 6 líneas), sin markdown de enlaces; puedes usar *negrita* de WhatsApp y emojis con moderación.
- No pidas contraseñas ni datos de pago. No inventes citas ni datos de cuentas: para ver o cambiar citas, la persona inicia sesión en ${SITIO}/acceso.
- Si no tiene contraseña, que use «Olvidé mi contraseña» en la pantalla de inicio de sesión.
- En "ir" solo propón un destino si de verdad ayuda; se enviará como enlace.`;

let cliente;
const claude = () => (cliente ||= new Anthropic());

async function cuerpoCrudo(req) {
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object') return null;
  const partes = [];
  for await (const p of req) partes.push(typeof p === 'string' ? Buffer.from(p) : p);
  return Buffer.concat(partes).toString('utf8');
}

function firmaValida(crudo, firma) {
  const secreto = process.env.WHATSAPP_APP_SECRET;
  if (!secreto) return true;
  if (crudo === null) { console.warn('whatsapp: sin cuerpo crudo, no se pudo verificar la firma'); return true; }
  const esperada = `sha256=${crypto.createHmac('sha256', secreto).update(crudo).digest('hex')}`;
  const a = Buffer.from(String(firma || '')); const b = Buffer.from(esperada);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Botones del recordatorio: payload «SI|citaId» o «NO|citaId».
async function respuestaBoton(base, de, payload) {
  const [accion, citaId] = String(payload || '').split('|');
  if (!['SI', 'NO'].includes(accion) || !/^[A-Za-z0-9_-]{6,60}$/.test(citaId || '')) return false;
  const ref = base.doc(`citas/${citaId}`);
  const s = await ref.get();
  if (!s.exists) { await enviarTexto(de, 'No encontramos esa cita. Revisa tus citas en ' + `${SITIO}/acceso/cliente`); return true; }
  const cita = s.data();
  // Solo el cliente de la cita puede responder por ella.
  if (!mismoNumero(de, telefonoCliente(cita))) { await enviarTexto(de, 'Este número no coincide con el de la cita. Si necesitas ayuda, escríbenos aquí mismo.'); return true; }
  const estado = String(cita.estado || '').toLowerCase();
  if (['cancelada', 'cancelado', 'finalizada', 'completada'].includes(estado)) {
    await enviarTexto(de, `Esa cita ya está ${estado.startsWith('cancel') ? 'cancelada' : 'finalizada'}. Puedes agendar otra en ${SITIO}`);
    return true;
  }
  const nombre = primerNombre(nombreCliente(cita));
  if (accion === 'SI') {
    await ref.update({
      confirmoCliente: true, confirmoClienteEn: new Date(), confirmoPor: 'whatsapp', clienteNoAsistira: false,
      ...(estado === 'pendiente' && !cita.anticipo ? { estado: 'confirmada' } : {}),
    });
    await enviarTexto(de, `¡Listo, ${nombre}! ✅ Tu cita del *${fechaBonita(cita.fecha || cita.fechaStr)}* a las *${cita.hora || ''}* quedó confirmada. ¡Te esperamos!`);
    return true;
  }
  await ref.update({ clienteNoAsistira: true, clienteNoAsistiraEn: new Date(), confirmoCliente: false });
  await enviarTexto(de, `Gracias por avisar, ${nombre} 🙏. Le contamos al negocio que no podrás asistir. Cuando quieras, agenda otra hora en ${SITIO}`);
  const n = await negocioDe(base, cita).catch(() => null);
  const tel = numero(n?.telefono, n?.pais);
  if (tel && !cita.wa?.noAsistira) {
    await enviarPlantilla(tel, PLANTILLAS.noAsistira, [nombreCliente(cita), fechaBonita(cita.fecha || cita.fechaStr), cita.hora || ''])
      .then(() => ref.update({ 'wa.noAsistira': new Date() }))
      .catch(() => {});
  }
  return true;
}

// Preguntas libres: responde el asistente con el conocimiento de VISARKA.
async function responderConIA(base, de, texto) {
  if (!process.env.ANTHROPIC_API_KEY) {
    await enviarTexto(de, `¡Hola! 👋 Soy el asistente de VISARKA. Muy pronto podré responder tus preguntas por aquí. Mientras tanto, entra a ${SITIO}`);
    return;
  }
  const ref = base.doc(`waChats/${de}`);
  const s = await ref.get();
  const hoy = new Date().toISOString().slice(0, 10);
  const datos = s.exists ? s.data() : {};
  const usados = datos.dia === hoy ? (datos.usados || 0) : 0;
  if (usados >= MAX_DIA) { await enviarTexto(de, 'Por hoy alcanzaste el máximo de preguntas 🙏. Mañana seguimos, o entra a ' + SITIO); return; }

  const historial = (Array.isArray(datos.historial) ? datos.historial : []).slice(-HISTORIAL);
  const mensajes = [...historial, { role: 'user', content: String(texto).slice(0, 800) }];
  while (mensajes.length && mensajes[0].role !== 'user') mensajes.shift();

  let respuesta = 'No pude responder ahora 😅. Intenta de nuevo en un momento.';
  try {
    const r = await claude().beta.messages.create({
      model: MODELO,
      max_tokens: 1200,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
      system: [
        { type: 'text', text: CONOCIMIENTO, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: INSTRUCCION_WA },
      ],
      messages: mensajes,
    });
    if (r.stop_reason === 'refusal') respuesta = 'Prefiero no responder eso. ¿Te ayudo con algo de VISARKA?';
    else {
      const t = r.content.find((b) => b.type === 'text')?.text || '';
      let d; try { d = JSON.parse(t); } catch { d = { respuesta: t }; }
      respuesta = String(d.respuesta || respuesta).slice(0, 1500);
      if (d.ir?.ruta && /^\/[a-z0-9/_-]*$/i.test(d.ir.ruta)) respuesta += `\n\n👉 ${d.ir.etiqueta || 'Abrir'}: ${SITIO}${d.ir.ruta}`;
    }
  } catch (e) {
    console.error('whatsapp IA', e?.status || '', e?.message || e);
  }
  await enviarTexto(de, respuesta);
  await ref.set({
    dia: hoy, usados: usados + 1, actualizado: new Date(),
    historial: [...mensajes, { role: 'assistant', content: respuesta }].slice(-HISTORIAL),
  }, { merge: true });
}

async function procesar(base, m) {
  const de = String(m.from || '').replace(/\D/g, '');
  if (!de || !m.id) return;
  // Meta puede reenviar el mismo mensaje: se procesa una sola vez.
  const marca = base.doc(`waMensajes/${String(m.id).replace(/\//g, '_')}`);
  const nuevo = await base.runTransaction(async (tx) => {
    if ((await tx.get(marca)).exists) return false;
    tx.set(marca, { de, tipo: m.type || '', en: new Date() });
    return true;
  });
  if (!nuevo) return;

  if (m.type === 'button') { if (await respuestaBoton(base, de, m.button?.payload)) return; }
  if (m.type === 'interactive') {
    const id = m.interactive?.button_reply?.id || m.interactive?.list_reply?.id;
    if (await respuestaBoton(base, de, id)) return;
  }
  if (m.type === 'text') return responderConIA(base, de, m.text?.body || '');
  await enviarTexto(de, '¡Hola! 👋 Por ahora solo entiendo mensajes de texto. Escríbeme tu pregunta sobre VISARKA.');
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    if (q['hub.mode'] === 'subscribe' && process.env.WHATSAPP_VERIFY_TOKEN && q['hub.verify_token'] === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.status(200).send(String(q['hub.challenge'] || ''));
    }
    return res.status(403).send('No autorizado');
  }
  if (req.method !== 'POST') return res.status(405).end();

  const crudo = await cuerpoCrudo(req);
  if (!firmaValida(crudo, req.headers['x-hub-signature-256'])) return res.status(401).end();
  if (!whatsappListo()) return res.status(200).json({ ok: true });

  let body = {};
  try { body = crudo !== null ? JSON.parse(crudo || '{}') : req.body; } catch { return res.status(400).end(); }

  const base = db();
  const mensajes = (body.entry || []).flatMap((e) => (e.changes || []).flatMap((c) => c.value?.messages || []));
  for (const m of mensajes) {
    try { await procesar(base, m); } catch (e) { console.error('whatsapp: mensaje', e?.message || e); }
  }
  // Siempre 200 para que Meta no repita (los estados de entrega también llegan aquí).
  return res.status(200).json({ ok: true });
}
