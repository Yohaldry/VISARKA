import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Loader2, ScanFace, Star } from 'lucide-react';
import FichaTecnica, { AvatarProfesional, fechaFicha } from './FichaTecnica';
import { FORMAS } from './conocimiento';
import { calificarAsesoria, escucharAsesoriasCliente } from './datosAsesoria';

const TEXTOS = ['', 'Muy mala', 'Mala', 'Buena', 'Muy buena', '¡Excelente!'];

function Calificar({ a, onListo }) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const enviar = async () => {
    if (!estrellas) { setError('Elige de 1 a 5 estrellas.'); return; }
    setGuardando(true); setError('');
    try { await calificarAsesoria(a.id, estrellas, comentario, a); onListo?.(); } catch (e) {
      console.error(e); setError('No se pudo guardar tu calificación.');
    } finally { setGuardando(false); }
  };
  return (
    <section className="bg-white ring-1 ring-amber-200 rounded-[1.75rem] p-5 text-center shadow-sm">
      <p className="text-[11px] font-black uppercase tracking-wider text-amber-600">Califica tu asesoría</p>
      <h3 className="text-lg font-black text-slate-900 mt-1">¿Cómo te pareció la asesoría de {a.profesionalNombre}?</h3>
      <div className="flex justify-center gap-1 mt-3">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setEstrellas(n)} aria-label={`${n} estrellas`} className="vk-presion p-0.5 cursor-pointer">
            <Star size={34} className={n <= estrellas ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
          </button>
        ))}
      </div>
      <p className="text-sm font-bold text-amber-600 h-5 mt-1">{TEXTOS[estrellas]}</p>
      <textarea rows={3} maxLength={500} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Cuéntanos qué te pareció (opcional)"
        className="w-full mt-2 bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-sky-500 rounded-2xl px-3.5 py-2.5 text-[16px] sm:text-sm outline-none resize-none" />
      {error && <p role="alert" className="text-sm text-rose-600 font-semibold mt-2">{error}</p>}
      <button type="button" onClick={enviar} disabled={guardando} className="vk-presion w-full mt-3 bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
        {guardando && <Loader2 size={16} className="animate-spin" />} Enviar calificación
      </button>
    </section>
  );
}

export default function MisAsesorias({ email, telefono, onAviso }) {
  const [lista, setLista] = useState(null);
  const [abiertaId, setAbiertaId] = useState(null);

  useEffect(() => escucharAsesoriasCliente({ email, telefono }, setLista, (e) => { console.error('Asesorías:', e); setLista([]); }), [email, telefono]);

  const abierta = lista?.find((x) => x.id === abiertaId);
  if (abierta) {
    return (
      <div className="space-y-3 vk-aparecer">
        <button type="button" onClick={() => setAbiertaId(null)} className="vk-presion inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-700 bg-white ring-1 ring-slate-200 rounded-full pl-2.5 pr-3.5 py-2 cursor-pointer">
          <ArrowLeft size={16} /> Mis asesorías
        </button>
        <p className="text-xs text-slate-500 px-1">Muéstrale esta ficha a tu barbero en cada visita: ahí están las indicaciones técnicas de tu corte.</p>
        <FichaTecnica a={abierta} pie={!abierta.calificacion && <Calificar a={abierta} onListo={() => onAviso?.('¡Gracias por calificar tu asesoría!')} />} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-[#0a1124] text-white p-5">
        <div className="absolute -right-12 -top-16 w-52 h-52 rounded-full bg-vk opacity-40 blur-3xl" />
        <span className="relative w-11 h-11 rounded-2xl bg-vk flex items-center justify-center"><ScanFace size={22} /></span>
        <h1 className="relative text-2xl font-black mt-3">Mis asesorías visagistas</h1>
        <p className="relative text-sm text-white/70 mt-1">Tu ficha técnica con el corte ideal para tu rostro. Muéstrala a tu barbero en cada visita.</p>
      </section>
      {lista === null ? (
        <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="vk-esqueleto h-24 rounded-3xl" />)}</div>
      ) : !lista.length ? (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-6 text-center">
          <p className="font-black text-slate-900">Aún no tienes asesorías</p>
          <p className="text-sm text-slate-500 mt-1">Pídele a tu profesional VISARKA una asesoría visagista. Para verla aquí, dale el mismo correo o celular de tu cuenta.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {lista.map((a, i) => (
            <li key={a.id} className="vk-aparecer" style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}>
              <button type="button" onClick={() => setAbiertaId(a.id)} className="vk-presion w-full bg-white ring-1 ring-slate-200/80 rounded-3xl p-3 flex items-center gap-3 text-left cursor-pointer hover:ring-sky-300">
                {a.fotos?.frente ? <img src={a.fotos.frente} alt="" className="w-16 h-20 rounded-2xl object-cover shrink-0" /> : <span className="w-16 h-20 rounded-2xl bg-vk-suave shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-[10px] font-black uppercase tracking-wider text-vk">Corte ideal</span>
                  <span className="block font-black text-slate-900 truncate">{a.recomendacion?.corte?.nombre}</span>
                  <span className="block text-xs text-slate-500 truncate">Rostro {FORMAS[a.analisis?.rostro?.forma]?.nombre.toLowerCase()} · {fechaFicha(a.creadoEn)}</span>
                  <span className="mt-1.5 flex items-center gap-1.5">
                    <AvatarProfesional a={a} clase="w-6 h-6 text-[10px]" />
                    <span className="text-xs font-bold text-slate-600 truncate">{a.profesionalNombre} {a.profesionalApellido}</span>
                    {a.calificacion ? <span className="text-xs text-amber-500 shrink-0">{'★'.repeat(a.calificacion.estrellas)}</span> : <span className="text-[10px] font-black text-amber-700 bg-amber-50 rounded-full px-2 py-0.5 shrink-0">Calificar</span>}
                  </span>
                </span>
                <ChevronRight size={18} className="text-slate-300 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
