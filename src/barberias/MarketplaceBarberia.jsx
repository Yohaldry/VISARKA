import React, { useEffect, useRef, useState } from 'react';
import { Camera, Eye, EyeOff, Loader2, Pencil, Plus, ShoppingBag, Trash2, Check, Package } from 'lucide-react';
import {
  CATEGORIAS_MARKET, borrarProducto, comprimirFoto, crearProducto, editarProducto, escucharProductosBarberia, pesos,
} from '../marketplace/datosMarketplace';
import { Boton, Campo, Encabezado, Modal, Vacio, claseInput } from './ui';

function ModalProducto({ uid, establecimiento, producto, onCerrar, onAviso }) {
  const [f, setF] = useState(() => ({
    nombre: producto?.nombre || '', descripcion: producto?.descripcion || '', precio: producto?.precio ? String(producto.precio) : '',
    categoria: producto?.categoria || CATEGORIAS_MARKET[0], foto: producto?.foto || '', activo: producto ? producto.activo !== false : true,
  }));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const archivo = useRef(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const elegirFoto = async (e) => {
    const a = e.target.files?.[0];
    if (!a) return;
    try { set('foto', await comprimirFoto(a)); } catch { setError('No se pudo leer la foto.'); }
  };

  const guardar = async () => {
    if (!f.nombre.trim()) return setError('Escribe el nombre del producto.');
    if (!(Number(f.precio) > 0)) return setError('Escribe el precio.');
    setGuardando(true);
    try {
      const datos = {
        nombre: f.nombre.trim().slice(0, 80), descripcion: f.descripcion.trim().slice(0, 300), precio: Number(f.precio),
        categoria: f.categoria, foto: f.foto, activo: f.activo,
        establecimientoId: uid, establecimientoNombre: establecimiento.nombre || 'Barbería', whatsapp: establecimiento.whatsapp || establecimiento.telefono || '',
      };
      if (producto) await editarProducto(producto.id, datos);
      else await crearProducto(datos);
      onAviso(producto ? 'Producto actualizado' : 'Producto publicado en el marketplace');
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar el producto.');
    } finally { setGuardando(false); }
  };

  return (
    <Modal titulo={producto ? 'Editar producto' : 'Publicar producto'} subtitulo="Se muestra en la página principal de VISARKA" onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={guardando} className="w-full py-3">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {producto ? 'Guardar' : 'Publicar'}</Boton>}>
      <div className="space-y-3.5">
        <button type="button" onClick={() => archivo.current?.click()} className="vk-presion w-full aspect-[16/10] rounded-2xl bg-slate-50 ring-1 ring-dashed ring-slate-300 overflow-hidden flex items-center justify-center cursor-pointer">
          {f.foto ? <img src={f.foto} alt="" className="w-full h-full object-cover" /> : <span className="text-slate-400 text-sm font-bold flex flex-col items-center gap-1.5"><Camera size={26} /> Agregar foto</span>}
        </button>
        <input ref={archivo} type="file" accept="image/*" onChange={elegirFoto} className="hidden" />
        <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder="Ej. Aceite para barba 30 ml" className={claseInput} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Precio (COP)"><input inputMode="numeric" value={f.precio} onChange={(e) => set('precio', e.target.value.replace(/\D/g, ''))} className={claseInput} /></Campo>
          <Campo etiqueta="Categoría"><select value={f.categoria} onChange={(e) => set('categoria', e.target.value)} className={claseInput}>{CATEGORIAS_MARKET.map((c) => <option key={c}>{c}</option>)}</select></Campo>
        </div>
        <Campo etiqueta="Descripción (opcional)"><textarea rows={3} value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} maxLength={300} className={`${claseInput} resize-none`} /></Campo>
        <label className="flex items-center justify-between gap-3 bg-slate-50 rounded-2xl px-3 py-2.5 cursor-pointer">
          <span className="text-sm font-bold text-slate-700">Visible en el marketplace</span>
          <input type="checkbox" checked={f.activo} onChange={(e) => set('activo', e.target.checked)} className="w-5 h-5 accent-blue-600" />
        </label>
        {!(establecimiento.whatsapp || establecimiento.telefono) && <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Agrega el WhatsApp de tu barbería en Ajustes para que los clientes puedan pedirte los productos.</p>}
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

export default function MarketplaceBarberia({ uid, establecimiento, onAviso }) {
  const [productos, setProductos] = useState(null);
  const [editando, setEditando] = useState(null);
  useEffect(() => escucharProductosBarberia(uid, setProductos, (e) => { console.error(e); setProductos([]); }), [uid]);

  const alternar = async (p) => {
    try { await editarProducto(p.id, { activo: p.activo === false }); onAviso(p.activo === false ? 'Producto visible' : 'Producto oculto'); } catch (e) { console.error(e); }
  };
  const borrar = async (p) => {
    try { await borrarProducto(p.id); onAviso('Producto eliminado'); } catch (e) { console.error(e); onAviso('No se pudo eliminar.'); }
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Marketplace" texto="Publica tus productos en la página principal de VISARKA. Los clientes te los piden por WhatsApp.">
        <Boton onClick={() => setEditando({})}><Plus size={16} /> Publicar producto</Boton>
      </Encabezado>
      {productos === null ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="vk-esqueleto h-64 rounded-3xl" />)}</div>
      ) : productos.length === 0 ? (
        <Vacio Icono={ShoppingBag} titulo="Aún no publicas productos" texto="Ceras, aceites, shampoo, kits… publícalos y aparecerán en el marketplace del inicio." accion={<Boton onClick={() => setEditando({})}><Plus size={16} /> Publicar el primero</Boton>} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {productos.map((p) => (
            <article key={p.id} className={`bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm flex flex-col ${p.activo === false ? 'opacity-60' : ''}`}>
              <div className="relative aspect-square bg-slate-100">
                {p.foto ? <img src={p.foto} alt={p.nombre} className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-slate-300"><Package size={36} /></span>}
                <span className={`absolute left-2 top-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${p.activo === false ? 'bg-slate-900 text-white' : 'bg-emerald-500 text-white'}`}>{p.activo === false ? 'Oculto' : 'Publicado'}</span>
              </div>
              <div className="p-3 flex-1 flex flex-col">
                <p className="text-sm font-extrabold text-slate-900 line-clamp-2">{p.nombre}</p>
                <p className="text-[11px] text-slate-500">{p.categoria}</p>
                <p className="font-black text-blue-700 mt-1">{pesos(p.precio)}</p>
                <div className="grid grid-cols-3 gap-1.5 mt-auto pt-2">
                  <button type="button" onClick={() => setEditando(p)} aria-label="Editar" className="vk-presion h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"><Pencil size={14} /></button>
                  <button type="button" onClick={() => alternar(p)} aria-label={p.activo === false ? 'Mostrar' : 'Ocultar'} className="vk-presion h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer">{p.activo === false ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                  <button type="button" onClick={() => borrar(p)} aria-label="Eliminar" className="vk-presion h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {editando && <ModalProducto uid={uid} establecimiento={establecimiento} producto={editando.id ? editando : null} onCerrar={() => setEditando(null)} onAviso={onAviso} />}
    </div>
  );
}
