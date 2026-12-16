// Sucursales de una misma marca. La barbería principal tiene el id de la cuenta del dueño;
// cada sucursal es un establecimiento propio (agenda, equipo, link, membresía) con duenoId.
import { useEffect, useState } from 'react';
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '../components/firebase';

const CLAVE = 'vk_sucursal_activa';

export function useSucursales(uid) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, 'establecimientos'), where('duenoId', '==', uid)),
      (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0))),
      (e) => { console.error('sucursales', e); setLista([]); });
  }, [uid]);
  return lista;
}

export const leerSucursalActiva = (uid) => {
  try { return localStorage.getItem(`${CLAVE}_${uid}`) || uid; } catch { return uid; }
};
export const guardarSucursalActiva = (uid, id) => {
  try { if (id === uid) localStorage.removeItem(`${CLAVE}_${uid}`); else localStorage.setItem(`${CLAVE}_${uid}`, id); } catch { /* sin almacenamiento */ }
};

export const marcaDe = (principal = {}) => principal.marca || principal.nombre || 'Mi barbería';
export const nombreSucursal = (marca, sucursal) => [marca, sucursal].filter(Boolean).join(' · ');

// Crea la sucursal con la identidad de la marca (logo, país, moneda y servicios de la principal).
export async function crearSucursal(uid, principal, datos) {
  const marca = marcaDe(principal);
  const base = {
    duenoId: uid,
    tipo: 'establecimiento',
    marca,
    nombreSucursal: datos.nombreSucursal.trim(),
    nombre: nombreSucursal(marca, datos.nombreSucursal.trim()),
    email: principal.email || '',
    whatsapp: datos.whatsapp || principal.whatsapp || '',
    direccion: datos.direccion.trim(),
    barrio: (datos.barrio || '').trim(),
    ciudad: (datos.ciudad || principal.ciudad || '').trim(),
    pais: principal.pais || 'Colombia',
    foto: principal.foto || '',
    servicios: datos.copiarServicios ? (principal.servicios || []) : [],
    horarioBarberia: datos.copiarHorario ? (principal.horarioBarberia || null) : null,
    createdAt: serverTimestamp(),
  };
  if (principal.categoria) base.categoria = principal.categoria;
  if (principal.moneda) base.moneda = principal.moneda;
  if (principal.estado) base.estado = principal.estado;
  Object.keys(base).forEach((k) => base[k] === null && delete base[k]);
  const ref = await addDoc(collection(db, 'establecimientos'), base);
  // La principal también queda marcada con su marca para mostrarla igual en todas.
  if (!principal.marca) await updateDoc(doc(db, 'establecimientos', uid), { marca }).catch(() => {});
  return ref.id;
}

export const renombrarSucursal = (id, marca, sucursal) =>
  updateDoc(doc(db, 'establecimientos', id), { nombreSucursal: sucursal.trim(), nombre: nombreSucursal(marca, sucursal.trim()) });
