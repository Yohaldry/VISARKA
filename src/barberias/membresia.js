// Membresías de las barberías (establecimientos).
// - Plan Agenda (USD 10): agenda, citas, clientes, equipo (vinculación de barberos), servicios y
//   enlace de reservas.
// - Plan Total (USD 25): todo lo anterior + finanzas, inventario y marketplace.
// La barbería paga a la llave de VISARKA y sube la captura; el admin la aprueba. El primer pago
// activa 2 meses y cada pago siguiente 1 mes. Al vencer, el panel queda en pausa.
// Los campos membresia* del establecimiento solo los escribe el admin (reglas de Firestore).
import { useEffect, useState } from 'react';
import {
  addDoc, collection, doc, onSnapshot, query, runTransaction, serverTimestamp, Timestamp, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../components/firebase';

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
    incluye: ['Todo lo del plan Agenda', 'Finanzas y facturación del equipo', 'Inventario y stock de productos', 'Vender en el Marketplace VISARKA', 'Todas las herramientas nuevas'],
  },
};
const NIVEL = { agenda: 1, total: 2 };
// Plan mínimo de cada sección del panel (las que no están aquí piden el plan Agenda).
export const PLAN_SECCION = { finanzas: 'total', inventario: 'total', marketplace: 'total' };
export const SECCIONES_LIBRES = ['membresia'];

const aFecha = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

export function estadoMembresia(e = {}, ahora = Date.now()) {
  const vence = aFecha(e.membresiaVence);
  const plan = PLANES[e.membresiaPlan] ? e.membresiaPlan : null;
  const activa = Boolean(plan && vence && vence.getTime() > ahora);
  const dias = vence ? Math.ceil((vence.getTime() - ahora) / 864e5) : 0;
  return {
    plan: activa ? plan : null,
    planGuardado: plan,
    activa,
    vencida: Boolean(plan && vence && !activa),
    vence,
    dias,
    porVencer: activa && dias <= 5,
    pagos: e.membresiaPagos || 0,
  };
}

export const planPermite = (plan, requerido = 'agenda') => Boolean(plan && NIVEL[plan] >= NIVEL[requerido]);
export const planDeSeccion = (s) => (SECCIONES_LIBRES.includes(s) ? null : PLAN_SECCION[s] || 'agenda');
export const puedeSeccion = (e, s) => { const req = planDeSeccion(s); return !req || planPermite(estadoMembresia(e).plan, req); };
// El enlace público de reservas solo funciona con una membresía activa (cualquier plan).
export const agendaEnLinea = (e) => estadoMembresia(e).activa;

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

export const enviarPago = ({ uid, nombre, plan, tasa, foto }) => addDoc(collection(db, COL_PAGOS), {
  establecimientoId: uid,
  nombre: nombre || '',
  plan,
  usd: PLANES[plan].usd,
  cop: aPesos(PLANES[plan].usd, tasa) || 0,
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
  return runTransaction(db, async (tx) => {
    const refE = doc(db, 'establecimientos', pago.establecimientoId);
    const refP = doc(db, COL_PAGOS, pago.id);
    const [e, p] = await Promise.all([tx.get(refE), tx.get(refP)]);
    if (!p.exists() || p.data().estado !== 'pendiente') throw new Error('ya-revisado');
    const datos = e.exists() ? e.data() : {};
    const previos = datos.membresiaPagos || 0;
    const meses = previos === 0 ? 2 : 1;
    const actual = aFecha(datos.membresiaVence);
    const base = actual && actual.getTime() > Date.now() ? actual : new Date();
    const vence = sumarMeses(base, meses);
    tx.update(refE, {
      membresiaPlan: pago.plan,
      membresiaVence: Timestamp.fromDate(vence),
      membresiaPagos: previos + 1,
      membresiaActualizadaEn: serverTimestamp(),
    });
    tx.update(refP, { estado: 'aprobado', revisadoEn: serverTimestamp(), meses, venceHasta: Timestamp.fromDate(vence) });
    return { meses, vence };
  });
}

export const rechazarPago = (id, motivo) => updateDoc(doc(db, COL_PAGOS, id), { estado: 'rechazado', motivo: motivo || '', revisadoEn: serverTimestamp() });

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
export const pausarMembresia = (estId) => updateDoc(doc(db, 'establecimientos', estId), { membresiaVence: Timestamp.fromDate(new Date()), membresiaActualizadaEn: serverTimestamp() });

export const mensajeVencida = (e) => `Hola ${e.nombre || ''}, tu membresía VISARKA ${PLANES[e.membresiaPlan]?.nombre || ''} venció${e.membresiaVence ? ` el ${fechaLarga(aFecha(e.membresiaVence))}` : ''}. Tu panel y tu enlace de reservas quedaron en pausa. Realiza el pago para continuar con la operación: deposita a la llave ${LLAVE_PAGO} y envía la evidencia desde tu panel → Membresía.`;
