// Historial de vinculaciones barbero ↔ barbería (colección "vinculaciones").
// Al desvincularse (lo haga la barbería o el barbero) se guarda el periodo [desde, hasta]:
// la barbería sigue contando lo facturado en ese periodo y nada de lo que venga después.
import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { hoyISO, minutosDe, turnoBarbero } from './utilBarberia';
import { db } from '../components/firebase';
import { correoVinculacion } from '../components/correos';

export const COL_VINCULACIONES = 'vinculaciones';

export async function cerrarVinculacion({ barbero, establecimientoId, establecimientoNombre, por }) {
  const hasta = new Date().toISOString();
  const desde = String(barbero.vinculadoDesde || barbero.vinculadoEn || '');
  // Historial y desvinculación en un solo lote: o se guardan los dos o ninguno.
  const lote = writeBatch(db);
  // Una invitación que nunca se aceptó no deja historial.
  if (barbero.estadoVinculacion === 'aceptado' && establecimientoId) {
    const clave = (desde || hasta).replace(/\D/g, '').slice(0, 14);
    lote.set(doc(db, COL_VINCULACIONES, `${establecimientoId}__${barbero.id}__${clave}`), {
      establecimientoId,
      establecimientoNombre: establecimientoNombre || barbero.establecimientoNombre || 'Barbería',
      barberoId: barbero.id,
      barberoNombre: barbero.nombre || barbero.nombreCompleto || 'Barbero',
      foto: barbero.foto || barbero.fotoPerfil || '',
      porcentaje: Number(barbero.porcentaje ?? barbero.comisionBarbero ?? 50) || 50,
      desde,
      hasta,
      cerradaPor: por || 'barberia',
    });
  }
  lote.update(doc(db, 'profesionales', barbero.id), {
    establecimientoId: '', establecimientoNombre: '', estadoVinculacion: '', vinculadoDesde: '', desvinculadoEn: hasta,
  });
  // El cambio ya queda aplicado en el dispositivo; la confirmación del servidor a veces tarda
  // (red lenta, varias pestañas). No dejamos al usuario esperando: tras 6 s se da por hecha
  // y termina de sincronizar sola. Un rechazo real del servidor sí llega como error.
  const envio = lote.commit();
  if (barbero.estadoVinculacion === 'aceptado') {
    envio.then(() => correoVinculacion({ email: barbero.email || barbero.correo, nombre: barbero.nombre, negocio: establecimientoNombre || barbero.establecimientoNombre, vinculado: false })).catch(() => {});
  }
  const espera = new Promise((ok) => { setTimeout(() => ok('pendiente'), 6000); });
  return Promise.race([envio.then(() => 'ok'), espera]);
}

// ¿El movimiento cae dentro del periodo [desde, hasta]? Mismo día: decide la hora de creación.
export function dentroDeVinculacion(item, desde, hasta) {
  const f = String(item.fecha || item.fechaStr || item.createdAt || '').slice(0, 10);
  if (!f) return false;
  const creado = String(item.createdAt || '');
  if (desde) {
    const d = desde.slice(0, 10);
    if (f < d) return false;
    if (f === d && creado.includes('T') && creado < desde) return false;
  }
  if (hasta) {
    const h = hasta.slice(0, 10);
    if (f > h) return false;
    if (f === h && creado.includes('T') && creado > hasta) return false;
  }
  return true;
}

// ¿La hora ("09:00 AM", bloque de 1 hora) cae dentro del turno del barbero en su barbería ese día?
export function horaEnTurnoBarberia(est, barberoId, fecha, hora) {
  const ini = minutosDe(hora);
  if (ini == null) return false;
  const t = turnoBarbero(est, barberoId, fecha);
  return Boolean(t.trabaja && ini < t.fin && ini + 60 > t.inicio);
}

// Quita las horas libres de domicilio (de hoy en adelante) que chocan con el horario de la barbería.
export async function limpiarHorasEnBarberia(barberoId, est) {
  const hoy = hoyISO();
  const snap = await getDocs(query(collection(db, 'calendarioprofesionales'), where('barberoId', '==', barberoId)));
  const quitar = snap.docs.filter((d) => {
    const x = d.data();
    return !x.ocupado && String(x.fecha || '') >= hoy && horaEnTurnoBarberia(est, barberoId, x.fecha, x.hora);
  });
  await Promise.all(quitar.map((d) => deleteDoc(d.ref)));
  return quitar.length;
}

// Periodos en que cada barbero contó para una barbería: el actual (equipo vinculado) y los ya cerrados (historial).
export function periodosDeBarberia(activos = [], historial = []) {
  const m = new Map();
  const sumar = (id, p) => m.set(id, [...(m.get(id) || []), p]);
  activos.forEach((b) => sumar(b.id, { desde: String(b.vinculadoDesde || b.vinculadoEn || ''), hasta: '' }));
  historial.forEach((h) => h.barberoId && sumar(h.barberoId, { desde: String(h.desde || ''), hasta: String(h.hasta || '') }));
  return m;
}
const cuentaEn = (periodos, item, id) => (periodos.get(id) || []).some((p) => dentroDeVinculacion(item, p.desde, p.hasta));

// Lo que es de la barbería: sus propias citas y lo que su equipo hizo mientras estuvo vinculado.
// Lo facturado como independiente (antes de vincularse o después de irse) nunca entra.
export function citasDeBarberia(citas, periodos, uid) {
  return citas.filter((c) => {
    if (c.origen === 'barberia' && c.establecimientoId === uid) return true;
    const id = c.barberoId || c.profesionalId || c.barberId;
    if (!periodos.has(id)) return false;
    if (c.establecimientoId && c.establecimientoId !== uid && c.establecimientoId !== id) return false;
    return cuentaEn(periodos, c, id);
  });
}
export const registrosDeBarberia = (registros, periodos) => registros.filter((w) => !w.esProducidoDomicilio && cuentaEn(periodos, w, w.barberId || w.barberoId));
