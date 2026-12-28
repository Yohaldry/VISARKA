import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, Play, Save, Trash2, Video } from 'lucide-react';
import { db } from '../components/firebase';
import { Encabezado } from '../barberias/ui';
import { SECCIONES_TUTORIAL, guardarTutorial, quitarTutorial, useTutoriales, videoDe } from '../components/tutoriales/tutoriales';
import { ModalTutorial } from '../components/tutoriales/BotonTutorial';

const PANEL = 'establecimientos';

// Una sección del panel con su video.
function FilaTutorial({ seccion, tutorial, onAviso, onVer }) {
  const [url, setUrl] = useState(tutorial?.url || '');
  const [titulo, setTitulo] = useState(tutorial?.titulo || '');
  const [ocupado, setOcupado] = useState('');
  const [editando, setEditando] = useState(!tutorial?.url);
  const valido = Boolean(videoDe(url));
  const v = videoDe(tutorial?.url);
  const guardar = async () => {
    if (!valido) { onAviso?.('Pega un link de YouTube, Vimeo o un archivo de video (https).'); return; }
    setOcupado('guardar');
    try { await guardarTutorial(db, PANEL, seccion.id, { url, titulo }); setEditando(false); onAviso?.(`Tutorial de ${seccion.txt} guardado.`); }
    catch { onAviso?.('No se pudo guardar. Intenta de nuevo.'); }
    setOcupado('');
  };
  const quitar = async () => {
    if (!window.confirm(`¿Quitar el tutorial de ${seccion.txt}?`)) return;
    setOcupado('quitar');
    try { await quitarTutorial(db, PANEL, seccion.id); setUrl(''); setTitulo(''); setEditando(true); onAviso?.(`Tutorial de ${seccion.txt} quitado.`); }
    catch { onAviso?.('No se pudo quitar. Intenta de nuevo.'); }
    setOcupado('');
  };
  return (
    <div className="vk-aparecer rounded-3xl bg-white ring-1 ring-slate-200/70 p-3.5 sm:p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${tutorial?.url ? 'bg-gradient-to-br from-blue-600 to-cyan-400 text-white shadow-md shadow-sky-500/30' : 'bg-slate-100 text-slate-400'}`}>
          {tutorial?.url ? <Play size={17} fill="currentColor" /> : <Video size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-black text-slate-900 truncate">{seccion.txt}</p>
          <p className={`text-xs font-bold truncate ${tutorial?.url ? 'text-emerald-600' : 'text-slate-400'}`}>
            {tutorial?.url ? <span className="inline-flex items-center gap-1"><CheckCircle2 size={12} /> {tutorial.incluido ? 'Video de VISARKA incluido' : (tutorial.titulo || 'Con video')}</span> : 'Sin video · el botón no se muestra'}
          </p>
        </div>
        {tutorial?.url && !editando && (
          <div className="flex items-center gap-1.5 shrink-0">
            {v && <button type="button" onClick={() => onVer(seccion, tutorial)} className="vk-presion h-9 px-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-black cursor-pointer">Ver</button>}
            <button type="button" onClick={() => setEditando(true)} className="vk-presion h-9 px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-black cursor-pointer">Cambiar</button>
          </div>
        )}
      </div>
      {editando && (
        <div className="mt-3 space-y-2">
          <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="Link del video (YouTube no listado, Vimeo o .mp4)"
            className="w-full h-11 rounded-2xl bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-sky-400 px-3.5 text-base sm:text-sm outline-none" />
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} placeholder={`Título (opcional) · ej.: Cómo usar ${seccion.txt}`}
            className="w-full h-11 rounded-2xl bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-sky-400 px-3.5 text-base sm:text-sm outline-none" />
          {url && !valido && <p className="text-xs font-bold text-rose-600">Ese link no se puede reproducir. Usa un link de YouTube, Vimeo o un archivo .mp4 con https.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={guardar} disabled={Boolean(ocupado)} className="vk-presion h-10 px-4 rounded-xl bg-vk text-white text-sm font-black inline-flex items-center gap-1.5 shadow-md shadow-sky-500/30 cursor-pointer disabled:opacity-60">
              {ocupado === 'guardar' ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Guardar
            </button>
            {tutorial?.url && <button type="button" onClick={() => { setUrl(tutorial.url); setTitulo(tutorial.titulo || ''); setEditando(false); }} className="vk-presion h-10 px-4 rounded-xl bg-slate-100 text-slate-700 text-sm font-black cursor-pointer">Cancelar</button>}
            {tutorial?.url && !tutorial.incluido && <button type="button" onClick={quitar} disabled={Boolean(ocupado)} className="vk-presion h-10 px-3 rounded-xl bg-rose-50 text-rose-600 text-sm font-black inline-flex items-center gap-1.5 cursor-pointer ml-auto">
              {ocupado === 'quitar' ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Quitar
            </button>}
          </div>
        </div>
      )}
    </div>
  );
}

// Admin: videos tutoriales de cada sección del panel de establecimiento.
export default function TutorialesAdmin({ onAviso }) {
  const tutoriales = useTutoriales(db, PANEL);
  const [viendo, setViendo] = useState(null);
  const secciones = SECCIONES_TUTORIAL[PANEL];
  const conVideo = secciones.filter((s) => tutoriales[s.id]?.url).length;
  return (
    <div className="space-y-4 max-w-3xl">
      <Encabezado titulo="Tutoriales" texto="Videos que explican cada sección del panel de establecimiento. El botón «Tutorial» aparece solo en las secciones que tienen video." />
      <div className="rounded-3xl bg-[#0a1124] text-white p-4 relative overflow-hidden">
        <span className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-white/10 text-cyan-300 flex items-center justify-center shrink-0"><Video size={22} /></span>
          <div className="min-w-0">
            <p className="font-black text-lg leading-tight">{conVideo} de {secciones.length} secciones con video</p>
            <p className="text-xs text-white/70 mt-0.5">Recomendado: sube el video a YouTube como <b className="text-white">no listado</b> y pega aquí el link.</p>
          </div>
        </div>
        <div className="relative mt-3 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-300 transition-all" style={{ width: `${(conVideo / secciones.length) * 100}%` }} /></div>
        <a href="https://studio.youtube.com" target="_blank" rel="noreferrer" className="relative mt-3 inline-flex items-center gap-1 text-xs font-black text-cyan-300">Abrir YouTube Studio <ExternalLink size={12} /></a>
      </div>
      <div className="space-y-2.5">
        {secciones.map((s) => (
          <FilaTutorial key={`${s.id}-${tutoriales[s.id]?.url || ''}`} seccion={s} tutorial={tutoriales[s.id]} onAviso={onAviso} onVer={(sec, t) => setViendo({ sec, t })} />
        ))}
      </div>
      {viendo && <ModalTutorial tutorial={viendo.t} nombreSeccion={viendo.sec.txt} onCerrar={() => setViendo(null)} />}
    </div>
  );
}
