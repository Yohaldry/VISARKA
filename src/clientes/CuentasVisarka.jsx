import { Bike, ChevronRight, Scissors, ShoppingBag, Store } from 'lucide-react';
import { ROLES_VISARKA } from './pasarRol';

const ICONOS = { barbero: Scissors, establecimiento: Store, domiciliario: Bike, tienda: ShoppingBag };
const COLORES = {
  barbero: 'bg-gradient-to-br from-sky-500 to-blue-700',
  establecimiento: 'bg-gradient-to-br from-indigo-500 to-violet-700',
  domiciliario: 'bg-gradient-to-br from-cyan-500 to-sky-700',
  tienda: 'bg-gradient-to-br from-emerald-500 to-teal-700',
};

// Los cuatro accesos de VISARKA a los que se pasa desde la cuenta de cliente.
export default function CuentasVisarka({ cuentas = {}, onElegir, resaltar = '' }) {
  return (
    <div className="grid grid-cols-1 gap-2">
      {ROLES_VISARKA.map((r) => {
        const Icono = ICONOS[r.id];
        const tiene = !!cuentas[r.id];
        return (
          <button key={r.id} type="button" onClick={() => onElegir(r.id)}
            className={`vk-presion w-full bg-white rounded-2xl p-3 flex items-center gap-3 text-left cursor-pointer ring-1 ${resaltar === r.id ? 'ring-2 ring-sky-400 shadow-md shadow-sky-500/15' : 'ring-slate-200/80 hover:ring-sky-300'}`}>
            <span className={`w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 shadow-md ${COLORES[r.id]}`}><Icono size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold text-slate-900 text-sm">{r.titulo}</span>
              <span className="block text-xs text-slate-500 truncate">{tiene ? `Ya tienes cuenta de ${r.nombre}` : r.texto}</span>
            </span>
            <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${tiene ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-blue-700'}`}>{tiene ? 'Entrar' : 'Registrarme'}</span>
            <ChevronRight size={16} className="text-slate-300 shrink-0" />
          </button>
        );
      })}
    </div>
  );
}
