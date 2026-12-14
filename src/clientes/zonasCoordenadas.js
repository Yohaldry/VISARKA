// Centro aproximado de cada zona (localidades de Bogotá, comunas de Soacha y ciudades).
// Sirve para mostrar a los profesionales a domicilio por zona, nunca en su punto real.
import { normalizarTexto as norm } from './profesionalesDisponibles';

const ZONAS = {
  suba: [4.741, -74.084], usaquen: [4.721, -74.032], engativa: [4.704, -74.110], 'barrios unidos': [4.667, -74.071],
  chapinero: [4.648, -74.060], fontibon: [4.674, -74.141], teusaquillo: [4.642, -74.090], 'santa fe': [4.611, -74.064],
  'los martires': [4.604, -74.091], 'la candelaria': [4.597, -74.073], 'puente aranda': [4.616, -74.113],
  'antonio narino': [4.588, -74.103], kennedy: [4.627, -74.152], bosa: [4.618, -74.190], tunjuelito: [4.570, -74.133],
  'rafael uribe uribe': [4.567, -74.112], 'san cristobal': [4.557, -74.083], 'ciudad bolivar': [4.531, -74.155],
  usme: [4.480, -74.115], sumapaz: [4.200, -74.300],
  'comuna 1 compartir': [4.590, -74.230], 'comuna 2 soacha central': [4.579, -74.217], 'comuna 3 la despensa': [4.597, -74.205],
  'comuna 4 cazuca': [4.585, -74.180], 'comuna 5 san mateo': [4.567, -74.205], 'comuna 6 san humberto': [4.565, -74.225],
  'correg. 1 soacha': [4.610, -74.245], 'correg. 2 soacha': [4.540, -74.240],
};
const CIUDADES = {
  bogota: [4.653, -74.084], 'bogota d.c.': [4.653, -74.084], soacha: [4.579, -74.217], medellin: [6.244, -75.581],
  cali: [3.452, -76.532], barranquilla: [10.968, -74.781], cartagena: [10.391, -75.479], bucaramanga: [7.119, -73.122],
  pereira: [4.814, -75.694], manizales: [5.070, -75.514], cucuta: [7.893, -72.508], ibague: [4.438, -75.232],
  'santa marta': [11.241, -74.205], villavicencio: [4.142, -73.627], pasto: [1.213, -77.281], monteria: [8.748, -75.881],
  armenia: [4.533, -75.681], neiva: [2.927, -75.282], chia: [4.861, -74.032], zipaquira: [5.022, -74.004],
  caracas: [10.480, -66.904], maracaibo: [10.654, -71.640], valencia: [10.162, -68.008], miami: [25.762, -80.192],
};

const hash = (t) => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

// Zona pública de un profesional: { zona, lat, lng } con un pequeño corrimiento según su id,
// para que dos profesionales de la misma zona no queden encima y nunca se vea su punto real.
export function zonaProfesional(p = {}) {
  const zonas = [...(Array.isArray(p.zonasTrabajo) ? p.zonasTrabajo : []), p.localidad, p.zona].filter(Boolean);
  let zona = null; let c = null;
  for (const z of zonas) {
    const k = norm(z);
    const hit = ZONAS[k] || Object.entries(ZONAS).find(([n]) => k.includes(n) || n.includes(k))?.[1];
    if (hit) { zona = z; c = hit; break; }
  }
  if (!c) {
    const k = norm(p.ciudad);
    c = CIUDADES[k] || Object.entries(CIUDADES).find(([n]) => k && (k.includes(n) || n.includes(k)))?.[1];
    zona = p.ciudad || null;
  }
  if (!c) return null;
  const h = hash(p.id || p.nombre || '');
  return { zona, lat: c[0] + ((h % 97) / 97) * 0.008 - 0.004, lng: c[1] + (((h >> 7) % 89) / 89) * 0.008 - 0.004 };
}

// Centro de una ciudad (para filtrar sin GPS).
export function centroCiudad(ciudad) {
  const k = norm(ciudad);
  const c = CIUDADES[k] || Object.entries(CIUDADES).find(([n]) => k && (k.includes(n) || n.includes(k)))?.[1];
  return c ? { lat: c[0], lng: c[1] } : null;
}
