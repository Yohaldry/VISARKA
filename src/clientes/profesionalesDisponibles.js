// Listas públicas de profesionales para los clientes: activos ahora y calificaciones.
import { useEffect, useMemo, useState } from 'react';
import { filtrarPorCiudad, useMiUbicacion } from '../components/ubicacion/miCiudad';
import { collection, onSnapshot } from 'firebase/firestore';
import { dbCliente as db } from '../components/firebase';
import { domiciliosHabilitados } from '../barberias/membresia';

export const normalizarTexto = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const zonasDe = (p = {}) => [
  ...(Array.isArray(p.zonasTrabajo) ? p.zonasTrabajo : []),
  p.localidad, p.zona,
].filter(Boolean);

// ¿Atiende el profesional en esa zona? Sin zona elegida, todos sirven.
export const atiendeEnZona = (p, zona) => {
  const obj = normalizarTexto(zona);
  if (!obj) return true;
  return [...zonasDe(p), p.ciudad].filter(Boolean).map(normalizarTexto).some((z) => z.includes(obj) || obj.includes(z));
};

const estaActivo = (data = {}) => {
  if (data.activodomicilios === false || data.activoEnLinea === false || data.activo === false) return false;
  if (typeof data.activodomicilios === 'boolean') return data.activodomicilios;
  if (typeof data.activoEnLinea === 'boolean') return data.activoEnLinea;
  return true;
};

// Todos los profesionales y, de ellos, los que están disponibles para domicilio ahora mismo.
export function useProfesionalesPublicos() {
  const [estado, setEstado] = useState({ todos: null, activos: null });
  useEffect(() => {
    let perfiles = null;
    let activosDocs = [];
    const combinar = () => {
      if (!perfiles) return;
      const mapa = new Map();
      perfiles.forEach((p) => {
        if (p.activodomicilios === true || p.activoEnLinea === true) mapa.set(String(p.id), p);
      });
      activosDocs.forEach((a) => {
        const clave = String(a.barberoId || a.uid || a.id);
        if (estaActivo(a) && perfiles.some((p) => p.id === clave)) mapa.set(clave, { ...(perfiles.find((p) => p.id === clave) || {}), ...a, id: clave });
        else mapa.delete(clave);
      });
      setEstado({ todos: perfiles, activos: [...mapa.values()] });
    };
    const u1 = onSnapshot(collection(db, 'profesionales'), (s) => {
      // Los profesionales inhabilitados por VISARKA no se muestran a los clientes.
      // Solo profesionales con el check azul atienden domicilios (gratis).
      perfiles = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => domiciliosHabilitados(p));
      combinar();
    }, () => setEstado({ todos: [], activos: [] }));
    const u2 = onSnapshot(collection(db, 'profesionalesactivos'), (s) => {
      activosDocs = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      combinar();
    }, () => {});
    return () => { u1(); u2(); };
  }, []);
  // El cliente solo ve profesionales de la ciudad donde está según su GPS.
  const { ubicacion, listo } = useMiUbicacion();
  return useMemo(() => {
    if (!listo) return { todos: null, activos: null };
    return { todos: filtrarPorCiudad(estado.todos, ubicacion), activos: filtrarPorCiudad(estado.activos, ubicacion) };
  }, [estado, ubicacion, listo]);
}

// { [barberoId]: { promedio, total } } con todas las calificaciones.
export function useCalificacionesProfesionales() {
  const [mapa, setMapa] = useState({});
  useEffect(() => onSnapshot(collection(db, 'calificaciones'), (s) => {
    const acc = {};
    s.docs.forEach((d) => {
      const { barberoId, estrellas } = d.data();
      if (!barberoId || !Number(estrellas)) return;
      acc[barberoId] = acc[barberoId] || { suma: 0, total: 0 };
      acc[barberoId].suma += Number(estrellas);
      acc[barberoId].total += 1;
    });
    setMapa(Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, { promedio: v.suma / v.total, total: v.total }])));
  }, () => {}), []);
  return mapa;
}
