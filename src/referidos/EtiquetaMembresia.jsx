import { estadoBarbero, estadoMembresia } from '../barberias/membresia';
import { usdTxt } from './referidos';

// ¿El referido tiene hoy una membresía pagada y vigente?
export const conMembresia = (r = {}) => (r.tipo === 'establecimiento' ? estadoMembresia(r).activa : estadoBarbero(r).activa);

// Etiquetas del referido: con o sin membresía y, solo si es positiva, la ganancia que deja.
export default function EtiquetaMembresia({ r, ganado = 0 }) {
  const activa = conMembresia(r);
  return (
    <span className="flex flex-wrap items-center gap-1 mt-0.5">
      <span className={`text-[10px] font-extrabold rounded-full px-2 py-0.5 ${activa ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
        {activa ? '✓ Con membresía' : 'Sin membresía'}
      </span>
      {ganado > 0 && <span className="text-[10px] font-black rounded-full px-2 py-0.5 bg-amber-100 text-amber-800">+{usdTxt(ganado)} para ti</span>}
    </span>
  );
}
