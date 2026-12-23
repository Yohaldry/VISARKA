import React, { useEffect, useState } from 'react';
import { duracionTxt, durDe } from './carritoCita';
import { createPortal } from 'react-dom';
import { Check, Clock, Loader2, Minus, Package, Pencil, Plus, Search, ShoppingBag, StickyNote, X } from 'lucide-react';
import { deISO, minutosDe, pesos } from './utilBarberia';
import { colorDeServicio, horaCorta } from '../pages/profesionales/agendaBarberia/utilAgenda';
import useAncho from './useAncho';

const normal = (t = '') => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const fechaCabecera = (iso) => (iso ? deISO(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Elige la fecha');

/*
  Hoja para agendar una cita, estilo carrito: a un lado los servicios en tarjetas con su color
  y − / + para elegir cuántos; al otro, la cabecera con fecha y hora, el cliente, lo elegido y el total.
  La usan el establecimiento y el profesional; cada uno pone su bloque de cliente y su forma de guardar.
*/
function Cantidad({ q, onMenos, onMas, color, nombre }) {
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={onMenos} disabled={!q} aria-label={`Quitar ${nombre}`}
        className="vk-presion w-7 h-7 rounded-full bg-white ring-1 ring-slate-200 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default"><Minus size={13} /></button>
      <span key={q} className="vk-pop min-w-5 justify-center text-sm font-black tabular-nums text-slate-900">{q}</span>
      <button type="button" onClick={onMas} aria-label={`Añadir ${nombre}`}
        className="vk-presion w-7 h-7 rounded-full text-white flex items-center justify-center cursor-pointer" style={{ background: color, boxShadow: `0 6px 14px -6px ${color}` }}><Plus size={13} /></button>
    </div>
  );
}

export default function HojaCita({
  titulo, subtitulo, fecha, hora, onFecha, onHora, profesional, cliente, servicios = [], carro, nombreProfesional,
  notas, onNotas, notasAbiertas = false, precio, duracion, onPrecio, onDuracion, error, guardando, textoGuardar = 'Agendar cita',
  onGuardar, onCerrar, avisoServicios, capa = 'z-[90]', extra = null, combos = [],
}) {
  const ancho = useAncho();
  const [buscar, setBuscar] = useState('');
  const [ajustar, setAjustar] = useState(false);
  const [verNotas, setVerNotas] = useState(notasAbiertas);
  const { carrito, cantidadDe, cambiar } = carro;
  const cantidadCombo = carro.cantidadCombo || (() => 0);

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  const unidades = carrito.reduce((a, x) => a + x.cantidad, 0);
  const filtrados = buscar.trim() ? servicios.filter((s) => normal(s.nombre).includes(normal(buscar.trim()))) : servicios;
  const lineas = carrito.reduce((acc, x) => {
    const ant = acc[acc.length - 1];
    return [...acc, { ...x, ini: ant ? ant.ini + ant.duracion * ant.cantidad : (minutosDe(hora) ?? 540) }];
  }, []);

  const cabecera = (
    <header className="relative shrink-0 px-5 pt-[max(1.1rem,env(safe-area-inset-top))] pb-5 text-white overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #312e81 0%, #4338ca 28%, #2563eb 62%, #06b6d4 100%)' }}>
      <span className="vk-flotar pointer-events-none absolute -right-12 -top-16 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
      <span className="pointer-events-none absolute right-20 top-12 w-28 h-28 rounded-full bg-fuchsia-300/25 blur-2xl" />
      <div className="relative pr-11">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/70">{titulo}</p>
        <p className="text-2xl font-black tracking-tight first-letter:uppercase mt-0.5 leading-tight">{fechaCabecera(fecha)}</p>
        {subtitulo && <p className="text-xs font-semibold text-white/80 mt-0.5">{subtitulo}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block"><span className="sr-only">Fecha</span>
            <input type="date" value={fecha || ''} onChange={(e) => onFecha(e.target.value)} className="w-full rounded-xl bg-white/15 ring-1 ring-white/30 focus:ring-2 focus:ring-white px-3 py-2 text-[16px] sm:text-sm font-bold text-white outline-none [color-scheme:dark]" />
          </label>
          <label className="block"><span className="sr-only">Hora</span>
            <input type="time" step={300} value={hora} onChange={(e) => onHora(e.target.value)} className="w-full rounded-xl bg-white/15 ring-1 ring-white/30 focus:ring-2 focus:ring-white px-3 py-2 text-[16px] sm:text-sm font-bold text-white outline-none [color-scheme:dark]" />
          </label>
        </div>
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion absolute right-4 top-[max(1rem,env(safe-area-inset-top))] w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 ring-1 ring-white/40 flex items-center justify-center cursor-pointer"><X size={18} /></button>
    </header>
  );

  const claseBuscar = 'w-full bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-indigo-500 rounded-xl pl-9 pr-3 py-2.5 text-[16px] sm:text-sm text-slate-900 outline-none transition';
  const catalogo = (
    <div className="space-y-3">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar servicio" aria-label="Buscar servicio" className={claseBuscar} />
      </div>
      {combos.length > 0 && !buscar.trim() && (
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-fuchsia-700 mb-1.5 flex items-center gap-1"><Package size={12} /> Combos</p>
          <div className="-mx-1 px-1 flex gap-2 overflow-x-auto overscroll-contain pb-1 [scrollbar-width:none]">
            {combos.map((c) => {
              const q = cantidadCombo(c);
              return (
                <div key={c.id} className={`shrink-0 w-56 rounded-2xl p-2.5 text-white relative overflow-hidden ${q ? 'ring-2 ring-fuchsia-300' : ''}`} style={{ background: 'linear-gradient(135deg, #6d28d9, #db2777)' }}>
                  <div className="flex items-start justify-between gap-1.5">
                    <p className="font-black text-[13px] leading-tight line-clamp-2">{c.nombre}</p>
                    {c.pct > 0 && <span className="shrink-0 rounded-full bg-white/25 text-[10px] font-black px-1.5 py-0.5">-{c.pct}%</span>}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {c.unidades.map((u, i) => <span key={i} className="text-[9.5px] font-bold rounded-full bg-white/20 pl-1.5 pr-2 py-0.5 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full" style={{ background: colorDeServicio(u.nombre, servicios) }} />{u.nombre}</span>)}
                  </div>
                  <div className="flex items-end justify-between gap-1.5 mt-2">
                    <p className="leading-none"><span className="block text-[10px] text-white/70 line-through tabular-nums">{pesos(c.regular)}</span><span className="font-black tabular-nums">{pesos(c.precio)}</span><span className="block text-[10px] text-white/75 mt-0.5">{duracionTxt(c.duracion)}</span></p>
                    {q ? (
                      <div className="flex items-center gap-1 bg-white/20 rounded-full p-0.5">
                        <button type="button" onClick={() => cambiar(c, -1)} aria-label={`Quitar ${c.nombre}`} className="vk-presion w-7 h-7 rounded-full bg-white text-fuchsia-700 flex items-center justify-center cursor-pointer"><Minus size={13} /></button>
                        <span className="w-4 text-center text-sm font-black">{q}</span>
                        <button type="button" onClick={() => cambiar(c, 1)} aria-label={`Añadir otro ${c.nombre}`} className="vk-presion w-7 h-7 rounded-full bg-white text-fuchsia-700 flex items-center justify-center cursor-pointer"><Plus size={13} /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => cambiar(c, 1)} className="vk-presion h-8 px-3 rounded-full bg-white text-fuchsia-700 text-xs font-black flex items-center gap-1 cursor-pointer"><Plus size={13} /> Añadir</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {!servicios.length ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl ring-1 ring-slate-200 p-4">{avisoServicios || 'Aún no hay servicios creados.'}</p>
      ) : !filtrados.length ? (
        <p className="text-sm text-slate-500 text-center py-6">No hay servicios con «{buscar}».</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {filtrados.map((s, i) => {
            const color = colorDeServicio(s.nombre, servicios);
            const q = cantidadDe(s.nombre);
            return (
              <div key={s.id || s.nombre} className="vk-aparecer relative rounded-2xl bg-white overflow-hidden transition-shadow duration-200"
                style={{ animationDelay: `${Math.min(i, 12) * 30}ms`, boxShadow: q ? `0 0 0 2px ${color}, 0 12px 26px -12px ${color}` : '0 0 0 1px rgb(226 232 240)' }}>
                <button type="button" onClick={() => cambiar(s, 1)} className="vk-presion relative w-full text-left pl-4 pr-3 pt-3 pb-2 cursor-pointer"
                  style={{ background: `linear-gradient(140deg, ${color}2e, ${color}0d 55%, #ffffff)` }}>
                  <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
                  <p className="font-extrabold text-[13px] text-slate-900 leading-tight line-clamp-2 pr-6 min-h-[2.1rem]">{s.nombre}</p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-1 flex items-center gap-1"><Clock size={11} /> {duracionTxt(durDe(s))}</p>
                  <p className="text-sm font-black text-slate-900 tabular-nums mt-0.5">{pesos(s.precio)}</p>
                  {q > 0 && <span key={q} className="vk-pop absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full text-[11px] font-black text-white items-center justify-center" style={{ background: color }}>×{q}</span>}
                </button>
                <div className="flex items-center justify-end px-2 pb-2 pt-1 bg-white">
                  <Cantidad q={q} color={color} nombre={s.nombre} onMenos={() => cambiar(s, -1)} onMas={() => cambiar(s, 1)} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const bloqueCarrito = (
    <div className="rounded-3xl bg-white shadow-lg shadow-slate-900/5 ring-1 ring-slate-200/70 p-4">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <p className="font-black text-slate-900 flex items-center gap-2"><ShoppingBag size={16} className="text-indigo-600" /> Servicios
          {unidades > 0 && <span key={unidades} className="vk-pop text-[11px] font-black text-white bg-gradient-to-r from-indigo-600 to-sky-500 rounded-full px-2 py-0.5">{unidades}</span>}
        </p>
        {carrito.length > 0 && <p className="text-xs font-bold text-slate-500">{duracionTxt(duracion)} en total</p>}
      </div>
      {!carrito.length ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 px-4 py-5 text-center">
          <p className="text-sm font-bold text-slate-600">Aún no hay servicios</p>
          <p className="text-xs text-slate-400 mt-0.5">{ancho ? 'Toca un servicio de la izquierda para añadirlo.' : 'Toca un servicio de arriba para añadirlo.'} Usa + si el cliente quiere más de uno.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {lineas.map((x) => (
            <li key={x.clave || x.nombre} className="vk-aparecer relative rounded-2xl pl-4 pr-2.5 py-2.5 flex items-center gap-2 overflow-hidden"
              style={{ background: `linear-gradient(90deg, ${x.color}24, ${x.color}0a 70%, transparent)` }}>
              <span className="absolute left-0 inset-y-0 w-1" style={{ background: x.color }} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-sm text-slate-900 break-words">{x.combo && <Package size={13} className="inline -mt-0.5 mr-1 text-fuchsia-600" />}{x.nombre}{x.cantidad > 1 && <span className="ml-1 text-xs font-black" style={{ color: x.color }}>×{x.cantidad}</span>}</p>
                {x.combo && <p className="flex flex-wrap gap-1 mt-1">{x.filas.map((f, i) => <span key={i} className="text-[10px] font-bold rounded-full px-1.5 py-0.5 text-slate-700" style={{ background: `${colorDeServicio(f.nombre, servicios)}22`, boxShadow: `inset 3px 0 0 ${colorDeServicio(f.nombre, servicios)}` }}>{f.nombre}</span>)}</p>}
                <p className="text-[11px] text-slate-500 mt-0.5">{horaCorta(x.ini, true)} · {duracionTxt(x.duracion * x.cantidad)}{nombreProfesional ? <> · <span className="text-rose-500">♥</span> {nombreProfesional}</> : null}</p>
              </div>
              <div className="shrink-0 flex flex-col items-end gap-1">
                <p className="text-sm font-black text-slate-900 tabular-nums">{pesos(x.precio * x.cantidad)}</p>
                <Cantidad q={x.cantidad} color={x.color} nombre={x.nombre} onMenos={() => cambiar(x, -1)} onMas={() => cambiar(x, 1)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const claseCampo = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:bg-white rounded-xl px-3 py-2.5 text-[16px] sm:text-sm text-slate-900 outline-none transition';
  const bloqueNotas = verNotas ? (
    <label className="block">
      <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Notas (opcional)</span>
      <textarea rows={2} autoFocus={!notasAbiertas} value={notas} onChange={(e) => onNotas(e.target.value)} placeholder="Ej.: degradado bajo, trae foto de referencia" className={`${claseCampo} resize-none`} />
    </label>
  ) : (
    <button type="button" onClick={() => setVerNotas(true)} className="vk-presion inline-flex items-center gap-1.5 text-sm font-extrabold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-full px-3.5 py-2 cursor-pointer"><StickyNote size={15} /> Añadir nota</button>
  );

  const pie = (
    <footer className="shrink-0 border-t border-slate-100 bg-white/95 backdrop-blur px-4 sm:px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] space-y-2.5">
      {!ancho && carrito.length > 0 && (
        <div aria-label="Servicios elegidos" className="-mx-4 px-4 flex gap-2 overflow-x-auto overscroll-contain pb-0.5 [scrollbar-width:none]">
          {carrito.map((x) => (
            <span key={x.clave || x.nombre} className="vk-pop shrink-0 inline-flex items-center gap-1.5 rounded-full pl-3 pr-1 py-1 text-xs font-extrabold text-slate-800 ring-1"
              style={{ background: `${x.color}1f`, boxShadow: `inset 0 0 0 1px ${x.color}55` }}>
              <span className="max-w-[9.5rem] truncate">{x.nombre}</span>
              {x.cantidad > 1 && <span style={{ color: x.color }}>×{x.cantidad}</span>}
              <button type="button" onClick={() => cambiar(x, -1)} aria-label={`Quitar ${x.nombre}`}
                className="w-6 h-6 rounded-full bg-white/90 text-slate-500 flex items-center justify-center cursor-pointer"><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-500">Total</p>
          <button type="button" onClick={() => setAjustar((v) => !v)} className="text-[11px] font-extrabold text-indigo-700 inline-flex items-center gap-1 cursor-pointer"><Pencil size={11} /> {ajustar ? 'Listo' : (onPrecio ? 'Ajustar precio o duración' : 'Ajustar duración')}</button>
        </div>
        <p key={precio} className="vk-pop text-2xl font-black text-slate-900 tabular-nums">{pesos(precio)}</p>
      </div>
      {ajustar && (
        <div className={`vk-aparecer grid ${onPrecio ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
          {onPrecio && (
            <label className="block"><span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Precio</span>
              <input inputMode="numeric" value={String(precio || '')} onChange={(e) => onPrecio(e.target.value.replace(/\D/g, ''))} placeholder="0" className={claseCampo} /></label>
          )}
          <label className="block"><span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Duración (min)</span>
            <input inputMode="numeric" value={String(duracion || '')} onChange={(e) => onDuracion(e.target.value.replace(/\D/g, ''))} className={claseCampo} /></label>
        </div>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCerrar} className="vk-presion flex-1 rounded-2xl py-3 font-extrabold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer">Cancelar</button>
        <button type="button" onClick={onGuardar} disabled={guardando}
          className="vk-presion flex-[2] rounded-2xl py-3 font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg shadow-indigo-500/30"
          style={{ background: 'linear-gradient(120deg, #4338ca, #2563eb 55%, #06b6d4)' }}>
          {guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {textoGuardar}
        </button>
      </div>
    </footer>
  );

  const clienteTarjeta = (
    <div className="rounded-3xl bg-white shadow-lg shadow-slate-900/5 ring-1 ring-slate-200/70 p-4 space-y-2">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Cliente</p>
      {cliente}
    </div>
  );

  return createPortal(
    <div className={`vk-capa fixed inset-0 ${capa} bg-slate-950/55 backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4`} onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label={titulo}
        className="relative w-full sm:max-w-5xl h-full sm:h-[min(46rem,94dvh)] bg-white rounded-t-[1.75rem] sm:rounded-[2rem] shadow-2xl overflow-hidden flex flex-col md:flex-row">
        {ancho ? (
          <>
            <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-gradient-to-b from-slate-50 via-white to-indigo-50/40">
              <div className="shrink-0 px-6 pt-6 pb-3">
                <p className="text-xl font-black text-slate-900">Elige los servicios</p>
                <p className="text-sm text-slate-500">Toca una tarjeta para sumarla. Con + y − cambias cuántos quiere el cliente.</p>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pb-6">{catalogo}</div>
            </section>
            <aside className="w-[25rem] shrink-0 min-h-0 flex flex-col border-l border-slate-100 bg-slate-50/60">
              {cabecera}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-3">
                {profesional}
                {clienteTarjeta}
                {bloqueCarrito}
                {bloqueNotas}
                {extra}
              </div>
              {pie}
            </aside>
          </>
        ) : (
          <>
            {cabecera}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-4 space-y-4 bg-gradient-to-b from-slate-50 to-white">
              {profesional}
              {clienteTarjeta}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Servicios</p>
                {catalogo}
              </div>
              {bloqueCarrito}
              {bloqueNotas}
              {extra}
            </div>
            {pie}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
