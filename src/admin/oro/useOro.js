import { useEffect, useRef, useState } from 'react';

// Precio del oro en tiempo real desde los datos públicos de Deriv (no necesita clave ni cuenta y solo lee).
// Primero descarga la historia de velas por páginas, luego recibe cada cambio de precio; al cerrar una vela
// vuelve a pedir las últimas para trabajar siempre con las velas oficiales.
const SERVIDORES = ['wss://api.derivws.com/trading/v1/options/ws/public', 'wss://api-core.deriv.com/options/v1/ws/public'];
const SIMBOLO = 'frxXAUUSD';
const META = 12000;
const PAGINAS = 14;
const SIN_PRECIO = 90000;

const aVela = (c) => ({ t: Number(c.epoch), o: Number(c.open), h: Number(c.high), l: Number(c.low), c: Number(c.close) });
const valida = (v) => [v.t, v.o, v.h, v.l, v.c].every(Number.isFinite) && v.h >= v.l && v.l > 0;

// estado: conectando | cargando | vivo | cerrado (mercado) | quieto (sin precios recientes) | error
export function useOro(granularidad) {
  const [estado, setEstado] = useState('conectando');
  const [progreso, setProgreso] = useState(0);
  const [cerradas, setCerradas] = useState([]);
  const [tick, setTick] = useState(null);
  const [formando, setFormando] = useState(null);
  const reiniciar = useRef(() => {});

  useEffect(() => {
    let vivo = true; let ws = null; let intento = 0; let ultimoTick = 0; let id = 0; let cargado = false;
    const esperas = new Map(); const mapa = new Map(); const relojes = new Set(); let parcial = null;
    const luego = (f, ms) => { const r = setTimeout(() => { relojes.delete(r); if (vivo) f(); }, ms); relojes.add(r); return r; };
    setEstado('conectando'); setProgreso(0); setCerradas([]); setFormando(null); setTick(null);

    const pedir = (socket, datos) => new Promise((ok, mal) => {
      const n = ++id; const r = luego(() => { esperas.delete(n); mal(new Error('tiempo')); }, 15000);
      esperas.set(n, { ok: (x) => { clearTimeout(r); ok(x); }, mal: (e) => { clearTimeout(r); mal(e); } });
      socket.send(JSON.stringify({ ...datos, req_id: n }));
    });
    const velasDe = async (socket, count, end = 'latest') => {
      const r = await pedir(socket, { ticks_history: SIMBOLO, style: 'candles', granularity: granularidad, count, end: String(end) });
      return (r.candles || []).map(aVela).filter(valida);
    };
    const guardar = (lista) => lista.forEach((v) => mapa.set(v.t, v));
    const publicar = () => {
      const ahora = Math.max(ultimoTick, Math.floor(Date.now() / 1000) - 5);
      const todas = [...mapa.values()].sort((a, b) => a.t - b.t); const u = todas[todas.length - 1];
      const abierta = u && u.t + granularidad > ahora ? u : null;
      if (abierta && (!parcial || parcial.t <= abierta.t)) parcial = parcial?.t === abierta.t ? { ...abierta, h: Math.max(abierta.h, parcial.h), l: Math.min(abierta.l, parcial.l), c: parcial.c } : { ...abierta };
      setCerradas(abierta ? todas.slice(0, -1) : todas); setFormando(parcial ? { ...parcial } : null);
    };

    // Un precio viejo no es «en vivo»: a los 90 s se avisa y, pasados 10 min, se da por cerrado el mercado.
    const segunEdad = () => { const ms = Date.now() - ultimoTick * 1000; return ms < SIN_PRECIO ? 'vivo' : ms < 600000 ? 'quieto' : 'cerrado'; };

    const alTick = (socket, k) => {
      const p = Number(k.quote ?? k.bid); const t = Number(k.epoch); if (!Number.isFinite(p) || !Number.isFinite(t)) return;
      ultimoTick = t; const base = Math.floor(t / granularidad) * granularidad;
      if (parcial && base > parcial.t) {
        const previa = parcial; if (!mapa.has(previa.t)) mapa.set(previa.t, previa);
        parcial = { t: base, o: p, h: p, l: p, c: p };
        luego(async () => {
          try { guardar((await velasDe(socket, 10)).filter((v) => v.t <= base)); } catch { mapa.set(previa.t, previa); }
          if (vivo && socket === ws) publicar();
        }, 1200);
      } else if (!parcial) parcial = { t: base, o: p, h: p, l: p, c: p };
      else parcial = { ...parcial, h: Math.max(parcial.h, p), l: Math.min(parcial.l, p), c: p };
      const ask = Number(k.ask); const bid = Number(k.bid);
      setTick({ p, t, llega: Date.now(), spread: ask > bid ? ask - bid : null }); setFormando({ ...parcial }); setEstado(segunEdad());
    };

    const suscribir = async (socket) => {
      try { const r = await pedir(socket, { ticks: SIMBOLO, subscribe: 1 }); if (r.tick) alTick(socket, r.tick); }
      catch (e) {
        if (!vivo || socket !== ws) return;
        setEstado(/closed/i.test(`${e.code} ${e.message}`) ? 'cerrado' : 'error');
        luego(() => socket === ws && socket.readyState === 1 && suscribir(socket), 60000);
      }
    };
    const iniciar = async (socket) => {
      setEstado('cargando');
      if (cargado) guardar(await velasDe(socket, 1000));
      else {
        let end = 'latest';
        for (let i = 0; i < PAGINAS && mapa.size < META; i++) {
          const antes = mapa.size; const lista = await velasDe(socket, 5000, end);
          if (!vivo || socket !== ws) return;
          guardar(lista); setProgreso(Math.min(1, mapa.size / META));
          if (mapa.size === antes || !lista.length) break;
          end = Math.min(...lista.map((v) => v.t)) - 1;
        }
        if (!mapa.size) throw new Error('sin velas');
        cargado = true;
      }
      publicar(); await suscribir(socket);
    };

    const conectar = () => {
      if (!vivo) return;
      let socket;
      try { socket = new WebSocket(SERVIDORES[intento % SERVIDORES.length]); } catch { setEstado('error'); return; }
      ws = socket; let cayo = false;
      const caer = () => {
        if (cayo || !vivo || socket !== ws) return; cayo = true;
        esperas.forEach((e) => e.mal(new Error('desconectado'))); esperas.clear();
        try { socket.close(); } catch { /* ya cerrado */ }
        setEstado(intento >= 3 ? 'error' : 'conectando'); luego(conectar, Math.min(30000, 1000 * 2 ** Math.min(intento, 5))); intento++;
      };
      const apertura = luego(() => socket.readyState !== 1 && caer(), 10000);
      socket.onopen = () => { clearTimeout(apertura); iniciar(socket).then(() => { intento = 0; }).catch((e) => { console.warn('Mesa de Oro:', e?.message || e); caer(); }); };
      socket.onmessage = (ev) => {
        if (ev.data === 'ping') { socket.send('pong'); return; }
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        const e = m.req_id && esperas.get(m.req_id);
        if (e) { esperas.delete(m.req_id); if (m.error) e.mal(Object.assign(new Error(m.error.message), { code: m.error.code })); else e.ok(m); return; }
        if (m.tick && !m.error) alTick(socket, m.tick);
      };
      socket.onclose = caer; socket.onerror = caer;
    };
    reiniciar.current = () => { intento = 0; const s = ws; ws = null; try { s?.close(); } catch { /* ya cerrado */ } setEstado('conectando'); conectar(); };

    // Si deja de llegar el precio no se puede dar una entrada: se avisa, y a los 3 minutos se reconecta.
    const vigia = setInterval(() => {
      const quieto = ultimoTick && segunEdad() !== 'vivo';
      if (quieto) setEstado((s) => (s === 'vivo' || s === 'quieto' ? segunEdad() : s));
      if (quieto && Date.now() - ultimoTick * 1000 > 180000 && Math.floor(Date.now() / 5000) % 36 === 0) reiniciar.current();
    }, 5000);
    // El teléfono congela la página al bloquear la pantalla o cambiar de app: al volver se reconecta enseguida.
    const alVolver = () => { if (document.visibilityState === 'visible' && cargado && Date.now() - ultimoTick * 1000 > 12000) reiniciar.current(); };
    document.addEventListener('visibilitychange', alVolver);
    conectar();
    return () => { vivo = false; clearInterval(vigia); document.removeEventListener('visibilitychange', alVolver); relojes.forEach(clearTimeout); const s = ws; ws = null; try { s?.close(); } catch { /* ya cerrado */ } };
  }, [granularidad]);

  return { estado, progreso, cerradas, formando, tick, reconectar: () => reiniciar.current() };
}
