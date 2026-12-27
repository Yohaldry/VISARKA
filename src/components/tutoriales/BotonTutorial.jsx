import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';
import { videoDe } from './tutoriales';

// Ventana con el video del tutorial.
export function ModalTutorial({ tutorial, nombreSeccion, onCerrar }) {
  const v = videoDe(tutorial?.url);
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes; };
  }, [onCerrar]);
  return createPortal(
    <div className="fixed inset-0 z-[10050] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Tutorial de ${nombreSeccion}`} onClick={onCerrar}>
      <div className={`vk-pop w-full flex flex-col ${v?.vertical ? 'max-w-sm' : 'max-w-3xl'} rounded-[1.75rem] overflow-hidden bg-[#0a1124] ring-1 ring-white/10 shadow-2xl`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-blue-700 via-sky-600 to-cyan-500 text-white">
          <span className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><Play size={16} fill="currentColor" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/80">Tutorial · {nombreSeccion}</p>
            <p className="font-black leading-tight truncate">{tutorial?.titulo || `Cómo usar ${nombreSeccion}`}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar tutorial" className="vk-presion w-11 h-11 -mr-1 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"><X size={20} /></button>
        </div>
        <div className={`relative w-full shrink-0 bg-black ${v?.vertical ? 'aspect-[9/16] max-h-[75vh]' : 'aspect-video'}`}>
          {!v ? <p className="absolute inset-0 flex items-center justify-center text-sm text-white/70 p-6 text-center">Este video no se puede reproducir aquí.</p>
            : v.tipo === 'iframe'
              ? <iframe title={`Tutorial de ${nombreSeccion}`} src={v.src} className="absolute inset-0 w-full h-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
              : <video src={v.src} className="absolute inset-0 w-full h-full" controls autoPlay playsInline />}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Botón «Tutorial» de una sección. Solo aparece si esa sección tiene video.
// La primera vez que se entra a la sección muestra una burbuja que invita a verlo.
export default function BotonTutorial({ panel, seccion, nombreSeccion, tutoriales, className = '' }) {
  const tutorial = tutoriales?.[seccion];
  const clave = `vk-tutorial-visto-${panel}-${seccion}`;
  const [abierto, setAbierto] = useState(false);
  const [burbuja, setBurbuja] = useState(false);
  useEffect(() => {
    if (!tutorial?.url) return undefined;
    let visto = true; try { visto = localStorage.getItem(clave) === '1'; } catch { /* sin almacenamiento */ }
    if (visto) { setBurbuja(false); return undefined; }
    setBurbuja(true);
    const t = setTimeout(() => setBurbuja(false), 7000);
    return () => clearTimeout(t);
  }, [clave, tutorial?.url]);
  if (!tutorial?.url || !videoDe(tutorial.url)) return null;
  const abrir = () => { setAbierto(true); setBurbuja(false); try { localStorage.setItem(clave, '1'); } catch { /* sin almacenamiento */ } };
  return (
    <div className={`relative inline-flex ${className}`}>
      <button type="button" onClick={abrir} aria-label={`Ver tutorial de ${nombreSeccion}`}
        className="vk-presion group relative h-9 pl-1 pr-3 rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-md shadow-sky-500/30 cursor-pointer">
        <span className="relative w-7 h-7 rounded-full bg-white/25 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-white/40 animate-ping" style={{ animationDuration: '2.2s' }} />
          <Play size={12} fill="currentColor" className="relative ml-0.5" />
        </span>
        Tutorial
      </button>
      {burbuja && (
        <button type="button" onClick={abrir} className="vk-aparecer absolute right-0 top-full mt-2 z-30 w-56 text-left rounded-2xl bg-slate-900 text-white text-xs font-bold px-3 py-2.5 shadow-xl cursor-pointer">
          <span className="absolute -top-1.5 right-6 w-3 h-3 rotate-45 bg-slate-900" />
          <span className="relative">¿Primera vez aquí? Mira el tutorial de {nombreSeccion} y aprende a usarla en un minuto.</span>
        </button>
      )}
      {abierto && <ModalTutorial tutorial={tutorial} nombreSeccion={nombreSeccion} onCerrar={() => setAbierto(false)} />}
    </div>
  );
}
