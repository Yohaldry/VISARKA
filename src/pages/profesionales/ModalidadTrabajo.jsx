// Cómo trabaja el profesional: en establecimiento, a domicilio o ambas.
// Define qué pestaña abre su panel por defecto y qué métricas ve primero.
import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Store, Bike, Sparkles, Loader2, CheckCircle2, Briefcase } from 'lucide-react';
import SalirBloqueo from '../../clientes/SalirBloqueo';

export const MODALIDADES = [
  { id: 'establecimiento', titulo: 'En establecimiento', corto: 'Establecimiento', texto: 'Atiendo en una barbería, salón o local.', Icono: Store, color: 'from-blue-600 to-cyan-500' },
  { id: 'domicilio', titulo: 'A domicilio', corto: 'A domicilio', texto: 'Voy a la casa de mis clientes.', Icono: Bike, color: 'from-fuchsia-600 to-violet-600' },
  { id: 'ambas', titulo: 'Ambas', corto: 'Ambas', texto: 'En establecimiento y también a domicilio.', Icono: Sparkles, color: 'from-amber-500 to-orange-500' },
];
export const modalidadValida = (m) => MODALIDADES.some((x) => x.id === m);
// Métricas de la quincena que se ven primero: domicilios o lo del establecimiento.
export const modoMetricasDe = (m) => (m === 'domicilio' ? 'domicilios' : 'manual');

export function SelectorModalidad({ valor, onCambiar, compacto = false }) {
  return (
    <div className={`grid gap-2 ${compacto ? 'grid-cols-3' : 'grid-cols-1'}`} role="radiogroup" aria-label="Cómo trabajas">
      {MODALIDADES.map(({ id, titulo, corto, texto, Icono, color }) => {
        const activo = valor === id;
        return (
          <button key={id} type="button" role="radio" aria-checked={activo} onClick={() => onCambiar(id)}
            className={`vk-presion relative min-w-0 text-left rounded-2xl ${compacto ? 'px-1.5 py-3' : 'p-3'} ring-2 transition cursor-pointer flex ${compacto ? 'flex-col items-center text-center gap-1.5' : 'items-center gap-3'} ${activo ? 'ring-blue-500 bg-blue-50/70 shadow-md shadow-blue-500/15' : 'ring-slate-200 bg-white hover:ring-slate-300'}`}>
            <span className={`shrink-0 ${compacto ? 'w-10 h-10' : 'w-12 h-12'} rounded-2xl bg-gradient-to-br ${color} text-white flex items-center justify-center shadow-lg`}><Icono size={compacto ? 19 : 22} /></span>
            <span className="min-w-0 flex-1">
              <span className={`block font-black text-slate-900 ${compacto ? 'text-[11px] leading-tight break-words' : 'text-[15px]'}`}>{compacto ? corto : titulo}</span>
              {!compacto && <span className="block text-xs text-slate-500">{texto}</span>}
            </span>
            {activo && <CheckCircle2 size={compacto ? 16 : 20} className={`text-blue-600 ${compacto ? 'absolute top-1.5 right-1.5' : 'shrink-0'}`} />}
          </button>
        );
      })}
    </div>
  );
}

// Ventana obligatoria: cubre el panel hasta que el profesional dice cómo trabaja.
export default function ModalidadObligatoria({ db, id, onGuardada }) {
  const [valor, setValor] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const guardar = async () => {
    if (!valor || guardando) return;
    setGuardando(true); setError('');
    try {
      await updateDoc(doc(db, 'profesionales', id), { modalidadTrabajo: valor });
      onGuardada?.(valor);
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
      setGuardando(false);
    }
  };
  return (
    <div className="vk-capa fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="¿Dónde trabajas?">
      <div className="vk-aparecer w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        <div className="bg-vk-intenso text-white px-5 pt-6 pb-5 text-center shrink-0 relative overflow-hidden">
          <span className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
          <p className="relative text-[11px] font-extrabold uppercase tracking-widest text-sky-100">Paso obligatorio</p>
          <span className="relative mx-auto mt-2 w-14 h-14 rounded-2xl bg-white/15 ring-1 ring-white/30 flex items-center justify-center vk-pop"><Briefcase size={26} /></span>
          <h2 className="relative text-xl font-black mt-2">¿Dónde trabajas?</h2>
          <p className="relative text-sm text-sky-100 mt-1">Así preparamos tu panel: lo que más usas aparece primero. Puedes cambiarlo cuando quieras en tu perfil.</p>
        </div>
        <div className="p-5 overflow-y-auto space-y-3">
          <SelectorModalidad valor={valor} onCambiar={(v) => { setError(''); setValor(v); }} />
          {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
        </div>
        <div className="p-5 pt-3 border-t border-slate-100 shrink-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={guardar} disabled={!valor || guardando}
            className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-sky-500/25">
            {guardando ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />} {valor ? 'Guardar y continuar' : 'Elige una opción'}
          </button>
          <SalirBloqueo className="mt-3" />
        </div>
      </div>
    </div>
  );
}
