import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDoc, collection, deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore';
import {
  Bike, Check, CheckCircle2, Clock, Edit3, Loader2, Lock, NotebookPen, Package, Plus, Scissors, Search, Sparkles, Star, Trash2, X, Camera, AlertTriangle,
} from 'lucide-react';
import { db } from '../../components/firebase';
import { errorPrecio, precioBajo } from '../../components/precios';
import { comprimirFoto } from '../../clientes/solicitudesRol';
import { GRUPOS_SERVICIO, grupoServicio, normalizarServicio } from '../../components/cartaPrecios';
import CombosEditor from '../../barberias/CombosEditor';

/*
  Servicios del profesional, con el mismo diseño de los servicios del establecimiento:
  - «A domicilio»: los que ven sus clientes en el link de reserva (VISARKA Pro), con combos con descuento.
  - «Para registrar»: los internos, para registrar rápido lo que hizo en Finanzas.
*/
const num = (v) => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0;
const fmt = (v) => (/^\d+$/.test(String(v ?? '')) ? `$${Number(v).toLocaleString('es-CO')}` : String(v ?? ''));
const COLORES = {
  externos: ['#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#f43f5e', '#64748b'],
  internos: ['#10b981', '#059669', '#14b8a6', '#22c55e', '#84cc16', '#0ea5e9', '#6366f1', '#f59e0b', '#ec4899', '#64748b'],
};
const VACIO = (tab, categoria = 'servicio') => ({
  nombre: '', descripcion: '', precio: '', duracion: tab === 'internos' ? 'interno' : '45 min', categoria,
  color: tab === 'internos' ? '#10b981' : '#0ea5e9', foto: '', recomendado: false,
});
const claseInput = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-sky-400 focus:bg-white rounded-2xl px-3.5 py-3 text-[16px] sm:text-sm text-slate-900 outline-none transition';

