import { useEffect, useRef } from 'react';

// Nieve que cae sobre toda la pantalla con un viento por ráfagas:
// el ventarrón crece hasta su punto más fuerte, se calma, y vuelve a empezar.
// No bloquea toques (pointer-events: none) y se apaga con «reducir movimiento».
export default function NieveVentarron({ activa = true }) {
  const lienzo = useRef(null);

  useEffect(() => {
    if (!activa) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const cv = lienzo.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    let ancho = 0, alto = 0, dpr = 1;
    let copos = [];
    let raf = 0;
    let ultimo = performance.now();
    let t = 0;

    const nuevo = (arriba) => {
      const capa = Math.random();
      const r = capa < 0.65 ? 1.6 + Math.random() * 2 : capa < 0.92 ? 3 + Math.random() * 2.8 : 6 + Math.random() * 7;
      return {
        x: Math.random() * ancho,
        y: arriba ? -20 - Math.random() * alto * 0.3 : Math.random() * alto,
        r,
        // Los copos grandes están "más cerca": caen y se mueven más rápido.
        cae: 22 + r * 9 + Math.random() * 18,
        peso: 0.55 + r / 12,
        osc: Math.random() * Math.PI * 2,
        oscVel: 0.6 + Math.random() * 1.4,
        alfa: r > 6 ? 0.35 + Math.random() * 0.2 : 0.75 + Math.random() * 0.25,
      };
    };

    const medir = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = window.innerWidth;
      alto = window.innerHeight;
      cv.width = ancho * dpr;
      cv.height = alto * dpr;
      cv.style.width = `${ancho}px`;
      cv.style.height = `${alto}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cantidad = Math.round(Math.min(220, Math.max(70, (ancho * alto) / 3600)));
      while (copos.length < cantidad) copos.push(nuevo(false));
      copos.length = cantidad;
    };

    // Intensidad del ventarrón entre 0 (calma) y 1 (ráfaga máxima).
    // Un ciclo de ~11 s con una segunda onda más corta para que no sea mecánico.
    const rafaga = (s) => {
      const lenta = 0.5 + 0.5 * Math.sin((s / 11) * Math.PI * 2 - Math.PI / 2);
      const corta = 0.5 + 0.5 * Math.sin((s / 3.7) * Math.PI * 2);
      return Math.min(1, Math.pow(lenta, 1.6) * (0.8 + 0.2 * corta));
    };

    const cuadro = (ahora) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      t += dt;
      const g = rafaga(t);
      const vientoX = -18 - g * 230; // empuja de derecha a izquierda
      const vientoY = Math.sin(t * 1.3) * 40 * g; // en la ráfaga los copos suben y bajan

      ctx.clearRect(0, 0, ancho, alto);
      for (const c of copos) {
        c.osc += c.oscVel * dt * (1 + g * 2);
        c.x += (vientoX * c.peso + Math.sin(c.osc) * (14 + g * 30)) * dt;
        c.y += (c.cae * (1 + g * 0.6) + vientoY * c.peso + Math.cos(c.osc * 0.8) * 10 * g) * dt;
        if (c.y > alto + 20) Object.assign(c, nuevo(true), { x: Math.random() * (ancho + 200) });
        if (c.x < -30) { c.x = ancho + 20 + Math.random() * 60; c.y = Math.random() * alto; }
        if (c.x > ancho + 90) c.x = -20;

        ctx.globalAlpha = c.alfa;
        if (c.r > 6) {
          const gr = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
          gr.addColorStop(0, 'rgba(255,255,255,0.95)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gr;
        } else {
          ctx.fillStyle = '#ffffff';
        }
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(cuadro);
    };

    const visibilidad = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { ultimo = performance.now(); raf = requestAnimationFrame(cuadro); }
    };

    medir();
    raf = requestAnimationFrame(cuadro);
    window.addEventListener('resize', medir);
    document.addEventListener('visibilitychange', visibilidad);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', medir);
      document.removeEventListener('visibilitychange', visibilidad);
      ctx.clearRect(0, 0, ancho, alto);
    };
  }, [activa]);

  if (!activa) return null;
  return (
    <canvas
      ref={lienzo}
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none"
      style={{ filter: 'drop-shadow(0 0 1.5px rgba(71,85,105,0.75)) drop-shadow(0 1px 2px rgba(71,85,105,0.35))' }}
    />
  );
}
