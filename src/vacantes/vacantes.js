// Vacantes de barberías, postulaciones y hoja de vida del profesional.
import {
  addDoc, collection, doc, getDoc, increment, onSnapshot, query, serverTimestamp,
  setDoc, updateDoc, deleteDoc, where, writeBatch, limit,
} from 'firebase/firestore';
import { comprimirFoto } from '../clientes/solicitudesRol';
import { correoPostulacion } from '../components/correos';

export const CARGOS = ['Barbero', 'Estilista', 'Manicurista', 'Colorista', 'Recepcionista', 'Aprendiz', 'Otro'];
export const MODALIDADES = ['Porcentaje', 'Sueldo fijo', 'Sueldo + porcentaje', 'Alquiler de silla'];
export const JORNADAS = ['Tiempo completo', 'Medio tiempo', 'Fines de semana', 'Por días'];
export const EXPERIENCIAS = ['Sin experiencia', 'Menos de 1 año', '1 a 3 años', '3 a 5 años', '5 a 10 años', 'Más de 10 años'];
export const HABILIDADES = [
  'Degradados / Fade', 'Barba y perfilado', 'Diseños y freestyle', 'Cortes clásicos', 'Afeitado con navaja',
  'Color y decoloración', 'Keratina y alisados', 'Trenzas', 'Visagismo', 'Cejas', 'Manicure y pedicure', 'Atención al cliente',
];
export const MAX_CERTIFICADOS = 5;
export const MAX_TRABAJOS = 4;

// Fotos pequeñas: todo va dentro de un documento (máx. 1 MB).
export const fotoHoja = (archivo) => comprimirFoto(archivo, 720, 0.62);

// ───────── Hoja de vida ─────────
const refHoja = (db, uid) => doc(db, 'profesionales', uid, 'hojaVida', 'datos');
export const escucharHoja = (db, uid, cb) => onSnapshot(refHoja(db, uid), (s) => cb(s.exists() ? s.data() : {}), () => cb({}));
export const leerHoja = async (db, uid) => { const s = await getDoc(refHoja(db, uid)); return s.exists() ? s.data() : {}; };
export const guardarHoja = (db, uid, datos) => setDoc(refHoja(db, uid), { ...datos, actualizadoEn: serverTimestamp() }, { merge: true });

const lleno = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');
// Lo que le falta a un profesional para postularse a una vacante.
export function faltantesPostulacion(perfil = {}, hoja = {}) {
  const f = [];
  if (!lleno(perfil.foto)) f.push('Foto de perfil');
  if (!lleno(perfil.nombre) || perfil.nombre === 'Profesional') f.push('Nombre');
  if (!lleno(perfil.telefono)) f.push('Teléfono');
  if (!lleno(perfil.ciudad)) f.push('Ciudad');
  if (!lleno(perfil.especialidad)) f.push('Especialidad');
  if (!lleno(hoja.experiencia || perfil.experiencia)) f.push('Experiencia');
  if (!lleno(hoja.certificados) && !lleno(hoja.trabajos)) f.push('Al menos 1 certificado o foto de tus trabajos');
  return f;
}

