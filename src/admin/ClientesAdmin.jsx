import React, { useMemo, useState } from 'react';
import { Search, Users, MessageCircle } from 'lucide-react';
import { Encabezado, Vacio, claseInput } from '../barberias/ui';
import { estadoDe, pesos, precioDe } from '../barberias/utilBarberia';
import { fechaRegistro, nombreDe, normalizar } from './datosAdmin';

export default function ClientesAdmin({ datos }) {
  const [buscar, setBuscar] = useState('');
  const [limite, setLimite] = useState(40);

  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    const porCliente = new Map();
    datos.citas.forEach((c) => {
      if (!c.clienteId) return;
      const r = porCliente.get(c.clienteId) || { servicios: 0, gastado: 0, ultima: '' };
      if (estadoDe(c) === 'finalizada') { r.servicios += 1; r.gastado += precioDe(c); }
      if (String(c.fecha || '') > r.ultima) r.ultima = String(c.fecha || '').slice(0, 10);
      porCliente.set(c.clienteId, r);
    });
    return datos.clientes
      .filter((c) => !t || normalizar([nombreDe(c), c.email, c.telefono, c.zona, c.direccion].join(' ')).includes(t))
      .map((c) => ({ c, r: porCliente.get(c.id) || { servicios: 0, gastado: 0, ultima: '' }, f: fechaRegistro(c) }))
      .sort((a, b) => b.r.servicios - a.r.servicios || (b.f?.getTime() || 0) - (a.f?.getTime() || 0));
  }, [datos.clientes, datos.citas, buscar]);

  return (
    <div className="space-y-4">
      <Encabezado titulo="Clientes" texto={`${datos.clientes.length} cuentas de clientes que piden a domicilio y compran en el marketplace.`} />
      <label className="relative block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, correo, celular o zona" className={`${claseInput} pl-9`} aria-label="Buscar cliente" />
      </label>
      {lista.length === 0 ? <Vacio Icono={Users} titulo="No hay clientes con esa búsqueda" /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
          <ul className="divide-y divide-slate-100">
            {lista.slice(0, limite).map(({ c, r, f }) => (
              <li key={c.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-slate-900 truncate">{nombreDe(c)}</p>
                  <p className="text-[11px] text-slate-500 truncate">{[c.email, c.zona, c.direccion].filter(Boolean).join(' · ') || '—'}</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
                  <span><b className="text-slate-900 tabular-nums">{r.servicios}</b> servicios</span>
                  <span><b className="text-slate-900 tabular-nums">{pesos(r.gastado)}</b></span>
                  <span className="hidden sm:inline">{f ? `Desde ${f.toLocaleDateString('es-CO', { month: 'short', year: 'numeric' })}` : ''}</span>
                  {c.telefono && <a href={`https://wa.me/57${String(c.telefono).replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${nombreDe(c)}`} className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center"><MessageCircle size={15} /></a>}
                </div>
              </li>
            ))}
          </ul>
          {lista.length > limite && <button type="button" onClick={() => setLimite((l) => l + 40)} className="w-full py-3 text-sm font-bold text-blue-700 border-t border-slate-100 cursor-pointer">Ver más ({lista.length - limite})</button>}
        </div>
      )}
    </div>
  );
}
