// Funciones de agenda profesional: tiempos de limpieza y de reposo, reglas de reserva en línea,
// recordatorios por WhatsApp, citas que se repiten y sugerencia de la próxima visita.
import { numeroWhatsApp } from '../components/ubicacion/moneda';
import { deISO, duracionDe, estadoDe, fechaDe, fechaLarga, hora12, isoFecha, minutosDe, sumarDias } from './utilBarberia';

// ───────── Tiempos extra de cada servicio ─────────
// limpieza: minutos después del servicio en que el profesional queda ocupado (no se cobran).
// espera: reposo dentro del servicio (tinte, keratina). { desde: min tras empezar, min: cuánto dura }.
// Durante el reposo el profesional queda libre para otra cita corta.
export const LIMPIEZAS = [0, 5, 10, 15, 20, 30];

export function tiemposDeServicios(lista = [], catalogo = []) {
  let t = 0; let limpieza = 0; let espera = null;
  lista.forEach((s) => {
    const def = catalogo.find((k) => String(k?.nombre || '').toLowerCase() === String(s?.nombre || '').toLowerCase()) || {};
    const dur = Number(s.duracion ?? s.duracionMin ?? def.duracion) || 30;
    const veces = Number(s.cantidad) || 1;
    for (let i = 0; i < veces; i += 1) {
      const e = def.espera || s.espera;
      if (!espera && e && Number(e.min) > 0 && Number(e.desde) >= 0 && Number(e.desde) + Number(e.min) <= dur) {
        espera = { desde: t + Number(e.desde), min: Number(e.min) };
      }
      t += dur;
    }
    limpieza = Math.max(limpieza, Number(def.limpieza ?? s.limpieza) || 0);
  });
  return { limpieza, espera };
}

// Tramos en que la cita ocupa al profesional: [[inicio, fin], ...], ya con limpieza y sin el reposo.
export function rangosDeCita(c, catalogo) {
  const ini = minutosDe(c.horaInicio || c.hora);
  if (ini == null) return [];
  const fin = ini + duracionDe(c, catalogo) + (Number(c.limpieza) || 0);
  const e = c.espera;
  if (e && Number(e.min) > 0) {
    const a = ini + Number(e.desde); const b = a + Number(e.min);
    if (a > ini && b < fin) return [[ini, a], [b, fin]];
  }
  return [[ini, fin]];
}
// Tramos de una cita nueva que aún no existe.
export function rangosNuevos(ini, duracion, { limpieza = 0, espera = null } = {}) {
  const fin = ini + duracion + (Number(limpieza) || 0);
  if (espera && Number(espera.min) > 0) {
    const a = ini + Number(espera.desde); const b = a + Number(espera.min);
    if (a > ini && b < fin) return [[ini, a], [b, fin]];
  }
  return [[ini, fin]];
}
export const cruzan = (a, b) => a.some(([x, y]) => b.some(([u, v]) => x < v && u < y));

