import React, { useMemo, useState } from 'react';
import { Search, X, Check, MapPin, Sparkles } from 'lucide-react';
import { ZONAS_MAPA, AVENIDAS_MAPA } from './zonasMapa';

const norm = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/*
  Mapa de Bogotá y Soacha para elegir dónde trabaja el profesional.
  Al tocar una localidad se colorea con el degradado VISARKA y "late" con una onda.
*/
export default function MapaLocalidades({ seleccion = [], onCambiar }) {
  const [busqueda, setBusqueda] = useState('');
  const [encima, setEncima] = useState('');
  const elegidas = new Set(seleccion);
  const termino = norm(busqueda);

  const coincide = useMemo(() => {
    if (!termino) return null;
    return new Set(ZONAS_MAPA.filter((z) => norm(z.nombre).includes(termino) || norm(z.grupo).includes(termino) || z.sectores.some((s) => norm(s).includes(termino))).map((z) => z.nombre));
  }, [termino]);
  const sectores = termino
    ? ZONAS_MAPA.flatMap((z) => z.sectores.filter((s) => norm(s).includes(termino)).map((s) => ({ sector: s, localidad: z.nombre })))
    : [];

  const alternar = (nombre) => onCambiar(elegidas.has(nombre) ? seleccion.filter((z) => z !== nombre) : [...seleccion, nombre]);
  const grupo = (g) => ZONAS_MAPA.filter((z) => z.grupo === g).map((z) => z.nombre);
  const todoGrupo = (g) => grupo(g).every((n) => elegidas.has(n));
  const alternarGrupo = (g) => {
    const nombres = grupo(g);
    onCambiar(todoGrupo(g) ? seleccion.filter((z) => !nombres.includes(z)) : [...new Set([...seleccion, ...nombres])]);
  };

  const bogota = grupo('Bogotá').filter((n) => elegidas.has(n)).length;
  const soacha = grupo('Soacha').filter((n) => elegidas.has(n)).length;
  const zonaEncima = ZONAS_MAPA.find((z) => z.nombre === encima);

  return (
    <div className="space-y-3">
      {/* Resumen */}
      <div className="grid grid-cols-3 gap-2">
        {[['Elegidas', seleccion.length, 'text-blue-700'], ['Bogotá', `${bogota}/${grupo('Bogotá').length}`, 'text-slate-900'], ['Soacha', `${soacha}/${grupo('Soacha').length}`, 'text-emerald-700']].map(([t, v, c]) => (
          <div key={t} className="bg-slate-50 ring-1 ring-slate-200/80 rounded-2xl px-3 py-2">
            <p className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">{t}</p>
            <p key={String(v)} className={`vk-aparecer text-lg font-black tabular-nums ${c}`}>{v}</p>
          </div>
        ))}
      </div>

      {/* Búsqueda */}
      <label className="flex items-center gap-2 bg-slate-50 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white rounded-2xl px-3.5 transition">
        <Search size={16} className="text-slate-400 shrink-0" />
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Busca localidad o barrio: Cedritos, Suba…" aria-label="Buscar localidad o barrio" className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
        {busqueda && <button type="button" onClick={() => setBusqueda('')} aria-label="Borrar búsqueda" className="text-slate-400 cursor-pointer"><X size={15} /></button>}
      </label>
      {sectores.length > 0 && (
        <div className="vk-aparecer flex flex-wrap gap-1.5">
          {sectores.map(({ sector, localidad }) => (
            <button key={`${sector}-${localidad}`} type="button" onClick={() => alternar(localidad)}
              className={`vk-presion text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer flex items-center gap-1 ${elegidas.has(localidad) ? 'bg-vk text-white' : 'bg-white ring-1 ring-sky-200 text-blue-800'}`}>
              {elegidas.has(localidad) && <Check size={12} strokeWidth={3} />} {sector} <span className="opacity-70 font-semibold">· {localidad}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mapa */}
      <div className="relative rounded-3xl overflow-hidden ring-1 ring-slate-200 bg-gradient-to-br from-sky-50 via-white to-emerald-50/60">
        <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
          <span className="bg-white/90 backdrop-blur ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-[11px] font-extrabold text-slate-700 shadow-sm flex items-center gap-1.5">
            <MapPin size={12} className="text-blue-600" /> {zonaEncima ? zonaEncima.nombre : 'Toca tus localidades'}
          </span>
          {zonaEncima && <span className="vk-aparecer bg-white/90 backdrop-blur ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-[10px] font-bold text-slate-500 shadow-sm truncate max-w-[50%]">{zonaEncima.sectores.slice(0, 3).join(' · ')}</span>}
        </div>
        <svg viewBox="10 12 336 472" className="w-full h-[22rem] sm:h-[26rem] select-none" role="group" aria-label="Mapa de Bogotá y Soacha">
          <defs>
            <linearGradient id="vkZonaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
            <linearGradient id="vkSoachaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
            <linearGradient id="vkCerros" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#dcfce7" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#86efac" stopOpacity="0.6" />
            </linearGradient>
            <filter id="vkSombra" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.4" floodColor="#1e3a8a" floodOpacity="0.28" />
            </filter>
          </defs>

          <path d="M 112 18 Q 92 84 68 146 Q 42 208 24 272 Q 16 324 38 378" fill="none" stroke="#7dd3fc" strokeWidth="3.4" strokeLinecap="round" opacity="0.7" />
          <path d="M 294 74 Q 318 112 332 164 Q 342 212 336 266 Q 326 306 304 338 L 288 326 Q 316 284 320 226 Q 318 158 286 92 Z" fill="url(#vkCerros)" className="pointer-events-none" />

          {ZONAS_MAPA.map((z) => {
            const sel = elegidas.has(z.nombre);
            const apagada = coincide && !coincide.has(z.nombre) && !sel;
            const resaltada = coincide?.has(z.nombre);
            const sobre = encima === z.nombre;
            return (
              <g key={z.nombre} onClick={() => alternar(z.nombre)} onMouseEnter={() => setEncima(z.nombre)} onMouseLeave={() => setEncima('')}
                role="checkbox" aria-checked={sel} aria-label={z.nombre} tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(z.nombre); } }}
                className="vk-zona cursor-pointer outline-none" style={{ opacity: apagada ? 0.3 : 1 }}>
                <path d={z.d} fill={z.grupo === 'Soacha' ? '#f0fdf4' : '#ffffff'} stroke={resaltada ? '#2563eb' : z.grupo === 'Soacha' ? '#86efac' : '#cbd5e1'} strokeWidth={resaltada ? 2 : 1.2} strokeLinejoin="round" />
                <path key={sel ? 'si' : 'no'} d={z.d} fill={`url(#${z.grupo === 'Soacha' ? 'vkSoachaGrad' : 'vkZonaGrad'})`} stroke="#ffffff" strokeWidth="1.4" strokeLinejoin="round"
                  filter={sel ? 'url(#vkSombra)' : undefined}
                  className={sel ? 'vk-zona-on' : ''} style={{ opacity: sel ? 1 : sobre ? 0.18 : 0, transition: 'opacity 260ms ease' }} />
              </g>
            );
          })}

          <g className="pointer-events-none" opacity="0.45">
            {AVENIDAS_MAPA.map((av) => (
              <g key={av.nombre}>
                <path d={av.d} fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d={av.d} fill="none" stroke="#fbbf24" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0" />
              </g>
            ))}
          </g>

          {ZONAS_MAPA.map((z) => {
            const sel = elegidas.has(z.nombre);
            const apagada = coincide && !coincide.has(z.nombre) && !sel;
            return (
              <g key={`l-${z.nombre}`} className="pointer-events-none" style={{ opacity: apagada ? 0.3 : 1, transition: 'opacity 200ms' }}>
                {sel && <circle key="onda" cx={z.lx} cy={z.ly} r="14" fill="none" stroke="#ffffff" strokeWidth="1.6" className="vk-zona-onda" />}
                <text x={z.lx} y={z.ly + 0.4} textAnchor="middle" dominantBaseline="middle" fontSize={(z.grupo === 'Soacha' ? 5.4 : 7) + (sel ? 0.8 : 0)} fontWeight="800"
                  fill={sel ? '#ffffff' : '#1e293b'} stroke={sel ? 'none' : '#ffffff'} strokeWidth={sel ? 0 : 2.6} paintOrder="stroke"
                  style={{ transition: 'font-size 200ms' }}>
                  {z.nombre.replace(/^Comuna (\d).*/, 'C$1').replace('Correg. ', 'Corr. ').replace('Rafael Uribe Uribe', 'R. Uribe').replace('Antonio Nariño', 'A. Nariño').replace('La Candelaria', 'Candelaria').replace('Los Mártires', 'Mártires')}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2.5 bg-white/90 backdrop-blur ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-[10px] font-bold text-slate-600 shadow-sm pointer-events-none">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-vk" /> Bogotá</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-emerald-600 to-cyan-400" /> Soacha</span>
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 rounded bg-amber-400" /> Vías</span>
        </div>
      </div>

      {/* Atajos y lista */}
      <div className="flex flex-wrap gap-1.5">
        {['Bogotá', 'Soacha'].map((g) => (
          <button key={g} type="button" onClick={() => alternarGrupo(g)} className={`vk-presion text-xs font-extrabold px-3.5 py-2 rounded-full cursor-pointer flex items-center gap-1.5 ${todoGrupo(g) ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-700'}`}>
            <Sparkles size={13} /> {todoGrupo(g) ? `Quitar todo ${g}` : `Todo ${g}`}
          </button>
        ))}
        {seleccion.length > 0 && <button type="button" onClick={() => onCambiar([])} className="vk-presion text-xs font-bold px-3.5 py-2 rounded-full cursor-pointer text-rose-600 bg-rose-50">Limpiar</button>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ZONAS_MAPA.filter((z) => !coincide || coincide.has(z.nombre)).map((z) => {
          const sel = elegidas.has(z.nombre);
          return (
            <button key={z.nombre} type="button" onClick={() => alternar(z.nombre)}
              className={`vk-presion text-xs font-bold pl-2.5 pr-3 py-1.5 rounded-full cursor-pointer flex items-center gap-1 transition-colors ${sel ? (z.grupo === 'Soacha' ? 'bg-gradient-to-r from-emerald-600 to-cyan-500 text-white shadow-sm' : 'bg-vk text-white shadow-sm shadow-sky-500/25') : 'bg-slate-50 ring-1 ring-slate-200 text-slate-600'}`}>
              <span className={`w-4 h-4 rounded-full flex items-center justify-center ${sel ? 'bg-white/25' : 'ring-1 ring-slate-300'}`}>{sel && <Check size={10} strokeWidth={3.5} />}</span>
              {z.nombre}
            </button>
          );
        })}
      </div>
    </div>
  );
}
