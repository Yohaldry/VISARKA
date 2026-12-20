import { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Globe2, Loader2, CheckCircle2 } from 'lucide-react';
import SelectorUbicacion from './SelectorUbicacion';
import { paisDe } from './moneda';
import SalirBloqueo from '../../clientes/SalirBloqueo';

// ¿Falta que esta cuenta establezca su país (verificado con GPS) y su ciudad?
export const faltaUbicacion = (d) => Boolean(d) && (!d.paisVerificadoEn || !String(d.pais || '').trim() || !String(d.ciudad || '').trim());

/*
  Ventana obligatoria: cubre el panel hasta que la cuenta elige su país (confirmado con el
  GPS del dispositivo) y su ciudad. Se usa en clientes, profesionales y establecimientos.
*/
export default function UbicacionObligatoria({ db, coleccion, id, tipo = 'cuenta', onGuardada }) {
  const [u, setU] = useState({ pais: '', estado: '', ciudad: '' });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const listo = u.pais && u.ciudad;

  const guardar = async () => {
    if (!listo || guardando) return;
    setGuardando(true); setError('');
    const p = paisDe(u.pais);
    const datos = { pais: p.id, moneda: p.moneda, estado: u.estado || '', ciudad: u.ciudad, paisVerificadoEn: new Date().toISOString() };
    try {
      await setDoc(doc(db, coleccion, id), datos, { merge: true });
      onGuardada?.(datos);
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
      setGuardando(false);
    }
  };

  return (
    <div className="vk-capa fixed inset-0 z-[95] bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Establece tu país y ciudad">
      <div className="vk-aparecer w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        <div className="bg-vk-intenso text-white px-5 pt-6 pb-5 text-center shrink-0">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-sky-100">Paso obligatorio</p>
          <span className="mx-auto mt-2 w-14 h-14 rounded-2xl bg-white/15 ring-1 ring-white/30 flex items-center justify-center"><Globe2 size={26} /></span>
          <h2 className="text-xl font-black mt-2">Establece tu país y ciudad</h2>
          <p className="text-sm text-sky-100 mt-1">Para seguir usando VISARKA{tipo !== 'cuenta' ? ` como ${tipo}` : ''} debes elegir el país y la ciudad donde te encuentras. Así mostramos tu moneda, tus métodos de pago y lo que está cerca de ti.</p>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">
          <SelectorUbicacion valor={u} onCambiar={(v) => { setError(''); setU(v); }} />
          {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
        </div>
        <div className="p-5 pt-3 border-t border-slate-100 shrink-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={guardar} disabled={!listo || guardando}
            className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-sky-500/25">
            {guardando ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />} {listo ? 'Guardar y continuar' : !u.pais ? 'Elige tu país' : 'Elige tu ciudad'}
          </button>
          <SalirBloqueo className="mt-3" />
        </div>
      </div>
    </div>
  );
}
