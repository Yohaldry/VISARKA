import React, { useEffect, useRef, useState } from 'react';
import { ChevronsRight, Minus, Plus } from 'lucide-react';
import { C, POR_ID, hora, fecha } from './formato';

const VERDE = C.verde; const ROJO = C.rojo; const fmt = (n) => n.toFixed(2); const EJE = 58; const PIE = 20;
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

function etiqueta(g, x, y, txt, fondo, { tinta = '#04121d', centro = true, alto = 17 } = {}) {
  g.font = '800 10px ui-monospace, Menlo, monospace'; const w = g.measureText(txt).width + 10; const x0 = centro ? x - w / 2 : x;
  g.fillStyle = fondo; g.beginPath(); g.roundRect(x0, y - alto / 2, w, alto, 4); g.fill();
  g.fillStyle = tinta; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, x0 + 5, y + 0.5); return w;
}

// Velas en canvas. Se arrastra para ver el pasado, se pellizca (o botones + y −) para acercar, y al tocar
// una operación se abre su detalle. Con `foco` queda centrado en esa operación, con sus niveles.
export default function GraficoOro({ analisis, formando, ops, pos, nivel, zonas = null, granularidad, foco = null, onOp, girado = false, libre = false, medidas = null, className = '' }) {
  const lienzo = useRef(null); const datos = useRef({}); const pedirDibujo = useRef(() => {}); const mover = useRef({});
  const [atras, setAtras] = useState(false);
  useEffect(() => { datos.current = { analisis, formando, ops, pos, nivel, zonas, granularidad, foco, onOp, girado, libre, medidas }; pedirDibujo.current(); });

  useEffect(() => {
    const cv = lienzo.current; const g = cv.getContext('2d'); let raf = 0; let pulso = 0;
    const s = { aire: 1.2, min: 0, max: 0, p: 0, paso: cv.clientWidth < 520 ? 7 : 9, desp: 0, vel: 0, marco: 0, ultimoT: 0, foco: null, cruz: null, toques: [] };
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches; const dedos = new Map(); let gesto = null; let enAtras = false;
    const total = () => { const { analisis: x, formando: f } = datos.current; return x.velas.length + (f && f.t > x.velas[x.velas.length - 1].t ? 1 : 0); };
    const visibles = () => (cv.clientWidth - EJE - 8) / s.paso; const tope = () => Math.max(0, total() - visibles() * 0.6);

    const dibujar = () => {
      raf = 0; const { analisis: x, formando: f, ops: lista = [], pos: ps, nivel: nv, zonas: zs, granularidad: gr, foco: fo } = datos.current;
      const W = cv.clientWidth; const H = cv.clientHeight; const dpr = Math.min(3, window.devicePixelRatio || 1); if (!W || !H || !x?.velas.length) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const nC = x.velas.length; const conF = f && f.t > x.velas[nC - 1].t; const n = total(); const ancho = W - EJE; const vela = (i) => (i < nC ? x.velas[i] : f); const ut = vela(n - 1).t;
      if (s.marco !== gr) { s.marco = gr; s.desp = 0; s.max = 0; s.ultimoT = ut; s.cruz = null; }
      if (s.desp > 0 && s.ultimoT && ut > s.ultimoT) s.desp += Math.round((ut - s.ultimoT) / gr); // no mover lo que se está mirando
      s.ultimoT = ut;
      if (fo && s.foco !== fo) { s.foco = fo; const largo = fo.sale - fo.desde + 1; s.paso = lim((ancho - 20) / Math.max(34, largo * 2.4), 3, 14); s.desp = n - 1 - fo.sale - (visibles() - largo) * 0.4; s.max = 0; }
      if (s.vel) { s.desp += s.vel; s.vel *= 0.93; if (Math.abs(s.vel) < 0.02) s.vel = 0; }
      s.desp = lim(s.desp, fo ? -20 : 0, tope());
      // Con zonas a la vista se deja sitio a la derecha: ahí va el futuro.
      const enVivo = s.desp <= 0 && !fo; const zonasV = enVivo && !ps && zs?.length ? zs : null; const aireMeta = zonasV ? Math.min(12, visibles() * 0.24) : enVivo ? 1.2 : 0;
      s.aire = quieto || !s.max || dedos.size ? aireMeta : s.aire + (aireMeta - s.aire) * 0.2; const aire = s.aire; const fin = n - 1 - s.desp + aire; const X = (i) => ancho - (fin - i) * s.paso - s.paso / 2; const paso = s.paso;
      const a = Math.max(0, Math.floor(fin - visibles())); const b = Math.min(n - 1, Math.ceil(fin)); if (enAtras !== s.desp > 3) { enAtras = s.desp > 3; setAtras(enAtras); }
      const plan = fo || (s.desp < visibles() * 0.7 ? ps : null);
      let lo = Infinity; let hi = -Infinity; for (let i = a; i <= b; i++) { lo = Math.min(lo, vela(i).l); hi = Math.max(hi, vela(i).h); }
      if (plan) { lo = Math.min(lo, plan.sl, plan.tp); hi = Math.max(hi, plan.sl, plan.tp); }
      if (zonasV) zonasV.forEach((z) => { lo = Math.min(lo, z.lo); hi = Math.max(hi, z.hi); });
      const m = (hi - lo) * 0.1 || 1; lo -= m; hi += m; const p = vela(n - 1).c; const k = quieto || !s.max ? 1 : 0.24;
      s.min += (lo - s.min) * k; s.max += (hi - s.max) * k; s.p = s.p && k < 1 ? s.p + (p - s.p) * k : p;
      const Y = (v) => 6 + (H - PIE - 12) * (1 - (v - s.min) / (s.max - s.min)); const enY = (y) => s.min + (1 - (y - 6) / (H - PIE - 12)) * (s.max - s.min);

      g.font = '600 10px ui-monospace, Menlo, monospace'; g.textBaseline = 'middle'; g.lineWidth = 1;
      const bruto = (s.max - s.min) / Math.max(4, H / 62); const mag = 10 ** Math.floor(Math.log10(bruto)); const cada = [1, 2, 5, 10].find((q) => q * mag >= bruto) * mag;
      for (let v = Math.ceil(s.min / cada) * cada; v < s.max; v += cada) { g.strokeStyle = 'rgba(148,163,184,.09)'; g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(ancho, Y(v)); g.stroke(); g.fillStyle = '#7f8ea8'; g.textAlign = 'left'; g.fillText(fmt(v), ancho + 6, Y(v)); }
      const cadaT = Math.ceil(78 / paso); g.textAlign = 'center'; g.fillStyle = '#7f8ea8';
      for (let i = Math.ceil(a / cadaT) * cadaT; i <= b; i += cadaT) if (X(i) > 24 && X(i) < ancho - 20) g.fillText(gr * cadaT > 14400 ? fecha(vela(i).t) : hora(vela(i).t), X(i), H - 8);
      g.save(); g.beginPath(); g.rect(0, 0, ancho, H - PIE + 2); g.clip();
      if (plan) {
        const x0 = X(plan.desde) - paso / 2; const x1 = plan.sale != null ? X(plan.sale) + paso / 2 : ancho; const w = Math.max(paso, x1 - x0);
        g.fillStyle = 'rgba(45,212,167,.14)'; g.fillRect(x0, Math.min(Y(plan.entrada), Y(plan.tp)), w, Math.abs(Y(plan.entrada) - Y(plan.tp))); g.fillStyle = 'rgba(251,90,114,.14)'; g.fillRect(x0, Math.min(Y(plan.entrada), Y(plan.sl)), w, Math.abs(Y(plan.entrada) - Y(plan.sl)));
      } else if (nv && !zonasV && s.desp < 4) { g.setLineDash([4, 5]); g.strokeStyle = nv.color; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(0, Y(nv.p)); g.lineTo(ancho, Y(nv.p)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.textAlign = 'left'; g.fillStyle = nv.color; g.fillText(`nivel vigilado · ${nv.nombre}`, 6, Y(nv.p) - 8); }
      [['ema21', '#818cf8'], ['ema9', '#67e8f9']].forEach(([c, col]) => { g.strokeStyle = col; g.lineWidth = 1.3; g.globalAlpha = 0.85; g.beginPath(); for (let i = a; i <= Math.min(b, nC - 1); i++) g[i === a ? 'moveTo' : 'lineTo'](X(i), Y(x[c][i])); g.stroke(); g.globalAlpha = 1; });
      for (let i = a; i <= b; i++) {
        const v = vela(i); const c = i === n - 1 && conF ? s.p : v.c; const col = c >= v.o ? VERDE : ROJO; const xx = X(i); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1, paso * 0.1);
        g.beginPath(); g.moveTo(xx, Y(v.h)); g.lineTo(xx, Y(v.l)); g.stroke(); const y1 = Y(Math.max(v.o, c)); g.fillRect(xx - paso * 0.36, y1, Math.max(1, paso * 0.72), Math.max(1.2, Y(Math.min(v.o, c)) - y1));
      }
      // Posibles entradas: franja verde (compra) o roja (venta) donde nacería la alerta, con la ruta desde el precio.
      if (zonasV) {
        const x0 = X(n - 1); const fase = quieto ? 0 : (performance.now() / 60) % 10; const ys = [];
        zonasV.forEach((z) => {
          const col = z.dir > 0 ? VERDE : ROJO; const y1 = Y(z.hi); const y2 = Y(z.lo); const ym = (y1 + y2) / 2; const dentro = p >= z.lo && p <= z.hi; const desdeX = Math.max(0, x0 - paso * 7);
          const gr2 = g.createLinearGradient(desdeX, 0, ancho, 0); gr2.addColorStop(0, `${col}00`); gr2.addColorStop(0.45, `${col}${dentro ? '4d' : '2b'}`); gr2.addColorStop(1, `${col}${dentro ? '66' : '40'}`); g.fillStyle = gr2; g.fillRect(desdeX, y1, ancho - desdeX, Math.max(3, y2 - y1));
          g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([6, 4]); g.lineDashOffset = -fase; g.beginPath(); g.moveTo(desdeX, ym); g.lineTo(ancho, ym); g.stroke();
          if (!dentro) { const xf = ancho - 12; const yf = p > z.hi ? y1 : y2; const yi = Y(s.p); g.lineWidth = 1.6; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(x0, yi); g.quadraticCurveTo(x0 + (xf - x0) * 0.75, yi, xf, yf); g.stroke(); g.setLineDash([]); const s2 = p > z.hi ? 1 : -1; g.fillStyle = col; g.beginPath(); g.moveTo(xf, yf); g.lineTo(xf - 4.5, yf - 7 * s2); g.lineTo(xf + 4.5, yf - 7 * s2); g.closePath(); g.fill(); }
          g.setLineDash([]); g.lineDashOffset = 0; ys.push({ z, y: ym, col });
        });
        // Etiquetas a la izquierda de la franja, sin montarse una sobre otra.
        ys.sort((q, w) => q.y - w.y); if (ys.length === 2 && ys[1].y - ys[0].y < 22) { const c0 = (ys[0].y + ys[1].y) / 2; ys[0].y = c0 - 11; ys[1].y = c0 + 11; }
        s.etiquetas = ys.map(({ z, y, col }) => [`${z.dir > 0 ? '▲ POSIBLE COMPRA' : '▼ POSIBLE VENTA'} ${fmt((z.lo + z.hi) / 2)}`, lim(y, 12, H - PIE - 10), col]);
      } else s.etiquetas = null;
      // Posiciones en pantalla, para quien dibuje encima (los agentes del escáner).
      if (datos.current.medidas) datos.current.medidas.current = { ancho, precio: { x: X(n - 1), y: Y(s.p) }, plan: plan ? { tp: Y(plan.tp), sl: Y(plan.sl) } : null, zonas: (zonasV || []).map((z) => ({ dir: z.dir, y: Y((z.lo + z.hi) / 2) })) };
      s.toques = []; const yOk = (y) => lim(y, 12, H - PIE - 10);
      (fo ? [fo] : lista).forEach((o) => {
        if (o.sale < a || o.desde > b) return; const gana = o.resultado > 0; const xe = X(o.desde); const xs = X(o.sale); const ys = Y(o.precioSalida); const col = gana ? VERDE : ROJO;
        g.strokeStyle = col; g.globalAlpha = 0.75; g.lineWidth = 1.4; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(xe, Y(o.entrada)); g.lineTo(xs, ys); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
        const y0 = yOk(o.dir > 0 ? Y(vela(o.desde).l) + 15 : Y(vela(o.desde).h) - 15); const y1 = yOk(ys + (gana === (o.dir > 0) ? -14 : 14));
        if (paso >= 3.5) etiqueta(g, xe, y0, `${o.dir > 0 ? '▲' : '▼'} ${POR_ID[o.id].corto}`, '#3b82f6', { tinta: '#fff' }); else { g.fillStyle = '#3b82f6'; g.beginPath(); g.arc(xe, Y(o.entrada), 3, 0, 7); g.fill(); }
        if (paso >= 3.5) etiqueta(g, xs, y1, `${gana ? '+' : ''}${o.resultado.toFixed(1)}R`, col); else { g.fillStyle = col; g.beginPath(); g.arc(xs, ys, 3, 0, 7); g.fill(); }
        s.toques.push([xe, y0, o], [xs, y1, o], [xe, Y(o.entrada), o]);
      });
      g.restore();
      if (s.etiquetas) s.etiquetas.forEach(([t, y, col]) => etiqueta(g, 6, y, t, col, { centro: false, alto: 19 }));
      if (plan) [[plan.tp, 'OBJETIVO', VERDE], [plan.entrada, 'ENTRADA', '#e2e8f0'], [plan.sl, 'STOP', ROJO]].forEach(([v, t, col]) => { g.strokeStyle = col; g.lineWidth = 1; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(ancho, Y(v)); g.stroke(); g.setLineDash([]); etiqueta(g, 6, Y(v), `${t} ${fmt(v)}`, col, { centro: false }); });
      if (!fo) {
        const col = p >= vela(n - 1).o ? VERDE : ROJO; const yp = lim(Y(s.p), 10, H - PIE - 8); g.strokeStyle = col; g.globalAlpha = 0.5; g.setLineDash([1, 3]); g.beginPath(); g.moveTo(s.desp > 0 ? 0 : X(n - 1), yp); g.lineTo(ancho, yp); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
        if (s.desp < 1) { const xp = X(n - 1); g.fillStyle = col; g.beginPath(); g.arc(xp, yp, 3, 0, 7); g.fill(); g.globalAlpha = 0.25; g.beginPath(); g.arc(xp, yp, 7, 0, 7); g.fill(); g.globalAlpha = 1; }
        etiqueta(g, ancho + 1, yp, fmt(p), col, { centro: false, alto: 19 });
      }
      if (s.cruz) {
        const i = lim(Math.round(fin - (ancho - s.cruz.x - paso / 2) / paso), a, b); const v = vela(i); const y = lim(s.cruz.y, 6, H - PIE);
        g.strokeStyle = 'rgba(226,232,240,.5)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), H - PIE); g.moveTo(0, y); g.lineTo(ancho, y); g.stroke(); g.setLineDash([]);
        etiqueta(g, ancho + 1, y, fmt(enY(y)), '#e2e8f0', { centro: false }); etiqueta(g, lim(X(i), 46, ancho - 46), H - 9, `${fecha(v.t)} ${hora(v.t)}`, '#e2e8f0');
        etiqueta(g, 6, 14, `A ${fmt(v.o)}  Máx ${fmt(v.h)}  Mín ${fmt(v.l)}  C ${fmt(v.c)}`, '#1e2c4a', { tinta: '#e2e8f0', centro: false, alto: 20 });
      }
      const tol = (s.max - s.min) * 0.0008; if (s.vel || Math.abs(s.aire - aireMeta) > 0.05 || Math.abs(s.p - p) > tol || Math.abs(s.min - lo) > tol || Math.abs(s.max - hi) > tol) pedir();
      else if (zonasV && !quieto && !pulso) pulso = setTimeout(() => { pulso = 0; pedir(); }, 90); // las líneas avanzan despacio, sin gastar batería
    };
    function pedir() { if (!raf) raf = requestAnimationFrame(dibujar); }
    pedirDibujo.current = pedir;

    // Zoom que mantiene quieta la vela bajo los dedos (o el borde derecho si se está en vivo).
    const zoom = (f, x = null) => {
      const antes = s.paso; s.paso = lim(s.paso * f, 1.6, 34); const der = x == null ? 0 : cv.clientWidth - EJE - x;
      if (s.desp > 0) s.desp += der / antes - der / s.paso; s.cruz = null; pedir();
    };
    const lugar = (e) => { const r = cv.getBoundingClientRect(); return datos.current.girado ? { x: e.clientY - r.top, y: r.right - e.clientX } : { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const abajo = (e) => { dedos.set(e.pointerId, lugar(e)); s.vel = 0; if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId); const l = [...dedos.values()]; gesto = l.length === 1 ? { ini: l[0], desp: s.desp, movio: false, t: performance.now(), x: l[0].x, v: 0 } : { pellizco: Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y), paso: s.paso }; };
    const seMueve = (e) => {
      const q = lugar(e); if (!dedos.has(e.pointerId)) { if (e.pointerType === 'mouse') { s.cruz = q.x < cv.clientWidth - EJE ? q : null; pedir(); } return; }
      dedos.set(e.pointerId, q); if (!gesto) return; const l = [...dedos.values()];
      if (l.length > 1 && gesto.pellizco) { const d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); zoom((gesto.paso * d / gesto.pellizco) / s.paso, (l[0].x + l[1].x) / 2); return; }
      if (gesto.pellizco) return; const dx = q.x - gesto.ini.x;
      if (!gesto.movio && Math.hypot(dx, q.y - gesto.ini.y) < 6) return; gesto.movio = true; s.cruz = null;
      const ahora = performance.now(); gesto.v = 0.6 * gesto.v + 0.4 * ((q.x - gesto.x) / Math.max(1, ahora - gesto.t)); gesto.x = q.x; gesto.t = ahora; s.desp = lim(gesto.desp + dx / s.paso, datos.current.foco ? -20 : 0, tope()); pedir();
    };
    const arriba = (e) => {
      const q = dedos.get(e.pointerId); dedos.delete(e.pointerId); if (!q || !gesto) return;
      if (gesto.pellizco) { gesto = null; return; }
      if (e.type === 'pointerup') {
        if (gesto.movio) { if (performance.now() - gesto.t < 60 && !quieto) s.vel = (gesto.v * 16) / s.paso; }
        else { const cerca = s.toques.map(([x, y, o]) => [Math.hypot(x - q.x, y - q.y), o]).sort((a, b) => a[0] - b[0])[0]; if (cerca && cerca[0] < 24 && datos.current.onOp) datos.current.onOp(cerca[1]); else s.cruz = s.cruz && e.pointerType !== 'mouse' ? null : q; }
      }
      gesto = null; pedir();
    };
    const fuera = (e) => { if (e.pointerType === 'mouse' && !dedos.size) { s.cruz = null; pedir(); } };
    const rueda = (e) => { if (!(e.ctrlKey || datos.current.libre || Math.abs(e.deltaX) > Math.abs(e.deltaY))) return; e.preventDefault(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { s.desp = lim(s.desp - e.deltaX / s.paso, 0, tope()); pedir(); } else zoom(Math.exp(-e.deltaY * 0.002), lugar(e).x); };
    const ev = [['pointerdown', abajo], ['pointermove', seMueve], ['pointerup', arriba], ['pointercancel', arriba], ['pointerleave', fuera], ['wheel', rueda]];
    ev.forEach(([n, f]) => cv.addEventListener(n, f, { passive: false }));
    mover.current = { zoom, vivo: () => { s.desp = 0; s.vel = 0; s.cruz = null; pedir(); } };
    const ro = new ResizeObserver(pedir); ro.observe(cv); pedir();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(pulso); ev.forEach(([n, f]) => cv.removeEventListener(n, f)); };
  }, []);

  const bt = 'w-10 h-10 rounded-xl bg-[#16233f]/90 text-slate-100 flex items-center justify-center cursor-pointer active:scale-95 transition-transform';
  return (
    <div className={`relative ${className}`}>
      <canvas ref={lienzo} className="block w-full h-full select-none cursor-grab active:cursor-grabbing" style={{ touchAction: libre ? 'none' : 'pan-y', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }} role="img" aria-label="Gráfico de velas del oro. Arrastra para ver el pasado y toca una operación para ver su detalle." />
      <div className="absolute top-2 right-[64px] flex flex-row-reverse gap-1.5">
        <button type="button" aria-label="Alejar" onClick={() => mover.current.zoom(0.75)} className={bt}><Minus size={17} /></button>
        <button type="button" aria-label="Acercar" onClick={() => mover.current.zoom(1.33)} className={bt}><Plus size={17} /></button>
        {atras && !foco && <button type="button" onClick={() => mover.current.vivo()} className="oro-entra h-10 px-3 rounded-xl bg-sky-400 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer">En vivo <ChevronsRight size={15} /></button>}
      </div>
    </div>
  );
}
