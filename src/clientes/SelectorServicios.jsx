import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Scissors, Package, Plus, Minus, Star, Flame, Clock, Search, X, Sparkles, BadgePercent, Check, Gift } from 'lucide-react';
import { fmtCOP } from './servicios';
import Bs from '../components/ubicacion/Bs';
import { ordenarCatalogo } from './popularidad';

const durTxt = (s) => {
  if (s.duracionMin) return `${s.duracionMin} min`;
  const d = String(s.duracion ?? '').trim().toLowerCase();
  if (/^\d+$/.test(d)) return `${d} min`;
  return /\d/.test(d) ? d : '';
};

function Cantidad({ s, c, onCambiar, claro }) {
  if (!c && s.bloqueado) return null;
  if (!c) {
    return (
      <button type="button" onClick={() => onCambiar(s.id, 1)} aria-label={`Agregar ${s.nombre}`}
        className={`vk-presion h-9 pl-2.5 pr-3 rounded-full text-[13px] font-extrabold flex items-center gap-1 cursor-pointer shadow-sm ${claro ? 'bg-white text-slate-900' : 'bg-vk text-white shadow-sky-500/30'}`}>
        <Plus size={15} strokeWidth={3} /> Agregar
      </button>
    );
  }
  return (
    <div className="flex items-center bg-white rounded-full ring-1 ring-blue-200 shadow-sm">
      <button type="button" onClick={() => onCambiar(s.id, -1)} aria-label={`Quitar uno de ${s.nombre}`} className="vk-presion w-9 h-9 rounded-full flex items-center justify-center text-blue-700 cursor-pointer"><Minus size={15} strokeWidth={3} /></button>
      <span className="w-5 text-center font-black text-slate-900 tabular-nums" aria-live="polite">{c}</span>
      <button type="button" disabled={Boolean(s.bloqueado)} onClick={() => onCambiar(s.id, 1)} aria-label={`Agregar otro ${s.nombre}`} className="vk-presion w-9 h-9 rounded-full flex items-center justify-center bg-vk text-white cursor-pointer disabled:bg-none disabled:bg-slate-200 disabled:text-slate-400"><Plus size={15} strokeWidth={3} /></button>
    </div>
  );
}

