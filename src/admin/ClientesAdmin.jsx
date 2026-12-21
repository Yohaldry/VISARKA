import { numeroWhatsApp } from '../components/ubicacion/moneda';
import React, { useMemo, useState } from 'react';
import { Search, Users, MessageCircle } from 'lucide-react';
import { Vacio, claseInput } from '../barberias/ui';
import { cantidadServicios, estadoDe, pesos, precioDe } from '../barberias/utilBarberia';
import { fechaRegistro, nombreDe, normalizar } from './datosAdmin';
import { Filtros } from './uiAdmin';

const FILTROS = [['todos', 'Todos'], ['solo', 'Solo clientes'], ['profesional', 'Profesionales'], ['establecimiento', 'Establecimientos']];

// Clientes: primero los que solo son clientes; los que además tienen panel de profesional
// o de establecimiento llevan su etiqueta y van después.
export default function ClientesAdmin({ datos }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [limite, setLimite] = useState(60);

  const { lista, solos } = useMemo(() => {
    const t = normalizar(buscar.trim());
    const pros = new Set(datos.profesionales.map((p) => p.id));
    const ests = new Set(datos.establecimientos.map((e) => e.duenoId || e.id));
    const porCliente = new Map();
    datos.citas.forEach((c) => {
      if (!c.clienteId) return;
      const r = porCliente.get(c.clienteId) || { servicios: 0, gastado: 0 };
      if (estadoDe(c) === 'finalizada') { r.servicios += cantidadServicios(c); r.gastado += precioDe(c); }
      porCliente.set(c.clienteId, r);
    });
    const todos = datos.clientes.map((c) => {
      const pro = pros.has(c.id); const est = ests.has(c.id);
      return { c, pro, est, solo: !pro && !est, r: porCliente.get(c.id) || { servicios: 0, gastado: 0 }, f: fechaRegistro(c) };
    });
    return {
      solos: todos.filter((x) => x.solo).length,
      lista: todos
        .filter((x) => filtro === 'todos' || (filtro === 'solo' && x.solo) || (filtro === 'profesional' && x.pro) || (filtro === 'establecimiento' && x.est))
        .filter(({ c }) => !t || normalizar([nombreDe(c), c.email, c.telefono, c.zona, c.direccion, c.ciudad].join(' ')).includes(t))
        .sort((a, b) => Number(b.solo) - Number(a.solo) || b.r.servicios - a.r.servicios || (b.f?.getTime() || 0) - (a.f?.getTime() || 0)),
    };
  }, [datos.clientes, datos.citas, datos.profesionales, datos.establecimientos, buscar, filtro]);

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">Clientes</h1>
        <p className="text-xs text-slate-500">{datos.clientes.length} cuentas · {solos} solo clientes</p>
      </div>
      <label className="relative block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, correo, celular o zona" className={`${claseInput} pl-9`} aria-label="Buscar cliente" />
      </label>
      <Filtros etiqueta="Filtrar clientes" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />
      {lista.length === 0 ? <Vacio Icono={Users} titulo="No hay clientes con esa búsqueda" /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
          <ul className="divide-y divide-slate-100">
            {lista.slice(0, limite).map(({ c, r, f, pro, est }) => (
              <li key={c.id} className="px-3 py-2 flex items-center gap-2.5">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${pro || est ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>{nombreDe(c).slice(0, 1).toUpperCase()}</span>
                <div className="flex-1 min-w-0">
                  <p className="flex items-center gap-1 min-w-0">
                    <span className="text-[13.5px] font-extrabold text-slate-900 truncate">{nombreDe(c)}</span>
                    {pro && <span className="shrink-0 text-[9px] font-black px-1.5 py-px rounded-full bg-blue-100 text-blue-700">Profesional</span>}
                    {est && <span className="shrink-0 text-[9px] font-black px-1.5 py-px rounded-full bg-violet-100 text-violet-700">Establecimiento</span>}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{[c.email, c.zona || c.ciudad, f && `desde ${f.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' })}`].filter(Boolean).join(' · ') || '—'}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-[12.5px] font-black tabular-nums ${r.gastado ? 'text-slate-900' : 'text-slate-300'}`}>{pesos(r.gastado)}</p>
                  <p className="text-[10px] text-slate-500 tabular-nums">{r.servicios} serv.</p>
                </div>
                {c.telefono ? <a href={`https://wa.me/${numeroWhatsApp(String(c.telefono).replace(/\D/g, '').slice(-10), c.pais || 'Colombia')}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${nombreDe(c)}`} className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"><MessageCircle size={14} /></a> : <span className="w-8 shrink-0" />}
              </li>
            ))}
          </ul>
          {lista.length > limite && <button type="button" onClick={() => setLimite((l) => l + 60)} className="w-full py-3 text-sm font-bold text-blue-700 border-t border-slate-100 cursor-pointer">Ver más ({lista.length - limite})</button>}
        </div>
      )}
    </div>
  );
}
