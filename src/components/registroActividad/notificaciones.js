// Lectura de notificaciones: lo anotado en «actividad» y, para el establecimiento, lo que hacen
// sus clientes (reservas, confirmaciones, cancelaciones, calificaciones, lista de espera, pedidos).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';

export const ms = (v) => {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v.seconds) return v.seconds * 1000;
  const t = Date.parse(v);
  return Number.isNaN(t) ? 0 : t;
};
const cop = (n) => (Number(n) ? `$${Math.round(Number(n)).toLocaleString('es-CO')}` : '');
const totalCita = (c) => (typeof c.precioTotal === 'number' ? cop(c.precioTotal) : c.precioTotal || cop(c.precio));
const nombreServicios = (c) => (Array.isArray(c.servicios) ? c.servicios : []).map((x) => (typeof x === 'string' ? x : x?.nombre)).filter(Boolean).join(', ') || c.servicio || '';

// Lo que guardó el registro automático (ediciones, borrados, perfil, servicios, caja…).
export function escucharActividad(db, duenoId, alRecibir) {
  return onSnapshot(query(collection(db, 'actividad'), where('duenoId', '==', duenoId), limit(300)), (s) => {
    alRecibir(s.docs.map((d) => {
      const a = d.data();
      const momento = ms(a.creadoEn) || Date.now();
      const filas = (a.filas || []).map((f) => [f.k, f.v]);
      if (a.porNombre) filas.push(['Hecho por', a.porNombre]);
      return { id: `a-${d.id}`, icono: a.icono || '📝', texto: a.texto || 'Movimiento', momento, det: { titulo: a.titulo || 'Movimiento', filas } };
    }));
  }, () => alRecibir([]));
}

// Burbuja «sin leer»: cuenta lo ocurrido desde la última vez que se abrió la campana.
export function useVistas(clave) {
  const [vistasHasta, setVistasHasta] = useState(0);
  useEffect(() => {
    if (!clave) return;
    let g = Number(localStorage.getItem(clave) || 0);
    if (!g) { g = Date.now(); localStorage.setItem(clave, String(g)); }
    setVistasHasta(g);
  }, [clave]);
  const marcarVistas = useCallback(() => {
    const ahora = Date.now();
    if (clave) localStorage.setItem(clave, String(ahora));
    setVistasHasta(ahora);
  }, [clave]);
  return [vistasHasta, marcarVistas];
}

