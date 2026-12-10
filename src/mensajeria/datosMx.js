// Lecturas y escrituras de Mensajería Express en Firestore.
import { useEffect, useState } from 'react';
import {
  collection, doc, onSnapshot, query, where, orderBy, limit, writeBatch, runTransaction, updateDoc, serverTimestamp, Timestamp, getDoc, getDocs, deleteField, setDoc,
} from 'firebase/firestore';
import { db, crearCuentaAparte } from '../components/firebase';
import { TARIFAS_BASE, ms, codigoAleatorio, numeroGuia, gananciaDomiciliario } from './mx';

export const COL = { pedidos: 'mxPedidos', tiendas: 'mxTiendas', domis: 'mxDomiciliarios', docs: 'mxDocumentos', config: 'mxConfig', reputacion: 'mxReputacion', altas: 'mxAltas' };

const conId = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));

export function useTarifas() {
  const [t, setT] = useState(TARIFAS_BASE);
  useEffect(() => onSnapshot(doc(db, COL.config, 'tarifas'), (d) => setT({ ...TARIFAS_BASE, ...(d.exists() ? d.data() : {}) }), () => {}), []);
  return t;
}

// Escucha una consulta y devuelve [lista|null, error].
export function useConsulta(crear, deps) {
  const [estado, setEstado] = useState({ lista: null, error: null });
  useEffect(() => {
    const q = crear();
    if (!q) { setEstado({ lista: [], error: null }); return undefined; }
    return onSnapshot(q, (s) => setEstado({ lista: conId(s).sort((a, b) => ms(b.creadoEn) - ms(a.creadoEn)), error: null }), (e) => { console.error(e); setEstado({ lista: [], error: e }); });
  }, deps);
  return [estado.lista, estado.error];
}

export const qPedidosTienda = (uid) => query(collection(db, COL.pedidos), where('tiendaId', '==', uid), limit(400));
export const qPedidosDomi = (uid) => query(collection(db, COL.pedidos), where('domiciliarioId', '==', uid), limit(400));
export const qOfertas = () => query(collection(db, COL.pedidos), where('estado', '==', 'buscando'));
export const qPedidosAdmin = (dias = 30) => query(collection(db, COL.pedidos), where('creadoEn', '>=', Timestamp.fromMillis(Date.now() - dias * 86400000)), orderBy('creadoEn', 'desc'), limit(800));
export const qTiendas = () => query(collection(db, COL.tiendas));
export const qDomis = () => query(collection(db, COL.domis));
export const qAltas = () => query(collection(db, COL.altas));

// VISARKA crea la cuenta de un domiciliario (contraseña: su celular). Al iniciar sesión, él
// completa su registro con el nombre y el celular ya puestos.
export async function crearAltaDomi({ nombre, telefono, email }) {
  const uid = await crearCuentaAparte(email, telefono);
  await setDoc(doc(db, COL.altas, uid), { rol: 'domiciliario', nombre, telefono, email, creadoEn: serverTimestamp() });
  return uid;
}
export const leerAlta = async (uid) => { const d = await getDoc(doc(db, COL.altas, uid)); return d.exists() ? d.data() : null; };

