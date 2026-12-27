// Videos tutoriales por sección de cada panel. Un documento por panel: tutoriales/{panel}
// con { secciones: { agenda: { url, titulo, actualizadoEn } } }. Los carga el admin de VISARKA.
import { useEffect, useState } from 'react';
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

// Convierte un link de YouTube, Vimeo o un archivo de video en algo que se puede reproducir aquí.
export function videoDe(url) {
  const u = String(url || '').trim();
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
  useEffect(() => {
    if (!db || !panel) return undefined;
    return onSnapshot(doc(db, COL_TUTORIALES, panel), (s) => setMapa(s.data()?.secciones || {}), () => setMapa({}));
  }, [db, panel]);
  return mapa;
}

export const guardarTutorial = (db, panel, seccion, { url, titulo }) => setDoc(doc(db, COL_TUTORIALES, panel), {
  secciones: { [seccion]: { url: String(url).trim().slice(0, 400), titulo: String(titulo || '').trim().slice(0, 80), actualizadoEn: serverTimestamp() } },
}, { merge: true });

export const quitarTutorial = (db, panel, seccion) => updateDoc(doc(db, COL_TUTORIALES, panel), { [`secciones.${seccion}`]: deleteField() });
