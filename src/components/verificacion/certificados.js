// Certificados para el check azul del profesional: el profesional sube un PDF o una foto,
// queda «pendiente» y el admin de VISARKA lo aprueba o lo rechaza.
import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { comprimirFoto } from '../../marketplace/datosMarketplace';

export const COL_CERT = 'certificadosVerif';
export const MAX_CERT = 5;
export const MAX_PDF = 650 * 1024; // un documento de Firestore admite 1 MB y el PDF se guarda en base64

const ordenar = (l) => l.sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0));

export function useMisCertificados(uid) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_CERT), where('profesionalId', '==', uid)),
      (s) => setLista(ordenar(s.docs.map((d) => ({ id: d.id, ...d.data() })))), () => setLista([]));
  }, [uid]);
  return lista;
}

export function useCertificadosPendientes(activo = true) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!activo) return undefined;
    return onSnapshot(query(collection(db, COL_CERT), where('estado', '==', 'pendiente')),
      (s) => setLista(ordenar(s.docs.map((d) => ({ id: d.id, ...d.data() })))), () => setLista([]));
  }, [activo]);
  return lista;
}

export const resumenCert = (lista = []) => ({
  aprobados: lista.filter((c) => c.estado === 'aprobado').length,
  pendientes: lista.filter((c) => c.estado === 'pendiente').length,
  rechazados: lista.filter((c) => c.estado === 'rechazado').length,
});

const leerDataUrl = (archivo) => new Promise((resolve, reject) => {
  const r = new FileReader(); r.onerror = reject; r.onload = () => resolve(r.result); r.readAsDataURL(archivo);
});

// Devuelve { tipo, archivo } listo para guardar o lanza un Error con un mensaje para el usuario.
export async function prepararArchivo(archivo) {
  const esPdf = archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name || '');
  if (esPdf) {
    if (archivo.size > MAX_PDF) throw new Error('El PDF pesa más de 650 KB. Súbelo como foto o comprímelo.');
    return { tipo: 'pdf', archivo: await leerDataUrl(archivo) };
  }
  if (!String(archivo.type || '').startsWith('image/')) throw new Error('Solo se aceptan PDF o fotos.');
  return { tipo: 'imagen', archivo: await comprimirFoto(archivo, 1400, 0.72) };
}

export const subirCertificado = (uid, profesionalNombre, nombre, { tipo, archivo }) => addDoc(collection(db, COL_CERT), {
  profesionalId: uid, profesionalNombre: String(profesionalNombre || '').slice(0, 80), nombre: String(nombre || '').trim().slice(0, 100),
  tipo, archivo, estado: 'pendiente', creadoEn: serverTimestamp(),
});
export const quitarCertificado = (id) => deleteDoc(doc(db, COL_CERT, id));
export const revisarCertificado = (id, estado, motivo = '') => updateDoc(doc(db, COL_CERT, id), {
  estado, motivo: estado === 'rechazado' ? String(motivo || '').trim().slice(0, 200) : '', revisadoEn: serverTimestamp(),
});

// Abre el archivo (data URL) en una pestaña nueva: los navegadores bloquean abrir data: directamente.
export function abrirArchivo(c) {
  try {
    const [cab, b64] = String(c.archivo || '').split(',');
    const mime = (cab.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch { /* archivo dañado */ }
}
