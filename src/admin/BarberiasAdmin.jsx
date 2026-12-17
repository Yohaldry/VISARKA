import React, { useMemo, useState } from 'react';
import { Search, Store } from 'lucide-react';
import { Vacio, claseInput } from '../barberias/ui';
import { facturacion, normalizar } from './datosAdmin';
import { Filtros, FilaCuenta, ordenarPorMovimiento, PERIODOS_LISTA, rangoAdmin } from './uiAdmin';
import { estadoMembresia } from '../barberias/membresia';
import { citasDeBarberia, periodosDeBarberia, registrosDeBarberia } from '../barberias/vinculaciones';
import { CATEGORIAS, categoriaDe, tieneCategoria } from '../barberias/categorias';

const FILTROS = [['todos', 'Todos'], ...CATEGORIAS.map((c) => [c.id, `${c.emoji} ${c.plural}`]), ['sinCategoria', 'Sin categoría'], ['inhabilitados', 'Inhabilitados']];

// Facturación de un establecimiento, con la misma regla que su panel: sus citas y lo que su equipo
// hizo mientras estuvo vinculado. Lo que un barbero facturó como independiente no se le suma.
function facturacionDe(e, datos, rango) {
  const equipo = datos.profesionales.filter((p) => (p.establecimientoId || p.establecimiento) === e.id);
  const activos = equipo.filter((p) => p.estadoVinculacion !== 'pendiente');
  const historial = (datos.vinculaciones || []).filter((h) => h.establecimientoId === e.id);
  const periodos = periodosDeBarberia(activos, historial);
  return {
    equipo,
    fin: facturacion({
      profesionales: equipo,
      citas: citasDeBarberia(datos.citas, periodos, e.id),
      wallet: registrosDeBarberia(datos.wallet, periodos),
    }, rango),
  };
}
export { facturacionDe };

// Establecimientos: lista compacta. Al tocar uno se abre su panel completo, tal como lo ve el dueño.
export default function EstablecimientosAdmin({ datos, actividad, onVerEst }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [periodo, setPeriodo] = useState('ultimos30');

  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    const rango = rangoAdmin(periodo);
    const filas = datos.establecimientos
      .filter((e) => filtro === 'todos' || (filtro === 'inhabilitados' && e.inhabilitado) || (filtro === 'sinCategoria' && !tieneCategoria(e)) || (tieneCategoria(e) && e.categoria === filtro))
      .filter((e) => !t || normalizar([e.nombre, e.email, e.direccion, e.ciudad, e.barrio, e.whatsapp].join(' ')).includes(t))
      .map((e) => {
        const { equipo, fin } = facturacionDe(e, datos, rango);
        return { id: e.id, item: e, equipo, bruto: fin.bruto, servicios: fin.finalizadas, dias: actividad.establecimientos.get(e.id)?.dias ?? 9999 };
      });
    return ordenarPorMovimiento(filas, (x) => x.item.nombre || '');
  }, [datos, filtro, buscar, periodo, actividad]);

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">Establecimientos</h1>
        <p className="text-xs text-slate-500">{datos.establecimientos.length} cuentas · toca uno para ver su panel completo</p>
      </div>
      <label className="relative block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar establecimiento, dirección o ciudad" className={`${claseInput} pl-9`} aria-label="Buscar establecimiento" />
      </label>
      <Filtros etiqueta="Periodo" opciones={PERIODOS_LISTA} valor={periodo} onCambiar={setPeriodo} />
      <Filtros etiqueta="Filtrar establecimientos" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />

      {lista.length === 0 ? <Vacio Icono={Store} titulo="No hay establecimientos con ese filtro" /> : (
        <ul className="bg-white ring-1 ring-slate-200/80 rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-100">
          {lista.map((x, n) => {
            const e = x.item;
            const cat = categoriaDe(e);
            const m = estadoMembresia(e);
            return (
              <FilaCuenta key={x.id} fila={x} anterior={lista[n - 1]} onAbrir={() => onVerEst(e)}
                avatar={(
                  <span className="relative w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 overflow-hidden">
                    {e.foto ? <img src={e.foto} alt="" className="w-full h-full object-cover" /> : <Store size={16} />}
                    <span className="absolute -bottom-0.5 -right-0.5 text-[11px] leading-none">{cat.emoji}</span>
                  </span>
                )}
                nombre={e.nombre || 'Sin nombre'}
                sub={[tieneCategoria(e) ? cat.nombre : 'Sin categoría', `${x.equipo.length} prof.`, e.ciudad].filter(Boolean).join(' · ')}
                etiquetas={[e.duenoId && ['Sucursal', 'bg-indigo-100 text-indigo-700'], m.enPrueba ? ['Prueba', 'bg-sky-100 text-sky-700'] : !m.gratis && ['Plan', 'bg-emerald-100 text-emerald-700']]} />
            );
          })}
        </ul>
      )}
    </div>
  );
}
