// Cálculos de la agenda del barbero vinculado: días visibles, rango de horas y carriles.
import {
  deISO, duracionDe, estadoDe, minutosDe, pad, sumarDias,
} from '../../../barberias/utilBarberia';

export const VISTAS = [
  { id: 'dia', texto: 'Día', dias: 1 },
  { id: 'tres', texto: '3 días', dias: 3 },
  { id: 'semana', texto: 'Semana', dias: 7 },
];
export const PX_HORA = 64;
export const PPM = PX_HORA / 60;
export const PASO = 5;

export const ajustar = (min, paso = PASO) => Math.round(min / paso) * paso;
export const lunesDe = (iso) => sumarDias(iso, -((deISO(iso).getDay() + 6) % 7));

export function diasVisibles(vista, cursor) {
  const n = VISTAS.find((v) => v.id === vista)?.dias || 7;
  const inicio = vista === 'semana' ? lunesDe(cursor) : cursor;
  return Array.from({ length: n }, (_, i) => sumarDias(inicio, i));
}

const mes = (iso) => deISO(iso).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
export function tituloRango(dias) {
  const a = dias[0];
  const b = dias[dias.length - 1];
  if (a === b) return deISO(a).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
  const da = deISO(a).getDate();
  const db = deISO(b).getDate();
  return mes(a) === mes(b) ? `${da} – ${db} ${mes(b)}` : `${da} ${mes(a)} – ${db} ${mes(b)}`;
}
export const diaCorto = (iso) => deISO(iso).toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');

// "14:05" → "2:05"; con sufijo → "2:05 p. m."
export const horaCorta = (min, sufijo = false) => {
  const h = Math.floor(min / 60) % 24;
  return `${h % 12 || 12}:${pad(min % 60)}${sufijo ? (h >= 12 ? ' p. m.' : ' a. m.') : ''}`;
};

// Convierte una cita (o bloqueo) en un evento de la agenda.
export function aEvento(c, { uid, estId, catalogo }) {
  const est = estadoDe(c);
  if (est === 'cancelada') return null;
  const bloqueo = Boolean(c.esBloqueo) || est === 'bloqueado';
  const ini = minutosDe(c.horaInicio || c.hora);
  if (ini == null || !c.fecha) return null;
  let dur = duracionDe(c, catalogo);
  if (bloqueo) {
    const fin = minutosDe(c.horaFin);
    dur = Number(c.duracionTotal) || Number(c.duracion) || (fin != null && fin > ini ? fin - ini : 60);
  }
  const deEsta = c.establecimientoId === estId;
  const domicilio = c.origen === 'serviciosenlinea' || Boolean(c.solicitudId) || c.tipo === 'domicilio' || Boolean(c.esDomicilio);
  // Las reservas del enlace público del establecimiento también son citas suyas (no «Ocupado»).
  const delLocal = c.origen === 'barberia' || c.tipoReserva === 'link_barberia';
  const tipo = bloqueo ? 'bloqueo' : (delLocal && deEsta ? 'cita' : (delLocal ? 'personal' : (domicilio ? 'domicilio' : 'personal')));
  const abierta = ['pendiente', 'confirmada'].includes(est);
  // Domicilio agendado por el mismo profesional desde su agenda (no viene de una solicitud).
  const domicilioPropio = tipo === 'domicilio' && !c.solicitudId && c.origen === 'profesional';
  const editable = tipo === 'bloqueo'
    ? (c.barberoId === uid || c.profesionalId === uid)
    : tipo === 'cita' ? abierta : ((tipo === 'personal' && !delLocal && abierta) || (domicilioPropio && abierta));
  return { id: c.id, tipo, estado: est, fecha: String(c.fecha).slice(0, 10), ini, dur: Math.max(5, dur), fin: ini + Math.max(5, dur), cita: c, editable };
}

