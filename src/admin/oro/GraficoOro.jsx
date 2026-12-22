import React, { useEffect, useRef } from 'react';
import { ESTRATEGIAS } from './motor';

const VERDE = '#2dd4a7'; const ROJO = '#fb5a72'; const fmt = (n) => n.toFixed(2);
const nombreDe = Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, e.corto]));

function etiqueta(g, x, y, txt, fondo, { tinta = '#04121d', centro = true, alto = 17 } = {}) {
  g.font = '800 10px ui-monospace, Menlo, monospace'; const w = g.measureText(txt).width + 10; const x0 = centro ? x - w / 2 : x;
  g.fillStyle = fondo; g.beginPath(); g.roundRect(x0, y - alto / 2, w, alto, 4); g.fill();
  g.fillStyle = tinta; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, x0 + 5, y + 0.5); return w;
}

// Velas en canvas: medias, operaciones simuladas (entrada y salida), nivel vigilado y zonas de riesgo y objetivo.
export default function GraficoOro({ analisis, formando, ops, pos, nivel, granularidad }) {
  const lienzo = useRef(null); const datos = useRef({}); const pedirDibujo = useRef(() => {});
  datos.current = { analisis, formando, ops, pos, nivel, granularidad };
  useEffect(() => { pedirDibujo.current(); });

  useEffect(() => {
    const cv = lienzo.current; const g = cv.getContext('2d'); let raf = 0; const s = { min: 0, max: 0, p: 0, n: 0 };
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dibujar = () => {
      raf = 0; const { analisis: x, formando: f, ops: lista, pos: ps, nivel: nv, granularidad: gr } = datos.current;
      const W = cv.clientWidth; const H = cv.clientHeight; const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (!W || !H || !x?.velas.length) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const ejeX = 58; const pie = 20; const ancho = W - ejeX; const paso = W < 520 ? 6.5 : 9; const total = x.velas.length;
      const conF = f && f.t > x.velas[total - 1].t; const cuantas = Math.min(total, Math.floor((ancho - 14) / paso) - 1); const ini = total - cuantas;
      const vs = x.velas.slice(ini); if (conF) vs.push(f);
      let lo = Infinity; let hi = -Infinity; vs.forEach((v) => { lo = Math.min(lo, v.l); hi = Math.max(hi, v.h); });
      if (ps) { lo = Math.min(lo, ps.sl, ps.tp); hi = Math.max(hi, ps.sl, ps.tp); }
      const m = (hi - lo) * 0.09 || 1; lo -= m; hi += m; const p = vs[vs.length - 1].c;
      const salto = quieto || !s.max || Math.abs(p - s.p) > (hi - lo) || s.n !== gr; s.n = gr;
      const k = salto ? 1 : 0.22; s.min += (lo - s.min) * k; s.max += (hi - s.max) * k; s.p += (p - s.p) * k;
      const Y = (v) => 6 + (H - pie - 12) * (1 - (v - s.min) / (s.max - s.min)); const X = (i) => (i - ini) * paso + paso / 2 + 4;

      g.font = '600 10px ui-monospace, Menlo, monospace'; g.textBaseline = 'middle'; g.lineWidth = 1;
      const bruto = (s.max - s.min) / 6; const mag = 10 ** Math.floor(Math.log10(bruto)); const cada = [1, 2, 5, 10].find((q) => q * mag >= bruto) * mag;
      for (let v = Math.ceil(s.min / cada) * cada; v < s.max; v += cada) {
        g.strokeStyle = 'rgba(148,163,184,.09)'; g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(ancho, Y(v)); g.stroke();
        g.fillStyle = '#7f8ea8'; g.textAlign = 'left'; g.fillText(fmt(v), ancho + 6, Y(v));
      }
      g.textAlign = 'center'; const cadaT = Math.ceil(76 / paso);
      vs.forEach((v, i) => { if (i % cadaT === Math.floor(cadaT / 2)) g.fillText(new Date(v.t * 1000).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Bogota' }), X(ini + i), H - 8); });

      if (ps) {
        const a = Math.max(0, X(Math.max(ini, ps.desde)) - paso / 2);
        g.fillStyle = 'rgba(45,212,167,.13)'; g.fillRect(a, Math.min(Y(ps.entrada), Y(ps.tp)), ancho - a, Math.abs(Y(ps.entrada) - Y(ps.tp)));
        g.fillStyle = 'rgba(251,90,114,.13)'; g.fillRect(a, Math.min(Y(ps.entrada), Y(ps.sl)), ancho - a, Math.abs(Y(ps.entrada) - Y(ps.sl)));
      } else if (nv) {
        g.setLineDash([4, 5]); g.strokeStyle = nv.color; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(0, Y(nv.p)); g.lineTo(ancho, Y(nv.p)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
        g.textAlign = 'left'; g.fillStyle = nv.color; g.fillText(`nivel vigilado · ${nv.nombre}`, 6, Y(nv.p) - 8);
      }
      [['ema21', '#818cf8'], ['ema9', '#67e8f9']].forEach(([c, col]) => { g.strokeStyle = col; g.lineWidth = 1.3; g.globalAlpha = 0.85; g.beginPath(); for (let i = ini; i < total; i++) g[i === ini ? 'moveTo' : 'lineTo'](X(i), Y(x[c][i])); g.stroke(); g.globalAlpha = 1; });
      vs.forEach((v, i) => {
        const c = i === vs.length - 1 && conF ? s.p : v.c; const col = c >= v.o ? VERDE : ROJO; const xx = X(ini + i); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1;
        g.beginPath(); g.moveTo(xx, Y(v.h)); g.lineTo(xx, Y(v.l)); g.stroke(); const y1 = Y(Math.max(v.o, c)); g.fillRect(xx - paso * 0.34, y1, paso * 0.68, Math.max(1.2, Y(Math.min(v.o, c)) - y1));
      });
      g.save(); g.beginPath(); g.rect(0, 0, ancho, H); g.clip();
      lista.filter((o) => o.sale >= ini).forEach((o) => {
        const gana = o.resultado > 0; const xs = X(o.sale); const ys = Y(o.precioSalida);
        if (o.desde >= ini) {
          const xe = X(o.desde); g.strokeStyle = gana ? VERDE : ROJO; g.globalAlpha = 0.6; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(xe, Y(o.entrada)); g.lineTo(xs, ys); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
          const y = o.dir > 0 ? Y(x.velas[o.desde].l) + 14 : Y(x.velas[o.desde].h) - 14; etiqueta(g, Math.max(28, xe), Math.max(12, Math.min(H - pie - 10, y)), `${o.dir > 0 ? '▲' : '▼'} ${nombreDe[o.id]}`, '#3b82f6', { tinta: '#fff' });
        }
        etiqueta(g, Math.max(24, Math.min(ancho - 26, xs)), Math.max(12, Math.min(H - pie - 10, ys + (gana === (o.dir > 0) ? -13 : 13))), `${gana ? '+' : ''}${o.resultado.toFixed(1)}R`, gana ? VERDE : ROJO);
      });
      g.restore();
      if (ps) [[ps.tp, 'OBJETIVO', VERDE], [ps.entrada, 'ENTRADA', '#e2e8f0'], [ps.sl, 'STOP', ROJO]].forEach(([v, t, col]) => {
        g.strokeStyle = col; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(ancho, Y(v)); g.stroke(); g.setLineDash([]); etiqueta(g, 6, Y(v), `${t} ${fmt(v)}`, col, { centro: false });
      });
      const u = vs[vs.length - 1]; const col = p >= u.o ? VERDE : ROJO; const yp = Y(s.p); const xp = X(ini + vs.length - 1);
      g.strokeStyle = col; g.globalAlpha = 0.5; g.setLineDash([1, 3]); g.beginPath(); g.moveTo(xp, yp); g.lineTo(ancho, yp); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = col; g.beginPath(); g.arc(xp, yp, 3, 0, 7); g.fill(); g.globalAlpha = 0.25; g.beginPath(); g.arc(xp, yp, 7, 0, 7); g.fill(); g.globalAlpha = 1;
      etiqueta(g, ancho + 1, yp, fmt(p), col, { centro: false, alto: 19 });
      const tol = (s.max - s.min) * 0.0008; if (Math.abs(s.p - p) > tol || Math.abs(s.min - lo) > tol || Math.abs(s.max - hi) > tol) raf = requestAnimationFrame(dibujar);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(dibujar); };
    pedirDibujo.current = pedir; const ro = new ResizeObserver(pedir); ro.observe(cv); pedir();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={lienzo} className="block w-full h-[320px] lg:h-[400px]" role="img" aria-label="Gráfico de velas del oro con las entradas y salidas de la simulación" />;
}
