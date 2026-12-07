import React, { useState } from 'react';
import { Scissors, Package, Plus, Minus } from 'lucide-react';
import { fmtCOP } from './servicios';

// Lista de servicios con botones + y − para pedir el mismo servicio varias veces.
export default function SelectorServicios({ servicios, cantidades, onCambiar }) {
  const [verPaquetes, setVerPaquetes] = useState(false);
  const hayPaquetes = (servicios || []).some((s) => s.paquete);
  const lista = (servicios || []).filter((s) => s.paquete === (hayPaquetes && verPaquetes));

  return (
    <div>
      {hayPaquetes && (
        <div className="bg-slate-100 rounded-full p-1 grid grid-cols-2 gap-1 mb-3">
          {[[false, 'Servicios', Scissors], [true, 'Paquetes', Package]].map(([v, t, I]) => (
            <button key={t} type="button" onClick={() => setVerPaquetes(v)} className={`vk-presion py-2 rounded-full text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${verPaquetes === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><I size={14} /> {t}</button>
          ))}
        </div>
      )}
      {!servicios ? (
        <div className="space-y-2">{[0, 1, 2].map((n) => <div key={n} className="vk-esqueleto h-20 rounded-2xl" />)}</div>
      ) : lista.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-8">Este profesional aún no publica {verPaquetes ? 'paquetes' : 'servicios'}.</p>
      ) : (
        <div className="space-y-2">
          {lista.map((s, n) => {
            const c = cantidades[s.id] || 0;
            return (
              <div key={s.id} style={{ animationDelay: `${Math.min(n, 6) * 35}ms` }}
                className={`vk-aparecer rounded-2xl p-3.5 flex items-center gap-3 transition-colors ${c ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200/80'}`}>
                <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${c ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}>{s.paquete ? <Package size={18} /> : <Scissors size={18} />}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-slate-900 leading-tight">{s.nombre}</span>
                  <span className="block text-xs text-slate-500 truncate">{s.descripcion || s.duracion || 'Servicio profesional'}</span>
                  <span className="block text-sm font-black text-slate-900 tabular-nums mt-0.5">{fmtCOP(s.precio)}{c > 1 && <span className="text-xs font-bold text-blue-700"> · {fmtCOP(s.precio * c)}</span>}</span>
                </span>
                {c === 0 ? (
                  <button type="button" onClick={() => onCambiar(s.id, 1)} aria-label={`Agregar ${s.nombre}`} className="vk-presion shrink-0 h-10 pl-3 pr-3.5 rounded-full bg-white ring-1 ring-blue-200 text-blue-700 text-sm font-extrabold flex items-center gap-1 cursor-pointer"><Plus size={16} strokeWidth={3} /> Agregar</button>
                ) : (
                  <div className="shrink-0 flex items-center bg-white rounded-full ring-1 ring-blue-200 shadow-sm">
                    <button type="button" onClick={() => onCambiar(s.id, -1)} aria-label={`Quitar uno de ${s.nombre}`} className="vk-presion w-10 h-10 rounded-full flex items-center justify-center text-blue-700 cursor-pointer"><Minus size={16} strokeWidth={3} /></button>
                    <span className="w-6 text-center font-black text-slate-900 tabular-nums" aria-live="polite">{c}</span>
                    <button type="button" onClick={() => onCambiar(s.id, 1)} aria-label={`Agregar otro ${s.nombre}`} className="vk-presion w-10 h-10 rounded-full flex items-center justify-center bg-vk text-white cursor-pointer"><Plus size={16} strokeWidth={3} /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[11px] text-slate-500 mt-3 text-center">¿Son varias personas? Usa <b>+</b> para pedir el mismo servicio varias veces.</p>
    </div>
  );
}
