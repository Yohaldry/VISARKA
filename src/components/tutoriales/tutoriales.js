// Videos tutoriales por sección de cada panel. Un documento por panel: tutoriales/{panel}
// con { secciones: { agenda: { url, titulo, actualizadoEn } } }. Los carga el admin de VISARKA.
import { useEffect, useMemo, useState } from 'react';
import { deleteField, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

export const COL_TUTORIALES = 'tutoriales';

// Secciones del panel de establecimiento que pueden llevar tutorial (mismos ids que el panel).
export const SECCIONES_TUTORIAL = {
  establecimientos: [
    { id: 'resumen', txt: 'Resumen' },
    { id: 'agenda', txt: 'Agenda' },
    { id: 'domicilios', txt: 'Domicilios' },
    { id: 'clientes', txt: 'Clientes' },
    { id: 'equipo', txt: 'Equipo' },
    { id: 'vacantes', txt: 'Vacantes' },
    { id: 'servicios', txt: 'Servicios y combos' },
    { id: 'caja', txt: 'Caja, finanzas y existencia' },
    { id: 'marketplace', txt: 'Marketplace' },
    { id: 'sucursales', txt: 'Sucursales' },
    { id: 'ajustes', txt: 'Ajustes' },
    { id: 'membresia', txt: 'Membresía' },
    { id: 'referidos', txt: 'Referidos' },
    { id: 'administradoras', txt: 'Administradoras' },
  ],
};

// Tutoriales que vienen con la app (public/tutoriales). Cada uno aparece en el panel
// desde su fecha (la misma en que sale su Reel en la página de VISARKA). Un link que el
// admin guarde para esa sección tiene prioridad sobre el incluido.
const INCLUIDOS = {
  establecimientos: [
    ['resumen', 'Resumen', '2026-12-28T02:30:00Z'],
    ['agenda', 'Agenda', '2026-12-29T00:00:00Z'],
    ['domicilios', 'Domicilios', '2026-12-30T00:00:00Z'],
    ['clientes', 'Clientes', '2026-12-31T00:00:00Z'],
    ['equipo', 'Equipo', '2027-01-01T00:00:00Z'],
    ['vacantes', 'Vacantes', '2027-01-02T00:00:00Z'],
    ['servicios', 'Servicios y combos', '2027-01-03T00:00:00Z'],
    ['caja', 'Caja y finanzas', '2027-01-04T00:00:00Z'],
    ['marketplace', 'Marketplace', '2027-01-05T00:00:00Z'],
    ['sucursales', 'Sucursales', '2027-01-06T00:00:00Z'],
    ['ajustes', 'Ajustes', '2027-01-07T00:00:00Z'],
    ['membresia', 'Membresía', '2027-01-08T00:00:00Z'],
    ['referidos', 'Referidos', '2027-01-09T00:00:00Z'],
    ['administradoras', 'Administradoras', '2027-01-10T00:00:00Z'],
  ],
};

export function tutorialesIncluidos(panel, ahora = Date.now()) {
  const mapa = {};
  for (const [id, nombre, desde] of INCLUIDOS[panel] || []) {
    if (ahora >= Date.parse(desde)) mapa[id] = { url: `/tutoriales/${id}.mp4`, titulo: `Cómo usar ${nombre}`, incluido: true };
  }
  return mapa;
}

// Convierte un link de YouTube, Vimeo o un archivo de video en algo que se puede reproducir aquí.
export function videoDe(url) {
  const u = String(url || '').trim();
  if (/^\/tutoriales\/[a-z0-9-]+\.mp4$/i.test(u)) return { tipo: 'video', vertical: true, src: u };
  if (!/^https:\/\//i.test(u)) return null;
  const yt = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (yt) {
    const vertical = /\/shorts\//i.test(u);
    return { tipo: 'iframe', vertical, src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&playsinline=1&modestbranding=1`, miniatura: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` };
  }
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return { tipo: 'iframe', vertical: false, src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1` };
  if (/\.(mp4|webm|mov)(\?|#|$)/i.test(u) || /firebasestorage\.googleapis\.com/i.test(u)) return { tipo: 'video', vertical: false, src: u };
  return null;
}

// Tutoriales de un panel, en vivo.
export function useTutoriales(db, panel) {
  const [mapa, setMapa] = useState({});
  const [incluidos, setIncluidos] = useState(() => tutorialesIncluidos(panel));
  useEffect(() => {
    setIncluidos(tutorialesIncluidos(panel));
    const t = setInterval(() => setIncluidos(tutorialesIncluidos(panel)), 60000);
    return () => clearInterval(t);
  }, [panel]);
  useEffect(() => {
    if (!db || !panel) return undefined;
    return onSnapshot(doc(db, COL_TUTORIALES, panel), (s) => setMapa(s.data()?.secciones || {}), () => setMapa({}));
  }, [db, panel]);
  return useMemo(() => {
    const propios = Object.fromEntries(Object.entries(mapa).filter(([, v]) => v?.url));
    return { ...incluidos, ...propios };
  }, [incluidos, mapa]);
}

export const guardarTutorial = (db, panel, seccion, { url, titulo }) => setDoc(doc(db, COL_TUTORIALES, panel), {
  secciones: { [seccion]: { url: String(url).trim().slice(0, 400), titulo: String(titulo || '').trim().slice(0, 80), actualizadoEn: serverTimestamp() } },
}, { merge: true });

export const quitarTutorial = (db, panel, seccion) => updateDoc(doc(db, COL_TUTORIALES, panel), { [`secciones.${seccion}`]: deleteField() });
