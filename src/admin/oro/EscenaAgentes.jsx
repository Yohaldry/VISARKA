import React, { useEffect, useRef } from 'react';
import { EQUIPO, dibujarAgente } from './personajes';

// Capa transparente donde vuelan los agentes, sobre las tarjetas y su puesto. `guion.current` lo actualiza el escáner:
// { tarjeta, activos, medidas, grafico, color }. Solo anima mientras se ve en pantalla.
export default function EscenaAgentes({ guion, puestos }) {
  const lienzo = useRef(null);
  useEffect(() => {
    const cv = lienzo.current; const g = cv.getContext('2d'); let raf = 0; let visto = false; let antes = 0; const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ag = EQUIPO.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, cola: [], listo: false })); const mira = { x: 0, y: 0, w: 0, h: 0, listo: false };
    const caja = (el, base) => { const r = el?.getBoundingClientRect(); return r && r.width ? { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height } : null; };
    const cuadro = (ms) => {
      raf = 0; if (!visto || document.visibilityState !== 'visible') return; if (ms - antes < 15) { raf = requestAnimationFrame(cuadro); return; }
      const dt = Math.min(0.05, (ms - antes) / 1000 || 0.016); antes = ms; const t = ms / 1000; const base = cv.getBoundingClientRect(); const W = base.width; const H = base.height; const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const { tarjeta, activos = [], medidas, grafico, color = '#38bdf8' } = guion.current; const foco = caja(grafico, base); const objetivo = foco ? null : caja(tarjeta, base);

      // Mira: salta de tarjeta en tarjeta, con esquinas y cruz.
      if (objetivo) {
        const k = quieto || !mira.listo ? 1 : 1 - Math.exp(-dt * 9); mira.listo = true; ['x', 'y', 'w', 'h'].forEach((q) => { mira[q] += (objetivo[q] - mira[q]) * k; });
        const cx = mira.x + mira.w / 2; const cy = mira.y + mira.h * 0.62; g.strokeStyle = color; g.lineWidth = 1; g.globalAlpha = 0.22; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, H - 78); g.moveTo(0, cy); g.lineTo(W, cy); g.stroke(); g.globalAlpha = 1;
        esquinas(mira.x, mira.y, mira.w, mira.h, color); g.save(); g.translate(cx, cy); g.rotate(quieto ? 0 : t * 0.9); g.lineWidth = 1.6; g.globalAlpha = 0.85; for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(0, 0, 13, q * Math.PI / 2 + 0.25, q * Math.PI / 2 + 1.3); g.stroke(); } g.restore();
      } else { mira.listo = false; if (foco) esquinas(foco.x + 1, foco.y + 1, foco.w - 2, foco.h - 2, color); }

      const M = medidas?.current; const metas = [];
      ag.forEach((a, k) => {
        const p = caja(puestos.current[k], base); if (!p) return; const casa = { x: p.x + p.w / 2, y: p.y + 24 }; const orden = activos.indexOf(k); let d = casa; let hilo = null;
        if (orden >= 0 && objetivo) d = { x: objetivo.x + objetivo.w * (orden ? 0.8 : 0.2) + Math.sin(t * 1.7 + k) * 7, y: objetivo.y + objetivo.h * (orden ? 0.5 : 0.84) + Math.cos(t * 2.1 + k) * 6 };
        else if (orden >= 0 && foco) {
          const lugar = M?.plan ? [M.plan.tp, M.plan.sl, M.precio?.y][orden] : M?.zonas?.[orden]?.y ?? null; const y = lugar == null ? foco.h * (0.3 + 0.2 * orden) : lugar;
          const x = M ? Math.min(M.ancho - 26, M.ancho * (M.plan ? 0.62 : 0.55) + orden * 22) : foco.w / 2; d = { x: foco.x + x + Math.sin(t * 1.3 + k * 2) * 12, y: foco.y + Math.max(26, Math.min(foco.h - 40, y + (orden === 1 ? 24 : -24))) + Math.cos(t * 1.9 + k) * 4 };
          if (lugar != null && M) hilo = { x: foco.x + M.ancho - 4, y: foco.y + y };
        } else d = { x: casa.x, y: casa.y + (quieto ? 0 : Math.sin(t * 2 + k * 1.1) * 2.4) };
        if (!a.listo || quieto) { a.x = d.x; a.y = d.y; a.vx = 0; a.vy = 0; a.listo = true; }
        else { const f = orden >= 0 ? 46 : 38; const am = 11.5; a.vx += ((d.x - a.x) * f - a.vx * am) * dt; a.vy += ((d.y - a.y) * f - a.vy * am) * dt; a.x += a.vx * dt; a.y += a.vy * dt; }
        metas.push({ k, a, hilo, orden });
      });
      metas.sort((p, q) => p.orden - q.orden).forEach(({ k, a, hilo, orden }) => {
        const c = EQUIPO[k].color; const v = Math.hypot(a.vx, a.vy); a.cola.push([a.x, a.y]); if (a.cola.length > 16) a.cola.shift();
        if (v > 60) { g.lineCap = 'round'; g.strokeStyle = c; for (let q = 1; q < a.cola.length; q++) { g.globalAlpha = (q / a.cola.length) * 0.4; g.lineWidth = 1 + (q / a.cola.length) * 7; g.beginPath(); g.moveTo(...a.cola[q - 1]); g.lineTo(...a.cola[q]); g.stroke(); } g.globalAlpha = 1; }
        if (hilo && v < 90) { g.strokeStyle = c; g.globalAlpha = 0.55; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(hilo.x, hilo.y); g.stroke(); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.arc(hilo.x, hilo.y, 2.5, 0, 7); g.fill(); }
        if (orden >= 0) { const h = g.createRadialGradient(a.x, a.y, 4, a.x, a.y, 30); h.addColorStop(0, `${c}55`); h.addColorStop(1, `${c}00`); g.fillStyle = h; g.beginPath(); g.arc(a.x, a.y, 30, 0, 7); g.fill(); }
        dibujarAgente(g, k, a.x, a.y, orden >= 0 ? 12.5 : 11.5, t, Math.max(-0.4, Math.min(0.4, a.vx / 900)), true);
      });
      if (!quieto) raf = requestAnimationFrame(cuadro);
    };
    function esquinas(x, y, w, h, c) { const l = 12; g.strokeStyle = c; g.lineWidth = 2.4; g.globalAlpha = 0.95; [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([a, b, i, j]) => { g.beginPath(); g.moveTo(a + i * l, b); g.lineTo(a, b); g.lineTo(a, b + j * l); g.stroke(); }); g.globalAlpha = 1; }
    const seguir = () => { if (!raf) raf = requestAnimationFrame(cuadro); };
    const io = new IntersectionObserver(([e]) => { visto = e.isIntersecting; if (visto) seguir(); }); io.observe(cv); document.addEventListener('visibilitychange', seguir);
    const lento = quieto ? setInterval(seguir, 800) : 0;
    return () => { io.disconnect(); cancelAnimationFrame(raf); clearInterval(lento); document.removeEventListener('visibilitychange', seguir); };
  }, [guion, puestos]);
  return <canvas ref={lienzo} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none z-10" />;
}
