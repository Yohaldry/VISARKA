// Vigilante de la Mesa de Oro: analiza el oro aunque nadie tenga la página abierta y avisa por Telegram.
//   GET  /api/oro?clave=…  → lo llama un programador externo cada minuto. Solo trabaja cuando cerró una vela nueva.
//   POST /api/oro { accion } con la sesión del administrador → conectar Telegram, probar, encender y ajustar.
// Todo se guarda en privado/mesaOro, que las reglas de Firestore solo abren al administrador. El token del bot
// nunca se envía a la página. Usa el mismo motor que la página (src/admin/oro/motor.js). No envía órdenes.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { appAdmin, escribir, leer } from './_firestoreRest.js';
import { velasOro } from './_velasOro.js';
import { ESTRATEGIAS, buscarSenales, preparar, simular, tamano } from '../src/admin/oro/motor.js';

const DOC = 'privado/mesaOro';
const VELAS = 5000;
const SITIO = 'https://www.visarka.com/admin?s=oro';
const HUELLAS_ADMIN = ['858faed40e7fea13dff88e10372d9c6a14a9729751285278cd6cdfa2c9c4bc17'];
const MARCOS = { 60: 'M1', 300: 'M5', 900: 'M15' };
const NOMBRE = Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, e.nombre]));
// Copia en memoria: si Firestore agota su cuota del día, el vigilante sigue trabajando mientras el servidor esté activo.
let memoria = null;
const guardar = (datos) => { memoria = { ...memoria, ...datos }; return escribir([{ combinar: DOC, datos }]); };
async function documento() {
  try { memoria = await leer(DOC); return memoria; }
  catch (e) { if (memoria?.clave) return memoria; throw e; }
}
const CUOTA = 'La base de datos de VISARKA agotó su cuota gratuita de hoy. Se renueva hacia las 3:00 a. m. de Bogotá, o al activar el plan Blaze en Firebase.';
const explicar = (e) => (e?.code === 429 ? CUOTA : String(e?.message || 'No se pudo completar').slice(0, 200));
const n2 = (n, d = 2) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
const hora = (t) => new Date(t * 1000).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });

async function telegram(token, metodo, datos = {}) {
  let r; let j;
  try { r = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos), signal: AbortSignal.timeout(8000) }); j = await r.json(); }
  catch { throw new Error('Telegram no respondió'); } // sin el detalle: la dirección lleva el token
  if (!j.ok) throw new Error(`Telegram: ${j.description || r.status}`);
  return j.result;
}
const mandar = (d, text) => telegram(d.token, 'sendMessage', { chat_id: d.chatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: 'Abrir la Mesa de Oro', url: SITIO }]] } });

const numeroEn = (v, a, b, def) => (Number.isFinite(Number(v)) && Number(v) >= a && Number(v) <= b ? Number(v) : def);
function limpiarAjustes(a = {}) {
  return {
    marco: MARCOS[a.marco] ? Number(a.marco) : 300, capital: numeroEn(a.capital, 10, 1e6, 100), riesgo: numeroEn(a.riesgo, 0.1, 2, 1), spread: numeroEn(a.spread, 0, 10, 0.3),
    activas: Array.isArray(a.activas) ? a.activas.filter((x) => NOMBRE[x]) : Object.keys(NOMBRE), todoElDia: a.todoElDia !== false, freno: a.freno === true, objetivo: [1, 2, 3].includes(Number(a.objetivo)) ? Number(a.objetivo) : 2,
  };
}

export function textoEntrada(pos, aj, precio, prueba = false) {
  const compra = pos.dir > 0; const tam = tamano({ ...aj, distancia: pos.r });
  return [
    prueba ? '🧪 <b>PRUEBA: no es una entrada real</b>' : null,
    `${compra ? '🟢' : '🔴'} <b>${compra ? 'COMPRA' : 'VENTA'} · ORO XAU/USD</b>`, `${NOMBRE[pos.id]} · ${MARCOS[aj.marco]}`, '',
    `Entrada: <b>${n2(pos.entrada)}</b>`, `Stop: <b>${n2(pos.sl)}</b>`, `Objetivo: <b>${n2(pos.tp)}</b>`, `Precio ahora: ${n2(precio)}`, '',
    tam.alcanza ? `Tamaño para tu riesgo: ${n2(tam.lotes)} lotes` : `⚠️ Con 0,01 lotes arriesgas $${n2(tam.perdidaMinima)}, el ${n2(tam.pctMinimo, 1)} % de tu capital`,
    prueba ? null : `Vale hasta las ${hora(pos.tSenal + aj.marco * 3)}, si el precio no se aleja más de $${n2(pos.r * 0.25)} de la entrada`,
    '', '<i>Análisis automático. No es una orden ni una garantía.</i>',
  ].filter((x) => x !== null).join('\n');
}

