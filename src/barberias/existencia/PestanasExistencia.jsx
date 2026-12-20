// Pestañas de Existencia: insumos de cortesía, inventario (conteos), movimientos y ventas.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Coffee, Plus, Check, Loader2, ClipboardCheck, History, ShoppingCart, ReceiptText, CheckCircle2, XCircle, PackageCheck, Ban,
  ChevronDown, Search, Phone, Receipt, Sparkles, X,
} from 'lucide-react';
import { db as dbPanel } from '../../components/firebase';
import { numeroWhatsApp } from '../../components/ubicacion/moneda';
import { Boton, Modal, Vacio, claseInput } from '../ui';
import { pesos } from '../utilBarberia';
import {
  ESTADOS_PEDIDO, TIPOS_MOVIMIENTO, cambiarEstadoPedido, codigoPedido, guardarConteo, leerComprobantePedido, marcarCortesia, num,
} from './datosExistencia';

const fechaHora = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};
const mes = () => new Date().toISOString().slice(0, 7);

// ---------- Insumos de cortesía ----------
export function PestanaCortesia({ productos, movimientos, onAviso, onNuevo }) {
  const [eligiendo, setEligiendo] = useState(false);
  const cortesia = productos.filter((p) => p.cortesia);
  const usoMes = useMemo(() => {
    const m = new Map();
    movimientos.filter((x) => x.tipo === 'cortesia' && String(x.creadoEn || '').startsWith(mes())).forEach((x) => m.set(x.productoId, (m.get(x.productoId) || 0) + Math.abs(x.cantidad)));
    return m;
  }, [movimientos]);
  const costoMes = cortesia.reduce((s, p) => s + (usoMes.get(p.id) || 0) * (Number(p.costo) || 0), 0);
  const quitar = async (p) => { try { await marcarCortesia(dbPanel, p, false); onAviso?.('Quitado de cortesía'); } catch (e) { console.error(e); } };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pink-500 via-rose-500 to-orange-400 text-white p-4 sm:p-5 shadow-lg shadow-rose-500/25">
        <Coffee size={110} className="absolute -right-5 -bottom-6 opacity-15 rotate-12" />
        <p className="text-xs font-extrabold uppercase tracking-wider text-white/80">Insumos de cortesía</p>
        <p className="text-lg sm:text-xl font-black mt-1 max-w-md leading-snug">Lo que regalas en cada servicio: bebidas, gel, toallas…</p>
        <p className="text-xs text-white/90 mt-1 max-w-md">Al finalizar un servicio eliges cuáles usaste. No se le cobran al cliente y se descuentan solos del stock.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <span className="bg-white/20 ring-1 ring-white/30 rounded-full px-3 py-1 text-xs font-extrabold">{cortesia.length} insumos</span>
          <span className="bg-white/20 ring-1 ring-white/30 rounded-full px-3 py-1 text-xs font-extrabold">Este mes: {pesos(costoMes)} en cortesías</span>
        </div>
      </div>
      <div className="flex justify-end"><Boton onClick={() => setEligiendo(true)} disabled={!productos.length}><Plus size={16} /> Pasar productos a cortesía</Boton></div>
      {!cortesia.length ? (
        <Vacio Icono={Coffee} titulo="Aún no tienes insumos de cortesía" texto={productos.length ? 'Pasa aquí productos de tu existencia para elegirlos al finalizar los servicios.' : 'Primero agrega productos a tu existencia.'}
          accion={productos.length ? <Boton onClick={() => setEligiendo(true)}><Plus size={16} /> Elegir productos</Boton> : <Boton onClick={onNuevo}><Plus size={16} /> Nuevo producto</Boton>} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {cortesia.map((p, i) => (
            <div key={p.id} className="vk-aparecer bg-white ring-1 ring-pink-100 rounded-2xl p-3 flex items-center gap-3 shadow-sm" style={{ animationDelay: `${i * 40}ms` }}>
              <span className="w-12 h-12 rounded-xl overflow-hidden bg-pink-50 text-pink-600 flex items-center justify-center shrink-0 font-black">{p.foto ? <img src={p.foto} alt="" className="w-full h-full object-cover" /> : <Coffee size={20} />}</span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-slate-900 truncate">{p.nombre}</p>
                <p className="text-[11px] text-slate-500">Stock <b className={(Number(p.stock) || 0) <= (Number(p.stockMinimo) || 0) ? 'text-amber-600' : 'text-slate-700'}>{p.stock || 0}</b> · Usados este mes <b className="text-slate-700">{usoMes.get(p.id) || 0}</b></p>
              </div>
              <button type="button" onClick={() => quitar(p)} aria-label="Quitar de cortesía" className="vk-presion w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"><X size={15} /></button>
            </div>
          ))}
        </div>
      )}
      {eligiendo && <ElegirCortesia productos={productos} onCerrar={() => setEligiendo(false)} onAviso={onAviso} />}
    </div>
  );
}

