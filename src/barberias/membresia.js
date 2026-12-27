// Membresías de las barberías (establecimientos).
// - Plan Gratis (sin pagar, no vence): agenda con 10 citas al día, 2 barberos, 15 servicios,
//   enlace de reservas con marca VISARKA, últimos 50 clientes.
// - Prueba: los primeros 14 días desde que VISARKA aprueba la barbería tiene el plan Total.
// - Plan Agenda (USD 10): agenda, citas, clientes, equipo (vinculación de barberos), servicios y
//   enlace de reservas.
// - Plan Total (USD 25): todo lo anterior + finanzas, inventario y marketplace.
// La barbería paga a la llave de VISARKA y sube la captura; el admin la aprueba. El primer pago
// activa 2 meses (3 si paga durante la prueba o hasta 48 h después) y cada pago siguiente
// 1 mes. Al vencer, la barbería vuelve al plan Gratis.
// Los campos membresia* del establecimiento solo los escribe el admin (reglas de Firestore).
import { useEffect, useState } from 'react';
import {
  addDoc, collection, doc, getDoc, getDocFromServer, getDocs, onSnapshot, query, runTransaction, serverTimestamp, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../components/firebase';
import { correoMembresia } from '../components/correos';

export const LLAVE_PAGO = '@YQP634';
export const WHATSAPP_SOPORTE = '573332548430';

export const PLANES = {
  agenda: {
    id: 'agenda', nombre: 'Agenda', usd: 10,
    lema: 'Tu barbería recibiendo citas en línea',
    incluye: ['Enlace de reservas activo para tus clientes', 'Agenda y calendario del equipo', 'Vincular barberos a tu barbería', 'Servicios con precios y duración', 'Clientes de la barbería', 'Resumen del día'],
  },
  total: {
    id: 'total', nombre: 'Total', usd: 25,
    lema: 'Todo VISARKA para tu negocio',
    incluye: ['Todo lo del plan Agenda', 'Finanzas y facturación del equipo', 'Caja: cuentas, compras, gastos, cierres y rentabilidad por servicio', 'Existencia: stock, inventario y ventas de productos', 'Vender en el Marketplace VISARKA', 'Todas las herramientas nuevas'],
  },
};
// Membresía del barbero independiente (sus campos membresia* en profesionales).
export const PLAN_PRO = {
  id: 'pro', nombre: 'Pro', usd: 5,
  lema: 'Asesoría visagista profesional',
  incluye: ['Asesoría visagista con escáner facial', 'Malla facial, perfil, cabello y piel', 'Ficha técnica para tu cliente', 'Recomendaciones de corte y barba'],
};
PLANES.pro = PLAN_PRO;
const NIVEL = { gratis: 0, agenda: 1, total: 2 };
// Plan mínimo de cada sección del panel (las que no están aquí se usan en el plan Gratis).
export const PLAN_SECCION = { finanzas: 'total', inventario: 'total', caja: 'total', marketplace: 'total' };
export const SECCIONES_LIBRES = ['membresia'];
export const DIAS_PRUEBA = 14;
export const LIMITES_GRATIS = { citasDia: 10, barberos: 2, servicios: 15, clientes: 50 };
const HORAS_OFERTA = 48;

const aFecha = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

// Inicio de la prueba: cuando VISARKA aprobó la barbería.
export const inicioPrueba = (e = {}) => aFecha(e.aprobadoEn) || aFecha(e.createdAt);

export function estadoMembresia(e = {}, ahora = Date.now()) {
  const vence = aFecha(e.membresiaVence);
  const plan = PLANES[e.membresiaPlan] ? e.membresiaPlan : null;
  const activa = Boolean(plan && vence && vence.getTime() > ahora);
  const dias = vence ? Math.ceil((vence.getTime() - ahora) / 864e5) : 0;
  const pagos = e.membresiaPagos || 0;
  const ini = inicioPrueba(e);
  const finPrueba = ini && !Number.isNaN(ini.getTime()) ? new Date(ini.getTime() + DIAS_PRUEBA * 864e5) : null;
  const enPrueba = Boolean(!activa && !plan && !pagos && finPrueba && finPrueba.getTime() > ahora);
  // Oferta de bienvenida: pagar durante la prueba o hasta 48 h después da 1 mes extra.
  const ofertaHasta = finPrueba && !pagos ? new Date(finPrueba.getTime() + HORAS_OFERTA * 36e5) : null;
  return {
    plan: activa ? plan : enPrueba ? 'total' : 'gratis',
    planGuardado: plan,
    activa,
    gratis: !activa && !enPrueba,
    enPrueba,
    finPrueba,
    diasPrueba: enPrueba ? Math.ceil((finPrueba.getTime() - ahora) / 864e5) : 0,
    oferta: Boolean(!activa && ofertaHasta && ofertaHasta.getTime() > ahora),
    ofertaHasta,
    vencida: Boolean(plan && vence && !activa),
    vence,
    dias,
    porVencer: activa && dias <= 5,
    pagos,
  };
}

export const planPermite = (plan, requerido = 'agenda') => (NIVEL[plan || 'gratis'] ?? 0) >= (NIVEL[requerido] ?? 0);
export const planDeSeccion = (s) => (SECCIONES_LIBRES.includes(s) ? null : PLAN_SECCION[s] || null);
export const puedeSeccion = (e, s) => { const req = planDeSeccion(s); return !req || planPermite(estadoMembresia(e).plan, req); };
// El enlace público de reservas funciona en todos los planes (en el Gratis, con límites).
export const agendaEnLinea = () => true;
export const esGratis = (e) => estadoMembresia(e).gratis;

// Estado de la membresía Pro de un barbero. Sin ella solo usa Finanzas y los servicios internos.
export function estadoBarbero(p = {}, ahora = Date.now()) {
  const vence = aFecha(p.membresiaVence);
  const activa = Boolean(p.membresiaPlan === 'pro' && vence && vence.getTime() > ahora);
  const dias = vence ? Math.ceil((vence.getTime() - ahora) / 864e5) : 0;
  return { activa, plan: activa ? 'pro' : 'gratis', vencida: Boolean(p.membresiaPlan === 'pro' && vence && !activa), vence, dias, porVencer: activa && dias <= 5, pagos: p.membresiaPagos || 0 };
}
export const proActivo = (p) => estadoBarbero(p).activa;
// Por ahora todo el panel del profesional es gratis; solo la asesoría visagista es de pago (Pro).
export const visagismoActivo = (p) => estadoBarbero(p).activa;
// Domicilios gratis, pero solo para perfiles con el check azul de VISARKA.
export const domiciliosHabilitados = (p) => Boolean(p?.verificado) && !p?.inhabilitado;

// ───────── Límites del plan Gratis ─────────
const NO_CUENTAN = ['cancelada', 'cancelado', 'rechazada', 'bloqueado'];
export const cuentaComoCita = (c) => !c.esBloqueo && c.origen !== 'bloqueo' && c.origen !== 'profesional' && !NO_CUENTAN.includes(c.estado);
export const citasDelDia = (citas = [], fecha) => citas.filter((c) => (c.fecha || c.fechaStr) === fecha && cuentaComoCita(c)).length;

// Cuenta en la base las citas de la barbería ese día (sirve también sin sesión).
export async function contarCitasDia(estId, fecha) {
  const s = await getDocs(query(collection(db, 'citas'), where('establecimientoId', '==', estId), where('fecha', '==', fecha)));
  return s.docs.map((d) => d.data()).filter(cuentaComoCita).length;
}

// Guarda que una cita no se pudo agendar por el límite (para el resumen semanal).
export const registrarCitaPerdida = (estId, fecha, origen) => addDoc(collection(db, 'citasPerdidas'), {
  establecimientoId: estId, fecha, origen, creadoEn: serverTimestamp(),
}).catch(() => {});

// true si la barbería puede recibir otra cita ese día; si no, anota la cita perdida.
export async function hayCupo(e, estId, fecha, origen, citas) {
  if (!esGratis(e)) return true;
  const n = citas ? citasDelDia(citas, fecha) : await contarCitasDia(estId, fecha);
  if (n < LIMITES_GRATIS.citasDia) return true;
  registrarCitaPerdida(estId, fecha, origen);
  return false;
}
// Pide al panel que muestre la ventana «Llegaste al límite del plan Gratis».
export const avisarLimite = (texto) => window.dispatchEvent(new CustomEvent('vk-limite', { detail: texto }));
export const MENSAJE_LIMITE_CITAS = `Llegaste al límite de ${LIMITES_GRATIS.citasDia} citas de ese día del plan Gratis. Con el plan Agenda tienes citas ilimitadas.`;

export function useCitasPerdidas(uid) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!uid) return undefined;
    const desde = new Date(Date.now() - 7 * 864e5).toLocaleDateString('en-CA');
    return onSnapshot(query(collection(db, 'citasPerdidas'), where('establecimientoId', '==', uid)),
      (s) => setN(s.docs.filter((d) => (d.data().fecha || '') >= desde).length), () => setN(0));
  }, [uid]);
  return n;
}

