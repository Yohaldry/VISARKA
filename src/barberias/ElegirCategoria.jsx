import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Check, Loader2 } from 'lucide-react';
import { db } from '../components/firebase';
import { CATEGORIAS } from './categorias';
import SalirBloqueo from '../clientes/SalirBloqueo';

// Alerta obligatoria: el establecimiento que aún no tiene categoría la elige para seguir con su gestión.
export default function ElegirCategoria({ id, nombre }) {
  const [elegida, setElegida] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const guardar = async () => {
    if (!elegida) return;
    setGuardando(true); setError('');
    try { await updateDoc(doc(db, 'establecimientos', id), { categoria: elegida }); }
    catch (e) { console.error(e); setError('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.'); setGuardando(false); }
  };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-categoria" className="vk-capa fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="vk-aparecer w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
        <span className="inline-block text-[10px] font-black uppercase tracking-widest text-amber-800 bg-amber-100 rounded-full px-2.5 py-1">Paso obligatorio</span>
        <h2 id="titulo-categoria" className="mt-2 text-xl font-black text-slate-900 leading-tight">¿Qué tipo de establecimiento es {nombre || 'el tuyo'}?</h2>
        <p className="text-sm text-slate-500 mt-1">Para continuar con tu gestión elige la categoría. Así los clientes te encuentran cuando filtran lo que buscan.</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          {CATEGORIAS.map((c) => (
            <button key={c.id} type="button" onClick={() => setElegida(c.id)} aria-pressed={elegida === c.id}
              className={`vk-presion relative text-left rounded-2xl p-3 ring-2 transition cursor-pointer ${elegida === c.id ? 'ring-blue-600 bg-blue-50' : 'ring-slate-200 bg-white'}`}>
              <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.color} flex items-center justify-center text-xl shadow`}>{c.emoji}</span>
              <span className="block mt-2 text-sm font-black text-slate-900">{c.nombre}</span>
              <span className="block text-[11px] text-slate-500 leading-snug">{c.texto}</span>
              {elegida === c.id && <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center"><Check size={12} /></span>}
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-rose-700 bg-rose-50 rounded-xl px-3 py-2">{error}</p>}
        <button type="button" onClick={guardar} disabled={!elegida || guardando} className="vk-presion mt-4 w-full py-3.5 rounded-2xl bg-vk text-white font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer">
          {guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar y continuar
        </button>
        <SalirBloqueo className="mt-3" />
      </div>
    </div>
  );
}
