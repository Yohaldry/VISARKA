import { useEffect, useRef, useState } from 'react';
import { SERVIDORES } from './historia';
import { MERCADOS, alzas, opcionesDe } from './mercados';
import { agentesEn, buscarSenales, estrategiasEn, preparar, simular, zonasEn } from './motor';
import { decidir } from './decidir';

// Escáner: los 6 mercados por una sola conexión a los datos públicos de Deriv. El análisis se rehace al cerrar cada
// vela y el precio se mueve con cada cambio; la pantalla se refresca como mucho 3 veces por segundo.
const VELAS = 3000;
const aVela = (c) => ({ t: Number(c.epoch), o: Number(c.open), h: Number(c.high), l: Number(c.low), c: Number(c.close) });
const valida = (v) => [v.t, v.o, v.h, v.l, v.c].every(Number.isFinite) && v.h >= v.l && v.l > 0;
const nuevo = (m) => ({ ...m, estado: 'cargando', mapa: new Map(), parcial: null, tick: null, base: null, sim: null, ests: [], agentes: [], alzas: 50 });

function simularEn(k, aj) {
  if (!k.base) return; const { x, senales } = k.base; const i = x.velas.length - 1; const o = opcionesDe(aj, k.id);
  k.sim = simular(x, senales, o); k.ests = estrategiasEn(x, i); k.agentes = agentesEn(x, i, o.spread, o.todoElDia, o.continuo);
  k.zonas = k.sim.pos || k.sim.parado ? [] : zonasEn(x, i, { activas: aj.activas, usadas: k.sim.usadas });
}
function analizar(k, marco, aj) {
  const ahora = Math.max(k.tick?.t || 0, Math.floor(Date.now() / 1000) - 5); const todas = [...k.mapa.values()].sort((a, b) => a.t - b.t).slice(-VELAS - 1); const u = todas[todas.length - 1];
  const abierta = u && u.t + marco > ahora; if (abierta && (!k.parcial || k.parcial.t < u.t)) k.parcial = { ...u }; const cerradas = abierta ? todas.slice(0, -1) : todas;
  if (cerradas.length < 300) { k.estado = 'error'; return; }
  const x = preparar(cerradas); k.base = { x, senales: buscarSenales(x) }; k.alzas = alzas(cerradas); simularEn(k, aj);
}
// Lo que ve la pantalla de cada mercado.
function foto(k, aj, marco) {
  if (!k.base) return { id: k.id, estado: k.estado, listo: false };
  const edad = k.tick ? Date.now() - k.tick.t * 1000 : Infinity; const estado = k.estado === 'vivo' ? (edad < 90000 ? 'vivo' : edad < 600000 ? 'quieto' : 'cerrado') : k.estado;
  const { x } = k.base; const v = decidir({ estado, sim: k.sim, ests: k.ests, activas: aj.activas, tick: k.tick, formando: k.parcial, marco }); const p = k.tick?.p ?? x.velas[x.velas.length - 1].c;
  const desde = x.velas[Math.max(0, x.velas.length - Math.round(86400 / marco))].o; const mejor = k.ests.filter((e) => aj.activas.includes(e.id)).sort((a, b) => b.hechas / b.checks.length - a.hechas / a.checks.length)[0];
  return { id: k.id, estado, listo: true, p, cambio: ((p - desde) / desde) * 100, x, formando: k.parcial, sim: k.sim, agentes: k.agentes, zonas: estado === 'vivo' ? k.zonas : [], v, mejor, alzas: k.alzas };
}

