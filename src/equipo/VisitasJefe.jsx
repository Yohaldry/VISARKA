import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { BadgeCheck, CalendarClock, CheckCircle2, Loader2, MapPin, Phone, ShieldCheck, Store, XCircle } from 'lucide-react';
import { auth, db } from '../components/firebase';
import { FRANJAS } from '../components/verificacion/VisitaVerificacion';

const ESTADOS = {
  pendiente: ['Pendiente', 'bg-amber-100 text-amber-800'],
  agendada: ['Agendada', 'bg-blue-100 text-blue-800'],
  verificado: ['Verificado', 'bg-emerald-100 text-emerald-800'],
  rechazada: ['No aprobada', 'bg-rose-100 text-rose-800'],
};

// Visitas de verificación para los jefes de operaciones: agendar, verificar o no aprobar.
export default function VisitasJefe() {
  const [lista, setLista] = useState(null);
  const [filtro, setFiltro] = useState('abiertas');
  const [ocupado, setOcupado] = useState('');
  const [aviso, setAviso] = useState('');
  const [agenda, setAgenda] = useState({});
  const [motivo, setMotivo] = useState({});

  useEffect(() => onSnapshot(collection(db, 'visitasVerificacion'), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([])), []);
  const avisar = (m) => { setAviso(m); setTimeout(() => setAviso(''), 3000); };

  const vista = useMemo(() => (lista || [])
    .filter((v) => (filtro === 'abiertas' ? ['pendiente', 'agendada'].includes(v.estado) : !['pendiente', 'agendada'].includes(v.estado)))
    .sort((a, b) => String(a.fechaAgendada || a.fechaPreferida).localeCompare(String(b.fechaAgendada || b.fechaPreferida))), [lista, filtro]);

  const accion = async (v, tipo) => {
    setOcupado(`${v.id}${tipo}`);
    try {
      const uid = auth.currentUser?.uid || '';
      if (tipo === 'agendar') {
        const a = agenda[v.id] || {};
        const fecha = a.fecha || v.fechaAgendada || v.fechaPreferida;
        if (!fecha) { avisar('Elige la fecha de la visita'); setOcupado(''); return; }
        await updateDoc(doc(db, 'visitasVerificacion', v.id), { estado: 'agendada', fechaAgendada: fecha, horaAgendada: a.hora ?? v.horaAgendada ?? '', jefeId: uid, actualizadoEn: serverTimestamp() });
        avisar('Visita agendada ✓');
      } else if (tipo === 'verificar') {
        const lote = writeBatch(db);
        lote.update(doc(db, 'establecimientos', v.id), { verificado: true, verificadoEn: new Date().toISOString(), verificadoPor: uid });
        lote.update(doc(db, 'visitasVerificacion', v.id), { estado: 'verificado', jefeId: uid, visitadoEn: serverTimestamp(), actualizadoEn: serverTimestamp() });
        await lote.commit();
        avisar(`${v.nombre || 'Establecimiento'} verificado ✓`);
      } else if (tipo === 'rechazar') {
        const m = String(motivo[v.id] || '').trim();
        if (!m) { avisar('Escribe el motivo para el establecimiento'); setOcupado(''); return; }
        await updateDoc(doc(db, 'visitasVerificacion', v.id), { estado: 'rechazada', motivo: m.slice(0, 300), jefeId: uid, actualizadoEn: serverTimestamp() });
        avisar('Visita marcada como no aprobada');
      }
    } catch (e) {
      console.error(e);
      avisar('No se pudo guardar');
    }
    setOcupado('');
  };

  if (lista === null) return <div className="vk-esqueleto h-64 rounded-3xl" />;
  const abiertas = lista.filter((v) => ['pendiente', 'agendada'].includes(v.estado)).length;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white p-5 shadow-lg shadow-blue-600/25">
        <span aria-hidden className="absolute -right-12 -top-14 w-44 h-44 rounded-full bg-white/10" />
        <p className="relative text-[10px] font-black uppercase tracking-[0.18em] text-white/80">Check azul de establecimientos</p>
        <p className="relative text-2xl font-black">{abiertas} visita{abiertas === 1 ? '' : 's'} por hacer</p>
        <p className="relative text-xs text-white/85">Visita el local, revisa que exista y funcione, y pon el check azul desde aquí.</p>
      </div>
      <div className="inline-flex p-1 rounded-2xl bg-slate-100 ring-1 ring-slate-200/70">
        {[['abiertas', 'Por hacer'], ['cerradas', 'Historial']].map(([id, t]) => (
          <button key={id} type="button" onClick={() => setFiltro(id)} className={`vk-presion h-9 px-3.5 rounded-xl text-sm font-extrabold cursor-pointer ${filtro === id ? 'bg-white text-slate-900 shadow' : 'text-slate-500'}`}>{t}</button>
        ))}
      </div>
      {aviso && <p role="status" className="rounded-2xl bg-slate-900 text-white text-sm font-bold px-4 py-2.5">{aviso}</p>}
      {!vista.length && <p className="rounded-3xl bg-white ring-1 ring-slate-200 p-6 text-center text-sm text-slate-500">{filtro === 'abiertas' ? 'No hay visitas pendientes.' : 'Aún no hay visitas cerradas.'}</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {vista.map((v) => {
          const [et, color] = ESTADOS[v.estado] || [v.estado, 'bg-slate-100 text-slate-700'];
          const abierta = ['pendiente', 'agendada'].includes(v.estado);
          return (
            <article key={v.id} className="rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex items-start gap-3">
                <span className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><Store size={20} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-black text-slate-900 truncate">{v.nombre || 'Establecimiento'}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1 truncate"><MapPin size={12} className="shrink-0" />{[v.direccion, v.ciudad].filter(Boolean).join(', ') || 'Sin dirección'}</p>
                </div>
                <span className={`text-[11px] font-black px-2.5 py-1 rounded-full shrink-0 ${color}`}>{et}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <a href={`tel:${String(v.telefono || '').replace(/[^\d+]/g, '')}`} className="rounded-xl bg-slate-50 px-3 py-2 font-bold text-slate-700 flex items-center gap-1.5 truncate"><Phone size={13} className="text-blue-600 shrink-0" />{v.telefono || '—'}</a>
                <span className="rounded-xl bg-slate-50 px-3 py-2 font-bold text-slate-700 flex items-center gap-1.5 truncate"><CalendarClock size={13} className="text-blue-600 shrink-0" />{v.estado === 'agendada' ? `${v.fechaAgendada} ${v.horaAgendada || ''}` : `${v.fechaPreferida} · ${(FRANJAS[v.franja] || '').split(' ')[0]}`}</span>
              </div>
              {v.notas && <p className="text-xs text-slate-600 bg-amber-50 rounded-xl px-3 py-2">{v.notas}</p>}
              {v.estado === 'rechazada' && v.motivo && <p className="text-xs text-rose-700">Motivo: {v.motivo}</p>}
              {abierta && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex gap-2">
                    <input type="date" aria-label="Fecha de la visita" value={agenda[v.id]?.fecha ?? v.fechaAgendada ?? v.fechaPreferida ?? ''} onChange={(e) => setAgenda({ ...agenda, [v.id]: { ...agenda[v.id], fecha: e.target.value } })} className="flex-1 min-w-0 h-10 rounded-xl bg-slate-50 ring-1 ring-slate-200 px-2 text-sm" />
                    <input type="time" aria-label="Hora" value={agenda[v.id]?.hora ?? v.horaAgendada ?? ''} onChange={(e) => setAgenda({ ...agenda, [v.id]: { ...agenda[v.id], hora: e.target.value } })} className="w-28 h-10 rounded-xl bg-slate-50 ring-1 ring-slate-200 px-2 text-sm" />
                    <button type="button" onClick={() => accion({ ...v }, 'agendar')} disabled={!!ocupado} className="vk-presion h-10 px-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-black cursor-pointer disabled:opacity-60">{ocupado === `${v.id}agendar` ? <Loader2 size={14} className="animate-spin" /> : 'Agendar'}</button>
                  </div>
                  <button type="button" onClick={() => accion(v, 'verificar')} disabled={!!ocupado} className="vk-presion w-full h-11 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                    {ocupado === `${v.id}verificar` ? <Loader2 size={16} className="animate-spin" /> : <BadgeCheck size={16} />} Visitado: poner check azul
                  </button>
                  <div className="flex gap-2">
                    <input value={motivo[v.id] || ''} onChange={(e) => setMotivo({ ...motivo, [v.id]: e.target.value })} placeholder="Motivo si no se aprueba" className="flex-1 min-w-0 h-10 rounded-xl bg-slate-50 ring-1 ring-slate-200 px-3 text-sm" />
                    <button type="button" onClick={() => accion(v, 'rechazar')} disabled={!!ocupado} className="vk-presion h-10 px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"><XCircle size={14} /> No aprobar</button>
                  </div>
                </div>
              )}
              {v.estado === 'verificado' && <p className="text-xs font-bold text-emerald-700 flex items-center gap-1"><CheckCircle2 size={14} /> Check azul puesto</p>}
            </article>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400 flex items-center gap-1"><ShieldCheck size={12} /> Solo los jefes de operaciones y el administrador ven estas visitas.</p>
    </div>
  );
}
