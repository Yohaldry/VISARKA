import { Bike, CheckCircle2, ChevronRight, Loader2, Lock, Scissors, ShoppingBag, Store } from 'lucide-react';
import { ROLES_VISIBLES } from './pasarRol';

const ICONOS = { barbero: Scissors, establecimiento: Store, domiciliario: Bike, tienda: ShoppingBag };
const COLORES = {
  barbero: 'bg-gradient-to-br from-sky-500 to-blue-700',
  establecimiento: 'bg-gradient-to-br from-indigo-500 to-violet-700',
  domiciliario: 'bg-gradient-to-br from-cyan-500 to-sky-700',
  tienda: 'bg-gradient-to-br from-emerald-500 to-teal-700',
};
const CHIPS = {
  aprobado: ['Activo', CheckCircle2, 'bg-emerald-50 text-emerald-700 ring-emerald-200'],
  pendiente: ['Entrar al instante', null, 'bg-sky-50 text-blue-700 ring-sky-200'],
  rechazado: ['Entrar al instante', null, 'bg-sky-50 text-blue-700 ring-sky-200'],
  inhabilitado: ['Inhabilitada', Lock, 'bg-slate-100 text-slate-600 ring-slate-200'],
  ninguna: ['Entrar al instante', null, 'bg-sky-50 text-blue-700 ring-sky-200'],
};
const TEXTOS = {
  aprobado: (r) => `Entra a tu panel de ${r.nombre}`,
  pendiente: (r) => r.texto,
  rechazado: (r) => r.texto,
  inhabilitado: () => 'Escríbele a soporte de VISARKA',
  ninguna: (r) => r.texto,
};

// Los paneles a los que se pasa desde la cuenta de cliente, con su estado.
export default function CuentasVisarka({ cuentas, onElegir, entrando = '' }) {
  // Dueño que también es barbero: una sola tarjeta que lleva a la vista unificada de su barbería.
  const ambos = cuentas?.barbero?.estado === 'aprobado' && cuentas?.establecimiento?.estado === 'aprobado';
  if (ambos) {
    return (
      <div className="grid grid-cols-1 gap-2">
        <button type="button" onClick={() => onElegir('establecimiento')} disabled={!!entrando}
          className="vk-presion w-full rounded-2xl p-3.5 flex items-center gap-3 text-left cursor-pointer ring-1 ring-emerald-200 bg-gradient-to-br from-white to-violet-50 disabled:cursor-wait">
          <span className="relative w-12 h-12 shrink-0">
            <span className={`absolute left-0 top-0 w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-md ${COLORES.establecimiento}`}><Store size={17} /></span>
            <span className={`absolute right-0 bottom-0 w-8 h-8 rounded-xl text-white flex items-center justify-center shadow-md ring-2 ring-white ${COLORES.barbero}`}><Scissors size={15} /></span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold text-slate-900 text-sm leading-tight">Mi barbería</span>
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Establecimiento + profesional</span>
            <span className="block text-xs text-slate-500">Tu barbería, tu agenda y tu producido en una sola vista</span>
            <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ring-1 bg-emerald-50 text-emerald-700 ring-emerald-200"><CheckCircle2 size={11} /> Activo</span>
          </span>
          {entrando === 'establecimiento' ? <Loader2 size={16} className="animate-spin text-blue-600 shrink-0" /> : <ChevronRight size={16} className="text-slate-300 shrink-0" />}
        </button>
        <button type="button" onClick={() => onElegir('barbero')} disabled={!!entrando} className="vk-presion text-xs font-extrabold text-blue-700 py-2 cursor-pointer flex items-center justify-center gap-1.5">
          {entrando === 'barbero' ? <Loader2 size={13} className="animate-spin" /> : <Scissors size={13} />} Solo mis domicilios y servicios propios
        </button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-2">
      {ROLES_VISIBLES.map((r) => {
        const Icono = ICONOS[r.id];
        const estado = cuentas?.[r.id]?.estado || 'ninguna';
        const [chip, IconoChip, claseChip] = CHIPS[estado];
        return (
          <button key={r.id} type="button" onClick={() => onElegir(r.id)} disabled={!cuentas || !!entrando}
            className={`vk-presion w-full bg-white rounded-2xl p-3 flex items-center gap-3 text-left cursor-pointer ring-1 disabled:cursor-wait ${estado === 'aprobado' ? 'ring-emerald-200' : 'ring-slate-200/80 hover:ring-sky-300'}`}>
            <span className={`relative w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 shadow-md ${COLORES[r.id]}`}>
              <Icono size={20} />
              {estado === 'aprobado' && <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 ring-2 ring-white flex items-center justify-center"><CheckCircle2 size={13} /></span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold text-slate-900 text-sm leading-tight">{r.titulo}</span>
              {r.para && <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{r.para}</span>}
              <span className="block text-xs text-slate-500 truncate">{TEXTOS[estado](r)}</span>
              {cuentas && (
                <span className={`mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ring-1 ${claseChip}`}>
                  {IconoChip && <IconoChip size={11} />} {chip}
                </span>
              )}
            </span>
            {entrando === r.id ? <Loader2 size={16} className="animate-spin text-blue-600 shrink-0" /> : <ChevronRight size={16} className="text-slate-300 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
