import React from 'react';
import { X } from 'lucide-react';
import { iniciales, nombreBarbero } from './utilBarberia';

export function Modal({ titulo, subtitulo, onCerrar, children, ancho = 'sm:max-w-lg', pie }) {
  return (
    <div className="vk-capa fixed inset-0 z-[90] bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className={`w-full ${ancho} bg-white rounded-t-[1.75rem] sm:rounded-[1.75rem] shadow-2xl max-h-[92dvh] flex flex-col`}>
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-900 leading-tight">{titulo}</h2>
            {subtitulo && <p className="text-xs text-slate-500 mt-0.5">{subtitulo}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"><X size={17} /></button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {pie && <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-100">{pie}</div>}
      </div>
    </div>
  );
}

// grupo: para varios botones (no se envuelven en <label>, que activaría el primero al tocar el texto).
export const Campo = ({ etiqueta, children, ayuda, grupo = false }) => {
  const Envoltura = grupo ? 'div' : 'label';
  return (
    <Envoltura className="block" {...(grupo ? { role: 'group', 'aria-label': etiqueta } : {})}>
      <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">{etiqueta}</span>
      {children}
      {ayuda && <span className="block text-[11px] text-slate-400 mt-1">{ayuda}</span>}
    </Envoltura>
  );
};

export const claseInput = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-xl px-3 py-2.5 text-[16px] sm:text-sm text-slate-900 outline-none transition';

export function Boton({ children, variante = 'primario', className = '', ...props }) {
  const v = {
    primario: 'bg-vk text-white shadow-md shadow-sky-500/25',
    oscuro: 'bg-slate-900 text-white',
    suave: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
    exito: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25',
    peligro: 'bg-rose-50 text-rose-700 hover:bg-rose-100',
    borde: 'bg-white ring-1 ring-slate-200 text-slate-700 hover:ring-slate-300',
  }[variante];
  return (
    <button type="button" {...props} className={`vk-presion inline-flex items-center justify-center gap-1.5 font-extrabold text-sm px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${v} ${className}`}>
      {children}
    </button>
  );
}

export function AvatarBarbero({ b, tam = 'w-10 h-10 text-sm', anillo = '' }) {
  const n = nombreBarbero(b);
  return (
    <span className={`${tam} ${anillo} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center font-black text-white bg-vk`}>
      {b?.foto ? <img src={b.foto} alt={n} loading="lazy" className="w-full h-full object-cover" /> : iniciales(n)}
    </span>
  );
}

export function Kpi({ titulo, valor, detalle, Icono, color = 'bg-blue-50 text-blue-600', destacado }) {
  return (
    <div className={`rounded-2xl p-3.5 sm:p-4 ${destacado ? 'bg-vk-intenso text-white shadow-lg shadow-blue-800/20' : 'bg-white ring-1 ring-slate-200/80 shadow-sm'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-[11px] font-bold uppercase tracking-wider truncate ${destacado ? 'text-sky-100' : 'text-slate-500'}`}>{titulo}</p>
        {Icono && <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${destacado ? 'bg-white/15' : color}`}><Icono size={16} /></span>}
      </div>
      <p className="text-xl sm:text-2xl font-black mt-1.5 tabular-nums truncate">{valor}</p>
      {detalle && <p className={`text-[11px] mt-0.5 truncate ${destacado ? 'text-sky-100/90' : 'text-slate-500'}`}>{detalle}</p>}
    </div>
  );
}

export const Vacio = ({ Icono, titulo, texto, accion }) => (
  <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-8 text-center">
    {Icono && <span className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto"><Icono size={22} /></span>}
    <p className="font-black text-slate-900 mt-3">{titulo}</p>
    {texto && <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{texto}</p>}
    {accion && <div className="mt-4">{accion}</div>}
  </div>
);

export const Encabezado = ({ titulo, texto, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-2xl sm:text-[1.75rem] font-black text-slate-900 tracking-tight">{titulo}</h1>
      {texto && <p className="text-sm text-slate-500 mt-0.5">{texto}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2 shrink-0">{children}</div>}
  </div>
);
