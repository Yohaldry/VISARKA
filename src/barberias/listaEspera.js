// Lista de espera: clientes que quieren una hora que hoy está ocupada.
// Cuando se libera un espacio (una cancelación), la agenda los muestra para avisarles por WhatsApp.
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../components/firebase';
import { estadoDe, fechaDe, hoyISO, minutosDe } from './utilBarberia';

export const COL_ESPERA = 'listaEspera';
export const FRANJAS = [['cualquiera', 'Cualquier hora'], ['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']];
export const textoFranja = (f) => (FRANJAS.find(([id]) => id === f) || FRANJAS[0])[1];
const enFranja = (min, f) => (f === 'manana' ? min < 720 : f === 'tarde' ? min >= 720 && min < 1080 : f === 'noche' ? min >= 1080 : true);

// Alta (la usan la barbería y el enlace público de reservas).
export function agregarAEspera(datos, base = db) {
  return addDoc(collection(base, COL_ESPERA), {
    establecimientoId: datos.establecimientoId,
    clienteNombre: String(datos.clienteNombre || '').trim().slice(0, 80),
    telefono: String(datos.telefono || '').replace(/\D/g, '').slice(0, 15),
    servicio: String(datos.servicio || '').trim().slice(0, 120),
    barberoId: datos.barberoId || '',
    fecha: datos.fecha || '',
    franja: datos.franja || 'cualquiera',
    notas: String(datos.notas || '').trim().slice(0, 200),
    origen: datos.origen || 'barberia',
    estado: 'esperando',
    creadoEn: new Date().toISOString(),
  });
}
export const marcarEspera = (id, cambios) => updateDoc(doc(db, COL_ESPERA, id), { ...cambios, actualizadoEn: new Date().toISOString() });
export const quitarEspera = (id) => deleteDoc(doc(db, COL_ESPERA, id));

// Lista de espera de la barbería en tiempo real (solo las vigentes: hoy en adelante o sin fecha).
export function useListaEspera(uid) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_ESPERA), where('establecimientoId', '==', uid)),
      (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => { console.error('listaEspera', e); setLista([]); });
  }, [uid]);
  const hoy = hoyISO();
  return lista
    .filter((x) => x.estado !== 'agendado' && (!x.fecha || x.fecha >= hoy))
    .sort((a, b) => String(a.fecha || '9999').localeCompare(String(b.fecha || '9999')) || String(a.creadoEn).localeCompare(String(b.creadoEn)));
}

// ¿Se liberó un espacio que le sirve? Una cita cancelada (después de que se anotó) ese día,
// con su barbero (o cualquiera) y en la franja que pidió.
export function huecoPara(entrada, citas = []) {
  if (!entrada.fecha) return null;
  return citas.find((c) => {
    if (fechaDe(c) !== entrada.fecha || estadoDe(c) !== 'cancelada') return false;
    if (entrada.barberoId && (c.barberoId || c.profesionalId) !== entrada.barberoId) return false;
    if (String(c.canceladaEn || c.actualizadoEn || '') < String(entrada.creadoEn || '')) return false;
    return enFranja(minutosDe(c.hora) ?? 0, entrada.franja);
  }) || null;
}
