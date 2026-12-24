import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X } from 'lucide-react';
import { registrarVista, useAnunciosPendientes } from './anuncios';

// Tarjeta corta con la siguiente novedad sin ver. Aparece unos segundos después de abrir el
// panel (para no chocar con los avisos obligatorios) y se va con «Entendido».
export function TarjetaAnuncio({ anuncio, quedan = 0, onCerrar, vista = false }) {
  if (!anuncio) return null;
  return (
    <div className={`${vista ? '' : 'vk-aparecer'} w-full max-w-sm bg-white rounded-[1.75rem] shadow-2xl ring-1 ring-slate-200 overflow-hidden`}>
      <div className="bg-vk-intenso text-white px-5 pt-4 pb-5 relative overflow-hidden">
        <span className="pointer-events-none absolute -right-10 -top-12 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
        {!vista && <button type="button" onClick={onCerrar} aria-label="Cerrar novedad" className="vk-presion absolute right-2 top-2 w-11 h-11 flex items-center justify-center cursor-pointer"><span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><X size={16} /></span></button>}
        <p className="text-[10px] font-black uppercase tracking-widest text-sky-100 flex items-center gap-1"><Sparkles size={12} /> Novedad en VISARKA</p>
        <div className="flex items-center gap-3 mt-2 pr-8">
          <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-2xl shrink-0">{anuncio.emoji || '🚀'}</span>
          <h2 className="text-lg font-black leading-snug">{anuncio.titulo || 'Título de la novedad'}</h2>
        </div>
      </div>
      <div className="p-5 pt-4">
        <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{anuncio.texto || 'Escribe aquí en pocas palabras qué cambió y cómo usarlo.'}</p>
        <button type="button" onClick={vista ? undefined : onCerrar} className="vk-presion mt-4 w-full bg-vk text-white font-black text-sm py-3 rounded-2xl cursor-pointer shadow-md">
          {quedan > 0 ? `Entendido · ver ${quedan} más` : 'Entendido'}
        </button>
      </div>
    </div>
  );
}

export default function AnuncioNovedad({ db, uid, panel, nombre = '' }) {
  const { pendientes, marcarVisto } = useAnunciosPendientes(db, uid, panel);
  const [listo, setListo] = useState(false);
  useEffect(() => { const t = setTimeout(() => setListo(true), 2500); return () => clearTimeout(t); }, []);
  const actual = pendientes[0];
  const mostrando = listo && actual ? actual.id : '';
  // Cuenta la visualización apenas aparece la tarjeta.
  useEffect(() => { if (mostrando) registrarVista(db, mostrando, { uid, panel, nombre }); }, [db, mostrando, uid, panel, nombre]);
  if (!listo || !actual) return null;
  const cerrar = () => { registrarVista(db, actual.id, { uid, panel, nombre, entendido: true }); marcarVisto(actual.id); };
  return createPortal(
    <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Novedad en VISARKA"
      onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <TarjetaAnuncio key={actual.id} anuncio={actual} quedan={pendientes.length - 1} onCerrar={cerrar} />
    </div>,
    document.body,
  );
}
