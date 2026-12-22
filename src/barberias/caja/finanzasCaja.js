// Lógica de la Caja del establecimiento (sin Firebase): la usan todas las pestañas de Caja,
// así siempre muestran los mismos números.
//
// Reglas:
//  - Entradas = servicios finalizados (citas y registros del equipo) + productos vendidos
//    (venta en el local y pedidos aprobados del link). La propina NO entra: es del profesional.
//  - Cada entrada cae en la cuenta con que se cobró (Efectivo, Nequi, datáfono…). Si no se sabe,
//    queda en «SIN ASIGNAR» para completarla en Caja.
//  - Salidas = gastos, pagos a profesionales y compras (no canceladas), cada una de su cuenta.
//  - Saldo real de cada cuenta = entradas − salidas ± traslados, entradas/retiros, préstamos y
//    ajustes de cierre. Solo cuenta desde la fecha en que se abrió la caja.
//  - Comisiones por pagar = lo que le corresponde a cada profesional − lo que ya se le pagó.
//  - Bolsillos: lo que le queda al establecimiento de cada venta (servicio − comisión, o el producto)
//    se reparte con los porcentajes vigentes EL DÍA de la venta. Gastos y compras salen del bolsillo elegido.
//  - Utilidad real = servicios − comisiones − insumos + (productos − su costo) − gastos.
//    Las compras no son gasto: se vuelven existencia y cuestan cuando se venden o se regalan.
import {
  barberoDe, clienteDe, estadoDe, fechaDe, nombreBarbero, porcentajeBarbero, precioDe,
} from '../utilBarberia';

export const SIN_CUENTA = 'SIN ASIGNAR';
export const LIBRE = 'DISPONIBLE';

export const BOLSILLOS_INICIALES = [
  { nombre: 'GASTOS FIJOS', porcentaje: 35 },
  { nombre: 'REINVERSIÓN EN PRODUCTOS', porcentaje: 25, compras: true },
  { nombre: 'AHORRO', porcentaje: 15 },
  { nombre: 'CRECIMIENTO Y PUBLICIDAD', porcentaje: 10 },
  { nombre: 'IMPUESTOS', porcentaje: 10 },
  { nombre: 'IMPREVISTOS', porcentaje: 5 },
];

export const CATEGORIAS_GASTO_CAJA = [
  'Arriendo', 'Servicios públicos', 'Internet y teléfono', 'Nómina', 'Insumos del local', 'Aseo', 'Mantenimiento',
  'Publicidad', 'Impuestos', 'Software y membresías', 'Transporte', 'Otros',
];

// Bolsillo que se sugiere para cada categoría de gasto (por palabra clave del nombre del bolsillo).
const PISTAS_BOLSILLO = {
  Arriendo: 'FIJO', 'Servicios públicos': 'FIJO', 'Internet y teléfono': 'FIJO', Nómina: 'FIJO', 'Software y membresías': 'FIJO', Aseo: 'FIJO',
  'Insumos del local': 'REINVERS', Publicidad: 'CRECIM', Impuestos: 'IMPUEST', Mantenimiento: 'IMPREV', Transporte: 'IMPREV', Otros: 'IMPREV',
};

export const METODOS_CITA = [
  { id: 'efectivo', texto: 'Efectivo' },
  { id: 'transferencia', texto: 'Transferencia' },
  { id: 'tarjeta', texto: 'Tarjeta' },
  { id: 'nequi', texto: 'Nequi / Daviplata' },
  { id: 'sin registrar', texto: 'Sin método (registros del equipo)' },
];

export const TIPOS_AJUSTE = {
  saldo_inicial: { texto: 'Saldo inicial', signo: 1 },
  traslado: { texto: 'Traslado', signo: 0 },
  ingreso: { texto: 'Entrada de dinero', signo: 1 },
  retiro: { texto: 'Retiro', signo: -1 },
  prestamo: { texto: 'Préstamo recibido', signo: 1 },
  pago_prestamo: { texto: 'Pago de préstamo', signo: -1 },
  bolsillo: { texto: 'Movimiento entre bolsillos', signo: 0 },
  ajuste_cierre: { texto: 'Ajuste de cierre', signo: 1 },
};

