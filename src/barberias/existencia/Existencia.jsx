// Existencia del establecimiento: control de todos sus productos.
// Pestañas: Productos · Insumos de cortesía · Inventario (conteos) · Movimientos · Ventas.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Package, Plus, Search, AlertTriangle, Boxes, Coffee, ClipboardCheck, History, ShoppingCart, ArrowDownCircle, ArrowUpCircle,
  Pencil, Trash2, Store, Loader2, ImagePlus, Truck, Receipt, MoreHorizontal, X, Check, Minus,
} from 'lucide-react';
import { db as dbPanel } from '../../components/firebase';
import { Boton, Campo, Encabezado, Kpi, Modal, Vacio, claseInput } from '../ui';
import { pesos } from '../utilBarberia';
import { CATEGORIAS_MARKET, comprimirFoto } from '../../marketplace/datosMarketplace';
import {
  CATEGORIAS_EXISTENCIA, TIPOS_MOVIMIENTO, eliminarProducto, escucharConteos, escucharExistencias, escucharMovimientos, escucharPedidos,
  guardarProducto, marcarCortesia, migrarInventarioAntiguo, num, publicarEnMarketplace, quitarDeMarketplace, registrarMovimientos,
} from './datosExistencia';
import { PestanaCortesia, PestanaInventario, PestanaMovimientos, PestanaVentas } from './PestanasExistencia';

const PESTANAS = [
  { id: 'productos', texto: 'Productos', Icono: Boxes },
  { id: 'cortesia', texto: 'Insumos de cortesía', corto: 'Cortesía', Icono: Coffee },
  { id: 'inventario', texto: 'Inventario', Icono: ClipboardCheck },
  { id: 'movimientos', texto: 'Movimientos', Icono: History },
  { id: 'ventas', texto: 'Ventas', Icono: ShoppingCart },
];

const stockBajo = (p) => (Number(p.stock) || 0) <= (Number(p.stockMinimo) || 0);
const mesActual = () => new Date().toISOString().slice(0, 7);