// ───────── Reglas de reserva en línea ─────────
export const REGLAS_DEFECTO = {
  anticipacionMin: 60, // no se puede reservar con menos de esto
  diasMax: 60, // hasta cuántos días adelante
  intervalo: 30, // cada cuántos minutos se ofrecen horas
  cancelarHoras: 12, // el cliente cancela o mueve solo hasta X horas antes (0 = cuando quiera)
  anticipo: { activo: false, porcentaje: 30, desde: 0 }, // anticipo para reservas desde cierto valor
};
export function reglasDe(est = {}) {
  const r = est.reglasReserva || {};
  return { ...REGLAS_DEFECTO, ...r, anticipo: { ...REGLAS_DEFECTO.anticipo, ...(r.anticipo || {}) } };
}
export const OPCIONES_ANTICIPACION = [[0, 'Sin mínimo'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [720, '12 horas'], [1440, '1 día']];
export const OPCIONES_DIAS = [[7, '1 semana'], [14, '2 semanas'], [30, '1 mes'], [60, '2 meses'], [90, '3 meses']];
export const OPCIONES_INTERVALO = [[15, 'Cada 15 min'], [30, 'Cada 30 min'], [60, 'Cada hora']];
export const OPCIONES_CANCELAR = [[0, 'Cuando quiera'], [2, 'Hasta 2 h antes'], [4, 'Hasta 4 h antes'], [12, 'Hasta 12 h antes'], [24, 'Hasta 24 h antes'], [48, 'Hasta 48 h antes']];

// Valor del anticipo de una reserva (0 si no aplica).
export function anticipoDe(reglas, total) {
  const a = reglas.anticipo || {};
  if (!a.activo || !(total > 0) || total < (Number(a.desde) || 0)) return 0;
  return Math.round((total * (Number(a.porcentaje) || 0)) / 100 / 100) * 100;
}
// Anticipo de una reserva: obligatorio si algún servicio lo pide, o por la regla general.
export function montoAnticipo(reglas, total, { obligatorio = false, moneda = 'COP' } = {}) {
  const pct = Number(reglas.anticipo?.porcentaje) || 30;
  const crudo = obligatorio ? (total * pct) / 100 : anticipoDe(reglas, total);
  if (!(crudo > 0)) return 0;
  if (moneda === 'USD') return Math.round(crudo * 100) / 100;
  if (moneda === 'MXN') return Math.max(1, Math.round(crudo));
  return Math.max(100, Math.round(crudo / 100) * 100);
}
export function textoPolitica(reglas) {
  const partes = [];
  if (reglas.cancelarHoras > 0) partes.push(`Puedes cancelar o cambiar tu cita hasta ${reglas.cancelarHoras} h antes.`);
  if (reglas.anticipo?.activo) partes.push(`Las reservas${Number(reglas.anticipo.desde) > 0 ? ' de servicios grandes' : ''} piden un anticipo del ${reglas.anticipo.porcentaje} %.`);
  return partes.join(' ');
}
// ¿El cliente todavía puede cancelar solo? (según la política)
export function puedeCancelarCliente(cita, reglas, ahora = new Date()) {
  const ini = minutosDe(cita.hora);
  if (ini == null) return true;
  const d = deISO(fechaDe(cita)); d.setMinutes(ini);
  return (d - ahora) / 36e5 >= (Number(reglas.cancelarHoras) || 0);
}

// ───────── WhatsApp ─────────
export const telLimpio = (t = '') => String(t).replace(/\D/g, '');
export function enlaceWhatsApp(tel, texto, pais) {
  const n = telLimpio(tel);
  if (n.length < 7) return '';
  return `https://wa.me/${numeroWhatsApp(n, pais)}?text=${encodeURIComponent(texto)}`;
}
// Teléfono de la cita: de la ficha del cliente de la barbería o el que quedó en la cita.
export const telefonoDeCita = (c, clientes = []) => (clientes.find((x) => x.id === c.clienteBarberiaId)?.telefono) || c.clienteTelefono || c.telefono || '';
const primerNombre = (t = '') => String(t).trim().split(/\s+/)[0] || '';
export function textoRecordatorio(cita, negocio) {
  const cuando = fechaDe(cita) === isoFecha(new Date()) ? 'hoy' : fechaDe(cita) === sumarDias(isoFecha(new Date()), 1) ? 'mañana' : `el ${fechaLarga(fechaDe(cita)).toLowerCase()}`;
  return `Hola ${primerNombre(cita.clienteNombre || cita.cliente || '')} 👋, te recordamos tu cita en ${negocio || 'la barbería'} ${cuando} a las ${cita.hora}${cita.barberoName ? ` con ${primerNombre(cita.barberoName)}` : ''}. ¿Nos confirmas tu asistencia? Responde SÍ para confirmar o avísanos si necesitas cambiarla. ¡Gracias!`;
}
export function textoHuecoLibre(entrada, negocio) {
  return `Hola ${primerNombre(entrada.clienteNombre)} 👋, te escribimos de ${negocio || 'la barbería'}: se liberó un espacio ${entrada.fecha ? `el ${fechaLarga(entrada.fecha).toLowerCase()}` : 'pronto'} para ${entrada.servicio || 'tu servicio'}. ¿Te lo apartamos? Responde y te agendamos.`;
}

// ───────── Confirmación del cliente ─────────
// Citas de una fecha que siguen abiertas y el cliente aún no confirmó.
export function porConfirmar(citas, fecha) {
  return citas
    .filter((c) => fechaDe(c) === fecha && ['pendiente', 'confirmada'].includes(estadoDe(c)) && !c.esBloqueo && !c.confirmoCliente)
    .sort((a, b) => (minutosDe(a.hora) ?? 0) - (minutosDe(b.hora) ?? 0));
}

// ───────── Citas que se repiten ─────────
export const REPETICIONES = [['', 'No se repite'], ['7', 'Cada semana'], ['14', 'Cada 2 semanas'], ['21', 'Cada 3 semanas'], ['mes', 'Cada mes']];
export function fechasRepetidas(fecha, cada, veces) {
  const n = Math.max(1, Math.min(12, Number(veces) || 1));
  if (!cada || n <= 1) return [fecha];
  const r = [fecha];
  for (let i = 1; i < n; i += 1) {
    if (cada === 'mes') {
      const d = deISO(fecha); const dia = d.getDate();
      const x = new Date(d.getFullYear(), d.getMonth() + i, 1);
      x.setDate(Math.min(dia, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
      r.push(isoFecha(x));
    } else r.push(sumarDias(fecha, Number(cada) * i));
  }
  return r;
}

// ───────── Volver a agendar ─────────
// Cada cuántos días suele volver el cliente (promedio entre visitas; 21 si no hay datos).
export function diasEntreVisitas(fechas = []) {
  const f = [...new Set(fechas)].sort();
  if (f.length < 2) return 21;
  let suma = 0;
  for (let i = 1; i < f.length; i += 1) suma += (deISO(f[i]) - deISO(f[i - 1])) / 864e5;
  const prom = Math.round(suma / (f.length - 1));
  return Math.max(7, Math.min(90, prom));
}
export const horaDeCita = (c) => { const m = minutosDe(c.hora); return m == null ? '09:00' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const hora12De = hora12;

// ───────── Canal de una cita ─────────
export function canalDe(c) {
  if (c.origen === 'serviciosenlinea' || c.solicitudId || c.tipo === 'domicilio' || c.esDomicilio) return 'domicilio';
  if (c.tipoReserva === 'link_barberia' || c.tipoReserva === 'link' || c.reservaInvitado || c.origen === 'enlace') return 'link';
  return 'manual';
}
