// Asesorías visagistas guardadas en Firestore (colección asesoriasvisagistas).
import {
  addDoc, collection, doc, getDoc, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { authCliente, db, dbCliente } from '../components/firebase';

export const COLECCION = 'asesoriasvisagistas';

export const normalizarCorreo = (c = '') => String(c).trim().toLowerCase();
export const normalizarCelular = (t = '') => {
  const d = String(t).replace(/\D/g, '');
  return d.length === 12 && d.startsWith('57') ? d.slice(2) : d;
};

// Datos del profesional que se guardan con la ficha (nombre, apellido y foto).
export async function datosProfesional(uid) {
  const snap = await getDoc(doc(db, 'profesionales', uid));
  const p = snap.exists() ? snap.data() : {};
  const completo = String(p.nombre || p.nombreCompleto || '').trim();
  const [nombre, ...resto] = completo.split(/\s+/);
  const foto = typeof p.foto === 'string' && p.foto.length < 250000 ? p.foto : '';
  return {
    profesionalId: uid,
    profesionalNombre: p.primerNombre || nombre || 'Profesional',
    profesionalApellido: p.apellido || resto.join(' '),
    profesionalFoto: foto,
    profesionalEspecialidad: p.especialidad || '',
  };
}

export async function guardarAsesoria(datos) {
  const ahora = serverTimestamp();
  const ref = await addDoc(collection(db, COLECCION), { ...datos, calificacion: null, creadoEn: ahora, actualizadoEn: ahora });
  return ref.id;
}

export const actualizarEspecificaciones = (id, especificaciones) => updateDoc(doc(db, COLECCION, id), { especificaciones, actualizadoEn: serverTimestamp() });

export async function calificarAsesoria(id, estrellas, comentario = '', asesoria = null) {
  const nota = { estrellas, comentario: String(comentario).trim().slice(0, 500), fecha: new Date().toISOString() };
  await updateDoc(doc(dbCliente, COLECCION, id), { calificacion: nota });
  // Copia en «calificaciones» para que cuente en el perfil y en las calificaciones del profesional.
  const uid = authCliente.currentUser?.uid;
  if (uid && asesoria?.profesionalId) {
    try {
      await setDoc(doc(dbCliente, 'calificaciones', `asesoria_${id}`), {
        barberoId: asesoria.profesionalId,
        clienteId: uid,
        clienteNombre: String(asesoria.clienteNombre || '').trim(),
        estrellas,
        comentario: nota.comentario,
        servicio: `Asesoría visagista${asesoria.recomendacion?.corte?.nombre ? ` · ${asesoria.recomendacion.corte.nombre}` : ''}`,
        tipo: 'asesoria',
        asesoriaId: id,
        creadoEn: serverTimestamp(),
      });
    } catch (e) { console.warn('Copia de la calificación de la asesoría:', e?.code || e); }
  }
}

const ordenar = (lista) => lista.sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0));

// Asesorías hechas por un profesional.
export function escucharAsesoriasProfesional(uid, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, COLECCION), where('profesionalId', '==', uid), limit(60)),
    (s) => alCambiar(ordenar(s.docs.map((d) => ({ id: d.id, ...d.data() })))), alFallar);
}

// Asesorías de un cliente: por su correo y por su celular (si lo tiene en el perfil).
export function escucharAsesoriasCliente({ email, telefono }, alCambiar, alFallar) {
  const porId = new Map();
  const partes = { a: [], b: [] };
  const emitir = () => {
    porId.clear();
    [...partes.a, ...partes.b].forEach((x) => porId.set(x.id, x));
    alCambiar(ordenar([...porId.values()]));
  };
  const subs = [];
  const correo = normalizarCorreo(email);
  const cel = normalizarCelular(telefono);
  if (correo) subs.push(onSnapshot(query(collection(dbCliente, COLECCION), where('clienteEmail', '==', correo), limit(50)), (s) => { partes.a = s.docs.map((d) => ({ id: d.id, ...d.data() })); emitir(); }, alFallar));
  if (cel.length >= 7) subs.push(onSnapshot(query(collection(dbCliente, COLECCION), where('clienteTelefono', '==', cel), limit(50)), (s) => { partes.b = s.docs.map((d) => ({ id: d.id, ...d.data() })); emitir(); }, () => {}));
  if (!subs.length) alCambiar([]);
  return () => subs.forEach((u) => u());
}
