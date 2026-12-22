// Existencia del establecimiento: productos, movimientos de stock, conteos de inventario y ventas por el link.
// Cada cambio de stock va en un lote (writeBatch) con increment(), así funciona también sin conexión
// y nunca se pisan dos cambios hechos al mismo tiempo.
import {
  collection, doc, getDoc, increment, limit, onSnapshot, query, where, writeBatch,
} from 'firebase/firestore';
import { local, setDoc } from '../../components/escrituraLocal';

export const COL_EXISTENCIAS = 'existencias';
export const COL_MOVIMIENTOS = 'movimientosExistencia';
export const COL_CONTEOS = 'conteosInventario';
export const COL_PEDIDOS = 'pedidosProducto';
export const COL_COMPROBANTES_PEDIDO = 'comprobantesPedido';

export const CATEGORIAS_EXISTENCIA = ['Cuidado de barba', 'Cabello', 'Ceras y pomadas', 'Piel', 'Perfumes', 'Bebidas', 'Desechables', 'Herramientas', 'Accesorios', 'General'];

// Tipos de movimiento: signo con el que mueven el stock, texto y color.
export const TIPOS_MOVIMIENTO = {
  inicial: { texto: 'Stock inicial', signo: 1, color: 'bg-slate-100 text-slate-700' },
  compra: { texto: 'Compra', signo: 1, color: 'bg-emerald-100 text-emerald-700' },
  cargo: { texto: 'Cargo', signo: 1, color: 'bg-sky-100 text-sky-700' },
  descargo: { texto: 'Descargo', signo: -1, color: 'bg-orange-100 text-orange-700' },
  venta: { texto: 'Venta en el local', signo: -1, color: 'bg-violet-100 text-violet-700' },
  ventaLink: { texto: 'Venta por el link', signo: -1, color: 'bg-blue-100 text-blue-700' },
  cortesia: { texto: 'Cortesía', signo: -1, color: 'bg-pink-100 text-pink-700' },
  devolucion: { texto: 'Devolución', signo: 1, color: 'bg-teal-100 text-teal-700' },
  ajuste: { texto: 'Ajuste de inventario', signo: 0, color: 'bg-amber-100 text-amber-800' },
};

const ahora = () => new Date().toISOString();
export const num = (v) => Math.max(0, Math.round(Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0));

// ---------- Lecturas en vivo ----------
const recientes = (l) => l.sort((a, b) => String(b.creadoEn || '').localeCompare(String(a.creadoEn || '')));
const ordenarNombre = (l) => l.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));

export function escucharExistencias(db, estId, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, COL_EXISTENCIAS), where('establecimientoId', '==', estId), limit(500)),
    (s) => alCambiar(ordenarNombre(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => !p.eliminado))), alFallar);
}

export function escucharMovimientos(db, estId, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, COL_MOVIMIENTOS), where('establecimientoId', '==', estId), limit(1500)),
    (s) => alCambiar(recientes(s.docs.map((d) => ({ id: d.id, ...d.data() })))), alFallar);
}

export function escucharConteos(db, estId, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, COL_CONTEOS), where('establecimientoId', '==', estId), limit(1500)),
    (s) => alCambiar(recientes(s.docs.map((d) => ({ id: d.id, ...d.data() })))), alFallar);
}

export function escucharPedidos(db, estId, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, COL_PEDIDOS), where('establecimientoId', '==', estId), limit(1500)),
    (s) => alCambiar(recientes(s.docs.map((d) => ({ id: d.id, ...d.data() })))), alFallar);
}

// ---------- Migración del inventario antiguo (arreglo dentro del establecimiento) ----------
// Copia cada producto a la colección nueva con un id fijo (inv_<id>), así repetirla no duplica nada.
// El arreglo antiguo no se borra.
export async function migrarInventarioAntiguo(db, est) {
  const lista = Array.isArray(est?.inventario) ? est.inventario : [];
  if (!est?.id || !lista.length || est.existenciaMigrada) return 0;
  const lote = writeBatch(db);
  let n = 0;
  for (const p of lista) {
    if (!p?.nombre) continue;
    const id = `inv_${String(p.id || p.nombre).replace(/[^\w-]/g, '').slice(0, 60) || n}`;
    const ref = doc(db, COL_EXISTENCIAS, id);
    const ya = await getDoc(ref).catch(() => null);
    if (ya?.exists()) continue;
    lote.set(ref, {
      establecimientoId: est.id, nombre: String(p.nombre).slice(0, 80), categoria: p.categoria || 'General',
      costo: num(p.costo), precio: num(p.precio), stock: num(p.stock), stockMinimo: num(p.stockMinimo ?? 5),
      proveedor: String(p.proveedor || '').slice(0, 80), cortesia: false, creadoEn: ahora(), actualizadoEn: ahora(),
    });
    n += 1;
  }
  lote.update(doc(db, 'establecimientos', est.id), { existenciaMigrada: true });
  await local(lote.commit());
  return n;
}

