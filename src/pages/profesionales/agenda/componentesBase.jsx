import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Hoja inferior en móvil / diálogo centrado en pantallas grandes. Se monta en <body>
// para que funcione aunque la pestaña de agenda esté oculta.
export function HojaInferior({ abierta, onCerrar, titulo, subtitulo, children, pie, ancho = 'max-w-md', cerrarAlTocarFondo = true }) {
  useEffect(() => {
    if (!abierta) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onCerrar?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [abierta, onCerrar]);

  if (!abierta) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center font-sans" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] agenda-fade" onClick={cerrarAlTocarFondo ? onCerrar : undefined} />
      <div className={`relative w-full ${ancho} bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl max-h-[92vh] flex flex-col agenda-sheet`}>
        <div className="sm:hidden flex justify-center pt-2.5"><span className="w-10 h-1.5 rounded-full bg-slate-200" /></div>
        {(titulo || onCerrar) && (
          <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3">
            <div className="min-w-0">
              {titulo && <h3 className="text-base font-extrabold text-slate-900 leading-tight">{titulo}</h3>}
              {subtitulo && <p className="text-xs text-slate-500 mt-0.5">{subtitulo}</p>}
            </div>
            {onCerrar && (
              <button type="button" onClick={onCerrar} aria-label="Cerrar" className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer transition">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            )}
          </div>
        )}
        <div className="px-5 pb-4 overflow-y-auto flex-1">{children}</div>
        {pie && <div className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-white rounded-b-[28px]">{pie}</div>}
      </div>
    </div>,
    document.body
  );
}

// Botón de "deslizar para confirmar", para acciones importantes en movimiento.
export function DeslizarParaConfirmar({ texto, onConfirmar, color = 'emerald', deshabilitado = false }) {
  const TAM = 52;
  const pistaRef = useRef(null);
  const inicioRef = useRef(0);
  const [maximo, setMaximo] = useState(240);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    const pista = pistaRef.current;
    if (!pista) return undefined;
    const medir = () => setMaximo(Math.max(0, pista.clientWidth - TAM - 8));
    medir();
    const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    obs?.observe(pista);
    return () => obs?.disconnect();
  }, []);

  const colores = {
    emerald: { pista: 'bg-emerald-600', perilla: 'text-emerald-600' },
    slate: { pista: 'bg-slate-900', perilla: 'text-slate-900' },
    sky: { pista: 'bg-sky-600', perilla: 'text-sky-600' },
  }[color] || { pista: 'bg-emerald-600', perilla: 'text-emerald-600' };

  const confirmar = async () => {
    if (confirmando) return;
    setDesplazamiento(maximo);
    setConfirmando(true);
    try { await onConfirmar(); } finally {
      setConfirmando(false);
      setDesplazamiento(0);
    }
  };

  const terminar = () => {
    if (!arrastrando) return;
    setArrastrando(false);
    if (desplazamiento >= maximo * 0.85) confirmar();
    else setDesplazamiento(0);
  };

  return (
    <div
      ref={pistaRef}
      className={`relative h-[60px] rounded-2xl ${colores.pista} ${deshabilitado ? 'opacity-50' : ''} select-none touch-none overflow-hidden shadow-lg`}
      onPointerMove={(e) => {
        if (!arrastrando) return;
        setDesplazamiento(Math.min(maximo, Math.max(0, e.clientX - inicioRef.current)));
      }}
      onPointerUp={terminar}
      onPointerCancel={() => { setArrastrando(false); setDesplazamiento(0); }}
    >
      <span className="absolute inset-0 flex items-center justify-center pl-12 pr-3 text-white text-sm font-extrabold tracking-wide pointer-events-none" style={{ opacity: 1 - (desplazamiento / (maximo || 1)) * 0.9 }}>
        {confirmando ? 'Procesando…' : texto}
      </span>
      <button
        type="button"
        disabled={deshabilitado || confirmando}
        aria-label={texto}
        onPointerDown={(e) => {
          if (deshabilitado || confirmando) return;
          inicioRef.current = e.clientX - desplazamiento;
          setArrastrando(true);
          e.currentTarget.parentElement.setPointerCapture(e.pointerId);
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); confirmar(); } }}
        className={`absolute top-1 left-1 bg-white rounded-xl flex items-center justify-center ${colores.perilla} shadow-md cursor-grab active:cursor-grabbing ${arrastrando ? '' : 'transition-transform duration-300'}`}
        style={{ width: TAM, height: TAM, transform: `translateX(${desplazamiento}px)` }}
      >
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </div>
  );
}

export function Insignia({ children, tono = 'slate', className = '' }) {
  const tonos = {
    slate: 'bg-slate-100 text-slate-700',
    emerald: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-800',
    rose: 'bg-rose-100 text-rose-700',
    sky: 'bg-sky-100 text-sky-800',
    dark: 'bg-slate-900 text-white',
  };
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${tonos[tono] || tonos.slate} ${className}`}>{children}</span>;
}

export function EstadoVacio({ icono, titulo, texto, accion }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-6">
      <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-3xl mb-3">{icono}</div>
      <p className="text-sm font-extrabold text-slate-900">{titulo}</p>
      {texto && <p className="text-xs text-slate-500 mt-1 max-w-xs">{texto}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

// Iconos de línea simples usados en la agenda.
export const Icono = {
  telefono: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.11 4.18 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>,
  chat: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 21l2.2-5.4A8.5 8.5 0 1 1 21 11.5z" /></svg>,
  ruta: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 11l19-9-9 19-2-8-8-2z" /></svg>,
  pin: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>,
  reloj: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  tijera: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" /></svg>,
  calendario: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>,
  lista: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>,
  rayo: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>,
  moto: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="18.5" cy="17.5" r="3.5" /><path d="M15 6h2l3 7.5M5.5 17.5L9 10h5l1.5 4M12 6h3" /></svg>,
  ajustes: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
  flecha: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M9 18l6-6-6-6" /></svg>,
  check: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M20 6L9 17l-5-5" /></svg>,
};

// Estilos compartidos (animaciones de entrada de hojas y aviso entrante).
export const EstilosAgenda = () => (
  <style>{`
    @keyframes agendaSubir{from{transform:translateY(24px);opacity:0}to{transform:translateY(0);opacity:1}}
    @keyframes agendaFundido{from{opacity:0}to{opacity:1}}
    @keyframes agendaOnda{0%{transform:scale(.8);opacity:.7}100%{transform:scale(2.2);opacity:0}}
    .agenda-sheet{animation:agendaSubir .28s cubic-bezier(.22,1,.36,1)}
    .agenda-fade{animation:agendaFundido .2s ease-out}
    .agenda-onda{animation:agendaOnda 1.8s ease-out infinite}
    @media (prefers-reduced-motion: reduce){.agenda-sheet,.agenda-fade,.agenda-onda{animation:none}}
  `}</style>
);
