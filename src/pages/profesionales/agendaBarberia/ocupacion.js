// Qué horas están ocupadas en la agenda del profesional y qué huecos quedan libres.
import { minutosDe, minutosDeDuracion } from '../../../barberias/utilBarberia';
import { aEvento, segmentosDe } from './utilAgenda';

export const numero = (v) => Number(String(v ?? '').replace(/[^0-9.-]+/g, '')) || 0;
export const duracionServicio = (s) => minutosDeDuracion(s?.duracion) || 45;

// Registro manual de Finanzas → evento de la agenda (un recuadro por servicio).
export function registroAEvento(r, propios = []) {
  const fecha = String(r.fecha || '').slice(0, 10);
  if (!fecha || r.esProducidoDia) return null;
  let ini = minutosDe(r.hora);
  if (ini == null) { const d = new Date(r.createdAt || 0); ini = Number.isNaN(d.getTime()) ? 720 : d.getHours() * 60 + d.getMinutes(); }
  const nombres = String(r.servicio || 'Servicio').split(/\s*\+\s*|\s*,\s*/).filter(Boolean);
  const lista = nombres.map((n) => {
    const def = propios.find((s) => String(s.nombre || '').toLowerCase() === n.toLowerCase());
    return { nombre: n, duracion: def ? duracionServicio(def) : 30, color: def?.color };
  });
  // Si al guardarlo se ajustó a un hueco, manda la duración guardada.
  const suma = lista.reduce((a, b) => a + b.duracion, 0);
  const guardada = minutosDeDuracion(r.duracion);
  const dur = r.duracionAjustada && guardada ? guardada : Math.max(15, guardada, suma);
  const cita = { ...r, clienteNombre: r.cliente || 'Cliente', servicios: lista };
  return { id: `w_${r.id}`, tipo: 'registro', estado: 'finalizada', fecha, ini, dur, fin: ini + dur, cita, editable: false, segmentos: segmentosDe(cita, ini, dur, propios) };
}

// Duración de un servicio nuevo según lo elegido (30 min si no se sabe).
export function duracionDeSeleccion(seleccionados = [], propios = []) {
  const total = seleccionados.reduce((a, s) => {
    const def = propios.find((p) => String(p.nombre || '').toLowerCase() === String(s.nombre || s.servicio || '').toLowerCase());
    return a + duracionServicio(def || s);
  }, 0);
  return total > 0 ? total : 30;
}

const nombreDe = (ev) => (ev.tipo === 'bloqueo' ? (ev.cita.motivo || 'Bloqueo') : (ev.cita.clienteNombre || ev.cita.nombreCliente || ev.cita.cliente || 'Cliente'));

// Intervalos ocupados de un día: citas (no canceladas), bloqueos y registros manuales.
export function ocupadosDelDia({ fecha, uid, citas = [], registros = [], propios = [], excluirId }) {
  const evs = [
    ...citas.filter((c) => !c.barberoId || c.barberoId === uid || c.profesionalId === uid).map((c) => aEvento(c, { uid, estId: c.establecimientoId })),
    ...registros.filter((r) => r.id !== excluirId).map((r) => registroAEvento(r, propios)),
  ].filter((e) => e && e.fecha === fecha);
  return evs.map((e) => ({ ini: e.ini, fin: e.fin, texto: nombreDe(e), tipo: e.tipo })).sort((a, b) => a.ini - b.ini);
}

export const choca = (ocupados, ini, dur) => ocupados.find((o) => ini < o.fin && ini + dur > o.ini) || null;

// Huecos libres del día (mín. 10 min), los más cercanos a la hora pedida primero.
export function huecosLibres(ocupados, { cerca = 0, desde = 360, hasta = 1380, minimo = 10 } = {}) {
  const huecos = [];
  let t = desde;
  ocupados.forEach((o) => {
    if (o.ini - t >= minimo) huecos.push({ ini: t, fin: o.ini });
    t = Math.max(t, o.fin);
  });
  if (hasta - t >= minimo) huecos.push({ ini: t, fin: hasta });
  return huecos
    .map((h) => ({ ...h, largo: h.fin - h.ini }))
    .sort((a, b) => Math.abs(a.ini - cerca) - Math.abs(b.ini - cerca));
}
