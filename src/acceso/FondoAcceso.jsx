import { useMemo } from 'react';
import './acceso.css';

// Fondo claro con auroras de color y partículas que suben, al estilo VISARKA.
export default function FondoAcceso({ colores = ['#3b82f6', '#8b5cf6', '#06b6d4'], particulas = 18 }) {
  const puntos = useMemo(() => Array.from({ length: particulas }, (_, i) => ({
    left: `${(i * 53) % 100}%`,
    size: 4 + ((i * 7) % 9),
    dur: 9 + ((i * 13) % 11),
    delay: -((i * 17) % 14),
    color: colores[i % colores.length],
  })), [particulas, colores]);
  return (
    <div className="ac-fondo" aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(160deg,#f8fafc_0%,#eef2ff_55%,#f0f9ff_100%)]" />
      <span className="ac-blob" style={{ width: '42vmax', height: '42vmax', left: '-12vmax', top: '-14vmax', background: colores[0] }} />
      <span className="ac-blob" style={{ width: '38vmax', height: '38vmax', right: '-14vmax', top: '10vh', background: colores[1], animationDelay: '-5s' }} />
      <span className="ac-blob" style={{ width: '34vmax', height: '34vmax', left: '25vw', bottom: '-18vmax', background: colores[2], animationDelay: '-9s' }} />
      <div className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(rgba(15,23,42,.18)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      {puntos.map((p, i) => (
        <span key={i} className="ac-particula" style={{ left: p.left, width: p.size, height: p.size, background: p.color, opacity: 0.5, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, boxShadow: `0 0 12px ${p.color}` }} />
      ))}
    </div>
  );
}
