// Utilidades del panel de barberías: fechas, horas, dinero, estados y finanzas.

export const DIAS = [
  { id: 'lunes', corto: 'Lun' }, { id: 'martes', corto: 'Mar' }, { id: 'miercoles', corto: 'Mié' },
  { id: 'jueves', corto: 'Jue' }, { id: 'viernes', corto: 'Vie' }, { id: 'sabado', corto: 'Sáb' }, { id: 'domingo', corto: 'Dom' },
];
const DIA_DE_JS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

export const pad = (n) => String(n).padStart(2, '0');
export const isoFecha = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoyISO = () => isoFecha(new Date());
export const deISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const sumarDias = (iso, n) => { const d = deISO(iso); d.setDate(d.getDate() + n); return isoFecha(d); };
export const diaSemana = (iso) => DIA_DE_JS[deISO(iso).getDay()];
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const fechaLarga = (iso) => mayuscula(deISO(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));
export const fechaCorta = (iso) => deISO(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });

export const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;

// "3:30 p. m.", "15:30", "3:30 PM" → minutos desde medianoche.
export function minutosDe(hora) {
  const t = String(hora || '').trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
  const m = t.match(/(\d{1,2})(?::(\d{2}))?/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const pm = /p ?m/.test(t);
  const am = /a ?m/.test(t);
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  return h * 60 + min;
}
export const hhmm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export function hora12(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
}

// Precio de una cita: número o texto como "$45.000 COP".
export function precioDe(c) {
  // precioTotal va primero: es el que se actualiza cuando se agregan o quitan servicios.
  for (const v of [c.precioTotal, c.precio, c.total, c.valor]) {
    if (typeof v === 'number' && v > 0) return v;
    if (typeof v === 'string' && /\d/.test(v)) {
      const n = Number(v.replace(/,\d{1,2}$/, '').replace(/[^\d]/g, ''));
      if (n > 0) return n;
    }
  }
  if (Array.isArray(c.servicios)) return c.servicios.reduce((a, s) => a + (Number(s?.precio) || 0), 0);
  return 0;
}
// Minutos de un valor de duración: 90, "90", "90 min", "1 h 30 min", "1:30". "interno" u otro texto = 0.
export function minutosDeDuracion(v) {
  if (typeof v === 'number') return v > 0 ? v : 0;
  const t = String(v ?? '').toLowerCase().trim();
  if (!t) return 0;
  const reloj = t.match(/^(\d{1,2}):(\d{2})$/);
  if (reloj) return Number(reloj[1]) * 60 + Number(reloj[2]);
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*h/);
  const m = t.match(/(\d+)\s*m/);
  if (h || m) return Math.round((h ? parseFloat(h[1].replace(',', '.')) * 60 : 0) + (m ? Number(m[1]) : 0));
  const n = parseInt(t, 10);
  return n > 0 ? n : 0;
}
// Lo que suman los servicios de la cita (con su duración guardada o la del catálogo).
export function duracionServicios(c, catalogo = []) {
  const lista = Array.isArray(c?.servicios) && c.servicios.length ? c.servicios : (c?.servicio ? String(c.servicio).split(/\s*,\s*|\s*\+\s*/) : []);
  const cat = Array.isArray(catalogo) ? catalogo : [];
  return lista.reduce((a, s) => {
    const x = typeof s === 'string' ? { nombre: s.replace(/\s+x(\d+)$/i, '') , veces: Number((s.match(/\s+x(\d+)$/i) || [])[1]) || 1 } : (s || {});
    const def = cat.find((k) => String(k?.nombre || '').toLowerCase() === String(x.nombre || '').toLowerCase());
    return a + (minutosDeDuracion(x.duracion) || minutosDeDuracion(def?.duracion)) * (x.veces || 1);
  }, 0);
}
// Duración real de una cita: si nadie la ajustó a mano, ocupa al menos lo que suman sus servicios.
export const duracionDe = (c, catalogo) => {
  const guardada = Math.max(minutosDeDuracion(c.duracion), minutosDeDuracion(c.duracionTotal));
  if (c.duracionManual && guardada) return guardada;
  return Math.max(guardada, duracionServicios(c, catalogo)) || 30;
};
export const fechaDe = (c) => String(c.fecha || c.fechaStr || '').slice(0, 10);
export const barberoDe = (c) => c.barberoId || c.profesionalId || c.barberId || '';
export const clienteDe = (c) => (c.esBloqueo ? `🔒 ${c.motivo || 'Bloqueo'}` : c.clienteNombre || c.cliente || c.nombreCliente || 'Cliente');
// Cuántos servicios incluye una cita o un registro (una cita con 3 servicios cuenta 3).
// Un combo cuenta como un solo servicio (o los que diga su «cuenta como»), sin importar cuántos traiga.
// Solo los combos agendados desde que existe esta regla (traen comboCuenta); los anteriores no cambian.
export function contarRenglones(l = [], tipoDe = () => null) {
  const combos = new Set();
  return l.reduce((a, s, i) => {
    if (s && typeof s === 'object' && s.comboId && Number(s.comboCuenta) > 0) {
      const k = `${s.comboId}|${s.comboN ?? 0}`;
      if (combos.has(k)) return a;
      combos.add(k);
      return a + (Number(s.comboCuenta) > 0 ? Number(s.comboCuenta) : 1);
    }
    if (tipoDe(s, i) === 'complementario') return a;
    return a + (Number(s?.cantidad) > 0 ? Number(s.cantidad) : 1);
  }, 0);
}
export const cantidadServicios = (c) => {
  if (Number(c?.cantidadServicios) > 0) return Number(c.cantidadServicios);
  const l = Array.isArray(c?.servicios) && c.servicios.length ? c.servicios : (Array.isArray(c?.serviciosArray) ? c.serviciosArray : []);
  if (l.length) return Math.max(1, contarRenglones(l));
  return 1;
};