// ───────── Tienda ─────────
export async function crearPedido({ tienda, uid, envio, tarifas }) {
  const ref = doc(collection(db, COL.pedidos));
  const lote = writeBatch(db);
  const codigo = codigoAleatorio();
  lote.set(ref, {
    guia: numeroGuia(),
    tiendaId: uid,
    tiendaNombre: tienda.nombreComercial,
    tiendaTelefono: tienda.telefono || '',
    tiendaDireccion: tienda.direccion || '',
    tiendaIndicaciones: tienda.indicaciones || '',
    tiendaZona: tienda.zona || '',
    ciudad: tienda.ciudad || 'Bogotá D.C.',
    origen: tienda.coords,
    destino: envio.destino,
    destinoExacto: !!envio.destinoExacto,
    destinoZona: envio.zona,
    destinoBarrio: envio.barrio || '',
    tamano: envio.tamano,
    descripcion: envio.descripcion || '',
    // El cliente paga a VISARKA (nunca al domiciliario): producto + domicilio si lo paga él.
    recaudo: Number(envio.recaudo) || 0,
    domicilioPaga: envio.domicilioPaga === 'tienda' ? 'tienda' : 'cliente',
    totalCliente: (Number(envio.recaudo) || 0) + (envio.domicilioPaga === 'tienda' ? 0 : envio.tarifa),
    pagoTienda: (Number(envio.recaudo) || 0) - (envio.domicilioPaga === 'tienda' ? envio.tarifa : 0),
    pagoCliente: (Number(envio.recaudo) || 0) + (envio.domicilioPaga === 'tienda' ? 0 : envio.tarifa) > 0 ? 'pendiente' : 'no_aplica',
    valorDeclarado: Number(envio.valorDeclarado) || 0,
    distanciaKm: Number(envio.km.toFixed(2)),
    tarifa: envio.tarifa,
    ganancia: gananciaDomiciliario(envio.km, tarifas),
    estado: 'pendiente',
    domiciliarioId: null,
    loteId: null,
    creadoEn: serverTimestamp(),
    historial: [{ estado: 'pendiente', en: Date.now(), por: 'tienda' }],
  });
  lote.set(doc(db, COL.pedidos, ref.id, 'privado', 'cliente'), {
    tiendaId: uid,
    nombre: envio.clienteNombre.trim(),
    telefono: envio.clienteTelefono,
    direccion: envio.direccion.trim(),
    indicaciones: envio.indicaciones?.trim() || '',
  });
  lote.set(doc(db, COL.pedidos, ref.id, 'privado', 'codigo'), { tiendaId: uid, codigo });
  await lote.commit();
  return { id: ref.id, codigo };
}

export const cancelarPedidoTienda = (id) => updateDoc(doc(db, COL.pedidos, id), { estado: 'cancelado', canceladoEn: serverTimestamp(), canceladoPor: 'tienda' });
// La tienda califica al domiciliario (estrellas y comentario). En la misma transacción
// suma la calificación a la reputación pública del domiciliario (firestore.rules lo verifica).
export async function calificarPedido(pedido, estrellas, comentario = '') {
  const ref = doc(db, COL.pedidos, pedido.id);
  const rep = doc(db, COL.reputacion, pedido.domiciliarioId);
  const texto = String(comentario || '').trim().slice(0, 500);
  await runTransaction(db, async (tx) => {
    const r = await tx.get(rep);
    tx.update(ref, { calificacion: estrellas, ...(texto ? { comentarioCalificacion: texto } : {}) });
    if (r.exists()) {
      tx.update(rep, { suma: (r.data().suma || 0) + estrellas, calificaciones: (r.data().calificaciones || 0) + 1, ultimaCalif: pedido.id });
    } else {
      tx.set(rep, { finalizados: 0, suma: estrellas, calificaciones: 1, ultimaCalif: pedido.id });
    }
  });
}

// Reputación pública de un domiciliario: { finalizados, suma, calificaciones }.
export function useReputacion(uid) {
  const [r, setR] = useState(null);
  useEffect(() => {
    if (!uid) { setR(null); return undefined; }
    return onSnapshot(doc(db, COL.reputacion, uid), (d) => setR(d.exists() ? d.data() : { finalizados: 0, suma: 0, calificaciones: 0 }), () => setR(null));
  }, [uid]);
  return r;
}
export const leerPrivado = async (id, cual) => { const d = await getDoc(doc(db, COL.pedidos, id, 'privado', cual)); return d.exists() ? d.data() : null; };

// ───────── Domiciliario ─────────
const datosDomi = (uid, domi) => ({
  domiciliarioId: uid,
  domiciliarioNombre: domi.nombre || '',
  domiciliarioTelefono: domi.telefono || '',
  domiciliarioFoto: domi.foto || '',
  domiciliarioPlaca: domi.placa || '',
  domiciliarioVehiculo: domi.vehiculo || 'moto',
});

// Acepta uno o varios pedidos (ruta agrupada) de una sola vez: si otro domiciliario
// alcanzó a tomar alguno, no se acepta ninguno.
export async function aceptarPedidos(ids, uid, domi) {
  await runTransaction(db, async (tx) => {
    const refs = ids.map((id) => doc(db, COL.pedidos, id));
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    for (const s of snaps) {
      if (!s.exists() || s.data().estado !== 'buscando' || s.data().domiciliarioId) throw new Error('tomado');
    }
    refs.forEach((r) => tx.update(r, { ...datosDomi(uid, domi), estado: 'asignado', aceptadoEn: serverTimestamp() }));
  });
}

export const avanzarPedido = (id, estado, extra = {}) => {
  const campo = { en_tienda: 'enTiendaEn', recogido: 'recogidoEn', entregado: 'entregadoEn' }[estado];
  return updateDoc(doc(db, COL.pedidos, id), { estado, ...(campo ? { [campo]: serverTimestamp() } : {}), ...extra });
};

