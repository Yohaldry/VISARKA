import React from 'react';
import { Landmark, ArrowRight, AlertTriangle, ShieldCheck } from 'lucide-react';
import SalirBloqueo from '../clientes/SalirBloqueo';

// Pantalla que cubre el panel hasta que el establecimiento registre al menos un método de pago.
export function BloqueoMetodosPago({ nombre, onIr }) {
  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="bloqueo-metodos-titulo">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 px-6 pt-7 pb-6 text-white text-center">
          <span className="mx-auto w-16 h-16 rounded-2xl bg-white/25 ring-1 ring-white/40 flex items-center justify-center"><Landmark size={30} /></span>
          <h2 id="bloqueo-metodos-titulo" className="text-xl font-black mt-3">Configura tus métodos de pago</h2>
          <p className="text-sm text-white/90 mt-1">{nombre ? `${nombre} aún` : 'Tu establecimiento aún'} no tiene ningún método de pago registrado.</p>
        </div>
        <div className="p-6 space-y-3">
          <p className="text-sm text-slate-700 flex gap-2"><AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" /> <span>Para seguir usando el panel debes registrar <b>al menos 1 método de pago</b>.</span></p>
          <p className="text-sm text-slate-600 flex gap-2"><ShieldCheck size={18} className="text-emerald-500 shrink-0 mt-0.5" /> <span>Así tus clientes pueden pagarte anticipos y reservas en línea con total confianza.</span></p>
          <button type="button" onClick={onIr} autoFocus className="vk-presion w-full mt-2 bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-500/25">
            Ir a métodos de pago <ArrowRight size={16} />
          </button>
          <SalirBloqueo className="pt-1" />
        </div>
      </div>
    </div>
  );
}

// Recordatorio dentro de Ajustes mientras no haya métodos guardados.
export function AvisoMetodosPago({ onIr }) {
  return (
    <button type="button" onClick={onIr} className="vk-presion w-full mb-4 text-left bg-amber-50 ring-1 ring-amber-300 rounded-2xl px-4 py-3 flex items-center gap-3 cursor-pointer">
      <AlertTriangle size={20} className="text-amber-500 shrink-0" />
      <span className="text-sm text-amber-900 flex-1"><b>Registra al menos 1 método de pago</b> y guarda los cambios para desbloquear el panel.</span>
      <ArrowRight size={16} className="text-amber-700" />
    </button>
  );
}
