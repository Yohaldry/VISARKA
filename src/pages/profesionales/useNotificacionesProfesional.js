// Notificaciones del profesional: cada movimiento de su panel (citas, domicilios, registros
// en Finanzas, bloqueos y calificaciones). La burbuja cuenta lo ocurrido desde la última vez
// que abrió la campana.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../components/firebase';

const ms = (v) => {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v.seconds) return v.seconds * 1000;
  const t = Date.parse(v);
  return Number.isNaN(t) ? 0 : t;
};
const nombreCliente = (x) => x.clienteNombre || x.nombreCliente || x.cliente || 'Un cliente';
const cop = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
const ETAPA_TEXTO = { en_camino: 'Vas en camino con', llegue: 'Llegaste donde', en_servicio: 'Iniciaste el servicio de' };

export const tiempoRelativo = (t) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'Hace un momento';
  if (s < 3600) return `Hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `Hace ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'Ayer' : `Hace ${d} días`;
};

export default function useNotificacionesProfesional(uid) {
  const [fuentes, setFuentes] = useState({});
  const claveVistas = uid ? `visarka_notif_vistas_${uid}` : '';
  const [vistasHasta, setVistasHasta] = useState(0);

  useEffect(() => {
    if (!claveVistas) return;
    let guardado = Number(localStorage.getItem(claveVistas) || 0);
    if (!guardado) {
      // Primera vez: lo anterior se muestra en la lista pero no cuenta como nuevo.
      guardado = Date.now();
      localStorage.setItem(claveVistas, String(guardado));
    }
    setVistasHasta(guardado);
  }, [claveVistas]);

  useEffect(() => {
    if (!uid) return undefined;
    const escuchar = (nombre, q, mapear) => onSnapshot(q, (s) => {
      const lista = [];
      s.docs.forEach((d) => mapear({ id: d.id, ...d.data() }, lista));
      setFuentes((f) => ({ ...f, [nombre]: lista }));
    }, () => {});

    const subs = [
      escuchar('citas', query(collection(db, 'citas'), where('barberoId', '==', uid)), (c, l) => {
        const quien = nombreCliente(c);
        const creada = ms(c.creadoEn) || ms(c.createdAt) || ms(c.aceptadaEn);
        if (creada) {
          l.push(c.origen === 'serviciosenlinea'
            ? { id: `c-${c.id}`, icono: '🛵', texto: `Aceptaste el domicilio de ${quien}`, momento: creada }
            : { id: `c-${c.id}`, icono: '📅', texto: `Nueva cita de ${quien} · ${c.fecha || ''} ${c.hora || ''}`.trim(), momento: creada });
        }
        if (ETAPA_TEXTO[c.etapa] && ms(c.etapaActualizadaEn)) l.push({ id: `e-${c.id}-${c.etapa}`, icono: '📍', texto: `${ETAPA_TEXTO[c.etapa]} ${quien}`, momento: ms(c.etapaActualizadaEn) });
        if (ms(c.finalizadaEn)) l.push({ id: `f-${c.id}`, icono: '✅', texto: `Finalizaste el servicio de ${quien}`, momento: ms(c.finalizadaEn) });
        if (String(c.estado).toLowerCase().startsWith('cancelad') && ms(c.canceladoEn)) l.push({ id: `x-${c.id}`, icono: '❌', texto: `Se canceló la cita de ${quien}`, momento: ms(c.canceladoEn) });
      }),
      escuchar('solicitudes', query(collection(db, 'serviciosenlinea'), where('profesionalId', '==', uid)), (s, l) => {
        const t = ms(s.creadoEn);
        if (t) l.push({ id: `s-${s.id}`, icono: '🔔', texto: `Nueva solicitud a domicilio de ${s.clienteNombre || 'un cliente'}`, momento: t });
        if (s.estado === 'cancelada' && ms(s.canceladoEn)) l.push({ id: `sx-${s.id}`, icono: '🚫', texto: `${s.clienteNombre || 'El cliente'} canceló su solicitud`, momento: ms(s.canceladoEn) });
      }),
      escuchar('wallet', query(collection(db, 'wallet'), where('barberId', '==', uid)), (w, l) => {
        const t = ms(w.createdAt);
        if (t) l.push({ id: `w-${w.id}`, icono: '💰', texto: `Registraste ${w.servicio || 'un servicio'} de ${w.cliente || 'cliente'} · ${cop(w.total)}`, momento: t });
      }),
      escuchar('bloqueos', query(collection(db, 'bloqueos'), where('barberoId', '==', uid)), (b, l) => {
        const t = ms(b.creadoEn) || ms(b.createdAt);
        if (t) l.push({ id: `b-${b.id}`, icono: '⛔', texto: `Bloqueaste ${b.fechaStr || b.fecha || ''} · ${b.motivo || 'No disponible'}`, momento: t });
      }),
      escuchar('calificaciones', query(collection(db, 'calificaciones'), where('barberoId', '==', uid)), (r, l) => {
        const t = ms(r.creadoEn);
        if (t) l.push({ id: `r-${r.id}`, icono: '⭐', texto: `${(r.clienteNombre || 'Un cliente').split(' ')[0]} te calificó con ${r.estrellas} ${r.estrellas === 1 ? 'estrella' : 'estrellas'}${r.comentario ? `: “${r.comentario}”` : ''}`, momento: t });
      }),
    ];
    return () => subs.forEach((u) => u());
  }, [uid]);

  const lista = useMemo(
    () => Object.values(fuentes).flat().filter((n) => n.momento <= Date.now() + 60000).sort((a, b) => b.momento - a.momento).slice(0, 50),
    [fuentes]
  );
  const noLeidas = vistasHasta ? lista.filter((n) => n.momento > vistasHasta).length : 0;

  // Al abrir la campana todo queda visto y la burbuja vuelve a cero.
  const marcarVistas = useCallback(() => {
    const ahora = Date.now();
    if (claveVistas) localStorage.setItem(claveVistas, String(ahora));
    setVistasHasta(ahora);
  }, [claveVistas]);

  return { lista, noLeidas, vistasHasta, marcarVistas };
}
