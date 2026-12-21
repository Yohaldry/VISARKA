// Todas las calificaciones de un profesional: las de citas y domicilios (colección
// «calificaciones») y las de sus asesorías visagistas (guardadas en la ficha de la asesoría).
// Una asesoría calificada que ya tiene su copia en «calificaciones» no se cuenta dos veces.
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../components/firebase';
import { COLECCION as ASESORIAS } from '../../visagismo/datosAsesoria';

export function escucharCalificacionesProfesional(uid, alCambiar) {
  let normales = null;
  let asesorias = [];
  const emitir = () => {
    if (!normales) return;
    const copiadas = new Set(normales.map((c) => c.asesoriaId).filter(Boolean));
    const extra = asesorias
      .filter((a) => Number(a.calificacion?.estrellas) >= 1 && !copiadas.has(a.id))
      .map((a) => ({
        id: `asesoria_${a.id}`,
        asesoriaId: a.id,
        tipo: 'asesoria',
        barberoId: uid,
        estrellas: Number(a.calificacion.estrellas),
        comentario: a.calificacion.comentario || '',
        clienteNombre: String(a.clienteNombre || '').trim(),
        servicio: `Asesoría visagista${a.recomendacion?.corte?.nombre ? ` · ${a.recomendacion.corte.nombre}` : ''}`,
        creadoEn: a.calificacion.fecha || a.creadoEn,
      }));
    alCambiar([...normales, ...extra]);
  };
  const u1 = onSnapshot(query(collection(db, 'calificaciones'), where('barberoId', '==', uid)), (s) => {
    normales = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    emitir();
  }, () => { normales = normales || []; emitir(); });
  const u2 = onSnapshot(query(collection(db, ASESORIAS), where('profesionalId', '==', uid)), (s) => {
    asesorias = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    emitir();
  }, () => {});
  return () => { u1(); u2(); };
}
