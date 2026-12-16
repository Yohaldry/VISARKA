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
