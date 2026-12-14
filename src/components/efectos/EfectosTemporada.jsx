import { useEffect, useRef } from 'react';

// Motor de efectos de temporada: dibuja en un lienzo fijo sobre la pantalla las
// partículas del tema (nieve, confeti, luces, emojis…) con viento y movimiento.
// No bloquea toques, se pausa en segundo plano y respeta «reducir movimiento».

const TAU = Math.PI * 2;

// Viento por tipo: devuelve intensidad 0..1 según el tiempo.
function vientoDe(tipo, s) {
  if (tipo === 'rafagas') {
    const lenta = 0.5 + 0.5 * Math.sin((s / 11) * TAU - Math.PI / 2);
    const corta = 0.5 + 0.5 * Math.sin((s / 3.7) * TAU);
    return Math.min(1, Math.pow(lenta, 1.6) * (0.8 + 0.2 * corta));
  }
  if (tipo === 'brisa') return 0.18 + 0.14 * Math.sin((s / 9) * TAU);
  return 0.05;
}

// Emojis dibujados una vez en un lienzo aparte (dibujar texto en cada cuadro es lento).
const cacheEmoji = new Map();
function imagenEmoji(emoji, px) {
  const clave = `${emoji}|${px}`;
  if (cacheEmoji.has(clave)) return cacheEmoji.get(clave);
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(px * 1.4);
  const x = c.getContext('2d');
  x.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(emoji, c.width / 2, c.height / 2 + px * 0.06);
  cacheEmoji.set(clave, c);
  return c;
}

const azar = (a, b) => a + Math.random() * (b - a);
const elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];

