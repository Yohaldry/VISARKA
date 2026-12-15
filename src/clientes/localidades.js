// Localidades de Bogotá y comunas de Soacha como polígonos aproximados (celdas de Voronoi a
// partir del centro de cada zona). Sirven para pintar el mapa por sectores y contar la
// demanda de cada uno sin mostrar nunca el punto exacto de un cliente.
import { Delaunay } from 'd3-delaunay';
import { ZONAS, NOMBRES } from './zonasCoordenadas';

// Caja del área urbana (oeste, sur, este, norte).
const CAJA = [-74.27, 4.45, -73.99, 4.84];
const COLORES = ['#60a5fa', '#a78bfa', '#f472b6', '#fbbf24', '#34d399', '#22d3ee', '#fb923c', '#818cf8', '#f87171', '#2dd4bf', '#c084fc', '#facc15'];

const lista = Object.entries(ZONAS).filter(([k]) => k !== 'sumapaz').map(([k, [lat, lng]]) => ({
  id: k,
  nombre: NOMBRES[k] || k.replace(/\b\w/g, (c) => c.toUpperCase()).replace('Correg.', 'Correg.'),
  lat, lng,
}));
// Se corrige la latitud para que la distancia en grados se parezca a la real.
const K = Math.cos((4.65 * Math.PI) / 180);
const voronoi = Delaunay.from(lista, (z) => z.lng * K, (z) => z.lat).voronoi([CAJA[0] * K, CAJA[1], CAJA[2] * K, CAJA[3]]);

export const LOCALIDADES = lista.map((z, i) => ({
  ...z,
  color: COLORES[i % COLORES.length],
  anillo: (voronoi.cellPolygon(i) || []).map(([x, y]) => [x / K, y]),
}));

const dentro = (p) => p.lng >= CAJA[0] && p.lng <= CAJA[2] && p.lat >= CAJA[1] && p.lat <= CAJA[3];

// Índice de la localidad a la que pertenece un punto (o -1 si está fuera del área).
export function localidadDe(p) {
  if (!p || !dentro(p)) return -1;
  let mejor = -1; let dm = Infinity;
  LOCALIDADES.forEach((z, i) => {
    const d = ((z.lng - p.lng) * K) ** 2 + (z.lat - p.lat) ** 2;
    if (d < dm) { dm = d; mejor = i; }
  });
  return mejor;
}

// GeoJSON de las localidades con la demanda de cada una (0 a 1 en «nivel»).
export function localidadesConDemanda(puntos = []) {
  const cuenta = new Array(LOCALIDADES.length).fill(0);
  const fuera = [];
  puntos.forEach((p) => { const i = localidadDe(p); if (i >= 0) cuenta[i] += p.peso || 1; else fuera.push(p); });
  const max = Math.max(1, ...cuenta);
  return {
    fuera,
    geojson: {
      type: 'FeatureCollection',
      features: LOCALIDADES.filter((z) => z.anillo.length > 3).map((z) => {
        const i = LOCALIDADES.indexOf(z);
        return {
          type: 'Feature',
          properties: { nombre: z.nombre, color: z.color, demanda: cuenta[i], nivel: cuenta[i] ? 0.35 + 0.65 * (cuenta[i] / max) : 0 },
          geometry: { type: 'Polygon', coordinates: [z.anillo] },
        };
      }),
    },
    centros: {
      type: 'FeatureCollection',
      features: LOCALIDADES.map((z) => ({ type: 'Feature', properties: { nombre: z.nombre }, geometry: { type: 'Point', coordinates: [z.lng, z.lat] } })),
    },
  };
}
