import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import urlTrabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import MapaMx from './MapaMx';

// Al empaquetar, MapLibre no encuentra solo su worker: se le indica dónde quedó.
maplibregl.setWorkerUrl(urlTrabajador);

// Mapa vectorial (MapLibre + OpenFreeMap) para el domiciliario, a pantalla completa como en
// las apps de domicilios. Pinta en rojo sombreado las zonas donde hay pedidos buscando
// domiciliario (`zonas`), los puntos (`puntos`) y la ruta (`ruta`). Si el teléfono no puede
// dibujar el mapa vectorial, usa el mapa de cuadros de siempre.
export const ESTILOS = {
  noche: 'https://tiles.openfreemap.org/styles/dark',
  dia: 'https://tiles.openfreemap.org/styles/liberty',
};

const COLOR = { tienda: '#0f172a', destino: '#ff5a1f', yo: '#0ea5e9', moto: '#10b981' };
const SVG = {
  tienda: '<path d="M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6"/>',
  destino: '<path d="M12 21s-7-6.1-7-11a7 7 0 1114 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  yo: '<path d="M3 11l19-9-9 19-2-8z"/>',
  moto: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 11.5M5.5 17.5L9 9h6l-3 8.5"/>',
};

function elementoPunto(p) {
  const el = document.createElement('div');
  el.className = 'mxv-punto';
  const tipo = SVG[p.tipo] ? p.tipo : 'destino';
  el.innerHTML = `${p.etiqueta ? `<span class="mxv-etiqueta">${String(p.etiqueta).replace(/[<>&]/g, '')}</span>` : ''}
    <span class="mxv-bola${p.latido ? ' mx-latido' : ''}" style="background:${COLOR[tipo]}">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${SVG[tipo]}</svg>
      ${p.numero != null ? `<b class="mxv-num">${p.numero}</b>` : ''}
    </span>`;
  return el;
}

const geoZonas = (zonas) => ({
  type: 'FeatureCollection',
  features: zonas.filter((z) => z && Number.isFinite(z.lat)).map((z) => ({ type: 'Feature', properties: { peso: z.peso || 1 }, geometry: { type: 'Point', coordinates: [z.lng, z.lat] } })),
});
const geoRuta = (ruta) => ({
  type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ruta.filter((p) => p && Number.isFinite(p.lat)).map((p) => [p.lng, p.lat]) },
});