// ---------- Escrituras ----------
// Agrega al lote el cambio de stock de un producto y su movimiento.
function agregarMovimiento(lote, db, estId, p, cantidad, tipo, extra = {}) {
  const antes = Number(p.stock) || 0;
  const despues = antes + cantidad;
  const cambios = { stock: increment(cantidad), actualizadoEn: ahora() };
  if (extra.costo != null && cantidad > 0 && extra.costo > 0) cambios.costo = extra.costo;
  lote.update(doc(db, COL_EXISTENCIAS, p.id), cambios);
  // El producto publicado en el marketplace muestra el mismo stock.
  if (p.marketplaceId) lote.update(doc(db, 'marketplace', p.marketplaceId), { stock: increment(cantidad), actualizadoEn: ahora() });
  const ref = doc(collection(db, COL_MOVIMIENTOS));
  lote.set(ref, {
    establecimientoId: estId, productoId: p.id, productoNombre: p.nombre || '', tipo, cantidad,
    stockAntes: antes, stockDespues: despues,
    costoUnit: extra.costo ?? (Number(p.costo) || 0), precioUnit: extra.precio ?? (Number(p.precio) || 0),
    total: Math.abs(cantidad) * (extra.precio ?? extra.costo ?? 0),
    motivo: String(extra.motivo || '').slice(0, 160), ref: extra.ref || '', proveedor: String(extra.proveedor || '').slice(0, 80),
    ...(extra.cuenta ? { cuenta: String(extra.cuenta).slice(0, 60) } : {}),
    creadoEn: ahora(),
  });
  return despues;
}

export async function guardarProducto(db, estId, datos, existente) {
  const base = {
    nombre: String(datos.nombre || '').trim().slice(0, 80), categoria: datos.categoria || 'General',
    descripcion: String(datos.descripcion || '').slice(0, 300), costo: num(datos.costo), precio: num(datos.precio),
    stockMinimo: num(datos.stockMinimo), proveedor: String(datos.proveedor || '').slice(0, 80), foto: datos.foto || '',
    actualizadoEn: ahora(),
  };
  const lote = writeBatch(db);
  if (existente) {
    lote.update(doc(db, COL_EXISTENCIAS, existente.id), base);
    if (existente.marketplaceId) {
      lote.update(doc(db, 'marketplace', existente.marketplaceId), {
        nombre: base.nombre, descripcion: base.descripcion, precio: base.precio, foto: base.foto, actualizadoEn: ahora(),
      });
    }
  } else {
    const ref = doc(collection(db, COL_EXISTENCIAS));
    const stock = num(datos.stock);
    lote.set(ref, { ...base, establecimientoId: estId, stock: 0, cortesia: false, creadoEn: ahora() });
    if (stock > 0) agregarMovimiento(lote, db, estId, { id: ref.id, nombre: base.nombre, stock: 0, costo: base.costo }, stock, 'inicial', { costo: base.costo });
  }
  await local(lote.commit());
}

// Varios productos a la vez (una compra de proveedor, una venta del local…).
// lineas: [{ producto, cantidad, costo?, precio? }]
export async function registrarMovimientos(db, estId, tipo, lineas, extra = {}) {
  const t = TIPOS_MOVIMIENTO[tipo];
  if (!t) throw new Error('Tipo de movimiento desconocido');
  const lote = writeBatch(db);
  for (const l of lineas) {
    const cant = num(l.cantidad);
    if (!cant) continue;
    agregarMovimiento(lote, db, estId, l.producto, cant * t.signo, tipo, { ...extra, costo: l.costo, precio: l.precio });
  }
  await local(lote.commit());
}

