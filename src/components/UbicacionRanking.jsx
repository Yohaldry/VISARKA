// Bandera del país y ciudad del profesional, en pequeño, para todos los rankings.
// Las banderas van en SVG para que se vean igual en Android, iPhone y Windows (donde los emojis de bandera salen como letras).
import React from 'react';
import { paisDe } from './ubicacion/moneda';

const BANDERAS = {
  CO: (
    <>
      <rect width="24" height="8" fill="#FCD116" />
      <rect y="8" width="24" height="4" fill="#003893" />
      <rect y="12" width="24" height="4" fill="#CE1126" />
    </>
  ),
  VE: (
    <>
      <rect width="24" height="5.34" fill="#FFCC00" />
      <rect y="5.33" width="24" height="5.34" fill="#00247D" />
      <rect y="10.66" width="24" height="5.34" fill="#CF142B" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = Math.PI * (0.18 + (i * 0.64) / 7);
        return <circle key={i} cx={12 - Math.cos(a) * 4.2} cy={10.2 - Math.sin(a) * 3.4} r="0.45" fill="#fff" />;
      })}
    </>
  ),
  US: (
    <>
      <rect width="24" height="16" fill="#fff" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} y={i * 2.46} width="24" height="1.23" fill="#B22234" />)}
      <rect width="10" height="8.6" fill="#3C3B6E" />
      {[1.6, 4.2, 6.8].map((y) => [1.6, 3.8, 6, 8.2].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.45" fill="#fff" />))}
    </>
  ),
  MX: (
    <>
      <rect width="8" height="16" fill="#006847" />
      <rect x="8" width="8" height="16" fill="#fff" />
      <rect x="16" width="8" height="16" fill="#CE1126" />
      <circle cx="12" cy="8" r="1.9" fill="#8C5A2B" />
      <path d="M10.3 9.4 Q12 11 13.7 9.4" stroke="#3B7A2A" strokeWidth="0.6" fill="none" />
    </>
  ),
};

export function Bandera({ pais, className = 'w-4 h-[11px]' }) {
  const p = paisDe(pais);
  const dibujo = BANDERAS[p.iso];
  if (!dibujo) return null;
  return (
    <svg viewBox="0 0 24 16" className={`${className} inline-block shrink-0 rounded-[2px] ring-1 ring-black/10 overflow-hidden align-[-1px]`} role="img" aria-label={p.id}>
      <title>{p.id}</title>
      {dibujo}
    </svg>
  );
}

// perfil: { pais, ciudad }. claro: para fondos oscuros o de color.
export default function UbicacionRanking({ perfil, claro = false, className = '' }) {
  const ciudad = String(perfil?.ciudad || '').trim();
  if (!ciudad && !perfil?.pais) return null;
  return (
    <span className={`inline-flex items-center gap-1 min-w-0 max-w-full text-[9.5px] font-semibold leading-tight ${claro ? 'text-white/85' : 'text-slate-400'} ${className}`}>
      <Bandera pais={perfil?.pais} className="w-3.5 h-[9.5px]" />
      <span className="truncate">{ciudad || paisDe(perfil?.pais).id}</span>
    </span>
  );
}
