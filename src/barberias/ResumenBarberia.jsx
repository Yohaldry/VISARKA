import React, { useMemo } from 'react';
import {
  CalendarCheck, CheckCircle2, Clock, Wallet, XCircle, TrendingUp, ChevronRight, Plus, AlertTriangle, Coffee, Package,
} from 'lucide-react';
import {
  ESTADOS, barberoDe, bloqueosDelDia, calcularFinanzas, citasDelDia, clienteDe, hoyISO, hora12, nombreBarbero, pesos, servicioDe, turnoBarbero, fechaLarga,
} from './utilBarberia';
import { MapaDia } from './AgendaBarberia';
import { AvatarBarbero, Boton, Kpi } from './ui';
import EnlaceReservas from './EnlaceReservas';

export default function ResumenBarberia({ uid, establecimiento, equipo, activos, citas, registros, gastos, onCita, onNueva, ir }) {
  const hoy = hoyISO();
  const delDia = useMemo(() => citasDelDia(citas, hoy), [citas, hoy]);
  const fin = useMemo(() => calcularFinanzas({ citas, registros, gastos, equipo: activos, rango: [hoy, hoy] }), [citas, registros, gastos, activos, hoy]);
  const minAhora = new Date().getHours() * 60 + new Date().getMinutes();
  const proximas = delDia.filter((c) => ['pendiente', 'confirmada', 'en_servicio'].includes(c._est) && c._ini + c._dur >= minAhora).slice(0, 5);
  const pendientesVinculo = equipo.filter((b) => b.estadoVinculacion === 'pendiente');
  const bajoStock = (establecimiento.inventario || []).filter((p) => Number(p.stock) <= Number(p.stockMinimo ?? 5));
  const activas = delDia.filter((c) => !['cancelada', 'inasistente', 'bloqueado'].includes(c._est));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-slate-500">{fechaLarga(hoy)}</p>
          <h1 className="text-2xl sm:text-[1.75rem] font-black text-slate-900 tracking-tight">Hola, {establecimiento.nombre || 'tu barbería'} 👋</h1>
        </div>
        <div className="flex gap-2">
          <Boton variante="borde" onClick={() => ir('agenda')}><CalendarCheck size={16} /> Ver agenda</Boton>
          <Boton onClick={() => onNueva({ fecha: hoy })}><Plus size={16} /> Nueva cita</Boton>
        </div>
      </div>

      <EnlaceReservas uid={uid} establecimiento={establecimiento} activos={activos} ir={ir} />

      {(pendientesVinculo.length > 0 || bajoStock.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-2">
          {pendientesVinculo.length > 0 && (
            <button type="button" onClick={() => ir('equipo')} className="vk-presion bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3 flex items-center gap-3 text-left cursor-pointer">
              <AlertTriangle size={18} className="text-amber-600 shrink-0" />
              <span className="text-sm text-amber-900 flex-1"><b>{pendientesVinculo.length}</b> barbero(s) aún no aceptan tu invitación.</span>
              <ChevronRight size={16} className="text-amber-500" />
            </button>
          )}
          {bajoStock.length > 0 && (
            <button type="button" onClick={() => ir('inventario')} className="vk-presion bg-rose-50 ring-1 ring-rose-200 rounded-2xl p-3 flex items-center gap-3 text-left cursor-pointer">
              <Package size={18} className="text-rose-600 shrink-0" />
              <span className="text-sm text-rose-900 flex-1"><b>{bajoStock.length}</b> producto(s) con stock bajo.</span>
              <ChevronRight size={16} className="text-rose-500" />
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="col-span-2 lg:col-span-1"><Kpi destacado titulo="Producido del día" valor={pesos(fin.bruto)} detalle={`Utilidad barbería ${pesos(fin.bruto - fin.comisiones)}`} Icono={Wallet} /></div>
        <Kpi titulo="Citas hoy" valor={activas.length} detalle={`${proximas.length} por atender`} Icono={CalendarCheck} />
        <Kpi titulo="Finalizadas" valor={fin.finalizadas} detalle={`Ticket prom. ${pesos(fin.ticket)}`} Icono={CheckCircle2} color="bg-emerald-50 text-emerald-600" />
        <Kpi titulo="Canceladas" valor={fin.canceladas} detalle={`${fin.inasistencias} no asistieron`} Icono={XCircle} color="bg-rose-50 text-rose-600" />
        <Kpi titulo="Comisiones" valor={pesos(fin.comisiones)} detalle="A pagar a barberos" Icono={TrendingUp} color="bg-violet-50 text-violet-600" />
      </div>

      <div className="grid xl:grid-cols-[1fr_20rem] gap-4">
        <section className="min-w-0">
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="font-black text-slate-900">Mapa del día</h2>
            <button type="button" onClick={() => ir('agenda')} className="text-xs font-bold text-blue-700 flex items-center gap-0.5 cursor-pointer">Abrir agenda <ChevronRight size={14} /></button>
          </div>
          <MapaDia compacto establecimiento={establecimiento} barberos={activos} citas={delDia} bloqueos={bloqueosDelDia(citas, hoy)} fecha={hoy} onCita={onCita} onHueco={(barberoId, hora) => onNueva({ fecha: hoy, barberoId, hora })} />
        </section>

        <div className="space-y-4">
          <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm">
            <h2 className="font-black text-slate-900 flex items-center gap-2"><Clock size={16} className="text-blue-600" /> Próximas citas</h2>
            {proximas.length === 0 ? <p className="text-sm text-slate-500 mt-2">No hay más citas por atender hoy.</p> : (
              <ul className="mt-2 space-y-1">
                {proximas.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onCita(c)} className="w-full flex items-center gap-2.5 py-2 px-2 -mx-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
                      <span className="text-xs font-black text-slate-900 w-16 shrink-0 tabular-nums">{hora12(c._ini)}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-slate-900 truncate">{clienteDe(c)}</span>
                        <span className="block text-[11px] text-slate-500 truncate">{servicioDe(c)} · {nombreBarbero(activos.find((b) => b.id === barberoDe(c)) || { nombre: c.barberoName }).split(' ')[0]}</span>
                      </span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${ESTADOS[c._est].bloque}`} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-slate-900">Barberos hoy</h2>
              <button type="button" onClick={() => ir('equipo')} className="text-xs font-bold text-blue-700 cursor-pointer">Turnos</button>
            </div>
            {activos.length === 0 ? <p className="text-sm text-slate-500 mt-2">Vincula a tus barberos en Equipo.</p> : (
              <ul className="mt-2 space-y-2">
                {activos.map((b) => {
                  const t = turnoBarbero(establecimiento, b.id, hoy);
                  const fila = fin.barberos.find((x) => x.barbero.id === b.id);
                  const suyas = activas.filter((c) => barberoDe(c) === b.id).length;
                  return (
                    <li key={b.id} className="flex items-center gap-2.5">
                      <AvatarBarbero b={b} tam="w-9 h-9 text-xs" anillo={t.trabaja ? 'ring-2 ring-emerald-400' : 'grayscale opacity-60'} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-slate-900 truncate">{nombreBarbero(b)}</span>
                        <span className={`block text-[11px] font-semibold truncate ${t.trabaja ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {t.trabaja ? <>Trabaja {hora12(t.inicio)} – {hora12(t.fin)} · {suyas} citas</> : <><Coffee size={11} className="inline -mt-0.5" /> {t.motivo}</>}
                        </span>
                      </span>
                      <span className="text-xs font-black text-slate-900 tabular-nums">{pesos(fila?.bruto || 0)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {fin.finalizadas > 0 && (
            <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm">
              <h2 className="font-black text-slate-900">Caja de hoy por método</h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                {Object.entries(fin.metodos).map(([m, v]) => (
                  <li key={m} className="flex justify-between"><span className="block first-letter:uppercase text-slate-600">{m}</span><span className="font-extrabold text-slate-900 tabular-nums">{pesos(v)}</span></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
