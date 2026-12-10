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
  claro: 'https://tiles.openfreemap.org/styles/positron',
  noche: 'https://tiles.openfreemap.org/styles/dark',
  dia: 'https://tiles.openfreemap.org/styles/liberty',
};

const COLOR = { tienda: '#0f172a', destino: '#ff5a1f', yo: '#0ea5e9', moto: '#10b981', ocupado: '#7c3aed', pedido: '#ef4444' };
// Con el tema VISARKA (vistas del domiciliario) la entrega va en índigo en vez de naranja.
const temaVk = () => document.documentElement.classList.contains('tema-vk');
const colorDe = (tipo) => (tipo === 'destino' && temaVk() ? '#6366f1' : COLOR[tipo]);
const SVG = {
  tienda: '<path d="M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6"/>',
  destino: '<path d="M12 21s-7-6.1-7-11a7 7 0 1114 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  yo: '<path d="M3 11l19-9-9 19-2-8z"/>',
  moto: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 11.5M5.5 17.5L9 9h6l-3 8.5"/>',
};
SVG.ocupado = SVG.moto;
SVG.pedido = SVG.tienda;

function elementoPunto(p, onPunto) {
  const el = document.createElement('div');
  el.className = `mxv-punto${p.seleccionado ? ' mxv-sel' : ''}${onPunto ? ' mxv-toca' : ''}`;
  if (onPunto) el.addEventListener('click', (e) => { e.stopPropagation(); onPunto(p); });
  const tipo = SVG[p.tipo] ? p.tipo : 'destino';
  el.innerHTML = `${p.etiqueta ? `<span class="mxv-etiqueta">${String(p.etiqueta).replace(/[<>&]/g, '')}</span>` : ''}
    <span class="mxv-bola${p.latido ? ' mx-latido' : ''}" style="background:${colorDe(tipo)}">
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

// Arco suave entre dos puntos (se lee mejor que una recta) para la ruta animada.
function arco(a, b, n = 48) {
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const c = { lng: (a.lng + b.lng) / 2 - dy * 0.18, lat: (a.lat + b.lat) / 2 + dx * 0.18 };
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a.lng + 2 * u * t * c.lng + t * t * b.lng, u * u * a.lat + 2 * u * t * c.lat + t * t * b.lat];
  });
}
const rutaDeTramos = (tramos) => (tramos.length ? [tramos[0].desde, ...tramos.map((t) => t.hasta)] : []);

function elementoTramo(t) {
  // El marcador se posiciona con transform: la animación va en un elemento interno.
  const el = document.createElement('div');
  const txt = document.createElement('span');
  txt.className = 'mxv-tramo';
  txt.style.background = t.color;
  txt.textContent = t.etiqueta;
  el.appendChild(txt);
  return el;
}

function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function MapaVectorialBase({
  puntos = [], zonas = [], ruta = [], tramos = [], centro, className = 'h-full', estilo = 'claro', ajustar = true, relleno = 80, zoom = 13, onPunto,
}) {
  // Tocar un punto del mapa (panel VISARKA: elegir pedido o domiciliario).
  const alTocar = useRef(onPunto);
  useEffect(() => { alTocar.current = onPunto; });
  const hayToque = !!onPunto;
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
      m.addLayer({ id: 'ruta', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': colorDe('destino'), 'line-width': 4.5 } });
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

  // Animación de los tramos: cada tramo se dibuja en orden (azul hasta la tienda, naranja hasta
  // el cliente) y luego un punto recorre la ruta. Las líneas se cargan una sola vez y solo
  // cambia la parte visible (line-gradient), para que la animación sea fluida en el teléfono.
  const firmaTramos = JSON.stringify(tramos.map((t) => [t.desde?.lat, t.desde?.lng, t.hasta?.lat, t.hasta?.lng, t.color, t.etiqueta]));
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return undefined;
    const lineas = tramos
      .filter((t) => t.desde && t.hasta && Number.isFinite(t.desde.lat) && Number.isFinite(t.hasta.lat))
      .map((t, i) => ({ ...t, id: `tramo-${i}`, coords: arco(t.desde, t.hasta) }));
    if (!lineas.length) return undefined;
    const visible = (color, f) => (f <= 0 ? 'rgba(0,0,0,0)' : f >= 1 ? color : ['step', ['line-progress'], color, f, 'rgba(0,0,0,0)']);
    lineas.forEach((l) => {
      m.addSource(l.id, { type: 'geojson', lineMetrics: true, data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.coords } } });
      m.addLayer({ id: `${l.id}-borde`, type: 'line', source: l.id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 11, 'line-gradient': visible('#ffffff', 0) } });
      m.addLayer({ id: l.id, type: 'line', source: l.id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 6, 'line-gradient': visible(l.color, 0) } });
    });
    const etiquetas = lineas.map((l) => (l.etiqueta
      ? new maplibregl.Marker({ element: elementoTramo(l), anchor: 'center' }).setLngLat(l.coords[Math.floor(l.coords.length / 2)])
      : null));
    const bola = document.createElement('div');
    bola.className = 'mxv-viajero';
    const viajero = new maplibregl.Marker({ element: bola, anchor: 'center' }).setLngLat(lineas[0].coords[0]).addTo(m);
    const DIBUJO = 1300; // ms por tramo
    const RECORRIDO = 2600; // ms que tarda el punto en recorrer toda la ruta
    const dibujado = lineas.length * DIBUJO;
    const progreso = lineas.map(() => -1);
    const inicio = performance.now();
    let id;
    const cuadro = (ahora) => {
      const t = Math.max(0, ahora - inicio);
      lineas.forEach((l, i) => {
        const f = Math.min(1, Math.max(0, (t - i * DIBUJO) / DIBUJO));
        const fr = Math.round(f * 50) / 50;
        if (fr !== progreso[i]) {
          progreso[i] = fr;
          m.setPaintProperty(`${l.id}-borde`, 'line-gradient', visible('#ffffff', fr));
          m.setPaintProperty(l.id, 'line-gradient', visible(l.color, fr));
          if (fr >= 1 && etiquetas[i] && !etiquetas[i].enMapa) { etiquetas[i].addTo(m); etiquetas[i].enMapa = true; }
        }
      });
      let i;
      let f;
      if (t < dibujado) {
        i = Math.min(lineas.length - 1, Math.floor(t / DIBUJO));
        f = (t - i * DIBUJO) / DIBUJO;
      } else {
        const g = Math.min(1, ((t - dibujado) % (RECORRIDO + 600)) / RECORRIDO) * lineas.length;
        i = Math.min(lineas.length - 1, Math.floor(g));
        f = g - i;
      }
      const c = lineas[i].coords;
      viajero.setLngLat(c[Math.min(c.length - 1, Math.round(f * (c.length - 1)))]);
      bola.style.background = lineas[i].color;
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => {
      cancelAnimationFrame(id);
      viajero.remove();
      etiquetas.forEach((e) => e?.remove());
      if (mapa.current !== m) return;
      lineas.forEach((l) => {
        if (m.getLayer(l.id)) m.removeLayer(l.id);
        if (m.getLayer(`${l.id}-borde`)) m.removeLayer(`${l.id}-borde`);
        if (m.getSource(l.id)) m.removeSource(l.id);
      });
    };
  }, [listo, firmaTramos]); // eslint-disable-line react-hooks/exhaustive-deps

  // Marcadores y encuadre.
  const firma = JSON.stringify([hayToque, puntos.filter(Boolean).map((p) => [p.id, p.tipo, p.lat, p.lng, p.numero, p.etiqueta, p.seleccionado, p.latido])]);
  const firmaEncuadre = JSON.stringify([...puntos, ...ruta, ...tramos.flatMap((t) => [t.desde, t.hasta])].filter((p) => p && Number.isFinite(p.lat)).map((p) => [Number(p.lat.toFixed(3)), Number(p.lng.toFixed(3))]));
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    marcadores.current.forEach((x) => x.remove());
    marcadores.current = puntos.filter((p) => p && Number.isFinite(p.lat)).map((p) => new maplibregl.Marker({ element: elementoPunto(p, hayToque ? (x) => alTocar.current?.(x) : null), anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m));
  }, [listo, firma]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m || !ajustar) return;
    const todos = [...puntos, ...ruta, ...tramos.flatMap((t) => [t.desde, t.hasta])].filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));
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

  if (fallo) return <div className={className}><MapaMx puntos={puntos} ruta={ruta.length ? ruta : rutaDeTramos(tramos)} zonas={zonas} centro={centro} oscuro={estilo === 'noche'} onPunto={onPunto} className="w-full h-full rounded-none" /></div>;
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
    if (this.state.fallo) return <div className={p.className}><MapaMx puntos={p.puntos} ruta={p.ruta?.length ? p.ruta : rutaDeTramos(p.tramos || [])} zonas={p.zonas} centro={p.centro} oscuro={p.estilo === 'noche'} className="w-full h-full rounded-none" /></div>;
    return <MapaVectorialBase {...p} />;
  }
}
export default function MapaVectorial(props) {
  return <Protector {...props} />;
}
