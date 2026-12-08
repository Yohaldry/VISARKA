// Nombre y foto de profesionales, con caché en memoria para no repetir lecturas.
import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { dbCliente as db } from '../components/firebase';

const cache = new Map();

export const nombreProfesional = (p = {}) =>
  [p.nombres, p.apellidos].filter(Boolean).join(' ').trim()
  || [p.nombre, p.apellido].filter(Boolean).join(' ').trim()
  || p.nombreCompleto
  || p.displayName
  || 'Profesional';

export const fotoProfesional = (p = {}) => p.foto || p.fotoUrl || p.avatar || p.imagen || '';

export const obtenerProfesional = (id) => {
  if (!id) return Promise.resolve(null);
  if (!cache.has(id)) {
    cache.set(id, getDoc(doc(db, 'profesionales', String(id)))
      .then((s) => (s.exists() ? { id: s.id, ...s.data() } : null))
      .catch(() => null));
  }
  return cache.get(id);
};

// Devuelve { [id]: profesional } para los ids pedidos.
export function useProfesionales(ids) {
  const clave = [...new Set((ids || []).filter(Boolean).map(String))].sort().join('|');
  const [mapa, setMapa] = useState({});
  useEffect(() => {
    if (!clave) return undefined;
    let vivo = true;
    Promise.all(clave.split('|').map(obtenerProfesional)).then((lista) => {
      if (!vivo) return;
      const m = {};
      lista.forEach((p) => { if (p) m[p.id] = p; });
      setMapa(m);
    });
    return () => { vivo = false; };
  }, [clave]);
  return mapa;
}

export const iniciales = (texto = '') =>
  texto.split(' ').filter(Boolean).slice(0, 2).map((t) => t[0]).join('').toUpperCase() || 'V';
