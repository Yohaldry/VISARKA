// Demanda de clientes: cada cliente que busca deja su zona aproximada (≈500 m, nunca su punto
// exacto) para que los profesionales conectados vean dónde hay clientes buscando.
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';

export const COL_BUSQUEDAS = 'busquedas';
const redondear = (n, paso) => Math.round(n / paso) * paso;
export const zonaAprox = (p, paso = 0.005) => (p && Number.isFinite(p.lat) ? { lat: Number(redondear(p.lat, paso).toFixed(4)), lng: Number(redondear(p.lng, paso).toFixed(4)) } : null);

export function registrarBusqueda(base, uid, posicion) {
  const z = zonaAprox(posicion);
  if (!base || !uid || !z) return Promise.resolve();
  return setDoc(doc(base, COL_BUSQUEDAS, uid), { ...z, actualizado: new Date() }).catch(() => {});
}

// Búsquedas de las últimas horas agrupadas por zona: [{ lat, lng, peso }].
export function useDemanda(base, activo, horas = 6) {
  const [puntos, setPuntos] = useState([]);
  useEffect(() => {
    if (!base || !activo) { setPuntos([]); return undefined; }
    const desde = new Date(Date.now() - horas * 3600e3);
    return onSnapshot(query(collection(base, COL_BUSQUEDAS), where('actualizado', '>=', desde)), (s) => {
      const g = new Map();
      s.docs.forEach((d) => {
        const { lat, lng } = d.data();
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const k = `${lat},${lng}`;
        g.set(k, { lat, lng, peso: (g.get(k)?.peso || 0) + 1 });
      });
      setPuntos([...g.values()]);
    }, () => setPuntos([]));
  }, [base, activo, horas]);
  return puntos;
}
