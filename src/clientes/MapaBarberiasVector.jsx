import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import urlTrabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(urlTrabajador);

// Mapa vectorial (MapLibre + OpenFreeMap) del cliente: entra con un vuelo de cámara inclinada,
// edificios en 3D, el radio de búsqueda alrededor del cliente, pines que caen (verde = cerca,
// amarillo = más lejos) y una ruta animada hasta la barbería elegida.
const ESTILO = 'https://tiles.openfreemap.org/styles/positron';
const BOGOTA = { lat: 4.6533, lng: -74.0836 };
const quieto = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const limpio = (t) => String(t || '').replace(/[<>&"]/g, '');

function circulo(c, km, n = 72) {
  const coords = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    return [c.lng + (km / (111.32 * Math.cos((c.lat * Math.PI) / 180))) * Math.cos(a), c.lat + (km / 110.57) * Math.sin(a)];
  });
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } };
}
function arco(a, b, n = 60) {
  const dx = b.lng - a.lng; const dy = b.lat - a.lat;
  const c = { lng: (a.lng + b.lng) / 2 - dy * 0.2, lat: (a.lat + b.lat) / 2 + dx * 0.2 };
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n; const u = 1 - t;
    return [u * u * a.lng + 2 * u * t * c.lng + t * t * b.lng, u * u * a.lat + 2 * u * t * c.lat + t * t * b.lat];
  });
}
const vacio = { type: 'FeatureCollection', features: [] };

function pin(e, i, activa, onElegir) {
  const el = document.createElement('div');
  el.className = 'vkm-pin';
  el.title = e.nombre;
  el.addEventListener('click', (ev) => { ev.stopPropagation(); onElegir?.(e); });
  const color = e.cerca ? 'vkm-verde' : 'vkm-ambar';
  el.innerHTML = `<div class="vkm-caer" style="animation-delay:${250 + i * 90}ms">
    <span class="vkm-nombre${activa ? ' vkm-activa' : ''}">${limpio(e.nombre)}</span>
    <span class="vkm-bola ${color}${activa ? ' vkm-grande' : ''}">
      ${e.cerca ? '<span class="vkm-onda"></span>' : ''}
      ${e.foto ? `<img src="${limpio(e.foto)}" alt="" />` : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6"/></svg>'}
      <i class="${color}"></i>
    </span>
    <span class="vkm-punta"></span>
  </div>`;
  return el;
}
function zonaPro(g, i) {
  const el = document.createElement('div');
  el.className = 'vkm-zona';
  el.title = `${g.cantidad} a domicilio en ${g.zona}`;
  el.innerHTML = `<div class="vkm-zona-caja" style="animation-delay:${450 + i * 110}ms">
    <span class="vkm-zona-bola"><span class="vkm-onda"></span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 11.5M5.5 17.5L9 9h6l-3 8.5"/></svg>${g.cantidad}</span>
    <span class="vkm-zona-nombre">${limpio(g.zona)}</span>
  </div>`;
  return el;
}
function puntoYo() {
  const el = document.createElement('div');
  el.className = 'vkm-yo';
  el.innerHTML = '<span class="vkm-yo-onda"></span><span class="vkm-yo-bola"><svg viewBox="0 0 24 24" width="10" height="10" fill="white"><path d="M3 11l19-9-9 19-2-8z"/></svg></span>';
  return el;
}

