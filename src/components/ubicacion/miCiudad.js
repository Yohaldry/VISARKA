import { useEffect, useState } from 'react';
import { paisDe } from './moneda';

/*
  Ciudad donde está el visitante según el GPS de su dispositivo.
  Con ella, la página principal y el panel del cliente solo muestran profesionales y
  establecimientos de esa ciudad (por distancia si tienen coordenadas, o por el nombre).
*/
const CLAVE = 'vk_mi_ciudad_gps';
const VIGENCIA = 6 * 60 * 60 * 1000;
export const KM_CIUDAD = 35;

export const normalizarCiudad = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\b(d\.?\s?c\.?|distrito capital|municipio|ciudad de|city)\b/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function mismaCiudad(a, b) {
  const x = normalizarCiudad(a); const y = normalizarCiudad(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const corta = x.length < y.length ? x : y; const larga = corta === x ? y : x;
  return corta.length >= 4 && ` ${larga} `.includes(` ${corta} `);
}

export function kmEntre(a, b) {
  if (!a || !b || !Number.isFinite(Number(a.lat)) || !Number.isFinite(Number(b.lat))) return null;
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const coordsDe = (x = {}) => {
  const u = x.ubicacion || x.coordenadas || x.posicion || null;
  if (u && Number.isFinite(Number(u.lat)) && Number.isFinite(Number(u.lng))) return { lat: Number(u.lat), lng: Number(u.lng) };
  if (Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng))) return { lat: Number(x.lat), lng: Number(x.lng) };
  return null;
};

const leerCache = () => {
  try { const c = JSON.parse(localStorage.getItem(CLAVE) || 'null'); return c && Date.now() - c.t < VIGENCIA ? c.u : null; } catch { return null; }
};

async function nombreCiudad(lat, lng) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=es`, { signal: ctl.signal });
    const d = await r.json();
    return { ciudad: d.city || d.locality || '', estado: d.principalSubdivision || '', iso: d.countryCode || '' };
  } catch { return { ciudad: '', estado: '', iso: '' }; } finally { clearTimeout(t); }
}

// Sin GPS (PC o permiso negado): ciudad y país aproximados por la conexión, para no mostrar
// establecimientos de otros países u otras ciudades.
async function ubicacionPorRed() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=es', { signal: ctl.signal });
    const d = await r.json();
    const ciudad = d.city || d.locality || '';
    return d.countryCode ? { ciudad, estado: d.principalSubdivision || '', iso: d.countryCode, aproximada: true } : null;
  } catch { return null; } finally { clearTimeout(t); }
}

let pendiente = null;
// Devuelve { lat, lng, ciudad, estado, iso } o null si no hay GPS o el permiso está negado.
export function obtenerMiUbicacion() {
  const c = leerCache();
  if (c) return Promise.resolve(c);
  if (pendiente) return pendiente;
  pendiente = new Promise((resolve) => {
    if (!navigator.geolocation) { ubicacionPorRed().then(resolve); return; }
    navigator.geolocation.getCurrentPosition(async (p) => {
      const base = { lat: p.coords.latitude, lng: p.coords.longitude };
      const extra = await nombreCiudad(base.lat, base.lng);
      if (!extra.iso) {
        try { const { iso1A2Code } = await import('@rapideditor/country-coder'); extra.iso = iso1A2Code([base.lng, base.lat]) || ''; } catch { /* sin país */ }
      }
      const u = { ...base, ...extra };
      try { localStorage.setItem(CLAVE, JSON.stringify({ t: Date.now(), u })); } catch { /* sin almacenamiento */ }
      resolve(u);
    }, async () => {
      const aprox = await ubicacionPorRed();
      if (aprox) { try { localStorage.setItem(CLAVE, JSON.stringify({ t: Date.now(), u: aprox })); } catch { /* sin almacenamiento */ } }
      resolve(aprox);
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 });
  }).finally(() => { pendiente = null; });
  return pendiente;
}

export function useMiUbicacion(ciudadRespaldo = '') {
  const [u, setU] = useState(() => leerCache());
  const [listo, setListo] = useState(() => Boolean(leerCache()));
  useEffect(() => {
    let vivo = true;
    obtenerMiUbicacion().then((x) => { if (vivo) { setU(x); setListo(true); } });
    return () => { vivo = false; };
  }, []);
  const final = u ? { ...u, ciudad: u.ciudad || '' } : (ciudadRespaldo ? { ciudad: ciudadRespaldo } : null);
  return { ubicacion: final, listo };
}

/*
  Deja solo lo que está en la ciudad del visitante:
  - con coordenadas: a ≤ KM_CIUDAD km;
  - sin coordenadas: misma ciudad por nombre (y mismo país si se sabe).
  Si el GPS no dio nombre de ciudad, se toma la del establecimiento más cercano con coordenadas.
*/
export function filtrarPorCiudad(lista, u, kmMax = KM_CIUDAD) {
  if (!Array.isArray(lista)) return lista;
  // Sin ninguna ubicación no se muestra nada (nunca de otros países u otras ciudades).
  if (!u) return [];
  const conKm = lista.map((x) => {
    const c = coordsDe(x);
    const km = u.lat != null && c ? kmEntre(u, c) : null;
    return km == null ? x : { ...x, km };
  });
  let ciudad = u.ciudad;
  if (!ciudad) {
    const cerca = conKm.filter((x) => x.km != null && x.km <= kmMax && x.ciudad).sort((a, b) => a.km - b.km)[0];
    ciudad = cerca?.ciudad || '';
  }
  return conKm.filter((x) => {
    if (u.iso && x.pais && paisDe(x.pais).iso !== u.iso) return false;
    if (x.km != null) return x.km <= kmMax;
    return Boolean(ciudad) && mismaCiudad(x.ciudad, ciudad);
  }).sort((a, b) => (a.km ?? 999) - (b.km ?? 999));
}