// Barberías que se registraron con el enlace de referido de esta barbería.
export function useReferidos(uid) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, 'establecimientos'), where('ref', '==', uid)),
      (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([]));
  }, [uid]);
  return lista;
}
export const enlaceReferido = (uid) => `https://visarka.com/login?register=true&tipo=establecimiento&ref=${uid}`;

export const fechaLarga = (d) => (d ? d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
export const usd = (n) => `US$${Number(n).toLocaleString('en-US')}`;
// Pesos redondeados hacia arriba a la centena.
export const aPesos = (dolares, tasa) => (tasa ? Math.ceil((dolares * tasa) / 100) * 100 : null);

// ───────── Tasa del dólar del día (se guarda por fecha en el navegador) ─────────
const FUENTES = [
  ['https://open.er-api.com/v6/latest/USD', (j) => j?.rates?.COP],
  ['https://api.exchangerate-api.com/v4/latest/USD', (j) => j?.rates?.COP],
  ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', (j) => j?.usd?.cop],
];
export function useTasaDolar() {
  const hoy = new Date().toLocaleDateString('en-CA');
  const [tasa, setTasa] = useState(() => {
    try { const g = JSON.parse(localStorage.getItem('vk_tasa_usd') || 'null'); return g?.fecha === hoy ? g : null; } catch { return null; }
  });
  const [error, setError] = useState(false);
  useEffect(() => {
    if (tasa?.fecha === hoy) return undefined;
    let vivo = true;
    (async () => {
      for (const [url, leer] of FUENTES) {
        try {
          const r = await fetch(url);
          const v = Number(leer(await r.json()));
          if (v > 1000 && v < 20000) {
            const g = { fecha: hoy, valor: v };
            localStorage.setItem('vk_tasa_usd', JSON.stringify(g));
            if (vivo) setTasa(g);
            return;
          }
        } catch { /* probar la siguiente fuente */ }
      }
      if (vivo) setError(true);
    })();
    return () => { vivo = false; };
  }, [hoy, tasa?.fecha]);
  return { tasa: tasa?.valor || null, fecha: tasa?.fecha || hoy, error };
}

// ───────── Pagos ─────────
export const COL_PAGOS = 'pagosMembresia';

export function usePagosBarberia(uid) {
  const [pagos, setPagos] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_PAGOS), where('establecimientoId', '==', uid)),
      (s) => setPagos(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
      () => setPagos([]));
  }, [uid]);
  return pagos;
}

