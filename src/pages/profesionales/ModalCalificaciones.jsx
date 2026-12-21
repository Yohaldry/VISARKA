import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { ChevronRight, Lock, ScanFace, MessageSquareText, Star, Store, UserRound, X } from 'lucide-react';
import { db } from '../../components/firebase';
import { escucharCalificacionesProfesional } from './calificacionesProfesional';

// Calificaciones del profesional: cuántas de 5, 4, 3, 2 y 1 estrellas (con filtro) y la lista completa
// con el nombre del cliente y su comentario. Si el cliente es suyo puede abrir su perfil;
// si es cliente de un establecimiento, el perfil no se muestra.
const iniciales = (n) => String(n || 'C').split(' ').filter(Boolean).slice(0, 2).map((t) => t[0]).join('').toUpperCase();
const mismoNombre = (a, b) => String(a || '').toLowerCase().includes(String(b || '').toLowerCase());
const ms = (c) => c.creadoEn?.toMillis?.() || (c.creadoEn ? new Date(c.creadoEn).getTime() : 0) || 0;
const fechaCorta = (c) => {
  const t = ms(c);
  if (t) return new Date(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
  const [y, m, d] = String(c.fechaCita || '').split('-').map(Number);
  return y ? new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

// Datos de la cita de cada calificación (para saber de quién es el cliente y su nombre completo).
async function detalleDe(c) {
  if (c.tipo === 'asesoria' || c.asesoriaId) {
    return { nombre: String(c.clienteNombre || '').trim() || 'Cliente', asesoria: true, deEstablecimiento: false, servicio: c.servicio || 'Asesoría visagista' };
  }
  const id = c.citaId || c.id;
  let cita = null;
  let domicilio = false;
  try {
    const s = await getDoc(doc(db, 'citas', id));
    if (s.exists()) cita = { id: s.id, ...s.data() };
    else {
      const s2 = await getDoc(doc(db, 'serviciosenlinea', id));
      if (s2.exists()) { cita = { id: s2.id, solicitudId: s2.id, ...s2.data() }; domicilio = true; }
    }
  } catch { /* sin datos de la cita */ }
  const deEstablecimiento = Boolean(cita ? cita.origen === 'barberia' : c.establecimientoId);
  let nombre = String(cita?.clienteNombre || cita?.nombreCliente || c.clienteNombre || '').trim();
  const clienteId = cita?.clienteId || c.clienteId || '';
  if (!deEstablecimiento && clienteId) {
    try {
      const p = await getDoc(doc(db, 'clientes', clienteId));
      const d = p.exists() ? p.data() : {};
      if (d.nombre && !nombre) nombre = d.nombre;
      if (d.apellido && !mismoNombre(nombre, d.apellido)) nombre = `${nombre} ${d.apellido}`.trim();
    } catch { /* sin perfil de cuenta */ }
  }
  return {
    nombre: nombre || 'Cliente',
    deEstablecimiento,
    establecimiento: cita?.establecimientoNombre || '',
    citaId: cita && !domicilio ? cita.id : '',
    solicitudId: cita?.solicitudId || '',
    fechaCita: cita?.fecha || cita?.fechaStr || '',
    servicio: c.servicio || (Array.isArray(cita?.servicios) ? cita.servicios.map((s) => s?.nombre || s).filter(Boolean).join(', ') : cita?.servicio || ''),
  };
}

export default function ModalCalificaciones({ uid, onCerrar, onVerCliente }) {
  const [lista, setLista] = useState(null);
  const [detalles, setDetalles] = useState({});
  const [filtro, setFiltro] = useState(0); // 0 = todas
  const [soloComentario, setSoloComentario] = useState(false);

  useEffect(() => {
    if (!uid) return undefined;
    return escucharCalificacionesProfesional(uid, (todas) => {
      setLista(todas.filter((c) => Number(c.estrellas) >= 1).sort((a, b) => ms(b) - ms(a)));
    });
  }, [uid]);

  useEffect(() => {
    if (!lista) return undefined;
    let vivo = true;
    const faltan = lista.filter((c) => !detalles[c.id]);
    if (!faltan.length) return undefined;
    Promise.all(faltan.map(async (c) => [c.id, await detalleDe(c)])).then((pares) => {
      if (vivo) setDetalles((d) => ({ ...d, ...Object.fromEntries(pares) }));
    });
    return () => { vivo = false; };
  }, [lista]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cerrar con Escape.
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onCerrar]);

  const conteo = useMemo(() => {
    const n = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    (lista || []).forEach((c) => { n[Math.round(Number(c.estrellas))] += 1; });
    return n;
  }, [lista]);
  const total = lista?.length || 0;
  const promedio = total ? lista.reduce((a, c) => a + Number(c.estrellas), 0) / total : 0;
  const visibles = (lista || []).filter((c) => (!filtro || Math.round(Number(c.estrellas)) === filtro) && (!soloComentario || String(c.comentario || '').trim()));
  const conComentario = (lista || []).filter((c) => String(c.comentario || '').trim()).length;

  return (
    <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onCerrar()} role="dialog" aria-modal="true" aria-label="Tus calificaciones">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Encabezado y estadística */}
        <div className="relative bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 text-white px-5 pt-5 pb-4 shrink-0">
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/20 grid place-items-center cursor-pointer"><X size={17} /></button>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-50">Tus calificaciones</p>
          <div className="flex items-end gap-3 mt-1">
            <p className="text-5xl font-black leading-none tabular-nums">{total ? promedio.toFixed(1) : '—'}</p>
            <div className="pb-1">
              <p className="text-lg leading-none tracking-wider">{'★'.repeat(Math.round(promedio))}<span className="text-white/40">{'★'.repeat(5 - Math.round(promedio))}</span></p>
              <p className="text-xs font-bold text-amber-50 mt-1">{total} {total === 1 ? 'calificación' : 'calificaciones'} · {conComentario} con comentario</p>
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => {
              const pct = total ? Math.round((conteo[n] / total) * 100) : 0;
              const activo = filtro === n;
              return (
                <button key={n} type="button" onClick={() => setFiltro(activo ? 0 : n)} aria-pressed={activo}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-2 py-1 cursor-pointer transition ${activo ? 'bg-white text-orange-600 shadow-md' : 'hover:bg-white/15'}`}>
                  <span className="w-9 shrink-0 text-sm font-black flex items-center gap-0.5">{n} <Star size={12} className={activo ? 'fill-amber-400 text-amber-400' : 'fill-white text-white'} /></span>
                  <span className={`flex-1 h-2.5 rounded-full overflow-hidden ${activo ? 'bg-orange-100' : 'bg-white/25'}`}>
                    <span className={`block h-full rounded-full ${activo ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-white'}`} style={{ width: `${pct}%`, transition: 'width .5s ease' }} />
                  </span>
                  <span className="w-14 shrink-0 text-right text-xs font-extrabold tabular-nums">{conteo[n]} <span className="opacity-70 font-bold">· {pct}%</span></span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtros */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 overflow-x-auto shrink-0">
          <button type="button" onClick={() => setFiltro(0)} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${!filtro ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>Todas ({total})</button>
          {[5, 4, 3, 2, 1].map((n) => (
            <button key={n} type="button" onClick={() => setFiltro(filtro === n ? 0 : n)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${filtro === n ? 'bg-amber-400 text-white' : 'bg-slate-100 text-slate-600'}`}>{n}★ ({conteo[n]})</button>
          ))}
          <button type="button" onClick={() => setSoloComentario(!soloComentario)} aria-pressed={soloComentario}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer inline-flex items-center gap-1 ${soloComentario ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}><MessageSquareText size={13} /> Con comentario</button>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {lista === null ? (
            [0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-24 rounded-2xl" />)
          ) : visibles.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-3xl">⭐</p>
              <p className="font-extrabold text-slate-900 mt-1">{total ? 'No hay calificaciones con este filtro' : 'Aún no tienes calificaciones'}</p>
              <p className="text-sm text-slate-500 mt-1">{total ? 'Prueba con otro filtro.' : 'Tus clientes te califican al finalizar cada servicio.'}</p>
            </div>
          ) : visibles.map((c, i) => {
            const d = detalles[c.id];
            const n = Math.round(Number(c.estrellas));
            return (
              <article key={c.id} className="vk-aparecer rounded-2xl ring-1 ring-slate-200/80 bg-white p-3.5" style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-full bg-vk text-white text-sm font-black grid place-items-center shrink-0">{iniciales(d?.nombre || c.clienteNombre)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-extrabold text-slate-900 truncate">{d ? d.nombre : (c.clienteNombre || 'Cliente')}</p>
                      <span className="shrink-0 text-[11px] text-slate-400">{fechaCorta(c)}</span>
                    </div>
                    <p className="text-[15px] leading-none mt-0.5"><span className="text-amber-400">{'★'.repeat(n)}</span><span className="text-slate-200">{'★'.repeat(5 - n)}</span></p>
                    {(c.servicio || d?.servicio) && <p className="text-[11.5px] text-slate-500 mt-1 truncate">{c.servicio || d.servicio}</p>}
                  </div>
                </div>
                {String(c.comentario || '').trim()
                  ? <p className="mt-2.5 text-[13.5px] text-slate-700 bg-slate-50 rounded-xl px-3 py-2">«{c.comentario}»</p>
                  : <p className="mt-2 text-xs text-slate-400 italic">Sin comentario</p>}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {!d ? <span className="vk-esqueleto h-6 w-32 rounded-full" />
                    : d.asesoria ? (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-violet-700 bg-violet-50 rounded-full px-2.5 py-1"><ScanFace size={13} /> Asesoría visagista</span>
                    ) : d.deEstablecimiento ? (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-slate-500 bg-slate-100 rounded-full px-2.5 py-1 min-w-0">
                        <Store size={13} className="shrink-0" /> <span className="truncate">Cliente de {d.establecimiento || 'un establecimiento'}</span> <Lock size={11} className="shrink-0" />
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-emerald-700 bg-emerald-50 rounded-full px-2.5 py-1"><UserRound size={13} /> Tu cliente</span>
                        <button type="button" onClick={() => onVerCliente?.({ citaId: d.citaId, solicitudId: d.solicitudId })}
                          className="vk-presion inline-flex items-center gap-1 text-xs font-extrabold text-blue-700 bg-blue-50 rounded-full px-3 py-1.5 cursor-pointer">Ver perfil <ChevronRight size={14} /></button>
                      </>
                    )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
