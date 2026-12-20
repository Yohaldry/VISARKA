// Productos del establecimiento en su link de reservas: el cliente los pide, paga a sus cuentas
// y sube el comprobante. El establecimiento aprueba en Existencia → Ventas y el cliente pasa a recogerlos.
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ShoppingBag, Plus, Minus, X, Check, Copy, ImagePlus, Loader2, PackageCheck, Hourglass, CheckCircle2, XCircle, Ban, Store, ChevronRight,
} from 'lucide-react';
import { dbCliente as db } from '../../components/firebase';
import { fmtDinero, monedaDePais, numeroWhatsApp } from '../../components/ubicacion/moneda';
import { lineasMetodo, metodoDe, metodosDelNegocio } from '../metodosPago';
import { comprimirFoto } from '../../clientes/solicitudesRol';
import { codigoPedido, crearPedido, escucharTiendaPublica, leerPedido } from './datosExistencia';
import { correoPedidoNegocio } from '../../components/correos';

const CLAVE = (estId) => `vk_pedidos_${estId}`;
const misIds = (estId) => { try { return JSON.parse(localStorage.getItem(CLAVE(estId)) || '[]'); } catch { return []; } };
const guardarId = (estId, id) => { try { localStorage.setItem(CLAVE(estId), JSON.stringify([id, ...misIds(estId)].slice(0, 10))); } catch { /* sin almacenamiento */ } };

