// Programa de referidos de VISARKA: quien invita a un establecimiento o a un profesional gana el
// 10 % de cada membresía que su referido pague. Las ganancias se retiran desde US$10.
import {
  addDoc, collection, doc, getDoc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { auth, authCliente, db } from '../components/firebase';
import { correoRetiro } from '../components/correos';

export const PORCENTAJE_REFERIDO = 10;
export const RETIRO_MINIMO = 10;
export const COL_COMISIONES = 'comisionesReferidos';
export const COL_RETIROS = 'retirosReferidos';

export const TIPOS_REFERIDO = {
  establecimiento: {
    nombre: 'Establecimiento', ejemplos: 'barberías, peluquerías, salones de uñas y centros de estética',
    mensaje: (quien, url) => `¡Hola! Soy ${quien}. Te invito a registrar tu establecimiento en VISARKA, el sistema para barberías, peluquerías, salones de uñas y centros de estética: agenda en línea con link y QR, tu equipo, clientes, finanzas, inventario y Marketplace. Tu primera membresía cubre 2 meses. Regístralo aquí: ${url}`,
  },
  profesional: {
    nombre: 'Profesional', ejemplos: 'barberos, estilistas, manicuristas y esteticistas',
    mensaje: (quien, url) => `¡Hola! Soy ${quien}. Te invito a crear tu panel de profesional en VISARKA: lleva tus finanzas y tu agenda, comparte tu link de reservas, recibe servicios a domicilio y postúlate a vacantes. Es gratis empezar. Regístrate aquí: ${url}`,
  },
};

// El link lleva el uid de quien invita y el tipo de cuenta que se va a crear.
export const linkReferido = (uid, tipo) =>
  `https://visarka.com/login?register=true&tipo=${tipo === 'establecimiento' ? 'establecimiento' : 'barbero'}&ref=${encodeURIComponent(uid)}`;

const aFecha = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
export const usdTxt = (n) => `US$${(Math.round(Number(n || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fechaCorta = (v) => { const f = aFecha(v); return f ? f.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

// ───────── Lo que ve quien refiere ─────────
export function useBilleteraReferidos(uid) {
  const [comisiones, setComisiones] = useState(null);
  const [retiros, setRetiros] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    const a = onSnapshot(query(collection(db, COL_COMISIONES), where('beneficiarioId', '==', uid)),
      (s) => setComisiones(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (aFecha(y.creadoEn) || 0) - (aFecha(x.creadoEn) || 0))), () => setComisiones([]));
    const b = onSnapshot(query(collection(db, COL_RETIROS), where('beneficiarioId', '==', uid)),
      (s) => setRetiros(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (aFecha(y.creadoEn) || 0) - (aFecha(x.creadoEn) || 0))), () => setRetiros([]));
    return () => { a(); b(); };
  }, [uid]);
  const ganado = (comisiones || []).reduce((t, c) => t + Number(c.usd || 0), 0);
  const pagado = (retiros || []).filter((r) => r.estado === 'pagado').reduce((t, r) => t + Number(r.usd || 0), 0);
  const enProceso = (retiros || []).filter((r) => r.estado === 'pendiente').reduce((t, r) => t + Number(r.usd || 0), 0);
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  const esteMes = (comisiones || []).filter((c) => (aFecha(c.creadoEn) || 0) >= inicioMes).reduce((t, c) => t + Number(c.usd || 0), 0);
  const saldo = Math.max(0, Math.round((ganado - pagado - enProceso) * 100) / 100);
  return { comisiones, retiros, ganado, pagado, enProceso, esteMes, saldo, cargando: comisiones === null || retiros === null };
}

// Establecimientos y profesionales que se registraron con su link.
export function useMisReferidos(uid, correo) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    const claves = [uid, correo].filter(Boolean);
    const partes = {};
    const unir = () => setLista(Object.values(partes).flat());
    const subs = [];
    for (const col of ['establecimientos', 'profesionales']) {
      for (const k of claves) {
        subs.push(onSnapshot(query(collection(db, col), where('ref', '==', k)), (s) => {
          partes[`${col}|${k}`] = s.docs.filter((d) => d.id !== uid).map((d) => ({ id: d.id, tipo: col === 'establecimientos' ? 'establecimiento' : 'profesional', ...d.data() }));
          unir();
        }, () => {}));
      }
    }
    return () => subs.forEach((f) => f());
  }, [uid, correo]);
  const vistos = new Set();
  return lista.filter((r) => { const k = `${r.tipo}|${r.id}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
}

