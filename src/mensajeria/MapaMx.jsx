import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Store, MapPin, Bike, Navigation } from 'lucide-react';

// Mapa de OpenStreetMap que se ajusta solo a los puntos (tiendas, destinos y domiciliarios).
const TAM = 256;
const lon2x = (lng, z) => ((lng + 180) / 360) * TAM * 2 ** z;
const lat2y = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * TAM * 2 ** z;
};

const ESTILO = {
  tienda: { Icono: Store, clase: 'bg-slate-950 text-white' },
  destino: { Icono: MapPin, clase: 'bg-mx text-white' },
  moto: { Icono: Bike, clase: 'bg-emerald-500 text-white' },
  ocupado: { Icono: Bike, clase: 'bg-violet-600 text-white' },
  pedido: { Icono: Store, clase: 'bg-rose-500 text-white' },
  motoInactiva: { Icono: Bike, clase: 'bg-slate-400 text-white' },
  yo: { Icono: Navigation, clase: 'bg-sky-500 text-white' },
};

export default function MapaMx({ puntos = [], ruta = [], zonas = [], className = 'h-64', centro = { lat: 4.6533, lng: -74.0836 }, onPunto, oscuro = false }) {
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

  const validos = useMemo(() => puntos.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng)), [puntos]);

  const vista = useMemo(() => {
    const { w, h } = tam;
    if (!w || !h) return null;
    const todos = [...validos, ...ruta.filter((p) => p && Number.isFinite(p.lat))];
    let z = 13;
    let cx;
    let cy;
    if (todos.length <= 1) {
      const c = todos[0] || centro;
      z = todos.length ? 15 : 11;
      cx = lon2x(c.lng, z);
      cy = lat2y(c.lat, z);
    } else {
      const lats = todos.map((p) => p.lat);
      const lngs = todos.map((p) => p.lng);
      const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
      for (z = 17; z > 3; z -= 1) {
        const ancho = lon2x(maxLng, z) - lon2x(minLng, z);
        const alto = lat2y(minLat, z) - lat2y(maxLat, z);
        if (ancho < w - 80 && alto < h - 80) break;
      }
      cx = (lon2x(minLng, z) + lon2x(maxLng, z)) / 2;
      cy = (lat2y(minLat, z) + lat2y(maxLat, z)) / 2;
    }
    const x0 = cx - w / 2;
    const y0 = cy - h / 2;
    const tiles = [];
    const n = 2 ** z;
    for (let tx = Math.floor(x0 / TAM); tx <= Math.floor((x0 + w) / TAM); tx += 1) {
      for (let ty = Math.floor(y0 / TAM); ty <= Math.floor((y0 + h) / TAM); ty += 1) {
        if (ty < 0 || ty >= n) continue;
        tiles.push({ key: `${z}-${tx}-${ty}`, src: `https://tile.openstreetmap.org/${z}/${((tx % n) + n) % n}/${ty}.png`, left: tx * TAM - x0, top: ty * TAM - y0 });
      }
    }
    const pos = (p) => ({ x: lon2x(p.lng, z) - x0, y: lat2y(p.lat, z) - y0 });
    return { tiles, pos };
  }, [tam, validos, ruta, centro]);

  return (
    <div ref={caja} className={`relative overflow-hidden rounded-2xl ${oscuro ? 'bg-slate-800' : 'bg-slate-100'} ${className}`}>
      {vista && (
        <>
          <div className={`absolute inset-0 ${oscuro ? 'opacity-70 [filter:grayscale(0.6)_invert(0.92)_hue-rotate(180deg)]' : '[filter:saturate(0.75)]'}`}>
            {vista.tiles.map((t) => (
              <img key={t.key} src={t.src} alt="" draggable={false} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} className="absolute select-none pointer-events-none" style={{ left: t.left, top: t.top, width: TAM, height: TAM }} />
            ))}
          </div>
          {zonas.filter((z) => z && Number.isFinite(z.lat)).map((z, i) => {
            const q = vista.pos(z);
            return <span key={`z${i}`} aria-hidden="true" className="absolute rounded-full pointer-events-none mx-zona" style={{ left: q.x, top: q.y, width: 170, height: 170, background: 'radial-gradient(circle, rgba(239,68,68,0.6) 0%, rgba(239,68,68,0.3) 45%, rgba(239,68,68,0) 70%)' }} />;
          })}
          {ruta.length > 1 && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
              <polyline points={ruta.filter((p) => p && Number.isFinite(p.lat)).map((p) => { const q = vista.pos(p); return `${q.x},${q.y}`; }).join(' ')}
                fill="none" stroke={document.documentElement.classList.contains('tema-vk') ? '#6366f1' : '#ff4d2e'} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="mx-ruta" />
            </svg>
          )}
          {validos.map((p, i) => {
            const q = vista.pos(p);
            const e = ESTILO[p.tipo] || ESTILO.destino;
            const Icono = e.Icono;
            return (
              <button key={p.id || i} type="button" onClick={() => onPunto?.(p)} title={p.etiqueta}
                className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center cursor-pointer group" style={{ left: q.x, top: q.y, zIndex: p.tipo === 'moto' ? 3 : 2 }}>
                {p.etiqueta && <span className="mb-1 max-w-[9rem] truncate text-[10px] font-extrabold bg-white/95 text-slate-900 px-1.5 py-0.5 rounded-md shadow ring-1 ring-slate-200">{p.etiqueta}</span>}
                <span className={`relative w-8 h-8 rounded-full flex items-center justify-center ring-[3px] ring-white shadow-lg ${e.clase} ${p.latido ? 'mx-latido' : ''}`}>
                  <Icono size={15} />
                  {p.numero != null && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-slate-950 text-[10px] font-black flex items-center justify-center shadow">{p.numero}</span>}
                </span>
                <span className="w-2 h-2 -mt-1 rotate-45 bg-white shadow" />
              </button>
            );
          })}
        </>
      )}
      <span className="absolute bottom-1 right-1.5 text-[9px] text-slate-600 bg-white/80 px-1 rounded">© OpenStreetMap</span>
    </div>
  );
}