// Reparte los eventos que se cruzan en carriles lado a lado.
export function enCarriles(eventos) {
  const orden = [...eventos].sort((a, b) => a.ini - b.ini || b.dur - a.dur);
  const res = [];
  let grupo = [];
  let finGrupo = -1;
  const cerrar = () => {
    const carriles = [];
    grupo.forEach((e) => {
      let i = carriles.findIndex((f) => f <= e.ini);
      if (i < 0) { i = carriles.length; carriles.push(0); }
      carriles[i] = e.fin;
      e.carril = i;
    });
    grupo.forEach((e) => res.push({ ...e, carriles: carriles.length }));
    grupo = [];
  };
  orden.forEach((e) => {
    if (grupo.length && e.ini >= finGrupo) cerrar();
    grupo.push(e);
    finGrupo = Math.max(finGrupo, e.fin);
  });
  if (grupo.length) cerrar();
  return res;
}

export const COLOR_EVENTO = {
  pendiente: 'bg-amber-100 text-amber-950 border-amber-400',
  confirmada: 'bg-indigo-100 text-indigo-950 border-indigo-500',
  en_servicio: 'bg-teal-100 text-teal-950 border-teal-500',
  finalizada: 'bg-slate-100 text-slate-600 border-slate-400',
  inasistente: 'bg-red-50 text-red-800 border-red-500',
  bloqueo: 'bg-slate-200 text-slate-700 border-slate-400',
  personal: 'bg-white text-slate-700 border-slate-300',
};

// ---------- Colores por servicio ----------
const normaliza = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// Colores de reserva por tipo de servicio (mismos grupos que la carta de precios).
const POR_PALABRA = [
  [/asesor|visag|consult/, '#8b5cf6'],
  [/c&b|c & b|corte y barba|combo|paquete|boda|honor|supremo|especial/, '#10b981'],
  [/ceja|facial|mask|mascarilla|depila|limpieza|skin|magnetic|hidroplast|ritual|oreja|nariz/, '#eab308'],
  [/color|keratina|alisado|ondulado|trenz|matiz|decolor|tinte/, '#ef4444'],
  [/mano|pie|semiperm|unas/, '#14b8a6'],
  [/barba|bigote|moustache|rasura|afeit/, '#f59e0b'],
  [/corte|peinado|freestyle|blower|cabello|capilar/, '#7c3aed'],
];
const PALETA = ['#7c3aed', '#0ea5e9', '#f59e0b', '#10b981', '#ec4899', '#ef4444', '#14b8a6', '#6366f1'];

// Color del servicio: el que la barbería le asignó; si no tiene, uno según el tipo de servicio.
export function colorDeServicio(nombre, catalogo = []) {
  const n = normaliza(nombre);
  const def = (catalogo || []).find((s) => normaliza(s?.nombre) === n);
  if (def?.color && /^#[0-9a-f]{6}$/i.test(def.color)) return def.color;
  const hit = POR_PALABRA.find(([re]) => re.test(n));
  if (hit) return hit[1];
  let h = 0;
  for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return PALETA[h % PALETA.length];
}

// Divide una cita en un recuadro por servicio, uno debajo del otro, con su color.
export function segmentosDe(c, ini, dur, catalogo = []) {
  const lista = (Array.isArray(c.servicios) ? c.servicios : [])
    .map((s) => (typeof s === 'string' ? { nombre: s } : s))
    .filter((s) => s?.nombre);
  const base = lista.length ? lista : [{ nombre: c.servicio || 'Servicio', duracion: dur }];
  const durs = base.map((s) => Number(s.duracion) || 0);
  const suma = durs.reduce((a, b) => a + b, 0);
  // Si las duraciones no cuadran con la cita, se reparten en proporción (o por partes iguales).
  const escala = suma > 0 ? dur / suma : 0;
  let t = ini;
  return base.map((s, i) => {
    const d = i === base.length - 1 ? ini + dur - t : Math.max(5, Math.round(escala ? durs[i] * escala : dur / base.length));
    const seg = { nombre: s.nombre, ini: t, dur: d, color: s.color && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : colorDeServicio(s.nombre, catalogo), precio: Number(s.precio) || 0 };
    t += d;
    return seg;
  });
}
