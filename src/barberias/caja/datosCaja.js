// Datos de la Caja en Firestore: configuración, compras, traslados/entradas/retiros/préstamos,
// asignaciones de cobros, cierres y gastos (los gastos viven en «egresos», igual que en Finanzas).
// Todo se escribe con escrituras locales: funciona sin conexión y se sube solo al volver.
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../../components/firebase';
import { addDoc, deleteDoc, local, setDoc, updateDoc } from '../../components/escrituraLocal';
import { metodoDe } from '../metodosPago';
import { escucharExistencias, escucharMovimientos, escucharPedidos, registrarMovimientos } from '../existencia/datosExistencia';
import { configCompleta, norm, num, totalCompra } from './finanzasCaja';

export const COL_CAJA = 'cajaMovimientos';
export const COL_CONFIG = 'cajaConfig';
const ahora = () => new Date().toISOString();

/** Todo lo que necesita la Caja, en tiempo real. */
export function useCaja(uid, establecimiento) {
  const [cfg, setCfg] = useState(null);
  const [docs, setDocs] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [productos, setProductos] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    const fallo = (e) => console.warn('Caja', e?.code || e);
    const subs = [
      onSnapshot(doc(db, COL_CONFIG, uid), (s) => setCfg(s.exists() ? s.data() : {}), (e) => { fallo(e); setCfg({}); }),
      onSnapshot(query(collection(db, COL_CAJA), where('establecimientoId', '==', uid), limit(3000)),
        (s) => setDocs(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { fallo(e); setDocs([]); }),
      escucharMovimientos(db, uid, setMovimientos, fallo),
      escucharPedidos(db, uid, setPedidos, fallo),
      escucharExistencias(db, uid, setProductos, fallo),
    ];
    return () => subs.forEach((u) => u());
  }, [uid]);

  const pais = establecimiento?.pais;
  const config = useMemo(() => configCompleta(cfg || {}, establecimiento || {}, (m) => metodoDe(pais, m.tipo)?.nombre || m.tipo), [cfg, establecimiento, pais]);
  const grupos = useMemo(() => {
    const lista = (docs || []).filter((d) => !d.anulado);
    return {
      compras: lista.filter((d) => d.tipo === 'compra').sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creadoEn).localeCompare(String(a.creadoEn))),
      ajustes: lista.filter((d) => !['compra', 'asignacion', 'cierre'].includes(d.tipo)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creadoEn).localeCompare(String(a.creadoEn))),
      cierres: lista.filter((d) => d.tipo === 'cierre').sort((a, b) => String(b.creadoEn).localeCompare(String(a.creadoEn))),
      asignaciones: new Map(lista.filter((d) => d.tipo === 'asignacion').map((d) => [d.refId, d])),
    };
  }, [docs]);
  return { cargando: cfg === null || docs === null, config, cfgGuardada: cfg || {}, movimientos, pedidos, productos, ...grupos };
}

/** La cuenta que corresponde al método que eligió el cliente en un pedido del link (por nombre). */
export function cuentaPorNombre(cuentas, metodo) {
  const m = norm(metodo);
  if (!m) return '';
  return cuentas.find((c) => c === m) || cuentas.find((c) => m.includes(c) || c.includes(m)) || '';
}

export const guardarConfig = (uid, cambios) => setDoc(doc(db, COL_CONFIG, uid), { ...cambios, actualizadoEn: ahora() }, { merge: true });

/** Abrir la caja: fecha de inicio, cuentas y lo que hay hoy en cada una. */
export async function abrirCaja(uid, { inicio, cuentas, mapaMetodos, bolsillos, saldos }) {
  const lote = writeBatch(db);
  lote.set(doc(db, COL_CONFIG, uid), {
    inicio, cuentas, mapaMetodos, bolsillos, historialBolsillos: [{ desde: '0000-00-00', bolsillos }], abiertaEn: ahora(), actualizadoEn: ahora(),
  }, { merge: true });
  for (const [cuenta, valor] of Object.entries(saldos || {})) {
    if (!(num(valor) > 0)) continue;
    lote.set(doc(collection(db, COL_CAJA)), {
      establecimientoId: uid, tipo: 'saldo_inicial', cuenta: norm(cuenta), valor: Math.round(num(valor)), concepto: 'Saldo con el que se abrió la caja', fecha: inicio, creadoEn: ahora(),
    });
  }
  await local(lote.commit());
}

export const crearAjuste = (uid, datos) => addDoc(collection(db, COL_CAJA), { ...datos, establecimientoId: uid, valor: Math.round(num(datos.valor)), creadoEn: ahora() });
export const anularDoc = (d, motivo = '') => updateDoc(doc(db, COL_CAJA, d.id), { anulado: true, motivoAnulado: String(motivo).slice(0, 160), anuladoEn: ahora() });

/** Corregir en qué cuenta(s) entró el dinero de un servicio o venta. pagos: [{ cuenta, valor }] */
export const asignarPagos = (uid, entradaId, pagos) => setDoc(doc(db, COL_CAJA, `asig_${uid}_${entradaId}`.slice(0, 1400)), {
  establecimientoId: uid, tipo: 'asignacion', refId: entradaId, pagos: pagos.map((p) => ({ cuenta: norm(p.cuenta), valor: Math.round(num(p.valor)) })), actualizadoEn: ahora(),
});

/* ─────────── Gastos (colección «egresos», la misma de Finanzas) ─────────── */

