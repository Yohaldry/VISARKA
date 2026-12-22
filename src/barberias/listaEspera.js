// Lista de espera: clientes que no encontraron una hora que les sirviera.
// Sirve a establecimientos (establecimientoId) y a profesionales independientes (profesionalId).
// Nada se agenda solo: cuando se libera un espacio que les sirve (una cancelación o una hora nueva),
// la agenda lo resalta para que el negocio llame al cliente y lo asigne desde la misma lista.
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../components/firebase';
import { estadoDe, fechaDe, hoyISO, minutosDe } from './utilBarberia';

export const COL_ESPERA = 'listaEspera';
export const FRANJAS = [['cualquiera', 'Cualquier hora'], ['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']];
export const textoFranja = (f) => (FRANJAS.find(([id]) => id === f) || FRANJAS[0])[1];
const enFranja = (min, f) => (f === 'manana' ? min < 720 : f === 'tarde' ? min >= 720 && min < 1080 : f === 'noche' ? min >= 1080 : true);
// Horas que el cliente puede marcar como preferidas (cada hora, de 6 a. m. a 9 p. m.).
export const HORAS_PREFERIDAS = Array.from({ length: 16 }, (_, i) => `${String(i + 6).padStart(2, '0')}:00`);
export const textoHora = (h) => {
  const [hh, mm] = String(h).split(':').map(Number);
  const s = hh >= 12 ? 'p. m.' : 'a. m.';
  return `${((hh + 11) % 12) + 1}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${s}`;
};
const franjasDe = (x) => {
  const l = Array.isArray(x?.franjas) ? x.franjas.filter((f) => FRANJAS.some(([id]) => id === f)) : [];
  return l.length ? l : [x?.franja || 'cualquiera'];
};
const horasDe = (x) => (Array.isArray(x?.horas) ? x.horas.filter((h) => /^\d{2}:\d{2}$/.test(h)) : []);
// ¿Esta hora (en minutos) le sirve al cliente? Si marcó horas, vale ±1 hora alrededor de alguna; si no, su franja.
export function horaLeSirve(entrada, min) {
  const horas = horasDe(entrada);
  if (horas.length) return horas.some((h) => Math.abs((minutosDe(h) ?? -999) - min) <= 60);
  return franjasDe(entrada).some((f) => f === 'cualquiera' || enFranja(min, f));
}
// «Mañana o tarde · 9 a. m., 10 a. m.»
export function textoPreferencias(x) {
  const horas = horasDe(x);
  const fr = franjasDe(x).filter((f) => f !== 'cualquiera');
  const partes = [fr.length ? fr.map((f) => textoFranja(f).toLowerCase()).join(' o ') : (horas.length ? '' : 'cualquier hora')];
  if (horas.length) partes.push(horas.slice(0, 6).map(textoHora).join(', ') + (horas.length > 6 ? '…' : ''));
  const t = partes.filter(Boolean).join(' · ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Alta (la usan el negocio y los enlaces públicos de reservas).
export function agregarAEspera(datos, base = db) {
  const franjas = (Array.isArray(datos.franjas) ? datos.franjas : [datos.franja || 'cualquiera']).filter((f) => FRANJAS.some(([id]) => id === f)).slice(0, 4);
  return addDoc(collection(base, COL_ESPERA), {
    ...(datos.establecimientoId ? { establecimientoId: datos.establecimientoId } : { profesionalId: datos.profesionalId }),
    clienteNombre: String(datos.clienteNombre || '').trim().slice(0, 80),
    telefono: String(datos.telefono || '').replace(/\D/g, '').slice(0, 15),
    email: String(datos.email || '').trim().slice(0, 120),
    servicio: String(datos.servicio || '').trim().slice(0, 120),
    barberoId: datos.barberoId || '',
    fecha: datos.fecha || '',
    franja: franjas[0] || 'cualquiera',
    franjas: franjas.length ? franjas : ['cualquiera'],
    horas: (Array.isArray(datos.horas) ? datos.horas : []).filter((h) => /^\d{2}:\d{2}$/.test(h)).slice(0, 16),
    notas: String(datos.notas || '').trim().slice(0, 200),
    origen: datos.origen || 'barberia',
    estado: 'esperando',
    creadoEn: new Date().toISOString(),
  });
}
export const marcarEspera = (id, cambios) => updateDoc(doc(db, COL_ESPERA, id), { ...cambios, actualizadoEn: new Date().toISOString() });
export const quitarEspera = (id) => deleteDoc(doc(db, COL_ESPERA, id));

// Lista de espera en tiempo real (solo las vigentes: hoy en adelante o sin fecha).
// campo: 'establecimientoId' (establecimiento) o 'profesionalId' (profesional independiente).
export function useListaEspera(uid, campo = 'establecimientoId') {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_ESPERA), where(campo, '==', uid)),
      (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => { console.error('listaEspera', e); setLista([]); });
  }, [uid, campo]);
  const hoy = hoyISO();
  return lista
    .filter((x) => x.estado !== 'agendado' && (!x.fecha || x.fecha >= hoy))
    .sort((a, b) => String(a.fecha || '9999').localeCompare(String(b.fecha || '9999')) || String(a.creadoEn).localeCompare(String(b.creadoEn)));
}

// ¿Se liberó un espacio que le sirve? Después de que se anotó: una cita cancelada ese día
// (con su profesional o cualquiera) o una hora libre nueva que publicó el profesional, en sus horas preferidas.
// Devuelve { hora, motivo } o null.
export function huecoPara(entrada, citas = [], slots = []) {
  const hoy = new Date().toLocaleDateString('en-CA');
  // Día que pidió (o cualquier día desde hoy si dijo «cualquier día»).
  const diaSirve = (f) => Boolean(f) && f >= hoy && (!entrada.fecha || f === entrada.fecha);
  if (entrada.fecha && entrada.fecha < hoy) return null;
  const desde = String(entrada.creadoEn || '');
  const c = citas.find((x) => {
    if (!diaSirve(fechaDe(x)) || estadoDe(x) !== 'cancelada') return false;
    if (entrada.barberoId && (x.barberoId || x.profesionalId) !== entrada.barberoId) return false;
    // Solo cancelaciones posteriores a su registro (si la cita no guardó cuándo se canceló, cuenta).
    const cuando = String(x.canceladaEn || x.actualizadoEn || '');
    if (cuando && cuando < desde) return false;
    return horaLeSirve(entrada, minutosDe(x.hora) ?? 0);
  });
  if (c) return { hora: c.hora, fecha: fechaDe(c), motivo: 'cancelacion' };
  const marca = (x) => { const t = x.creadoEn || x.createdAt; return t?.toDate ? t.toDate().toISOString() : String(t || ''); };
  const s = slots.find((x) => diaSirve(x.fecha) && !x.ocupado && x.estado !== 'ocupado' && marca(x) >= desde && horaLeSirve(entrada, minutosDe(x.hora) ?? 0));
  return s ? { hora: s.hora, fecha: s.fecha, motivo: 'nueva' } : null;
}