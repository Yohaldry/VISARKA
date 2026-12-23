import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, X } from 'lucide-react';

export const tiempoRelativo = (t) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'Hace un momento';
  if (s < 3600) return `Hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `Hace ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'Ayer' : `Hace ${d} días`;
};

// Detalle de una notificación (mismo diseño en todos los paneles).
export function DetalleNotificacion({ notif, onCerrar }) {
  if (!notif) return null;
  const filas = (notif.det?.filas || []).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  return createPortal(
    <div className="vk-capa fixed inset-0 z-[9999] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()} role="dialog" aria-modal="true" aria-label="Detalle de la notificación">
      <div className="vk-aparecer w-full max-w-lg bg-white rounded-[2rem] shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col">
        <div className="bg-vk-intenso text-white px-5 pt-5 pb-6 relative">
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          <span className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center text-3xl">{notif.icono}</span>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-sky-100 mt-3">{notif.det?.titulo || 'Notificación'}</p>
          <h2 className="text-xl font-black leading-snug mt-0.5 pr-8">{notif.texto}</h2>
          <p className="text-xs text-white/80 mt-1">{new Date(notif.momento).toLocaleString('es-CO', { dateStyle: 'full', timeStyle: 'short' })} · {tiempoRelativo(notif.momento)}</p>
        </div>
        <dl className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto">
          {filas.map(([k, v]) => (
            <div key={k} className={`bg-slate-50 rounded-2xl px-3.5 py-2.5 ${String(v).length > 40 ? 'sm:col-span-2' : ''}`}>
              <dt className="text-[11px] font-bold text-slate-400 uppercase">{k}</dt>
              <dd className="text-sm font-semibold text-slate-800 break-words">{String(v)}</dd>
            </div>
          ))}
          {!filas.length && <p className="text-sm text-slate-500">No hay más información de este movimiento.</p>}
        </dl>
        <div className="px-5 pb-5"><button type="button" onClick={onCerrar} className="vk-presion w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Cerrar</button></div>
      </div>
    </div>,
    document.body,
  );
}

// Campana con la lista de movimientos. «oscura» para la barra lateral del escritorio.
export default function CampanaNotificaciones({ lista = [], noLeidas = 0, vistasHasta = 0, marcarVistas, oscura = false, abajo = true }) {
  const [abierta, setAbierta] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [resaltarDesde, setResaltarDesde] = useState(0);
  const [pos, setPos] = useState(null);
  const caja = useRef(null);
  const lista_ = useRef(null);
  useEffect(() => {
    if (!abierta) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target) && !lista_.current?.contains(e.target)) setAbierta(false); };
    const cerrar = () => setAbierta(false);
    document.addEventListener('pointerdown', fuera);
    window.addEventListener('resize', cerrar);
    return () => { document.removeEventListener('pointerdown', fuera); window.removeEventListener('resize', cerrar); };
  }, [abierta]);
  // La lista se ubica junto a la campana pero siempre dentro de la pantalla (también en teléfonos).
  const alternar = () => {
    if (!abierta) {
      setResaltarDesde(vistasHasta); marcarVistas?.();
      const r = caja.current.getBoundingClientRect();
      const ancho = Math.min(352, window.innerWidth - 24);
      const left = Math.max(12, Math.min(abajo ? r.right - ancho : r.left, window.innerWidth - ancho - 12));
      setPos(abajo ? { left, top: r.bottom + 8, width: ancho } : { left, bottom: window.innerHeight - r.top + 8, width: ancho });
    }
    setAbierta((v) => !v);
  };
  return (
    <div className="relative" ref={caja}>
      <button type="button" onClick={alternar} aria-label="Notificaciones" aria-expanded={abierta} title="Notificaciones"
        className={`vk-presion relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition ${oscura ? 'bg-white/10 text-white hover:bg-white/15' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
        <Bell size={18} />
        {noLeidas > 0 && <span className="vk-pop absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">{noLeidas > 99 ? '99+' : noLeidas}</span>}
      </button>
      {abierta && pos && createPortal(
        <div ref={lista_} style={pos} className="vk-aparecer fixed bg-white ring-1 ring-slate-200 rounded-3xl shadow-2xl p-3 z-[9000] text-slate-800">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2 px-1">
            <span className="text-sm font-black text-slate-900">Notificaciones</span>
            <button type="button" onClick={() => setAbierta(false)} aria-label="Cerrar notificaciones" className="w-7 h-7 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 flex items-center justify-center cursor-pointer"><X size={15} /></button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto space-y-1">
            {lista.length === 0 ? (
              <p className="py-8 text-center text-slate-400 text-sm">🔔 Aquí verás cada movimiento de tu panel.</p>
            ) : lista.map((n, i) => {
              const nueva = n.momento > resaltarDesde;
              return (
                <button type="button" key={n.id} onClick={() => { setDetalle(n); setAbierta(false); }}
                  className={`vk-aparecer w-full text-left p-2.5 rounded-2xl transition flex items-start gap-2.5 cursor-pointer ${nueva ? 'bg-vk-suave ring-1 ring-sky-200' : 'hover:bg-slate-50'}`}
                  style={{ animationDelay: `${Math.min(i, 8) * 25}ms` }}>
                  <span className="w-9 h-9 rounded-full bg-white ring-1 ring-slate-200 flex items-center justify-center text-base shrink-0">{n.icono}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-semibold text-slate-800 leading-snug">{n.texto}</span>
                    <span className="text-[11px] text-slate-400 mt-0.5 block">{tiempoRelativo(n.momento)}</span>
                  </span>
                  {nueva && <span className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" aria-label="Nueva" />}
                </button>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
      <DetalleNotificacion notif={detalle} onCerrar={() => setDetalle(null)} />
    </div>
  );
}