// Tipo de conteo de un servicio del catálogo del establecimiento: 'independiente' (cada unidad
// cuenta como un servicio) o 'complementario' (acompaña a otro y no suma al conteo).
const claveServicio = (s) => String(typeof s === 'string' ? s : s?.nombre || '').trim().toLowerCase();
export function tipoConteoDe(s, catalogo = []) {
  if (s && typeof s === 'object' && s.tipoConteo) return s.tipoConteo;
  const id = typeof s === 'object' ? s?.id || s?.servicioId : null;
  const m = (catalogo || []).find((x) => (id && x?.id === id) || claveServicio(x) === claveServicio(s));
  return m?.tipoConteo || null;
}
// Servicios que cuenta una cita al finalizar según la clasificación del catálogo.
// null si ningún servicio de la cita está clasificado (se cuenta como siempre).
export function cantidadConTipos(c, catalogo = []) {
  const l = Array.isArray(c?.servicios) && c.servicios.length ? c.servicios : [];
  if (!l.length) return null;
  const tipos = l.map((s) => tipoConteoDe(s, catalogo));
  if (!tipos.some(Boolean) && !l.some((s) => s?.comboId && Number(s.comboCuenta) > 0)) return null;
  return Math.max(1, contarRenglones(l, (_, i) => tipos[i]));
}

// Nombres de cada servicio de una cita, uno por unidad.
export const nombresServicios = (c) => {
  const l = Array.isArray(c?.servicios) && c.servicios.length ? c.servicios : [];
  if (!l.length) return [c?.servicio || 'Servicio'];
  return l.flatMap((s) => Array.from({ length: Number(s?.cantidad) > 0 ? Number(s.cantidad) : 1 }, () => (typeof s === 'string' ? s : s?.nombre || 'Servicio')));
};

export const servicioDe = (c) => {
  if (Array.isArray(c.servicios) && c.servicios.length) return c.servicios.map((s) => (typeof s === 'string' ? s : s?.nombre)).filter(Boolean).join(', ');
  return c.servicio || 'Servicio';
};

