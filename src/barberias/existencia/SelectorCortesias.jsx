// Al finalizar un servicio: insumos de cortesía usados (sin costo para el cliente, se descuentan del stock).
import React, { useEffect, useState } from 'react';
import { Coffee, Minus, Plus } from 'lucide-react';
import { db as dbPanel } from '../../components/firebase';
import { escucharExistencias } from './datosExistencia';

export function useCortesias(estId, activo = true) {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    if (!estId || !activo) return undefined;
    return escucharExistencias(dbPanel, estId, (l) => setLista(l.filter((p) => p.cortesia)), () => setLista([]));
  }, [estId, activo]);
  return lista;
}

// valor: { [productoId]: cantidad }
export default function SelectorCortesias({ productos, valor, onCambiar }) {
  if (!productos.length) return null;
  const poner = (id, n) => onCambiar({ ...valor, [id]: Math.max(0, n) });
  const usados = Object.values(valor).reduce((s, n) => s + (n || 0), 0);
  return (
    <div className="rounded-2xl bg-white ring-1 ring-pink-200 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Coffee size={15} className="text-pink-500" /> Insumos de cortesía</p>
        <span className="text-[10px] font-extrabold text-pink-700 bg-pink-50 rounded-full px-2 py-0.5">{usados ? `${usados} usados · sin costo` : 'Sin costo para el cliente'}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {productos.map((p) => {
          const n = valor[p.id] || 0;
          const stock = Number(p.stock) || 0;
          return n ? (
            <span key={p.id} className="vk-aparecer inline-flex items-center gap-1 rounded-full bg-pink-500 text-white pl-2.5 pr-1 py-1 text-xs font-extrabold shadow-sm shadow-pink-500/30">
              {p.nombre}
              <button type="button" onClick={() => poner(p.id, n - 1)} aria-label={`Quitar ${p.nombre}`} className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center cursor-pointer"><Minus size={12} /></button>
              <span className="tabular-nums w-4 text-center">{n}</span>
              <button type="button" disabled={n >= stock} onClick={() => poner(p.id, n + 1)} aria-label={`Otro ${p.nombre}`} className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center cursor-pointer disabled:opacity-40"><Plus size={12} /></button>
            </span>
          ) : (
            <button key={p.id} type="button" disabled={stock <= 0} onClick={() => poner(p.id, 1)} className="vk-presion inline-flex items-center gap-1 rounded-full bg-pink-50 ring-1 ring-pink-200 text-pink-700 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              <Plus size={12} /> {p.nombre}<span className="text-[10px] text-pink-400">{stock <= 0 ? 'agotado' : stock}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