// Entrega el pedido y suma 1 a los servicios finalizados del domiciliario, todo junto.
// Entrega: la foto del lugar de entrega queda privada (la ven la tienda y VISARKA) y el
// código del cliente se valida en las reglas.
export async function entregarPedido(id, uid, { foto, recibio = '', tiendaId, ...extra } = {}) {
  const ref = doc(db, COL.pedidos, id);
  const rep = doc(db, COL.reputacion, uid);
  await runTransaction(db, async (tx) => {
    const r = await tx.get(rep);
    tx.set(doc(db, COL.pedidos, id, 'privado', 'evidencia'), { tiendaId, domiciliarioId: uid, foto, recibio, subidoEn: serverTimestamp() });
    tx.update(ref, { estado: 'entregado', entregadoEn: serverTimestamp(), ...extra });
    if (r.exists()) tx.update(rep, { finalizados: (r.data().finalizados || 0) + 1, ultimaEntrega: id });
    else tx.set(rep, { finalizados: 1, suma: 0, calificaciones: 0, ultimaEntrega: id });
  });
}

export const liberarPedido = (id) => updateDoc(doc(db, COL.pedidos, id), {
  estado: 'buscando', domiciliarioId: null, domiciliarioNombre: deleteField(), domiciliarioTelefono: deleteField(), domiciliarioFoto: deleteField(),
  domiciliarioPlaca: deleteField(), domiciliarioVehiculo: deleteField(), aceptadoEn: deleteField(), posDomi: deleteField(), loteId: null,
});

export const actualizarDomi = (uid, datos) => updateDoc(doc(db, COL.domis, uid), { ...datos, actualizadoEn: serverTimestamp() });
export const posicionEnPedido = (id, pos) => updateDoc(doc(db, COL.pedidos, id), { posDomi: pos });

// ───────── Administrador ─────────
export const aprobarPedido = (id, loteId = null) => updateDoc(doc(db, COL.pedidos, id), { estado: 'buscando', aprobadoEn: serverTimestamp(), loteId, motivo: '' });
export const fijarLote = (id, loteId) => updateDoc(doc(db, COL.pedidos, id), { loteId });
export const rechazarPedido = (id, motivo) => updateDoc(doc(db, COL.pedidos, id), { estado: 'rechazado', motivo, rechazadoEn: serverTimestamp() });
export const cancelarPedidoAdmin = (id, motivo) => updateDoc(doc(db, COL.pedidos, id), { estado: 'cancelado', motivo, canceladoEn: serverTimestamp(), canceladoPor: 'visarka' });
export const asignarDirecto = (id, uid, domi) => updateDoc(doc(db, COL.pedidos, id), { ...datosDomi(uid, domi), estado: 'asignado', aceptadoEn: serverTimestamp(), asignadoPorVisarka: true, aprobadoEn: serverTimestamp() });
export const cambiarEstadoCuenta = (col, uid, estado, motivo = '') => updateDoc(doc(db, col, uid), { estado, motivoEstado: motivo, revisadoEn: serverTimestamp() });
export const guardarTarifas = async (t) => {
  const { setDoc } = await import('firebase/firestore');
  return setDoc(doc(db, COL.config, 'tarifas'), t, { merge: true });
};
// Recalcula la reputación de todos los domiciliarios a partir de los pedidos entregados
// (sirve para contar las entregas hechas antes de existir la reputación).
export async function recalcularReputaciones() {
  const snap = await getDocs(query(collection(db, COL.pedidos), where('estado', '==', 'entregado')));
  const por = {};
  snap.forEach((d) => {
    const p = d.data();
    if (!p.domiciliarioId) return;
    const r = (por[p.domiciliarioId] ||= { finalizados: 0, suma: 0, calificaciones: 0 });
    r.finalizados += 1;
    if (Number.isInteger(p.calificacion)) { r.suma += p.calificacion; r.calificaciones += 1; }
  });
  const ids = Object.keys(por);
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => lote.set(doc(db, COL.reputacion, id), { ...por[id], recalculadoEn: serverTimestamp() }));
    await lote.commit();
  }
  return { domiciliarios: ids.length, entregas: snap.size };
}
export const leerDocumentos = async (uid, rol) => { const d = await getDoc(doc(db, COL.docs, `${uid}_${rol}`)); return d.exists() ? d.data() : null; };
