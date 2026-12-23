// Admin: días y horarios en que los jefes de operación pueden hacer visitas de verificación.
import { useState } from 'react';
import { CalendarDays, CalendarPlus, Loader2, Trash2 } from 'lucide-react';
import { Boton, Vacio, claseInput } from '../barberias/ui';
import { FRANJAS } from '../components/verificacion/VisitaVerificacion';
import { fechaLarga, guardarDia, hoyISO, quitarDia, useDiasVisita } from '../components/verificacion/diasVisita';

export default function DiasVisitaAdmin({ onAviso }) {
  const { cargando, dias } = useDiasVisita({ desde: hoyISO() });
  const manana = new Date(Date.now() + 86400000).toLocaleDateString('en-CA');
  const [fecha, setFecha] = useState(manana);
  const [franjas, setFranjas] = useState(['manana', 'tarde']);
  const [guardando, setGuardando] = useState(false);

  const alternar = (k) => setFranjas((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));
  const agregar = async () => {
    if (!fecha || fecha <= hoyISO()) { onAviso?.('Elige una fecha desde mañana'); return; }
    if (!franjas.length) { onAviso?.('Marca al menos un horario'); return; }
    setGuardando(true);
    try {
      await guardarDia(fecha, Object.keys(FRANJAS).filter((k) => franjas.includes(k)));
      onAviso?.('Día habilitado para visitas ✓');
    } catch (e) { console.error(e); onAviso?.('No se pudo guardar el día'); }
    setGuardando(false);
  };
  const quitar = async (f) => {
    try { await quitarDia(f); onAviso?.('Día quitado'); } catch { onAviso?.('No se pudo quitar el día'); }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white ring-1 ring-slate-200 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-black text-slate-900">Habilitar un día de visitas</h3>
          <p className="text-xs text-slate-500">Los establecimientos solo pueden pedir la visita de verificación en los días y horarios que habilites aquí.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex-1 min-w-[10rem]"><span className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">Fecha</span>
            <input type="date" min={manana} value={fecha} onChange={(e) => setFecha(e.target.value)} className={claseInput} />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(FRANJAS).map(([k, t]) => (
              <button key={k} type="button" onClick={() => alternar(k)} aria-pressed={franjas.includes(k)}
                className={`h-11 px-3 rounded-xl text-xs font-black ring-1 cursor-pointer transition ${franjas.includes(k) ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-slate-600 ring-slate-200'}`}>{t}</button>
            ))}
          </div>
          <Boton onClick={agregar} disabled={guardando}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <CalendarPlus size={16} />} Habilitar</Boton>
        </div>
      </section>

      {cargando ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-blue-600" /></div>
      ) : dias.length === 0 ? (
        <Vacio Icono={CalendarDays} titulo="No hay días habilitados" texto="Mientras no habilites días, los establecimientos no pueden solicitar la visita de verificación." />
      ) : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {dias.map((d) => (
            <li key={d.fecha} className="vk-aparecer flex items-center gap-3 rounded-2xl bg-white ring-1 ring-slate-200 px-3.5 py-3">
              <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0"><CalendarDays size={18} /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-extrabold text-slate-900 capitalize truncate">{fechaLarga(d.fecha)}</span>
                <span className="mt-1 flex flex-wrap gap-1">{d.franjas.map((k) => <span key={k} className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[10px] font-bold">{FRANJAS[k] || k}</span>)}</span>
              </span>
              <button type="button" onClick={() => quitar(d.fecha)} aria-label="Quitar día" className="w-9 h-9 rounded-xl text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
