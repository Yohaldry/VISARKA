import React, { useState } from 'react';
import { Megaphone, Eye, EyeOff, Trash2, Send, Wand2, Users, X, CheckCircle2, Scissors, Store } from 'lucide-react';
import { db } from '../components/firebase';
import { Encabezado } from '../barberias/ui';
import { EJEMPLOS, EMOJIS, PUBLICOS, borrarAnuncio, crearAnuncio, editarAnuncio, useAnunciosAdmin, useVistasAnuncio } from '../components/anuncios/anuncios';
import { TarjetaAnuncio } from '../components/anuncios/AnuncioNovedad';

const VACIO = { emoji: '🚀', para: 'todos', titulo: '', texto: '' };
const fecha = (v) => { const t = v?.toMillis ? v.toMillis() : v?.seconds ? v.seconds * 1000 : 0; return t ? new Date(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : 'ahora'; };
const nombrePublico = (id) => PUBLICOS.find((p) => p.id === id)?.txt || 'Todos';
const hora = (v) => { const t = v?.toMillis ? v.toMillis() : v?.seconds ? v.seconds * 1000 : 0; return t ? new Date(t).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''; };

// Botón con el número de visualizaciones de un anuncio.
function BotonVistas({ anuncio, onAbrir }) {
  const vistas = useVistasAnuncio(db, anuncio.id);
  return (
    <button type="button" onClick={() => onAbrir(anuncio)} title="Ver quién lo vio"
      className="vk-presion shrink-0 h-9 px-2.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-black flex items-center gap-1 cursor-pointer">
      <Users size={14} /> {vistas === null ? '…' : vistas.length}
    </button>
  );
}

// Lista de quién vio el anuncio.
function ModalVistas({ anuncio, onCerrar }) {
  const vistas = useVistasAnuncio(db, anuncio.id);
  const [filtro, setFiltro] = useState('todos');
  const lista = (vistas || []).filter((v) => filtro === 'todos' || v.panel === filtro);
  const cuenta = (p) => (vistas || []).filter((v) => v.panel === p).length;
  return (
    <div className="vk-capa fixed inset-0 z-[96] bg-slate-950/60 flex items-end sm:items-center justify-center sm:p-4" onClick={onCerrar}>
      <div className="vk-aparecer bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[85dvh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Visualizaciones del anuncio">
        <div className="bg-vk-intenso text-white px-5 pt-4 pb-4 relative">
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion absolute right-2 top-2 w-11 h-11 flex items-center justify-center cursor-pointer"><span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><X size={16} /></span></button>
          <p className="text-[10px] font-black uppercase tracking-widest text-sky-100">Visualizaciones</p>
          <p className="font-black text-lg leading-snug pr-10">{anuncio.emoji} {anuncio.titulo}</p>
          <p className="text-xs text-white/85 mt-1">{vistas === null ? 'Cargando…' : `${vistas.length} ${vistas.length === 1 ? 'cuenta lo vio' : 'cuentas lo vieron'} · ${(() => { const n = (vistas || []).filter((v) => v.entendido).length; return `${n} ${n === 1 ? 'tocó' : 'tocaron'} «Entendido»`; })()}`}</p>
        </div>
        <div className="flex gap-1.5 p-3 border-b border-slate-100">
          {[['todos', `Todos · ${vistas?.length || 0}`], ['profesionales', `Profesionales · ${cuenta('profesionales')}`], ['establecimientos', `Establecimientos · ${cuenta('establecimientos')}`]].map(([id, txt]) => (
            <button key={id} type="button" onClick={() => setFiltro(id)} aria-pressed={filtro === id}
              className={`vk-presion px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${filtro === id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{txt}</button>
          ))}
        </div>
        <ul className="overflow-y-auto p-3 space-y-1.5">
          {vistas === null ? <li className="vk-esqueleto h-14 rounded-2xl" />
            : !lista.length ? <li className="text-sm text-slate-400 text-center py-8">Todavía nadie lo ha visto.</li>
              : lista.map((v) => (
                <li key={v.id} className="flex items-center gap-3 bg-slate-50 rounded-2xl px-3 py-2.5">
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${v.panel === 'establecimientos' ? 'bg-violet-100 text-violet-700' : 'bg-sky-100 text-sky-700'}`}>{v.panel === 'establecimientos' ? <Store size={16} /> : <Scissors size={16} />}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">{v.nombre || 'Sin nombre'}</p>
                    <p className="text-[11px] text-slate-500">{v.panel === 'establecimientos' ? 'Establecimiento' : 'Profesional'} · {hora(v.vistoEn)}</p>
                  </div>
                  {v.entendido && <span className="text-emerald-600 flex items-center gap-0.5 text-[10px] font-black"><CheckCircle2 size={14} /> Entendido</span>}
                </li>
              ))}
        </ul>
      </div>
    </div>
  );
}

export default function AnunciosAdmin({ onAviso }) {
  const lista = useAnunciosAdmin(db);
  const [form, setForm] = useState(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const [verVistas, setVerVistas] = useState(null);
  const listo = form.titulo.trim().length >= 4 && form.texto.trim().length >= 10;

  const publicar = async () => {
    if (!listo) return;
    setEnviando(true);
    try { await crearAnuncio(db, form); setForm(VACIO); onAviso?.('Anuncio publicado: lo verán al abrir su panel.'); }
    catch { onAviso?.('No se pudo publicar el anuncio.', 'error'); }
    finally { setEnviando(false); }
  };

  return (
    <div className="space-y-5">
      <Encabezado titulo="Anuncios" texto="Novedades cortas que ven los profesionales y establecimientos al abrir su panel, una sola vez cada una." />
      <div className="grid lg:grid-cols-[1fr_22rem] gap-5 items-start">
        <section className="bg-white rounded-3xl ring-1 ring-slate-200 p-5 space-y-4">
          <p className="font-black text-slate-900 flex items-center gap-2"><Megaphone size={18} className="text-blue-600" /> Nuevo anuncio</p>
          <div>
            <p className="text-xs font-bold text-slate-500 mb-1.5">¿Quién lo ve?</p>
            <div className="flex flex-wrap gap-1.5">
              {PUBLICOS.map((p) => (
                <button key={p.id} type="button" onClick={() => setForm({ ...form, para: p.id })} aria-pressed={form.para === p.id}
                  className={`vk-presion px-3.5 py-2 rounded-xl text-sm font-extrabold cursor-pointer ${form.para === p.id ? 'bg-blue-600 text-white shadow' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{p.txt}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 mb-1.5">Icono</p>
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button key={e} type="button" onClick={() => setForm({ ...form, emoji: e })} aria-label={`Icono ${e}`} aria-pressed={form.emoji === e}
                  className={`vk-presion w-10 h-10 rounded-xl text-xl cursor-pointer ${form.emoji === e ? 'bg-blue-50 ring-2 ring-blue-500' : 'bg-slate-50 hover:bg-slate-100'}`}>{e}</button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-xs font-bold text-slate-500">Título <span className="font-semibold">({form.titulo.length}/70)</span></span>
            <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value.slice(0, 70) })} placeholder="Ej: Ya puedes crear combos con descuento"
              className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3.5 py-3 text-base font-bold outline-none" />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-500">Mensaje corto <span className="font-semibold">({form.texto.length}/280)</span></span>
            <textarea value={form.texto} onChange={(e) => setForm({ ...form, texto: e.target.value.slice(0, 280) })} rows={4} placeholder="Qué cambió y dónde encontrarlo, en 2 o 3 líneas."
              className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3.5 py-3 text-base outline-none resize-none" />
          </label>
          <button type="button" onClick={publicar} disabled={!listo || enviando}
            className="vk-presion w-full bg-vk text-white font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-md">
            <Send size={16} /> {enviando ? 'Publicando…' : 'Publicar anuncio'}
          </button>
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-500 mb-2 flex items-center gap-1"><Wand2 size={13} /> Ejemplos de las últimas mejoras (tócalo para usarlo)</p>
            <div className="space-y-1.5">
              {EJEMPLOS.map((e) => (
                <button key={e.titulo} type="button" onClick={() => setForm(e)} className="vk-presion w-full text-left bg-slate-50 hover:bg-blue-50 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 cursor-pointer flex items-center gap-2">
                  <span className="text-lg">{e.emoji}</span><span className="flex-1 min-w-0 truncate">{e.titulo}</span><span className="text-[10px] font-black text-slate-400 uppercase">{nombrePublico(e.para)}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
        <aside className="lg:sticky lg:top-4">
          <p className="text-xs font-black text-slate-500 uppercase tracking-wider mb-2">Así lo verán</p>
          <div className="bg-slate-900/80 rounded-3xl p-4 flex justify-center"><TarjetaAnuncio anuncio={form} vista /></div>
        </aside>
      </div>

      <section className="bg-white rounded-3xl ring-1 ring-slate-200 p-5">
        <p className="font-black text-slate-900 mb-3">Publicados</p>
        {lista === null ? <div className="vk-esqueleto h-24 rounded-2xl" />
          : !lista.length ? <p className="text-sm text-slate-400 py-6 text-center">Aún no hay anuncios.</p>
            : (
              <ul className="space-y-2">
                {lista.map((a) => (
                  <li key={a.id} className={`flex items-start gap-3 rounded-2xl p-3 ring-1 ${a.activo ? 'ring-slate-200' : 'ring-slate-100 opacity-60'}`}>
                    <span className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-xl shrink-0">{a.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-slate-900 text-sm">{a.titulo}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{a.texto}</p>
                      <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{nombrePublico(a.para)} · {fecha(a.creadoEn)} · {a.activo ? 'Visible' : 'Oculto'}</p>
                    </div>
                    <BotonVistas anuncio={a} onAbrir={setVerVistas} />
                    <button type="button" onClick={() => editarAnuncio(db, a.id, { activo: !a.activo })} aria-label={a.activo ? 'Ocultar anuncio' : 'Mostrar anuncio'} title={a.activo ? 'Ocultar' : 'Mostrar'}
                      className="vk-presion w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer">{a.activo ? <Eye size={16} /> : <EyeOff size={16} />}</button>
                    <button type="button" onClick={() => setBorrar(a)} aria-label="Eliminar anuncio" className="vk-presion w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
            )}
      </section>

      {verVistas && <ModalVistas anuncio={verVistas} onCerrar={() => setVerVistas(null)} />}
      {borrar && (
        <div className="vk-capa fixed inset-0 z-[96] bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setBorrar(null)}>
          <div className="vk-aparecer bg-white rounded-3xl p-5 w-full max-w-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Eliminar anuncio">
            <p className="font-black text-slate-900">¿Eliminar «{borrar.titulo}»?</p>
            <p className="text-sm text-slate-500 mt-1">Ya no lo verá nadie. Si solo quieres pausarlo, usa el ojo.</p>
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button type="button" onClick={() => setBorrar(null)} className="vk-presion py-3 rounded-2xl bg-slate-100 font-black text-sm cursor-pointer">Cancelar</button>
              <button type="button" onClick={async () => { await borrarAnuncio(db, borrar.id).catch(() => {}); setBorrar(null); }} className="vk-presion py-3 rounded-2xl bg-red-600 text-white font-black text-sm cursor-pointer">Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
