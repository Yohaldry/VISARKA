// Asistente "Ark" de VISARKA: función de Vercel que llama a Claude.
// Requiere la variable de entorno ANTHROPIC_API_KEY en Vercel (nunca en el código del cliente).
import Anthropic from '@anthropic-ai/sdk';
import { CONOCIMIENTO, ESQUEMA } from './_conocimiento.js';

const MODELO = 'claude-opus-5-5';
const MAX_MENSAJES = 12;
const MAX_CARACTERES = 800;
const ORIGENES = /^https:\/\/(www\.)?visarka\.com$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;

// Límite simple por IP (por instancia): 20 preguntas cada 10 minutos.
const visitas = new Map();
const demasiadas = (ip) => {
  const ahora = Date.now();
  const lista = (visitas.get(ip) || []).filter((t) => ahora - t < 10 * 60e3);
  lista.push(ahora);
  visitas.set(ip, lista);
  if (visitas.size > 5000) visitas.clear();
  return lista.length > 20;
};

let cliente;
const claude = () => (cliente ||= new Anthropic());

const limpiar = (mensajes) => (Array.isArray(mensajes) ? mensajes : [])
  .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
  .slice(-MAX_MENSAJES)
  .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CARACTERES) }));

export default async function handler(req, res) {
  const origen = req.headers.origin || '';
  if (origen && ORIGENES.test(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (origen && !ORIGENES.test(origen)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'El asistente aún no está configurado.' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  if (demasiadas(ip)) return res.status(429).json({ error: 'Muchas preguntas seguidas. Intenta en unos minutos.' });

  let cuerpo = req.body;
  if (typeof cuerpo === 'string') { try { cuerpo = JSON.parse(cuerpo); } catch { cuerpo = {}; } }
  if (cuerpo?.modo === 'registro-voz') return registroVoz(cuerpo, res);
  const mensajes = limpiar(cuerpo?.mensajes);
  if (!mensajes.length || mensajes[0].role !== 'user' || mensajes.at(-1).role !== 'user') return res.status(400).json({ error: 'Mensaje vacío' });

  // Contexto de la vista actual: va después del prompt fijo para no romper la caché.
  const ctx = cuerpo?.contexto || {};
  const vista = `Vista actual: ruta ${String(ctx.ruta || '/').slice(0, 80)}${ctx.seccion ? `, sección ${String(ctx.seccion).slice(0, 30)}` : ''}. Rol en esta vista: ${String(ctx.rol || 'visitante').slice(0, 30)}.`;

  try {
    const r = await claude().beta.messages.create({
      model: MODELO,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
      system: [
        { type: 'text', text: CONOCIMIENTO, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: vista },
      ],
      messages: mensajes,
    });
    if (r.stop_reason === 'refusal') return res.status(200).json({ respuesta: 'Prefiero no responder eso. ¿Te ayudo con algo de VISARKA?', ir: null, sugerencias: [] });
    const texto = r.content.find((b) => b.type === 'text')?.text || '';
    let datos;
    try { datos = JSON.parse(texto); } catch { datos = { respuesta: texto || 'No te entendí bien, ¿me lo repites?', ir: null, sugerencias: [] }; }
    return res.status(200).json({
      respuesta: String(datos.respuesta || '').slice(0, 1500),
      ir: datos.ir && typeof datos.ir.ruta === 'string' ? datos.ir : null,
      sugerencias: Array.isArray(datos.sugerencias) ? datos.sugerencias.slice(0, 3).map((s) => String(s).slice(0, 80)) : [],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'El asistente está ocupado. Intenta en un momento.' });
    if (e instanceof Anthropic.AuthenticationError) { console.error('Asistente: clave inválida'); return res.status(503).json({ error: 'El asistente aún no está configurado.' }); }
    if (e instanceof Anthropic.APIError) { console.error('Asistente API', e.status, e.message); return res.status(502).json({ error: 'No pude responder ahora. Intenta de nuevo.' }); }
    console.error('Asistente', e);
    return res.status(500).json({ error: 'No pude responder ahora. Intenta de nuevo.' });
  }
}

// ---------- «Hey VISARKA»: convierte lo que dijo el profesional en un registro manual ----------
const ESQUEMA_VOZ = {
  type: 'object',
  properties: {
    entendido: { type: 'boolean', description: 'true si la frase pide registrar, eliminar o editar servicios o el producido del día.' },
    accion: { type: 'string', enum: ['registrar', 'eliminar', 'editar'], description: 'Qué quiere hacer con sus registros.' },
    todos: { type: 'boolean', description: 'Eliminar/editar: true si habla de todos los registros (de un día o de un cliente).' },
    nuevo_cliente: { type: ['string', 'null'], description: 'Editar: el nombre nuevo del cliente, si pide cambiarlo.' },
    nuevo_servicio: { type: ['string', 'null'], description: 'Editar: el servicio nuevo (nombre exacto del catálogo si coincide).' },
    nuevo_total: { type: ['integer', 'null'], description: 'Editar: el valor nuevo en pesos.' },
    nueva_fecha: { type: ['string', 'null'], description: 'Editar: la fecha nueva YYYY-MM-DD, si pide moverlo de día.' },
    nueva_hora: { type: ['string', 'null'], description: 'Editar: la hora nueva HH:MM, si pide cambiarla.' },
    nueva_cantidad: { type: ['integer', 'null'], description: 'Editar un producido: la cantidad nueva de servicios.' },
    tipo: { type: 'string', enum: ['servicio', 'producido'], description: '«producido»: el total de todo el día (varios servicios/turnos juntos). «servicio»: un servicio de un cliente.' },
    cantidad: { type: ['integer', 'null'], description: 'Solo producido: cuántos servicios/turnos/cortes/clientes fueron. null si no lo dijo.' },
    cliente: { type: ['string', 'null'], description: 'Nombre y apellido del cliente con mayúscula inicial, o null si no lo dijo.' },
    servicio: { type: ['string', 'null'], description: 'Nombre EXACTO del catálogo si coincide; si no, lo que dijo; null si no dijo servicio.' },
    total: { type: ['integer', 'null'], description: 'Valor cobrado en pesos, sin decimales. null si no lo dijo y el servicio no está en el catálogo.' },
    fecha: { type: ['string', 'null'], description: 'YYYY-MM-DD.' },
    hora: { type: ['string', 'null'], description: 'HH:MM en 24 horas, o null si no dijo hora.' },
    pregunta: { type: ['string', 'null'], description: 'Servicio: si falta el cliente o el valor. Producido: si falta el total o la cantidad. Una pregunta muy corta para pedirlo; si no falta nada, null.' },
  },
  required: ['entendido', 'accion', 'todos', 'nuevo_cliente', 'nuevo_servicio', 'nuevo_total', 'nueva_fecha', 'nueva_hora', 'nueva_cantidad', 'tipo', 'cantidad', 'cliente', 'servicio', 'total', 'fecha', 'hora', 'pregunta'],
  additionalProperties: false,
};

const REGLAS_VOZ = `Eres el oído de VISARKA. Un profesional de belleza (barbero, estilista) dicta por voz un servicio que hizo, o el producido total de su día, para registrarlo; también puede pedir eliminar o editar lo que ya registró en sus finanzas. La transcripción viene del reconocimiento de voz del teléfono: puede traer errores de palabras, números escritos con letras, puntos o comas de miles, o sin puntuación.
Devuelve SOLO los datos pedidos en el esquema.
- Valores en pesos colombianos: "77 mil", "setenta y siete mil", "77.000", "77,000", "77 lucas", "77 barras" = 77000. "100 mil" = 100000. "un palo" = 1000000. "25 mil 500" = 25500.
- Horas: "4 de la tarde" = 16:00, "4 y media de la tarde" = 16:30, "8 de la mañana" = 08:00, "mediodía" = 12:00, "8 de la noche" = 20:00, "ahorita"/"ahora" = la hora actual. Sin "mañana/tarde/noche", una hora de 1 a 7 es de la tarde y de 8 a 11 es de la mañana.
- Fechas relativas a hoy: "hoy", "ayer", "antier", "el lunes" (el más reciente ya pasado o hoy). "mañana" como día = hoy + 1. Si no dice fecha, es hoy.
- Servicio: compáralo con el catálogo del profesional (ignora mayúsculas, tildes y errores del dictado; "vip" = "VIP"). Si coincide, usa el nombre exacto del catálogo y, si no dijo valor, el precio del catálogo. Varios servicios: únelos con " + " y suma los precios si no dijo el total.
- Cliente: la persona atendida ("a Pedro Gómez", "registra a Pedro", "cliente Pedro"). Corrige mayúsculas. Si se parece a un cliente conocido de la lista, usa ese nombre escrito como en la lista. Nunca inventes un cliente.
- Producido del día: si habla del total de su día o de varios servicios juntos ("el producido del día fue 350 mil", "hoy hice 420 mil en 6 turnos", "registra el día: 5 servicios, 280 mil", "cerré el día con…", "lo de ayer fue…"), tipo = "producido", total = el dinero de todo el día, cantidad = el número de servicios/turnos/cortes/clientes, cliente = null, servicio = null, hora = null. La fecha es la del día que nombra (hoy si no dice).
- Un servicio de una persona es tipo = "servicio" y cantidad = null.
- Eliminar ("elimina/borra/quita todos los servicios de hoy", "borra el servicio de Pedro", "elimina el producido de ayer"): accion = "eliminar". cliente = de quién (o null), fecha = el día que nombra o null si no nombra día, todos = true si dice "todos". tipo = "producido" si habla del producido; si no, "servicio". total, servicio, hora, cantidad y los campos nuevo_* van en null.
- Editar ("vamos a editar el servicio de Pedro", "cámbiale el valor a 40 mil al de Juan", "corrige la hora del corte de Ana a las 5", "el de María no era barba, era corte"): accion = "editar". cliente = de quién es el servicio a editar, fecha = el día que nombra o null. Lo que cambia va en nuevo_cliente, nuevo_servicio, nuevo_total, nueva_fecha, nueva_hora, nueva_cantidad (null lo que no cambia). total, servicio y hora del servicio buscado van en null salvo que los use para identificarlo.
- Registrar es lo de antes: accion = "registrar", todos = false y los campos nuevo_* en null.
- Si la frase no pide registrar, eliminar ni editar, entendido = false.`;

async function registroVoz(cuerpo, res) {
  const texto = String(cuerpo.texto || '').slice(0, 400).trim();
  if (!texto) return res.status(400).json({ error: 'Sin texto' });
  const lista = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  const servicios = lista(cuerpo.servicios, 60).map((x) => `${String(x?.nombre || '').slice(0, 60)} = ${Number(x?.precio) || 0}`).join('\n');
  const clientes = lista(cuerpo.clientes, 80).map((x) => String(x || '').slice(0, 50)).join(', ');
  const contexto = `Hoy es ${String(cuerpo.hoy || '').slice(0, 10)} (${String(cuerpo.diaSemana || '').slice(0, 12)}), hora actual ${String(cuerpo.ahora || '').slice(0, 5)}.
Catálogo del profesional (nombre = precio):
${servicios || '(vacío)'}
Clientes conocidos: ${clientes || '(ninguno)'}`;
  try {
    const r = await claude().beta.messages.create({
      model: MODELO,
      max_tokens: 1500,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA_VOZ } },
      system: [
        { type: 'text', text: REGLAS_VOZ, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: contexto },
      ],
      messages: [{ role: 'user', content: `Dictado: «${texto}»` }],
    });
    if (r.stop_reason === 'refusal') return res.status(200).json({ entendido: false });
    const datos = JSON.parse(r.content.find((b) => b.type === 'text')?.text || '{}');
    return res.status(200).json(datos);
  } catch (e) {
    console.error('Registro por voz', e?.status || '', e?.message || e);
    return res.status(502).json({ error: 'No pude entender ahora.' });
  }
}
