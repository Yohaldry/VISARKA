// Cuentas de administradora de un local: el dueño invita, la administradora acepta con el código
// y entra al panel de esa sede con los permisos que el dueño le dio.
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../components/firebase';

export const COL_ADMINISTRADORAS = 'administradorasLocal';
export const COL_INVITACIONES = 'invitacionesAdmin';

// Secciones que el dueño puede habilitar. El Resumen siempre está; Ajustes, Sucursales,
// Membresía, Referidos, Vacantes y Administradoras son solo del dueño.
export const PERMISOS_ADMIN = [
  { id: 'agenda', texto: 'Agenda y citas', ayuda: 'Crear, mover y finalizar citas' },
  { id: 'clientes', texto: 'Clientes', ayuda: 'Sin ver teléfono ni correo' },
  { id: 'domicilios', texto: 'Domicilios', ayuda: 'Solicitudes a domicilio' },
  { id: 'equipo', texto: 'Equipo', ayuda: 'Turnos y profesionales' },
  { id: 'servicios', texto: 'Servicios', ayuda: 'Precios y duración' },
  { id: 'caja', texto: 'Caja y existencia', ayuda: 'Dinero, compras, gastos, productos y stock' },
  { id: 'finanzas', texto: 'Finanzas', ayuda: 'Caja, comisiones y gastos' },
  { id: 'marketplace', texto: 'Marketplace', ayuda: 'Productos publicados' },
];
export const PERMISOS_BASE = ['agenda', 'clientes'];
export const enlaceInvitacion = (codigo) => `https://visarka.com/administradora?codigo=${codigo}`;

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nuevoCodigo = () => Array.from({ length: 10 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('');

// ───────── Dueño ─────────
export function useAdministradoras(duenoUid) {
  const [estado, setEstado] = useState({ cuentas: null, invitaciones: null });
  useEffect(() => {
    if (!duenoUid) return undefined;
    const u1 = onSnapshot(query(collection(db, COL_ADMINISTRADORAS), where('duenoId', '==', duenoUid)),
      (s) => setEstado((e) => ({ ...e, cuentas: s.docs.map((d) => ({ id: d.id, ...d.data() })) })), () => setEstado((e) => ({ ...e, cuentas: [] })));
    const u2 = onSnapshot(query(collection(db, COL_INVITACIONES), where('duenoId', '==', duenoUid)),
      (s) => setEstado((e) => ({ ...e, invitaciones: s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => x.estado === 'pendiente') })), () => setEstado((e) => ({ ...e, invitaciones: [] })));
    return () => { u1(); u2(); };
  }, [duenoUid]);
  return estado;
}

export async function crearInvitacion({ duenoUid, establecimientoId, sedeNombre, nombre, email, permisos }) {
  const codigo = nuevoCodigo();
  await setDoc(doc(db, COL_INVITACIONES, codigo), {
    duenoId: duenoUid, establecimientoId, sedeNombre: sedeNombre || '', nombre: nombre.trim(), email: email.trim().toLowerCase(),
    permisos: permisos.filter((p) => PERMISOS_ADMIN.some((x) => x.id === p)), estado: 'pendiente', creadoEn: serverTimestamp(),
  });
  return codigo;
}
export const anularInvitacion = (codigo) => deleteDoc(doc(db, COL_INVITACIONES, codigo));
export const cambiarPermisos = (uid, permisos) => updateDoc(doc(db, COL_ADMINISTRADORAS, uid), { permisos });
export const pausarAdministradora = (uid, activo) => updateDoc(doc(db, COL_ADMINISTRADORAS, uid), { activo });
export const quitarAdministradora = (uid) => deleteDoc(doc(db, COL_ADMINISTRADORAS, uid));

// ───────── Administradora ─────────
export async function leerInvitacion(codigo) {
  const c = String(codigo || '').trim().toUpperCase();
  if (c.length < 8) return null;
  try {
    const s = await getDoc(doc(db, COL_INVITACIONES, c));
    return s.exists() ? { id: s.id, ...s.data() } : null;
  } catch { return null; }
}

// Con la sesión ya abierta: marca la invitación como usada y crea la cuenta de administradora.
export async function aceptarInvitacion(inv, usuario, nombre) {
  const lote = writeBatch(db);
  lote.update(doc(db, COL_INVITACIONES, inv.id), { estado: 'usada', usadaPor: usuario.uid, usadaEn: serverTimestamp() });
  lote.set(doc(db, COL_ADMINISTRADORAS, usuario.uid), {
    codigo: inv.id, duenoId: inv.duenoId, establecimientoId: inv.establecimientoId, sedeNombre: inv.sedeNombre || '',
    permisos: inv.permisos || [], nombre: (nombre || inv.nombre || '').trim(), email: usuario.email || '', activo: true, creadoEn: serverTimestamp(),
  });
  await lote.commit();
}

export async function leerAdministradora(uid) {
  if (!uid) return null;
  try {
    const s = await getDoc(doc(db, COL_ADMINISTRADORAS, uid));
    return s.exists() ? { id: s.id, ...s.data() } : null;
  } catch { return null; }
}