export default function EfectosTemporada({ tema, activa = true }) {
  const lienzo = useRef(null);
  const capaRelampago = useRef(null);

  useEffect(() => {
    if (!activa || !tema) return undefined;
    // Muchos Android activan «reducir movimiento» (ahorro de batería): no se apaga, va más suave.
    const suave = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const cv = lienzo.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    let ancho = 0, alto = 0;
    let parts = [];
    let raf = 0;
    let ultimo = performance.now();
    let t = 0;
    let proximoRayo = 6 + Math.random() * 8;

    const crear = (g, inicial) => {
      const p = { g, osc: Math.random() * TAU, oscVel: azar(0.6, 1.8), giro: Math.random() * TAU, giroVel: azar(-3, 3) };
      if (g.tipo === 'copo') {
        const capa = Math.random();
        p.r = capa < 0.65 ? azar(1.6, 3.6) : capa < 0.92 ? azar(3, 5.8) : azar(6, 13);
        p.vel = 22 + p.r * 9 + azar(0, 18);
        p.peso = 0.55 + p.r / 12;
        p.alfa = p.r > 6 ? azar(0.35, 0.55) : azar(0.75, 1);
      } else if (g.tipo === 'confeti') {
        p.w = azar(6, 11); p.h = azar(3, 6);
        p.color = elegir(g.colores);
        p.vel = azar(45, 95);
        p.peso = azar(0.6, 1.1);
        p.alfa = azar(0.85, 1);
        p.giroVel = azar(-6, 6);
      } else if (g.tipo === 'luz') {
        p.r = azar(2.5, 7);
        p.color = elegir(g.colores);
        p.vel = azar(14, 34);
        p.peso = 0.4;
        p.alfa = azar(0.55, 0.95);
      } else {
        p.px = Math.round(azar(18, 34));
        p.img = imagenEmoji(elegir(g.emojis), p.px);
        p.vel = g.mov === 'cruza' ? azar(70, 140) : azar(22, 50);
        p.peso = 0.7;
        p.alfa = g.mov === 'flota' ? azar(0.55, 0.85) : azar(0.8, 1);
        p.giroVel = azar(-0.8, 0.8);
        p.dir = Math.random() < 0.5 ? -1 : 1;
      }
      // Posición de entrada según el movimiento.
      if (g.mov === 'sube') { p.x = Math.random() * ancho; p.y = inicial ? Math.random() * alto : alto + 30; }
      else if (g.mov === 'cruza') { p.y = azar(alto * 0.05, alto * 0.7); p.x = inicial ? Math.random() * ancho : (p.dir > 0 ? -40 : ancho + 40); }
      else if (g.mov === 'flota') { p.x = Math.random() * ancho; p.y = Math.random() * alto; p.vida = 0; p.dura = azar(6, 11); }
      else { p.x = Math.random() * (ancho + 120) - 60; p.y = inicial ? Math.random() * alto : -30 - Math.random() * alto * 0.3; }
      return p;
    };

    // Cubre siempre toda la pantalla, también cuando la barra del navegador de Android se esconde.
    const medir = (regenerar = true) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const antes = alto;
      ancho = Math.max(window.innerWidth, document.documentElement.clientWidth || 0);
      alto = Math.max(window.innerHeight, window.visualViewport?.height || 0, window.screen?.height || 0);
      if (!regenerar && antes && alto !== antes) for (const p of parts) p.y = (p.y / antes) * alto;
      cv.width = ancho * dpr;
      cv.height = alto * dpr;
      cv.style.width = `${ancho}px`;
      cv.style.height = `${alto}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!regenerar && parts.length) return;
      const base = Math.min(220, Math.max(70, (ancho * alto) / 3600)) * (suave ? 0.6 : 1);
      parts = [];
      for (const g of tema.grupos) {
        const n = Math.max(2, Math.round(base * g.cantidad));
        for (let i = 0; i < n; i += 1) parts.push(crear(g, true));
      }
    };

    const fuera = (p) => {
      const m = p.g.mov;
      if (m === 'sube') return p.y < -40;
      if (m === 'cruza') return p.dir > 0 ? p.x > ancho + 50 : p.x < -50;
      if (m === 'flota') return p.vida > p.dura;
      return p.y > alto + 30;
    };

    const cuadro = (ahora) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000) * (suave ? 0.6 : 1);
      ultimo = ahora;
      t += dt;
      const g = vientoDe(tema.viento, t);
      const vx = -18 - g * 230;
      const vy = Math.sin(t * 1.3) * 40 * g;

      ctx.clearRect(0, 0, ancho, alto);

      if (tema.niebla) {
        const gr = ctx.createLinearGradient(0, alto * 0.55, 0, alto);
        gr.addColorStop(0, 'rgba(0,0,0,0)');
        gr.addColorStop(1, tema.niebla);
        ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.5);
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, ancho, alto);
      }

      for (let i = 0; i < parts.length; i += 1) {
        let p = parts[i];
        p.osc += p.oscVel * dt * (1 + g * 2);
        p.giro += p.giroVel * dt * (1 + g);
        const mov = p.g.mov;
        if (mov === 'cae') {
          p.x += (vx * p.peso + Math.sin(p.osc) * (14 + g * 30)) * dt;
          p.y += (p.vel * (1 + g * 0.6) + vy * p.peso) * dt;
        } else if (mov === 'sube') {
          p.x += (vx * 0.25 * p.peso + Math.sin(p.osc) * 18) * dt;
          p.y -= p.vel * dt;
        } else if (mov === 'cruza') {
          p.x += p.dir * p.vel * (1 + g * 0.5) * dt;
          p.y += Math.sin(p.osc * 1.6) * 40 * dt;
        } else {
          p.vida += dt;
          p.x += Math.sin(p.osc * 0.5) * 12 * dt;
          p.y += Math.cos(p.osc * 0.7) * 10 * dt;
        }
        if (fuera(p)) { p = crear(p.g, false); parts[i] = p; }
        // El viento saca los copos por un lado y entran por el otro a la misma altura: la nieve cubre siempre toda la pantalla.
        if (mov === 'cae') { if (p.x < -60) p.x += ancho + 120; else if (p.x > ancho + 60) p.x -= ancho + 120; }

        let alfa = p.alfa;
        if (mov === 'flota') alfa *= Math.sin(Math.min(1, p.vida / p.dura) * Math.PI);
        ctx.globalAlpha = Math.max(0, alfa);

        if (p.g.tipo === 'copo') {
          if (p.r > 6) {
            const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
            gr.addColorStop(0, 'rgba(255,255,255,0.95)');
            gr.addColorStop(0.6, 'rgba(241,245,249,0.75)');
            gr.addColorStop(1, tema.sombra ? 'rgba(148,163,184,0)' : 'rgba(255,255,255,0)');
            ctx.fillStyle = gr;
          } else {
            // Borde gris suave dibujado en el lienzo (el filtro CSS no funciona bien en Android).
            if (tema.sombra) {
              ctx.fillStyle = 'rgba(71,85,105,0.38)';
              ctx.beginPath(); ctx.arc(p.x, p.y + 0.4, p.r + 1.1, 0, TAU); ctx.fill();
            }
            ctx.fillStyle = '#ffffff';
          }
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        } else if (p.g.tipo === 'confeti') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.giro);
          ctx.scale(1, Math.cos(p.osc * 2.5)); // da la vuelta como un papelito
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        } else if (p.g.tipo === 'luz') {
          const parpadeo = 0.75 + 0.25 * Math.sin(p.osc * 4);
          const r = p.r * 3.2;
          const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          gr.addColorStop(0, '#fffbeb');
          gr.addColorStop(0.25, p.color);
          gr.addColorStop(1, 'rgba(251,191,36,0)');
          ctx.globalAlpha = Math.max(0, alfa * parpadeo);
          ctx.fillStyle = gr;
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
        } else {
          const s = p.img.width;
          ctx.save();
          ctx.translate(p.x, p.y);
          if (p.g.aletea) ctx.scale(p.dir, 0.55 + 0.45 * Math.abs(Math.sin(p.osc * 7)));
          else ctx.rotate(Math.sin(p.giro) * 0.35);
          ctx.drawImage(p.img, -s / 2, -s / 2);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;

      // Relámpago suave y ocasional (Halloween). Sin destellos fuertes.
      if (tema.relampagos && capaRelampago.current) {
        proximoRayo -= dt;
        if (proximoRayo <= 0) {
          proximoRayo = 9 + Math.random() * 10;
          const el = capaRelampago.current;
          el.style.transition = 'none';
          el.style.opacity = '0.12';
          requestAnimationFrame(() => { el.style.transition = 'opacity 900ms ease-out'; el.style.opacity = '0'; });
        }
      }
      raf = requestAnimationFrame(cuadro);
    };

    const visibilidad = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { ultimo = performance.now(); raf = requestAnimationFrame(cuadro); }
    };

    let anchoPrevio = 0;
    const alCambiar = () => { const w = window.innerWidth; medir(w !== anchoPrevio); anchoPrevio = w; };
    medir();
    anchoPrevio = window.innerWidth;
    raf = requestAnimationFrame(cuadro);
    window.addEventListener('resize', alCambiar);
    window.visualViewport?.addEventListener('resize', alCambiar);
    document.addEventListener('visibilitychange', visibilidad);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', alCambiar);
      window.visualViewport?.removeEventListener('resize', alCambiar);
      document.removeEventListener('visibilitychange', visibilidad);
      ctx.clearRect(0, 0, ancho, alto);
    };
  }, [tema, activa]);

  if (!activa || !tema) return null;
  return (
    <>
      <canvas
        ref={lienzo}
        aria-hidden="true"
        data-efecto={tema.id}
        className="fixed left-0 top-0 z-[45] pointer-events-none"
        style={{ transform: 'translateZ(0)' }}
      />
      {tema.relampagos && (
        <div ref={capaRelampago} aria-hidden="true" className="fixed inset-0 z-[44] pointer-events-none bg-violet-100" style={{ opacity: 0 }} />
      )}
    </>
  );
}
