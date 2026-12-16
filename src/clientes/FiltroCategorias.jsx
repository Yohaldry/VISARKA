import React from 'react';
import { CATEGORIAS, categoriaDe } from '../barberias/categorias';

// Fichas para que el cliente elija qué tipo de establecimiento busca. Siempre empieza en «Todos».
export default function FiltroCategorias({ lista = [], valor, onCambiar, className = '' }) {
  const cuenta = (id) => lista.filter((e) => categoriaDe(e).id === id).length;
  const opciones = [{ id: 'todas', nombre: 'Todos', emoji: '✨', n: lista.length }, ...CATEGORIAS.map((c) => ({ ...c, nombre: c.plural, n: cuenta(c.id) }))];
  return (
    <div role="group" aria-label="Tipo de establecimiento" className={`flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1 ${className}`}>
      {opciones.map((o) => (
        <button key={o.id} type="button" onClick={() => onCambiar(o.id)} aria-pressed={valor === o.id}
          className={`vk-presion shrink-0 inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition ${valor === o.id ? 'bg-slate-900 text-white shadow-md' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>
          <span aria-hidden>{o.emoji}</span>{o.nombre}
          {o.n > 0 && <span className={`text-[10px] tabular-nums ${valor === o.id ? 'text-white/70' : 'text-slate-400'}`}>{o.n}</span>}
        </button>
      ))}
    </div>
  );
}