// Estados normalizados de una cita.
export const ESTADOS = {
  pendiente: { texto: 'Pendiente', chip: 'bg-amber-50 text-amber-700 ring-amber-200', bloque: 'bg-amber-400', borde: 'border-amber-500' },
  confirmada: { texto: 'Confirmada', chip: 'bg-blue-50 text-blue-700 ring-blue-200', bloque: 'bg-blue-500', borde: 'border-blue-600' },
  en_servicio: { texto: 'En servicio', chip: 'bg-violet-50 text-violet-700 ring-violet-200', bloque: 'bg-violet-500', borde: 'border-violet-600' },
  finalizada: { texto: 'Finalizada', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', bloque: 'bg-emerald-500', borde: 'border-emerald-600' },
  cancelada: { texto: 'Cancelada', chip: 'bg-rose-50 text-rose-700 ring-rose-200', bloque: 'bg-rose-400', borde: 'border-rose-500' },
  inasistente: { texto: 'No asistió', chip: 'bg-slate-100 text-slate-600 ring-slate-200', bloque: 'bg-slate-400', borde: 'border-slate-500' },
  bloqueado: { texto: 'Bloqueo', chip: 'bg-slate-100 text-slate-600 ring-slate-200', bloque: 'bg-slate-300', borde: 'border-slate-400' },
};
export function estadoDe(c) {
  const e = String(c.estado || '').toLowerCase().trim();
  const etapa = String(c.etapa || '').toLowerCase();
  if (['finalizada', 'finalizado', 'completada', 'completado'].includes(e) || etapa === 'finalizada') return 'finalizada';
  if (['cancelada', 'cancelado', 'rechazada', 'expirada'].includes(e)) return 'cancelada';
  if (['inasistente', 'no_asistio', 'noasistio'].includes(e)) return 'inasistente';
  if (e === 'bloqueado' || c.esBloqueo) return 'bloqueado';
  if (e === 'en_servicio' || etapa === 'en_servicio') return 'en_servicio';
  if (['confirmada', 'confirmado', 'aceptada'].includes(e)) return 'confirmada';
  return 'pendiente';
}

export const METODOS_PAGO = [
  { id: 'efectivo', texto: 'Efectivo' }, { id: 'transferencia', texto: 'Transferencia' },
  { id: 'tarjeta', texto: 'Tarjeta' }, { id: 'nequi', texto: 'Nequi / Daviplata' },
];

export const CATEGORIAS_GASTO = ['Arriendo', 'Servicios públicos', 'Productos e insumos', 'Pago a barberos', 'Nómina', 'Publicidad', 'Mantenimiento', 'Impuestos', 'Otros'];

export const porcentajeBarbero = (b) => {
  const n = Number(b?.porcentaje ?? b?.comisionBarbero);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 100) : 50;
};

// Horario base de la barbería y turno de cada barbero.
export const HORARIO_DEFECTO = Object.fromEntries(DIAS.map((d) => [d.id, { abierto: d.id !== 'domingo', inicio: '08:00', fin: '20:00' }]));

export function horarioDia(est, iso) {
  const dia = diaSemana(iso);
  const h = est?.horarioBarberia?.[dia] || HORARIO_DEFECTO[dia];
  return { abierto: h.abierto !== false, inicio: minutosDe(h.inicio) ?? 480, fin: minutosDe(h.fin) ?? 1200 };
}

// ¿El barbero trabaja ese día? (turno semanal + días libres puntuales)
export function turnoBarbero(est, barberoId, iso) {
  const t = est?.turnos?.[barberoId] || {};
  const libre = (t.libres || []).find((l) => l.fecha === iso);
  if (libre) return { trabaja: false, motivo: libre.motivo || 'Día libre' };
  const dia = diaSemana(iso);
  const semana = t.semana?.[dia];
  const base = horarioDia(est, iso);
  if (semana) {
    if (semana.trabaja === false) return { trabaja: false, motivo: 'Descanso semanal' };
    return { trabaja: true, inicio: minutosDe(semana.inicio) ?? base.inicio, fin: minutosDe(semana.fin) ?? base.fin };
  }
  if (!base.abierto) return { trabaja: false, motivo: 'Barbería cerrada' };
  return { trabaja: true, inicio: base.inicio, fin: base.fin };
}

