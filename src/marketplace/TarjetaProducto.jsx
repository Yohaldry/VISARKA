import React from 'react';
import { MessageCircle, Package, Store } from 'lucide-react';
import { enlaceWhatsapp, pesos } from './datosMarketplace';

// Tarjeta de un producto del marketplace (inicio y panel del cliente).
export default function TarjetaProducto({ p, clase = 'shrink-0 w-44 sm:w-auto snap-start' }) {
  const wa = enlaceWhatsapp(p.whatsapp, `Hola, vi en VISARKA el producto "${p.nombre}" (${pesos(p.precio)}). ¿Está disponible?`);
  return (
    <article className={`vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm flex flex-col ${clase}`}>
      <div className="relative aspect-square bg-slate-100">
        {p.foto ? <img src={p.foto} alt={p.nombre} loading="lazy" className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-slate-300"><Package size={40} /></span>}
        {p.categoria && <span className="absolute left-2 top-2 bg-white/90 text-[10px] font-extrabold text-slate-700 px-2 py-0.5 rounded-full">{p.categoria}</span>}
      </div>
      <div className="p-3 flex-1 flex flex-col">
        <p className="text-sm font-extrabold text-slate-900 line-clamp-2 leading-snug">{p.nombre}</p>
        <p className="text-[11px] text-slate-500 truncate mt-0.5 flex items-center gap-1"><Store size={11} /> {p.establecimientoNombre || 'Barbería VISARKA'}</p>
        {p.descripcion && <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{p.descripcion}</p>}
        <p className="text-base font-black text-blue-700 mt-1.5">{pesos(p.precio)}</p>
        {wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className="vk-presion mt-auto pt-2">
            <span className="w-full bg-emerald-500 text-white text-xs font-extrabold py-2 rounded-xl flex items-center justify-center gap-1.5"><MessageCircle size={14} /> Pedir por WhatsApp</span>
          </a>
        ) : <span className="mt-auto pt-2 text-[11px] text-slate-400 font-semibold">Disponible en la barbería</span>}
      </div>
    </article>
  );
}
