// Actividad de las cuentas de profesionales y establecimientos.
// Las que pasan 60 días sin movimiento quedan inhabilitadas por depuración y se
// reactivan solas cuando el dueño lo pide desde su panel.
import { useEffect } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';

export const DIAS_DEPURACION = 60;
export const MOTIVO_INACTIVIDAD = `Sin movimiento en los últimos ${DIAS_DEPURACION} días`;

// Cualquier fecha guardada (Timestamp de Firestore, Date, número o texto ISO) en milisegundos.
export function aMs(v) {
  if (!v) return 0;
  if (typeof v?.toMillis === 'function') return v.toMillis();
  if (typeof v?.seconds === 'number') return v.seconds * 1000;
  if (v instanceof Date) return v.getTime();
  const n = typeof v === 'number' ? v : Date.parse(String(v).length === 10 ? `${v}T12:00:00` : v);
  return Number.isFinite(n) ? n : 0;
}

// Cada vez que el dueño abre su panel queda registrada su actividad (como mucho una vez cada 12 horas).
export function useMarcarActividad(db, coleccion, datos) {
  const id = datos?.id;
  const ultima = aMs(datos?.ultimaActividad);
  const inhabilitado = !!datos?.inhabilitado;
  useEffect(() => {
    if (!id || inhabilitado || Date.now() - ultima < 12 * 3600e3) return;
    updateDoc(doc(db, coleccion, id), { ultimaActividad: serverTimestamp() }).catch((e) => console.warn('Actividad', e?.code || e));
  }, [db, coleccion, id, ultima, inhabilitado]);
}

// Reactivación automática de una cuenta inhabilitada por inactividad (la pide el mismo dueño).
export function reactivarCuenta(db, coleccion, id) {
  return updateDoc(doc(db, coleccion, id), {
    inhabilitado: false, motivoInhabilitado: '', inhabilitadoEn: null, inhabilitadoPorInactividad: false,
    reactivadoEn: serverTimestamp(), ultimaActividad: serverTimestamp(),
  });
}
