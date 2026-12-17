// El profesional se desvincula del establecimiento al que pertenece (se abre desde su etiqueta en Finanzas).
import React, { useState } from 'react';
import { CheckCircle2, Loader2, Unlink } from 'lucide-react';
import { Modal } from './ui';
import { cerrarVinculacion } from './vinculaciones';

export default function ModalDesvincular({ uid, barbero, onCerrar }) {
  const nombreEst = barbero?.establecimientoNombre || 'la barbería';
  const [saliendo, setSaliendo] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState(false);
  const cerrar = () => { if (!saliendo) onCerrar(); };
  const salir = async () => {
    setSaliendo(true); setError(false);
    try {
      await cerrarVinculacion({ barbero: { id: uid, ...barbero }, establecimientoId: barbero.establecimientoId, establecimientoNombre: barbero.establecimientoNombre, por: 'barbero' });
      setListo(true);
    } catch (e) {
      console.error(e);
      setError(true);
    } finally {
      setSaliendo(false);
    }
  };
  return (
    <Modal titulo={listo ? 'Desvinculación exitosa' : `¿Desvincularte de ${nombreEst}?`} onCerrar={cerrar}
      pie={listo ? (
        <button type="button" onClick={onCerrar} className="w-full py-3 rounded-2xl bg-slate-900 text-white font-extrabold cursor-pointer">Cerrar</button>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={cerrar} disabled={saliendo} className="flex-1 py-3 rounded-2xl bg-slate-100 font-bold cursor-pointer disabled:opacity-60">Volver</button>
          <button type="button" onClick={salir} disabled={saliendo} className="flex-1 py-3 rounded-2xl bg-rose-600 text-white font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">{saliendo ? <><Loader2 size={16} className="animate-spin" /> Desvinculando…</> : <><Unlink size={16} /> {error ? 'Reintentar' : 'Desvincularme'}</>}</button>
        </div>
      )}>
      {listo ? (
        <div className="text-center py-2">
          <div className="vk-pop mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 grid place-items-center mb-3"><CheckCircle2 size={30} /></div>
          <p className="text-sm text-slate-600">Ya no estás vinculado a <b>{nombreEst}</b>. Tus números hasta hoy quedan guardados y desde ahora sigues con tus finanzas propias.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-600">Tus números hasta hoy quedan guardados, para ti y para la barbería. Desde ahora sigues con tus finanzas propias y puedes vincularte a otra barbería.</p>
          {error && <p className="mt-3 text-sm font-bold text-rose-600">No se pudo desvincular. Revisa tu conexión e inténtalo de nuevo.</p>}
        </>
      )}
    </Modal>
  );
}