export const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v.replace(/,\d{1,2}$/, '').replace(/[^\d-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};
export const norm = (c) => String(c || '').trim().toUpperCase();

// Fecha local AAAA-MM-DD de un ISO guardado en UTC (los movimientos de existencia usan toISOString).
export function fechaLocal(iso) {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ─────────────────────────── Configuración ─────────────────────────── */

export function cuentasSugeridas(est = {}, nombreMetodo = (m) => m.tipo) {
  const metodos = (Array.isArray(est.metodosPago) ? est.metodosPago : []).filter((m) => m?.tipo);
  const lista = ['EFECTIVO', ...metodos.map((m) => norm(nombreMetodo(m))), 'DATÁFONO'];
  return [...new Set(lista.filter(Boolean))];
}

export function mapaSugerido(cuentas = []) {
  const con = (txt) => cuentas.find((c) => c.includes(txt));
  const digital = cuentas.find((c) => c !== 'EFECTIVO' && c !== 'DATÁFONO');
  return {
    efectivo: con('EFECTIVO') || cuentas[0] || SIN_CUENTA,
    tarjeta: con('DATÁFONO') || con('TARJETA') || SIN_CUENTA,
    nequi: con('NEQUI') || con('DAVIPLATA') || digital || SIN_CUENTA,
    transferencia: con('BRE-B') || con('BANCOLOMBIA') || digital || SIN_CUENTA,
    'sin registrar': con('EFECTIVO') || SIN_CUENTA,
  };
}

/** Configuración completa con valores por defecto. */
export function configCompleta(cfg = {}, est = {}, nombreMetodo) {
  const cuentas = (Array.isArray(cfg.cuentas) && cfg.cuentas.length ? cfg.cuentas : cuentasSugeridas(est, nombreMetodo)).map(norm);
  const bolsillos = Array.isArray(cfg.bolsillos) && cfg.bolsillos.length ? cfg.bolsillos : BOLSILLOS_INICIALES;
  return {
    abierta: Boolean(cfg.inicio),
    inicio: cfg.inicio || '',
    cuentas,
    mapaMetodos: { ...mapaSugerido(cuentas), ...(cfg.mapaMetodos || {}) },
    bolsillos,
    historialBolsillos: Array.isArray(cfg.historialBolsillos) && cfg.historialBolsillos.length
      ? [...cfg.historialBolsillos].sort((a, b) => String(a.desde).localeCompare(String(b.desde)))
      : [{ desde: '0000-00-00', bolsillos }],
    insumosServicio: cfg.insumosServicio || {},
  };
}

/** Porcentajes de los bolsillos que regían en la fecha AAAA-MM-DD. */
export function bolsillosEn(historial, fecha) {
  let b = historial[0]?.bolsillos || BOLSILLOS_INICIALES;
  for (const h of historial) if (String(h.desde) <= fecha) b = h.bolsillos;
  return b;
}

export function bolsilloSugerido(categoria, bolsillos = []) {
  const pista = PISTAS_BOLSILLO[categoria];
  const b = pista && bolsillos.find((x) => norm(x.nombre).includes(pista));
  return b ? norm(b.nombre) : '';
}

/* ─────────────────────────── Entradas ─────────────────────────── */

// Servicios de una cita con el valor de cada uno; suman exactamente el total cobrado.
export function lineasDeCita(c) {
  const total = precioDe(c);
  const items = (Array.isArray(c.servicios) && c.servicios.length ? c.servicios : [])
    .flatMap((s) => Array.from({ length: Number(s?.cantidad) > 0 ? Number(s.cantidad) : 1 }, () => ({
      nombre: typeof s === 'string' ? s : s?.nombre || 'Servicio',
      valor: typeof s === 'object' ? num(s?.precioNum ?? s?.precio ?? s?.valor) : 0,
    })));
  if (!items.length) return [{ nombre: c.servicio || 'Servicio', valor: total, cantidad: 1 }];
  const suma = items.reduce((a, i) => a + i.valor, 0);
  let repartido = 0;
  return items.map((it, n) => {
    const v = n === items.length - 1 ? total - repartido : Math.round(suma > 0 ? (it.valor / suma) * total : total / items.length);
    repartido += v;
    return { nombre: it.nombre, valor: v, cantidad: 1 };
  });
}

function pagosDe(id, metodo, valor, asignaciones, mapa, cuentaDirecta) {
  const a = asignaciones.get(id);
  if (a?.pagos?.length) {
    const pagos = a.pagos.map((p) => ({ cuenta: norm(p.cuenta) || SIN_CUENTA, valor: num(p.valor) })).filter((p) => p.valor > 0);
    const resto = valor - pagos.reduce((s, p) => s + p.valor, 0);
    if (resto > 0.5) pagos.push({ cuenta: SIN_CUENTA, valor: resto });
    return pagos;
  }
  const cuenta = norm(cuentaDirecta) || norm(mapa[metodo]) || SIN_CUENTA;
  return [{ cuenta, valor }];
}

/**
 * Todas las entradas de dinero por servicios y productos, ya con su cuenta.
 * asignaciones: Map(idEntrada → { pagos }) que el establecimiento corrigió a mano.
 */
export function construirEntradas({ citas = [], registros = [], equipo = [], movimientos = [], pedidos = [], asignaciones = new Map(), config, cuentaDePedido }) {
  const porId = new Map(equipo.map((b) => [b.id, b]));
  const mapa = config.mapaMetodos;
  const out = [];
  for (const c of citas) {
    if (estadoDe(c) !== 'finalizada') continue;
    const valor = precioDe(c);
    if (!(valor > 0)) continue;
    const id = `cita_${c.id}`;
    const pid = barberoDe(c);
    const b = porId.get(pid);
    const pct = c.porcentajeBarbero ?? porcentajeBarbero(b);
    const metodo = c.metodoPago || 'sin registrar';
    out.push({
      id, refId: c.id, origen: 'servicio', fecha: fechaDe(c), cliente: clienteDe(c), profesionalId: pid, profesional: b ? nombreBarbero(b) : (c.barberoNombre || c.profesionalNombre || 'Profesional'),
      lineas: lineasDeCita(c), valor, comision: Math.round(valor * pct / 100), propina: num(c.propina), metodo,
      pagos: pagosDe(id, metodo, valor, asignaciones, mapa),
    });
  }
  for (const w of registros) {
    const valor = num(w.total);
    if (!(valor > 0)) continue;
    const id = `reg_${w.id}`;
    const pid = w.barberId || w.barberoId;
    const b = porId.get(pid);
    const n = Number(w.cantidadServicios) > 0 ? Number(w.cantidadServicios) : 1;
    const metodo = w.metodoPago || 'sin registrar';
    out.push({
      id, refId: w.id, origen: 'servicio', fecha: String(w.fecha || '').slice(0, 10), cliente: w.cliente || w.clienteNombre || (n > 1 ? 'Producido del día' : 'Registro del profesional'),
      profesionalId: pid, profesional: b ? nombreBarbero(b) : 'Profesional',
      lineas: [{ nombre: w.servicio || (n > 1 ? 'Producido del día' : 'Servicio'), valor, cantidad: n }],
      valor, comision: num(w.ganancias) || Math.round(valor * porcentajeBarbero(b) / 100), propina: 0, metodo,
      pagos: pagosDe(id, metodo, valor, asignaciones, mapa),
    });
  }
  for (const m of movimientos) {
    if (m.tipo !== 'venta') continue;
    const cant = Math.abs(num(m.cantidad));
    const valor = num(m.total) || cant * num(m.precioUnit);
    if (!(valor > 0)) continue;
    const id = `mov_${m.id}`;
    out.push({
      id, refId: m.id, origen: 'producto', fecha: fechaLocal(m.creadoEn), cliente: 'Venta en el local',
      lineas: [{ nombre: m.productoNombre || 'Producto', valor, cantidad: cant }], productoId: m.productoId,
      valor, costo: cant * num(m.costoUnit), comision: 0, propina: 0, metodo: '',
      pagos: pagosDe(id, m.cuenta ? '' : 'sin cuenta', valor, asignaciones, mapa, m.cuenta),
    });
  }
  // Costo de lo vendido por el link: sale de los movimientos de existencia de ese pedido.
  const costoPedido = new Map();
  for (const m of movimientos) {
    if (m.tipo === 'ventaLink' && m.ref) costoPedido.set(m.ref, (costoPedido.get(m.ref) || 0) + Math.abs(num(m.cantidad)) * num(m.costoUnit));
  }
  for (const p of pedidos) {
    if (p.estado !== 'aprobado' && p.estado !== 'entregado') continue;
    const valor = num(p.total);
    if (!(valor > 0)) continue;
    const id = `ped_${p.id}`;
    out.push({
      id, refId: p.id, origen: 'producto', fecha: fechaLocal(p.aprobadoEn || p.creadoEn), cliente: p.cliente?.nombre || 'Pedido por el link',
      lineas: (p.items || []).map((i) => ({ nombre: i.nombre || 'Producto', valor: num(i.precio) * num(i.cantidad), cantidad: num(i.cantidad) })),
      valor, costo: costoPedido.get(p.id) || 0, comision: 0, propina: 0, metodo: p.metodo || '',
      pagos: pagosDe(id, 'sin cuenta', valor, asignaciones, mapa, cuentaDePedido?.(p.metodo)),
    });
  }
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

/* ─────────────────────────── Salidas ─────────────────────────── */

export const totalCompra = (c) => (c?.total != null ? num(c.total) : (c?.items || []).reduce((s, i) => s + num(i.cantidad) * num(i.costo), 0));

/** Gastos (incluye pagos a profesionales), compras de Caja y compras hechas desde Existencia. */
export function construirSalidas({ gastos = [], compras = [], movimientos = [], config }) {
  const mapa = config.mapaMetodos;
  const bCompras = norm(config.bolsillos.find((b) => b.compras)?.nombre || '');
  const out = [];
  for (const g of gastos) {
    const valor = num(g.monto);
    if (!(valor > 0)) continue;
    const pago = Boolean(g.barberoId);
    out.push({
      id: `gas_${g.id}`, refId: g.id, origen: pago ? 'pago_profesional' : 'gasto', fecha: String(g.fecha || '').slice(0, 10),
      concepto: g.concepto || g.categoria || 'Gasto', categoria: pago ? 'Pago a profesionales' : (g.categoria || 'Otros'),
      profesionalId: g.barberoId || '', valor, cuenta: norm(g.cuenta) || norm(mapa[g.metodoPago]) || SIN_CUENTA,
      bolsillo: pago ? '' : (norm(g.bolsillo) || bolsilloSugerido(g.categoria, config.bolsillos)), doc: g,
    });
  }
  for (const c of compras) {
    if (c.estado === 'CANCELADO') continue;
    const valor = totalCompra(c);
    if (!(valor > 0)) continue;
    out.push({
      id: `com_${c.id}`, refId: c.id, origen: 'compra', fecha: c.fecha || fechaLocal(c.creadoEn), concepto: `Compra a ${c.proveedor || 'proveedor'}`,
      categoria: 'Compras', valor, cuenta: norm(c.cuenta) || SIN_CUENTA, bolsillo: norm(c.bolsillo) || bCompras, doc: c,
    });
  }
  // Compras registradas directamente en Existencia (las de Caja llevan ref «caja:» y ya se contaron).
  for (const m of movimientos) {
    if (m.tipo !== 'compra' || String(m.ref || '').startsWith('caja:')) continue;
    const valor = num(m.total) || Math.abs(num(m.cantidad)) * num(m.costoUnit);
    if (!(valor > 0)) continue;
    out.push({
      id: `mcom_${m.id}`, refId: m.id, origen: 'compra', fecha: fechaLocal(m.creadoEn), concepto: `Compra de ${m.productoNombre || 'producto'}${m.proveedor ? ` · ${m.proveedor}` : ''}`,
      categoria: 'Compras', valor, cuenta: norm(m.cuenta) || SIN_CUENTA, bolsillo: bCompras, doc: m,
    });
  }
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

/* ─────────────────────────── Arqueo ─────────────────────────── */

const dentro = (f, desde, hasta) => (!desde || f >= desde) && (!hasta || f <= hasta);

/**
 * Arqueo: cuentas, totales, bolsillos, comisiones por pagar y préstamos.
 * El saldo de las cuentas es siempre el real (desde que se abrió la caja); los totales son del periodo.
 */
export function calcularArqueo({ entradas = [], salidas = [], ajustes = [], config, desde = '', hasta = '' }) {
  const inicio = config.inicio || '';
  const cuentas = new Map(config.cuentas.map((c) => [c, { nombre: c, entradas: 0, salidas: 0, ajustes: 0, periodoEntradas: 0, periodoSalidas: 0 }]));
  const cuenta = (n) => {
    const k = norm(n) || SIN_CUENTA;
    if (!cuentas.has(k)) cuentas.set(k, { nombre: k, entradas: 0, salidas: 0, ajustes: 0, periodoEntradas: 0, periodoSalidas: 0 });
    return cuentas.get(k);
  };
  const desdeInicio = (f) => !inicio || f >= inicio;
  const enPeriodo = (f) => desdeInicio(f) && dentro(f, desde, hasta);

  const t = {
    servicios: 0, productos: 0, comisiones: 0, propinas: 0, costoProductos: 0, gastos: 0, compras: 0, pagosProfesionales: 0,
    otrosIngresos: 0, retiros: 0, prestamos: 0, pagosPrestamo: 0, cantidadServicios: 0, porAsignar: 0, porAsignarN: 0,
  };
  for (const e of entradas) {
    if (!desdeInicio(e.fecha)) continue;
    for (const p of e.pagos) cuenta(p.cuenta).entradas += p.valor;
    if (!dentro(e.fecha, desde, hasta)) continue;
    for (const p of e.pagos) cuenta(p.cuenta).periodoEntradas += p.valor;
    const sin = e.pagos.filter((p) => p.cuenta === SIN_CUENTA).reduce((s, p) => s + p.valor, 0);
    if (sin > 0) { t.porAsignar += sin; t.porAsignarN += 1; }
    if (e.origen === 'servicio') {
      t.servicios += e.valor; t.comisiones += e.comision; t.propinas += e.propina;
      t.cantidadServicios += e.lineas.reduce((s, l) => s + (l.cantidad || 1), 0);
    } else { t.productos += e.valor; t.costoProductos += e.costo || 0; }
  }
  for (const s of salidas) {
    if (!desdeInicio(s.fecha)) continue;
    cuenta(s.cuenta).salidas += s.valor;
    if (!dentro(s.fecha, desde, hasta)) continue;
    cuenta(s.cuenta).periodoSalidas += s.valor;
    if (s.origen === 'compra') t.compras += s.valor;
    else if (s.origen === 'pago_profesional') t.pagosProfesionales += s.valor;
    else t.gastos += s.valor;
  }
  const movidoBolsillo = new Map();
  const mover = (n, v) => { const k = norm(n); if (k && k !== LIBRE) movidoBolsillo.set(k, (movidoBolsillo.get(k) || 0) + v); };
  const prestamos = new Map();
  for (const a of ajustes) {
    const v = num(a.valor);
    const p = enPeriodo(a.fecha);
    if (a.tipo === 'bolsillo') { mover(a.origen, -v); mover(a.destino, v); continue; }
    if (a.tipo === 'traslado') { cuenta(a.cuenta).ajustes -= v; cuenta(a.cuentaDestino).ajustes += v; continue; }
    const signo = a.tipo === 'ajuste_cierre' ? 1 : (TIPOS_AJUSTE[a.tipo]?.signo ?? 0);
    cuenta(a.cuenta).ajustes += signo * v;
    if (a.tipo === 'prestamo' || a.tipo === 'pago_prestamo') {
      const k = norm(a.prestamista) || 'SIN NOMBRE';
      const r = prestamos.get(k) || { prestamista: k, prestado: 0, pagado: 0 };
      if (a.tipo === 'prestamo') r.prestado += v; else r.pagado += v;
      prestamos.set(k, r);
    }
    if (!p) continue;
    if (a.tipo === 'ingreso') t.otrosIngresos += v;
    if (a.tipo === 'retiro') t.retiros += v;
    if (a.tipo === 'prestamo') t.prestamos += v;
    if (a.tipo === 'pago_prestamo') t.pagosPrestamo += v;
  }

  const listaCuentas = [...cuentas.values()]
    .map((c) => ({ ...c, saldo: c.entradas - c.salidas + c.ajustes }))
    .filter((c) => config.cuentas.includes(c.nombre) || c.entradas || c.salidas || c.ajustes);
  const saldo = listaCuentas.reduce((s, c) => s + c.saldo, 0);

  // Bolsillos (desde que se abrió la caja): lo que le queda al establecimiento de cada venta.
  const asignado = new Map();
  for (const e of entradas) {
    if (!desdeInicio(e.fecha)) continue;
    const base = e.origen === 'servicio' ? e.valor - e.comision : e.valor;
    for (const b of bolsillosEn(config.historialBolsillos, e.fecha)) {
      const k = norm(b.nombre);
      asignado.set(k, (asignado.get(k) || 0) + base * (num(b.porcentaje) / 100));
    }
  }
  const usado = new Map();
  for (const s of salidas) {
    if (!desdeInicio(s.fecha) || !s.bolsillo) continue;
    usado.set(s.bolsillo, (usado.get(s.bolsillo) || 0) + s.valor);
  }
  const bolsillos = config.bolsillos.map((b) => {
    const k = norm(b.nombre);
    const a = asignado.get(k) || 0; const m = movidoBolsillo.get(k) || 0; const u = usado.get(k) || 0;
    return { ...b, nombre: k, asignado: a, movido: m, usado: u, disponible: a + m - u };
  });

  // Comisiones por pagar (desde que se abrió la caja), por profesional.
  const porProfesional = new Map();
  const fila = (id, nombre) => {
    if (!porProfesional.has(id)) porProfesional.set(id, { id, nombre: nombre || 'Profesional', servicios: 0, producido: 0, comision: 0, pagado: 0, propinas: 0 });
    return porProfesional.get(id);
  };
  for (const e of entradas) {
    if (e.origen !== 'servicio' || !desdeInicio(e.fecha) || !e.profesionalId) continue;
    const r = fila(e.profesionalId, e.profesional);
    r.servicios += e.lineas.reduce((s, l) => s + (l.cantidad || 1), 0); r.producido += e.valor; r.comision += e.comision; r.propinas += e.propina;
  }
  for (const s of salidas) {
    if (s.origen !== 'pago_profesional' || !desdeInicio(s.fecha)) continue;
    fila(s.profesionalId, s.doc?.barberoNombre).pagado += s.valor;
  }
  const profesionales = [...porProfesional.values()].map((r) => ({ ...r, pendiente: r.comision - r.pagado })).sort((a, b) => b.pendiente - a.pendiente);
  const comisionesPorPagar = profesionales.reduce((s, r) => s + Math.max(0, r.pendiente), 0);

  // Un bolsillo gastado de más no aparta dinero: lo que falta ya salió del dinero libre.
  const enBolsillos = bolsillos.reduce((s, b) => s + Math.max(0, b.disponible), 0);
  const entradasPeriodo = t.servicios + t.productos + t.otrosIngresos + t.prestamos;
  const salidasPeriodo = t.gastos + t.compras + t.pagosProfesionales + t.retiros + t.pagosPrestamo;
  return {
    cuentas: listaCuentas, saldo, totales: t, bolsillos, enBolsillos, profesionales, comisionesPorPagar,
    libre: saldo - enBolsillos - comisionesPorPagar,
    prestamos: [...prestamos.values()].map((p) => ({ ...p, debe: p.prestado - p.pagado })).filter((p) => p.prestado > 0),
    entradasPeriodo, salidasPeriodo, flujo: entradasPeriodo - salidasPeriodo,
  };
}

/* ─────────────────────────── Rentabilidad ─────────────────────────── */

/**
 * Lo que de verdad deja cada servicio y cada producto en el periodo.
 * insumos de un servicio = cortesías usadas en esa cita (a costo) + costo de insumos configurado por servicio.
 */
export function calcularRentabilidad({ entradas = [], salidas = [], movimientos = [], config, desde = '', hasta = '' }) {
  const inicio = config.inicio || '';
  const ok = (f) => (!inicio || f >= inicio) && dentro(f, desde, hasta);
  const cortesiaCita = new Map();
  let cortesiasSueltas = 0;
  for (const m of movimientos) {
    if (m.tipo !== 'cortesia' || !ok(fechaLocal(m.creadoEn))) continue;
    const c = Math.abs(num(m.cantidad)) * num(m.costoUnit);
    if (m.ref) cortesiaCita.set(m.ref, (cortesiaCita.get(m.ref) || 0) + c); else cortesiasSueltas += c;
  }
  const servicios = new Map();
  const productos = new Map();
  let insumos = 0;
  for (const e of entradas) {
    if (!ok(e.fecha)) continue;
    if (e.origen === 'servicio') {
      const cortesia = cortesiaCita.get(e.refId) || 0;
      for (const l of e.lineas) {
        const parte = e.valor > 0 ? l.valor / e.valor : 1 / e.lineas.length;
        const k = l.nombre || 'Servicio';
        const r = servicios.get(k) || { nombre: k, cantidad: 0, ingresos: 0, comision: 0, insumos: 0 };
        const cant = l.cantidad || 1;
        const ins = cortesia * parte + num(config.insumosServicio[k]) * cant;
        r.cantidad += cant; r.ingresos += l.valor; r.comision += e.comision * parte; r.insumos += ins;
        insumos += ins;
        servicios.set(k, r);
      }
    } else {
      const costoTotal = e.costo || 0;
      for (const l of e.lineas) {
        const parte = e.valor > 0 ? l.valor / e.valor : 1 / e.lineas.length;
        const k = l.nombre || 'Producto';
        const r = productos.get(k) || { nombre: k, cantidad: 0, ingresos: 0, costo: 0 };
        r.cantidad += l.cantidad || 1; r.ingresos += l.valor; r.costo += costoTotal * parte;
        productos.set(k, r);
      }
    }
  }
  const conUtilidad = (r) => {
    const utilidad = r.ingresos - (r.comision || 0) - (r.insumos || 0) - (r.costo || 0);
    return { ...r, utilidad, margen: r.ingresos > 0 ? utilidad / r.ingresos : 0, porUnidad: r.cantidad ? utilidad / r.cantidad : 0 };
  };
  const listaS = [...servicios.values()].map(conUtilidad).sort((a, b) => b.utilidad - a.utilidad);
  const listaP = [...productos.values()].map(conUtilidad).sort((a, b) => b.utilidad - a.utilidad);
  const gastos = salidas.filter((s) => s.origen === 'gasto' && ok(s.fecha)).reduce((a, s) => a + s.valor, 0);
  const margenServicios = listaS.reduce((a, r) => a + r.utilidad, 0);
  const margenProductos = listaP.reduce((a, r) => a + r.utilidad, 0);
  const totalServicios = listaS.reduce((a, r) => a + r.cantidad, 0);
  return {
    servicios: listaS, productos: listaP, insumos: insumos + cortesiasSueltas, cortesiasSueltas, gastos,
    margenServicios, margenProductos, utilidad: margenServicios + margenProductos - cortesiasSueltas - gastos,
    // Cuánto del gasto fijo le toca a cada servicio (para saber el precio mínimo sano).
    gastoPorServicio: totalServicios ? gastos / totalServicios : 0,
  };
}

/* ─────────────────────────── Libro de caja y flujo ─────────────────────────── */

/** Todos los movimientos de dinero del periodo en una sola lista (entradas y salidas). */
export function libroDeCaja({ entradas = [], salidas = [], ajustes = [], config, desde = '', hasta = '' }) {
  const inicio = config.inicio || '';
  const ok = (f) => (!inicio || f >= inicio) && dentro(f, desde, hasta);
  const filas = [];
  for (const e of entradas) {
    if (!ok(e.fecha)) continue;
    for (const p of e.pagos) {
      filas.push({ fecha: e.fecha, tipo: e.origen === 'servicio' ? 'Servicio' : 'Venta de producto', concepto: `${e.lineas.map((l) => l.nombre).join(', ')} · ${e.cliente}`, cuenta: p.cuenta, entrada: p.valor, salida: 0 });
    }
  }
  for (const s of salidas) {
    if (!ok(s.fecha)) continue;
    filas.push({ fecha: s.fecha, tipo: s.origen === 'compra' ? 'Compra' : s.origen === 'pago_profesional' ? 'Pago a profesional' : 'Gasto', concepto: s.concepto, cuenta: s.cuenta, entrada: 0, salida: s.valor });
  }
  for (const a of ajustes) {
    if (!ok(a.fecha) || a.tipo === 'bolsillo') continue;
    const v = num(a.valor);
    const texto = TIPOS_AJUSTE[a.tipo]?.texto || 'Ajuste';
    if (a.tipo === 'traslado') {
      filas.push({ fecha: a.fecha, tipo: texto, concepto: `${a.concepto || ''} → ${a.cuentaDestino}`, cuenta: norm(a.cuenta), entrada: 0, salida: v });
      filas.push({ fecha: a.fecha, tipo: texto, concepto: `${a.concepto || ''} ← ${a.cuenta}`, cuenta: norm(a.cuentaDestino), entrada: v, salida: 0 });
      continue;
    }
    const signo = a.tipo === 'ajuste_cierre' ? Math.sign(v) : (TIPOS_AJUSTE[a.tipo]?.signo ?? 0);
    const abs = Math.abs(v);
    filas.push({ fecha: a.fecha, tipo: texto, concepto: a.concepto || a.prestamista || '', cuenta: norm(a.cuenta), entrada: signo > 0 ? abs : 0, salida: signo < 0 ? abs : 0 });
  }
  return filas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

/** Entradas y salidas de los últimos meses (para la gráfica). */
export function flujoMensual({ entradas = [], salidas = [] }, meses = 6) {
  const hoy = new Date();
  const lista = [];
  for (let i = meses - 1; i >= 0; i -= 1) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    lista.push({ clave: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, etiqueta: d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''), entradas: 0, salidas: 0 });
  }
  const porClave = new Map(lista.map((m) => [m.clave, m]));
  for (const e of entradas) { const m = porClave.get(String(e.fecha).slice(0, 7)); if (m) m.entradas += e.valor; }
  for (const s of salidas) { const m = porClave.get(String(s.fecha).slice(0, 7)); if (m) m.salidas += s.valor; }
  return lista;
}
