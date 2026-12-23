import React, { useState } from 'react';
import { BadgeCheck, Check, Eye, FileText, Loader2, X } from 'lucide-react';
import { abrirArchivo, revisarCertificado, useCertificadosPendientes } from '../components/verificacion/certificados';

// Certificados que los profesionales subieron para el check azul y esperan aprobación.
export default function CertificadosAdmin({ onAviso }) {
  const lista = useCertificadosPendientes();
  const [ocupado, setOcupado] = useState('');
  const [rechazo, setRechazo] = useState(null);
  const [motivo, setMotivo] = useState('');
  if (!lista.length) return null;

  const revisar = async (c, estado, m) => {
    setOcupado(c.id);
    try {
      await revisarCertificado(c.id, estado, m);
      onAviso?.(estado === 'aprobado' ? `Certificado de ${c.profesionalNombre || 'profesional'} aprobado ✓` : 'Certificado rechazado');
      setRechazo(null); setMotivo('');
    } catch (e) {
      console.error(e);
      onAviso?.(e?.code === 'resource-exhausted' ? 'Firebase sin cuota: intenta más tarde' : 'No se pudo guardar la revisión');
    }
    setOcupado('');
  };

  return (
    <section className="rounded-2xl bg-gradient-to-br from-sky-50 via-white to-indigo-50 ring-1 ring-sky-200 p-3 space-y-2">
      <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><BadgeCheck size={16} className="text-sky-600" /> Certificados por aprobar <span className="ml-1 min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-slate-900 text-[11px] font-black inline-flex items-center justify-center">{lista.length}</span></h2>
      <p className="text-[11px] text-slate-500">Requisito del check azul. Revisa que sea un certificado real y a nombre del profesional.</p>
      <ul className="space-y-2">
        {lista.map((c) => (
          <li key={c.id} className="rounded-xl bg-white ring-1 ring-slate-200 p-2.5">
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => abrirArchivo(c)} aria-label="Ver certificado" className="shrink-0 cursor-pointer">
                {c.tipo === 'imagen'
                  ? <img src={c.archivo} alt="" className="w-14 h-14 rounded-lg object-cover ring-1 ring-slate-200" />
                  : <span className="w-14 h-14 rounded-lg bg-rose-50 text-rose-600 flex flex-col items-center justify-center text-[9px] font-black"><FileText size={20} />PDF</span>}
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-slate-900 truncate">{c.profesionalNombre || 'Profesional'}</p>
                <p className="text-xs text-slate-600 truncate">{c.nombre || 'Sin nombre'}</p>
                <button type="button" onClick={() => abrirArchivo(c)} className="text-[11px] font-bold text-sky-600 inline-flex items-center gap-1 cursor-pointer"><Eye size={12} /> Ver {c.tipo === 'pdf' ? 'PDF' : 'foto'}</button>
              </div>
              <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                <button type="button" disabled={ocupado === c.id} onClick={() => revisar(c, 'aprobado')} className="vk-presion h-9 px-3 rounded-lg bg-emerald-500 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-60">{ocupado === c.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Aprobar</button>
                <button type="button" disabled={ocupado === c.id} onClick={() => { setRechazo(rechazo === c.id ? null : c.id); setMotivo(''); }} className="vk-presion h-9 px-3 rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-200 text-xs font-black inline-flex items-center gap-1 cursor-pointer"><X size={13} /> Rechazar</button>
              </div>
            </div>
            {rechazo === c.id && (
              <div className="mt-2 flex gap-1.5">
                <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Motivo (lo verá el profesional)" aria-label="Motivo del rechazo" className="flex-1 h-9 rounded-lg ring-1 ring-slate-200 px-2.5 text-xs" />
                <button type="button" disabled={ocupado === c.id} onClick={() => revisar(c, 'rechazado', motivo)} className="vk-presion h-9 px-3 rounded-lg bg-rose-600 text-white text-xs font-black cursor-pointer">Confirmar</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