export async function solicitarRetiro({ uid, nombre, usd, metodo, cuenta, titular }) {
  const r = await addDoc(collection(db, COL_RETIROS), {
    beneficiarioId: uid, nombre: nombre || '', usd: Math.round(Number(usd) * 100) / 100,
    metodo: String(metodo || '').slice(0, 40), cuenta: String(cuenta || '').slice(0, 120), titular: String(titular || '').slice(0, 80),
    estado: 'pendiente', creadoEn: serverTimestamp(),
  });
  correoRetiro({ email: auth.currentUser?.email || authCliente.currentUser?.email, nombre, monto: usdTxt(usd), metodo });
  return r;
}

// Correo de una cuenta (profesional o establecimiento) para avisarle.
async function correoDeCuenta(uid) {
  for (const col of ['profesionales', 'establecimientos']) {
    const s = await getDoc(doc(db, col, uid)).catch(() => null);
    if (s?.exists()) { const d = s.data(); return { email: d.email || d.correo || '', nombre: d.nombre || '' }; }
  }
  return { email: '', nombre: '' };
}

// ───────── Admin ─────────
// Quién refirió a esta cuenta: el campo "ref" guarda el uid de quien invitó (o su correo, en cuentas antiguas).
async function resolverPadrino(ref, propio) {
  const r = String(ref || '').trim();
  if (!r || r === propio) return null;
  if (r.includes('@')) {
    for (const campo of ['email', 'correo']) {
      const s = await getDocs(query(collection(db, 'profesionales'), where(campo, '==', r), limit(1))).catch(() => null);
      if (s && !s.empty) return s.docs[0].id === propio ? null : { id: s.docs[0].id, nombre: s.docs[0].data().nombre || r };
    }
    const s = await getDocs(query(collection(db, 'establecimientos'), where('email', '==', r), limit(1))).catch(() => null);
    if (s && !s.empty) return s.docs[0].id === propio ? null : { id: s.docs[0].id, nombre: s.docs[0].data().nombre || r };
    return null;
  }
  for (const col of ['profesionales', 'establecimientos', 'clientes']) {
    const d = await getDoc(doc(db, col, r)).catch(() => null);
    if (d?.exists()) return { id: r, nombre: [d.data().nombre, d.data().apellido].filter(Boolean).join(' ') || 'Referidor' };
  }
  return null;
}

// Al aprobar un pago de membresía: 10 % para quien refirió al que pagó (una sola vez por pago).
export async function registrarComision(pago) {
  const tipo = pago.profesionalId ? 'profesional' : 'establecimiento';
  const pagadorId = pago.profesionalId || pago.establecimientoId;
  if (!pagadorId || !(Number(pago.usd) > 0)) return null;
  const perfil = await getDoc(doc(db, tipo === 'profesional' ? 'profesionales' : 'establecimientos', pagadorId)).catch(() => null);
  const padrino = await resolverPadrino(perfil?.exists() ? perfil.data().ref : '', pagadorId);
  if (!padrino) return null;
  const usd = Math.round(Number(pago.usd) * PORCENTAJE_REFERIDO) / 100;
  await setDoc(doc(db, COL_COMISIONES, pago.id), {
    beneficiarioId: padrino.id, pagoId: pago.id, referidoId: pagadorId, referidoNombre: pago.nombre || perfil?.data()?.nombre || '',
    tipoReferido: tipo, plan: pago.plan || '', usdPago: Number(pago.usd), porcentaje: PORCENTAJE_REFERIDO, usd, creadoEn: serverTimestamp(),
  });
  return { ...padrino, usd };
}

export function useRetirosAdmin(activo = true) {
  const [lista, setLista] = useState(null);
  useEffect(() => (!activo ? undefined : onSnapshot(collection(db, COL_RETIROS),
    (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (aFecha(y.creadoEn) || 0) - (aFecha(x.creadoEn) || 0))), () => setLista([]))), [activo]);
  return lista;
}
export function useComisionesAdmin() {
  const [lista, setLista] = useState(null);
  useEffect(() => onSnapshot(collection(db, COL_COMISIONES), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([])), []);
  return lista;
}
export async function marcarRetiroPagado(id, comprobante, nota) {
  await updateDoc(doc(db, COL_RETIROS, id), { estado: 'pagado', comprobante, nota: nota || '', pagadoEn: serverTimestamp() });
  try {
    const r = (await getDoc(doc(db, COL_RETIROS, id))).data() || {};
    const c = await correoDeCuenta(r.beneficiarioId);
    correoRetiro({ email: c.email, nombre: c.nombre || r.nombre, monto: usdTxt(r.usd), metodo: r.metodo, pagado: true });
  } catch { /* el correo es opcional */ }
}
export const rechazarRetiro = (id, nota) => updateDoc(doc(db, COL_RETIROS, id), { estado: 'rechazado', nota: nota || '', revisadoEn: serverTimestamp() });