export default function ServiciosProfesional({ uid, servicios = [], combos = [], pro = true, onPro, moneda = 'COP', onAviso }) {
  const [tab, setTab] = useState('externos');
  const [buscar, setBuscar] = useState('');
  const [form, setForm] = useState(null); // { id?, ...campos }
  const [guardando, setGuardando] = useState(false);
  const [borrar, setBorrar] = useState(null); // 'varios' | servicio
  const [seleccion, setSeleccion] = useState(null); // Set | null
  const [combosLocal, setCombosLocal] = useState(null);
  const aviso = (t, tipo = 'ok') => onAviso?.(t, tipo);

  const propios = useMemo(() => servicios.filter((s) => !s.esDelEstablecimiento && String(s.barberoId || uid) === String(uid)), [servicios, uid]);
  const externos = useMemo(() => propios.filter((s) => s.duracion !== 'interno').map((s) => ({ ...s, precio: num(s.precio) || s.precio })), [propios]);
  const internos = useMemo(() => propios.filter((s) => s.duracion === 'interno'), [propios]);
  const lista = tab === 'internos' ? internos : externos;

  const ordenGrupo = Object.fromEntries(GRUPOS_SERVICIO.map((g, i) => [g.id, i]));
  const texto = buscar.trim();
  const grupoBuscado = texto.startsWith('#') ? GRUPOS_SERVICIO.find((g) => g.nombre === texto.slice(1)) : null;
  const visibles = lista
    .filter((s) => (grupoBuscado ? s.grupo === grupoBuscado.id : !texto || normalizarServicio(`${s.nombre} ${grupoServicio(s.grupo)?.nombre || ''}`).includes(normalizarServicio(texto))))
    .sort((a, b) => (ordenGrupo[a.grupo] ?? 99) - (ordenGrupo[b.grupo] ?? 99) || (a.orden ?? 999) - (b.orden ?? 999) || String(a.nombre).localeCompare(String(b.nombre)));
  const grupos = tab === 'internos' ? GRUPOS_SERVICIO.filter((g) => internos.some((s) => s.grupo === g.id)) : [];

  const cambiarTab = (t) => {
    if (t === 'externos' && !pro) { onPro?.('Los servicios a domicilio'); return; }
    setTab(t); setBuscar(''); setSeleccion(null);
  };

  const abrir = (s, categoria) => setForm(s
    ? { id: s.id, nombre: s.nombre || '', descripcion: s.descripcion || '', precio: String(s.precio ?? ''), duracion: tab === 'internos' ? 'interno' : (s.duracion || '45 min'),
      categoria: s.categoria || 'servicio', color: s.color || (tab === 'internos' ? '#10b981' : '#0ea5e9'), foto: s.foto || '', recomendado: Boolean(s.recomendado) }
    : VACIO(tab, categoria));

  const guardar = async (e) => {
    e?.preventDefault();
    if (!form.nombre.trim()) return setForm((f) => ({ ...f, error: 'Escribe el nombre del servicio.' }));
    const errP = errorPrecio(form.precio, moneda);
    if (!form.precio || errP) return setForm((f) => ({ ...f, error: errP || 'Escribe el precio.' }));
    setGuardando(true);
    const datos = {
      nombre: form.nombre.trim().toUpperCase(), descripcion: form.descripcion.trim(), precio: String(num(form.precio) || form.precio),
      duracion: tab === 'internos' ? 'interno' : (form.duracion || '45 min'), categoria: form.categoria || 'servicio', color: form.color,
      foto: tab === 'internos' ? '' : (form.foto || ''), recomendado: tab === 'internos' ? false : Boolean(form.recomendado),
    };
    try {
      if (form.id) await updateDoc(doc(db, 'servicios', form.id), datos);
      else await addDoc(collection(db, 'servicios'), { barberoId: uid, ...datos });
      aviso(form.id ? 'Servicio actualizado' : 'Servicio creado');
      setForm(null);
    } catch (err) {
      console.error(err);
      setForm((f) => ({ ...f, error: 'No se pudo guardar. Revisa tu conexión.' }));
    } finally { setGuardando(false); }
  };

  const eliminar = async () => {
    setGuardando(true);
    try {
      if (borrar === 'varios') {
        const ids = [...seleccion];
        for (let i = 0; i < ids.length; i += 400) {
          const lote = writeBatch(db);
          ids.slice(i, i + 400).forEach((id) => lote.delete(doc(db, 'servicios', id)));
          await lote.commit();
        }
        aviso(`${ids.length} ${ids.length === 1 ? 'servicio eliminado' : 'servicios eliminados'}`);
        setSeleccion(null);
      } else {
        await deleteDoc(doc(db, 'servicios', borrar.id));
        aviso('Servicio eliminado');
      }
      setBorrar(null);
    } catch (err) {
      console.error(err);
      aviso('No se pudo eliminar.', 'error');
    } finally { setGuardando(false); }
  };

  const marcar = (id) => setSeleccion((sel) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const esInt = tab === 'internos';
  const acento = esInt ? 'from-emerald-500 to-teal-500' : 'from-blue-600 via-sky-500 to-cyan-400';

  return (
    <div className="space-y-4 text-slate-800">
      {/* Encabezado */}
      <div className="vk-aparecer relative overflow-hidden rounded-[1.75rem] bg-vk-intenso text-white p-5 shadow-lg shadow-blue-900/20">
        <Scissors size={110} className="absolute -right-5 -bottom-7 opacity-10" />
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-200">Tu carta</p>
        <h1 className="text-2xl font-black leading-tight">Mis servicios</h1>
        <p className="text-sm text-sky-100 mt-1 max-w-md">Crea cada servicio con su precio, su tiempo y su color. Los de domicilio los puedes juntar en combos con descuento.</p>
      </div>

      {/* Pestañas */}
      <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm">
        {[['externos', 'A domicilio', Bike, externos.length], ['internos', 'Para registrar', NotebookPen, internos.length]].map(([id, t, Icono, n]) => {
          const activa = tab === id;
          return (
            <button key={id} type="button" role="tab" aria-selected={activa} onClick={() => cambiarTab(id)}
              className={`vk-presion flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-black cursor-pointer transition-all duration-300 ${activa ? (id === 'internos' ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25' : 'bg-vk text-white shadow-md shadow-sky-500/25') : 'text-slate-500 hover:text-slate-800'}`}>
              <Icono size={16} /> {t}
              {id === 'externos' && !pro ? <Lock size={13} /> : <span className={`min-w-5 h-5 px-1 rounded-full text-[10px] font-black flex items-center justify-center ${activa ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>{n}</span>}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-slate-500 font-medium px-1 -mt-2">
        {esInt ? 'Solo tú los ves: sirven para registrar en Finanzas lo que hiciste.' : 'Los ven tus clientes en tu link de reserva para pedirte a domicilio.'}
      </p>

      {/* Combos (solo a domicilio) */}
      {!esInt && pro && (
        <CombosEditor userId={uid} coleccion="profesionales" servicios={externos} combos={combosLocal ?? combos} onCambio={(l) => { setCombosLocal(l); aviso('Combos guardados'); }} />
      )}

      {/* Acciones */}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => abrir(null, 'servicio')}
          className={`vk-presion flex-1 min-w-[9rem] flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r ${acento} text-white font-black text-sm py-3 shadow-md cursor-pointer`}>
          <Plus size={17} strokeWidth={3} /> Nuevo servicio
        </button>
        {!seleccion && visibles.length > 0 && (
          <button type="button" onClick={() => setSeleccion(new Set())}
            className="vk-presion flex items-center gap-1.5 rounded-2xl bg-white ring-1 ring-slate-200 px-3.5 py-3 text-xs font-extrabold text-slate-600 cursor-pointer">
            <CheckCircle2 size={15} /> Seleccionar
          </button>
        )}
      </div>

      {/* Buscador y grupos */}
      {lista.length > 3 && (
        <label className="relative block">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder={`Buscar en ${esInt ? 'para registrar' : 'a domicilio'}`} aria-label="Buscar servicio"
            className="w-full bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-sky-400 rounded-2xl pl-10 pr-10 py-3 text-[16px] sm:text-sm outline-none transition" />
          {buscar && <button type="button" onClick={() => setBuscar('')} aria-label="Borrar búsqueda" className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"><X size={14} /></button>}
        </label>
      )}
      {grupos.length > 0 && (
        <div className="-mx-1 px-1 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {grupos.map((g) => {
            const on = buscar === `#${g.nombre}`;
            return (
              <button key={g.id} type="button" onClick={() => setBuscar(on ? '' : `#${g.nombre}`)}
                className="vk-presion shrink-0 text-[11px] font-extrabold px-3 py-1.5 rounded-full ring-1 cursor-pointer transition"
                style={on ? { background: g.color, color: '#fff', '--tw-ring-color': g.color } : { background: `${g.color}14`, color: g.color, '--tw-ring-color': `${g.color}55` }}>
                {g.nombre}
              </button>
            );
          })}
        </div>
      )}

      {/* Barra de selección */}
      {seleccion && (
        <div className="sticky top-[4.5rem] z-20 flex items-center gap-2 rounded-2xl bg-slate-900 text-white px-2.5 py-2 shadow-lg">
          {(() => {
            const ids = visibles.map((s) => s.id); const todos = ids.length > 0 && ids.every((id) => seleccion.has(id));
            return (
              <button type="button" onClick={() => setSeleccion(new Set(todos ? [] : ids))} className="vk-presion flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer">
                <span className={`w-4 h-4 rounded-md flex items-center justify-center ring-1 ${todos ? 'bg-emerald-500 ring-emerald-500' : 'ring-white/60'}`}>{todos && <Check size={12} />}</span> Todos
              </button>
            );
          })()}
          <span className="flex-1 text-xs font-bold text-white/80 truncate">{seleccion.size} {seleccion.size === 1 ? 'elegido' : 'elegidos'}</span>
          <button type="button" disabled={!seleccion.size} onClick={() => setBorrar('varios')} className="vk-presion flex items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-40"><Trash2 size={14} /> Eliminar</button>
          <button type="button" onClick={() => setSeleccion(null)} aria-label="Cancelar selección" className="vk-presion w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"><X size={16} /></button>
        </div>
      )}

      {/* Lista */}
      {visibles.length === 0 ? (
        <div className="rounded-3xl bg-white ring-1 ring-slate-200/80 p-8 text-center">
          <span className={`mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br ${acento} text-white flex items-center justify-center shadow-md`}>{esInt ? <NotebookPen size={24} /> : <Bike size={24} />}</span>
          <p className="mt-3 font-black text-slate-900">{texto ? `Nada coincide con «${texto.replace(/^#/, '')}»` : esInt ? 'Aún no tienes servicios para registrar' : 'Aún no tienes servicios a domicilio'}</p>
          {!texto && <p className="text-sm text-slate-500 mt-1">Toca «Nuevo servicio» para crear el primero.</p>}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {visibles.map((s, n) => {
            const color = s.color || (esInt ? '#10b981' : '#0ea5e9');
            const grupo = grupoServicio(s.grupo);
            const marcado = seleccion?.has(s.id);
            return (
              <div key={s.id} onClick={seleccion ? () => marcar(s.id) : undefined} role={seleccion ? 'checkbox' : undefined} aria-checked={seleccion ? Boolean(marcado) : undefined}
                className={`vk-aparecer relative overflow-hidden rounded-3xl bg-white ring-1 p-3.5 pl-4 flex items-center gap-3 shadow-sm transition ${seleccion ? 'cursor-pointer select-none' : ''} ${marcado ? 'ring-rose-300 bg-rose-50/60' : 'ring-slate-200/80 hover:shadow-md'}`}
                style={{ animationDelay: `${Math.min(n, 10) * 30}ms` }}>
                <span className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: color }} />
                {seleccion ? (
                  <span className={`w-6 h-6 rounded-lg shrink-0 flex items-center justify-center ring-2 ${marcado ? 'bg-rose-500 ring-rose-500 text-white' : 'bg-white ring-slate-300'}`}>{marcado && <Check size={14} />}</span>
                ) : s.foto ? (
                  <img src={s.foto} alt="" className="w-12 h-12 rounded-2xl object-cover shrink-0 ring-1 ring-slate-200" />
                ) : (
                  <span className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center text-white shadow-sm" style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)` }}>
                    {s.categoria === 'paquete' ? <Package size={20} /> : <Scissors size={20} />}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-black text-[15px] text-slate-900 leading-tight truncate">{s.nombre}</p>
                  <div className="flex flex-wrap items-center gap-1 mt-1">
                    {s.categoria === 'paquete' && <span className="text-[10px] font-extrabold rounded-full px-2 py-0.5 bg-indigo-50 text-indigo-700">Paquete</span>}
                    {grupo && <span className="text-[10px] font-extrabold rounded-full px-2 py-0.5" style={{ background: `${grupo.color}14`, color: grupo.color }}>{grupo.nombre}</span>}
                    {!esInt && s.duracion && <span className="text-[10px] font-bold rounded-full px-2 py-0.5 bg-slate-100 text-slate-600 inline-flex items-center gap-0.5"><Clock size={10} /> {String(s.duracion).toLowerCase()}</span>}
                    {s.recomendado && <span className="text-[10px] font-black rounded-full px-2 py-0.5 bg-amber-100 text-amber-700 inline-flex items-center gap-0.5"><Star size={10} fill="currentColor" /> Recomendado</span>}
                    {precioBajo(s, moneda) && <span className="text-[10px] font-black rounded-full px-2 py-0.5 bg-rose-50 text-rose-700 inline-flex items-center gap-0.5"><AlertTriangle size={10} /> Corrige el precio</span>}
                  </div>
                  {s.descripcion && <p className="text-xs text-slate-500 mt-1 line-clamp-1">{s.descripcion}</p>}
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1.5">
                  <p className="font-black text-[15px] tabular-nums text-slate-900">{fmt(s.precio)}</p>
                  {!seleccion && (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => abrir(s)} aria-label={`Editar ${s.nombre}`} className="vk-presion w-8 h-8 rounded-xl bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-sky-700 flex items-center justify-center cursor-pointer"><Edit3 size={14} /></button>
                      <button type="button" onClick={() => setBorrar(s)} aria-label={`Eliminar ${s.nombre}`} className="vk-presion w-8 h-8 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Crear / editar */}
      {form && createPortal(
        <div className="vk-capa fixed inset-0 z-[9999] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={form.id ? 'Editar servicio' : 'Nuevo servicio'}
          onClick={(e) => e.target === e.currentTarget && !guardando && setForm(null)}>
          <form onSubmit={guardar} className="vk-hoja w-full sm:max-w-md max-h-[92dvh] flex flex-col bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden">
            <div className={`relative bg-gradient-to-r ${acento} text-white px-5 pt-5 pb-4`}>
              <button type="button" onClick={() => setForm(null)} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"><X size={18} /></button>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-white/80">{esInt ? 'Para registrar' : 'A domicilio'}</p>
              <h3 className="text-xl font-black pr-10">{form.id ? 'Editar servicio' : 'Nuevo servicio'}</h3>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
                {[['servicio', 'Servicio', Scissors], ['paquete', 'Paquete', Package]].map(([id, t, Icono]) => (
                  <button key={id} type="button" onClick={() => setForm((f) => ({ ...f, categoria: id }))}
                    className={`vk-presion py-2 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${form.categoria === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><Icono size={15} /> {t}</button>
                ))}
              </div>
              <label className="block">
                <span className="text-xs font-extrabold text-slate-600">Nombre</span>
                <input autoFocus value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value, error: '' }))} placeholder="Ej: Corte fade + barba" className={`${claseInput} mt-1 uppercase`} />
              </label>
              <div className={esInt ? '' : 'grid grid-cols-2 gap-2.5'}>
                <label className="block">
                  <span className="text-xs font-extrabold text-slate-600">Precio</span>
                  <input inputMode="numeric" value={form.precio} onChange={(e) => setForm((f) => ({ ...f, precio: e.target.value.replace(/[^\d]/g, ''), error: '' }))} placeholder="45000" className={`${claseInput} mt-1 tabular-nums`} />
                </label>
                {!esInt && (
                  <label className="block">
                    <span className="text-xs font-extrabold text-slate-600">Duración</span>
                    <select value={form.duracion} onChange={(e) => setForm((f) => ({ ...f, duracion: e.target.value }))} className={`${claseInput} mt-1`}>
                      {[...new Set(['15 min', '20 min', '30 min', '40 min', '45 min', '60 min', '75 min', '90 min', '120 min', form.duracion])].map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <label className="block">
                <span className="text-xs font-extrabold text-slate-600">Descripción <span className="font-semibold text-slate-400">(opcional)</span></span>
                <textarea rows={2} value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} placeholder="Qué incluye" className={`${claseInput} mt-1 resize-none`} />
              </label>
              <div>
                <span className="text-xs font-extrabold text-slate-600">Color en la agenda</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {COLORES[tab].map((c) => (
                    <button key={c} type="button" onClick={() => setForm((f) => ({ ...f, color: c }))} aria-label={`Color ${c}`}
                      className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${form.color === c ? 'ring-[3px] ring-offset-2 ring-slate-900 scale-110' : 'hover:scale-110'}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
              {!esInt && (
                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-3">
                  <label className="relative w-16 h-16 rounded-2xl ring-2 ring-dashed ring-sky-300 bg-sky-50 flex flex-col items-center justify-center text-[10px] font-extrabold text-sky-700 cursor-pointer overflow-hidden shrink-0">
                    {form.foto ? <img src={form.foto} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <><Camera size={18} /> Foto</>}
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const foto = await comprimirFoto(f, 420, 0.62); setForm((x) => ({ ...x, foto })); } }} />
                  </label>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-xs text-slate-500 leading-snug">Foto opcional para tu link de reserva.{form.foto && <button type="button" onClick={() => setForm((x) => ({ ...x, foto: '' }))} className="ml-1 font-bold text-rose-600 cursor-pointer">Quitar</button>}</p>
                    <button type="button" onClick={() => setForm((x) => ({ ...x, recomendado: !x.recomendado }))}
                      className={`vk-presion text-xs font-black rounded-xl px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer ${form.recomendado ? 'bg-amber-400 text-amber-950' : 'bg-white ring-1 ring-amber-300 text-amber-700'}`}>
                      <Star size={12} fill={form.recomendado ? 'currentColor' : 'none'} /> {form.recomendado ? 'Recomendado: sale primero' : 'Marcar como recomendado'}
                    </button>
                  </div>
                </div>
              )}
              {form.error && <p className="text-sm font-bold text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-2xl px-3.5 py-2.5">{form.error}</p>}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 flex gap-2 bg-white">
              <button type="button" onClick={() => setForm(null)} className="vk-presion flex-1 py-3 rounded-2xl bg-slate-100 font-extrabold text-slate-700 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={guardando} className={`vk-presion flex-[1.4] py-3 rounded-2xl bg-gradient-to-r ${acento} text-white font-black flex items-center justify-center gap-1.5 shadow-md cursor-pointer disabled:opacity-60`}>
                {guardando ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />} {form.id ? 'Guardar cambios' : 'Crear servicio'}
              </button>
            </div>
          </form>
        </div>, document.body)}

      {/* Confirmar eliminación */}
      {borrar && createPortal(
        <div className="vk-capa fixed inset-0 z-[9999] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Eliminar"
          onClick={(e) => e.target === e.currentTarget && !guardando && setBorrar(null)}>
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-5">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center"><Trash2 size={24} /></div>
            <h3 className="mt-3 text-lg font-black text-slate-900">{borrar === 'varios' ? `¿Eliminar ${seleccion?.size} ${seleccion?.size === 1 ? 'servicio' : 'servicios'}?` : `¿Eliminar «${borrar.nombre}»?`}</h3>
            <p className="mt-1 text-sm text-slate-500">Esto no se puede deshacer. Lo ya registrado en Finanzas no cambia.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={guardando} onClick={() => setBorrar(null)} className="flex-1 py-3 rounded-2xl bg-slate-100 font-bold text-slate-700 cursor-pointer">Volver</button>
              <button type="button" disabled={guardando} onClick={eliminar} className="flex-1 py-3 rounded-2xl bg-rose-600 text-white font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                {guardando ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Eliminar
              </button>
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}
