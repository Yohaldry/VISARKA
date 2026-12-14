import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bike, Navigation, Store } from 'lucide-react';

// Mapa panorámico (OpenStreetMap) con el cliente y las barberías: verde = cerca, amarillo = más lejos.
const TAM = 256;
const lon2x = (lng, z) => ((lng + 180) / 360) * TAM * 2 ** z;
const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * TAM * 2 ** z;
};

export default function MapaBarberiasCuadros({ yo, barberias = [], profesionales = [], elegida, onElegir, className = 'h-72' }) {
  const caja = useRef(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = caja.current;
    if (!el) return undefined;
    const medir = () => setTam({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const puntos = useMemo(() => barberias.filter((e) => Number.isFinite(e.ubicacion?.lat) && Number.isFinite(e.ubicacion?.lng)), [barberias]);

  const vista = useMemo(() => {
    const { w, h } = tam;
    if (!w || !h) return null;
    const todos = [...(yo ? [yo] : []), ...puntos.map((e) => e.ubicacion), ...profesionales];
    const foco = elegida?.ubicacion && yo ? [yo, elegida.ubicacion] : null;
    const usar = foco || todos;
    let z; let cx; let cy;
    if (!usar.length) {
      z = 11; cx = lon2x(-74.0836, z); cy = lat2y(4.6533, z);
    } else if (usar.length === 1) {
      z = 15; cx = lon2x(usar[0].lng, z); cy = lat2y(usar[0].lat, z);
    } else {
      const lats = usar.map((p) => p.lat); const lngs = usar.map((p) => p.lng);
      const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
      for (z = 17; z > 3; z -= 1) {
        if (lon2x(d, z) - lon2x(c, z) < w - 90 && lat2y(a, z) - lat2y(b, z) < h - 110) break;
      }
      cx = (lon2x(c, z) + lon2x(d, z)) / 2; cy = (lat2y(a, z) + lat2y(b, z)) / 2;
    }
    const x0 = cx - w / 2; const y0 = cy - h / 2; const n = 2 ** z;
    const tiles = [];
    for (let tx = Math.floor(x0 / TAM); tx <= Math.floor((x0 + w) / TAM); tx += 1) {
      for (let ty = Math.floor(y0 / TAM); ty <= Math.floor((y0 + h) / TAM); ty += 1) {
        if (ty < 0 || ty >= n) continue;
        tiles.push({ key: `${z}-${tx}-${ty}`, src: `https://tile.openstreetmap.org/${z}/${((tx % n) + n) % n}/${ty}.png`, left: tx * TAM - x0, top: ty * TAM - y0 });
      }
    }
    return { z, tiles, pos: (p) => ({ x: lon2x(p.lng, z) - x0, y: lat2y(p.lat, z) - y0 }) };
  }, [tam, yo, puntos, elegida, profesionales]);

  return (
    <div ref={caja} className={`relative overflow-hidden rounded-3xl bg-sky-50 ring-1 ring-slate-200 shadow-inner ${className}`}>
      {vista && (
        <div key={vista.z + (elegida?.id || '')} className="absolute inset-0 vk-mapa-entrar">
          <div className="absolute inset-0 [filter:saturate(0.7)_brightness(1.04)]">
            {vista.tiles.map((t) => (
              <img key={t.key} src={t.src} alt="" draggable={false} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                className="absolute select-none pointer-events-none" style={{ left: t.left, top: t.top, width: TAM, height: TAM }} />
            ))}
          </div>
          {yo && elegida?.ubicacion && (() => {
            const a = vista.pos(yo); const b = vista.pos(elegida.ubicacion);
            return (
              <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={elegida.cerca ? '#10b981' : '#f59e0b'} strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" className="vk-ruta-cliente" />
              </svg>
            );
          })()}
          {profesionales.map((g, i) => {
            const q = vista.pos(g);
            return (
              <span key={g.id} className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none vk-pin-caer" style={{ left: q.x, top: q.y, zIndex: 2, animationDelay: `${300 + i * 90}ms` }}>
                <span className="absolute w-24 h-24 rounded-full bg-violet-500/15 ring-1 ring-violet-400/40" />
                <span className="relative h-7 px-2 rounded-full bg-violet-600 text-white text-[11px] font-black flex items-center gap-1 ring-[3px] ring-white shadow-lg"><Bike size={12} />{g.cantidad}</span>
                <span className="relative mt-0.5 text-[9.5px] font-extrabold text-violet-800 bg-white/90 px-1.5 rounded">{g.zona}</span>
              </span>
            );
          })}
          {puntos.map((e, i) => {
            const q = vista.pos(e.ubicacion);
            const activa = elegida?.id === e.id;
            return (
              <button key={e.id} type="button" onClick={() => onElegir?.(e)} title={e.nombre}
                className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center cursor-pointer vk-pin-caer"
                style={{ left: q.x, top: q.y, zIndex: activa ? 6 : 3, animationDelay: `${120 + i * 70}ms` }}>
                <span className={`mb-1 max-w-[8.5rem] truncate text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shadow ring-1 transition ${activa ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white/95 text-slate-900 ring-slate-200'}`}>{e.nombre}</span>
                <span className={`relative w-9 h-9 rounded-full flex items-center justify-center ring-[3px] ring-white shadow-lg transition-transform ${activa ? 'scale-125' : ''} ${e.cerca ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-amber-950'}`}>
                  {e.foto ? <img src={e.foto} alt="" className="w-full h-full rounded-full object-cover" /> : <Store size={16} />}
                  <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white ${e.cerca ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                </span>
                <span className="w-2 h-2 -mt-1 rotate-45 bg-white shadow" />
              </button>
            );
          })}
          {yo && (() => {
            const q = vista.pos(yo);
            return (
              <span className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ left: q.x, top: q.y, zIndex: 5 }}>
                <span className="absolute inset-0 -m-4 rounded-full bg-sky-400/30 animate-ping" />
                <span className="relative w-5 h-5 rounded-full bg-sky-500 ring-4 ring-white shadow-lg flex items-center justify-center"><Navigation size={9} className="text-white" /></span>
              </span>
            );
          })()}
        </div>
      )}
      <div className="absolute left-2 bottom-2 flex gap-1.5 text-[10px] font-extrabold">
        {yo && <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Tú</span>}
        <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Cerca</span>
        <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Más lejos</span>
      </div>
      <span className="absolute bottom-1 right-1.5 text-[9px] text-slate-600 bg-white/80 px-1 rounded">© OpenStreetMap</span>
    </div>
  );
}
