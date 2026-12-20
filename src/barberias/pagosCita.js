// Pagos en línea de las citas: el cliente sube el comprobante y el establecimiento lo aprueba o lo rechaza.
// El comprobante va en una colección aparte (solo la ve el establecimiento), no en la cita (que es pública).
import { doc, getDoc } from 'firebase/firestore';
import { setDoc, updateDoc } from '../components/escrituraLocal';
import { db as dbPanel } from '../components/firebase';
import { correoPagoCita } from '../components/correos';

export const COL_COMPROBANTES = 'comprobantesCita';

export const MODOS_PAGO = { anticipo: 'Anticipo', total: 'Pago total', establecimiento: 'Paga en el establecimiento' };

export const pagoPendiente = (c) => c?.pago?.estado === 'pendiente' && !['cancelada'].includes(c?.estado);

export const MOTIVOS_RECHAZO = ['No llegó el dinero', 'El monto no coincide', 'El comprobante no se ve claro', 'Comprobante repetido'];

export function guardarComprobante(base, citaId, datos) {
  return setDoc(doc(base, COL_COMPROBANTES, citaId), {
    establecimientoId: datos.establecimientoId, citaId, foto: datos.foto, monto: Number(datos.monto) || 0,
    metodo: datos.metodo || '', creadoEn: new Date().toISOString(),
  });
}

export async function leerComprobante(citaId) {
  const s = await getDoc(doc(dbPanel, COL_COMPROBANTES, citaId));
  return s.exists() ? s.data() : null;
}

const ahora = () => new Date().toISOString();

export const aprobarPago = async (c) => {
  await updateDoc(doc(dbPanel, 'citas', c.id), {
    'pago.estado': 'aprobado', 'pago.revisadoEn': ahora(), estado: 'confirmada', actualizadoEn: ahora(),
  });
  correoPagoCita(c, true);
};

// Rechazado: la cita sale de la agenda (queda cancelada con el motivo, para el historial).
export const rechazarPago = async (c, motivo) => {
  await updateDoc(doc(dbPanel, 'citas', c.id), {
    'pago.estado': 'rechazado', 'pago.motivo': motivo || 'Pago no válido', 'pago.revisadoEn': ahora(),
    estado: 'cancelada', motivoCancelacion: `Pago rechazado: ${motivo || 'pago no válido'}`, canceladaEn: ahora(), actualizadoEn: ahora(),
  });
  correoPagoCita(c, false, { motivo });
};
