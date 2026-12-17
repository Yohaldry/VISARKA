import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, Clock, Edit2, Home, Minus, Percent, Phone, Mail, Plus, Scissors, Search, Trash2, User, X } from 'lucide-react';
import { colorDeServicio } from './agendaBarberia/utilAgenda';

const precioDe = (s) => Number(String(s?.precio ?? s?.total ?? 0).replace(/[^0-9.]/g, '')) || 0;
const dinero = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;

// "Corte x2 + Barba" → [{ nombre: 'Corte', cantidad: 2 }, { nombre: 'Barba', cantidad: 1 }]
function partesDeServicio(texto) {
  return String(texto || '')
    .split(/\s*\+\s*|\s*,\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^(.*?)\s*[x×]\s*(\d+)$/i);
      return m ? { nombre: m[1].trim(), cantidad: Number(m[2]) || 1 } : { nombre: p, cantidad: 1 };
    });
}

// Texto agrupado para guardar: "Corte x2 + Barba".
function textoDeSeleccion(sel = []) {
  const orden = [];
  const cuenta = {};
  sel.forEach((s) => {
    const n = s.nombre || s.servicio || 'Servicio';
    if (!(n in cuenta)) { orden.push(n); cuenta[n] = 0; }
    cuenta[n] += 1;
  });
  return orden.map((n) => (cuenta[n] > 1 ? `${n} x${cuenta[n]}` : n)).join(' + ');
}

function useEscape(fn) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') fn?.(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [fn]);
}

const campo = 'w-full rounded-2xl bg-slate-50 ring-1 ring-slate-200 focus:bg-white focus:ring-2 focus:ring-violet-400/70 px-3.5 py-2.5 text-[16px] sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition';
const etiqueta = 'block text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-500 mb-1.5';

// Animación de guardado: anillo que se expande, palomita que se dibuja y chispas.
function Guardado({ texto = '¡Registrado!' }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-white/90 backdrop-blur-sm rp-fundido">
      <div className="relative grid place-items-center">
        <span className="absolute w-28 h-28 rounded-full rp-onda bg-gradient-to-br from-cyan-400/40 to-violet-500/40" />
        <span className="absolute w-28 h-28 rounded-full rp-onda [animation-delay:120ms] ring-2 ring-cyan-300/60" />
        {Array.from({ length: 10 }).map((_, i) => (
          <i key={i} className="rp-chispa absolute w-2 h-2 rounded-full" style={{ '--a': `${i * 36}deg`, background: ['#22d3ee', '#a78bfa', '#f472b6', '#34d399', '#fbbf24'][i % 5] }} />
        ))}
        <div className="relative w-20 h-20 rounded-full grid place-items-center bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 shadow-[0_0_40px_rgba(34,211,238,.6)] rp-pop">
          <svg viewBox="0 0 24 24" className="w-10 h-10" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="rp-trazo" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <p className="absolute top-full mt-5 whitespace-nowrap text-lg font-black text-slate-900 rp-sube">{texto}</p>
      </div>
    </div>
  );
}

