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
export function aEvento(c, { uid, estId }) {
  const est = estadoDe(c);
  if (est === 'cancelada') return null;
  const bloqueo = Boolean(c.esBloqueo) || est === 'bloqueado';
  const ini = minutosDe(c.horaInicio || c.hora);
  if (ini == null || !c.fecha) return null;
  let dur = duracionDe(c);
  if (bloqueo) {
    const fin = minutosDe(c.horaFin);
    dur = Number(c.duracionTotal) || Number(c.duracion) || (fin != null && fin > ini ? fin - ini : 60);
  }
  const deEsta = c.establecimientoId === estId;
  const tipo = bloqueo ? 'bloqueo' : (c.origen === 'barberia' && deEsta ? 'cita' : 'personal');
  const editable = tipo === 'bloqueo'
    ? (c.barberoId === uid || c.profesionalId === uid)
    : tipo === 'cita' && ['pendiente', 'confirmada'].includes(est);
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
  finalizada: 'bg-emerald-50 text-emerald-900 border-emerald-500',
  inasistente: 'bg-slate-100 text-slate-500 border-slate-400',
  bloqueo: 'bg-slate-200 text-slate-700 border-slate-400',
  personal: 'bg-white text-slate-700 border-slate-300',
};
