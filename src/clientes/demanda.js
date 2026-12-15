// Demanda de clientes: cada cliente que busca deja su zona aproximada (≈500 m, nunca su punto
// exacto) para que los profesionales conectados vean dónde hay clientes buscando.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';

export const COL_BUSQUEDAS = 'busquedas';
const redondear = (n, paso) => Math.round(n / paso) * paso;
export const zonaAprox = (p, paso = 0.005) => (p && Number.isFinite(p.lat) ? { lat: Number(redondear(p.lat, paso).toFixed(4)), lng: Number(redondear(p.lng, paso).toFixed(4)) } : null);

export function registrarBusqueda(base, uid, posicion) {
  const z = zonaAprox(posicion);
  if (!base || !uid || !z) return Promise.resolve();
  return setDoc(doc(base, COL_BUSQUEDAS, uid), { ...z, actualizado: new Date() }).catch(() => {});
}

// Presencia del cliente en una vista de búsqueda: deja su zona mientras la tiene abierta
// (renueva cada minuto) y la borra apenas sale, cierra o deja la app en segundo plano.
export const VIGENCIA_MS = 3 * 60e3;
export function usePresenciaBusqueda(base, uid, posicion) {
  const lat = posicion?.lat; const lng = posicion?.lng;
  useEffect(() => {
    if (!base || !uid || !Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
    const ref = doc(base, COL_BUSQUEDAS, uid);
    const marcar = () => { if (document.visibilityState !== 'hidden') registrarBusqueda(base, uid, { lat, lng }); };
    const quitar = () => deleteDoc(ref).catch(() => {});
    const cambio = () => (document.visibilityState === 'hidden' ? quitar() : marcar());
    marcar();
    const t = setInterval(marcar, 60e3);
    document.addEventListener('visibilitychange', cambio);
    window.addEventListener('pagehide', quitar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', cambio); window.removeEventListener('pagehide', quitar); quitar(); };
  }, [base, uid, lat, lng]);
}

// Clientes que están buscando en este momento (vistos en los últimos 3 minutos), agrupados
// por zona: [{ lat, lng, peso }]. Quien sale de la vista desaparece de inmediato.
export function useDemanda(base, activo) {
  const [docs, setDocs] = useState([]);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (!base || !activo) { setDocs([]); return undefined; }
    const desde = new Date(Date.now() - 30 * 60e3);
    const t = setInterval(() => setAhora(Date.now()), 30e3);
    const fin = onSnapshot(query(collection(base, COL_BUSQUEDAS), where('actualizado', '>=', desde)), (s) => {
      setDocs(s.docs.map((d) => d.data()));
      setAhora(Date.now());
    }, () => setDocs([]));
    return () => { clearInterval(t); fin(); };
  }, [base, activo]);
  const g = new Map();
  docs.forEach(({ lat, lng, actualizado }) => {
    const ms = actualizado?.toMillis ? actualizado.toMillis() : new Date(actualizado || 0).getTime();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || ahora - ms > VIGENCIA_MS) return;
    const k = `${lat},${lng}`;
    g.set(k, { lat, lng, peso: (g.get(k)?.peso || 0) + 1 });
  });
  return activo ? [...g.values()] : [];
}