export function usePagosBarbero(uid) {
  const [pagos, setPagos] = useState([]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_PAGOS), where('profesionalId', '==', uid)),
      (s) => setPagos(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
      () => setPagos([]));
  }, [uid]);
  return pagos;
}

// Valor con el descuento del embajador (solo primer pago).
const conDescuento = (valor, descuento) => (Number(descuento) > 0 ? Math.round(valor * (100 - Number(descuento))) / 100 : valor);
const datosEmbajador = (descuento, embajadorId) => (Number(descuento) > 0 ? { descuentoEmbajador: Number(descuento), embajadorId: embajadorId || '' } : {});

export const enviarPagoBarbero = ({ uid, nombre, tasa, foto, descuento = 0, embajadorId = '' }) => addDoc(collection(db, COL_PAGOS), {
  profesionalId: uid,
  nombre: nombre || '',
  plan: 'pro',
  usd: conDescuento(PLAN_PRO.usd, descuento),
  cop: aPesos(conDescuento(PLAN_PRO.usd, descuento), tasa) || 0,
  ...datosEmbajador(descuento, embajadorId),
  tasa: tasa || 0,
  llave: LLAVE_PAGO,
  foto,
  estado: 'pendiente',
  creadoEn: serverTimestamp(),
});

export const enviarPago = ({ uid, nombre, plan, tasa, foto, descuento = 0, embajadorId = '' }) => addDoc(collection(db, COL_PAGOS), {
  establecimientoId: uid,
  nombre: nombre || '',
  plan,
  usd: conDescuento(PLANES[plan].usd, descuento),
  cop: aPesos(conDescuento(PLANES[plan].usd, descuento), tasa) || 0,
  ...datosEmbajador(descuento, embajadorId),
  tasa: tasa || 0,
  llave: LLAVE_PAGO,
  foto,
  estado: 'pendiente',
  creadoEn: serverTimestamp(),
});

