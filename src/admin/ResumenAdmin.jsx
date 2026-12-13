import React, { useMemo, useState } from 'react';
import { Store, Users, Scissors, TrendingUp, UserPlus, ShieldOff, ChevronRight } from 'lucide-react';
import { AvatarBarbero, Encabezado, Kpi } from '../barberias/ui';
import { isoFecha, pesos } from '../barberias/utilBarberia';
import { facturacion, fechaRegistro, nombreDe, quincenaAnterior, quincenaDe } from './datosAdmin';
import { BarrasTop, Filtros } from './uiAdmin';
import { rangoUltimosDias } from '../components/rankingFacturacion';

const PERIODOS = [['ultimos30', 'Últimos 30 días'], ['quincena', 'Esta quincena'], ['anterior', 'Quincena pasada'], ['mes', 'Este mes'], ['anio', 'Este año']];

export function rangoAdmin(periodo) {
  const hoy = new Date();
  if (periodo === 'ultimos30') return rangoUltimosDias(30, hoy);
  if (periodo === 'previos30') { const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 30); return rangoUltimosDias(30, h); }
  if (periodo === 'quincena') { const q = quincenaDe(); return [q.desde, q.hasta]; }
  if (periodo === 'anterior') { const q = quincenaAnterior(quincenaDe()); return [q.desde, q.hasta]; }
  if (periodo === 'mes') return [isoFecha(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), isoFecha(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0))];
  return [`${hoy.getFullYear()}-01-01`, `${hoy.getFullYear()}-12-31`];
}

export default function ResumenAdmin({ datos, ir, onFicha }) {
  const { profesionales, establecimientos, clientes, marketplace } = datos;
  const [periodo, setPeriodo] = useState('ultimos30');

  const actual = useMemo(() => facturacion(datos, rangoAdmin(periodo)), [datos, periodo]);
  const qAct = useMemo(() => facturacion(datos, rangoAdmin('ultimos30')), [datos]);
  const qAnt = useMemo(() => facturacion(datos, rangoAdmin('previos30')), [datos]);
  const variacion = qAnt.bruto ? Math.round(((qAct.bruto - qAnt.bruto) / qAnt.bruto) * 100) : null;

  const top = actual.barberos.filter((b) => b.bruto > 0).slice(0, 4).map((b) => ({
    id: b.barbero.id,
    nombre: nombreDe(b.barbero),
    valor: b.bruto,
    avatar: <AvatarBarbero b={b.barbero} tam="w-9 h-9 text-xs" />,
    detalle: `${b.servicios} servicio${b.servicios === 1 ? '' : 's'} · ganancia del barbero ${pesos(b.comision)}`,
    ayuda: `${nombreDe(b.barbero)}: ${pesos(b.bruto)} facturado`,
  }));

  const inhabilitados = profesionales.filter((p) => p.inhabilitado).length + establecimientos.filter((e) => e.inhabilitado).length;
  const hace30 = Date.now() - 30 * 864e5;
  const nuevos = [
    ...profesionales.map((p) => ({ id: `p${p.id}`, tipo: 'Barbero', nombre: nombreDe(p), f: fechaRegistro(p), item: p })),
    ...establecimientos.map((e) => ({ id: `e${e.id}`, tipo: 'Barbería', nombre: e.nombre || 'Barbería', f: fechaRegistro(e) })),
    ...clientes.map((c) => ({ id: `c${c.id}`, tipo: 'Cliente', nombre: nombreDe(c), f: fechaRegistro(c) })),
  ].filter((x) => x.f && x.f.getTime() >= hace30).sort((a, b) => b.f - a.f).slice(0, 8);

  return (
    <div className="space-y-5">
      <Encabezado titulo="Resumen" texto={`Barberos, barberías y clientes de VISARKA · quincena ${quincenaDe().txt}`} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi destacado titulo="Facturado · últimos 30 días" valor={pesos(qAct.bruto)} detalle={variacion == null ? `${qAct.finalizadas} servicios` : `${qAct.finalizadas} servicios · ${variacion >= 0 ? '+' : ''}${variacion}% vs. 30 días antes`} Icono={TrendingUp} />
        <Kpi titulo="Barberos" valor={profesionales.length} detalle={`${profesionales.filter((p) => p.activodomicilios).length} con domicilios activos`} Icono={Scissors} />
        <Kpi titulo="Barberías" valor={establecimientos.length} detalle={`${marketplace.length} productos en el marketplace`} Icono={Store} color="bg-indigo-50 text-indigo-600" />
        <Kpi titulo="Clientes" valor={clientes.length} detalle={inhabilitados ? `${inhabilitados} cuentas inhabilitadas` : 'Ninguna cuenta inhabilitada'} Icono={Users} color="bg-emerald-50 text-emerald-600" />
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <section className="lg:col-span-3 bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-black text-slate-900">Top 4 · barberos con más facturación</h2>
              <p className="text-xs text-slate-500">Servicios finalizados y registrados en la billetera.</p>
            </div>
            <Filtros etiqueta="Periodo del top" opciones={PERIODOS} valor={periodo} onCambiar={setPeriodo} />
          </div>
          <BarrasTop filas={top} vacio="Ningún barbero ha facturado en este periodo." />
          {top.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Total del periodo: <b className="text-slate-900">{pesos(actual.bruto)}</b> · {actual.finalizadas} servicios · ticket promedio {pesos(actual.ticket)}</span>
              <button type="button" onClick={() => ir('profesionales')} className="font-bold text-blue-700 flex items-center gap-0.5 cursor-pointer">Ver todos <ChevronRight size={14} /></button>
            </div>
          )}
        </section>

        <section className="lg:col-span-2 bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
          <h2 className="font-black text-slate-900 flex items-center gap-2"><UserPlus size={16} className="text-blue-600" /> Registros de los últimos 30 días</h2>
          {nuevos.length === 0 ? <p className="text-sm text-slate-500 py-6 text-center">Sin registros nuevos.</p> : (
            <ul className="mt-3 divide-y divide-slate-100">
              {nuevos.map((n) => (
                <li key={n.id}>
                  <button type="button" disabled={!n.item} onClick={() => n.item && onFicha(n.item)} className="w-full flex items-center gap-3 py-2.5 text-left cursor-pointer disabled:cursor-default">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${n.tipo === 'Barbero' ? 'bg-blue-50 text-blue-700' : n.tipo === 'Barbería' ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'}`}>{n.tipo}</span>
                    <span className="flex-1 min-w-0 text-sm font-bold text-slate-800 truncate">{n.nombre}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{n.f.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {inhabilitados > 0 && (
            <button type="button" onClick={() => ir('profesionales', 'inhabilitados')} className="vk-presion mt-3 w-full flex items-center gap-2 bg-rose-50 text-rose-700 rounded-2xl px-3 py-2.5 text-sm font-bold cursor-pointer">
              <ShieldOff size={16} /> {inhabilitados} cuenta{inhabilitados === 1 ? '' : 's'} inhabilitada{inhabilitados === 1 ? '' : 's'} <ChevronRight size={14} className="ml-auto" />
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
