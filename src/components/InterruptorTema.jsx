import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

// Modo día / noche de los paneles de barberos y barberías.
// La elección queda guardada en el dispositivo y se aplica con la clase `vk-oscuro`
// en <html> solo mientras el panel está abierto (el resto de VISARKA sigue en claro).
const CLAVE = 'visarka_tema';
const leerTema = () => { try { return localStorage.getItem(CLAVE) === 'oscuro' ? 'oscuro' : 'claro'; } catch { return 'claro'; } };

export function useTemaPanel() {
  const [tema, setTema] = useState(leerTema);
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.classList.toggle('vk-oscuro', tema === 'oscuro');
    const meta = document.querySelector('meta[name="theme-color"]');
    const antes = meta?.getAttribute('content');
    if (meta && tema === 'oscuro') meta.setAttribute('content', '#0a1020');
    return () => { raiz.classList.remove('vk-oscuro'); if (meta && antes) meta.setAttribute('content', antes); };
  }, [tema]);
  const alternar = () => {
    // Transición suave de colores solo durante el cambio.
    document.documentElement.classList.add('vk-tema-cambiando');
    setTimeout(() => document.documentElement.classList.remove('vk-tema-cambiando'), 600);
    setTema((t) => {
      const nuevo = t === 'oscuro' ? 'claro' : 'oscuro';
      try { localStorage.setItem(CLAVE, nuevo); } catch { /* sin almacenamiento */ }
      return nuevo;
    });
  };
  return { tema, alternar };
}

// Interruptor deslizable: sol a la izquierda (día), luna a la derecha (noche).
export default function InterruptorTema({ tema, onAlternar, className = '' }) {
  const noche = tema === 'oscuro';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={noche}
      aria-label={noche ? 'Modo noche activado: cambiar a modo día' : 'Modo día activado: cambiar a modo noche'}
      title={noche ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
      onClick={onAlternar}
      className={`vk-tema-interruptor relative w-[4.25rem] h-10 rounded-full p-1 shrink-0 cursor-pointer transition-colors duration-500 ${noche ? 'bg-[#1e2a4a] ring-1 ring-indigo-400/40' : 'bg-sky-100 ring-1 ring-sky-200'} ${className}`}
    >
      <Sun size={14} className={`absolute left-2.5 top-1/2 -translate-y-1/2 transition-opacity duration-300 ${noche ? 'opacity-40 text-slate-400' : 'opacity-0'}`} aria-hidden="true" />
      <Moon size={14} className={`absolute right-2.5 top-1/2 -translate-y-1/2 transition-opacity duration-300 ${noche ? 'opacity-0' : 'opacity-50 text-sky-700'}`} aria-hidden="true" />
      <span className={`relative z-10 flex w-8 h-8 rounded-full items-center justify-center shadow-md transition-all duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)] ${noche ? 'translate-x-[1.75rem] bg-indigo-500 text-white rotate-[360deg]' : 'translate-x-0 bg-amber-400 text-white rotate-0'}`}>
        {noche ? <Moon size={16} /> : <Sun size={16} />}
      </span>
    </button>
  );
}
