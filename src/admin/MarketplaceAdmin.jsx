import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Package, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { Boton, Encabezado, Modal, Vacio, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { eliminarProducto, normalizar, ocultarProducto } from './datosAdmin';
import { Filtros } from './uiAdmin';

export default function MarketplaceAdmin({ datos, onAviso }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [borrar, setBorrar] = useState(null);

  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    return datos.marketplace
      .filter((p) => filtro === 'todos' || (filtro === 'visibles' && p.activo !== false) || (filtro === 'ocultos' && p.activo === false))
      .filter((p) => !t || normalizar([p.nombre, p.categoria, p.establecimientoNombre].join(' ')).includes(t))
      .sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0));
  }, [datos.marketplace, filtro, buscar]);

  const alternar = async (p) => {
    try { await ocultarProducto(p.id, p.activo === false); onAviso(p.activo === false ? 'Producto visible' : 'Producto oculto del marketplace'); } catch (e) { console.error(e); onAviso('No se pudo cambiar el producto.'); }
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Marketplace" texto={`${datos.marketplace.length} productos publicados por los establecimientos.`} />
      <div className="flex flex-col lg:flex-row gap-2">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto o establecimiento" className={`${claseInput} pl-9`} aria-label="Buscar producto" />
        </label>
        <Filtros etiqueta="Filtrar productos" opciones={[['todos', 'Todos'], ['visibles', 'Visibles'], ['ocultos', 'Ocultos']]} valor={filtro} onCambiar={setFiltro} />
      </div>
      {lista.length === 0 ? <Vacio Icono={ShoppingBag} titulo="No hay productos" /> : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {lista.map((p) => (
            <article key={p.id} className={`bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm flex flex-col ${p.activo === false ? 'opacity-60' : ''}`}>
              <div className="aspect-square bg-slate-100">{p.foto ? <img src={p.foto} alt={p.nombre} loading="lazy" className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-slate-300"><Package size={32} /></span>}</div>
              <div className="p-3 flex-1 flex flex-col">
                <p className="text-sm font-extrabold text-slate-900 line-clamp-2">{p.nombre}</p>
                <p className="text-[11px] text-slate-500 truncate">{p.establecimientoNombre || 'Establecimiento'} · {p.categoria}</p>
                <p className="font-black text-blue-700 mt-1">{pesos(p.precio)}</p>
                <div className="grid grid-cols-2 gap-1.5 mt-auto pt-2">
                  <button type="button" onClick={() => alternar(p)} aria-label={p.activo === false ? 'Mostrar' : 'Ocultar'} className="vk-presion h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer">{p.activo === false ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                  <button type="button" onClick={() => setBorrar(p)} aria-label="Eliminar" className="vk-presion h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {borrar && (
        <Modal titulo="Eliminar producto" subtitulo={borrar.nombre} onCerrar={() => setBorrar(null)}
          pie={<Boton variante="peligro" className="w-full py-3" onClick={async () => { try { await eliminarProducto(borrar.id); onAviso('Producto eliminado'); } catch (e) { console.error(e); onAviso('No se pudo eliminar.'); } setBorrar(null); }}><Trash2 size={16} /> Eliminar definitivamente</Boton>}>
          <p className="text-sm text-slate-600">Se borra del marketplace de VISARKA y del panel de {borrar.establecimientoNombre || 'el establecimiento'}. Si solo quieres retirarlo un tiempo, mejor ocúltalo.</p>
        </Modal>
      )}
    </div>
  );
}