const ESTADO_CLIENTE = {
  pendiente: { texto: 'Revisando tu pago', Icono: Hourglass, color: 'bg-amber-50 text-amber-800 ring-amber-200' },
  aprobado: { texto: 'Aprobado · pasa a recogerlo', Icono: CheckCircle2, color: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  entregado: { texto: 'Entregado', Icono: PackageCheck, color: 'bg-sky-50 text-sky-800 ring-sky-200' },
  rechazado: { texto: 'Pago rechazado', Icono: XCircle, color: 'bg-rose-50 text-rose-800 ring-rose-200' },
  cancelado: { texto: 'Cancelado', Icono: Ban, color: 'bg-slate-100 text-slate-700 ring-slate-200' },
};

export default function TiendaLink({ est, estId, sesion }) {
  const [productos, setProductos] = useState([]);
  const [carrito, setCarrito] = useState({});
  const [pagar, setPagar] = useState(false);
  const [mios, setMios] = useState([]);
  const [recarga, setRecarga] = useState(0);
  const moneda = monedaDePais(est?.pais);
  const fmt = (n) => fmtDinero(n, moneda);

  useEffect(() => (estId ? escucharTiendaPublica(db, estId, setProductos, () => setProductos([])) : undefined), [estId]);
  // Pedidos hechos desde este teléfono: se ve en qué va cada uno.
  useEffect(() => {
    let vivo = true;
    Promise.all(misIds(estId).slice(0, 5).map((id) => leerPedido(db, id).catch(() => null)))
      .then((l) => vivo && setMios(l.filter(Boolean)));
    return () => { vivo = false; };
  }, [estId, recarga]);

  const disponibles = productos.filter((p) => p.stock == null || Number(p.stock) > 0);
  const lista = [...disponibles, ...productos.filter((p) => !disponibles.includes(p))];
  const items = useMemo(() => productos.filter((p) => carrito[p.id] > 0).map((p) => ({ ...p, cantidad: carrito[p.id] })), [productos, carrito]);
  const total = items.reduce((s, i) => s + (Number(i.precio) || 0) * i.cantidad, 0);
  const unidades = items.reduce((s, i) => s + i.cantidad, 0);
  const poner = (p, n) => setCarrito((c) => ({ ...c, [p.id]: Math.max(0, Math.min(n, p.stock == null ? 99 : Number(p.stock))) }));

  if (!productos.length && !mios.length) return null;
  return (
    <section className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-[2rem] shadow-xl p-4 sm:p-5 space-y-3">
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600 flex items-center gap-1"><ShoppingBag size={13} /> Tienda</p>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">Productos de {est.nombre}</h2>
          <p className="text-xs text-slate-500">Pídelos y págalos aquí; los recoges cuando vengas.</p>
        </div>
      </div>

      {mios.length > 0 && (
        <div className="space-y-1.5">
          {mios.map((p) => {
            const e = ESTADO_CLIENTE[p.estado] || ESTADO_CLIENTE.pendiente;
            return (
              <div key={p.id} className={`rounded-2xl ring-1 px-3 py-2 flex items-center gap-2.5 ${e.color}`}>
                <e.Icono size={17} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black">Pedido #{codigoPedido(p.id)} · {e.texto}</p>
                  <p className="text-[11px] opacity-80 truncate">{(p.items || []).map((x) => `${x.cantidad}× ${x.nombre}`).join(', ')} · {fmt(p.total)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {productos.length > 0 && (
        <div className="-mx-4 sm:mx-0 px-4 sm:px-0 flex sm:grid sm:grid-cols-3 gap-2.5 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] pb-1">
          {lista.map((p, i) => {
            const n = carrito[p.id] || 0;
            const agotado = p.stock != null && Number(p.stock) <= 0;
            return (
              <div key={p.id} className={`vk-aparecer snap-start shrink-0 w-40 sm:w-auto rounded-3xl ring-1 overflow-hidden bg-white transition-all duration-300 ${n ? 'ring-2 ring-blue-500 shadow-lg shadow-blue-500/15 -translate-y-0.5' : 'ring-slate-200'} ${agotado ? 'opacity-60' : ''}`} style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                <div className="relative aspect-square bg-gradient-to-br from-sky-50 to-blue-100">
                  {p.foto ? <img src={p.foto} alt={p.nombre} loading="lazy" className="w-full h-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-blue-300"><ShoppingBag size={34} /></span>}
                  {agotado && <span className="absolute top-2 left-2 text-[10px] font-black bg-slate-900/80 text-white rounded-full px-2 py-0.5">Agotado</span>}
                  {!agotado && p.stock != null && Number(p.stock) <= 3 && <span className="absolute top-2 left-2 text-[10px] font-black bg-amber-400 text-amber-950 rounded-full px-2 py-0.5">Quedan {p.stock}</span>}
                </div>
                <div className="p-2.5">
                  <p className="text-sm font-extrabold text-slate-900 leading-tight line-clamp-2 min-h-[2.5em]">{p.nombre}</p>
                  <p className="text-base font-black text-blue-700 mt-0.5">{fmt(p.precio)}</p>
                  {agotado ? null : n ? (
                    <div className="mt-2 flex items-center justify-between bg-vk rounded-full text-white">
                      <button type="button" onClick={() => poner(p, n - 1)} aria-label="Menos" className="w-9 h-9 flex items-center justify-center cursor-pointer"><Minus size={15} /></button>
                      <span className="font-black tabular-nums">{n}</span>
                      <button type="button" onClick={() => poner(p, n + 1)} aria-label="Más" className="w-9 h-9 flex items-center justify-center cursor-pointer"><Plus size={15} /></button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => poner(p, 1)} className="vk-presion mt-2 w-full rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-200 py-2 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"><Plus size={14} /> Agregar</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {unidades > 0 && (
        <button type="button" onClick={() => setPagar(true)} className="vk-aparecer vk-presion sticky bottom-3 z-20 w-full rounded-full bg-slate-900 text-white pl-2 pr-4 py-2 flex items-center gap-3 shadow-2xl shadow-slate-900/30 cursor-pointer">
          <span className="w-10 h-10 rounded-full bg-vk flex items-center justify-center font-black relative"><ShoppingBag size={18} /><span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-rose-500 text-[10px] font-black flex items-center justify-center">{unidades}</span></span>
          <span className="flex-1 text-left"><span className="block text-[11px] text-slate-300 font-bold">Tu pedido</span><span className="block font-black tabular-nums">{fmt(total)}</span></span>
          <span className="text-sm font-extrabold flex items-center gap-1">Pagar <ChevronRight size={16} /></span>
        </button>
      )}

      {pagar && createPortal(
        <ModalPago est={est} estId={estId} sesion={sesion} items={items} total={total} fmt={fmt}
          onCerrar={() => setPagar(false)}
          onListo={(id) => { guardarId(estId, id); setCarrito({}); setRecarga((n) => n + 1); }} />,
        document.body,
      )}
    </section>
  );
}

function ModalPago({ est, estId, sesion, items, total, fmt, onCerrar, onListo }) {
  const perfil = sesion?.perfil || {};
  const [nombre, setNombre] = useState([perfil.nombre, perfil.apellido].filter(Boolean).join(' '));
  const [telefono, setTelefono] = useState(String(perfil.telefono || '').replace(/\D/g, ''));
  const [metodoSel, setMetodoSel] = useState(-1);
  const [comprobante, setComprobante] = useState('');
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [copiado, setCopiado] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState(null);
  const metodos = metodosDelNegocio(est);
  const elegirFoto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setCargandoFoto(true);
    try { setComprobante(await comprimirFoto(f, 1000, 0.6)); setError(''); } catch (err) { console.error(err); } finally { setCargandoFoto(false); }
  };
  const copiar = (t, k) => { navigator.clipboard?.writeText(String(t)).then(() => { setCopiado(k); setTimeout(() => setCopiado(''), 1500); }).catch(() => {}); };
  const enviar = async () => {
    if (nombre.trim().length < 2) { setError('Escribe tu nombre.'); return; }
    if (telefono.length < 7) { setError('Escribe tu celular.'); return; }
    if (metodoSel < 0) { setError('Toca «Pagué aquí» en la cuenta a la que le pagaste.'); return; }
    if (!comprobante) { setError('Sube la foto del comprobante.'); return; }
    setEnviando(true); setError('');
    try {
      const m = metodos[metodoSel];
      const r = await crearPedido(db, {
        establecimientoId: estId, establecimientoNombre: est.nombre, cliente: { nombre: nombre.trim(), telefono },
        items: items.map((i) => ({ marketplaceId: i.id, existenciaId: i.existenciaId || '', nombre: i.nombre, precio: i.precio, cantidad: i.cantidad, foto: i.foto })),
        metodo: metodoDe(est.pais, m.tipo)?.nombre || m.tipo, comprobante,
      });
      correoPedidoNegocio({ cliente: { nombre: nombre.trim(), telefono }, items, metodo: metodoDe(est.pais, m.tipo)?.nombre || m.tipo }, { email: est.email || est.correo, nombre: est.nombre });
      setHecho(r);
      onListo(r.id);
    } catch (e) { console.error(e); setError('No se pudo enviar el pedido. Revisa tu conexión e intenta de nuevo.'); } finally { setEnviando(false); }
  };

  return (
    <div className="vk-capa fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label="Pagar pedido" className="w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        {hecho ? (
          <div className="p-6 text-center space-y-3">
            <span className="vk-aparecer mx-auto w-20 h-20 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center shadow-xl shadow-emerald-500/30"><Check size={40} strokeWidth={3} /></span>
            <p className="text-xl font-black text-slate-900">¡Pedido enviado!</p>
            <p className="text-sm text-slate-600">Pedido <b>#{codigoPedido(hecho.id)}</b> por <b>{fmt(hecho.total)}</b>. {est.nombre} revisará tu comprobante y te lo deja apartado: pasa a recogerlo cuando quieras.</p>
            <p className="text-xs text-slate-500">Desde este link puedes ver en qué va tu pedido.</p>
            {(est.whatsapp || est.telefono) && <a href={`https://wa.me/${numeroWhatsApp(est.whatsapp || est.telefono, est.pais)}?text=${encodeURIComponent(`Hola, hice el pedido #${codigoPedido(hecho.id)} por ${fmt(hecho.total)} desde el link de reservas.`)}`} target="_blank" rel="noreferrer" className="vk-presion block w-full rounded-full bg-emerald-500 text-white font-extrabold py-3">Avisar por WhatsApp</a>}
            <button type="button" onClick={onCerrar} className="vk-presion w-full rounded-full bg-slate-100 text-slate-700 font-extrabold py-3 cursor-pointer">Listo</button>
          </div>
        ) : (
          <>
            <div className="bg-vk-intenso text-white px-5 pt-5 pb-4 relative">
              <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={17} /></button>
              <p className="text-xs font-bold text-sky-100 flex items-center gap-1"><Store size={13} /> {est.nombre}</p>
              <p className="text-2xl font-black mt-0.5">{fmt(total)}</p>
              <p className="text-xs text-sky-100/90 truncate">{items.map((i) => `${i.cantidad}× ${i.nombre}`).join(', ')}</p>
            </div>
            <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-2">
                <label className="block col-span-2 sm:col-span-1"><span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Tu nombre</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2.5 text-[16px] sm:text-sm outline-none" /></label>
                <label className="block col-span-2 sm:col-span-1"><span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Celular</span><input inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value.replace(/\D/g, '').slice(0, 15))} className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2.5 text-[16px] sm:text-sm outline-none" /></label>
              </div>
              {!metodos.length ? (
                <p className="text-sm font-bold text-amber-900 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">{est.nombre} aún no tiene cuentas para pagos en línea. Escríbele por WhatsApp para tu pedido.</p>
              ) : (
                <>
                  <p className="text-xs font-bold text-slate-600">1. Paga {fmt(total)} a una de estas cuentas</p>
                  <div className="grid gap-2">
                    {metodos.map((m, n) => {
                      const def = metodoDe(est.pais, m.tipo);
                      const sel = metodoSel === n;
                      return (
                        <div key={n} className={`rounded-2xl ring-1 p-2.5 transition-all ${sel ? 'ring-2 ring-emerald-500 bg-emerald-50/60' : 'ring-slate-200 bg-slate-50'}`}>
                          <button type="button" onClick={() => { setMetodoSel(n); setError(''); }} className="w-full flex items-center justify-between gap-2 text-left cursor-pointer">
                            <span className="text-sm font-black text-slate-900">{def?.nombre || m.tipo}</span>
                            <span className={`text-[11px] font-extrabold rounded-full px-2 py-0.5 ${sel ? 'bg-emerald-600 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>{sel ? '✓ Pagué aquí' : 'Pagué aquí'}</span>
                          </button>
                          <div className="mt-1.5 space-y-0.5">{lineasMetodo(m, est.pais).map((l) => <p key={l} className="text-xs text-slate-700 break-words">{l}</p>)}</div>
                          <button type="button" onClick={() => copiar(m.dato, `m${n}`)} className="mt-1.5 text-[11px] font-extrabold text-blue-700 inline-flex items-center gap-1 cursor-pointer"><Copy size={12} /> {copiado === `m${n}` ? '¡Copiado!' : 'Copiar'}</button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs font-bold text-slate-600">2. Sube la foto del comprobante</p>
                  <label className={`relative flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 cursor-pointer ${comprobante ? 'border-emerald-300 bg-emerald-50/50' : 'border-blue-200 bg-blue-50/40'}`}>
                    {comprobante ? <img src={comprobante} alt="Comprobante" className="h-28 rounded-xl object-contain" /> : <span className="text-sm font-extrabold text-blue-700 flex items-center gap-1.5">{cargandoFoto ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={17} />} Subir comprobante</span>}
                    <input type="file" accept="image/*" onChange={elegirFoto} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Subir comprobante de pago" />
                  </label>
                </>
              )}
              {error && <p className="text-sm font-bold text-rose-600">{error}</p>}
            </div>
            {metodos.length > 0 && (
              <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-100">
                <button type="button" onClick={enviar} disabled={enviando} className="vk-presion w-full rounded-full bg-vk text-white font-extrabold py-3.5 flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 cursor-pointer disabled:opacity-60">
                  {enviando ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} strokeWidth={3} />} Enviar comprobante y pedir
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
