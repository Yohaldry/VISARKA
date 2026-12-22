// Descarga velas históricas del oro (datos públicos de Deriv, sin clave). La usan el comparador y el vigilante del servidor.
export const SERVIDORES = ['wss://api.derivws.com/trading/v1/options/ws/public', 'wss://api-core.deriv.com/options/v1/ws/public'];

function pedirVelas(url, marco, total, { espera, paginasMax, parcial, onAvance }) {
  return new Promise((ok, mal) => {
    const mapa = new Map(); let paginas = 0; let ws; let listo = false;
    const fin = (e) => {
      if (listo) return; listo = true; clearTimeout(reloj); try { ws?.close(); } catch { /* ya cerrado */ }
      if (e && !(parcial && mapa.size >= parcial)) mal(e); else ok([...mapa.values()].sort((a, b) => a.t - b.t));
    };
    const reloj = setTimeout(() => fin(new Error('Deriv no respondió a tiempo')), espera);
    const pedir = (end) => ws.send(JSON.stringify({ ticks_history: 'frxXAUUSD', style: 'candles', granularity: marco, count: Math.min(5000, total), end: String(end), req_id: ++paginas }));
    try { ws = new WebSocket(url); } catch (e) { fin(e); return; }
    ws.onopen = () => pedir('latest');
    ws.onerror = () => fin(new Error('No se pudo conectar con Deriv'));
    ws.onclose = () => fin(new Error('Deriv cerró la conexión'));
    ws.onmessage = (ev) => {
      if (listo) return;
      if (ev.data === 'ping') { ws.send('pong'); return; }
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.error) { fin(new Error(`Deriv: ${m.error.message || m.error.code}`)); return; }
      if (!m.candles) return;
      const antes = mapa.size;
      for (const c of m.candles) { const v = { t: Number(c.epoch), o: Number(c.open), h: Number(c.high), l: Number(c.low), c: Number(c.close) }; if (Object.values(v).every(Number.isFinite) && v.h >= v.l && v.l > 0) mapa.set(v.t, v); }
      onAvance?.(Math.min(1, mapa.size / total));
      if (mapa.size >= total || mapa.size === antes || paginas >= paginasMax) fin(mapa.size ? null : new Error('Deriv no envió velas'));
      else { let min = Infinity; for (const t of mapa.keys()) if (t < min) min = t; pedir(min - 1); }
    };
  });
}
export async function descargarVelas(marco, total, { servidores = SERVIDORES, espera = 9000, paginasMax = 8, parcial = 0, onAvance } = {}) {
  let ultimo;
  for (const url of servidores) { try { return await pedirVelas(url, marco, total, { espera, paginasMax, parcial, onAvance }); } catch (e) { ultimo = e; } }
  throw ultimo;
}
