// Montos del ranking para administradores: ocultos por defecto; con el ojo se muestran u ocultan.
// La preferencia queda guardada en este dispositivo y se aplica en todas las vistas del ranking a la vez.
import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const CLAVE = 'vk-ranking-ver-montos';
const EVENTO = 'vk-ranking-ver-montos';
const leer = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };

export const MONTO_OCULTO = '$ •••••';

export function useVerMontos() {
  const [ver, setVer] = useState(leer);
  useEffect(() => {
    const al = () => setVer(leer());
    window.addEventListener(EVENTO, al);
    window.addEventListener('storage', al);
    return () => { window.removeEventListener(EVENTO, al); window.removeEventListener('storage', al); };
  }, []);
  const alternar = () => {
    try { localStorage.setItem(CLAVE, ver ? '0' : '1'); } catch { /* sin almacenamiento */ }
    window.dispatchEvent(new Event(EVENTO));
  };
  return [ver, alternar];
}

// Botón del ojo. «claro» para fondos oscuros o de color.
export function BotonVerMontos({ ver, onAlternar, claro = false, className = '' }) {
  const I = ver ? EyeOff : Eye;
  return (
    <button type="button" onClick={onAlternar} aria-pressed={ver}
      aria-label={ver ? 'Ocultar montos del ranking' : 'Mostrar montos del ranking'} title={ver ? 'Ocultar montos' : 'Mostrar montos'}
      className={`vk-presion shrink-0 inline-flex items-center gap-1 rounded-full pl-2 pr-2.5 py-1 text-[11px] font-extrabold cursor-pointer transition ${claro ? 'bg-white/20 text-white ring-1 ring-white/30' : ver ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'} ${className}`}>
      <I size={13} /> {ver ? 'Ocultar' : 'Ver montos'}
    </button>
  );
}