export async function eliminarProducto(db, p) {
  const lote = writeBatch(db);
  lote.update(doc(db, COL_EXISTENCIAS, p.id), { eliminado: true, cortesia: false, marketplaceId: '', actualizadoEn: ahora() });
  if (p.marketplaceId) lote.delete(doc(db, 'marketplace', p.marketplaceId));
  await local(lote.commit());
}

export const marcarCortesia = (db, p, valor) => {
  const lote = writeBatch(db);
  lote.update(doc(db, COL_EXISTENCIAS, p.id), { cortesia: !!valor, actualizadoEn: ahora() });
  return local(lote.commit());
};

// Pasar a Marketplace: crea (o vuelve a activar) la publicación ligada al producto.
export async function publicarEnMarketplace(db, est, p, datos) {
  const lote = writeBatch(db);
  const pub = {
    nombre: p.nombre, descripcion: String(datos.descripcion ?? p.descripcion ?? '').slice(0, 300), precio: num(datos.precio ?? p.precio),
    categoria: datos.categoria || 'Otros', foto: datos.foto ?? p.foto ?? '', activo: true, stock: Number(p.stock) || 0,
    establecimientoId: est.id, establecimientoNombre: est.nombre || '', whatsapp: est.whatsapp || est.telefono || '',
    ciudad: est.ciudad || '', pais: est.pais || '', existenciaId: p.id, actualizadoEn: ahora(),
  };
  let ref;
  if (p.marketplaceId) { ref = doc(db, 'marketplace', p.marketplaceId); lote.set(ref, pub, { merge: true }); }
  else { ref = doc(collection(db, 'marketplace')); lote.set(ref, { ...pub, creadoEn: ahora() }); }
  lote.update(doc(db, COL_EXISTENCIAS, p.id), { marketplaceId: ref.id, precio: pub.precio, foto: pub.foto, descripcion: pub.descripcion, actualizadoEn: ahora() });
  await local(lote.commit());
}

export async function quitarDeMarketplace(db, p) {
  if (!p.marketplaceId) return;
  const lote = writeBatch(db);
  lote.delete(doc(db, 'marketplace', p.marketplaceId));
  lote.update(doc(db, COL_EXISTENCIAS, p.id), { marketplaceId: '', actualizadoEn: ahora() });
  await local(lote.commit());
}

// Conteo físico: guarda lo contado y ajusta el stock de cada diferencia.
// items: [{ producto, contado }]
export async function guardarConteo(db, estId, items, nota = '') {
  const lote = writeBatch(db);
  const filas = [];
  let faltantes = 0; let sobrantes = 0; let valorDiferencia = 0;
  for (const { producto: p, contado } of items) {
    const sistema = Number(p.stock) || 0;
    const c = num(contado);
    const dif = c - sistema;
    filas.push({ id: p.id, nombre: p.nombre, sistema, contado: c, diferencia: dif });
    if (dif !== 0) {
      if (dif < 0) faltantes += -dif; else sobrantes += dif;
      valorDiferencia += dif * (Number(p.costo) || 0);
      agregarMovimiento(lote, db, estId, p, dif, 'ajuste', { motivo: dif < 0 ? 'Faltante en el conteo' : 'Sobrante en el conteo', costo: Number(p.costo) || 0 });
    }
  }
  lote.set(doc(collection(db, COL_CONTEOS)), {
    establecimientoId: estId, items: filas.slice(0, 400), productos: filas.length, faltantes, sobrantes, valorDiferencia,
    nota: String(nota).slice(0, 200), creadoEn: ahora(),
  });
  await local(lote.commit());
}

// Insumos de cortesía usados al finalizar un servicio. usados: [{ producto, cantidad }]
export const descontarCortesias = (db, estId, usados, citaId, cliente = '') => registrarMovimientos(
  db, estId, 'cortesia', usados, { ref: citaId, motivo: cliente ? `Cortesía en el servicio de ${cliente}` : 'Cortesía en un servicio' },
);

