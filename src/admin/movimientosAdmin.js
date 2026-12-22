// Movimientos de cada cuenta para el administrador: qué hizo, cuándo y con qué valor.
// Se arma con lo que el admin ya escucha (citas, billetera, membresías, vinculaciones y perfiles).
import { aMs } from '../components/actividad';
import { barberoDe, clienteDe, fechaDe, precioDe, servicioDe } from '../barberias/utilBarberia';
import { fechaRegistro, nombreDe } from './datosAdmin';

const DIA = 864e5;
export const esDomicilio = (c = {}) => Boolean(c.esDomicilio || c.origen === 'serviciosenlinea' || c.solicitudId || c.tipo === 'domicilio'
  || (!c.establecimientoId && (c.direccion || c.direccionRegistrada || c.tipoReserva === 'link_profesional')));
const idProfDeRegistro = (w) => w.barberId || w.barberoId || w.profesionalId || '';
const estadoDe = (c) => String(c.estado || '').toLowerCase();
const FINAL = ['finalizada', 'finalizado', 'completada', 'completado'];
const TXT_ESTADO = { pendiente: 'pendiente', confirmada: 'confirmada', aceptada: 'confirmada', cancelada: 'cancelada', cancelado: 'cancelada', 'en curso': 'en curso', en_curso: 'en curso', finalizada: 'finalizada', finalizado: 'finalizada', completada: 'finalizada', completado: 'finalizada' };
// Momento de la cita: cuando se atendió (fecha + hora) o cuando se creó.
const msCita = (c) => Math.max(aMs(c.finalizadaEn || c.finalizadoEn), aMs(c.actualizadoEn), aMs(c.createdAt || c.creadoEn)) || aMs(`${fechaDe(c)}T${String(c.hora || '12:00').slice(0, 5)}:00`);

// Lista de movimientos (más recientes primero). tipo: 'profesional' | 'establecimiento'.
export function movimientosDe(tipo, item, datos, limite = 60) {
  if (!item) return [];
  const id = item.id;
  const lista = [];
  const citas = (datos.citas || []).filter((c) => !c.esBloqueo && (tipo === 'profesional' ? barberoDe(c) === id : c.establecimientoId === id));
  citas.forEach((c) => {
    const est = estadoDe(c);
    const dom = esDomicilio(c);
    lista.push({
      id: `c${c.id}`, ms: msCita(c), clase: FINAL.includes(est) ? 'finalizada' : est.startsWith('cancel') ? 'cancelada' : 'cita',
      titulo: `${dom ? 'Domicilio' : 'Cita'} ${TXT_ESTADO[est] || est || 'agendada'}`,
      detalle: [clienteDe(c), servicioDe(c), `para el ${fechaDe(c)}${c.hora ? ` ${c.hora}` : ''}`].filter(Boolean).join(' · '),
      monto: precioDe(c) || 0, domicilio: dom,
    });
  });
  const registros = (datos.wallet || []).filter((w) => w.total !== undefined && (tipo === 'profesional' ? idProfDeRegistro(w) === id : w.establecimientoId === id));
  registros.forEach((w) => lista.push({
    id: `w${w.id}`, ms: Math.max(aMs(w.createdAt), aMs(w.fecha)), clase: 'registro',
    titulo: w.esProducidoDomicilio ? 'Producido a domicilio' : w.esProducidoDia ? 'Producido del día' : 'Registro de finanzas',
    detalle: [w.cliente && w.cliente !== 'Producido a domicilio' ? w.cliente : '', w.servicio, w.fecha].filter(Boolean).join(' · '),
    monto: Number(w.total) || 0, domicilio: Boolean(w.esDomicilio),
  }));
  (datos.pagosMembresia || []).filter((p) => (tipo === 'profesional' ? p.profesionalId === id : p.establecimientoId === id)).forEach((p) => lista.push({
    id: `p${p.id}`, ms: Math.max(aMs(p.revisadoEn), aMs(p.creadoEn || p.createdAt)), clase: 'membresia',
    titulo: `Pago de membresía ${p.estado === 'aprobado' ? 'aprobado' : p.estado === 'rechazado' ? 'rechazado' : 'por aprobar'}`,
    detalle: [p.plan, p.meses ? `${p.meses} mes${p.meses === 1 ? '' : 'es'}` : ''].filter(Boolean).join(' · '), monto: Number(p.cop) || 0,
  }));
  (datos.vinculaciones || []).filter((v) => (tipo === 'profesional' ? v.barberoId === id : v.establecimientoId === id)).forEach((v) => lista.push({
    id: `v${v.id}`, ms: aMs(v.hasta), clase: 'vinculo', titulo: 'Fin de vinculación',
    detalle: tipo === 'profesional' ? v.establecimientoNombre : v.barberoNombre,
  }));
  if (item.ultimaActividad) lista.push({ id: 'ua', ms: aMs(item.ultimaActividad), clase: 'panel', titulo: 'Abrió su panel', detalle: '' });
  if (item.reactivadoEn) lista.push({ id: 'ra', ms: aMs(item.reactivadoEn), clase: 'panel', titulo: 'Reactivó su cuenta', detalle: '' });
  const reg = fechaRegistro(item);
  if (reg) lista.push({ id: 'reg', ms: reg.getTime(), clase: 'registro-cuenta', titulo: 'Se registró en VISARKA', detalle: '' });
  return lista.filter((m) => m.ms > 0).sort((a, b) => b.ms - a.ms).slice(0, limite);
}

