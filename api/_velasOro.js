// Descarga velas del oro desde los datos públicos de Deriv (sin clave) para el vigilante de la Mesa de Oro.
const SERVIDORES = ['wss://api-core.deriv.com/options/v1/ws/public', 'wss://api.derivws.com/trading/v1/options/ws/public'];

function pedirVelas(url, marco, total, espera) {
  return new Promise((ok, mal) => {
    const mapa = new Map(); let paginas = 0; let ws;
    const fin = (e) => { clearTimeout(reloj); try { ws?.close(); } catch { /* ya cerrado */ } if (e) mal(e); else ok([...mapa.values()].sort((a, b) => a.t - b.t)); };
    const reloj = setTimeout(() => fin(new Error('Deriv no respondió a tiempo')), espera);
    const pedir = (end) => ws.send(JSON.stringify({ ticks_history: 'frxXAUUSD', style: 'candles', granularity: marco, count: total, end: String(end), req_id: ++paginas }));
    try { ws = new WebSocket(url); } catch (e) { fin(e); return; }
    ws.onopen = () => pedir('latest');
    ws.onerror = () => fin(new Error('No se pudo conectar con Deriv'));
    ws.onclose = () => fin(new Error('Deriv cerró la conexión'));
    ws.onmessage = (ev) => {
      if (ev.data === 'ping') { ws.send('pong'); return; }
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.error) { fin(new Error(`Deriv: ${m.error.message || m.error.code}`)); return; }
      if (!m.candles) return;
      const antes = mapa.size;
      for (const c of m.candles) { const v = { t: Number(c.epoch), o: Number(c.open), h: Number(c.high), l: Number(c.low), c: Number(c.close) }; if (Object.values(v).every(Number.isFinite) && v.h >= v.l && v.l > 0) mapa.set(v.t, v); }
      if (mapa.size >= total || mapa.size === antes || paginas >= 8) fin(mapa.size ? null : new Error('Deriv no envió velas'));
      else pedir(Math.min(...mapa.keys()) - 1);
    };
  });
}
export async function velasOro(marco, total) {
  let ultimo;
  for (const url of SERVIDORES) { try { return await pedirVelas(url, marco, total, 9000); } catch (e) { ultimo = e; } }
  throw ultimo;
}