const Insignia = ({ s }) => (s.masPedido
  ? <span className="inline-flex items-center gap-1 rounded-full bg-orange-500 text-white px-2 py-0.5 text-[10px] font-black shadow"><Flame size={11} /> Más pedido</span>
  : s.recomendado ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 text-amber-950 px-2 py-0.5 text-[10px] font-black shadow"><Star size={11} className="fill-amber-950" /> Recomendado</span> : null);

// Etiqueta de los servicios que solo se reservan pagando el anticipo.
const EtiquetaAnticipo = ({ s }) => (s.anticipo
  ? <span className="inline-flex items-center rounded-full bg-orange-100 text-orange-800 ring-1 ring-orange-200 px-1.5 py-0.5 text-[9.5px] font-black whitespace-nowrap">Anticipo obligatorio</span> : null);
// Aviso de por qué un servicio no se puede elegir a esa hora.
const AvisoBloqueo = ({ s, oscuro }) => (s.bloqueado
  ? (
    <span className={`block text-[10.5px] font-bold leading-snug mt-1 ${oscuro ? 'text-amber-200' : 'text-slate-500'}`}>
      {s.bloqueado}
      {s.sugerencias?.length > 0 && (
        <span className="mt-1.5 flex flex-wrap items-center gap-1">
          <span className={oscuro ? 'text-white/85' : 'text-slate-700'}>Sí cabe a las:</span>
          {s.sugerencias.map((h) => (
            <button key={h.min} type="button" onClick={(e) => { e.stopPropagation(); s.onSugerencia?.(h); }}
              className="vk-presion rounded-full bg-emerald-500 text-white px-2 py-0.5 text-[10.5px] font-black tabular-nums cursor-pointer">{h.texto}</button>
          ))}
        </span>
      )}
    </span>
  ) : null);

// Tarjeta grande con foto (catálogo).
function TarjetaFoto({ s, c, onCambiar, n }) {
  return (
    <div style={{ animationDelay: `${Math.min(n, 8) * 40}ms` }}
      className={`vk-aparecer group relative rounded-3xl overflow-hidden bg-slate-900 shadow-md transition ${c ? 'ring-[3px] ring-blue-500 shadow-blue-500/25' : 'ring-1 ring-slate-200'} ${s.bloqueado && !c && !s.sugerencias?.length ? 'grayscale opacity-60' : ''}`}>
      <div className="relative aspect-[4/5]">
        <img src={s.foto} alt={s.nombre} loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        <div className="absolute left-2 top-2"><Insignia s={s} /></div>
        {c > 0 && <span className="absolute right-2 top-2 min-w-7 h-7 px-2 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center ring-2 ring-white">{c}</span>}
        <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
          <p className="font-black leading-tight text-[15px] line-clamp-2 drop-shadow">{s.nombre}</p>
          <p className="text-[11px] text-white/75 flex items-center gap-1 mt-0.5">{durTxt(s) && <><Clock size={11} /> {durTxt(s)}</>}</p>
          {s.anticipo && <span className="block mt-1"><EtiquetaAnticipo s={s} /></span>}
          <AvisoBloqueo s={s} oscuro />
          <div className="mt-2 flex items-center justify-between gap-1.5">
            <span className="text-base font-black tabular-nums leading-tight">{fmtCOP(s.precio)}<Bs n={s.precio} className="text-white/80" /></span>
            <Cantidad s={s} c={c} onCambiar={onCambiar} claro />
          </div>
        </div>
      </div>
    </div>
  );
}

// Fila elegante sin foto.
function FilaServicio({ s, c, onCambiar, n }) {
  return (
    <div style={{ animationDelay: `${Math.min(n, 8) * 35}ms` }}
      className={`vk-aparecer rounded-2xl p-3 flex items-center gap-3 transition-colors ${c ? 'bg-vk-suave ring-2 ring-blue-500' : s.bloqueado ? `bg-slate-100 ring-1 ring-slate-200 ${s.sugerencias?.length ? '' : 'opacity-70'}` : 'bg-white ring-1 ring-slate-200/80 shadow-sm'}`}>
      <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${s.destacado ? 'bg-gradient-to-br from-amber-300 to-orange-400 text-white' : c ? 'bg-vk text-white' : 'bg-gradient-to-br from-slate-100 to-slate-200 text-blue-600'}`}>
        {s.masPedido ? <Flame size={18} /> : s.recomendado ? <Star size={18} /> : s.paquete ? <Package size={18} /> : <Scissors size={18} />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 min-w-0"><span className={`font-extrabold leading-tight truncate ${s.bloqueado && !c ? 'text-slate-500' : 'text-slate-900'}`}>{s.nombre}</span><EtiquetaAnticipo s={s} /></span>
        {s.destacado && <span className="block mt-0.5"><Insignia s={s} /></span>}
        <span className="block text-xs text-slate-500 truncate">{[durTxt(s), s.descripcion && s.descripcion !== durTxt(s) ? s.descripcion : ''].filter(Boolean).join(' · ') || 'Servicio profesional'}</span>
        <span className="block text-sm font-black text-slate-900 tabular-nums mt-0.5">{fmtCOP(s.precio)}{c > 1 && <span className="text-xs font-bold text-blue-700"> · {fmtCOP(s.precio * c)}</span>}<Bs n={s.precio} className="text-slate-500" /></span>
        <AvisoBloqueo s={s} />
      </span>
      <span className="shrink-0"><Cantidad s={s} c={c} onCambiar={onCambiar} /></span>
    </div>
  );
}

// Combo destacado y compacto: degradado VISARKA, brillo que pasa, % de descuento y sus servicios.
function TarjetaCombo({ c, q, onCambiar, n }) {
  const bloqueado = Boolean(c.bloqueado) && !q;
  return (
    <div style={{ animationDelay: `${Math.min(n, 6) * 60}ms`, background: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 40%, #db2777 85%, #f97316 120%)' }}
      className={`vk-aparecer relative overflow-hidden rounded-2xl p-2.5 pl-3 text-white shadow-md shadow-fuchsia-500/20 transition ${q ? 'ring-2 ring-amber-300' : ''} ${bloqueado && !c.sugerencias?.length ? 'grayscale opacity-60' : ''}`}>
      <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent vk-nivel-brillo" />
      <div className="relative flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {c.pct > 0 && <span className="vk-pop shrink-0 rounded-full bg-amber-300 text-amber-950 px-1.5 py-0.5 text-[10.5px] font-black flex items-center gap-0.5 shadow"><BadgePercent size={11} /> {c.pct}% dcto</span>}
            <p className="font-black text-[15px] leading-tight truncate">{c.nombre}</p>
          </div>
          <p className="text-[10.5px] text-white/85 mt-1 leading-snug line-clamp-2">
            {c.unidades.map((u, i) => (
              <span key={i} className="inline-flex items-center gap-1 mr-1.5"><span className="w-1.5 h-1.5 rounded-full ring-1 ring-white/70" style={{ background: u.color || '#38bdf8' }} />{u.nombre}</span>
            ))}
          </p>
          <AvisoBloqueo s={c} oscuro />
        </div>
        <div className="shrink-0 text-right leading-none">
          <span className="block text-[10px] text-white/65 line-through tabular-nums">{fmtCOP(c.regular)}</span>
          <span className="block text-lg font-black tabular-nums mt-0.5">{fmtCOP(c.precio)}</span>
          <Bs n={c.precio} className="text-white/80 mt-0.5" />
        </div>
      </div>
      <div className="relative mt-2 flex items-center justify-between gap-2">
        <span className="text-[10.5px] text-white/80 flex items-center gap-2 min-w-0">
          <span className="flex items-center gap-0.5"><Clock size={10} /> {durTxt({ duracionMin: c.duracionMin })}</span>
          {c.ahorro > 0 && <span className="font-black text-amber-200 truncate">Ahorras {fmtCOP(c.ahorro)}</span>}
        </span>
        <Cantidad s={c} c={q} onCambiar={onCambiar} claro />
      </div>
    </div>
  );
}

// Combos que contienen 2 o más de los servicios elegidos (incluido el que se acaba de agregar).
// Primero los que cubren exactamente lo elegido; luego los de mayor descuento.
export function combosSugeridos(combos = [], cantidades = {}, recienAgregado) {
  return combos
    .filter((c) => !c.bloqueado && !(cantidades[c.id] > 0))
    .map((c) => {
      const ids = [...new Set((c.unidades || []).map((u) => String(u.id)))];
      const cubiertos = ids.filter((id) => cantidades[id] > 0);
      const falta = (c.unidades || []).filter((u) => !(cantidades[String(u.id)] > 0));
      return { c, cubiertos, falta };
    })
    .filter((x) => x.cubiertos.length >= 2 && x.cubiertos.includes(String(recienAgregado)))
    .sort((a, b) => a.falta.length - b.falta.length || (b.c.pct || 0) - (a.c.pct || 0));
}

// Aviso al elegir servicios que vienen en un combo: con uno, «Entendido» lo aplica; con varios, elige cuál.
function ModalComboSugerido({ sugeridos, onAplicar, onCerrar }) {
  const [sel, setSel] = useState(0);
  const varios = sugeridos.length > 1;
  const x = sugeridos[sel] || sugeridos[0];
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Combo disponible">
      <button type="button" aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm vk-aparecer cursor-default" />
      <div className="vk-aparecer relative w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="relative overflow-hidden px-5 pt-6 pb-5 text-white" style={{ background: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 40%, #db2777 85%, #f97316 120%)' }}>
          <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent vk-nivel-brillo" />
          <span className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10 blur-2xl" />
          <span className="vk-pop relative w-14 h-14 rounded-2xl bg-white/15 ring-1 ring-white/30 flex items-center justify-center shadow-lg"><Gift size={28} /></span>
          <p className="relative mt-3 text-[11px] font-black uppercase tracking-[0.18em] text-amber-200">¡Te sale más económico!</p>
          <p className="relative mt-1 text-xl font-black leading-tight">
            {varios ? `Hay ${sugeridos.length} combos con estos servicios` : `Estos servicios vienen en el combo «${x.c.nombre}»`}
          </p>
          <p className="relative mt-1.5 text-sm text-white/85">
            {varios ? 'Aprovecha mejor tu cita: elige el combo que prefieras y pagas menos.' : 'Te lo dejamos seleccionado para que pagues menos.'}
          </p>
        </div>
        <div className="p-4 space-y-2 overflow-y-auto">
          {sugeridos.map((it, n) => {
            const activo = n === sel;
            const Fila = varios ? 'button' : 'div';
            return (
              <Fila key={it.c.id} {...(varios ? { type: 'button', onClick: () => setSel(n), role: 'radio', 'aria-checked': activo } : {})}
                style={{ animationDelay: `${n * 70}ms` }}
                className={`vk-aparecer w-full text-left rounded-2xl p-3 flex items-start gap-3 transition ${varios ? 'vk-presion cursor-pointer' : ''} ${activo ? 'bg-fuchsia-50 ring-2 ring-fuchsia-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                {varios && <span className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${activo ? 'bg-fuchsia-600 text-white' : 'ring-2 ring-slate-300'}`}>{activo && <Check size={12} strokeWidth={3} />}</span>}
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 min-w-0">
                    {it.c.pct > 0 && <span className="shrink-0 rounded-full bg-gradient-to-r from-fuchsia-600 to-orange-500 text-white px-1.5 py-0.5 text-[10.5px] font-black flex items-center gap-0.5"><BadgePercent size={11} /> {it.c.pct}%</span>}
                    <span className="block font-black text-slate-900 truncate">{it.c.nombre}</span>
                  </span>
                  <span className="block text-xs text-slate-600 mt-1 leading-snug">{it.c.unidades.map((u) => u.nombre).join(' + ')}</span>
                  {it.falta.length > 0 && <span className="block text-[11px] font-bold text-fuchsia-700 mt-1">Incluye además: {[...new Set(it.falta.map((u) => u.nombre))].join(', ')}</span>}
                </span>
                <span className="shrink-0 text-right leading-none">
                  <span className="block text-[10.5px] text-slate-400 line-through tabular-nums">{fmtCOP(it.c.regular)}</span>
                  <span className="block text-base font-black text-slate-900 tabular-nums mt-0.5">{fmtCOP(it.c.precio)}</span>
                  <Bs n={it.c.precio} className="text-slate-500 mt-0.5" />
                  {it.c.ahorro > 0 && <span className="block text-[10.5px] font-black text-emerald-600 mt-1">Ahorras {fmtCOP(it.c.ahorro)}</span>}
                </span>
              </Fila>
            );
          })}
        </div>
        <div className="p-4 pt-0 space-y-2" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
          <button type="button" onClick={() => onAplicar(x)} autoFocus
            className="vk-presion w-full h-12 rounded-2xl text-white font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-fuchsia-500/30"
            style={{ background: 'linear-gradient(90deg, #7c3aed, #db2777, #f97316)' }}>
            <Check size={18} strokeWidth={3} /> {varios ? 'Elegir este combo' : 'Entendido'}
          </button>
          <button type="button" onClick={onCerrar} className="w-full text-xs font-bold text-slate-500 py-1.5 cursor-pointer">Prefiero los servicios por separado</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Catálogo de servicios: recomendados primero (marcados por el dueño o los más pedidos),
