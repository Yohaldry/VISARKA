// Equipo VISARKA: embajadores (código de descuento para nuevas cuentas) y jefes de operación.
// Solo el administrador nombra o quita; cada persona puede leer su propio nombramiento.
import { useEffect, useState } from 'react';
import { deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '../components/firebase';

export const COL_JEFES = 'jefesOperacion';
export const COL_EMBAJADORES = 'embajadores';
export const COL_CODIGOS = 'codigosEmbajador';
export const DESCUENTO_EMBAJADOR = 20; // % por defecto en la primera membresía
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

// Código legible y único: VK-NOMBRE-XX9
export async function generarCodigo(nombre) {
  const base = (limpiar(nombre).slice(0, 8) || 'SOCIO');
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 8; i += 1) {
    let cola = '';
    for (let k = 0; k < 3; k += 1) cola += letras[Math.floor(Math.random() * letras.length)];
    const codigo = `VK-${base}-${cola}`;
    if (!(await getDoc(doc(db, COL_CODIGOS, codigo))).exists()) return codigo;
  }
  throw new Error('No se pudo generar un código único');
}

export async function nombrarEmbajador({ id, tipo, nombre, descuento = DESCUENTO_EMBAJADOR }) {
  const actual = await getDoc(doc(db, COL_EMBAJADORES, id));
  const codigo = actual.exists() && actual.data().codigo ? actual.data().codigo : await generarCodigo(nombre);
  const pct = Math.max(1, Math.min(100, Math.round(Number(descuento) || DESCUENTO_EMBAJADOR)));
  const lote = writeBatch(db);
  lote.set(doc(db, COL_EMBAJADORES, id), { tipo, nombre: nombre || '', codigo, descuento: pct, activo: true, creadoEn: actual.exists() ? actual.data().creadoEn || serverTimestamp() : serverTimestamp() });
  lote.set(doc(db, COL_CODIGOS, codigo), { embajadorId: id, nombre: nombre || '', descuento: pct, activo: true });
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
    return { codigo, embajadorId: s.data().embajadorId, nombre: s.data().nombre || '', descuento: Number(s.data().descuento) || DESCUENTO_EMBAJADOR };
  } catch { return null; }
}

// Precio con el descuento del embajador: aplica solo al primer pago de la membresía.
export function precioConEmbajador(usd, cuenta = {}, pagosPrevios = 0) {
  const pct = Number(cuenta?.embajadorDescuento) || 0;
  if (!pct || pagosPrevios > 0 || Number(cuenta?.membresiaPagos) > 0) return { usd, descuento: 0 };
  return { usd: Math.round(usd * (100 - pct)) / 100, descuento: pct };
}