// Una revisión. Devuelve qué pasó; `d` es el documento guardado.
async function revisar(d, ahora = Math.floor(Date.now() / 1000)) {
  const aj = limpiarAjustes(d.ajustes); const m = aj.marco; const vela = Math.floor(ahora / m) * m; const turno = `${m}:${vela}`;
  if (d.revisada === turno) return { estado: 'al día' };
  const todas = await velasOro(m, VELAS); const cerradas = todas.filter((v) => v.t + m <= ahora); const formando = todas.find((v) => v.t === vela); const u = cerradas[cerradas.length - 1];
  if (!u || cerradas.length < 300) throw new Error('Deriv envió muy pocas velas');
  if (u.t < vela - m && ahora - vela < 150 && ahora - u.t < 3 * m + 150) return { estado: 'esperando la vela' };
  const cambios = { revisada: turno, revisadaEn: new Date(), fallos: 0, error: '' };
  const abierto = ahora - u.t <= 3 * m + 150; let estado = abierto ? 'revisado' : 'mercado cerrado';
  const x = preparar(cerradas); const sim = simular(x, buscarSenales(x), aj);

  // Resultado de la última entrada avisada.
  if (d.avisada && d.avisada.marco === m) {
    const op = sim.ops.find((o) => o.tSenal === d.avisada.tSenal && o.id === d.avisada.id && o.dir === d.avisada.dir);
    if (op) { await mandar(d, `${op.resultado > 0 ? '✅' : '❌'} <b>${op.dir > 0 ? 'Compra' : 'Venta'} de oro cerrada: ${op.motivo}</b>\nEntrada ${n2(op.entrada)} → salida ${n2(op.precioSalida)}\nResultado simulado: ${op.resultado > 0 ? '+' : ''}${n2(op.resultado, 1)}R`).catch((e) => console.warn('oro: resultado', e.message)); cambios.avisada = null; }
  }
  // Entrada nueva: solo si sigue vigente (misma regla que la página).
  const { pos } = sim; const clave = pos && `${m}|${pos.id}|${pos.dir}|${pos.tSenal}`;
  if (pos && abierto && clave !== d.ultimaClave) {
    const p = formando ? formando.c : u.c; const f = formando || { h: p, l: p };
    const tocada = pos.dir > 0 ? f.l <= pos.sl || f.h >= pos.tp : f.h >= pos.sl || f.l <= pos.tp;
    if (ahora < pos.tSenal + m * 3 && !tocada && Math.abs(p - pos.entrada) <= 0.25 * pos.r) {
      await mandar(d, textoEntrada(pos, aj, p)); estado = 'entrada avisada'; cambios.ultimaClave = clave; cambios.ultimoAviso = new Date();
      cambios.avisada = { id: pos.id, dir: pos.dir, tSenal: pos.tSenal, marco: m };
    }
  }
  cambios.estado = estado; await guardar(cambios); return { estado };
}

