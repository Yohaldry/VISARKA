import { useState } from 'react';
import { Globe2, Loader2, LocateFixed, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PAISES, paisDe } from './moneda';
import { verificarPaisGPS } from './verificarPais';

/*
  Botones de país con verificación obligatoria por GPS.
  - Sin país previo (registro): verifica de inmediato.
  - Con país previo (perfil): primero pregunta «¿Estás seguro de cambiar el país?».
  onCambiar(paisObj) solo se llama cuando el GPS confirma el país.
*/
export default function ElegirPais({ valor, onCambiar, confirmarCambio = true, titulo = 'País', compacto = false }) {
  const actual = valor ? paisDe(valor) : null;
  const [preguntar, setPreguntar] = useState(null);
  const [verificando, setVerificando] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const verificar = async (p) => {
    setPreguntar(null); setError(''); setOk(''); setVerificando(p.id);
    try {
      await verificarPaisGPS(p.id);
      setOk(p.id);
      onCambiar(p);
    } catch (e) {
      setError(e.mensaje || 'No pudimos verificar tu ubicación.');
    } finally {
      setVerificando('');
    }
  };

  const elegir = (p) => {
    if (verificando) return;
    if (actual && valor && p.id === actual.id) return;
    if (confirmarCambio && valor) { setError(''); setPreguntar(p); return; }
    verificar(p);
  };

  return (
    <div>
      <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Globe2 size={13} className="text-blue-600" /> {titulo}</span>
      <div className={`grid ${compacto ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'} gap-1.5`}>
        {PAISES.map((p) => {
          const sel = valor && actual?.id === p.id;
          return (
            <button key={p.id} type="button" onClick={() => elegir(p)} aria-pressed={sel} disabled={!!verificando}
              className={`vk-presion relative rounded-2xl px-2 py-2.5 text-center ring-1 cursor-pointer disabled:cursor-wait ${sel ? 'bg-blue-50 ring-2 ring-blue-500 text-blue-800' : 'bg-white ring-slate-200 text-slate-700'}`}>
              {verificando === p.id && <span className="absolute inset-0 rounded-2xl bg-white/80 flex items-center justify-center"><Loader2 size={18} className="animate-spin text-blue-600" /></span>}
              <span className="block text-xl leading-none">{p.bandera}</span>
              <span className="block text-[11px] font-extrabold mt-1 leading-tight">{p.id}</span>
              {!compacto && <span className="block text-[10px] font-bold text-slate-500">{p.moneda}{p.conversion ? ' · Bs' : ''}</span>}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1"><LocateFixed size={12} className="text-blue-600" /> Confirmamos tu país con el GPS del dispositivo.</p>
      {verificando && <p className="text-xs text-blue-700 font-bold mt-1.5">Verificando tu ubicación… acepta el permiso de GPS.</p>}
      {preguntar && (
        <div role="alertdialog" aria-label="Cambiar país" className="mt-2 rounded-2xl bg-amber-50 ring-1 ring-amber-300 p-3">
          <p className="text-sm font-extrabold text-amber-900">¿Estás seguro de cambiar el país?</p>
          <p className="text-xs text-amber-800 mt-0.5">Pasarás de {actual?.bandera} {actual?.id} a {preguntar.bandera} {preguntar.id}. Verificaremos con el GPS que te encuentres allí; tu moneda y tus métodos de pago cambiarán a los de ese país.</p>
          <div className="flex gap-2 mt-2.5">
            <button type="button" onClick={() => verificar(preguntar)} className="vk-presion flex-1 bg-amber-500 text-white text-xs font-extrabold py-2.5 rounded-xl cursor-pointer">Sí, cambiar</button>
            <button type="button" onClick={() => setPreguntar(null)} className="vk-presion flex-1 bg-white ring-1 ring-amber-300 text-amber-900 text-xs font-extrabold py-2.5 rounded-xl cursor-pointer">Cancelar</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs font-bold text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3 py-2 flex gap-1.5"><AlertTriangle size={14} className="shrink-0 mt-0.5" /> {error}</p>}
      {ok && !error && !verificando && <p className="mt-1.5 text-xs font-bold text-emerald-700 flex items-center gap-1"><CheckCircle2 size={13} /> Ubicación confirmada en {paisDe(ok).id}.</p>}
    </div>
  );
}
