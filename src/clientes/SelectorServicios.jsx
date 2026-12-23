import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Scissors, Package, Plus, Minus, Star, Flame, Clock, Search, X, Sparkles, BadgePercent } from 'lucide-react';
import { fmtCOP } from './servicios';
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
  ? <span className={`block text-[10.5px] font-bold leading-snug mt-1 ${oscuro ? 'text-amber-200' : 'text-slate-500'}`}>{s.bloqueado}</span> : null);

// Tarjeta grande con foto (catálogo).
function TarjetaFoto({ s, c, onCambiar, n }) {
  return (
    <div style={{ animationDelay: `${Math.min(n, 8) * 40}ms` }}
      className={`vk-aparecer group relative rounded-3xl overflow-hidden bg-slate-900 shadow-md transition ${c ? 'ring-[3px] ring-blue-500 shadow-blue-500/25' : 'ring-1 ring-slate-200'} ${s.bloqueado && !c ? 'grayscale opacity-60' : ''}`}>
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
            <span className="text-base font-black tabular-nums">{fmtCOP(s.precio)}</span>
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
      className={`vk-aparecer rounded-2xl p-3 flex items-center gap-3 transition-colors ${c ? 'bg-vk-suave ring-2 ring-blue-500' : s.bloqueado ? 'bg-slate-100 ring-1 ring-slate-200 opacity-70' : 'bg-white ring-1 ring-slate-200/80 shadow-sm'}`}>
      <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${s.destacado ? 'bg-gradient-to-br from-amber-300 to-orange-400 text-white' : c ? 'bg-vk text-white' : 'bg-gradient-to-br from-slate-100 to-slate-200 text-blue-600'}`}>
        {s.masPedido ? <Flame size={18} /> : s.recomendado ? <Star size={18} /> : s.paquete ? <Package size={18} /> : <Scissors size={18} />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 min-w-0"><span className={`font-extrabold leading-tight truncate ${s.bloqueado && !c ? 'text-slate-500' : 'text-slate-900'}`}>{s.nombre}</span><EtiquetaAnticipo s={s} /></span>
        {s.destacado && <span className="block mt-0.5"><Insignia s={s} /></span>}
        <span className="block text-xs text-slate-500 truncate">{[durTxt(s), s.descripcion && s.descripcion !== durTxt(s) ? s.descripcion : ''].filter(Boolean).join(' · ') || 'Servicio profesional'}</span>
        <span className="block text-sm font-black text-slate-900 tabular-nums mt-0.5">{fmtCOP(s.precio)}{c > 1 && <span className="text-xs font-bold text-blue-700"> · {fmtCOP(s.precio * c)}</span>}</span>
        <AvisoBloqueo s={s} />
      </span>
      <span className="shrink-0"><Cantidad s={s} c={c} onCambiar={onCambiar} /></span>
    </div>
  );
}

// Combo destacado: degradado VISARKA, brillo que pasa, lo que ahorra y sus servicios.
function TarjetaCombo({ c, q, onCambiar, n }) {
  const bloqueado = Boolean(c.bloqueado) && !q;
  return (
    <div style={{ animationDelay: `${Math.min(n, 6) * 60}ms`, background: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 38%, #db2777 78%, #f97316 115%)' }}
      className={`vk-aparecer relative overflow-hidden rounded-3xl p-3.5 text-white shadow-xl shadow-fuchsia-500/25 transition ${q ? 'ring-[3px] ring-amber-300' : ''} ${bloqueado ? 'grayscale opacity-60' : ''}`}>
      <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent vk-nivel-brillo" />
      <span className="vk-flotar pointer-events-none absolute -right-8 -top-10 w-32 h-32 rounded-full bg-white/15 blur-2xl" />
      {c.pct > 0 && (
        <span className="vk-pop absolute left-0 top-3 z-10 rounded-r-full bg-amber-300 text-amber-950 pl-3 pr-3.5 py-1 text-sm font-black shadow-lg flex items-center gap-1">
          <BadgePercent size={15} /> {c.pct}% de descuento
        </span>
      )}
      <div className={`relative flex items-start justify-between gap-2 ${c.pct > 0 ? 'pt-9' : ''}`}>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-white/75 flex items-center gap-1"><Package size={11} /> Combo</p>
          <p className="font-black text-lg leading-tight">{c.nombre}</p>
          {c.descripcion && <p className="text-xs text-white/80 mt-0.5 line-clamp-2">{c.descripcion}</p>}
        </div>
        {c.ahorro > 0 && (
          <span className="vk-pop shrink-0 flex flex-col items-center rounded-2xl bg-white/20 ring-1 ring-white/40 text-white px-2.5 py-1 text-center leading-tight">
            <span className="block text-[9px] font-black uppercase">Ahorras</span>
            <span className="block text-sm font-black tabular-nums">{fmtCOP(c.ahorro)}</span>
          </span>
        )}
      </div>
      <div className="relative flex flex-wrap gap-1 mt-2.5">
        {c.unidades.map((u, i) => (
          <span key={i} className="text-[11px] font-bold rounded-full bg-white/20 backdrop-blur pl-1.5 pr-2.5 py-0.5 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full ring-1 ring-white/70" style={{ background: u.color || '#38bdf8' }} />{u.nombre}
          </span>
        ))}
      </div>
      <AvisoBloqueo s={c} oscuro />
      <div className="relative mt-3 flex items-end justify-between gap-2">
        <div className="leading-none">
          <span className="block text-xs text-white/70 line-through tabular-nums">{fmtCOP(c.regular)} por separado</span>
          <span className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl font-black tabular-nums">{fmtCOP(c.precio)}</span>
          </span>
          <span className="flex items-center gap-1 text-[11px] text-white/75 mt-1"><Clock size={11} /> {durTxt({ duracionMin: c.duracionMin })}</span>
        </div>
        <Cantidad s={c} c={q} onCambiar={onCambiar} claro />
      </div>
    </div>
  );
}

// Catálogo de servicios: recomendados primero (marcados por el dueño o los más pedidos),
// los que tienen foto en tarjetas grandes y el resto en filas.
export default function SelectorServicios({ servicios, combos = [], cantidades, onCambiar, conteo = {} }) {
  const [verPaquetes, setVerPaquetes] = useState(false);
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {combosLista.map((c, n) => <TarjetaCombo key={c.id} c={c} n={n} q={cantidades[c.id] || 0} onCambiar={onCambiar} />)}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">Un combo cuesta menos que pedir esos servicios por separado.</p>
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
