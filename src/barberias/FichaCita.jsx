import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { deISO, pesos } from './utilBarberia';
import { horaCorta } from '../pages/profesionales/agendaBarberia/utilAgenda';

const iniciales = (t = '') => String(t).trim().split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase() || 'C';
const duracionTexto = (min) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
const fechaCabecera = (iso) => deISO(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');

/*
  Ficha de una cita (estilo tarjeta doble):
  - Izquierda: el cliente (iniciales, contacto, etiquetas, acciones y datos).
  - Derecha: cabecera con degradado (fecha, hora, estado), los servicios con su color, hora, duración,
    barbero y precio, el total y la acción principal.
  En el teléfono ocupa toda la pantalla y el cliente pasa arriba de los servicios.
*/
const MQ = '(min-width: 768px)';
function useAncho() {
  const [ancho, setAncho] = useState(() => typeof window !== 'undefined' && window.matchMedia(MQ).matches);
  useEffect(() => {
    const m = window.matchMedia(MQ);
    const f = () => setAncho(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return ancho;
}

export default function FichaCita({
  cliente, fecha, ini, fin, estado, origen, servicios = [], total, onAnadir, textoAnadir = 'Añadir servicio', children, pie, onCerrar,
}) {
  const durTotal = servicios.reduce((a, s) => a + (s.dur || 0), 0);
  const ancho = useAncho();
  return (
    <div className="vk-capa fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label={`Cita de ${cliente.nombre}`}
        className="relative w-full sm:max-w-4xl h-full sm:h-[min(44rem,92dvh)] bg-white sm:rounded-[2rem] shadow-2xl overflow-hidden flex flex-col md:flex-row">

        {/* Cliente (computador) */}
        {ancho && <aside className="flex w-72 shrink-0 flex-col bg-gradient-to-b from-slate-50 via-white to-white border-r border-slate-100 overflow-y-auto">
          <PanelCliente cliente={cliente} />
        </aside>}

        {/* Cita */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col">
          <header className="relative shrink-0 px-5 sm:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16 text-white overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 35%, #0ea5e9 75%, #22d3ee 100%)' }}>
            <span className="pointer-events-none absolute -right-10 -top-16 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
            <span className="pointer-events-none absolute right-24 top-10 w-32 h-32 rounded-full bg-cyan-300/20 blur-2xl" />
            <div className="relative flex items-start gap-3 pr-11">
              <div className="min-w-0 flex-1">
                <p className="text-2xl sm:text-[28px] font-black tracking-tight first-letter:uppercase">{fechaCabecera(fecha)}</p>
                <p className="text-sm font-semibold text-white/85 mt-0.5">{horaCorta(ini, true)} – {horaCorta(fin, true)}{origen ? ` · ${origen}` : ''}</p>
              </div>
              {estado && <span className={`shrink-0 mt-1 text-xs font-extrabold px-3 py-1.5 rounded-full bg-white/20 ring-1 ring-white/40 backdrop-blur ${estado.clase || ''}`}>{estado.texto}</span>}
            </div>
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 ring-1 ring-white/40 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain -mt-10 px-3 sm:px-5 pb-4 space-y-3 relative">
            {/* Cliente (teléfono) */}
            {!ancho && (
              <div className="rounded-3xl bg-white shadow-lg shadow-slate-900/5 ring-1 ring-slate-200/70">
                <PanelCliente cliente={cliente} compacto />
              </div>
            )}

            <div className="rounded-3xl bg-white shadow-lg shadow-slate-900/5 ring-1 ring-slate-200/70 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="font-black text-slate-900">Servicios</p>
                <p className="text-xs font-bold text-slate-500">{duracionTexto(durTotal)} en total</p>
              </div>
              <ul className="space-y-2.5">
                {servicios.map((s, i) => (
                  <li key={`${s.nombre}-${i}`} className="relative rounded-2xl pl-4 pr-3 py-2.5 flex items-start gap-3 overflow-hidden"
                    style={{ background: `linear-gradient(90deg, ${s.color}1f, ${s.color}08 70%, transparent)` }}>
                    <span className="absolute left-0 inset-y-0 w-1" style={{ background: s.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-slate-900 break-words">{s.nombre}</p>
                      <p className="text-xs text-slate-500 mt-0.5 break-words">
                        {horaCorta(s.ini, true)} · {duracionTexto(s.dur)}{s.barbero ? <> · <span className="text-rose-500">♥</span> {s.barbero}</> : null}
                      </p>
                    </div>
                    {s.precio > 0 && <p className="shrink-0 text-sm font-black text-slate-900 tabular-nums">{pesos(s.precio)}</p>}
                  </li>
                ))}
              </ul>
              {onAnadir && (
                <button type="button" onClick={onAnadir} className="vk-presion mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-full px-3.5 py-2 cursor-pointer"><Plus size={15} /> {textoAnadir}</button>
              )}
            </div>
            {children}
          </div>

          <footer className="shrink-0 border-t border-slate-100 bg-white/95 backdrop-blur px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-sm font-bold text-slate-500">Total</span>
              <span className="text-xl font-black text-slate-900 tabular-nums">{pesos(total)}</span>
            </div>
            {pie}
          </footer>
        </section>
      </div>
    </div>
  );
}

function PanelCliente({ cliente, compacto = false }) {
  if (compacto) {
    return (
      <div className="p-4">
        <div className="flex items-center gap-3">
          <Avatar nombre={cliente.nombre} tam="w-14 h-14 text-lg" />
          <div className="min-w-0 flex-1">
            <p className="font-black text-slate-900 break-words leading-tight">{cliente.nombre}</p>
            {cliente.contacto.filter(Boolean).map((l) => <p key={l} className="text-xs text-slate-500 break-all">{l}</p>)}
          </div>
        </div>
        {cliente.etiquetas?.length > 0 && <Etiquetas lista={cliente.etiquetas} />}
        {cliente.acciones && <div className="mt-3">{cliente.acciones}</div>}
        {cliente.datos?.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {cliente.datos.map(({ Icono, titulo, texto }) => (
              <div key={titulo} className="rounded-2xl bg-slate-50 px-3 py-2 min-w-0">
                <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1">{Icono && <Icono size={11} />} {titulo}</p>
                <p className="text-xs font-extrabold text-slate-900 break-words">{texto}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="px-5 pt-8 pb-6">
      <div className="flex flex-col items-center text-center">
        <Avatar nombre={cliente.nombre} tam="w-20 h-20 text-2xl" />
        <p className="mt-3 text-lg font-black text-slate-900 break-words leading-tight">{cliente.nombre}</p>
        {cliente.contacto.filter(Boolean).map((l) => <p key={l} className="text-xs text-slate-500 break-all mt-0.5">{l}</p>)}
        {cliente.etiquetas?.length > 0 && <Etiquetas lista={cliente.etiquetas} centro />}
        {cliente.acciones && <div className="mt-4 w-full">{cliente.acciones}</div>}
      </div>
      {cliente.datos?.length > 0 && (
        <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
          {cliente.datos.map(({ Icono, titulo, texto }) => (
            <li key={titulo} className="flex items-start gap-3 py-3">
              {Icono && <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Icono size={15} /></span>}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{titulo}</p>
                <p className="text-xs text-slate-500 break-words">{texto}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const Avatar = ({ nombre, tam }) => (
  <span className={`${tam} shrink-0 rounded-full flex items-center justify-center font-black text-violet-700 ring-4 ring-white shadow-md`}
    style={{ background: 'linear-gradient(135deg, #ede9fe, #e0f2fe)' }}>{iniciales(nombre)}</span>
);

const Etiquetas = ({ lista, centro = false }) => (
  <div className={`mt-3 flex flex-wrap gap-1.5 ${centro ? 'justify-center' : ''}`}>
    {lista.map((e) => (
      <span key={e.texto} className={`text-[11px] font-extrabold px-3 py-1 rounded-full ${e.clase || 'bg-blue-600 text-white'}`}>{e.texto}</span>
    ))}
  </div>
);