function useExistencia(uid, establecimiento) {
  const [productos, setProductos] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [conteos, setConteos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const migrado = useRef(false);
  useEffect(() => {
    if (!uid) return undefined;
    const fallo = (e) => console.warn('Existencia', e?.code || e);
    const subs = [
      escucharExistencias(dbPanel, uid, setProductos, (e) => { fallo(e); setProductos([]); }),
      escucharMovimientos(dbPanel, uid, setMovimientos, fallo),
      escucharConteos(dbPanel, uid, setConteos, fallo),
      escucharPedidos(dbPanel, uid, setPedidos, fallo),
    ];
    return () => subs.forEach((u) => u());
  }, [uid]);
  // El inventario de antes (dentro del establecimiento) pasa una sola vez a la existencia.
  useEffect(() => {
    if (migrado.current || !establecimiento || establecimiento.existenciaMigrada || !establecimiento.inventario?.length) return;
    migrado.current = true;
    migrarInventarioAntiguo(dbPanel, { ...establecimiento, id: uid }).catch((e) => console.warn('Migrar inventario', e?.code || e));
  }, [establecimiento, uid]);
  return { productos, movimientos, conteos, pedidos };
}

export default function Existencia({ uid, establecimiento, onAviso, embebido = false, cuentas = [], onCompra }) {
  const datos = useExistencia(uid, establecimiento);
  const { productos, movimientos, pedidos } = datos;
  const [pestana, setPestana] = useState('productos');
  const [modal, setModal] = useState(null); // { tipo: 'producto'|'movimiento'|'marketplace'|'eliminar', ... }
  const [filtroMov, setFiltroMov] = useState('');
  const est = { ...(establecimiento || {}), id: uid };

  const lista = useMemo(() => productos || [], [productos]);
  const mes = mesActual();
  const resumen = useMemo(() => {
    const delMes = movimientos.filter((m) => String(m.creadoEn || '').startsWith(mes));
    const vendido = delMes.filter((m) => m.tipo === 'venta' || m.tipo === 'ventaLink').reduce((s, m) => s + (Number(m.total) || 0), 0)
      - delMes.filter((m) => m.tipo === 'devolucion').reduce((s, m) => s + (Number(m.total) || 0), 0);
    return {
      unidades: lista.reduce((s, p) => s + (Number(p.stock) || 0), 0),
      valor: lista.reduce((s, p) => s + Math.max(0, Number(p.stock) || 0) * (Number(p.costo) || 0), 0),
      bajos: lista.filter(stockBajo).length,
      vendido,
    };
  }, [lista, movimientos, mes]);
  const pendientes = pedidos.filter((p) => p.estado === 'pendiente').length;

  const verMovimientos = (p) => { setFiltroMov(p.id); setPestana('movimientos'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const ir = (id) => { setPestana(id); if (id !== 'movimientos') setFiltroMov(''); };

  return (
    <div className="space-y-4">
      {embebido ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Boton variante="borde" onClick={() => (onCompra ? onCompra() : setModal({ tipo: 'movimiento', mov: 'compra' }))}><Truck size={15} /> Registrar compra</Boton>
          <Boton onClick={() => setModal({ tipo: 'producto' })}><Plus size={16} /> Nuevo producto</Boton>
        </div>
      ) : (
        <Encabezado titulo="Existencia" texto="Todos tus productos: stock, compras, ventas, cortesías e inventario.">
          <Boton variante="borde" onClick={() => (onCompra ? onCompra() : setModal({ tipo: 'movimiento', mov: 'compra' }))} disabled={!lista.length && !onCompra}><Truck size={15} /> Registrar compra</Boton>
          <Boton onClick={() => setModal({ tipo: 'producto' })}><Plus size={16} /> Nuevo producto</Boton>
        </Encabezado>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <Kpi titulo="Productos" valor={productos ? lista.length : '…'} detalle={`${resumen.unidades.toLocaleString('es-CO')} unidades`} Icono={Package} destacado />
        <Kpi titulo="Valor en stock" valor={pesos(resumen.valor)} detalle="A precio de costo" Icono={Boxes} color="bg-sky-50 text-sky-600" />
        <Kpi titulo="Stock bajo" valor={resumen.bajos} detalle={resumen.bajos ? 'Por reponer' : 'Todo en orden'} Icono={AlertTriangle} color={resumen.bajos ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'} />
        <Kpi titulo="Ventas del mes" valor={pesos(resumen.vendido)} detalle="Local + link de reservas" Icono={Receipt} color="bg-violet-50 text-violet-600" />
      </div>

      {/* Pestañas: en el teléfono se desplazan de lado. */}
      <div className="-mx-1 px-1 overflow-x-auto [scrollbar-width:none]">
        <div role="tablist" className="inline-flex gap-1 p-1 rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm min-w-full sm:min-w-0">
          {PESTANAS.map(({ id, texto, corto, Icono }) => {
            const activa = pestana === id;
            return (
              <button key={id} type="button" role="tab" aria-selected={activa} onClick={() => ir(id)}
                className={`vk-presion relative shrink-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-all duration-300 ${activa ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Icono size={15} />
                <span className="sm:hidden">{corto || texto}</span><span className="hidden sm:inline">{texto}</span>
                {id === 'ventas' && pendientes > 0 && <span className={`min-w-5 h-5 px-1 rounded-full text-[10px] font-black flex items-center justify-center ${activa ? 'bg-white text-blue-700' : 'bg-rose-500 text-white animate-pulse'}`}>{pendientes}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div key={pestana} className="vk-aparecer">
        {!productos ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{[0, 1, 2].map((n) => <div key={n} className="vk-esqueleto h-36 rounded-3xl" />)}</div>
        ) : pestana === 'productos' ? (
          <PestanaProductos productos={lista} onNuevo={() => setModal({ tipo: 'producto' })} onAccion={(tipo, p, extra) => setModal({ tipo, producto: p, ...extra })} onVerMovimientos={verMovimientos} onAviso={onAviso} />
        ) : pestana === 'cortesia' ? (
          <PestanaCortesia productos={lista} movimientos={movimientos} onAviso={onAviso} onNuevo={() => setModal({ tipo: 'producto' })} />
        ) : pestana === 'inventario' ? (
          <PestanaInventario uid={uid} productos={lista} conteos={datos.conteos} onAviso={onAviso} />
        ) : pestana === 'movimientos' ? (
          <PestanaMovimientos productos={lista} movimientos={movimientos} filtro={filtroMov} onFiltro={setFiltroMov} />
        ) : (
          <PestanaVentas productos={lista} pedidos={pedidos} movimientos={movimientos} onAviso={onAviso} onVentaLocal={() => setModal({ tipo: 'movimiento', mov: 'venta' })} establecimiento={est} />
        )}
      </div>

      {modal?.tipo === 'producto' && <ModalProducto uid={uid} producto={modal.producto} onCerrar={() => setModal(null)} onAviso={onAviso} />}
      {modal?.tipo === 'movimiento' && <ModalMovimiento uid={uid} productos={lista} cuentas={cuentas} inicial={modal.mov} producto={modal.producto} onCerrar={() => setModal(null)} onAviso={onAviso} />}
      {modal?.tipo === 'marketplace' && <ModalMarketplace est={est} producto={modal.producto} onCerrar={() => setModal(null)} onAviso={onAviso} />}
      {modal?.tipo === 'eliminar' && (
        <Modal titulo="Eliminar producto" subtitulo={modal.producto.nombre} onCerrar={() => setModal(null)}
          pie={<div className="flex gap-2"><Boton variante="suave" className="flex-1" onClick={() => setModal(null)}>Cancelar</Boton><Boton variante="peligro" className="flex-1" onClick={async () => { try { await eliminarProducto(dbPanel, modal.producto); onAviso?.('Producto eliminado'); } catch (e) { console.error(e); onAviso?.('No se pudo eliminar'); } setModal(null); }}><Trash2 size={15} /> Eliminar</Boton></div>}>
          <p className="text-sm text-slate-600">Sale de tu existencia{modal.producto.marketplaceId ? ', del Marketplace y de tu link de reservas' : ''}. Sus movimientos quedan en el historial.</p>
        </Modal>
      )}
    </div>
  );
}

// ---------- Productos ----------
function PestanaProductos({ productos, onNuevo, onAccion, onVerMovimientos, onAviso }) {
  const [buscar, setBuscar] = useState('');
  const [cat, setCat] = useState('');
  const [soloBajos, setSoloBajos] = useState(false);
  const cats = [...new Set(productos.map((p) => p.categoria || 'General'))];
  const t = buscar.trim().toLowerCase();
  const vista = productos.filter((p) => (!t || `${p.nombre} ${p.proveedor || ''}`.toLowerCase().includes(t)) && (!cat || (p.categoria || 'General') === cat) && (!soloBajos || stockBajo(p)));

  if (!productos.length) {
    return <Vacio Icono={Package} titulo="Aún no tienes productos" texto="Agrega lo que vendes y lo que usas en tus servicios para llevar el control del stock." accion={<Boton onClick={onNuevo}><Plus size={16} /> Agregar el primero</Boton>} />;
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto o proveedor" className={`${claseInput} pl-9 bg-white`} />
        </label>
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          <button type="button" onClick={() => setSoloBajos((v) => !v)} className={`vk-presion shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold ring-1 cursor-pointer ${soloBajos ? 'bg-amber-500 text-white ring-amber-500' : 'bg-white text-slate-600 ring-slate-200'}`}><AlertTriangle size={13} className="inline -mt-0.5" /> Stock bajo</button>
          {cats.length > 1 && ['', ...cats].map((c) => (
            <button key={c || 'todas'} type="button" onClick={() => setCat(c)} className={`vk-presion shrink-0 px-3 py-2 rounded-xl text-xs font-extrabold ring-1 cursor-pointer ${cat === c ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'}`}>{c || 'Todas'}</button>
          ))}
        </div>
      </div>
      {!vista.length ? <p className="text-sm text-slate-500 text-center py-8">Ningún producto coincide.</p> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {vista.map((p, i) => <TarjetaProducto key={p.id} p={p} i={i} onAccion={onAccion} onVerMovimientos={onVerMovimientos} onAviso={onAviso} />)}
        </div>
      )}
    </div>
  );
}

function TarjetaProducto({ p, i, onAccion, onVerMovimientos, onAviso }) {
  const [menu, setMenu] = useState(false);
  const bajo = stockBajo(p);
  const stock = Number(p.stock) || 0;
  const margen = p.precio > 0 && p.costo > 0 ? Math.round(((p.precio - p.costo) / p.precio) * 100) : null;
  const cortesia = async () => {
    setMenu(false);
    try { await marcarCortesia(dbPanel, p, !p.cortesia); onAviso?.(p.cortesia ? 'Quitado de insumos de cortesía' : 'Pasó a insumos de cortesía'); } catch (e) { console.error(e); onAviso?.('No se pudo guardar'); }
  };
  const quitarMk = async () => {
    setMenu(false);
    try { await quitarDeMarketplace(dbPanel, p); onAviso?.('Ya no está en el Marketplace'); } catch (e) { console.error(e); onAviso?.('No se pudo quitar'); }
  };
  return (
    <div className="vk-aparecer relative bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300" style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}>
      <div className="flex gap-3">
        <span className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-sky-100 to-blue-100 text-blue-700 font-black text-xl flex items-center justify-center shrink-0">
          {p.foto ? <img src={p.foto} alt="" className="w-full h-full object-cover" loading="lazy" /> : String(p.nombre || '?').charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <p className="font-black text-slate-900 leading-tight line-clamp-2 flex-1">{p.nombre}</p>
            <button type="button" onClick={() => setMenu((v) => !v)} aria-label="Opciones" className="vk-presion -mr-1 -mt-1 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0 cursor-pointer"><MoreHorizontal size={18} /></button>
          </div>
          <p className="text-[11px] font-bold text-slate-400 truncate">{p.categoria || 'General'}{p.proveedor ? ` · ${p.proveedor}` : ''}</p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {p.cortesia && <span className="text-[10px] font-extrabold bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full flex items-center gap-1"><Coffee size={10} /> Cortesía</span>}
            {p.marketplaceId && <span className="text-[10px] font-extrabold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full flex items-center gap-1"><Store size={10} /> En Marketplace</span>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1.5 mt-3 text-center">
        <div className={`rounded-xl py-1.5 ${stock <= 0 ? 'bg-rose-50 text-rose-700' : bajo ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
          <p className="text-[9px] font-extrabold uppercase tracking-wider opacity-80">Stock</p>
          <p className="font-black tabular-nums">{stock}</p>
        </div>
        <div className="rounded-xl py-1.5 bg-slate-50"><p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">Costo</p><p className="text-xs font-black text-slate-700 tabular-nums truncate px-1">{pesos(p.costo)}</p></div>
        <div className="rounded-xl py-1.5 bg-slate-50"><p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">Precio{margen != null ? ` · ${margen}%` : ''}</p><p className="text-xs font-black text-slate-900 tabular-nums truncate px-1">{pesos(p.precio)}</p></div>
      </div>
      <div className="grid grid-cols-2 gap-1.5 mt-2">
        <button type="button" onClick={() => onAccion('movimiento', p, { mov: 'cargo' })} className="vk-presion flex items-center justify-center gap-1 rounded-xl bg-sky-50 text-sky-700 text-xs font-extrabold py-2 cursor-pointer"><ArrowDownCircle size={14} /> Cargo</button>
        <button type="button" onClick={() => onAccion('movimiento', p, { mov: 'descargo' })} className="vk-presion flex items-center justify-center gap-1 rounded-xl bg-orange-50 text-orange-700 text-xs font-extrabold py-2 cursor-pointer"><ArrowUpCircle size={14} /> Descargo</button>
      </div>
      {!p.marketplaceId && (
        <button type="button" onClick={() => onAccion('marketplace', p)} className="vk-presion mt-1.5 w-full flex items-center justify-center gap-1.5 rounded-xl bg-vk text-white text-xs font-extrabold py-2 shadow-sm shadow-sky-500/25 cursor-pointer"><Store size={14} /> Pasar a Marketplace</button>
      )}
      {menu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
          <div className="vk-aparecer absolute right-3 top-11 z-20 w-56 bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 p-1.5 text-sm">
            {[
              ['Editar', Pencil, () => onAccion('producto', p)],
              ['Venta en el local', Receipt, () => onAccion('movimiento', p, { mov: 'venta' })],
              ['Registrar compra', Truck, () => onAccion('movimiento', p, { mov: 'compra' })],
              [p.cortesia ? 'Quitar de cortesía' : 'Pasar a cortesía', Coffee, cortesia],
              [p.marketplaceId ? 'Editar publicación' : 'Pasar a Marketplace', Store, () => onAccion('marketplace', p)],
              ...(p.marketplaceId ? [['Quitar del Marketplace', X, quitarMk]] : []),
              ['Ver movimientos', History, () => onVerMovimientos(p)],
              ['Eliminar', Trash2, () => onAccion('eliminar', p), 'text-rose-600'],
            ].map(([t, Ic, fn, cls]) => (
              <button key={t} type="button" onClick={() => { setMenu(false); fn(); }} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 font-bold text-left cursor-pointer ${cls || 'text-slate-700'}`}><Ic size={15} /> {t}</button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Foto del producto ----------
function CampoFoto({ foto, onFoto }) {
  const [cargando, setCargando] = useState(false);
  const elegir = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setCargando(true);
    try { onFoto(await comprimirFoto(f, 600, 0.7)); } catch (err) { console.error(err); } finally { setCargando(false); }
  };
  return (
    <label className="relative w-24 h-24 rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/50 flex flex-col items-center justify-center text-sky-700 cursor-pointer overflow-hidden shrink-0">
      {foto ? <img src={foto} alt="" className="absolute inset-0 w-full h-full object-cover" /> : cargando ? <Loader2 size={20} className="animate-spin" /> : <><ImagePlus size={20} /><span className="text-[10px] font-extrabold mt-1">Foto</span></>}
      <input type="file" accept="image/*" onChange={elegir} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Foto del producto" />
    </label>
  );
}

// ---------- Nuevo / editar producto ----------
function ModalProducto({ uid, producto, onCerrar, onAviso }) {
  const [f, setF] = useState(() => ({
    nombre: producto?.nombre || '', categoria: producto?.categoria || 'General', costo: producto?.costo || '', precio: producto?.precio || '',
    stock: '', stockMinimo: producto?.stockMinimo ?? 3, proveedor: producto?.proveedor || '', descripcion: producto?.descripcion || '', foto: producto?.foto || '',
  }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const dinero = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value.replace(/\D/g, '') }));
  const guardar = async () => {
    if (!f.nombre.trim()) { setError('Escribe el nombre del producto.'); return; }
    setOcupado(true);
    try { await guardarProducto(dbPanel, uid, f, producto); onAviso?.(producto ? 'Producto actualizado' : 'Producto agregado a tu existencia'); onCerrar(); } catch (e) { console.error(e); setError('No se pudo guardar. Intenta de nuevo.'); } finally { setOcupado(false); }
  };
  return (
    <Modal titulo={producto ? 'Editar producto' : 'Nuevo producto'} subtitulo={producto ? `Stock actual: ${producto.stock || 0}` : 'Se agrega a tu existencia'} onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" className="flex-1" onClick={onCerrar}>Cancelar</Boton><Boton className="flex-[2]" onClick={guardar} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton></div>}>
      <div className="space-y-3">
        <div className="flex gap-3">
          <CampoFoto foto={f.foto} onFoto={set('foto')} />
          <div className="flex-1 space-y-2.5 min-w-0">
            <Campo etiqueta="Nombre"><input value={f.nombre} onChange={set('nombre')} placeholder="Ej: Cera mate 100 g" className={claseInput} autoFocus /></Campo>
            <Campo etiqueta="Categoría"><select value={f.categoria} onChange={set('categoria')} className={claseInput}>{CATEGORIAS_EXISTENCIA.map((c) => <option key={c}>{c}</option>)}</select></Campo>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Campo etiqueta="Costo (lo que pagas)"><input inputMode="numeric" value={f.costo} onChange={dinero('costo')} placeholder="0" className={claseInput} /></Campo>
          <Campo etiqueta="Precio de venta"><input inputMode="numeric" value={f.precio} onChange={dinero('precio')} placeholder="0" className={claseInput} /></Campo>
          {!producto && <Campo etiqueta="Stock inicial"><input inputMode="numeric" value={f.stock} onChange={dinero('stock')} placeholder="0" className={claseInput} /></Campo>}
          <Campo etiqueta="Avisar cuando queden"><input inputMode="numeric" value={f.stockMinimo} onChange={dinero('stockMinimo')} className={claseInput} /></Campo>
        </div>
        <Campo etiqueta="Proveedor (opcional)"><input value={f.proveedor} onChange={set('proveedor')} className={claseInput} /></Campo>
        <Campo etiqueta="Descripción (opcional)"><textarea rows={2} value={f.descripcion} onChange={set('descripcion')} className={`${claseInput} resize-none`} /></Campo>
        {producto && <p className="text-[11px] text-slate-500">El stock se cambia con Cargo, Descargo, Compra, Venta o un conteo de inventario, así queda cada movimiento registrado.</p>}
        {error && <p className="text-sm font-bold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

// ---------- Compra, cargo, descargo o venta en el local (uno o varios productos) ----------
const TIPOS_MANUALES = [
  { id: 'compra', texto: 'Compra', ayuda: 'Llegó mercancía del proveedor', Icono: Truck, color: 'from-emerald-500 to-teal-500' },
  { id: 'cargo', texto: 'Cargo', ayuda: 'Entra stock por otro motivo', Icono: ArrowDownCircle, color: 'from-sky-500 to-blue-600' },
  { id: 'descargo', texto: 'Descargo', ayuda: 'Daño, vencido, uso interno', Icono: ArrowUpCircle, color: 'from-orange-500 to-amber-500' },
  { id: 'venta', texto: 'Venta', ayuda: 'Vendido en el local', Icono: Receipt, color: 'from-violet-500 to-fuchsia-500' },
];

function ModalMovimiento({ uid, productos, cuentas = [], inicial = 'cargo', producto, onCerrar, onAviso }) {
  const [tipo, setTipo] = useState(inicial);
  const [cuenta, setCuenta] = useState(cuentas[0] || '');
  const [lineas, setLineas] = useState(() => (producto ? [{ id: producto.id, cantidad: 1, costo: producto.costo || '', precio: producto.precio || '' }] : []));
  const [buscar, setBuscar] = useState('');
  const [motivo, setMotivo] = useState('');
  const [proveedor, setProveedor] = useState(producto?.proveedor || '');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);
  const salida = TIPOS_MOVIMIENTO[tipo].signo < 0;
  const t = buscar.trim().toLowerCase();
  const sugeridos = t ? productos.filter((p) => p.nombre.toLowerCase().includes(t) && !lineas.some((l) => l.id === p.id)).slice(0, 6) : [];
  const agregar = (p) => { setLineas((l) => [...l, { id: p.id, cantidad: 1, costo: p.costo || '', precio: p.precio || '' }]); setBuscar(''); };
  const cambiar = (id, k, v) => setLineas((l) => l.map((x) => (x.id === id ? { ...x, [k]: v } : x)));
  const total = lineas.reduce((s, l) => s + num(l.cantidad) * num(tipo === 'compra' ? l.costo : tipo === 'venta' ? l.precio : 0), 0);
  const guardar = async () => {
    const validas = lineas.filter((l) => num(l.cantidad) > 0 && porId.get(l.id));
    if (!validas.length) { setError('Agrega al menos un producto con cantidad.'); return; }
    if (salida) {
      const sinStock = validas.find((l) => num(l.cantidad) > (Number(porId.get(l.id).stock) || 0));
      if (sinStock) { setError(`No hay suficiente stock de ${porId.get(sinStock.id).nombre} (quedan ${porId.get(sinStock.id).stock || 0}).`); return; }
    }
    setOcupado(true);
    try {
      await registrarMovimientos(dbPanel, uid, tipo, validas.map((l) => ({
        producto: porId.get(l.id), cantidad: l.cantidad,
        costo: tipo === 'compra' ? num(l.costo) : undefined, precio: tipo === 'venta' ? num(l.precio) : undefined,
      })), { motivo, proveedor: tipo === 'compra' ? proveedor : '', cuenta: (tipo === 'compra' || tipo === 'venta') ? cuenta : '' });
      onAviso?.({ compra: 'Compra registrada: el stock subió', cargo: 'Cargo registrado', descargo: 'Descargo registrado', venta: 'Venta registrada' }[tipo]);
      onCerrar();
    } catch (e) { console.error(e); setError('No se pudo guardar. Intenta de nuevo.'); } finally { setOcupado(false); }
  };
  return (
    <Modal titulo="Movimiento de stock" subtitulo="Elige el tipo y los productos" ancho="sm:max-w-xl" onCerrar={onCerrar}
      pie={(
        <div className="flex items-center gap-2">
          {total > 0 && <div className="mr-auto"><p className="text-[10px] font-extrabold uppercase text-slate-400">Total</p><p className="font-black text-slate-900 tabular-nums">{pesos(total)}</p></div>}
          <Boton variante="suave" onClick={onCerrar} className={total > 0 ? '' : 'flex-1'}>Cancelar</Boton>
          <Boton onClick={guardar} disabled={ocupado} className={total > 0 ? '' : 'flex-[2]'}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton>
        </div>
      )}>
      <div className="space-y-3.5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TIPOS_MANUALES.map(({ id, texto, ayuda, Icono, color }) => (
            <button key={id} type="button" onClick={() => { setTipo(id); setError(''); }} className={`vk-presion relative overflow-hidden text-left rounded-2xl p-2.5 ring-1 cursor-pointer transition-all duration-300 ${tipo === id ? 'ring-transparent text-white shadow-lg scale-[1.02]' : 'bg-white ring-slate-200 text-slate-700'}`}>
              {tipo === id && <span className={`absolute inset-0 bg-gradient-to-br ${color}`} />}
              <span className="relative"><Icono size={17} /><span className="block text-sm font-black mt-1">{texto}</span><span className={`block text-[10px] leading-tight ${tipo === id ? 'text-white/85' : 'text-slate-400'}`}>{ayuda}</span></span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar y agregar producto" className={`${claseInput} pl-9`} />
          {sugeridos.length > 0 && (
            <div className="vk-aparecer absolute z-10 left-0 right-0 mt-1 bg-white rounded-2xl shadow-xl ring-1 ring-slate-200 p-1">
              {sugeridos.map((p) => (
                <button key={p.id} type="button" onClick={() => agregar(p)} className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
                  <span className="text-sm font-bold text-slate-800 truncate">{p.nombre}</span><span className="text-[11px] font-bold text-slate-400 shrink-0">Stock {p.stock || 0}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {!lineas.length ? <p className="text-xs text-slate-400 text-center py-3">Busca los productos que entran o salen.</p> : (
          <div className="space-y-2">
            {lineas.map((l) => {
              const p = porId.get(l.id);
              if (!p) return null;
              const tras = (Number(p.stock) || 0) + num(l.cantidad) * TIPOS_MOVIMIENTO[tipo].signo;
              return (
                <div key={l.id} className="vk-aparecer rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-2.5">
                  <div className="flex items-center gap-2">
                    <p className="flex-1 min-w-0 text-sm font-extrabold text-slate-900 truncate">{p.nombre}</p>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${tras < 0 ? 'bg-rose-100 text-rose-700' : 'bg-white ring-1 ring-slate-200 text-slate-500'}`}>{p.stock || 0} → {tras}</span>
                    <button type="button" onClick={() => setLineas((x) => x.filter((y) => y.id !== l.id))} aria-label="Quitar" className="w-7 h-7 rounded-full hover:bg-white flex items-center justify-center text-slate-400 cursor-pointer"><X size={15} /></button>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex items-center bg-white rounded-xl ring-1 ring-slate-200">
                      <button type="button" onClick={() => cambiar(l.id, 'cantidad', Math.max(1, num(l.cantidad) - 1))} className="w-9 h-9 flex items-center justify-center text-slate-600 cursor-pointer" aria-label="Menos"><Minus size={14} /></button>
                      <input inputMode="numeric" value={l.cantidad} onChange={(e) => cambiar(l.id, 'cantidad', e.target.value.replace(/\D/g, ''))} className="w-12 text-center font-black text-[16px] sm:text-sm outline-none bg-transparent" aria-label="Cantidad" />
                      <button type="button" onClick={() => cambiar(l.id, 'cantidad', num(l.cantidad) + 1)} className="w-9 h-9 flex items-center justify-center text-slate-600 cursor-pointer" aria-label="Más"><Plus size={14} /></button>
                    </div>
                    {(tipo === 'compra' || tipo === 'venta') && (
                      <label className="flex-1 min-w-0">
                        <span className="sr-only">{tipo === 'compra' ? 'Costo unitario' : 'Precio unitario'}</span>
                        <input inputMode="numeric" value={tipo === 'compra' ? l.costo : l.precio} onChange={(e) => cambiar(l.id, tipo === 'compra' ? 'costo' : 'precio', e.target.value.replace(/\D/g, ''))}
                          placeholder={tipo === 'compra' ? 'Costo c/u' : 'Precio c/u'} className="w-full bg-white ring-1 ring-slate-200 rounded-xl px-3 py-2 text-[16px] sm:text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tipo === 'compra' && <Campo etiqueta="Proveedor"><input value={proveedor} onChange={(e) => setProveedor(e.target.value)} className={claseInput} /></Campo>}
        {(tipo === 'compra' || tipo === 'venta') && cuentas.length > 0 && (
          <Campo etiqueta={tipo === 'compra' ? 'Pagado con (sale de esta cuenta de la Caja)' : 'Cobrado en (entra a esta cuenta de la Caja)'}>
            <select value={cuenta} onChange={(e) => setCuenta(e.target.value)} className={claseInput}>{cuentas.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          </Campo>
        )}
        <Campo etiqueta={tipo === 'descargo' ? 'Motivo del descargo' : 'Nota (opcional)'}>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={tipo === 'descargo' ? 'Ej: producto dañado' : tipo === 'compra' ? 'Ej: factura 1234' : ''} className={claseInput} />
        </Campo>
        {error && <p className="text-sm font-bold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

// ---------- Pasar a Marketplace ----------
function ModalMarketplace({ est, producto, onCerrar, onAviso }) {
  const [f, setF] = useState({ precio: producto.precio || '', categoria: CATEGORIAS_MARKET.includes(producto.categoria) ? producto.categoria : 'Otros', descripcion: producto.descripcion || '', foto: producto.foto || '' });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const publicar = async () => {
    if (!num(f.precio)) { setError('Pon el precio de venta.'); return; }
    setOcupado(true);
    try { await publicarEnMarketplace(dbPanel, est, producto, f); onAviso?.('Publicado en el Marketplace y en tu link de reservas'); onCerrar(); } catch (e) { console.error(e); setError('No se pudo publicar. Intenta de nuevo.'); } finally { setOcupado(false); }
  };
  return (
    <Modal titulo={producto.marketplaceId ? 'Publicación en el Marketplace' : 'Pasar a Marketplace'} subtitulo={producto.nombre} onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" className="flex-1" onClick={onCerrar}>Cancelar</Boton><Boton className="flex-[2]" onClick={publicar} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Store size={16} />} {producto.marketplaceId ? 'Guardar' : 'Publicar'}</Boton></div>}>
      <div className="space-y-3">
        <div className="rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-3 text-xs text-sky-900 space-y-1">
          <p className="font-black text-sm">Así lo verán tus clientes</p>
          <p>• Aparece en el Marketplace de VISARKA y en la sección de productos de tu link de reservas.</p>
          <p>• Lo piden, pagan a tus métodos de pago y suben el comprobante. Tú lo apruebas en <b>Existencia → Ventas</b>.</p>
          <p>• Al aprobar se descuenta del stock ({producto.stock || 0} disponibles). Si se cancela, vuelve al stock.</p>
        </div>
        <div className="flex gap-3">
          <CampoFoto foto={f.foto} onFoto={(foto) => setF((x) => ({ ...x, foto }))} />
          <div className="flex-1 space-y-2.5 min-w-0">
            <Campo etiqueta="Precio para el cliente"><input inputMode="numeric" value={f.precio} onChange={(e) => setF((x) => ({ ...x, precio: e.target.value.replace(/\D/g, '') }))} className={claseInput} /></Campo>
            <Campo etiqueta="Categoría"><select value={f.categoria} onChange={(e) => setF((x) => ({ ...x, categoria: e.target.value }))} className={claseInput}>{CATEGORIAS_MARKET.map((c) => <option key={c}>{c}</option>)}</select></Campo>
          </div>
        </div>
        <Campo etiqueta="Descripción"><textarea rows={3} value={f.descripcion} onChange={(e) => setF((x) => ({ ...x, descripcion: e.target.value }))} placeholder="Para qué sirve, tamaño, aroma…" className={`${claseInput} resize-none`} /></Campo>
        {!f.foto && <p className="text-[11px] font-bold text-amber-700 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-2.5 py-1.5">Con foto se vende mucho más.</p>}
        {error && <p className="text-sm font-bold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}
