// Link de reservas único de cada barbería: visarka.com/barberia/<nombre-de-la-barberia>.
// El nombre corto se reserva en "enlacesBarberia/{slug}" (uno por barbería y para siempre,
// así el QR impreso no deja de funcionar aunque la barbería cambie de nombre).
// Si una barbería aún no tiene nombre corto, su link usa el id: /barberia/<id>.
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../components/firebase';

export const COL_ENLACES = 'enlacesBarberia';

export const slugBarberia = (nombre = '') => String(nombre)
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .slice(0, 36).replace(/-+$/g, '');

export const rutaBarberia = (e = {}) => `/barberia/${e.enlace || e.id || ''}`;
export const urlBarberia = (e = {}) => `${window.location.origin}${rutaBarberia(e)}`;

// Reserva un nombre corto para la barbería (si no lo tiene) y lo guarda en su perfil.
export async function asegurarEnlace(uid, est = {}) {
  if (!uid || est.enlace) return est.enlace || '';
  let base = slugBarberia(est.nombre);
  if (base.length < 3) base = `barberia-${base || uid.slice(0, 6).toLowerCase()}`.replace(/-+$/g, '');
  for (let n = 1; n <= 8; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const ref = doc(db, COL_ENLACES, slug);
    const s = await getDoc(ref);
    if (s.exists() && s.data().establecimientoId !== uid) continue;
    if (!s.exists()) await setDoc(ref, { establecimientoId: uid, creadoEn: new Date().toISOString() });
    await updateDoc(doc(db, 'establecimientos', uid), { enlace: slug });
    return slug;
  }
  return '';
}

// De lo que viene en la URL (nombre corto o id) al id de la barbería.
export async function resolverBarberia(dbLectura, ref) {
  if (!ref) return '';
  try {
    const s = await getDoc(doc(dbLectura, COL_ENLACES, ref));
    if (s.exists()) return s.data().establecimientoId || '';
  } catch { /* sin acceso: se intenta como id */ }
  return ref;
}