// Hoja oscura para registrar un servicio del profesional (Finanzas).
export function HojaRegistroPro({
  valor, cambiar, catalogo = [], moneda = 'COP', ganancia = 0,
  onPorcentaje, onNuevoInterno, onGuardar, onCerrar, guardando, ok, children,
}) {
  const [buscar, setBuscar] = useState('');
  const [masInfo, setMasInfo] = useState(Boolean(valor.clienteTelefono || valor.clienteEmail));
  useEscape(ok ? null : onCerrar);
  const sel = useMemo(() => valor.serviciosSeleccionados || [], [valor.serviciosSeleccionados]);
  const cantidadDe = (s) => sel.filter((x) => x.id === s.id).length;
  const visibles = catalogo.filter((s) => !buscar.trim() || String(s.nombre || s.servicio || '').toLowerCase().includes(buscar.trim().toLowerCase()));

  const aplicar = (lista) => cambiar({
    serviciosSeleccionados: lista,
    servicio: textoDeSeleccion(lista),
    total: lista.length ? lista.reduce((a, s) => a + precioDe(s), 0) : '',
  });
  const sumar = (s, d) => {
    if (d > 0) return aplicar([...sel, s]);
    const i = sel.map((x) => x.id).lastIndexOf(s.id);
    if (i >= 0) aplicar(sel.filter((_, j) => j !== i));
  };
  const grupos = useMemo(() => {
    const m = new Map();
    sel.forEach((s) => { const g = m.get(s.id) || { s, n: 0 }; g.n += 1; m.set(s.id, g); });
    return [...m.values()];
  }, [sel]);
  const total = Number(valor.total) || 0;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm rp-fundido" onMouseDown={(e) => { if (e.target === e.currentTarget && !ok) onCerrar?.(); }}>
      <form
        onSubmit={onGuardar}
        role="dialog"
        aria-modal="true"
        aria-label="Registrar servicio"
        className="relative w-full sm:max-w-lg max-h-[94dvh] flex flex-col overflow-hidden rounded-t-[2rem] sm:rounded-[2rem] bg-white text-slate-900 shadow-[0_40px_90px_-20px_rgba(124,58,237,.35)] ring-1 ring-violet-100 rp-entra"
      >
        {/* Cabecera */}
        <div className="relative px-5 pt-5 pb-4 overflow-hidden shrink-0">
          <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_0%_0%,rgba(196,181,253,.75),transparent_55%),radial-gradient(90%_120%_at_100%_0%,rgba(165,243,252,.8),transparent_60%),radial-gradient(80%_90%_at_60%_120%,rgba(251,207,232,.7),transparent_60%)]" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black tracking-[0.25em] text-violet-600">FINANZAS · NUEVO REGISTRO</p>
              <h3 className="mt-1 text-[22px] leading-tight font-black text-slate-900">Registrar servicio</h3>
            </div>
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-10 h-10 shrink-0 rounded-2xl bg-white/80 hover:bg-white ring-1 ring-white text-slate-600 shadow-sm grid place-items-center cursor-pointer"><X size={18} /></button>
          </div>
          <div className="relative mt-3 grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 rounded-2xl bg-white/80 ring-1 ring-white shadow-sm px-3 py-2">
              <Calendar size={15} className="text-violet-600 shrink-0" />
              <input type="date" aria-label="Fecha" value={valor.fecha || ''} onChange={(e) => cambiar({ fecha: e.target.value }, true)} className="min-w-0 w-full bg-transparent text-[15px] font-bold outline-none text-slate-900" />
            </label>
            <label className="flex items-center gap-2 rounded-2xl bg-white/80 ring-1 ring-white shadow-sm px-3 py-2">
              <Clock size={15} className="text-violet-600 shrink-0" />
              <input type="time" aria-label="Hora" value={valor.hora || ''} onChange={(e) => cambiar({ hora: e.target.value }, true)} className="min-w-0 w-full bg-transparent text-[15px] font-bold outline-none text-slate-900" />
            </label>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-5">
          {/* Cliente */}
          <section>
            <label className={etiqueta} htmlFor="rp-cliente">Nombre del cliente</label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="rp-cliente" required value={valor.cliente} onChange={(e) => cambiar({ cliente: e.target.value })} placeholder="Ej. Carlos Pérez" className={`${campo} pl-10`} />
            </div>
            <button type="button" onClick={() => setMasInfo((v) => !v)} aria-expanded={masInfo} className="vk-presion mt-2 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-violet-700 bg-violet-50 ring-1 ring-violet-200 px-3 py-1.5 rounded-full cursor-pointer">
              <Plus size={12} className={`transition-transform duration-300 ${masInfo ? 'rotate-45' : ''}`} /> Más info
            </button>
            <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${masInfo ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="overflow-hidden">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  <input type="tel" inputMode="tel" aria-label="Teléfono del cliente" value={valor.clienteTelefono || ''} onChange={(e) => cambiar({ clienteTelefono: e.target.value })} placeholder="Teléfono del cliente" tabIndex={masInfo ? 0 : -1} className={campo} />
                  <input type="email" aria-label="Correo del cliente" value={valor.clienteEmail || ''} onChange={(e) => cambiar({ clienteEmail: e.target.value })} placeholder="Correo del cliente" tabIndex={masInfo ? 0 : -1} className={campo} />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">Con teléfono o correo, el cliente queda en tu sección Clientes.</p>
              </div>
            </div>
          </section>

          {/* Servicios */}
          <section>
            <div className="flex items-center justify-between mb-1.5">
              <span className={etiqueta + ' mb-0'}>Servicios internos</span>
              <button type="button" onClick={onNuevoInterno} className="vk-presion inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200 px-2.5 py-1 rounded-full cursor-pointer"><Plus size={12} /> Nuevo</button>
            </div>
            {catalogo.length > 5 && (
              <div className="relative mb-2">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar servicio" aria-label="Buscar servicio" className={`${campo} pl-10 py-2`} />
              </div>
            )}
            {catalogo.length ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visibles.map((s) => {
                  const c = s.color && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : colorDeServicio(s.nombre || s.servicio);
                  const n = cantidadDe(s);
                  const nombre = s.nombre || s.servicio;
                  return (
                    <div key={s.id} className={`relative rounded-2xl p-2.5 pl-3.5 overflow-hidden transition-all duration-200 ${n ? 'ring-2 scale-[1.02]' : 'ring-1 ring-slate-200'} bg-white`} style={{ background: `linear-gradient(140deg, ${c}26, ${c}08 60%, #fff)`, ...(n ? { '--tw-ring-color': c, boxShadow: `0 10px 30px -12px ${c}` } : {}) }}>
                      <span className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: c }} />
                      {n > 0 && <span key={n} className="vk-pop absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full text-[11px] font-black text-white items-center justify-center" style={{ background: c }}>×{n}</span>}
                      <p className="text-[13px] font-extrabold leading-tight pr-7 line-clamp-2 text-slate-900">{nombre}</p>
                      <p className="mt-1 text-[13px] font-black tabular-nums text-slate-700">{dinero(precioDe(s))}</p>
                      <div className="mt-2 flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => sumar(s, -1)} disabled={!n} aria-label={`Quitar ${nombre}`} className="vk-presion w-7 h-7 rounded-full grid place-items-center bg-white ring-1 ring-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"><Minus size={13} /></button>
                        <span className="w-4 text-center text-[13px] font-black tabular-nums text-slate-900">{n}</span>
                        <button type="button" onClick={() => sumar(s, 1)} aria-label={`Añadir ${nombre}`} className="vk-presion w-7 h-7 rounded-full grid place-items-center text-white cursor-pointer shadow-lg" style={{ background: c }}><Plus size={14} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <button type="button" onClick={onNuevoInterno} className="w-full rounded-2xl border border-dashed border-slate-300 py-5 text-center text-[13px] text-slate-500 cursor-pointer hover:bg-slate-50">Aún no tienes servicios internos · toca para crear uno</button>
            )}
            {grupos.length > 0 && (
              <div className="mt-3 rounded-2xl bg-slate-50 ring-1 ring-slate-200 divide-y divide-slate-200/70">
                {grupos.map(({ s, n }) => {
                  const c = s.color && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : colorDeServicio(s.nombre || s.servicio);
                  return (
                    <div key={s.id} className="vk-aparecer flex items-center gap-2.5 px-3 py-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
                      <span className="flex-1 min-w-0 truncate text-[13px] font-bold text-slate-800">{s.nombre || s.servicio}{n > 1 && <b className="ml-1" style={{ color: c }}>×{n}</b>}</span>
                      <span className="text-[13px] font-black tabular-nums text-slate-900">{dinero(precioDe(s) * n)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Valores */}
          <section className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={etiqueta} htmlFor="rp-total">Total ({moneda})</label>
              <input id="rp-total" type="number" inputMode="numeric" required value={valor.total} onChange={(e) => cambiar({ total: e.target.value })} placeholder="Ej. 45000" className={`${campo} font-black text-violet-700`} />
            </div>
            <div>
              <span className={etiqueta}>% profesional</span>
              <button type="button" onClick={onPorcentaje} className={`${campo} text-left font-black flex items-center gap-1.5 cursor-pointer`}><Percent size={14} className="text-violet-500" />{valor.porcentajeBarberForm || 0}%</button>
            </div>
          </section>
          <div className="rounded-2xl p-3.5 bg-gradient-to-r from-emerald-50 via-cyan-50 to-violet-50 ring-1 ring-emerald-200 flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-emerald-700">Tu ganancia</span>
            <span className="text-xl font-black tabular-nums text-emerald-600">{dinero(ganancia)} <small className="text-[11px] text-emerald-600/70">{moneda}</small></span>
          </div>
          {children}
        </div>

        {/* Pie */}
        <div className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-white/95">
          <div className="flex items-end justify-between mb-2.5">
            <div>
              <p className="text-[11px] font-bold text-slate-500">Total del servicio</p>
              <p className="text-[11px] text-slate-400">{sel.length ? `${sel.length} ${sel.length === 1 ? 'servicio' : 'servicios'}` : 'Valor manual'}</p>
            </div>
            <p key={total} className="vk-pop text-[26px] font-black tabular-nums bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 bg-clip-text text-transparent">{dinero(total)}</p>
          </div>
          <div className="flex gap-2.5">
            <button type="button" onClick={onCerrar} className="vk-presion flex-1 rounded-2xl bg-slate-100 ring-1 ring-slate-200 py-3 font-bold text-slate-700 cursor-pointer">Cancelar</button>
            <button type="submit" disabled={guardando || ok} className="vk-presion flex-[1.6] rounded-2xl py-3 font-black text-white bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 shadow-[0_12px_30px_-10px_rgba(168,85,247,.7)] disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-2">
              {guardando ? <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <Check size={18} />} {guardando ? 'Guardando…' : 'Guardar registro'}
            </button>
          </div>
        </div>

        {ok && <Guardado />}
      </form>
    </div>,
    document.body,
  );
}

// Color principal y lista de servicios de un movimiento.
function serviciosDeMovimiento(srv, catalogo) {
  const partes = partesDeServicio(srv.servicio);
  return (partes.length ? partes : [{ nombre: 'Servicio', cantidad: 1 }]).map((p) => ({ ...p, color: colorDeServicio(p.nombre, catalogo) }));
}

// Tarjeta pequeña y colorida de un movimiento.
export function TarjetaMovimiento({ srv, catalogo, estado, ganancia, total, enCurso, onAbrir, indice = 0 }) {
  const partes = serviciosDeMovimiento(srv, catalogo);
  const c = srv.esDomicilio ? '#6366f1' : partes[0].color;
  const c2 = partes[1]?.color || c;
  const nombre = srv.clienteNombre || srv.cliente || 'General';
  return (
    <button
      type="button"
      onClick={onAbrir}
      className="vk-aparecer vk-presion group relative text-left rounded-2xl overflow-hidden bg-white ring-1 ring-slate-200/80 shadow-sm hover:shadow-md p-3 pt-3.5 cursor-pointer"
      style={{ animationDelay: `${Math.min(indice, 10) * 35}ms` }}
    >
      <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${c}, ${c2})` }} />
      <span className="absolute -right-6 -top-6 w-20 h-20 rounded-full opacity-[0.12] group-hover:opacity-20 transition" style={{ background: c }} />
      <div className="relative flex items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tabular-nums text-slate-500"><Clock size={11} />{srv.hora || '--:--'}</span>
        <span className={`text-[9px] font-extrabold px-1.5 py-px rounded-full ${estado.clase}`}>{estado.texto}</span>
      </div>
      <p className="relative mt-1.5 text-[13px] font-black text-slate-900 truncate">{nombre}</p>
      <div className="relative mt-1 flex items-center gap-1 min-w-0">
        <span className="flex -space-x-1 shrink-0">{partes.slice(0, 3).map((p, i) => <span key={i} className="w-2.5 h-2.5 rounded-full ring-2 ring-white" style={{ background: p.color }} />)}</span>
        <p className="text-[11px] font-semibold text-slate-500 truncate">{srv.esDomicilio ? <Home size={10} className="inline -mt-0.5 mr-0.5" /> : null}{srv.servicio || 'Servicio'}</p>
      </div>
      <div className="relative mt-2 flex items-end justify-between gap-1">
        <p className={`text-[15px] font-black tabular-nums ${enCurso ? 'text-slate-400' : 'text-emerald-600'}`}>{enCurso ? '$0' : `+${dinero(ganancia)}`}</p>
        <p className="text-[10px] font-bold text-slate-400 tabular-nums">de {dinero(total)}</p>
      </div>
    </button>
  );
}

// Detalle completo de un movimiento, con el estilo de los registros manuales.
export function DetalleMovimiento({ srv, catalogo, estado, ganancia, total, onCerrar, onEditar, onEliminar }) {
  useEscape(onCerrar);
  const partes = serviciosDeMovimiento(srv, catalogo);
  const c = srv.esDomicilio ? '#6366f1' : partes[0].color;
  const c2 = partes[1]?.color || '#06b6d4';
  const pct = Number(srv.porcentajeValor || srv.comisionPorcentaje) || (total ? Math.round((ganancia / total) * 100) : 0);
  const fila = (Icono, k, v) => v ? (
    <div className="flex items-center gap-2.5 py-2">
      <span className="w-8 h-8 rounded-xl grid place-items-center bg-slate-100 text-slate-500 shrink-0"><Icono size={15} /></span>
      <span className="text-[12px] text-slate-500 w-20 shrink-0">{k}</span>
      <span className="text-[13px] font-bold text-slate-900 min-w-0 truncate">{v}</span>
    </div>
  ) : null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 backdrop-blur-sm rp-fundido" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div role="dialog" aria-modal="true" aria-label="Detalle del registro" className="relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] bg-white shadow-2xl rp-entra">
        <div className="relative px-5 pt-5 pb-6 text-white overflow-hidden" style={{ background: `linear-gradient(135deg, #0b1024 0%, ${c} 70%, ${c2} 130%)` }}>
          <span className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black tracking-[0.22em] text-white/70">{srv.esDomicilio ? 'DOMICILIO' : srv.esBarberia ? 'CITA DE LA BARBERÍA' : 'REGISTRO MANUAL'}</p>
              <h3 className="mt-1 text-[22px] font-black leading-tight truncate">{srv.clienteNombre || srv.cliente || 'General'}</h3>
              <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-white/15 ring-1 ring-white/20 rounded-full px-2.5 py-1"><Calendar size={12} />{srv.fecha || 'Sin fecha'} · {srv.hora || '--:--'}</span>
            </div>
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-10 h-10 shrink-0 rounded-2xl bg-white/15 ring-1 ring-white/20 grid place-items-center cursor-pointer"><X size={18} /></button>
          </div>
        </div>
        <div className="px-5 -mt-4 relative">
          <div className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-lg p-3 space-y-1.5">
            {partes.map((p, i) => (
              <div key={i} className="relative rounded-xl pl-3.5 pr-3 py-2 flex items-center justify-between gap-2 overflow-hidden" style={{ background: `${p.color}18` }}>
                <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: p.color }} />
                <span className="text-[13px] font-extrabold text-slate-900 truncate inline-flex items-center gap-1.5"><Scissors size={13} style={{ color: p.color }} />{p.nombre}</span>
                {p.cantidad > 1 && <span className="text-[11px] font-black text-white rounded-full px-2 py-0.5" style={{ background: p.color }}>×{p.cantidad}</span>}
              </div>
            ))}
          </div>
        </div>
        <div className="px-5 pt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 py-2.5"><p className="text-[10px] font-bold text-slate-500">Total</p><p className="text-[15px] font-black text-slate-900 tabular-nums">{dinero(total)}</p></div>
          <div className="rounded-2xl bg-violet-50 ring-1 ring-violet-200 py-2.5"><p className="text-[10px] font-bold text-violet-600">Tu %</p><p className="text-[15px] font-black text-violet-700 tabular-nums">{pct}%</p></div>
          <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 py-2.5"><p className="text-[10px] font-bold text-emerald-600">Ganancia</p><p className="text-[15px] font-black text-emerald-700 tabular-nums">+{dinero(ganancia)}</p></div>
        </div>
        <div className="px-5 pt-3 divide-y divide-slate-100">
          {fila(Check, 'Estado', <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${estado.clase}`}>{estado.texto}</span>)}
          {fila(Clock, 'Duración', srv.duracion ? `${srv.duracion} min` : null)}
          {fila(Phone, 'Teléfono', srv.clienteTelefono)}
          {fila(Mail, 'Correo', srv.clienteEmail)}
          {fila(Home, 'Barbería', srv.esBarberia ? srv.establecimientoNombre : null)}
        </div>
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex gap-2.5">
          {onEditar || onEliminar ? (
            <>
              {onEliminar && <button type="button" onClick={onEliminar} className="vk-presion flex-1 rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200 py-3 font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Trash2 size={16} /> Eliminar</button>}
              {onEditar && <button type="button" onClick={onEditar} className="vk-presion flex-[1.4] rounded-2xl text-white py-3 font-black inline-flex items-center justify-center gap-1.5 cursor-pointer" style={{ background: `linear-gradient(90deg, #0b1024, ${c})` }}><Edit2 size={16} /> Editar</button>}
            </>
          ) : (
            <p className="w-full text-center text-[12px] font-bold text-slate-500 py-2">{srv.esBarberia ? 'Registrado por la barbería: solo ella puede modificarlo.' : 'Este movimiento no se edita desde aquí.'}</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
