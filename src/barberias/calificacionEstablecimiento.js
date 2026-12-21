import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';

// Calificaciones que los clientes dejan al establecimiento desde el correo de «servicio finalizado».
// Devuelve { promedio, total, ultimas } o null si aún no tiene.
export function useCalificacionEstablecimiento(db, establecimientoId) {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    if (!db || !establecimientoId) { setDatos(null); return undefined; }
    return onSnapshot(query(collection(db, 'calificacionesEstablecimientos'), where('establecimientoId', '==', establecimientoId)), (s) => {
      const l = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((c) => Number(c.estrellas) >= 1);
      if (!l.length) { setDatos(null); return; }
      const ms = (c) => c.creadoEn?.toMillis?.() || 0;
      setDatos({
        promedio: l.reduce((a, c) => a + Number(c.estrellas), 0) / l.length,
        total: l.length,
        ultimas: l.filter((c) => c.comentario).sort((a, b) => ms(b) - ms(a)).slice(0, 3),
      });
    }, () => setDatos(null));
  }, [db, establecimientoId]);
  return datos;
}