// Cuentas (profesionales y establecimientos habilitados) con movimiento en los últimos `dias`.
export function cuentasActivas(datos, dias = 7) {
  const desde = Date.now() - dias * DIA;
  const res = [];
  const revisar = (lista, tipo) => lista.filter((x) => !x.inhabilitado).forEach((item) => {
    const movs = movimientosDe(tipo, item, datos, 200).filter((m) => m.ms >= desde && m.ms <= Date.now() + DIA && m.clase !== 'registro-cuenta');
    if (movs.length) res.push({ tipo, item, nombre: tipo === 'profesional' ? nombreDe(item) : item.nombre || 'Establecimiento', movs, ultimo: movs[0].ms });
  });
  revisar(datos.profesionales || [], 'profesional');
  revisar(datos.establecimientos || [], 'establecimiento');
  return res.sort((a, b) => b.ultimo - a.ultimo);
}

// Profesionales con domicilios en los últimos `dias`: citas activas o finalizadas y producido manual.
export function panoramaDomicilios(datos, dias = 30) {
  const desde = Date.now() - dias * DIA;
  const desdeIso = new Date(desde).toISOString().slice(0, 10);
  const porProf = new Map();
  const fila = (id) => {
    if (!porProf.has(id)) porProf.set(id, { id, activas: 0, finalizadas: 0, manual: 0, total: 0, ultimo: 0 });
    return porProf.get(id);
  };
  (datos.citas || []).forEach((c) => {
    if (c.esBloqueo || !esDomicilio(c)) return;
    const id = barberoDe(c);
    if (!id || (fechaDe(c) < desdeIso && msCita(c) < desde)) return;
    const est = estadoDe(c);
    if (est.startsWith('cancel')) return;
    const f = fila(id);
    if (FINAL.includes(est)) { f.finalizadas += 1; f.total += precioDe(c) || 0; } else f.activas += 1;
    f.ultimo = Math.max(f.ultimo, msCita(c));
  });
  (datos.wallet || []).forEach((w) => {
    if (!w.esDomicilio || w.total === undefined || String(w.fecha || '') < desdeIso) return;
    const id = idProfDeRegistro(w);
    if (!id) return;
    const f = fila(id);
    f.manual += Number(w.cantidadServicios) || 1;
    f.total += Number(w.total) || 0;
    f.ultimo = Math.max(f.ultimo, aMs(w.createdAt), aMs(w.fecha));
  });
  const profes = new Map((datos.profesionales || []).map((p) => [p.id, p]));
  return [...porProf.values()].filter((f) => profes.has(f.id)).map((f) => ({ ...f, item: profes.get(f.id), nombre: nombreDe(profes.get(f.id)) }))
    .sort((a, b) => b.total - a.total || b.ultimo - a.ultimo);
}

export const cuandoFue = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const hora = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  if (d >= hoy) return `Hoy · ${hora}`;
  if (d >= hoy.getTime() - DIA) return `Ayer · ${hora}`;
  return `${d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: d.getFullYear() === hoy.getFullYear() ? undefined : 'numeric' })} · ${hora}`;
};
