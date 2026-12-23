import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { BadgeCheck, CalendarClock, CheckCircle2, Clock, Loader2, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { auth, db } from '../firebase';
import { Boton, Campo, Modal, claseInput } from '../../barberias/ui';
import { fechaLarga, useDiasVisita } from './diasVisita';

export const FRANJAS = { manana: 'Mañana (8 a 12)', tarde: 'Tarde (12 a 5)', noche: 'Noche (5 a 8)' };

/*
  Check azul del establecimiento: el dueño pide una visita y un jefe de operaciones de VISARKA
  va al local; si todo está bien, le pone el check. Aquí se pide y se sigue la solicitud.
*/
export default function VisitaVerificacion({ establecimiento, onAviso }) {
  const estId = establecimiento?.id;
  const [visita, setVisita] = useState(undefined);
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState({ fecha: '', franja: '', telefono: establecimiento?.telefono || '', notas: '' });
  const { cargando: cargandoDias, dias } = useDiasVisita();
  const diaElegido = dias.find((d) => d.fecha === form.fecha);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!estId) return undefined;
    return onSnapshot(doc(db, 'visitasVerificacion', estId), (s) => setVisita(s.exists() ? s.data() : null), () => setVisita(null));
  }, [estId]);

  if (!estId || establecimiento.verificado || visita === undefined) return null;

  const pedir = async (e) => {
    e.preventDefault();
    if (!diaElegido || !diaElegido.franjas.includes(form.franja)) { onAviso?.('Elige uno de los días y horarios disponibles'); return; }
    if (String(form.telefono).replace(/\D/g, '').length < 7) { onAviso?.('Escribe un teléfono de contacto'); return; }
    setGuardando(true);
    try {
      await setDoc(doc(db, 'visitasVerificacion', estId), {
        establecimientoId: estId, duenoId: establecimiento.duenoId || auth.currentUser?.uid || '',
        nombre: establecimiento.nombre || '', direccion: establecimiento.direccion || '', ciudad: establecimiento.ciudad || '', pais: establecimiento.pais || '',
        telefono: String(form.telefono).trim(), fechaPreferida: form.fecha, franja: form.franja, notas: String(form.notas || '').trim().slice(0, 300),
        estado: 'pendiente', motivo: '', fechaAgendada: '', creadoEn: serverTimestamp(),
      });
      setAbierto(false);
      onAviso?.('Solicitud enviada. Un jefe de operaciones te contactará ✓');
    } catch (err) {
      console.error(err);
      onAviso?.('No se pudo enviar la solicitud');
    }
    setGuardando(false);
  };
  const cancelar = async () => {
    try { await deleteDoc(doc(db, 'visitasVerificacion', estId)); onAviso?.('Solicitud cancelada'); } catch { onAviso?.('No se pudo cancelar'); }
  };

  const estado = visita?.estado;
  const info = {
    pendiente: { Icono: Clock, titulo: 'Visita solicitada', texto: `Preferiste el ${visita?.fechaPreferida || ''} · ${FRANJAS[visita?.franja] || ''}. Te contactaremos para confirmar.` },
    agendada: { Icono: CalendarClock, titulo: 'Visita agendada', texto: `Un jefe de operaciones irá el ${visita?.fechaAgendada || visita?.fechaPreferida || ''}${visita?.horaAgendada ? ` a las ${visita.horaAgendada}` : ''}.` },
    rechazada: { Icono: XCircle, titulo: 'Aún no te verificamos', texto: visita?.motivo ? `Motivo: ${visita.motivo}` : 'Puedes pedir una nueva visita cuando estés listo.' },
  }[estado];

  return (
    <section className="vk-aparecer relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/20">
      <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <div className="relative flex items-center gap-2.5 px-3 py-2">
        <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">{info ? <info.Icono size={16} /> : <BadgeCheck size={17} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-black leading-tight truncate">{info ? info.titulo : 'Consigue el check azul'}</p>
          <p className="text-[10.5px] text-white/85 truncate">{info ? info.texto : 'Un jefe de operaciones visita tu local y te verifica'}</p>
        </div>
        {(!visita || estado === 'rechazada') && (
          <button type="button" onClick={() => setAbierto(true)} className="vk-presion shrink-0 h-8 px-3 rounded-xl bg-white text-blue-700 text-xs font-black inline-flex items-center gap-1 cursor-pointer"><ShieldCheck size={14} /> Solicitar visita</button>
        )}
        {estado === 'pendiente' && (
          <button type="button" onClick={cancelar} className="vk-presion shrink-0 h-8 px-2.5 rounded-xl bg-white/15 ring-1 ring-white/30 text-[11px] font-black cursor-pointer">Cancelar</button>
        )}
      </div>
      {abierto && createPortal(
        <Modal titulo="Solicitar visita de verificación" subtitulo={establecimiento.nombre} onCerrar={() => setAbierto(false)}
          pie={<Boton onClick={pedir} disabled={guardando || !dias.length} className="w-full">{guardando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Enviar solicitud</Boton>}>
          <form onSubmit={pedir} className="space-y-3">
            <p className="flex items-start gap-2 text-sm text-slate-600"><MapPin size={16} className="mt-0.5 text-blue-600 shrink-0" />{[establecimiento.direccion, establecimiento.ciudad].filter(Boolean).join(', ') || 'Agrega la dirección en Ajustes para que te encontremos.'}</p>
            {cargandoDias ? (
              <div className="vk-esqueleto h-24 rounded-2xl" />
            ) : !dias.length ? (
              <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3.5 flex items-start gap-2.5">
                <CalendarClock size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800"><b>Por ahora no hay días disponibles para visitas.</b> VISARKA habilita nuevas fechas pronto; vuelve a intentarlo más adelante.</p>
              </div>
            ) : (
              <>
                <Campo etiqueta="Elige el día">
                  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                    {dias.map((d) => (
                      <button key={d.fecha} type="button" onClick={() => setForm({ ...form, fecha: d.fecha, franja: d.franjas.includes(form.franja) ? form.franja : d.franjas[0] })}
                        aria-pressed={form.fecha === d.fecha}
                        className={`shrink-0 rounded-2xl px-3 py-2 text-left ring-1 cursor-pointer transition ${form.fecha === d.fecha ? 'bg-blue-600 text-white ring-blue-600 shadow-md shadow-blue-600/25' : 'bg-white text-slate-700 ring-slate-200'}`}>
                        <span className="block text-[11px] font-bold capitalize opacity-80">{fechaLarga(d.fecha).split(',')[0]}</span>
                        <span className="block text-sm font-black capitalize whitespace-nowrap">{fechaLarga(d.fecha).split(',').slice(1).join(',').trim()}</span>
                      </button>
                    ))}
                  </div>
                </Campo>
                {diaElegido && (
                  <Campo etiqueta="Horario">
                    <div className="flex flex-wrap gap-2">
                      {diaElegido.franjas.map((k) => (
                        <button key={k} type="button" onClick={() => setForm({ ...form, franja: k })} aria-pressed={form.franja === k}
                          className={`h-10 px-3 rounded-xl text-xs font-black ring-1 cursor-pointer transition ${form.franja === k ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-slate-600 ring-slate-200'}`}>{FRANJAS[k] || k}</button>
                      ))}
                    </div>
                  </Campo>
                )}
              </>
            )}
            <Campo etiqueta="Teléfono de contacto"><input inputMode="tel" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className={claseInput} /></Campo>
            <Campo etiqueta="Notas (opcional)"><textarea rows={2} value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} placeholder="Ej. Pregunten por Laura, el local queda en el segundo piso" className={claseInput} /></Campo>
          </form>
        </Modal>,
        document.body,
      )}
    </section>
  );
}
