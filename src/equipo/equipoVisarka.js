// Equipo VISARKA: embajadores (código corto que activa 1 año gratis) y jefes de operación.
// El administrador nombra jefes; el administrador y los jefes nombran embajadores.
import { useEffect, useState } from 'react';
import { Timestamp, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../components/firebase';

export const COL_JEFES = 'jefesOperacion';
export const COL_EMBAJADORES = 'embajadores';
export const COL_CODIGOS = 'codigosEmbajador';
export const DESCUENTO_EMBAJADOR = 0; // los códigos nuevos ya no dan descuento: activan el año gratis
export const META_USUARIOS = 1000;

// Nombramientos de una cuenta (escucha en vivo).
export function useRolEquipo(uid) {
  const [rol, setRol] = useState({ jefe: null, embajador: null, listo: false });
  useEffect(() => {
    if (!uid) { setRol({ jefe: null, embajador: null, listo: true }); return undefined; }
    const marcar = (campo) => (s) => setRol((r) => ({ ...r, [campo]: s.exists() && s.data().activo !== false ? { id: s.id, ...s.data() } : null, listo: true }));
    const fallo = (campo) => () => setRol((r) => ({ ...r, [campo]: null, listo: true }));
    const u1 = onSnapshot(doc(db, COL_JEFES, uid), marcar('jefe'), fallo('jefe'));
    const u2 = onSnapshot(doc(db, COL_EMBAJADORES, uid), marcar('embajador'), fallo('embajador'));
    return () => { u1(); u2(); };
  }, [uid]);
  return rol;
}

export async function esJefeOperacion(uid) {
  if (!uid) return false;
  try { const s = await getDoc(doc(db, COL_JEFES, uid)); return s.exists() && s.data().activo !== false; } catch { return false; }
}

// ───────── Admin ─────────
export const nombrarJefe = ({ id, tipo, nombre }) => setDoc(doc(db, COL_JEFES, id), {
  tipo, nombre: nombre || '', activo: true, creadoEn: serverTimestamp(),
});
export const quitarJefe = (id) => deleteDoc(doc(db, COL_JEFES, id));

const limpiar = (t = '') => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const normalizarCodigo = (t = '') => String(t).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

// Código corto y único: 2 letras del nombre + 3 caracteres (p. ej. AN7K4). Sin 0/O ni 1/I para no confundir.
export async function generarCodigo(nombre) {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const base = (limpiar(nombre).replace(/[^A-Z]/g, '').replace(/[OI]/g, '').slice(0, 2) || 'VK').padEnd(2, 'K');
  for (let i = 0; i < 12; i += 1) {
    let cola = '';
    for (let k = 0; k < (i < 8 ? 3 : 4); k += 1) cola += letras[Math.floor(Math.random() * letras.length)];
    const codigo = `${base}${cola}`;
    if (!(await getDoc(doc(db, COL_CODIGOS, codigo))).exists()) return codigo;
  }
  throw new Error('No se pudo generar un código único');
}

export async function nombrarEmbajador({ id, tipo, nombre, creadoPor = '' }) {
  const actual = await getDoc(doc(db, COL_EMBAJADORES, id));
  // Si ya tenía un código corto lo conserva; los códigos largos de antes se cambian por uno corto.
  const previo = actual.exists() ? actual.data().codigo : '';
  const codigo = previo && previo.length <= 6 ? previo : await generarCodigo(nombre);
  const lote = writeBatch(db);
  lote.set(doc(db, COL_EMBAJADORES, id), {
    tipo, nombre: nombre || '', codigo, beneficio: 'anio', activo: true, creadoPor,
    creadoEn: actual.exists() ? actual.data().creadoEn || serverTimestamp() : serverTimestamp(),
  });
  lote.set(doc(db, COL_CODIGOS, codigo), { embajadorId: id, nombre: nombre || '', beneficio: 'anio', activo: true });
  if (previo && previo !== codigo) lote.delete(doc(db, COL_CODIGOS, previo));
  await lote.commit();
  return codigo;
}

export async function quitarEmbajador(id, codigo) {
  const lote = writeBatch(db);
  lote.delete(doc(db, COL_EMBAJADORES, id));
  if (codigo) lote.delete(doc(db, COL_CODIGOS, codigo));
  await lote.commit();
}

// ───────── Registro ─────────
// Devuelve { codigo, embajadorId, nombre, descuento } o null si no existe o está inactivo.
export async function validarCodigoEmbajador(texto) {
  const codigo = normalizarCodigo(texto);
  if (codigo.length < 4) return null;
  try {
    const s = await getDoc(doc(db, COL_CODIGOS, codigo));
    if (!s.exists() || s.data().activo === false) return null;
    return { codigo, embajadorId: s.data().embajadorId, nombre: s.data().nombre || '', descuento: Number(s.data().descuento) || 0 };
  } catch { return null; }
}

// ───────── Año gratis ─────────
const MESES = 12;
const enUnAnio = () => { const d = new Date(); d.setMonth(d.getMonth() + MESES); return d; };
const venceDe = (v) => { if (!v) return null; const d = v?.toDate ? v.toDate() : new Date(v?.seconds ? v.seconds * 1000 : v); return Number.isNaN(d.getTime()) ? null : d; };
export const COLECCION_CUENTA = { establecimiento: 'establecimientos', barberia: 'establecimientos', profesional: 'profesionales', barbero: 'profesionales' };
// ¿Ya tiene una membresía que dura más que el año que se le daría?
export const tieneMasDeUnAnio = (cuenta) => { const v = venceDe(cuenta?.membresiaVence); return Boolean(v && v.getTime() > enUnAnio().getTime() - 86400000 * 7); };

// Activa 1 año gratis (plan Total al establecimiento, VISARKA Pro al profesional).
// `por`: quién lo activa (embajador, jefe o admin). Con `codigo`, la cuenta lo canjea con un código de embajador.
export async function activarAnioGratis({ tipo, id, por, codigo = null, base = db }) {
  const col = COLECCION_CUENTA[tipo];
  if (!col || !id) throw new Error('cuenta-invalida');
  const ref = doc(base, col, id);
  const s = await getDoc(ref);
  if (!s.exists()) throw new Error('cuenta-no-existe');
  if (tieneMasDeUnAnio(s.data())) throw new Error('ya-tiene-anio');
  if (codigo && s.data().membresiaCortesia === 'embajador') throw new Error('ya-canjeo');
  await updateDoc(ref, {
    membresiaPlan: col === 'establecimientos' ? 'total' : 'pro',
    membresiaVence: Timestamp.fromDate(enUnAnio()),
    membresiaCortesia: 'embajador',
    membresiaCortesiaEn: serverTimestamp(),
    membresiaActualizadaEn: serverTimestamp(),
    membresiaActivadaPor: codigo ? codigo.embajadorId : por,
    ...(codigo ? { embajadorCodigo: codigo.codigo, embajadorId: codigo.embajadorId } : {}),
  });
}
export const mensajeErrorAnio = (e) => ({
  'ya-tiene-anio': 'Esa cuenta ya tiene una membresía activa por un año o más.',
  'ya-canjeo': 'Esta cuenta ya usó un código de embajador.',
  'cuenta-no-existe': 'No encontramos esa cuenta.',
}[e?.message] || 'No se pudo activar. Revisa tu conexión e intenta de nuevo.');

// Precio con el descuento del embajador: aplica solo al primer pago de la membresía.
export function precioConEmbajador(usd, cuenta = {}, pagosPrevios = 0) {
  const pct = Number(cuenta?.embajadorDescuento) || 0;
  if (!pct || pagosPrevios > 0 || Number(cuenta?.membresiaPagos) > 0) return { usd, descuento: 0 };
  return { usd: Math.round(usd * (100 - pct)) / 100, descuento: pct };
}