// Rango de fechas de cada periodo de reportes.
export function rangoPeriodo(periodo, desde, hasta) {
  const hoy = hoyISO();
  const d = deISO(hoy);
  if (periodo === 'hoy') return [hoy, hoy];
  if (periodo === 'ayer') { const a = sumarDias(hoy, -1); return [a, a]; }
  if (periodo === 'semana') { const dow = (d.getDay() + 6) % 7; return [sumarDias(hoy, -dow), sumarDias(hoy, 6 - dow)]; }
  if (periodo === 'quincena') {
    const y = d.getFullYear(); const m = d.getMonth();
    return d.getDate() <= 15 ? [isoFecha(new Date(y, m, 1)), isoFecha(new Date(y, m, 15))] : [isoFecha(new Date(y, m, 16)), isoFecha(new Date(y, m + 1, 0))];
  }
  if (periodo === 'mes') return [isoFecha(new Date(d.getFullYear(), d.getMonth(), 1)), isoFecha(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  return [desde || hoy, hasta || desde || hoy];
}
export const enRango = (iso, [a, b]) => iso >= a && iso <= b;

// Finanzas del periodo: ingresos, comisiones, gastos, utilidad y detalle por barbero.
export function calcularFinanzas({ citas, registros, gastos, equipo, rango }) {
  const porBarbero = new Map(equipo.map((b) => [b.id, { barbero: b, servicios: 0, bruto: 0, comision: 0, propinas: 0, cancelaciones: 0, pagado: 0 }]));
  const fila = (id) => {
    if (!porBarbero.has(id)) porBarbero.set(id, { barbero: { id, nombre: 'Barbero' }, servicios: 0, bruto: 0, comision: 0, propinas: 0, cancelaciones: 0, pagado: 0 });
    return porBarbero.get(id);
  };
  const metodos = {};
  const porServicio = {};
  const porDia = {};
  let bruto = 0; let comisiones = 0; let propinas = 0; let finalizadas = 0; let canceladas = 0; let inasistencias = 0;

  citas.forEach((c) => {
    const f = fechaDe(c);
    if (!enRango(f, rango)) return;
    const est = estadoDe(c);
    const id = barberoDe(c);
    if (est === 'cancelada') { canceladas += 1; if (id) fila(id).cancelaciones += 1; return; }
    if (est === 'inasistente') { inasistencias += 1; return; }
    if (est !== 'finalizada') return;
    const valor = precioDe(c);
    const r = fila(id);
    const pct = c.porcentajeBarbero ?? porcentajeBarbero(r.barbero);
    const com = Math.round(valor * pct / 100);
    const prop = Number(c.propina) || 0;
    const n = cantidadServicios(c);
    finalizadas += n; bruto += valor; comisiones += com; propinas += prop;
    r.servicios += n; r.bruto += valor; r.comision += com; r.propinas += prop;
    const met = c.metodoPago || 'sin registrar';
    metodos[met] = (metodos[met] || 0) + valor;
    nombresServicios(c).forEach((srv) => { porServicio[srv] = (porServicio[srv] || 0) + 1; });
    porDia[f] = (porDia[f] || 0) + valor;
  });

  // Servicios que el barbero registró desde su propia billetera.
  registros.forEach((w) => {
    const f = String(w.fecha || '').slice(0, 10);
    if (!enRango(f, rango)) return;
    const valor = Number(w.total) || 0;
    const com = Number(w.ganancias) || Math.round(valor * porcentajeBarbero(fila(w.barberId).barbero) / 100);
    const r = fila(w.barberId);
    // Un "producido del día" trae cuántos servicios agrupa.
    const n = Number(w.cantidadServicios) > 0 ? Number(w.cantidadServicios) : 1;
    finalizadas += n; bruto += valor; comisiones += com;
    r.servicios += n; r.bruto += valor; r.comision += com;
    metodos['sin registrar'] = (metodos['sin registrar'] || 0) + valor;
    const srv = w.servicio || 'Servicio';
    porServicio[srv] = (porServicio[srv] || 0) + n;
    porDia[f] = (porDia[f] || 0) + valor;
  });

  let totalGastos = 0;
  const gastosPorCategoria = {};
  gastos.forEach((g) => {
    const f = String(g.fecha || '').slice(0, 10);
    if (!enRango(f, rango)) return;
    const m = Number(g.monto) || 0;
    totalGastos += m;
    gastosPorCategoria[g.categoria || 'Otros'] = (gastosPorCategoria[g.categoria || 'Otros'] || 0) + m;
    if (g.barberoId && porBarbero.has(g.barberoId)) porBarbero.get(g.barberoId).pagado += m;
  });

  const pagosBarberos = gastos.filter((g) => g.barberoId && enRango(String(g.fecha || '').slice(0, 10), rango)).reduce((a, g) => a + (Number(g.monto) || 0), 0);
  const otrosGastos = totalGastos - pagosBarberos;
  const utilidad = bruto - comisiones - otrosGastos;

  return {
    bruto, comisiones, propinas, finalizadas, canceladas, inasistencias, totalGastos, otrosGastos, pagosBarberos, utilidad,
    ticket: finalizadas ? Math.round(bruto / finalizadas) : 0,
    metodos, gastosPorCategoria,
    porServicio: Object.entries(porServicio).sort((a, b) => b[1] - a[1]),
    porDia,
    // Los barberos desvinculados solo aparecen si tienen movimientos en el periodo (números congelados).
    barberos: [...porBarbero.values()].filter((r) => !r.barbero.exVinculado || r.servicios || r.bruto || r.pagado || r.cancelaciones).sort((a, b) => b.bruto - a.bruto),
  };
}

export const iniciales = (t = '') => String(t).split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'B';
export const nombreBarbero = (b) => b?.nombre || b?.nombreCompleto || b?.email?.split('@')[0] || 'Barbero';

// Citas de un día, con hora de inicio, duración y estado ya calculados.
// Bloqueos de horario de los barberos (almuerzo, llegar tarde, día libre…) de una fecha.
export function bloqueosDelDia(citas, fecha) {
  return citas
    .filter((c) => fechaDe(c) === fecha && estadoDe(c) === 'bloqueado')
    .map((c) => ({ ...c, _ini: minutosDe(c.horaInicio || c.hora) ?? 0, _dur: Number(c.duracionTotal) || duracionDe(c) }));
}
export function citasDelDia(citas, fecha) {
  return citas
    .filter((c) => fechaDe(c) === fecha && estadoDe(c) !== 'bloqueado')
    .map((c) => ({ ...c, _ini: minutosDe(c.hora) ?? 0, _dur: duracionDe(c), _est: estadoDe(c) }))
    .sort((a, b) => a._ini - b._ini);
}

// Ingresos del establecimiento (lo que le queda después de comisiones), para la meta automática.
export function ingresosEstablecimiento({ citas = [], registros = [], equipo = [] }) {
  const porId = new Map(equipo.map((b) => [b.id, b]));
  const pct = (id) => porcentajeBarbero(porId.get(id) || { id });
  const lista = [];
  citas.forEach((c) => {
    if (estadoDe(c) !== 'finalizada') return;
    const valor = precioDe(c);
    const com = Math.round(valor * (c.porcentajeBarbero ?? pct(barberoDe(c))) / 100);
    lista.push({ fecha: fechaDe(c), ganancias: valor - com });
  });
  registros.forEach((w) => {
    const valor = Number(w.total) || 0;
    const com = Number(w.ganancias) || Math.round(valor * pct(w.barberId) / 100);
    lista.push({ fecha: String(w.fecha || '').slice(0, 10), ganancias: valor - com });
  });
  return lista;
}