const sumarMeses = (fecha, meses) => { const d = new Date(fecha); d.setMonth(d.getMonth() + meses); return d; };

// Admin: activa o extiende la membresía. Primer pago: 2 meses; los siguientes: 1 mes.
// Si la membresía sigue vigente, el tiempo se suma desde su vencimiento.
export async function aprobarPago(pago) {
  const r = await (pago.profesionalId ? aprobarPagoBarbero(pago) : aprobarPagoEstablecimiento(pago));
  correoMembresia({
    email: r.email, nombre: r.nombre || pago.nombre, plan: pago.profesionalId ? 'Pro' : (PLANES[pago.plan]?.nombre || 'VISARKA'), vence: r.vence,
    panel: pago.profesionalId ? '/panelprofesionales' : '/panelestablecimientos',
  });
  return r;
}

async function aprobarPagoEstablecimiento(pago) {
  return runTransaction(db, async (tx) => {
    const refE = doc(db, 'establecimientos', pago.establecimientoId);
    const refP = doc(db, COL_PAGOS, pago.id);
    const [e, p] = await Promise.all([tx.get(refE), tx.get(refP)]);
    if (!p.exists() || p.data().estado !== 'pendiente') throw new Error('ya-revisado');
    const datos = e.exists() ? e.data() : {};
    const previos = datos.membresiaPagos || 0;
    // Oferta de bienvenida: el primer pago enviado durante la prueba o hasta 48 h después suma 1 mes.
    const est = estadoMembresia(datos);
    const enviado = aFecha(p.data().creadoEn) || new Date();
    const conOferta = previos === 0 && est.ofertaHasta && enviado.getTime() <= est.ofertaHasta.getTime();
    const meses = previos === 0 ? (conOferta ? 3 : 2) : 1;
    // Referido: la barbería que la invitó gana 1 mes cuando esta paga por primera vez.
    const refId = previos === 0 && typeof datos.ref === 'string' && !datos.ref.includes('@') && datos.ref !== pago.establecimientoId && !datos.refPremiado ? datos.ref : '';
    const refE2 = refId ? doc(db, 'establecimientos', refId) : null;
    const padrino = refE2 ? await tx.get(refE2) : null;
    const actual = aFecha(datos.membresiaVence);
    const base = actual && actual.getTime() > Date.now() ? actual : new Date();
    const vence = sumarMeses(base, meses);
    tx.update(refE, {
      membresiaPlan: pago.plan,
      membresiaVence: Timestamp.fromDate(vence),
      membresiaPagos: previos + 1,
      membresiaActualizadaEn: serverTimestamp(),
      ...(refId && padrino?.exists() ? { refPremiado: true } : {}),
    });
    if (refId && padrino?.exists()) {
      const d = padrino.data();
      const v = aFecha(d.membresiaVence);
      const desde = v && v.getTime() > Date.now() ? v : new Date();
      tx.update(refE2, {
        membresiaPlan: PLANES[d.membresiaPlan] ? d.membresiaPlan : 'agenda',
        membresiaVence: Timestamp.fromDate(sumarMeses(desde, 1)),
        membresiaReferidos: (d.membresiaReferidos || 0) + 1,
        membresiaActualizadaEn: serverTimestamp(),
      });
    }
    tx.update(refP, { estado: 'aprobado', revisadoEn: serverTimestamp(), meses, conOferta: Boolean(conOferta), venceHasta: Timestamp.fromDate(vence) });
    return { meses, vence, email: datos.email || '', nombre: datos.nombre || '', referido: refId && padrino?.exists() ? padrino.data().nombre || 'barbería' : '' };
  });
}