export function useEscaner(marco, aj) {
  const [fotos, setFotos] = useState(() => MERCADOS.map((m) => ({ id: m.id, estado: 'cargando', listo: false }))); const ajustes = useRef(aj); const recalcular = useRef(() => {});
  useEffect(() => { ajustes.current = aj; recalcular.current(); }, [aj]);

  useEffect(() => {
    let vivo = true; let ws = null; let intento = 0; let id = 0; let sucio = true; const m = MERCADOS.map(nuevo); const esperas = new Map(); const porPedido = new Map(); const porSuscripcion = new Map(); const relojes = new Set();
    const luego = (f, ms) => { const r = setTimeout(() => { relojes.delete(r); if (vivo) f(); }, ms); relojes.add(r); return r; };
    const pausa = (ms) => new Promise((r) => { luego(r, ms); });
    const pedir = (s, datos, k) => new Promise((ok, mal) => {
      const n = ++id; if (k) porPedido.set(n, k); const r = luego(() => { esperas.delete(n); mal(new Error('tiempo')); }, 15000);
      esperas.set(n, { ok: (q) => { clearTimeout(r); ok(q); }, mal: (e) => { clearTimeout(r); mal(e); } }); s.send(JSON.stringify({ ...datos, req_id: n }));
    });
    const velas = async (s, k, count, end = 'latest') => (await pedir(s, { ticks_history: k.simbolo, style: 'candles', granularity: marco, count, end: String(end) })).candles?.map(aVela).filter(valida) || [];
    const guardar = (k, l) => { l.forEach((v) => k.mapa.set(v.t, v)); if (k.mapa.size > VELAS + 600) [...k.mapa.keys()].sort((a, b) => a - b).slice(0, k.mapa.size - VELAS - 100).forEach((t) => k.mapa.delete(t)); };

    const alTick = (s, k, q) => {
      const p = Number(q.quote ?? q.bid); const t = Number(q.epoch); if (!Number.isFinite(p) || !Number.isFinite(t)) return;
      k.tick = { p, t }; k.estado = 'vivo'; sucio = true; const b = Math.floor(t / marco) * marco;
      if (k.parcial && b > k.parcial.t) {
        const previa = k.parcial; if (!k.mapa.has(previa.t)) k.mapa.set(previa.t, previa); k.parcial = { t: b, o: p, h: p, l: p, c: p };
        luego(async () => { try { guardar(k, (await velas(s, k, 10)).filter((v) => v.t <= b)); } catch { k.mapa.set(previa.t, previa); } if (vivo && s === ws) { analizar(k, marco, ajustes.current); sucio = true; } }, 1200 + m.indexOf(k) * 250);
      } else if (!k.parcial) k.parcial = { t: b, o: p, h: p, l: p, c: p };
      else k.parcial = { ...k.parcial, h: Math.max(k.parcial.h, p), l: Math.min(k.parcial.l, p), c: p };
    };
    const suscribir = async (s, k) => {
      try { const r = await pedir(s, { ticks: k.simbolo, subscribe: 1 }, k); if (r.subscription?.id) porSuscripcion.set(r.subscription.id, k); if (r.tick) alTick(s, k, r.tick); }
      catch (e) { if (!vivo || s !== ws) return; k.estado = /closed/i.test(`${e.code} ${e.message}`) ? 'cerrado' : 'error'; sucio = true; luego(() => s === ws && s.readyState === 1 && suscribir(s, k), 60000); }
    };
    // De a uno, para no saturar el servicio. Si un mercado no está disponible, los demás siguen.
    const iniciar = async (s) => {
      for (const k of m) {
        try {
          let end = 'latest'; const meta = k.base ? 600 : VELAS; let traidas = 0;
          for (let i = 0; i < 4 && traidas < meta; i++) { const l = await velas(s, k, meta, end); if (!vivo || s !== ws) return; if (!l.length) break; const antes = k.mapa.size; guardar(k, l); traidas += l.length; if (k.mapa.size === antes) break; end = Math.min(...l.map((v) => v.t)) - 1; }
          analizar(k, marco, ajustes.current); sucio = true; if (k.base) await suscribir(s, k);
        } catch (e) { if (!vivo || s !== ws) return; if (e.message === 'desconectado') throw e; console.warn('Escáner', k.corto, e?.message); k.estado = 'error'; sucio = true; }
        await pausa(60);
      }
      intento = 0;
    };
    const conectar = () => {
      if (!vivo) return; let s; try { s = new WebSocket(SERVIDORES[intento % SERVIDORES.length]); } catch { return; } ws = s; let cayo = false;
      const caer = () => { if (cayo || !vivo || s !== ws) return; cayo = true; esperas.forEach((e) => e.mal(new Error('desconectado'))); esperas.clear(); porPedido.clear(); porSuscripcion.clear(); try { s.close(); } catch { /* ya cerrado */ } if (intento >= 2) m.forEach((k) => { if (!k.base) k.estado = 'error'; }); sucio = true; luego(conectar, Math.min(30000, 1000 * 2 ** Math.min(intento, 5))); intento++; };
      const apertura = luego(() => s.readyState !== 1 && caer(), 10000);
      s.onopen = () => { clearTimeout(apertura); iniciar(s).catch(caer); }; s.onclose = caer; s.onerror = caer;
      s.onmessage = (ev) => {
        if (ev.data === 'ping') { s.send('pong'); return; } let r; try { r = JSON.parse(ev.data); } catch { return; }
        const e = r.req_id && esperas.get(r.req_id); if (e) { esperas.delete(r.req_id); if (r.error) e.mal(Object.assign(new Error(r.error.message), { code: r.error.code })); else e.ok(r); return; }
        if (!r.tick || r.error) return; const sim = r.tick.symbol ?? r.tick.underlying_symbol; const k = m.find((q) => q.simbolo === sim) || porSuscripcion.get(r.subscription?.id) || porPedido.get(r.req_id); if (k) alTick(s, k, r.tick);
      };
    };
    const reconectar = () => { intento = 0; const s = ws; ws = null; try { s?.close(); } catch { /* ya cerrado */ } conectar(); };
    recalcular.current = () => { m.forEach((k) => simularEn(k, ajustes.current)); sucio = true; };
    // El Step cambia cada segundo: si ningún mercado se mueve, la conexión se perdió.
    const ultimo = () => Math.max(0, ...m.map((k) => k.tick?.t || 0)) * 1000;
    let vueltas = 0; const pantalla = setInterval(() => { if (++vueltas % 30 === 0) sucio = true; if (sucio && document.visibilityState === 'visible') { sucio = false; setFotos(m.map((k) => foto(k, ajustes.current, marco))); } if (vueltas % 200 === 0 && ultimo() && Date.now() - ultimo() > 60000) reconectar(); }, 340);
    const alVolver = () => { if (document.visibilityState === 'visible' && ultimo() && Date.now() - ultimo() > 12000) reconectar(); sucio = true; };
    document.addEventListener('visibilitychange', alVolver); setFotos(m.map((k) => ({ id: k.id, estado: 'cargando', listo: false }))); conectar();
    return () => { vivo = false; recalcular.current = () => {}; clearInterval(pantalla); document.removeEventListener('visibilitychange', alVolver); relojes.forEach(clearTimeout); const s = ws; ws = null; try { s?.close(); } catch { /* ya cerrado */ } };
  }, [marco]);
  return fotos;
}