// los que tienen foto en tarjetas grandes y el resto en filas.
export default function SelectorServicios({ servicios, combos = [], cantidades, onCambiar: cambiarBase, conteo = {} }) {
  const [verPaquetes, setVerPaquetes] = useState(false);
  const [sugeridos, setSugeridos] = useState(null);
  const [descartados, setDescartados] = useState(() => new Set());
  // Al agregar un servicio que, con otro ya elegido, forma parte de un combo: avisa y ofrece el combo.
  const onCambiar = (id, d) => {
    cambiarBase(id, d);
    if (d <= 0 || String(id).startsWith('combo:') || combos.some((c) => c.id === id)) return;
    const despues = { ...cantidades, [id]: (cantidades[id] || 0) + d };
    const lista = combosSugeridos(combos, despues, id);
    const firma = lista.map((x) => x.c.id).sort().join('|');
    if (lista.length && !descartados.has(firma)) setSugeridos({ lista, firma });
  };
  const aplicarCombo = (x) => {
    // Quita los servicios sueltos que el combo ya trae y agrega el combo.
    const veces = {};
    (x.c.unidades || []).forEach((u) => { veces[String(u.id)] = (veces[String(u.id)] || 0) + 1; });
    x.cubiertos.forEach((sid) => cambiarBase(sid, -Math.min(cantidades[sid] || 0, veces[sid] || 1)));
    cambiarBase(x.c.id, 1);
    setSugeridos(null);
  };
  const cerrarSugerencia = () => { if (sugeridos) setDescartados((s) => new Set(s).add(sugeridos.firma)); setSugeridos(null); };
  const [buscar, setBuscar] = useState('');
  const hayPaquetes = (servicios || []).some((s) => s.paquete);
  const ordenados = useMemo(() => ordenarCatalogo(servicios || [], conteo), [servicios, conteo]);
  const q = buscar.trim().toLowerCase();
  const lista = ordenados.filter((s) => s.paquete === (hayPaquetes && verPaquetes) && (!q || s.nombre.toLowerCase().includes(q)));
  const conFoto = lista.filter((s) => s.foto);
  const sinFoto = lista.filter((s) => !s.foto);
  const destacadosSinFoto = sinFoto.filter((s) => s.destacado);
  const resto = sinFoto.filter((s) => !s.destacado);
  const combosLista = !(hayPaquetes && verPaquetes) ? combos.filter((c) => !q || c.nombre.toLowerCase().includes(q) || c.unidades.some((u) => u.nombre.toLowerCase().includes(q))) : [];
  const mejorAhorro = combosLista.reduce((m, c) => Math.max(m, c.pct || 0), 0);

  return (
    <div>
      {hayPaquetes && (
        <div className="bg-slate-100 rounded-full p-1 grid grid-cols-2 gap-1 mb-3">
          {[[false, 'Servicios', Scissors], [true, 'Paquetes', Package]].map(([v, t, I]) => (
            <button key={t} type="button" onClick={() => setVerPaquetes(v)} className={`vk-presion py-2 rounded-full text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${verPaquetes === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><I size={14} /> {t}</button>
          ))}
        </div>
      )}
      {(servicios || []).length > 6 && (
        <label className="relative block mb-3">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar servicio" className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-2xl pl-10 pr-9 py-2.5 text-base sm:text-sm outline-none" />
          {buscar && <button type="button" onClick={() => setBuscar('')} aria-label="Borrar" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"><X size={16} /></button>}
        </label>
      )}
      {!servicios ? (
        <div className="grid grid-cols-2 gap-2.5">{[0, 1, 2, 3].map((n) => <div key={n} className="vk-esqueleto aspect-[4/5] rounded-3xl" />)}</div>
      ) : lista.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-8">{q ? 'No encontramos ese servicio.' : `Aún no hay ${verPaquetes ? 'paquetes' : 'servicios'} publicados.`}</p>
      ) : (
        <div className="space-y-4">
          {combosLista.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-fuchsia-700 flex items-center gap-1"><Sparkles size={13} /> Combos · pagas menos</p>
                {mejorAhorro > 0 && <span className="text-[10.5px] font-black text-white bg-gradient-to-r from-fuchsia-600 to-orange-500 rounded-full px-2 py-0.5 flex items-center gap-1"><BadgePercent size={12} /> Hasta {mejorAhorro}% menos</span>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {combosLista.map((c, n) => <TarjetaCombo key={c.id} c={c} n={n} q={cantidades[c.id] || 0} onCambiar={onCambiar} />)}
              </div>
                          </section>
          )}
          {conFoto.length > 0 && (
            <section>
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">{conFoto.some((s) => s.destacado) ? '✨ Destacados y catálogo' : '✨ Catálogo'}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {conFoto.map((s, n) => <TarjetaFoto key={s.id} s={s} n={n} c={cantidades[s.id] || 0} onCambiar={onCambiar} />)}
              </div>
            </section>
          )}
          {destacadosSinFoto.length > 0 && (
            <section>
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-700 mb-2">★ Recomendados</p>
              <div className="space-y-2">{destacadosSinFoto.map((s, n) => <FilaServicio key={s.id} s={s} n={n} c={cantidades[s.id] || 0} onCambiar={onCambiar} />)}</div>
            </section>
          )}
          {resto.length > 0 && (
            <section>
              {(conFoto.length > 0 || destacadosSinFoto.length > 0) && <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">Más servicios</p>}
              <div className="space-y-2">{resto.map((s, n) => <FilaServicio key={s.id} s={s} n={n} c={cantidades[s.id] || 0} onCambiar={onCambiar} />)}</div>
            </section>
          )}
        </div>
      )}
      {sugeridos && <ModalComboSugerido key={sugeridos.firma} sugeridos={sugeridos.lista} onAplicar={aplicarCombo} onCerrar={cerrarSugerencia} />}
      <p className="text-[11px] text-slate-500 mt-3 text-center">¿Son varias personas? Usa <b>+</b> para pedir el mismo servicio varias veces.</p>
    </div>
  );
}

// Barra inferior fija (total + Siguiente), siempre visible mientras se eligen los servicios.
export function BarraFija({ children }) {
  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-3 flex items-center gap-3">{children}</div>
    </div>,
    document.body,
  );
}