function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function MapaVectorialBase({
  puntos = [], zonas = [], ruta = [], centro, className = 'h-full', estilo = 'noche', ajustar = true, relleno = 80, zoom = 13,
}) {
  const caja = useRef(null);
  const mapa = useRef(null);
  const marcadores = useRef([]);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(() => !webglDisponible());

  // Crear el mapa una sola vez.
  useEffect(() => {
    if (fallo || !caja.current) return undefined;
    let m;
    try {
      const c = centro || puntos.find((p) => p && Number.isFinite(p.lat)) || { lat: 4.6533, lng: -74.0836 };
      m = new maplibregl.Map({
        container: caja.current, style: ESTILOS[estilo] || estilo, center: [c.lng, c.lat], zoom, attributionControl: { compact: true },
        pitchWithRotate: false, dragRotate: false, fadeDuration: 0,
      });
    } catch (e) {
      console.error(e);
      setFallo(true);
      return undefined;
    }
    mapa.current = m;
    m.touchZoomRotate.disableRotation();
    const sinEstilo = setTimeout(() => { if (!m.isStyleLoaded()) setFallo(true); }, 12000);
    m.on('error', (e) => { if (!m.isStyleLoaded() && /style|Failed to fetch|NetworkError/i.test(String(e?.error?.message || e?.error || ''))) setFallo(true); });
    m.on('load', () => {
      clearTimeout(sinEstilo);
      m.addSource('zonas', { type: 'geojson', data: geoZonas([]) });
      // Mancha roja difuminada (alta demanda) y un círculo suave de ~1 km alrededor de cada tienda.
      m.addLayer({
        id: 'zonas-calor', type: 'heatmap', source: 'zonas',
        paint: {
          'heatmap-weight': ['get', 'peso'],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 15, 2.2],
          'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 10, 28, 13, 90, 16, 340],
          'heatmap-opacity': 0.85,
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(239,68,68,0)', 0.15, 'rgba(239,68,68,0.25)', 0.4, 'rgba(239,68,68,0.45)', 0.7, 'rgba(220,38,38,0.6)', 1, 'rgba(185,28,28,0.75)'],
        },
      });
      m.addSource('ruta', { type: 'geojson', data: geoRuta([]) });
      m.addLayer({ id: 'ruta-borde', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.9 } });
      m.addLayer({ id: 'ruta', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff5a1f', 'line-width': 4.5 } });
      setListo(true);
    });
    return () => { clearTimeout(sinEstilo); marcadores.current.forEach((x) => x.remove()); marcadores.current = []; m.remove(); mapa.current = null; };
  }, [fallo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zonas de demanda y ruta.
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    m.getSource('zonas')?.setData(geoZonas(zonas));
    m.getSource('ruta')?.setData(geoRuta(ruta.length > 1 ? ruta : []));
  }, [listo, zonas, ruta]);

  // Marcadores y encuadre.
  const firma = JSON.stringify(puntos.filter(Boolean).map((p) => [p.id, p.tipo, p.lat, p.lng, p.numero, p.etiqueta]));
  const firmaEncuadre = JSON.stringify([...puntos, ...ruta].filter((p) => p && Number.isFinite(p.lat)).map((p) => [Number(p.lat.toFixed(3)), Number(p.lng.toFixed(3))]));
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    marcadores.current.forEach((x) => x.remove());
    marcadores.current = puntos.filter((p) => p && Number.isFinite(p.lat)).map((p) => new maplibregl.Marker({ element: elementoPunto(p), anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m));
  }, [listo, firma]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m || !ajustar) return;
    const todos = [...puntos, ...ruta].filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));
    const { clientWidth: w, clientHeight: h } = m.getContainer();
    if (!w || !h) return;
    try {
      m.resize();
      if (todos.length > 1) {
        const b = new maplibregl.LngLatBounds();
        todos.forEach((p) => b.extend([p.lng, p.lat]));
        const r = typeof relleno === 'number' ? { top: relleno, bottom: relleno, left: relleno, right: relleno } : { top: 80, bottom: 80, left: 60, right: 60, ...relleno };
        // El relleno nunca puede ocupar todo el mapa (MapLibre fallaría).
        const fv = Math.min(1, (h * 0.7) / (r.top + r.bottom));
        const fh = Math.min(1, (w * 0.7) / (r.left + r.right));
        const pad = { top: r.top * fv, bottom: r.bottom * fv, left: r.left * fh, right: r.right * fh };
        const cam = m.cameraForBounds(b, { padding: pad, maxZoom: 16 });
        if (cam && Number.isFinite(cam.zoom) && cam.center) m.easeTo({ ...cam, duration: 700 });
      } else if (todos.length === 1) {
        m.easeTo({ center: [todos[0].lng, todos[0].lat], zoom: Math.max(m.getZoom(), 14), duration: 700 });
      }
    } catch (e) {
      console.warn('No se pudo encuadrar el mapa', e);
    }
  }, [listo, firmaEncuadre, ajustar]); // eslint-disable-line react-hooks/exhaustive-deps

  if (fallo) return <div className={className}><MapaMx puntos={puntos} ruta={ruta} zonas={zonas} centro={centro} oscuro={estilo === 'noche'} className="w-full h-full rounded-none" /></div>;
  return (
    <div className={`${estilo === 'noche' ? 'bg-[#0e1626]' : 'bg-slate-100'} ${className}`}>
      <div ref={caja} className="mxv-mapa w-full h-full" />
    </div>
  );
}

// Si el mapa vectorial falla por cualquier motivo, se muestra el mapa de cuadros y el panel sigue.
class Protector extends React.Component {
  constructor(props) { super(props); this.state = { fallo: false }; }
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(e) { console.warn('Mapa vectorial no disponible', e); }
  render() {
    const p = this.props;
    if (this.state.fallo) return <div className={p.className}><MapaMx puntos={p.puntos} ruta={p.ruta} zonas={p.zonas} centro={p.centro} oscuro={p.estilo !== 'dia'} className="w-full h-full rounded-none" /></div>;
    return <MapaVectorialBase {...p} />;
  }
}
export default function MapaVectorial(props) {
  return <Protector {...props} />;
}
