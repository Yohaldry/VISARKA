import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2 } from 'lucide-react';
import { ESTADOS } from './mx';

// Las vistas del domiciliario usan la paleta VISARKA: pone .tema-vk en <html> mientras están
// montadas (en la APK de domiciliarios, siempre).
let vistasConTema = 0;
let colorBarraAntes = null;
export function useTemaVk(activo = true) {
  useEffect(() => {
    if (!activo) return undefined;
    const html = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (vistasConTema++ === 0) {
      html.classList.add('tema-vk');
      colorBarraAntes = meta?.getAttribute('content') || null;
      meta?.setAttribute('content', '#0a1230');
    }
    return () => {
      if (--vistasConTema > 0 || window.VISARKA_APP === 'domiciliario') return;
      html.classList.remove('tema-vk');
      if (meta && colorBarraAntes) meta.setAttribute('content', colorBarraAntes);
    };
  }, [activo]);
}

// Color de las rutas hacia el cliente: naranja en Mensajería Express, índigo con el tema VISARKA.
export const colorEntrega = () => (document.documentElement.classList.contains('tema-vk') ? '#6366f1' : '#ff5a1f');

// Marca de Mensajería Express: paquete con trazo de velocidad.
export function LogoMx({ claro = false, compacto = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="relative w-10 h-10 rounded-[0.9rem] bg-mx shadow-lg shadow-orange-600/30 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 9l8-3.5 8 3.5v10l-8 3.5-8-3.5z" />
          <path d="M12 9l8 3.5 8-3.5M20 12.5V22.5" />
          <path d="M3 12h6M5 16h5M3 20h6" opacity=".85" />
        </svg>
      </span>
      {!compacto && (
        <span className="leading-none">
          <span className={`block text-[15px] font-black tracking-[0.18em] ${claro ? 'text-white' : 'text-slate-950'}`}>VISARKA</span>
          <span className="block text-[10px] font-extrabold tracking-[0.22em] uppercase text-mx mt-1">Mensajería Express</span>
        </span>
      )}
    </span>
  );
}

export function InsigniaEstado({ estado, className = '' }) {
  const e = ESTADOS[estado] || ESTADOS.pendiente;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-1 rounded-full ring-1 ${e.color} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${e.punto} ${['buscando', 'pendiente'].includes(estado) ? 'animate-pulse' : ''}`} />
      {e.txt}
    </span>
  );
}

export const claseCampo = 'w-full bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-orange-500 rounded-xl px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500';

export function Campo({ etiqueta, ayuda, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {etiqueta && <span className="block text-[12px] font-bold text-slate-700 mb-1.5">{etiqueta}</span>}
      {children}
      {error ? <span className="block text-[11px] text-rose-600 mt-1 font-semibold">{error}</span> : ayuda ? <span className="block text-[11px] text-slate-500 mt-1">{ayuda}</span> : null}
    </label>
  );
}

export function BotonMx({ children, cargando, variante = 'primario', className = '', ...props }) {
  const v = {
    primario: 'bg-mx text-white shadow-lg shadow-orange-600/25 hover:brightness-110',
    oscuro: 'bg-slate-950 text-white hover:bg-slate-800',
    claro: 'bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50',
    peligro: 'bg-rose-600 text-white hover:bg-rose-500',
    exito: 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-lg shadow-emerald-600/25',
    fantasma: 'bg-transparent text-slate-600 hover:bg-slate-100',
    libre: '',
  }[variante];
  return (
    <button type="button" {...props} disabled={props.disabled || cargando}
      className={`vk-presion inline-flex items-center justify-center gap-2 font-extrabold text-sm rounded-xl px-4 py-3 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed transition ${v} ${className}`}>
      {cargando && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

// Ventana: centrada en PC y hoja inferior en teléfono (estilos .vk-capa).
export function Hoja({ abierta, titulo, subtitulo, onCerrar, children, pie, ancho = 'max-w-lg' }) {
  useEffect(() => {
    if (!abierta) return undefined;
    const tecla = (e) => e.key === 'Escape' && onCerrar?.();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierta, onCerrar]);
  if (!abierta) return null;
  return createPortal(
    <div className="vk-capa fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={titulo}
      onClick={(e) => e.target === e.currentTarget && onCerrar?.()}>
      <div className={`w-full ${ancho} bg-white rounded-3xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden`}>
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-950 leading-tight">{titulo}</h2>
            {subtitulo && <p className="text-xs text-slate-500 mt-0.5">{subtitulo}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"><X size={17} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
        {pie && <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/80 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Vacio({ icono: Icono, titulo, texto, children }) {
  return (
    <div className="text-center py-12 px-6 bg-white rounded-3xl ring-1 ring-slate-200/70 mx-entrar">
      <span className="w-14 h-14 rounded-2xl bg-mx-suave text-orange-600 flex items-center justify-center mx-auto"><Icono size={26} /></span>
      <p className="font-black text-slate-900 mt-3">{titulo}</p>
      {texto && <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{texto}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function Kpi({ icono: Icono, etiqueta, valor, tono = 'naranja', detalle }) {
  const t = {
    naranja: 'bg-orange-50 text-orange-600', verde: 'bg-emerald-50 text-emerald-600', azul: 'bg-sky-50 text-sky-600',
    violeta: 'bg-violet-50 text-violet-600', ambar: 'bg-amber-50 text-amber-600', rosa: 'bg-rose-50 text-rose-600',
  }[tono];
  return (
    <div className="bg-white rounded-2xl ring-1 ring-slate-200/70 p-3.5 sm:p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${t}`}><Icono size={16} /></span>
        <span className="text-[11px] font-bold text-slate-500 leading-tight">{etiqueta}</span>
      </div>
      <p className="text-2xl font-black text-slate-950 mt-2 tabular-nums">{valor}</p>
      {detalle && <p className="text-[11px] text-slate-500 mt-0.5">{detalle}</p>}
    </div>
  );
}

export function Avatar({ foto, nombre, className = 'w-10 h-10', redondo = 'rounded-xl' }) {
  const ini = (nombre || 'MX').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  return foto
    ? <img src={foto} alt="" className={`${className} ${redondo} object-cover shrink-0`} />
    : <span className={`${className} ${redondo} bg-mx text-white font-black text-sm flex items-center justify-center shrink-0`}>{ini}</span>;
}

// Toasts simples para avisos breves.
export function Aviso({ aviso, onCerrar }) {
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => cerrar.current?.(), 3600);
    return () => clearTimeout(t);
  }, [aviso]);
  if (!aviso) return null;
  return createPortal(<AvisoCaja aviso={aviso} />, document.body);
}
function AvisoCaja({ aviso }) {
  const tono = aviso.tipo === 'error' ? 'bg-rose-600' : aviso.tipo === 'info' ? 'bg-slate-900' : 'bg-emerald-600';
  return (
    <div className="fixed z-[95] left-1/2 -translate-x-1/2 bottom-24 sm:bottom-8 px-4 w-full max-w-sm pointer-events-none">
      <div role="status" className={`mx-entrar ${tono} text-white text-sm font-bold rounded-2xl px-4 py-3 shadow-2xl text-center`}>{aviso.texto}</div>
    </div>
  );
}
