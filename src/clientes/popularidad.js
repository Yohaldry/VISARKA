// Servicios más pedidos: el panel del dueño (barbería o profesional) cuenta sus citas
// finalizadas por servicio y guarda el resumen público en popularidad/{uid}. El catálogo
// de reservas lo usa para recomendar primero lo que más piden los clientes.
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';

export const claveServicio = (t = '') => String(t).replace(/\s*×\d+$/, '').trim().toLowerCase();

const FINALIZADA = /finaliz|complet|realizad|termin/i;
export function contarServicios(citas = []) {
  const conteo = {};
  citas.forEach((c) => {
    if (!FINALIZADA.test(String(c?.estado || ''))) return;
    const lista = Array.isArray(c.servicios) && c.servicios.length ? c.servicios : c.servicio ? [{ nombre: c.servicio }] : [];
    lista.forEach((s) => {
      const k = claveServicio(typeof s === 'string' ? s : s?.nombre);
      if (!k) return;
      conteo[k] = (conteo[k] || 0) + (Number(s?.cantidad) || 1);
    });
  });
  return conteo;
}

// Lo llama el panel del dueño: guarda el conteo solo si cambió.
export function useGuardarPopularidad(base, uid, citas) {
  const ultimo = useRef('');
  useEffect(() => {
    if (!uid || !Array.isArray(citas) || !citas.length) return;
    const conteo = contarServicios(citas);
    const firma = JSON.stringify(conteo);
    if (firma === ultimo.current || firma === '{}') return;
    ultimo.current = firma;
    setDoc(doc(base, 'popularidad', uid), { conteo, actualizado: serverTimestamp() }).catch(() => { ultimo.current = ''; });
  }, [base, uid, citas]);
}

export function usePopularidad(base, uid) {
  const [conteo, setConteo] = useState({});
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(doc(base, 'popularidad', uid), (s) => setConteo(s.data()?.conteo || {}), () => setConteo({}));
  }, [base, uid]);
  return conteo;
}

// Recomendados: los marcados por el dueño y los más pedidos (al menos 3 veces, top 3).
export function ordenarCatalogo(servicios = [], conteo = {}) {
  const veces = (s) => conteo[claveServicio(s.nombre)] || 0;
  const top = [...servicios].filter((s) => veces(s) >= 3).sort((a, b) => veces(b) - veces(a)).slice(0, 3).map((s) => s.id);
  return servicios
    .map((s) => ({ ...s, veces: veces(s), masPedido: top.includes(s.id), destacado: Boolean(s.recomendado) || top.includes(s.id) }))
    .sort((a, b) => Number(b.destacado) - Number(a.destacado) || b.veces - a.veces || Number(Boolean(b.foto)) - Number(Boolean(a.foto)));
}
