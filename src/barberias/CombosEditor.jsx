import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Package, Plus, Minus, X, Sparkles, Edit3, Trash2, Clock, Eye, EyeOff, Check } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../components/firebase';
import { resolverCombo } from './combos';
import { minutosDeDuracion } from './utilBarberia';

const fmt = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
const durTxt = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };

// Combos del establecimiento: se arman con los servicios ya creados y llevan un precio especial.
// Tiempos posibles de un servicio dentro del combo (cada 5 min hasta 1 h, luego cada 15 min hasta 4 h).
function opcionesTiempo(base, actual) {
  const l = [];
  for (let m = 5; m <= 60; m += 5) l.push(m);
  for (let m = 75; m <= 240; m += 15) l.push(m);
  [base, actual].forEach((x) => { if (x > 0 && !l.includes(x)) l.push(x); });
  return l.sort((a, b) => a - b);
}

export default function CombosEditor({ userId, servicios = [], combos = [], onCambio, coleccion = 'establecimientos' }) {
  const [form, setForm] = useState(null); // { id?, nombre, descripcion, precio, items: {id: cantidad} }
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const activos = servicios.filter((s) => s?.activo !== false && s?.nombre);

  const guardarLista = async (lista) => {
    await setDoc(doc(db, coleccion, userId), { combos: lista }, { merge: true });
    onCambio(lista);
  };

  const abrir = (c) => {
    setError('');
    setForm(c
      ? { id: c.id, nombre: c.nombre || '', descripcion: c.descripcion || '', descuento: String(resolverCombo(c, activos).pct || ''), items: Object.fromEntries((c.items || []).map((i) => [String(i.id), Number(i.cantidad) || 1])), tiempos: Object.fromEntries((c.items || []).filter((i) => Number(i.minutos) > 0).map((i) => [String(i.id), Number(i.minutos)])), cuentaComo: Number(c.cuentaComo) || 1 }
      : { nombre: '', descripcion: '', descuento: '10', items: {}, tiempos: {}, cuentaComo: 1 });
  };

  const vista = useMemo(() => {
    if (!form) return null;
    const items = Object.entries(form.items).filter(([, q]) => q > 0).map(([id, cantidad]) => ({ id, cantidad, minutos: form.tiempos?.[id] || 0 }));
    return resolverCombo({ ...form, items, descuento: Number(form.descuento) || 0 }, activos);
  }, [form, activos]);

  const cambiarItem = (id, d) => setForm((f) => {
    const q = Math.max(0, Math.min(5, (f.items[id] || 0) + d));
    return { ...f, items: { ...f.items, [id]: q } };
  });

  const guardar = async () => {
    if (!vista) return;
    if (vista.unidades.length < 2) return setError('Un combo lleva al menos 2 servicios.');
    if (!form.nombre.trim()) return setError('Ponle un nombre al combo, por ejemplo «Corte + Barba».');
    const d = Number(form.descuento) || 0;
    if (d < 1 || d > 90) return setError('Elige el porcentaje de descuento del combo (entre 1% y 90%).');
    setGuardando(true);
    try {
      const obj = {
        id: form.id || `c${Date.now()}`,
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        descuento: d,
        cuentaComo: Math.max(1, Math.min(vista.unidades.length, Number(form.cuentaComo) || 1)),
        precio: vista.precio,
        items: Object.entries(form.items).filter(([, q]) => q > 0).map(([id, cantidad]) => ({ id, nombre: activos.find((s) => String(s.id) === id)?.nombre || '', cantidad, ...(form.tiempos?.[id] ? { minutos: form.tiempos[id] } : {}) })),
        activo: form.id ? combos.find((c) => c.id === form.id)?.activo !== false : true,
      };
      const lista = form.id ? combos.map((c) => (c.id === form.id ? obj : c)) : [...combos, obj];
      await guardarLista(lista);
      setForm(null);
    } catch (e) {
      setError(`No se pudo guardar: ${e.message}`);
    } finally {
      setGuardando(false);
    }
  };

  const alternar = (c) => guardarLista(combos.map((x) => (x.id === c.id ? { ...x, activo: x.activo === false } : x)));
  const eliminar = async () => { await guardarLista(combos.filter((x) => x.id !== borrar.id)); setBorrar(null); };

  return (
    <section className="relative overflow-hidden rounded-xl p-2.5 sm:p-3 text-white shadow-md shadow-fuchsia-500/15"
      style={{ background: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 40%, #db2777 90%, #f59e0b 130%)' }}>
      <span className="vk-flotar pointer-events-none absolute -right-8 -top-10 w-28 h-28 rounded-full bg-white/15 blur-2xl" />
      <div className="relative flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-black leading-tight flex items-center gap-1.5"><Package size={14} /> Combos con descuento</p>
          <p className="text-[11px] text-white/85 leading-snug">Junta servicios y elige un % de descuento; el precio sale solo.</p>
        </div>
        <button type="button" onClick={() => abrir(null)} disabled={activos.length < 2}
          className="vk-presion shrink-0 bg-white text-fuchsia-700 font-black px-3 py-2 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer shadow disabled:opacity-60">
          <Plus size={13} /> Crear combo
        </button>
      </div>
      {activos.length < 2 && <p className="relative mt-2 text-[11px] font-bold bg-white/15 rounded-lg p-2">Primero crea al menos 2 servicios abajo.</p>}

      {combos.length > 0 && (
        <div className="relative mt-2 -mx-2.5 px-2.5 flex gap-2 overflow-x-auto overscroll-contain pb-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4">
          {combos.map((c, n) => {
            const r = resolverCombo(c, activos);
            const roto = r.unidades.length < 2;
            return (
              <div key={c.id} style={{ animationDelay: `${n * 40}ms` }} className={`vk-aparecer shrink-0 w-[15.5rem] sm:w-auto rounded-xl bg-white text-slate-900 p-2 shadow ${c.activo === false ? 'opacity-60' : ''}`}>
                <div className="flex items-center justify-between gap-1.5">
                  <p className="font-black text-[13px] leading-tight truncate">{c.nombre}</p>
                  {r.pct > 0 && <span className="shrink-0 rounded-full bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white text-[9.5px] font-black px-1.5 py-0.5">-{r.pct}%</span>}
                </div>
                <p className="text-[10px] text-slate-500 truncate mt-0.5">{r.unidades.map((u) => u.nombre).join(' + ')}</p>
                {roto && <p className="text-[10px] font-bold text-amber-700 mt-1">Un servicio ya no existe o está apagado. Edítalo.</p>}
                <div className="flex items-center justify-between gap-1.5 mt-1.5">
                  <p className="leading-none">
                    {r.ahorro > 0 && <span className="text-[10px] text-slate-400 line-through tabular-nums mr-1">{fmt(r.regular)}</span>}
                    <span className="text-sm font-black tabular-nums">{fmt(r.precio)}</span>
                    <span className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-0.5"><Clock size={10} /> {durTxt(r.duracion)}</span>
                  </p>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => alternar(c)} aria-label={c.activo === false ? 'Mostrar combo' : 'Ocultar combo'} title={c.activo === false ? 'Oculto para clientes' : 'Visible para clientes'} className="vk-presion w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer">{c.activo === false ? <EyeOff size={13} /> : <Eye size={13} />}</button>
                    <button type="button" onClick={() => abrir(c)} aria-label="Editar combo" className="vk-presion w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center cursor-pointer"><Edit3 size={13} /></button>
                    <button type="button" onClick={() => setBorrar(c)} aria-label="Eliminar combo" className="vk-presion w-7 h-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"><Trash2 size={13} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {form && createPortal(
        <div className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={() => setForm(null)}>
          <div onClick={(e) => e.stopPropagation()} className="vk-aparecer w-full sm:max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <header className="relative shrink-0 px-5 pt-5 pb-4 text-white" style={{ background: 'linear-gradient(135deg, #6d28d9, #db2777)' }}>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/75">{form.id ? 'Editar combo' : 'Nuevo combo'}</p>
              <p className="text-xl font-black">Arma tu combo en 3 pasos</p>
              <button type="button" onClick={() => setForm(null)} aria-label="Cerrar" className="vk-presion absolute right-2 top-2 w-12 h-12 flex items-center justify-center cursor-pointer"><span className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center"><X size={17} /></span></button>
            </header>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-slate-900">
              <div>
                <p className="text-xs font-black text-slate-800 mb-2"><span className="inline-flex w-5 h-5 rounded-full bg-fuchsia-600 text-white text-[11px] items-center justify-center mr-1.5">1</span>Elige los servicios que incluye</p>
                <p className="text-[11px] text-slate-500 -mt-1 mb-2">Toca el reloj de cada servicio incluido para ajustar cuánto tarda dentro del combo.</p>
                <div className="space-y-1.5">
                  {activos.map((s) => {
                    const q = form.items[String(s.id)] || 0;
                    return (
                      <div key={s.id} className={`flex items-center gap-2.5 rounded-xl p-2 pl-3 relative overflow-hidden transition ${q ? 'bg-fuchsia-50 ring-2 ring-fuchsia-400' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                        <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: s.color || '#3b82f6' }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-extrabold truncate">{s.nombre}</p>
                          {q === 0 ? (
                            <p className="text-[11px] text-slate-500">{fmt(s.precio)} · {durTxt(minutosDeDuracion(s.duracion) || 30)}</p>
                          ) : (
                            <label className="mt-1 inline-flex items-center gap-1 bg-white ring-1 ring-fuchsia-200 rounded-full pl-2 pr-1 py-0.5 text-[11px] font-bold text-fuchsia-800">
                              <Clock size={11} /> <span className="sr-only">Tiempo de {s.nombre} en el combo</span>
                              <select value={form.tiempos?.[String(s.id)] || minutosDeDuracion(s.duracion) || 30}
                                onChange={(e) => { const m = Number(e.target.value); setForm((f) => ({ ...f, tiempos: { ...(f.tiempos || {}), [String(s.id)]: m === (minutosDeDuracion(s.duracion) || 30) ? 0 : m } })); }}
                                className="bg-transparent font-black text-[12px] outline-none cursor-pointer pr-0.5">
                                {opcionesTiempo(minutosDeDuracion(s.duracion) || 30, form.tiempos?.[String(s.id)]).map((m) => <option key={m} value={m}>{durTxt(m)}</option>)}
                              </select>
                              <span className="text-slate-400 font-semibold">{fmt(s.precio)}</span>
                            </label>
                          )}
                        </div>
                        {q === 0 ? (
                          <button type="button" onClick={() => cambiarItem(String(s.id), 1)} className="vk-presion h-8 px-3 rounded-full bg-fuchsia-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"><Plus size={13} /> Incluir</button>
                        ) : (
                          <div className="flex items-center bg-white rounded-full ring-1 ring-fuchsia-200">
                            <button type="button" onClick={() => cambiarItem(String(s.id), -1)} aria-label={`Quitar ${s.nombre}`} className="vk-presion w-8 h-8 flex items-center justify-center text-fuchsia-700 cursor-pointer"><Minus size={14} /></button>
                            <span className="w-5 text-center font-black text-sm">{q}</span>
                            <button type="button" onClick={() => cambiarItem(String(s.id), 1)} aria-label={`Agregar otro ${s.nombre}`} className="vk-presion w-8 h-8 flex items-center justify-center text-fuchsia-700 cursor-pointer"><Plus size={14} /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="text-xs font-black text-slate-800 mb-2"><span className="inline-flex w-5 h-5 rounded-full bg-fuchsia-600 text-white text-[11px] items-center justify-center mr-1.5">2</span>Ponle nombre</p>
                <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Corte + Barba" maxLength={60} className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-fuchsia-500 rounded-xl px-3 py-2.5 text-base sm:text-sm outline-none" />
                <input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Descripción corta (opcional)" maxLength={120} className="mt-2 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-fuchsia-500 rounded-xl px-3 py-2.5 text-base sm:text-sm outline-none" />
              </div>
              <div>
                <p className="text-xs font-black text-slate-800 mb-2"><span className="inline-flex w-5 h-5 rounded-full bg-fuchsia-600 text-white text-[11px] items-center justify-center mr-1.5">3</span>Descuento del combo</p>
                <p className="text-[11px] text-slate-500 -mt-1 mb-2">El precio se calcula solo: suma de los servicios menos este porcentaje.</p>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 10, 15, 20, 25, 30].map((v) => (
                    <button key={v} type="button" onClick={() => setForm({ ...form, descuento: String(v) })}
                      className={`vk-presion px-3 py-2 rounded-xl text-sm font-black cursor-pointer ${Number(form.descuento) === v ? 'text-white shadow-md shadow-fuchsia-500/30' : 'bg-slate-100 text-slate-700'}`}
                      style={Number(form.descuento) === v ? { background: 'linear-gradient(90deg, #7c3aed, #db2777)' } : undefined}>{v}%</button>
                  ))}
                  <label className="flex items-center gap-1 bg-slate-50 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-fuchsia-500 rounded-xl pl-3 pr-2">
                    <span className="sr-only">Otro porcentaje</span>
                    <input inputMode="numeric" aria-label="Porcentaje de descuento" value={form.descuento} onChange={(e) => setForm({ ...form, descuento: e.target.value.replace(/[^\d]/g, '').slice(0, 2) })} placeholder="Otro" className="w-12 bg-transparent py-2 text-base sm:text-sm font-black outline-none" />
                    <span className="text-sm font-black text-slate-500">%</span>
                  </label>
                </div>
                {vista && vista.unidades.length > 0 && (
                  <div className="mt-2 rounded-xl bg-gradient-to-r from-fuchsia-50 to-orange-50 ring-1 ring-fuchsia-200 p-3 text-xs space-y-1">
                    <p className="flex justify-between"><span className="text-slate-600">Por separado cuesta</span><b className="tabular-nums">{fmt(vista.regular)}</b></p>
                    <p className="flex justify-between"><span className="text-slate-600">Tiempo total en agenda</span><b>{durTxt(vista.duracion)}</b></p>
                    {vista.ahorro > 0 && <p className="flex justify-between text-fuchsia-700 font-bold"><span className="flex items-center gap-1"><Sparkles size={12} /> Descuento {vista.pct}%</span><span className="tabular-nums">−{fmt(vista.ahorro)}</span></p>}
                    <p className="flex justify-between items-baseline border-t border-fuchsia-200 pt-1.5 mt-1"><span className="font-black text-slate-800">Precio del combo</span><b className="text-lg font-black tabular-nums text-slate-900">{fmt(vista.precio)}</b></p>
                  </div>
                )}
              </div>
              {vista && vista.unidades.length >= 2 && (
                <div>
                  <p className="text-xs font-black text-slate-800 mb-1">¿Cuántos servicios cuenta al finalizar?</p>
                  <p className="text-[11px] text-slate-500 mb-2">Un cliente con este combo suma esta cantidad al conteo de servicios del día, sin importar si sus servicios son independientes.</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: Math.min(5, vista.unidades.length) }, (_, k) => k + 1).map((n) => {
                      const sel = (Number(form.cuentaComo) || 1) === n;
                      return (
                        <button key={n} type="button" onClick={() => setForm({ ...form, cuentaComo: n })} aria-pressed={sel}
                          className={`vk-presion min-w-11 h-10 px-3 rounded-xl text-sm font-black cursor-pointer transition ${sel ? 'bg-fuchsia-600 text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                          {n}{n === 1 ? ' · recomendado' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <p className="text-[11px] text-slate-500 bg-slate-50 rounded-xl p-2.5">En la agenda el combo aparece como sus servicios, cada uno con su color y su tiempo. Al finalizar cuenta como <b>{Number(form.cuentaComo) || 1} servicio{(Number(form.cuentaComo) || 1) === 1 ? '' : 's'}</b>.</p>
              {error && <p className="text-xs font-bold text-red-700 bg-red-50 ring-1 ring-red-200 rounded-xl p-2.5">{error}</p>}
            </div>
            <footer className="shrink-0 p-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-100">
              <button type="button" onClick={guardar} disabled={guardando} className="vk-presion w-full py-3.5 rounded-2xl text-white font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-fuchsia-500/30 disabled:opacity-60" style={{ background: 'linear-gradient(90deg, #7c3aed, #db2777)' }}>
                <Check size={16} /> {guardando ? 'Guardando…' : 'Guardar combo'}
              </button>
            </footer>
          </div>
        </div>,
        document.body,
      )}

      {borrar && createPortal(
        <div className="fixed inset-0 z-[96] bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setBorrar(null)}>
          <div onClick={(e) => e.stopPropagation()} className="vk-aparecer bg-white rounded-3xl p-5 max-w-sm w-full text-slate-900 text-center">
            <p className="font-black text-lg">¿Eliminar «{borrar.nombre}»?</p>
            <p className="text-sm text-slate-500 mt-1">Las citas ya agendadas con este combo no cambian.</p>
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button type="button" onClick={() => setBorrar(null)} className="vk-presion py-3 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancelar</button>
              <button type="button" onClick={eliminar} className="vk-presion py-3 rounded-xl bg-red-600 text-white font-black cursor-pointer">Eliminar</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