// ---------- Pedidos que hacen los clientes por el link ----------
export const ESTADOS_PEDIDO = {
  pendiente: { texto: 'Por aprobar', color: 'bg-amber-100 text-amber-800 ring-amber-200' },
  aprobado: { texto: 'Aprobado · por recoger', color: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
  entregado: { texto: 'Entregado', color: 'bg-sky-100 text-sky-800 ring-sky-200' },
  rechazado: { texto: 'Rechazado', color: 'bg-rose-100 text-rose-800 ring-rose-200' },
  cancelado: { texto: 'Cancelado', color: 'bg-slate-200 text-slate-700 ring-slate-300' },
};

export const codigoPedido = (id = '') => String(id).slice(-6).toUpperCase();

// El cliente crea el pedido y, aparte, el comprobante (que solo ve el establecimiento).
export async function crearPedido(db, { establecimientoId, establecimientoNombre, cliente, items, metodo, comprobante }) {
  const ref = doc(collection(db, COL_PEDIDOS));
  const total = items.reduce((s, i) => s + num(i.precio) * num(i.cantidad), 0);
  const lote = writeBatch(db);
  lote.set(ref, {
    establecimientoId, establecimientoNombre: String(establecimientoNombre || '').slice(0, 80),
    cliente: { nombre: String(cliente.nombre || '').slice(0, 80), telefono: String(cliente.telefono || '').replace(/\D/g, '').slice(0, 15) },
    items: items.slice(0, 20).map((i) => ({
      marketplaceId: i.marketplaceId, existenciaId: i.existenciaId || '', nombre: String(i.nombre || '').slice(0, 80),
      precio: num(i.precio), cantidad: Math.min(99, num(i.cantidad)), foto: String(i.foto || '').startsWith('http') ? i.foto : '',
    })),
    total, metodo: String(metodo || '').slice(0, 60), estado: 'pendiente', stockDescontado: false, creadoEn: ahora(),
  });
  await lote.commit();
  await setDoc(doc(db, COL_COMPROBANTES_PEDIDO, ref.id), {
    establecimientoId, pedidoId: ref.id, foto: comprobante, monto: total, metodo: String(metodo || '').slice(0, 60), creadoEn: ahora(),
  });
  return { id: ref.id, total };
}

export async function leerComprobantePedido(db, pedidoId) {
  const s = await getDoc(doc(db, COL_COMPROBANTES_PEDIDO, pedidoId));
  return s.exists() ? s.data() : null;
}

// Producto de la existencia de cada línea del pedido (por el id guardado en el pedido o en la publicación).
async function productosDelPedido(db, pedido, existencias) {
  const porId = new Map((existencias || []).map((p) => [p.id, p]));
  const out = [];
  for (const i of pedido.items || []) {
    let id = i.existenciaId;
    if (!id && i.marketplaceId) {
      const m = await getDoc(doc(db, 'marketplace', i.marketplaceId)).catch(() => null);
      id = m?.data()?.existenciaId || '';
    }
    const p = id && porId.get(id);
    if (p) out.push({ producto: p, cantidad: i.cantidad, precio: i.precio });
  }
  return out;
}

// Aprobar: descuenta el stock y suma la venta. Cancelar o rechazar después de aprobar: devuelve el stock.
export async function cambiarEstadoPedido(db, pedido, estado, existencias, motivo = '') {
  const lote = writeBatch(db);
  const cambios = { estado, actualizadoEn: ahora(), [`${estado}En`]: ahora() };
  if (motivo) cambios.motivo = String(motivo).slice(0, 160);
  const ref = pedido.id;
  const etiqueta = `Pedido ${codigoPedido(pedido.id)} · ${pedido.cliente?.nombre || 'cliente'}`;
  if (estado === 'aprobado' && !pedido.stockDescontado) {
    for (const l of await productosDelPedido(db, pedido, existencias)) {
      agregarMovimiento(lote, db, pedido.establecimientoId, l.producto, -num(l.cantidad), 'ventaLink', { ref, precio: l.precio, motivo: etiqueta });
    }
    cambios.stockDescontado = true;
  }
  if ((estado === 'cancelado' || estado === 'rechazado') && pedido.stockDescontado) {
    for (const l of await productosDelPedido(db, pedido, existencias)) {
      agregarMovimiento(lote, db, pedido.establecimientoId, l.producto, num(l.cantidad), 'devolucion', { ref, precio: l.precio, motivo: `${etiqueta} cancelado` });
    }
    cambios.stockDescontado = false;
  }
  lote.update(doc(db, COL_PEDIDOS, pedido.id), cambios);
  await local(lote.commit());
}

// Productos publicados por el establecimiento (para su link de reservas).
export function escucharTiendaPublica(db, estId, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, 'marketplace'), where('establecimientoId', '==', estId), limit(60)),
    (s) => alCambiar(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.activo !== false)), alFallar);
}

export async function leerPedido(db, id) {
  const s = await getDoc(doc(db, COL_PEDIDOS, id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

