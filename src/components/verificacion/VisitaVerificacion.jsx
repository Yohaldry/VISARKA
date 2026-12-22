import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { BadgeCheck, CalendarClock, CheckCircle2, Clock, Loader2, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { auth, db } from '../firebase';
import { Boton, Campo, Modal, claseInput } from '../../barberias/ui';

export const FRANJAS = { manana: 'Mañana (8 a 12)', tarde: 'Tarde (12 a 5)', noche: 'Noche (5 a 8)' };
const manana = () => { const d = new Date(Date.now() + 86400000); return d.toISOString().slice(0, 10); };

/*
  Check azul del establecimiento: el dueño pide una visita y un jefe de operaciones de VISARKA
  va al local; si todo está bien, le pone el check. Aquí se pide y se sigue la solicitud.
*/
export default function VisitaVerificacion({ establecimiento, onAviso }) {
  const estId = establecimiento?.id;
  const [visita, setVisita] = useState(undefined);
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState({ fecha: manana(), franja: 'manana', telefono: establecimiento?.telefono || '', notas: '' });
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!estId) return undefined;
    return onSnapshot(doc(db, 'visitasVerificacion', estId), (s) => setVisita(s.exists() ? s.data() : null), () => setVisita(null));
  }, [estId]);

  if (!estId || establecimiento.verificado || visita === undefined) return null;

  const pedir = async (e) => {
    e.preventDefault();
    if (!form.fecha || String(form.telefono).replace(/\D/g, '').length < 7) { onAviso?.('Escribe una fecha y un teléfono de contacto'); return; }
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
    <section className="vk-aparecer relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/25 p-4">
      <span aria-hidden className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/10" />
      <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <div className="relative flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">{info ? <info.Icono size={22} /> : <BadgeCheck size={24} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/80">Check azul del establecimiento</p>
          <p className="font-black leading-tight">{info ? info.titulo : 'Verifica tu establecimiento'}</p>
          <p className="text-xs text-white/85 mt-0.5">{info ? info.texto : 'Un jefe de operaciones de VISARKA visita tu local y, si todo está en orden, te pone el check azul. Así los clientes confían más en ti.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(!visita || estado === 'rechazada') && (
              <button type="button" onClick={() => setAbierto(true)} className="vk-presion h-10 px-4 rounded-xl bg-white text-blue-700 text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"><ShieldCheck size={16} /> Solicitar visita</button>
            )}
            {estado === 'pendiente' && (
              <button type="button" onClick={cancelar} className="vk-presion h-9 px-3 rounded-xl bg-white/15 ring-1 ring-white/30 text-xs font-black cursor-pointer">Cancelar solicitud</button>
            )}
          </div>
        </div>
      </div>
      {abierto && createPortal(
        <Modal titulo="Solicitar visita de verificación" subtitulo={establecimiento.nombre} onCerrar={() => setAbierto(false)}
          pie={<Boton onClick={pedir} disabled={guardando} className="w-full">{guardando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Enviar solicitud</Boton>}>
          <form onSubmit={pedir} className="space-y-3">
            <p className="flex items-start gap-2 text-sm text-slate-600"><MapPin size={16} className="mt-0.5 text-blue-600 shrink-0" />{[establecimiento.direccion, establecimiento.ciudad].filter(Boolean).join(', ') || 'Agrega la dirección en Ajustes para que te encontremos.'}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Campo etiqueta="Fecha que prefieres"><input type="date" min={manana()} value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} className={claseInput} /></Campo>
              <Campo etiqueta="Horario">
                <select value={form.franja} onChange={(e) => setForm({ ...form, franja: e.target.value })} className={claseInput}>{Object.entries(FRANJAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              </Campo>
            </div>
            <Campo etiqueta="Teléfono de contacto"><input inputMode="tel" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className={claseInput} /></Campo>
            <Campo etiqueta="Notas (opcional)"><textarea rows={2} value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} placeholder="Ej. Pregunten por Laura, el local queda en el segundo piso" className={claseInput} /></Campo>
          </form>
        </Modal>,
        document.body,
      )}
    </section>
  );
}