// Barbero: primer pago 2 meses, los siguientes 1 mes (se suman al vencimiento si sigue vigente).
async function aprobarPagoBarbero(pago) {
  // Sin transacción: lee, revisa y escribe en un lote (más tolerante en Safari y con mala señal).
  const refB = doc(db, 'profesionales', pago.profesionalId);
  const refP = doc(db, COL_PAGOS, pago.id);
  const [b, p] = await Promise.all([getDocFromServer(refB), getDocFromServer(refP)]);
  if (!p.exists() || p.data().estado !== 'pendiente') throw new Error('ya-revisado');
  if (!b.exists()) throw Object.assign(new Error('sin-perfil'), { code: 'sin-perfil' });
  const datos = b.data();
  const previos = datos.membresiaPagos || 0;
  const meses = previos === 0 ? 2 : 1;
  const actual = aFecha(datos.membresiaVence);
  const base = actual && actual.getTime() > Date.now() ? actual : new Date();
  const vence = sumarMeses(base, meses);
  const lote = writeBatch(db);
  lote.update(refB, { membresiaPlan: 'pro', membresiaVence: Timestamp.fromDate(vence), membresiaPagos: previos + 1, membresiaActualizadaEn: serverTimestamp() });
  lote.update(refP, { estado: 'aprobado', revisadoEn: serverTimestamp(), meses, venceHasta: Timestamp.fromDate(vence) });
  await lote.commit();
  return { meses, vence, email: datos.email || datos.correo || '', nombre: datos.nombre || '' };
}
export async function activarManualBarbero(id, meses) {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, 'profesionales', id);
    const b = await tx.get(ref);
    const actual = aFecha(b.data()?.membresiaVence);
    const base = actual && actual.getTime() > Date.now() ? actual : new Date();
    tx.update(ref, { membresiaPlan: 'pro', membresiaVence: Timestamp.fromDate(sumarMeses(base, meses)), membresiaActualizadaEn: serverTimestamp() });
  });
}
export const pausarBarbero = (id) => updateDoc(doc(db, 'profesionales', id), { membresiaVence: Timestamp.fromDate(new Date()), membresiaActualizadaEn: serverTimestamp() });

export async function rechazarPago(id, motivo) {
  await updateDoc(doc(db, COL_PAGOS, id), { estado: 'rechazado', motivo: motivo || '', revisadoEn: serverTimestamp() });
  try {
    const p = (await getDoc(doc(db, COL_PAGOS, id))).data() || {};
    const quien = p.profesionalId ? await getDoc(doc(db, 'profesionales', p.profesionalId)) : p.establecimientoId ? await getDoc(doc(db, 'establecimientos', p.establecimientoId)) : null;
    const d = quien?.data() || {};
    correoMembresia({ email: d.email || d.correo, nombre: d.nombre || p.nombre, aprobada: false, motivo, panel: p.profesionalId ? '/panelprofesionales' : '/panelestablecimientos' });
  } catch { /* el correo es opcional */ }
}

// Admin: activar sin pago (cortesía o corrección), o pausar.
export async function activarManual(estId, plan, meses) {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, 'establecimientos', estId);
    const e = await tx.get(ref);
    const actual = aFecha(e.data()?.membresiaVence);
    const base = actual && actual.getTime() > Date.now() ? actual : new Date();
    tx.update(ref, { membresiaPlan: plan, membresiaVence: Timestamp.fromDate(sumarMeses(base, meses)), membresiaActualizadaEn: serverTimestamp() });
  });
}
// Prelanzamiento: 1 año gratis de todo (plan Total para barberías, Pro para profesionales).
// No crea ningún pago, así que no suma a los ingresos ni genera comisión de referidos.
export const CUPO_PRELANZAMIENTO = 50;
export async function activarPrelanzamiento(tipo, id) {
  const col = tipo === 'barberia' ? 'establecimientos' : 'profesionales';
  return runTransaction(db, async (tx) => {
    const ref = doc(db, col, id);
    const d = await tx.get(ref);
    const actual = aFecha(d.data()?.membresiaVence);
    const base = actual && actual.getTime() > Date.now() ? actual : new Date();
    tx.update(ref, { membresiaPlan: tipo === 'barberia' ? 'total' : 'pro', membresiaVence: Timestamp.fromDate(sumarMeses(base, 12)), membresiaCortesia: 'prelanzamiento', membresiaCortesiaEn: serverTimestamp(), membresiaActualizadaEn: serverTimestamp() });
  });
}
export const pausarMembresia = (estId) => updateDoc(doc(db, 'establecimientos', estId), { membresiaVence: Timestamp.fromDate(new Date()), membresiaActualizadaEn: serverTimestamp() });

export const mensajeVencida = (e) => `Hola ${e.nombre || ''}, tu membresía VISARKA ${PLANES[e.membresiaPlan]?.nombre || ''} venció${e.membresiaVence ? ` el ${fechaLarga(aFecha(e.membresiaVence))}` : ''}. Tu barbería pasó al plan Gratis (10 citas al día y 2 barberos). Renueva para recuperar todo: deposita a la llave ${LLAVE_PAGO} y envía la evidencia desde tu panel → Membresía.`;