export function useNotificacionesEstablecimiento(db, estId) {
  const [fuentes, setFuentes] = useState({});
  const [vistasHasta, marcarVistas] = useVistas(estId ? `visarka_notif_est_${estId}` : '');

  useEffect(() => {
    if (!estId) return undefined;
    const poner = (nombre) => (lista) => setFuentes((f) => ({ ...f, [nombre]: lista }));
    const escuchar = (nombre, q, mapear) => onSnapshot(q, (s) => {
      const l = [];
      s.docs.forEach((d) => { try { mapear({ id: d.id, ...d.data() }, l); } catch { /* documento incompleto */ } });
      poner(nombre)(l);
    }, () => poner(nombre)([]));

    const subs = [
      escucharActividad(db, estId, poner('actividad')),
      escuchar('citas', query(collection(db, 'citas'), where('establecimientoId', '==', estId)), (c, l) => {
        if (c.esBloqueo) return;
        const quien = [c.clienteNombre || c.nombreCliente || 'Un cliente', c.clienteApellido].filter(Boolean).join(' ');
        const det = { titulo: 'Cita', filas: [['Cliente', quien], ['Teléfono', c.clienteTelefono || c.telefono], ['Profesional', c.barberoName || c.barberoNombre],
          ['Servicios', nombreServicios(c)], ['Fecha', [c.fechaStr || c.fecha, c.hora].filter(Boolean).join(' · ')], ['Total', totalCita(c)], ['Estado', c.estado], ['Notas', c.notas || c.descripcion]] };
        const creada = ms(c.creadoEn) || ms(c.createdAt);
        const enLinea = ['enlace', 'link', 'reserva', 'cliente', 'enlinea'].includes(String(c.origen || '').toLowerCase()) || c.creadaPorCliente;
        if (creada) l.push({ id: `c-${c.id}`, icono: enLinea ? '🌐' : '📅', texto: `${enLinea ? `${quien} reservó en línea` : `Nueva cita de ${quien}`}${c.barberoName ? ` con ${c.barberoName}` : ''} · ${[c.fechaStr || c.fecha, c.hora].filter(Boolean).join(' ')}`, momento: creada, det });
        if (c.confirmoCliente && ms(c.confirmoClienteEn)) l.push({ id: `cc-${c.id}`, icono: '👍', texto: `${quien} confirmó que asistirá`, momento: ms(c.confirmoClienteEn), det });
        if (c.clienteNoAsistira && ms(c.clienteNoAsistiraEn)) l.push({ id: `cn-${c.id}`, icono: '🙅', texto: `${quien} avisó que no asistirá`, momento: ms(c.clienteNoAsistiraEn), det });
        if (ms(c.finalizadaEn)) l.push({ id: `f-${c.id}`, icono: '✅', texto: `Se finalizó el servicio de ${quien}${c.barberoName ? ` (${c.barberoName})` : ''}${totalCita(c) ? ` · ${totalCita(c)}` : ''}`, momento: ms(c.finalizadaEn), det });
        const cancelada = ms(c.canceladoEn) || ms(c.canceladaEn);
        if (String(c.estado).toLowerCase().startsWith('cancelad') && cancelada) l.push({ id: `x-${c.id}`, icono: '❌', texto: `Se canceló la cita de ${quien}`, momento: cancelada, det: { ...det, filas: [...det.filas, ['Motivo', c.motivoCancelacion]] } });
      }),
      escuchar('calificaciones', query(collection(db, 'calificacionesEstablecimientos'), where('establecimientoId', '==', estId)), (r, l) => {
        const t = ms(r.creadoEn); const n = Number(r.estrellas) || 0;
        if (t) l.push({ id: `r-${r.id}`, icono: '⭐', texto: `${(r.clienteNombre || 'Un cliente').split(' ')[0]} calificó el establecimiento con ${n} ${n === 1 ? 'estrella' : 'estrellas'}${r.comentario ? `: “${r.comentario}”` : ''}`, momento: t,
          det: { titulo: 'Calificación', filas: [['Cliente', r.clienteNombre], ['Estrellas', '★'.repeat(Math.max(0, Math.min(5, n)))], ['Comentario', r.comentario]] } });
      }),
      escuchar('espera', query(collection(db, 'listaEspera'), where('establecimientoId', '==', estId)), (e, l) => {
        const t = ms(e.creadoEn);
        if (t) l.push({ id: `le-${e.id}`, icono: '⏳', texto: `${e.clienteNombre || 'Un cliente'} se anotó en la lista de espera${e.fecha ? ` para el ${e.fecha}` : ''}`, momento: t,
          det: { titulo: 'Lista de espera', filas: [['Cliente', e.clienteNombre], ['Teléfono', e.telefono], ['Servicio', e.servicio], ['Fecha', e.fecha], ['Franja', e.franja], ['Notas', e.notas]] } });
      }),
      escuchar('pedidos', query(collection(db, 'pedidosProducto'), where('establecimientoId', '==', estId)), (p, l) => {
        const t = ms(p.creadoEn);
        const quien = p.cliente?.nombre || 'un cliente';
        if (t) l.push({ id: `pp-${p.id}`, icono: '🛒', texto: `Nuevo pedido de ${quien}${p.total ? ` · ${cop(p.total)}` : ''}`, momento: t,
          det: { titulo: 'Pedido', filas: [['Cliente', quien], ['Teléfono', p.cliente?.telefono], ['Productos', (p.items || []).map((x) => `${x?.nombre || ''}${x?.cantidad > 1 ? ` ×${x.cantidad}` : ''}`).filter(Boolean).join(', ')], ['Total', cop(p.total)], ['Método', p.metodo], ['Estado', p.estado]] } });
      }),
    ];
    return () => subs.forEach((u) => u());
  }, [db, estId]);

  const lista = useMemo(() => Object.values(fuentes).flat().filter((n) => n.momento <= Date.now() + 60000).sort((a, b) => b.momento - a.momento).slice(0, 80), [fuentes]);
  const noLeidas = vistasHasta ? lista.filter((n) => n.momento > vistasHasta).length : 0;
  return { lista, noLeidas, vistasHasta, marcarVistas };
}