function ElegirCortesia({ productos, onCerrar, onAviso }) {
  const [sel, setSel] = useState(() => new Set(productos.filter((p) => p.cortesia).map((p) => p.id)));
  const [buscar, setBuscar] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const t = buscar.trim().toLowerCase();
  const vista = productos.filter((p) => !t || p.nombre.toLowerCase().includes(t));
  const guardar = async () => {
    setOcupado(true);
    try {
      await Promise.all(productos.filter((p) => !!p.cortesia !== sel.has(p.id)).map((p) => marcarCortesia(dbPanel, p, sel.has(p.id))));
      onAviso?.('Insumos de cortesía actualizados');
      onCerrar();
    } catch (e) { console.error(e); onAviso?.('No se pudo guardar'); } finally { setOcupado(false); }
  };
  return (
    <Modal titulo="Insumos de cortesía" subtitulo="Marca los productos que regalas en tus servicios" onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" className="flex-1" onClick={onCerrar}>Cancelar</Boton><Boton className="flex-[2]" onClick={guardar} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar ({sel.size})</Boton></div>}>
      <div className="space-y-2.5">
        <label className="relative block"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar" className={`${claseInput} pl-9`} /></label>
        {vista.map((p) => {
          const on = sel.has(p.id);
          return (
            <button key={p.id} type="button" onClick={() => setSel((s) => { const n = new Set(s); if (on) n.delete(p.id); else n.add(p.id); return n; })}
              className={`vk-presion w-full flex items-center gap-3 rounded-2xl p-2.5 ring-1 text-left cursor-pointer transition-all ${on ? 'bg-pink-50 ring-pink-300' : 'bg-white ring-slate-200'}`}>
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all ${on ? 'bg-pink-500 text-white scale-110' : 'ring-2 ring-slate-300'}`}>{on && <Check size={14} strokeWidth={3} />}</span>
              <span className="flex-1 min-w-0"><span className="block text-sm font-extrabold text-slate-900 truncate">{p.nombre}</span><span className="block text-[11px] text-slate-500">{p.categoria || 'General'} · stock {p.stock || 0}</span></span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

// ---------- Inventario: conteo físico ----------
export function PestanaInventario({ uid, productos, conteos, onAviso }) {
  const [contando, setContando] = useState(false);
  const [abierto, setAbierto] = useState('');
  const ultimo = conteos[0];
  const diasDesde = ultimo ? Math.floor((Date.now() - new Date(ultimo.creadoEn).getTime()) / 86400000) : null;

  if (contando) return <Conteo uid={uid} productos={productos} onCerrar={() => setContando(false)} onAviso={onAviso} />;
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl bg-vk-intenso text-white p-4 sm:p-5 shadow-lg shadow-blue-800/20">
        <ClipboardCheck size={110} className="absolute -right-5 -bottom-6 opacity-10 -rotate-6" />
        <p className="text-xs font-extrabold uppercase tracking-wider text-sky-100">Inventario</p>
        <p className="text-lg sm:text-xl font-black mt-1 max-w-md leading-snug">Cuenta tus productos y verifica que todo cuadre</p>
        <p className="text-xs text-sky-100/90 mt-1 max-w-md">Hazlo cada mes o cuando quieras. Si algo no cuadra, el stock se ajusta y queda registrado como movimiento.</p>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <button type="button" onClick={() => setContando(true)} disabled={!productos.length} className="vk-presion bg-white text-blue-800 font-extrabold text-sm px-4 py-2.5 rounded-full flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"><ClipboardCheck size={16} /> Hacer inventario</button>
          <span className="text-xs font-bold text-sky-100">{ultimo ? `Último: hace ${diasDesde === 0 ? 'menos de un día' : `${diasDesde} día${diasDesde === 1 ? '' : 's'}`}` : 'Aún no has hecho ninguno'}</span>
        </div>
        {diasDesde != null && diasDesde >= 30 && <p className="mt-2 inline-block text-[11px] font-extrabold bg-amber-400 text-amber-950 rounded-full px-2.5 py-1">Ya toca el inventario del mes</p>}
      </div>
      {!conteos.length ? <p className="text-sm text-slate-500 text-center py-6">Tus inventarios aparecerán aquí.</p> : (
        <div className="space-y-2">
          {conteos.map((c, i) => {
            const difs = (c.items || []).filter((x) => x.diferencia);
            const ok = !difs.length;
            return (
              <div key={c.id} className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-2xl shadow-sm overflow-hidden" style={{ animationDelay: `${i * 40}ms` }}>
                <button type="button" onClick={() => setAbierto(abierto === c.id ? '' : c.id)} className="w-full flex items-center gap-3 p-3 text-left cursor-pointer">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${ok ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>{ok ? <CheckCircle2 size={19} /> : <ClipboardCheck size={19} />}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-extrabold text-slate-900">{fechaHora(c.creadoEn)}</span>
                    <span className="block text-[11px] text-slate-500">{c.productos} productos · {ok ? 'Todo cuadró' : `${c.faltantes || 0} faltantes · ${c.sobrantes || 0} sobrantes · ${pesos(c.valorDiferencia)}`}</span>
                  </span>
                  <ChevronDown size={17} className={`text-slate-400 transition-transform ${abierto === c.id ? 'rotate-180' : ''}`} />
                </button>
                {abierto === c.id && (
                  <div className="vk-aparecer border-t border-slate-100 p-3 space-y-1">
                    {c.nota && <p className="text-xs text-slate-500 mb-1">Nota: {c.nota}</p>}
                    {(difs.length ? difs : c.items || []).map((x) => (
                      <div key={x.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-slate-700 font-bold">{x.nombre}</span>
                        <span className="shrink-0 tabular-nums text-slate-500">{x.sistema} → {x.contado} {x.diferencia ? <b className={x.diferencia < 0 ? 'text-rose-600' : 'text-emerald-600'}>({x.diferencia > 0 ? '+' : ''}{x.diferencia})</b> : ''}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Conteo({ uid, productos, onCerrar, onAviso }) {
  const [contado, setContado] = useState({});
  const [buscar, setBuscar] = useState('');
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const t = buscar.trim().toLowerCase();
  const vista = productos.filter((p) => !t || p.nombre.toLowerCase().includes(t));
  const listos = Object.keys(contado).filter((k) => contado[k] !== '').length;
  const difs = productos.filter((p) => contado[p.id] !== undefined && contado[p.id] !== '' && num(contado[p.id]) !== (Number(p.stock) || 0));
  const guardar = async () => {
    setOcupado(true);
    try {
      // Lo que no se contó se toma como que cuadra.
      await guardarConteo(dbPanel, uid, productos.map((p) => ({ producto: p, contado: contado[p.id] === undefined || contado[p.id] === '' ? (Number(p.stock) || 0) : contado[p.id] })), nota);
      onAviso?.(difs.length ? `Inventario guardado: ${difs.length} producto${difs.length === 1 ? '' : 's'} ajustado${difs.length === 1 ? '' : 's'}` : 'Inventario guardado: todo cuadró');
      onCerrar();
    } catch (e) { console.error(e); onAviso?.('No se pudo guardar el inventario'); } finally { setOcupado(false); }
  };
  return (
    <div className="vk-aparecer space-y-3">
      <div className="sticky top-0 z-10 -mx-1 px-1 pt-1 pb-2 bg-slate-50/90 backdrop-blur">
        <div className="bg-white ring-1 ring-slate-200 rounded-2xl p-3 shadow-sm flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-black text-slate-900">Inventario en curso</p>
            <div className="h-1.5 rounded-full bg-slate-100 mt-1.5 overflow-hidden"><div className="h-full bg-vk rounded-full transition-all duration-500" style={{ width: `${productos.length ? (listos / productos.length) * 100 : 0}%` }} /></div>
            <p className="text-[11px] text-slate-500 mt-1">{listos} de {productos.length} contados · {difs.length} con diferencia</p>
          </div>
          <Boton variante="suave" onClick={onCerrar}>Salir</Boton>
        </div>
      </div>
      <label className="relative block"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto" className={`${claseInput} pl-9 bg-white`} /></label>
      <div className="space-y-2">
        {vista.map((p) => {
          const v = contado[p.id] ?? '';
          const dif = v === '' ? 0 : num(v) - (Number(p.stock) || 0);
          return (
            <div key={p.id} className={`rounded-2xl p-3 ring-1 flex items-center gap-3 transition-colors ${v === '' ? 'bg-white ring-slate-200' : dif === 0 ? 'bg-emerald-50/70 ring-emerald-200' : 'bg-amber-50/70 ring-amber-200'}`}>
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-slate-900 truncate">{p.nombre}</p>
                <p className="text-[11px] text-slate-500">En el sistema: <b>{p.stock || 0}</b>{v !== '' && dif !== 0 && <b className={dif < 0 ? 'text-rose-600' : 'text-emerald-600'}> · {dif > 0 ? `sobran ${dif}` : `faltan ${-dif}`}</b>}{v !== '' && dif === 0 && <b className="text-emerald-600"> · cuadra</b>}</p>
              </div>
              <button type="button" onClick={() => setContado((c) => ({ ...c, [p.id]: String(p.stock || 0) }))} className="vk-presion shrink-0 text-[11px] font-extrabold text-emerald-700 bg-white ring-1 ring-emerald-200 rounded-full px-2.5 py-1.5 cursor-pointer">Cuadra</button>
              <input inputMode="numeric" value={v} onChange={(e) => setContado((c) => ({ ...c, [p.id]: e.target.value.replace(/\D/g, '') }))} placeholder="Contado" aria-label={`Cantidad contada de ${p.nombre}`}
                className="w-20 bg-white ring-1 ring-slate-200 rounded-xl px-2 py-2 text-center font-black text-[16px] sm:text-sm outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          );
        })}
      </div>
      <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota del inventario (opcional)" className={`${claseInput} bg-white`} />
      <Boton className="w-full py-3.5" onClick={guardar} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <ClipboardCheck size={16} />} Guardar inventario</Boton>
      <p className="text-[11px] text-slate-400 text-center">Los productos que no cuentes se dejan como están.</p>
    </div>
  );
}

// ---------- Movimientos ----------
export function PestanaMovimientos({ productos, movimientos, filtro, onFiltro }) {
  const [tipo, setTipo] = useState('');
  const [cuantos, setCuantos] = useState(60);
  const vista = movimientos.filter((m) => (!filtro || m.productoId === filtro) && (!tipo || m.tipo === tipo));
  const prod = productos.find((p) => p.id === filtro);
  const entradas = vista.filter((m) => m.cantidad > 0).reduce((s, m) => s + m.cantidad, 0);
  const salidas = vista.filter((m) => m.cantidad < 0).reduce((s, m) => s - m.cantidad, 0);
  const tipos = [...new Set(movimientos.map((m) => m.tipo))];
  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <select value={filtro} onChange={(e) => onFiltro(e.target.value)} className={`${claseInput} bg-white sm:max-w-xs`} aria-label="Producto">
          <option value="">Todos los productos</option>
          {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {['', ...tipos].map((t) => (
            <button key={t || 'todos'} type="button" onClick={() => setTipo(t)} className={`vk-presion shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold ring-1 cursor-pointer ${tipo === t ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'}`}>{t ? TIPOS_MOVIMIENTO[t]?.texto || t : 'Todos'}</button>
          ))}
        </div>
      </div>
      {prod && (
        <div className="vk-aparecer grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white ring-1 ring-slate-200 p-3"><p className="text-[10px] font-extrabold uppercase text-slate-400">Stock actual</p><p className="text-xl font-black text-slate-900">{prod.stock || 0}</p></div>
          <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3"><p className="text-[10px] font-extrabold uppercase text-emerald-700">Entradas</p><p className="text-xl font-black text-emerald-700">+{entradas}</p></div>
          <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-3"><p className="text-[10px] font-extrabold uppercase text-rose-700">Salidas</p><p className="text-xl font-black text-rose-700">-{salidas}</p></div>
        </div>
      )}
      {!vista.length ? <Vacio Icono={History} titulo="Sin movimientos" texto="Cada compra, venta, cargo, descargo, cortesía o ajuste aparece aquí." /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl shadow-sm divide-y divide-slate-100 overflow-hidden">
          {vista.slice(0, cuantos).map((m, i) => {
            const t = TIPOS_MOVIMIENTO[m.tipo] || { texto: m.tipo, color: 'bg-slate-100 text-slate-600' };
            return (
              <div key={m.id} className="vk-aparecer flex items-center gap-3 px-3.5 py-2.5" style={{ animationDelay: `${Math.min(i, 15) * 25}ms` }}>
                <span className={`w-11 text-center text-sm font-black tabular-nums shrink-0 ${m.cantidad > 0 ? 'text-emerald-600' : m.cantidad < 0 ? 'text-rose-600' : 'text-slate-400'}`}>{m.cantidad > 0 ? '+' : ''}{m.cantidad}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${t.color}`}>{t.texto}</span>
                    {!filtro && <span className="text-sm font-extrabold text-slate-900 truncate">{m.productoNombre}</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{fechaHora(m.creadoEn)} · {m.stockAntes} → {m.stockDespues}{m.total ? ` · ${pesos(m.total)}` : ''}{m.proveedor ? ` · ${m.proveedor}` : ''}{m.motivo ? ` · ${m.motivo}` : ''}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {vista.length > cuantos && <Boton variante="borde" className="w-full" onClick={() => setCuantos((n) => n + 60)}>Ver más</Boton>}
    </div>
  );
}

// ---------- Ventas: pedidos del link de reservas + ventas en el local ----------
export function PestanaVentas({ productos, pedidos, movimientos, onAviso, onVentaLocal, establecimiento }) {
  const [filtro, setFiltro] = useState('');
  const [abierto, setAbierto] = useState(null);
  const delMes = movimientos.filter((m) => String(m.creadoEn || '').startsWith(mes()));
  const link = delMes.filter((m) => m.tipo === 'ventaLink').reduce((s, m) => s + (m.total || 0), 0) - delMes.filter((m) => m.tipo === 'devolucion').reduce((s, m) => s + (m.total || 0), 0);
  const localM = delMes.filter((m) => m.tipo === 'venta').reduce((s, m) => s + (m.total || 0), 0);
  const conteo = (e) => pedidos.filter((p) => p.estado === e).length;
  const vista = pedidos.filter((p) => !filtro || p.estado === filtro);
  const ventasLocal = movimientos.filter((m) => m.tipo === 'venta').slice(0, 8);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-3xl bg-vk-intenso text-white p-3.5 shadow-lg shadow-blue-800/20"><p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-100">Por el link · este mes</p><p className="text-xl sm:text-2xl font-black tabular-nums mt-1">{pesos(link)}</p><p className="text-[11px] text-sky-100/90">{conteo('pendiente')} por aprobar · {conteo('aprobado')} por recoger</p></div>
        <div className="rounded-3xl bg-white ring-1 ring-slate-200 p-3.5 shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">En el local · este mes</p><p className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums mt-1">{pesos(localM)}</p><button type="button" onClick={onVentaLocal} disabled={!productos.length} className="text-[11px] font-extrabold text-blue-700 flex items-center gap-1 mt-0.5 cursor-pointer disabled:opacity-50"><Plus size={12} /> Registrar venta</button></div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {['', 'pendiente', 'aprobado', 'entregado', 'cancelado', 'rechazado'].map((e) => (
          <button key={e || 'todos'} type="button" onClick={() => setFiltro(e)} className={`vk-presion shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold ring-1 cursor-pointer ${filtro === e ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'}`}>
            {e ? ESTADOS_PEDIDO[e].texto.split(' ·')[0] : 'Todos'}{e && conteo(e) ? ` (${conteo(e)})` : ''}
          </button>
        ))}
      </div>
      {!vista.length ? (
        <Vacio Icono={ShoppingCart} titulo={pedidos.length ? 'Nada en este filtro' : 'Aún no tienes pedidos por el link'} texto="Pasa productos al Marketplace: tus clientes los verán en tu link de reservas, los pagan y suben el comprobante." />
      ) : (
        <div className="grid lg:grid-cols-2 gap-2.5">
          {vista.map((p, i) => <TarjetaPedido key={p.id} p={p} i={i} onAbrir={() => setAbierto(p)} />)}
        </div>
      )}
      {ventasLocal.length > 0 && (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 shadow-sm">
          <p className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Receipt size={15} className="text-violet-600" /> Últimas ventas en el local</p>
          <div className="mt-2 divide-y divide-slate-100">
            {ventasLocal.map((m) => <div key={m.id} className="flex items-center justify-between gap-2 py-1.5 text-xs"><span className="truncate font-bold text-slate-700">{Math.abs(m.cantidad)} × {m.productoNombre}</span><span className="shrink-0 text-slate-500">{fechaHora(m.creadoEn)} · <b className="text-slate-800">{pesos(m.total)}</b></span></div>)}
          </div>
        </div>
      )}
      {abierto && <DetallePedido pedido={pedidos.find((x) => x.id === abierto.id) || abierto} productos={productos} establecimiento={establecimiento} onCerrar={() => setAbierto(null)} onAviso={onAviso} />}
    </div>
  );
}

function TarjetaPedido({ p, i, onAbrir }) {
  const e = ESTADOS_PEDIDO[p.estado] || ESTADOS_PEDIDO.pendiente;
  const unidades = (p.items || []).reduce((s, x) => s + (x.cantidad || 0), 0);
  return (
    <button type="button" onClick={onAbrir} className={`vk-aparecer vk-presion text-left bg-white rounded-3xl p-3.5 shadow-sm hover:shadow-md transition-all cursor-pointer ring-1 ${p.estado === 'pendiente' ? 'ring-amber-300' : 'ring-slate-200/80'}`} style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
      <div className="flex items-start gap-3">
        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${p.estado === 'pendiente' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}><ShoppingCart size={19} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><p className="font-black text-slate-900 truncate flex-1">{p.cliente?.nombre || 'Cliente'}</p><p className="font-black text-slate-900 tabular-nums shrink-0">{pesos(p.total)}</p></div>
          <p className="text-[11px] text-slate-500 truncate">#{codigoPedido(p.id)} · {fechaHora(p.creadoEn)} · {unidades} producto{unidades === 1 ? '' : 's'}</p>
          <p className="text-xs text-slate-600 truncate mt-0.5">{(p.items || []).map((x) => `${x.cantidad}× ${x.nombre}`).join(', ')}</p>
          <span className={`inline-block mt-1.5 text-[10px] font-extrabold px-2 py-0.5 rounded-full ring-1 ${e.color}`}>{e.texto}</span>
        </div>
      </div>
    </button>
  );
}

const MOTIVOS = ['No llegó el dinero', 'El monto no coincide', 'El comprobante no se ve claro', 'Sin stock'];

function DetallePedido({ pedido: p, productos, establecimiento, onCerrar, onAviso }) {
  const [foto, setFoto] = useState(undefined);
  const [ampliada, setAmpliada] = useState(false);
  const [paso, setPaso] = useState('');
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let vivo = true;
    leerComprobantePedido(dbPanel, p.id).then((c) => vivo && setFoto(c?.foto || '')).catch(() => vivo && setFoto(''));
    return () => { vivo = false; };
  }, [p.id]);
  const e = ESTADOS_PEDIDO[p.estado] || ESTADOS_PEDIDO.pendiente;
  const porId = new Map(productos.map((x) => [x.id, x]));
  const faltante = p.estado === 'pendiente' && (p.items || []).some((x) => x.existenciaId && porId.get(x.existenciaId) && (Number(porId.get(x.existenciaId).stock) || 0) < x.cantidad);
  const cambiar = async (estado, aviso, mot = '') => {
    setOcupado(true);
    try { await cambiarEstadoPedido(dbPanel, p, estado, productos, mot); onAviso?.(aviso); onCerrar(); } catch (err) { console.error(err); onAviso?.('No se pudo guardar. Intenta de nuevo.'); } finally { setOcupado(false); }
  };
  const tel = p.cliente?.telefono || '';
  const wa = tel ? `https://wa.me/${numeroWhatsApp(tel, establecimiento?.pais)}?text=${encodeURIComponent(`Hola ${p.cliente?.nombre || ''}, te escribimos de ${establecimiento?.nombre || 'la barbería'} por tu pedido #${codigoPedido(p.id)}.`)}` : '';
  return (
    <Modal titulo={`Pedido #${codigoPedido(p.id)}`} subtitulo={fechaHora(p.creadoEn)} onCerrar={onCerrar}
      pie={(
        <div className="space-y-2">
          {p.estado === 'pendiente' && paso !== 'rechazar' && (
            <div className="grid grid-cols-2 gap-2">
              <Boton variante="peligro" onClick={() => setPaso('rechazar')} disabled={ocupado}><XCircle size={16} /> Rechazar</Boton>
              <Boton variante="exito" onClick={() => cambiar('aprobado', 'Pedido aprobado: se descontó del stock')} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Aprobar</Boton>
            </div>
          )}
          {p.estado === 'aprobado' && paso !== 'cancelar' && (
            <div className="grid grid-cols-2 gap-2">
              <Boton variante="peligro" onClick={() => setPaso('cancelar')} disabled={ocupado}><Ban size={16} /> Cancelar</Boton>
              <Boton onClick={() => cambiar('entregado', 'Pedido entregado')} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <PackageCheck size={16} />} Entregado</Boton>
            </div>
          )}
          {p.estado === 'entregado' && paso !== 'cancelar' && <Boton variante="borde" className="w-full" onClick={() => setPaso('cancelar')}><Ban size={16} /> Cancelar pedido (devuelve el stock)</Boton>}
          {(paso === 'rechazar' || paso === 'cancelar') && (
            <div className="vk-aparecer space-y-2">
              {paso === 'rechazar' && <div className="flex flex-wrap gap-1.5">{MOTIVOS.map((m) => <button key={m} type="button" onClick={() => setMotivo(m)} className={`px-2.5 py-1.5 rounded-full text-[11px] font-extrabold ring-1 cursor-pointer ${motivo === m ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-slate-600 ring-slate-200'}`}>{m}</button>)}</div>}
              {paso === 'cancelar' && <input value={motivo} onChange={(ev) => setMotivo(ev.target.value)} placeholder="Motivo (ej: el cliente ya no lo quiere)" className={claseInput} />}
              <div className="grid grid-cols-2 gap-2">
                <Boton variante="suave" onClick={() => { setPaso(''); setMotivo(''); }}>Volver</Boton>
                <Boton variante="peligro" disabled={ocupado || (paso === 'rechazar' && !motivo)} onClick={() => (paso === 'rechazar' ? cambiar('rechazado', 'Pedido rechazado', motivo) : cambiar('cancelado', 'Pedido cancelado: el stock volvió', motivo))}>
                  {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Confirmar
                </Boton>
              </div>
            </div>
          )}
        </div>
      )}>
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ring-1 ${e.color}`}>{e.texto}</span>
          {p.motivo && <span className="text-[11px] text-slate-500">{p.motivo}</span>}
        </div>
        <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-3 flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-vk text-white font-black flex items-center justify-center shrink-0">{String(p.cliente?.nombre || '?').charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1"><p className="font-extrabold text-slate-900 truncate">{p.cliente?.nombre}</p><p className="text-xs text-slate-500 flex items-center gap-1"><Phone size={11} /> {tel}</p></div>
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="vk-presion text-xs font-extrabold bg-emerald-500 text-white rounded-full px-3 py-2">WhatsApp</a>}
        </div>
        <div className="space-y-1.5">
          {(p.items || []).map((x) => {
            const prod = x.existenciaId && porId.get(x.existenciaId);
            return (
              <div key={`${x.marketplaceId}-${x.nombre}`} className="flex items-center gap-2 text-sm">
                <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 text-xs font-black flex items-center justify-center shrink-0">{x.cantidad}</span>
                <span className="flex-1 min-w-0 truncate font-bold text-slate-800">{x.nombre}{prod && p.estado === 'pendiente' && <span className={`ml-1 text-[10px] font-extrabold ${(Number(prod.stock) || 0) < x.cantidad ? 'text-rose-600' : 'text-slate-400'}`}>(stock {prod.stock || 0})</span>}</span>
                <span className="font-black tabular-nums text-slate-900">{pesos(x.precio * x.cantidad)}</span>
              </div>
            );
          })}
          <div className="flex items-center justify-between border-t border-slate-200 pt-2"><span className="text-sm font-extrabold text-slate-500">Total</span><span className="text-lg font-black text-slate-900">{pesos(p.total)}</span></div>
        </div>
        {faltante && <p className="text-xs font-bold text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3 py-2">No tienes stock suficiente de algún producto. Haz un cargo o recházalo con «Sin stock».</p>}
        <div className="rounded-2xl ring-1 ring-slate-200 p-3">
          <p className="text-sm font-black text-slate-900 flex items-center gap-1.5"><ReceiptText size={15} /> Comprobante · {p.metodo || 'Pago en línea'}</p>
          {foto === undefined ? <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" /> Cargando…</p>
            : foto ? <button type="button" onClick={() => setAmpliada(true)} className="block mt-2 cursor-zoom-in"><img src={foto} alt="Comprobante" className="h-40 rounded-xl object-contain bg-slate-50 ring-1 ring-slate-200" /></button>
              : <p className="text-xs font-bold text-slate-500 mt-2">No llegó la foto del comprobante. Pídesela por WhatsApp.</p>}
        </div>
        {p.estado === 'aprobado' && <p className="text-xs font-bold text-emerald-800 bg-emerald-50 ring-1 ring-emerald-200 rounded-xl px-3 py-2 flex items-center gap-1.5"><Sparkles size={13} /> El cliente puede pasar a recogerlo cuando quiera.</p>}
      </div>
      {ampliada && foto && (
        <div className="vk-capa fixed inset-0 z-[95] bg-slate-950/90 flex items-center justify-center p-4" onClick={() => setAmpliada(false)}>
          <img src={foto} alt="Comprobante" className="max-h-full max-w-full rounded-2xl" />
        </div>
      )}
    </Modal>
  );
}
