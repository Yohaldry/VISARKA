import React, { useState } from 'react';

// Mapa de Bogotá (OpenStreetMap) con la ubicación aproximada de las solicitudes.
// Conserva el zoom con dos dedos y el arrastre del mapa original.
export default function MapaSolicitudes({ enLinea, solicitudes, seleccionada, onSeleccionar }) {
  const [zoom, setZoom] = useState(0.9);
  const [mapPan, setMapPan] = useState({ lat: 4.665, lon: -74.08 });
  const [pantallaCompleta, setPantallaCompleta] = useState(false);

  const enfocar = (sol) => {
    if (sol?.coords) setMapPan(sol.coords);
    setZoom(4.5);
    onSeleccionar?.(sol);
  };

  const onTouchStart = (e) => {
    const el = e.currentTarget;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      el.dataset.pinchDist = Math.hypot(dx, dy);
      el.dataset.startZoom = el.dataset.liveZoom || zoom;
      delete el.dataset.lastX;
    } else if (e.touches.length === 1) {
      el.dataset.lastX = e.touches[0].clientX;
      el.dataset.lastY = e.touches[0].clientY;
      el.dataset.dx = el.dataset.dx || 0;
      el.dataset.dy = el.dataset.dy || 0;
    }
  };
  const onTouchMove = (e) => {
    const el = e.currentTarget;
    const stage = el.querySelector('[data-map-stage]');
    if (!stage) return;
    if (e.touches.length === 2 && el.dataset.pinchDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const startDist = Number(el.dataset.pinchDist);
      const startZoom = Number(el.dataset.startZoom || zoom);
      const nextZ = Math.min(12, Math.max(0.6, Number((startZoom * (dist / startDist)).toFixed(2))));
      el.dataset.liveZoom = nextZ;
      stage.style.transform = `translate3d(${el.dataset.dx || 0}px, ${el.dataset.dy || 0}px, 0) scale(${nextZ / zoom})`;
    } else if (e.touches.length === 1 && el.dataset.lastX !== undefined) {
      const mx = e.touches[0].clientX - Number(el.dataset.lastX);
      const my = e.touches[0].clientY - Number(el.dataset.lastY);
      el.dataset.lastX = e.touches[0].clientX;
      el.dataset.lastY = e.touches[0].clientY;
      const dx = Number(el.dataset.dx || 0) + mx;
      const dy = Number(el.dataset.dy || 0) + my;
      el.dataset.dx = dx;
      el.dataset.dy = dy;
      const curZ = Number(el.dataset.liveZoom || zoom);
      stage.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${curZ / zoom})`;
    }
  };
  const onTouchEnd = (e) => {
    const el = e.currentTarget;
    const stage = el.querySelector('[data-map-stage]');
    if (e.touches.length < 2) delete el.dataset.pinchDist;
    if (e.touches.length === 0) {
      const dx = Number(el.dataset.dx || 0);
      const dy = Number(el.dataset.dy || 0);
      const liveZ = Number(el.dataset.liveZoom || zoom);
      if (stage) stage.style.transform = 'translate3d(0,0,0) scale(1)';
      delete el.dataset.lastX; delete el.dataset.lastY; delete el.dataset.dx; delete el.dataset.dy; delete el.dataset.liveZoom;
      const spanNow = 0.065 / liveZ;
      const stepLat = (spanNow * 2) / (el.clientHeight || 288);
      const stepLon = (spanNow * 2.4) / (el.clientWidth || 400);
      setMapPan(p => ({ lat: Math.min(4.82, Math.max(4.52, Number((p.lat + dy * stepLat).toFixed(5)))), lon: Math.min(-73.98, Math.max(-74.20, Number((p.lon - dx * stepLon).toFixed(5)))) }));
      setZoom(liveZ);
    }
  };

  const span = 0.065 / zoom;
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${(mapPan.lon - span * 1.2).toFixed(5)}%2C${(mapPan.lat - span).toFixed(5)}%2C${(mapPan.lon + span * 1.2).toFixed(5)}%2C${(mapPan.lat + span).toFixed(5)}&layer=mapnik`;

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className={`${pantallaCompleta ? 'fixed inset-0 z-[55] rounded-none' : 'relative h-56 rounded-3xl'} overflow-hidden select-none touch-none bg-slate-200 ring-1 ring-slate-200 ${enLinea ? '' : 'grayscale'}`}
    >
      <div data-map-stage className="w-full h-full origin-center will-change-transform">
        <iframe title="Mapa de solicitudes en Bogotá" src={mapSrc} loading="lazy" className="w-full h-full border-0 pointer-events-none" />

        {enLinea && (
          <div className="absolute inset-0 z-10 pointer-events-none">
            {solicitudes.map((sol) => {
              const activa = seleccionada?.id === sol.id;
              return (
                <button
                  key={sol.id}
                  type="button"
                  onClick={() => enfocar(sol)}
                  style={{ top: sol.pin.top, left: sol.pin.left }}
                  className="absolute -translate-x-1/2 -translate-y-full z-20 flex flex-col items-center cursor-pointer pointer-events-auto"
                  aria-label={`Solicitud de ${sol.cliente}`}
                >
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shadow-lg whitespace-nowrap max-w-[150px] truncate ${activa ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}`}>
                    {sol.valor}
                  </span>
                  <span className={`w-0 h-0 border-x-[6px] border-x-transparent border-t-[7px] ${activa ? 'border-t-slate-900' : 'border-t-white'}`} />
                </button>
              );
            })}
          </div>
        )}

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none flex items-center justify-center">
          {enLinea && <span className="absolute w-10 h-10 rounded-full bg-emerald-500/40 agenda-onda" />}
          <span className={`relative w-5 h-5 rounded-full border-[3px] border-white shadow-lg ${enLinea ? 'bg-emerald-500' : 'bg-slate-500'}`} />
        </div>
      </div>

      <div className="absolute top-3 left-3 z-30">
        <button type="button" onClick={() => setPantallaCompleta(!pantallaCompleta)} className="bg-white/95 hover:bg-white text-slate-900 px-3 py-1.5 rounded-full text-xs font-bold shadow-md cursor-pointer transition">
          {pantallaCompleta ? 'Cerrar mapa' : 'Ampliar mapa'}
        </button>
      </div>

      <div className="absolute top-3 right-3 z-30 flex flex-col bg-white/95 rounded-2xl shadow-md overflow-hidden">
        <button type="button" aria-label="Acercar" onClick={() => setZoom(z => Math.min(12, Number((z * 1.45).toFixed(2))))} className="w-9 h-9 hover:bg-slate-100 text-slate-900 font-extrabold text-base cursor-pointer">+</button>
        <span className="h-px bg-slate-200" />
        <button type="button" aria-label="Alejar" onClick={() => setZoom(z => Math.max(0.6, Number((z / 1.45).toFixed(2))))} className="w-9 h-9 hover:bg-slate-100 text-slate-900 font-extrabold text-base cursor-pointer">−</button>
      </div>

      {!enLinea && (
        <div className="absolute inset-x-3 bottom-3 z-30 bg-slate-900/90 text-white rounded-2xl px-4 py-3 text-center text-xs font-bold">
          Conéctate para ver las solicitudes en el mapa
        </div>
      )}
    </div>
  );
}