async function administrador(req) {
  const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''); if (!t) return false;
  const u = await getAuth(appAdmin()).verifyIdToken(t).catch(() => null); if (!u) return false;
  const huella = createHash('sha256').update(String(u.email || '').trim().toLowerCase()).digest('hex');
  if (HUELLAS_ADMIN.includes(huella) || await leer(`admins/${u.uid}`)) return true;
  // La Mesa de Oro vive en la Oficina Socios: los jefes de operación activos también la usan.
  const jefe = await leer(`jefesOperacion/${u.uid}`).catch(() => null);
  return Boolean(jefe && jefe.activo !== false);
}
// Lo que puede ver la página: nunca el token ni el chat.
const publico = (d) => ({
  bot: d.bot || '', enlace: d.bot && d.codigo ? `https://t.me/${d.bot}?start=${d.codigo}` : '', conectado: Boolean(d.token && d.chatId), encendida: d.encendida === true,
  url: d.clave ? `https://www.visarka.com/api/oro?clave=${d.clave}` : '', marco: limpiarAjustes(d.ajustes).marco, llamada: d.llamadaEn ? new Date(d.llamadaEn).getTime() : null,
  revisada: d.revisadaEn ? new Date(d.revisadaEn).getTime() : null, estado: d.estado || '', error: d.error || '', aviso: d.ultimoAviso ? new Date(d.ultimoAviso).getTime() : null,
});
const igual = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(503).json({ error: 'No configurado' });

  if (req.method === 'GET') {
    const d = await documento().catch(() => null);
    if (!d?.clave || !igual(req.query?.clave || '', d.clave)) return res.status(401).json({ error: 'No autorizado' });
    // Señal de que el programador está llamando (a lo sumo un registro cada 5 minutos).
    if (!d.llamadaEn || Date.now() - new Date(d.llamadaEn).getTime() > 300000) await guardar({ llamadaEn: new Date() }).catch(() => {});
    if (!d.encendida || !d.chatId || !d.token) return res.status(200).json({ estado: 'apagado' });
    try { return res.status(200).json(await revisar(d)); }
    catch (e) {
      const error = explicar(e); const fallos = (d.fallos || 0) + 1; console.error('oro:', error);
      await guardar({ fallos, error, errorEn: new Date() }).catch(() => {});
      if (fallos === 10) await mandar(d, '⚠️ El vigilante del oro lleva 10 intentos sin poder analizar el mercado. Mientras tanto no habrá avisos. Lo sigue intentando.').catch(() => {});
      return res.status(200).json({ estado: 'fallo', error }); // 200 para que el programador externo no desactive la tarea
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  let permiso; try { permiso = await administrador(req); } catch (e) { return res.status(503).json({ error: explicar(e) }); }
  if (!permiso) return res.status(401).json({ error: 'Solo el administrador puede cambiar esto' });
  let body; try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch { return res.status(400).json({ error: 'Datos no válidos' }); }
  try {
    const d = (await documento()) || {}; const cambios = {};
    if (body.accion === 'token') {
      const token = String(body.token || '').trim(); if (!/^\d{6,12}:[\w-]{30,60}$/.test(token)) return res.status(400).json({ error: 'Ese token no parece válido. Cópialo completo desde BotFather.' });
      const yo = await telegram(token, 'getMe'); await telegram(token, 'deleteWebhook').catch(() => {});
      Object.assign(cambios, { token, bot: yo.username, codigo: randomBytes(8).toString('hex'), clave: d.clave || randomBytes(18).toString('hex'), chatId: null, encendida: false, ajustes: limpiarAjustes(body.ajustes || d.ajustes) });
    } else if (body.accion === 'enlazar') {
      if (!d.token) return res.status(400).json({ error: 'Primero guarda el token del bot' });
      const lista = await telegram(d.token, 'getUpdates', { limit: 100, allowed_updates: ['message'] });
      const m = lista.map((q) => q.message).filter((q) => q?.chat?.type === 'private' && q.text === `/start ${d.codigo}`).pop();
      if (!m) return res.status(409).json({ error: 'Aún no llega tu mensaje. Abre el bot, toca «Iniciar» y vuelve a intentar.' });
      Object.assign(cambios, { chatId: String(m.chat.id), encendida: true, revisada: '', fallos: 0, error: '' });
      await mandar({ ...d, ...cambios }, '👋 <b>Mesa de Oro conectada.</b>\nAquí te llegarán las entradas del oro. Activa el sonido de este chat para no perderte ninguna.');
    } else if (body.accion === 'probar') {
      if (!d.chatId) return res.status(400).json({ error: 'Primero conecta Telegram' });
      const aj = limpiarAjustes(d.ajustes); const v = (await velasOro(aj.marco, 50)).pop(); const r = Math.max(3, aj.spread * 6);
      await mandar(d, textoEntrada({ id: 'retest', dir: 1, entrada: v.c, sl: v.c - r, tp: v.c + 2 * r, r, tSenal: v.t }, aj, v.c, true));
    } else if (body.accion === 'encender') cambios.encendida = body.encendida === true && Boolean(d.chatId);
    else if (body.accion === 'ajustes') { if (d.token) cambios.ajustes = limpiarAjustes({ ...d.ajustes, ...body.ajustes }); }
    else if (body.accion !== 'estado') return res.status(400).json({ error: 'Acción no válida' });
    if (Object.keys(cambios).length) await guardar(cambios);
    return res.status(200).json(publico({ ...d, ...cambios }));
  } catch (e) { console.error('oro:', e?.message); return res.status(502).json({ error: explicar(e) }); }
}