export default function MapaBarberiasVector({ yo, barberias = [], profesionales = [], elegida, onElegir, radioKm, className = 'h-72', onFallo }) {
  const caja = useRef(null);
  const mapa = useRef(null);
  const marcas = useRef([]);
  const marcaYo = useRef(null);
  const marcasPro = useRef([]);
  const elegir = useRef(onElegir);
  useEffect(() => { elegir.current = onElegir; });
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!caja.current) return undefined;
    let m;
    const c = yo || barberias.find((e) => Number.isFinite(e.ubicacion?.lat))?.ubicacion || BOGOTA;
    try {
      m = new maplibregl.Map({
        container: caja.current, style: ESTILO, center: [c.lng, c.lat], zoom: 9.5, pitch: 0, bearing: 0,
        attributionControl: { compact: true }, dragRotate: false, fadeDuration: 0, cooperativeGestures: false,
      });
    } catch (e) { console.warn(e); onFallo?.(); return undefined; }
    mapa.current = m;
    m.touchZoomRotate.disableRotation();
    const sinEstilo = setTimeout(() => { if (!m.isStyleLoaded()) onFallo?.(); }, 12000);
    m.on('error', (e) => { if (!m.isStyleLoaded() && /style|Failed to fetch|NetworkError/i.test(String(e?.error?.message || e?.error || ''))) onFallo?.(); });
    m.on('load', () => {
      clearTimeout(sinEstilo);
      // Edificios en 3D al acercarse.
      const fuente = Object.keys(m.getStyle().sources || {}).find((k) => m.getStyle().sources[k].type === 'vector');
      if (fuente) {
        try {
          m.addLayer({
            id: 'vk-edificios', type: 'fill-extrusion', source: fuente, 'source-layer': 'building', minzoom: 14,
            paint: {
              'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#e2e8f0', 60, '#c7d2fe'],
              'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['coalesce', ['get', 'render_height'], 8]],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.75,
            },
          });
        } catch { /* el estilo no trae edificios */ }
      }
      m.addSource('vk-radio', { type: 'geojson', data: vacio });
      m.addLayer({ id: 'vk-radio-relleno', type: 'fill', source: 'vk-radio', paint: { 'fill-color': '#0ea5e9', 'fill-opacity': 0.07 } });
      m.addLayer({ id: 'vk-radio-borde', type: 'line', source: 'vk-radio', paint: { 'line-color': '#0ea5e9', 'line-width': 2, 'line-opacity': 0.55, 'line-dasharray': [2, 2] } });
      m.addSource('vk-zonas', { type: 'geojson', data: vacio });
      m.addLayer({ id: 'vk-zonas-relleno', type: 'fill', source: 'vk-zonas', paint: { 'fill-color': '#8b5cf6', 'fill-opacity': 0.14 } });
      m.addLayer({ id: 'vk-zonas-borde', type: 'line', source: 'vk-zonas', paint: { 'line-color': '#8b5cf6', 'line-width': 1.5, 'line-opacity': 0.5 } });
      m.addSource('vk-ruta', { type: 'geojson', lineMetrics: true, data: vacio });
      m.addLayer({ id: 'vk-ruta-borde', type: 'line', source: 'vk-ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 10 } });
      m.addLayer({ id: 'vk-ruta', type: 'line', source: 'vk-ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#10b981', 'line-width': 5 } });
      setListo(true);
    });
    return () => { clearTimeout(sinEstilo); marcas.current.forEach((x) => x.remove()); marcaYo.current?.remove(); marcasPro.current.forEach((x) => x.remove()); m.remove(); mapa.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Radio de búsqueda y punto del cliente.
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    m.getSource('vk-radio')?.setData(yo && radioKm ? circulo(yo, radioKm) : vacio);
    marcaYo.current?.remove();
    marcaYo.current = yo ? new maplibregl.Marker({ element: puntoYo(), anchor: 'center' }).setLngLat([yo.lng, yo.lat]).addTo(m) : null;
  }, [listo, yo?.lat, yo?.lng, radioKm]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pines de las barberías.
  const firma = JSON.stringify(barberias.map((e) => [e.id, e.ubicacion?.lat, e.ubicacion?.lng, e.cerca, e.nombre, !!e.foto]).concat([elegida?.id || '']));
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    marcas.current.forEach((x) => x.remove());
    marcas.current = barberias
      .filter((e) => Number.isFinite(e.ubicacion?.lat) && Number.isFinite(e.ubicacion?.lng))
      .map((e, i) => {
        const mk = new maplibregl.Marker({ element: pin(e, i, elegida?.id === e.id, (x) => elegir.current?.(x)), anchor: 'bottom' }).setLngLat([e.ubicacion.lng, e.ubicacion.lat]).addTo(m);
        if (elegida?.id === e.id) mk.getElement().style.zIndex = '5';
        return mk;
      });
  }, [listo, firma]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zonas con profesionales a domicilio: una mancha violeta de ~1 km y la cantidad.
  const firmaPro = JSON.stringify(profesionales.map((g) => [g.id, g.lat, g.lng, g.cantidad]));
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    m.getSource('vk-zonas')?.setData({ type: 'FeatureCollection', features: profesionales.map((g) => circulo(g, 1.1)) });
    marcasPro.current.forEach((x) => x.remove());
    marcasPro.current = profesionales.map((g, i) => new maplibregl.Marker({ element: zonaPro(g, i), anchor: 'center' }).setLngLat([g.lng, g.lat]).addTo(m));
  }, [listo, firmaPro]); // eslint-disable-line react-hooks/exhaustive-deps

  // Vuelo de cámara: encuadra al cliente y las barberías (o la elegida) con el mapa inclinado.
  const firmaVista = JSON.stringify([yo?.lat, yo?.lng, radioKm, elegida?.id, barberias.map((e) => e.id), profesionales.map((g) => g.id)]);
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    const pts = elegida?.ubicacion
      ? [...(yo ? [yo] : []), elegida.ubicacion]
      : [...(yo ? [yo] : []), ...barberias.map((e) => e.ubicacion), ...profesionales].filter((p) => p && Number.isFinite(p.lat));
    if (yo && radioKm && !elegida && pts.length < 2) {
      const r = circulo(yo, radioKm).geometry.coordinates[0];
      r.forEach(([lng, lat]) => pts.push({ lat, lng }));
    }
    const { clientWidth: w, clientHeight: h } = m.getContainer();
    if (!w || !h) return;
    m.resize();
    const mov = !quieto();
    const opc = { pitch: mov ? 52 : 0, bearing: mov ? -12 : 0, duration: mov ? 2200 : 0, essential: true, curve: 1.5 };
    try {
      if (pts.length > 1) {
        const b = new maplibregl.LngLatBounds();
        pts.forEach((p) => b.extend([p.lng, p.lat]));
        const cam = m.cameraForBounds(b, { padding: { top: 70, bottom: 60, left: 40, right: 40 }, maxZoom: 16, pitch: opc.pitch, bearing: opc.bearing });
        if (cam?.center) m.flyTo({ ...cam, ...opc, zoom: cam.zoom });
      } else if (pts.length === 1) {
        m.flyTo({ center: [pts[0].lng, pts[0].lat], zoom: 15.5, ...opc });
      } else {
        m.flyTo({ center: [BOGOTA.lng, BOGOTA.lat], zoom: 11, ...opc });
      }
    } catch (e) { console.warn('No se pudo mover el mapa', e); }
  }, [listo, firmaVista]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ruta animada hasta la barbería elegida: se dibuja y luego un punto la recorre.
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return undefined;
    const src = m.getSource('vk-ruta');
    if (!yo || !elegida?.ubicacion) { src?.setData(vacio); return undefined; }
    const coords = arco(yo, elegida.ubicacion);
    const color = elegida.cerca ? '#10b981' : '#f59e0b';
    src?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
    m.setPaintProperty('vk-ruta', 'line-color', color);
    const vis = (c, f) => (f <= 0 ? 'rgba(0,0,0,0)' : f >= 1 ? c : ['step', ['line-progress'], c, f, 'rgba(0,0,0,0)']);
    const bola = document.createElement('div');
    bola.className = 'vkm-viajero';
    bola.style.background = color;
    const viajero = new maplibregl.Marker({ element: bola, anchor: 'center' }).setLngLat(coords[0]).addTo(m);
    const DIB = quieto() ? 0 : 1400; const REC = 2400;
    const ini = performance.now() + (quieto() ? 0 : 900);
    let ult = -1; let id;
    const cuadro = (ahora) => {
      const t = Math.max(0, ahora - ini);
      const f = DIB ? Math.min(1, t / DIB) : 1;
      const fr = Math.round(f * 40) / 40;
      if (fr !== ult) { ult = fr; m.setPaintProperty('vk-ruta', 'line-gradient', vis(color, fr)); m.setPaintProperty('vk-ruta-borde', 'line-gradient', vis('#ffffff', fr)); }
      const g = t < DIB ? f : ((t - DIB) % (REC + 500)) / REC;
      viajero.setLngLat(coords[Math.min(coords.length - 1, Math.round(Math.min(1, g) * (coords.length - 1)))]);
      if (!quieto()) id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => { cancelAnimationFrame(id); viajero.remove(); if (mapa.current === m) src?.setData(vacio); };
  }, [listo, yo?.lat, yo?.lng, elegida?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`relative overflow-hidden rounded-3xl bg-sky-50 ring-1 ring-slate-200 shadow-inner ${className}`}>
      <div ref={caja} className="mxv-mapa vkm-mapa w-full h-full" />
      {!listo && <div className="absolute inset-0 vk-esqueleto" />}
      <div className="absolute left-2 bottom-2 flex gap-1.5 text-[10px] font-extrabold pointer-events-none">
        {yo && <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Tú</span>}
        <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Cerca</span>
        <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Más lejos</span>
        {profesionales.length > 0 && <span className="bg-white/95 rounded-full px-2 py-0.5 shadow flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-500" /> A domicilio</span>}
      </div>
    </div>
  );
}