// ───────── Vacantes ─────────
// Sin índice compuesto: se filtra por estado y se ordena en el navegador.
export const escucharVacantesAbiertas = (db, cb, max = 200) => onSnapshot(
  query(collection(db, 'vacantes'), where('estado', '==', 'abierta'), limit(max)),
  (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
  () => cb([]),
);
export const escucharVacantesDe = (db, estId, cb) => onSnapshot(
  query(collection(db, 'vacantes'), where('establecimientoId', '==', estId)),
  (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
  () => cb([]),
);
export const leerVacante = async (db, id) => { const s = await getDoc(doc(db, 'vacantes', id)); return s.exists() ? { id: s.id, ...s.data() } : null; };

export const crearVacante = (db, est, datos) => addDoc(collection(db, 'vacantes'), {
  ...datos,
  establecimientoId: est.id,
  barberiaNombre: est.nombre || 'Barbería',
  barberiaFoto: est.foto || '',
  barberiaDireccion: est.direccion || '',
  barberiaBarrio: est.barrio || '',
  pais: est.pais || 'Colombia',
  ciudad: est.ciudad || '',
  estado: 'abierta',
  postulados: 0,
  creadoEn: serverTimestamp(),
});
export const editarVacante = (db, id, datos) => updateDoc(doc(db, 'vacantes', id), { ...datos, editadoEn: serverTimestamp() });
export const borrarVacante = (db, id) => deleteDoc(doc(db, 'vacantes', id));

// ───────── Postulaciones ─────────
export const idPostulacion = (vacanteId, uid) => `${vacanteId}_${uid}`;
export const escucharMiPostulacion = (db, vacanteId, uid, cb) => onSnapshot(
  doc(db, 'postulaciones', idPostulacion(vacanteId, uid)), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), () => cb(null),
);
export const escucharMisPostulaciones = (db, uid, cb) => onSnapshot(
  query(collection(db, 'postulaciones'), where('profesionalId', '==', uid)),
  (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
  () => cb([]),
);
export const escucharPostulacionesDe = (db, estId, cb) => onSnapshot(
  query(collection(db, 'postulaciones'), where('establecimientoId', '==', estId)),
  (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
  () => cb([]),
);

// Envía la postulación con los datos del perfil (las fotos se leen de la hoja de vida).
export async function postular(db, { vacante, uid, perfil, hoja, mensaje }) {
  const b = writeBatch(db);
  b.set(doc(db, 'postulaciones', idPostulacion(vacante.id, uid)), {
    vacanteId: vacante.id,
    vacanteCargo: vacante.cargo || '',
    establecimientoId: vacante.establecimientoId,
    barberiaNombre: vacante.barberiaNombre || '',
    profesionalId: uid,
    nombre: [perfil.nombre, perfil.apellido].filter(Boolean).join(' ').trim(),
    foto: perfil.foto || '',
    telefono: perfil.telefono || '',
    correo: perfil.correo || perfil.email || '',
    pais: perfil.pais || 'Colombia',
    ciudad: perfil.ciudad || '',
    especialidad: perfil.especialidad || '',
    experiencia: hoja.experiencia || perfil.experiencia || '',
    habilidades: hoja.habilidades || [],
    jornada: hoja.jornada || [],
    certificados: (hoja.certificados || []).length,
    trabajos: (hoja.trabajos || []).length,
    mensaje: String(mensaje || '').trim().slice(0, 600),
    estado: 'nueva',
    creadoEn: serverTimestamp(),
  });
  b.update(doc(db, 'vacantes', vacante.id), { postulados: increment(1) });
  await b.commit();
  getDoc(doc(db, 'establecimientos', vacante.establecimientoId)).then((e) => {
    const d = e.data() || {};
    correoPostulacion({ email: d.email || d.correo, nombre: d.nombre || vacante.barberiaNombre, candidato: [perfil.nombre, perfil.apellido].filter(Boolean).join(' '), vacante: vacante.cargo, telefono: perfil.telefono });
  }).catch(() => {});
}
export const retirarPostulacion = (db, vacanteId, uid) => deleteDoc(doc(db, 'postulaciones', idPostulacion(vacanteId, uid)));
export const marcarPostulacion = (db, id, estado) => updateDoc(doc(db, 'postulaciones', id), { estado, vistaEn: serverTimestamp() });

export const ESTADOS_POSTULACION = {
  nueva: ['Enviada', 'bg-sky-100 text-sky-800'],
  vista: ['Vista por la barbería', 'bg-indigo-100 text-indigo-800'],
  contactado: ['Te van a contactar', 'bg-emerald-100 text-emerald-800'],
  descartado: ['No seleccionada', 'bg-slate-200 text-slate-600'],
};

export const haceCuanto = (ts) => {
  const s = ts?.seconds ? ts.seconds * 1000 : (ts ? new Date(ts).getTime() : 0);
  if (!s) return 'Recién';
  const d = Math.floor((Date.now() - s) / 864e5);
  if (d <= 0) return 'Hoy';
  if (d === 1) return 'Ayer';
  if (d < 30) return `Hace ${d} días`;
  return `Hace ${Math.floor(d / 30)} ${Math.floor(d / 30) === 1 ? 'mes' : 'meses'}`;
};