export function guardarGasto(uid, g, existente) {
  const datos = {
    establecimientoId: uid, categoria: g.categoria, concepto: String(g.concepto || '').trim().slice(0, 120), monto: Math.round(num(g.monto)), fecha: g.fecha,
    cuenta: norm(g.cuenta), bolsillo: norm(g.bolsillo), tipo: 'gasto_establecimiento',
    ...(g.barberoId ? { barberoId: g.barberoId, barberoNombre: g.barberoNombre || '' } : {}),
  };
  if (existente) return updateDoc(doc(db, 'egresos', existente.id), { ...datos, actualizadoEn: ahora() });
  return addDoc(collection(db, 'egresos'), { ...datos, createdAt: ahora() });
}
export const eliminarGasto = (g) => deleteDoc(doc(db, 'egresos', g.id));

/* ─────────── Compras: una factura con varios productos ─────────── */

// items: [{ productoId?, nombre, cantidad, costo }] — los que tienen productoId entran a la existencia.
export async function guardarCompra(uid, c, productos, existente) {
  const items = c.items.map((i) => ({
    productoId: i.productoId || '', nombre: String(i.nombre || '').slice(0, 80), cantidad: Math.round(num(i.cantidad)), costo: Math.round(num(i.costo)),
    cargado: Boolean(i.cargado),
  })).filter((i) => i.cantidad > 0 && i.nombre);
  const datos = {
    establecimientoId: uid, tipo: 'compra', proveedor: String(c.proveedor || '').trim().slice(0, 80), factura: String(c.factura || '').trim().slice(0, 40),
    fecha: c.fecha, cuenta: norm(c.cuenta), bolsillo: norm(c.bolsillo), nota: String(c.nota || '').slice(0, 200), items,
    total: items.reduce((s, i) => s + i.cantidad * i.costo, 0), estado: existente?.estado === 'RECIBIDO' ? 'RECIBIDO' : 'PENDIENTE',
  };
  let ref;
  if (existente) { ref = doc(db, COL_CAJA, existente.id); await updateDoc(ref, { ...datos, actualizadoEn: ahora() }); } else {
    ref = await addDoc(collection(db, COL_CAJA), { ...datos, creadoEn: ahora() });
  }
  if (c.recibida && datos.estado !== 'RECIBIDO') await recibirCompra(uid, { ...datos, id: ref.id }, productos);
  return ref.id;
}

/** La mercancía llegó: suma el stock de cada producto (queda en los movimientos) y actualiza su costo. */
export async function recibirCompra(uid, compra, productos) {
  const porId = new Map(productos.map((p) => [p.id, p]));
  const lineas = compra.items.filter((i) => i.productoId && !i.cargado && porId.get(i.productoId) && num(i.cantidad) > 0)
    .map((i) => ({ producto: porId.get(i.productoId), cantidad: i.cantidad, costo: num(i.costo) || undefined }));
  if (lineas.length) {
    await registrarMovimientos(db, uid, 'compra', lineas, {
      ref: `caja:${compra.id}`, proveedor: compra.proveedor || '', motivo: `Compra${compra.factura ? ` · factura ${compra.factura}` : ''} (Caja)`,
    });
  }
  const items = compra.items.map((i) => ({ ...i, cargado: i.cargado || Boolean(i.productoId && porId.get(i.productoId)) }));
  await updateDoc(doc(db, COL_CAJA, compra.id), { estado: 'RECIBIDO', items, recibidaEn: ahora() });
}

/** Cancelar una compra: el dinero vuelve a la cuenta y, si ya había entrado, se descuenta el stock. */
export async function cancelarCompra(uid, compra, productos, motivo) {
  const porId = new Map(productos.map((p) => [p.id, p]));
  const lineas = compra.items.filter((i) => i.productoId && i.cargado && porId.get(i.productoId))
    .map((i) => ({ producto: porId.get(i.productoId), cantidad: Math.min(num(i.cantidad), Math.max(0, Number(porId.get(i.productoId).stock) || 0)) }))
    .filter((l) => l.cantidad > 0);
  if (lineas.length) await registrarMovimientos(db, uid, 'descargo', lineas, { ref: `caja:${compra.id}`, motivo: `Compra cancelada${motivo ? ` · ${motivo}` : ''}` });
  await updateDoc(doc(db, COL_CAJA, compra.id), { estado: 'CANCELADO', motivoCancelado: String(motivo || '').slice(0, 160), canceladaEn: ahora() });
}

export { totalCompra };

/* ─────────── Cierre de caja ─────────── */

// conteos: [{ cuenta, sistema, contado }] — cada diferencia queda como «ajuste de cierre».
export async function cerrarCaja(uid, { fecha, conteos, nota, responsable }) {
  const lote = writeBatch(db);
  const filas = conteos.map((c) => ({ cuenta: norm(c.cuenta), sistema: Math.round(c.sistema), contado: Math.round(num(c.contado)), diferencia: Math.round(num(c.contado) - c.sistema) }));
  const cierre = doc(collection(db, COL_CAJA));
  lote.set(cierre, {
    establecimientoId: uid, tipo: 'cierre', fecha, conteos: filas, nota: String(nota || '').slice(0, 200), responsable: String(responsable || '').slice(0, 80),
    faltante: filas.filter((f) => f.diferencia < 0).reduce((s, f) => s - f.diferencia, 0),
    sobrante: filas.filter((f) => f.diferencia > 0).reduce((s, f) => s + f.diferencia, 0), creadoEn: ahora(),
  });
  for (const f of filas) {
    if (!f.diferencia) continue;
    lote.set(doc(collection(db, COL_CAJA)), {
      establecimientoId: uid, tipo: 'ajuste_cierre', cuenta: f.cuenta, valor: f.diferencia, fecha, cierreId: cierre.id,
      concepto: f.diferencia < 0 ? 'Faltante en el cierre de caja' : 'Sobrante en el cierre de caja', creadoEn: ahora(),
    });
  }
  await local(lote.commit());
  return filas;
}
