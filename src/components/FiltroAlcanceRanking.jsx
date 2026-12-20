import React from 'react';
import { Building2, Globe2, MapPin, Flag } from 'lucide-react';
import { ALCANCES_RANKING } from './rankingFacturacion';

const ICONOS = { establecimiento: Building2, ciudad: MapPin, pais: Flag, mundo: Globe2 };

// Selector compacto del alcance del ranking (píldoras con indicador que se desliza).
export default function FiltroAlcanceRanking({ valor, onCambiar, opciones = ['ciudad', 'pais', 'mundo'], className = '' }) {
  const lista = ALCANCES_RANKING.filter((a) => opciones.includes(a.id));
  const i = Math.max(0, lista.findIndex((a) => a.id === valor));
  return (
    <div role="tablist" aria-label="Alcance del ranking" className={`relative grid rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-200/70 ${className}`} style={{ gridTemplateColumns: `repeat(${lista.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="absolute top-0.5 bottom-0.5 left-0.5 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 shadow-md transition-transform duration-300 ease-out"
        style={{ width: `calc((100% - 4px) / ${lista.length})`, transform: `translateX(${i * 100}%)` }} />
      {lista.map((a) => {
        const I = ICONOS[a.id];
        const on = a.id === valor;
        return (
          <button key={a.id} type="button" role="tab" aria-selected={on} onClick={() => onCambiar(a.id)} title={a.texto}
            className={`relative z-10 flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-extrabold rounded-full transition-colors cursor-pointer ${on ? 'text-white' : 'text-slate-500 hover:text-slate-800'}`}>
            <I size={11} className="shrink-0" /> <span className="truncate">{a.corto}</span>
          </button>
        );
      })}
    </div>
  );
}
