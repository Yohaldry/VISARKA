import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import urlTrabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Maximize2, Minimize2, Power } from 'lucide-react';
import { localidadesConDemanda } from '../../../clientes/localidades';

maplibregl.setWorkerUrl(urlTrabajador);

// Mapa vectorial del profesional: su posición, las solicitudes y, en verde, las zonas donde
// hay clientes buscando (más intenso donde hay más demanda). Apagado cuando está desconectado.
const ESTILO = 'https://tiles.openfreemap.org/styles/positron';
const BOGOTA = { lat: 4.6533, lng: -74.0836 };
const quieto = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const vacio = { type: 'FeatureCollection', features: [] };
const limpio = (t) => String(t || '').replace(/[<>&"]/g, '');

export default function MapaDemandaVector({ enLinea, demanda = [], solicitudes = [], yo, seleccionada, onSeleccionar, onFallo }) {
  const caja = useRef(null);
  const mapa = useRef(null);
  const marcas = useRef([]);
  const marcaYo = useRef(null);
  const elegir = useRef(onSeleccionar);
  useEffect(() => { elegir.current = onSeleccionar; });
  const [listo, setListo] = useState(false);
  const [grande, setGrande] = useState(false);

  useEffect(() => {
    if (!caja.current) return undefined;
    let m;
    const c = yo || BOGOTA;
    try {
      m = new maplibregl.Map({ container: caja.current, style: ESTILO, center: [c.lng, c.lat], zoom: 10, attributionControl: { compact: true }, dragRotate: false, fadeDuration: 0 });
    } catch (e) { console.warn(e); onFallo?.(); return undefined; }
    mapa.current = m;
    m.touchZoomRotate.disableRotation();
    const sinEstilo = setTimeout(() => { if (!m.isStyleLoaded()) onFallo?.(); }, 12000);
    m.on('error', (e) => { if (!m.isStyleLoaded() && /style|Failed to fetch|NetworkError/i.test(String(e?.error?.message || e?.error || ''))) onFallo?.(); });
    m.on('load', () => {
      clearTimeout(sinEstilo);
      // Localidades: cada una con su color suave y su borde; en verde las que tienen demanda.
      const base = localidadesConDemanda([]);
      m.addSource('localidades', { type: 'geojson', data: base.geojson });
      m.addSource('localidades-centros', { type: 'geojson', data: base.centros });
      m.addLayer({ id: 'loc-color', type: 'fill', source: 'localidades', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.12, 'fill-opacity-transition': { duration: 800 } } });
      m.addLayer({ id: 'loc-demanda', type: 'fill', source: 'localidades', paint: { 'fill-color': '#10b981', 'fill-opacity': 0, 'fill-opacity-transition': { duration: 900 } } });
      m.addLayer({ id: 'loc-borde', type: 'line', source: 'localidades', paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 2.5], 'line-opacity': 0.75 } });
      m.addLayer({ id: 'loc-borde-demanda', type: 'line', source: 'localidades', filter: ['>', ['get', 'demanda'], 0], paint: { 'line-color': '#059669', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 14, 3.5], 'line-opacity': 0 } });
      try {
        m.addLayer({ id: 'loc-nombre', type: 'symbol', source: 'localidades-centros', minzoom: 10.5,
          layout: { 'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.06, 'text-allow-overlap': false },
          paint: { 'text-color': '#334155', 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': 1.6 } });
      } catch (e) { console.warn(e); }
      m.addSource('demanda', { type: 'geojson', data: vacio });
      m.addLayer({
        id: 'demanda-calor', type: 'heatmap', source: 'demanda',
        paint: {
          'heatmap-weight': ['get', 'peso'],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 9, 1, 15, 2.4],
          'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 9, 26, 12, 70, 15, 260],
          'heatmap-opacity': 0,
          'heatmap-opacity-transition': { duration: 1200 },
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(16,185,129,0)', 0.15, 'rgba(52,211,153,0.25)', 0.4, 'rgba(16,185,129,0.45)', 0.7, 'rgba(5,150,105,0.62)', 1, 'rgba(4,120,87,0.8)'],
        },
      });
      setListo(true);
    });
    return () => { clearTimeout(sinEstilo); marcas.current.forEach((x) => x.remove()); marcaYo.current?.remove(); m.remove(); mapa.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Demanda: aparece y «respira» solo si está conectado.
  const firmaDemanda = JSON.stringify(demanda.map((d) => [d.lat, d.lng, d.peso]));
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return undefined;
    // Dentro de Bogotá y Soacha la demanda se pinta por localidad; fuera, como mancha suave.
    const { geojson, fuera } = localidadesConDemanda(enLinea ? demanda : []);
    m.getSource('localidades')?.setData(geojson);
    m.getSource('demanda')?.setData({ type: 'FeatureCollection', features: fuera.map((d) => ({ type: 'Feature', properties: { peso: d.peso || 1 }, geometry: { type: 'Point', coordinates: [d.lng, d.lat] } })) });
    m.setPaintProperty('demanda-calor', 'heatmap-opacity', enLinea ? 0.9 : 0);
    const opDemanda = (k) => ['*', ['get', 'nivel'], k];
    m.setPaintProperty('loc-demanda', 'fill-opacity', enLinea ? opDemanda(0.55) : 0);
    m.setPaintProperty('loc-borde-demanda', 'line-opacity', enLinea ? 0.9 : 0);
    if (!enLinea || quieto()) return undefined;
    let id; const ini = performance.now(); let ult = 0;
    const latir = (t) => {
      if (t - ult > 120) {
        ult = t;
        const o = 0.5 + 0.12 * Math.sin((t - ini) / 650);
        m.setPaintProperty('loc-demanda', 'fill-opacity', opDemanda(o));
        m.setPaintProperty('demanda-calor', 'heatmap-intensity', ['interpolate', ['linear'], ['zoom'], 9, 1 + 0.35 * Math.sin((t - ini) / 700), 15, 2.4 + 0.6 * Math.sin((t - ini) / 700)]);
      }
      id = requestAnimationFrame(latir);
    };
    id = requestAnimationFrame(latir);
    return () => cancelAnimationFrame(id);
  }, [listo, enLinea, firmaDemanda]);

  // Mi posición.
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    marcaYo.current?.remove();
    if (!yo) { marcaYo.current = null; return; }
    const el = document.createElement('div');
    el.className = 'vkm-yo';
    el.innerHTML = `${enLinea ? '<span class="vkm-yo-onda" style="background:rgba(16,185,129,0.3)"></span>' : ''}<span class="vkm-yo-bola" style="background:${enLinea ? '#10b981' : '#64748b'}"></span>`;
    marcaYo.current = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([yo.lng, yo.lat]).addTo(m);
  }, [listo, yo?.lat, yo?.lng, enLinea]); // eslint-disable-line react-hooks/exhaustive-deps

  // Solicitudes (con su valor).
  const firmaSol = JSON.stringify([enLinea, seleccionada?.id, solicitudes.map((s) => [s.id, s.coords?.lat, s.coords?.lon, s.valor])]);
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    marcas.current.forEach((x) => x.remove());
    marcas.current = !enLinea ? [] : solicitudes.filter((s) => Number.isFinite(s.coords?.lat)).map((s, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'vkm-pin';
      el.addEventListener('click', (ev) => { ev.stopPropagation(); elegir.current?.(s); });
      el.innerHTML = `<div class="vkm-caer" style="animation-delay:${200 + i * 90}ms"><span class="vkm-nombre${seleccionada?.id === s.id ? ' vkm-activa' : ''}">${limpio(s.valor)}</span><span class="vkm-bola vkm-verde"><span class="vkm-onda"></span>✂</span><span class="vkm-punta"></span></div>`;
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([s.coords.lon, s.coords.lat]).addTo(m);
    });
  }, [listo, firmaSol]); // eslint-disable-line react-hooks/exhaustive-deps

  // Encuadre: al conectarse vuela inclinado sobre la demanda; desconectado queda plano y quieto.
  const firmaVista = JSON.stringify([enLinea, yo?.lat, yo?.lng, seleccionada?.id, demanda.length, solicitudes.length]);
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    m.resize();
    const mov = enLinea && !quieto();
    if (seleccionada?.coords && Number.isFinite(seleccionada.coords.lat)) {
      m.flyTo({ center: [seleccionada.coords.lon, seleccionada.coords.lat], zoom: 14.5, pitch: mov ? 50 : 0, duration: mov ? 1600 : 0 });
      return;
    }
    const pts = [...(yo ? [yo] : []), ...(enLinea ? demanda : []), ...(enLinea ? solicitudes.filter((s) => Number.isFinite(s.coords?.lat)).map((s) => ({ lat: s.coords.lat, lng: s.coords.lon })) : [])];
    try {
      if (pts.length > 1) {
        const b = new maplibregl.LngLatBounds(); pts.forEach((p) => b.extend([p.lng, p.lat]));
        const cam = m.cameraForBounds(b, { padding: 50, maxZoom: 14, pitch: mov ? 45 : 0, bearing: mov ? -10 : 0 });
        if (cam?.center) m.flyTo({ ...cam, pitch: mov ? 45 : 0, bearing: mov ? -10 : 0, duration: mov ? 2000 : 600 });
      } else {
        const c = pts[0] || BOGOTA;
        m.flyTo({ center: [c.lng, c.lat], zoom: pts[0] ? 13 : 11, pitch: mov ? 45 : 0, bearing: mov ? -10 : 0, duration: mov ? 2000 : 600 });
      }
    } catch (e) { console.warn(e); }
  }, [listo, firmaVista, grande]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`${grande ? 'fixed inset-0 z-[55] rounded-none' : 'relative h-64 rounded-3xl'} overflow-hidden ring-1 ring-slate-200 bg-slate-100`}>
      <div ref={caja} className={`mxv-mapa w-full h-full transition-[filter] duration-700 ${enLinea ? '' : 'grayscale opacity-70'}`} />
      <button type="button" onClick={() => setGrande((g) => !g)} className="absolute left-3 top-3 bg-white/95 shadow ring-1 ring-slate-200 text-slate-800 text-xs font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5 cursor-pointer">
        {grande ? <><Minimize2 size={13} /> Cerrar</> : <><Maximize2 size={13} /> Ampliar mapa</>}
      </button>
      {!enLinea && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="bg-slate-900/80 text-white text-xs font-extrabold px-3 py-2 rounded-full flex items-center gap-1.5"><Power size={13} /> Mapa apagado · conéctate para ver la demanda</span>
        </div>
      )}
      {enLinea && (
        <div className="absolute left-3 bottom-3 bg-white/95 rounded-xl shadow px-2.5 py-1.5 text-[10px] font-extrabold text-slate-700 flex items-center gap-2 pointer-events-none">
          <span className="w-16 h-2 rounded-full bg-gradient-to-r from-emerald-200 via-emerald-400 to-emerald-700" /> Más demanda
        </div>
      )}
    </div>
  );
}
