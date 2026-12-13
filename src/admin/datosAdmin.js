// Datos y cálculos del panel de administración de VISARKA (barberos, barberías, clientes y marketplace).
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../components/firebase';
import { calcularFinanzas, isoFecha } from '../barberias/utilBarberia';
import { unificarBarberos } from '../components/rankingFacturacion';

const COLECCIONES = ['profesionales', 'establecimientos', 'wallet', 'citas', 'clientes', 'marketplace', 'pagosMembresia', 'solicitudesRol'];

// Escucha en tiempo real todas las colecciones que el administrador controla.
export function useDatosAdmin() {
  const [datos, setDatos] = useState(() => Object.fromEntries(COLECCIONES.map((c) => [c, null])));
  const [errores, setErrores] = useState({});
  useEffect(() => {
    const subs = COLECCIONES.map((c) => onSnapshot(collection(db, c),
      (s) => setDatos((d) => ({ ...d, [c]: s.docs.map((x) => ({ id: x.id, ...x.data() })) })),
      (e) => { console.error(c, e); setErrores((x) => ({ ...x, [c]: e.code || 'error' })); setDatos((d) => ({ ...d, [c]: [] })); }));
    return () => subs.forEach((u) => u());
  }, []);
  const cargando = COLECCIONES.some((c) => datos[c] === null);
  return { ...datos, cargando, errores };
}

// ───────── Quincenas ─────────
// Quincena 1: del 1 al 15. Quincena 2: del 16 al último día del mes.
export function quincenaDe(fecha = new Date()) {
  const y = fecha.getFullYear(); const m = fecha.getMonth(); const n = fecha.getDate() <= 15 ? 1 : 2;
  return crearQuincena(y, m, n);
}
export function crearQuincena(y, m, n) {
  const desde = isoFecha(new Date(y, m, n === 1 ? 1 : 16));
  const hasta = isoFecha(n === 1 ? new Date(y, m, 15) : new Date(y, m + 1, 0));
  const mes = new Date(y, m, 1).toLocaleDateString('es-CO', { month: 'long' });
  return { id: `${y}-${String(m + 1).padStart(2, '0')}-Q${n}`, y, m, n, desde, hasta, txt: `${n === 1 ? '1–15' : `16–${hasta.slice(8)}`} ${mes} ${y}`, corto: `Q${n} ${mes.slice(0, 3)}` };
}
export const quincenaAnterior = (q) => (q.n === 2 ? crearQuincena(q.y, q.m, 1) : crearQuincena(q.m === 0 ? q.y - 1 : q.y, q.m === 0 ? 11 : q.m - 1, 2));
export const quincenaSiguiente = (q) => (q.n === 1 ? crearQuincena(q.y, q.m, 2) : crearQuincena(q.m === 11 ? q.y + 1 : q.y, q.m === 11 ? 0 : q.m + 1, 1));
export function ultimasQuincenas(cantidad = 12) {
  const l = [quincenaDe()];
  while (l.length < cantidad) l.push(quincenaAnterior(l[l.length - 1]));
  return l;
}

// Registros de la billetera de cada barbero (con su id unificado).
const registrosDe = (wallet = []) => wallet
  .filter((w) => w.total !== undefined)
  .map((w) => ({ ...w, barberId: w.barberId || w.barberoId || w.profesionalId || '' }));

// Facturación por barbero en un rango [desde, hasta] (fechas ISO).
// Usa el mismo reconocimiento de barberos que el ranking del panel de barberos (mismos números).
export function facturacion({ profesionales = [], citas = [], wallet = [] }, rango) {
  const u = unificarBarberos({ profesionales, citas, wallet });
  return calcularFinanzas({ citas: u.citas, registros: u.registros, gastos: [], equipo: profesionales, rango });
}

// Totales por día de un barbero en un rango (para su gráfico de quincena).
export function diasDeBarbero({ citas = [], wallet = [] }, barberoId, q) {
  const r = calcularFinanzas({
    citas: citas.filter((c) => (c.barberoId || c.profesionalId || c.barberId) === barberoId),
    registros: registrosDe(wallet).filter((w) => w.barberId === barberoId),
    gastos: [], equipo: [], rango: [q.desde, q.hasta],
  });
  const dias = [];
  for (let d = Number(q.desde.slice(8)); d <= Number(q.hasta.slice(8)); d += 1) {
    const iso = `${q.desde.slice(0, 8)}${String(d).padStart(2, '0')}`;
    dias.push({ dia: d, iso, valor: r.porDia[iso] || 0 });
  }
  return { ...r, dias };
}

// ───────── Acciones del administrador ─────────
export const cambiarHabilitacion = async (coleccion, id, inhabilitar, motivo = '') => {
  await updateDoc(doc(db, coleccion, id), inhabilitar
    ? { inhabilitado: true, motivoInhabilitado: motivo.trim().slice(0, 200), inhabilitadoEn: serverTimestamp() }
    : { inhabilitado: false, motivoInhabilitado: '', inhabilitadoEn: null });
  // Un barbero inhabilitado deja de recibir domicilios de inmediato.
  if (inhabilitar && coleccion === 'profesionales') {
    await updateDoc(doc(db, 'profesionales', id), { activodomicilios: false }).catch(() => {});
    await deleteDoc(doc(db, 'profesionalesactivos', id)).catch(() => {});
  }
};
export const ocultarProducto = (id, activo) => updateDoc(doc(db, 'marketplace', id), { activo });
export const eliminarProducto = (id) => deleteDoc(doc(db, 'marketplace', id));

// ───────── Utilidades ─────────
export const nombreDe = (p = {}) => [p.nombre || p.nombreCompleto, p.apellido].filter(Boolean).join(' ') || p.email?.split('@')[0] || 'Sin nombre';
export const normalizar = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function fechaRegistro(x = {}) {
  const v = x.fechaRegistro || x.createdAt || x.creadoEn || x.fechaCreacion;
  if (!v) return null;
  const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
export const compacto = (n = 0) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace('.0', '')}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}k` : `$${Math.round(n)}`);
