import React, { useMemo, useState } from 'react';
import { Store, Users, Scissors, UserPlus, ShieldOff, ChevronRight, Crown, Gift, Moon, Sparkles } from 'lucide-react';
import { AvatarBarbero } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { facturacion, fechaRegistro, nombreDe } from './datosAdmin';
import { BarrasTop, Filtros, PERIODOS_LISTA, rangoAdmin } from './uiAdmin';
import { facturacionDe } from './BarberiasAdmin';
import { categoriaDe } from '../barberias/categorias';
import { DIAS_DEPURACION } from '../components/actividad';


// Inicio del administrador: lo que hay por revisar, las cuentas y el top individual de
// profesionales y establecimientos. No muestra totales globales de la plataforma.
export default function ResumenAdmin({ datos, actividad, ir, onFicha, onVerEst, depuradas = [], pagosPorAprobar = 0, retirosPendientes = 0 }) {
  const { profesionales, establecimientos, clientes } = datos;
  const [periodo, setPeriodo] = useState('ultimos30');
  const [vista, setVista] = useState('profesionales');
  const rango = useMemo(() => rangoAdmin(periodo), [periodo]);

  const topPro = useMemo(() => facturacion(datos, rango).barberos.filter((b) => b.bruto > 0).slice(0, 5).map((b) => ({
    id: b.barbero.id,
    nombre: nombreDe(b.barbero),
    valor: b.bruto,
    avatar: <AvatarBarbero b={b.barbero} tam="w-8 h-8 text-[10px]" />,
    detalle: `${b.servicios} servicio${b.servicios === 1 ? '' : 's'} · ganancia ${pesos(b.comision)}`,
    item: b.barbero,
  })), [datos, rango]);
  const topEst = useMemo(() => establecimientos.map((e) => ({ e, fin: facturacionDe(e, datos, rango).fin }))
    .filter((x) => x.fin.bruto > 0).sort((a, b) => b.fin.bruto - a.fin.bruto).slice(0, 5)
    .map(({ e, fin }) => ({
      id: e.id, nombre: e.nombre || 'Establecimiento', valor: fin.bruto, item: e,
      avatar: <span className="w-8 h-8 rounded-lg bg-slate-900 text-white overflow-hidden flex items-center justify-center shrink-0">{e.foto ? <img src={e.foto} alt="" className="w-full h-full object-cover" /> : <Store size={14} />}</span>,
      detalle: `${categoriaDe(e).nombre} · ${fin.finalizadas} servicio${fin.finalizadas === 1 ? '' : 's'}`,
    })), [datos, establecimientos, rango]);

  const enPausa = [...profesionales.map((p) => ({ p, tipo: 'profesional' })), ...establecimientos.map((p) => ({ p, tipo: 'establecimiento' }))].filter((x) => x.p.inhabilitado && x.p.inhabilitadoPorInactividad);
  const inhabilitados = profesionales.filter((p) => p.inhabilitado).length + establecimientos.filter((e) => e.inhabilitado).length;
  const activos = (lista, mapa) => lista.filter((x) => !x.inhabilitado && (mapa.get(x.id)?.dias ?? 9999) < 5).length;
  const hace30 = Date.now() - 30 * 864e5;
  const nuevos = [
    ...profesionales.map((p) => ({ id: `p${p.id}`, tipo: 'Profesional', nombre: nombreDe(p), f: fechaRegistro(p), abrir: () => onFicha(p) })),
    ...establecimientos.map((e) => ({ id: `e${e.id}`, tipo: 'Establecimiento', nombre: e.nombre || 'Establecimiento', f: fechaRegistro(e), abrir: () => onVerEst(e) })),
    ...clientes.map((c) => ({ id: `c${c.id}`, tipo: 'Cliente', nombre: nombreDe(c), f: fechaRegistro(c) })),
  ].filter((x) => x.f && x.f.getTime() >= hace30).sort((a, b) => b.f - a.f).slice(0, 6);

  const pendientes = [
    pagosPorAprobar > 0 && { id: 'membresias', Icono: Crown, txt: `${pagosPorAprobar} pago${pagosPorAprobar === 1 ? '' : 's'} de membresía por aprobar`, color: 'bg-amber-50 text-amber-800 ring-amber-200' },
    retirosPendientes > 0 && { id: 'referidos', Icono: Gift, txt: `${retirosPendientes} retiro${retirosPendientes === 1 ? '' : 's'} de referidos por pagar`, color: 'bg-violet-50 text-violet-800 ring-violet-200' },
  ].filter(Boolean);

  const cuentas = [
    { id: 'profesionales', Icono: Scissors, txt: 'Profesionales', n: profesionales.length, sub: `${activos(profesionales, actividad.profesionales)} activos esta semana`, color: 'text-blue-600 bg-blue-50' },
    { id: 'establecimientos', Icono: Store, txt: 'Establecimientos', n: establecimientos.length, sub: `${activos(establecimientos, actividad.establecimientos)} activos esta semana`, color: 'text-violet-600 bg-violet-50' },
    { id: 'clientes', Icono: Users, txt: 'Clientes', n: clientes.length, sub: `${clientes.filter((c) => { const f = fechaRegistro(c); return f && f.getTime() >= hace30; }).length} nuevos en 30 días`, color: 'text-emerald-600 bg-emerald-50' },
  ];
  const top = vista === 'profesionales' ? topPro : topEst;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">Hola 👋</h1>
        <p className="text-xs text-slate-500 first-letter:uppercase">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>

      {pendientes.length > 0 && (
        <div className="space-y-2">
          {pendientes.map(({ id, Icono, txt, color }) => (
            <button key={id} type="button" onClick={() => ir(id)} className={`vk-presion w-full flex items-center gap-2.5 rounded-2xl ring-1 px-3 py-3 text-sm font-extrabold text-left cursor-pointer ${color}`}>
              <Icono size={18} className="shrink-0" /> <span className="flex-1">{txt}</span> <ChevronRight size={16} />
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {cuentas.map(({ id, Icono, txt, n, sub, color }) => (
          <button key={id} type="button" onClick={() => ir(id)} className="vk-presion bg-white ring-1 ring-slate-200/80 rounded-2xl p-2.5 sm:p-4 text-left shadow-sm cursor-pointer">
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${color}`}><Icono size={16} /></span>
            <p className="mt-2 text-xl sm:text-2xl font-black text-slate-900 tabular-nums leading-none">{n}</p>
            <p className="text-[11px] sm:text-xs font-extrabold text-slate-700 truncate mt-1">{txt}</p>
            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{sub}</p>
          </button>
        ))}
      </div>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-1.5"><Sparkles size={16} className="text-blue-600" /> Los que más facturan</h2>
        <div className="mt-2"><Filtros etiqueta="Ver top de" opciones={[['profesionales', 'Profesionales'], ['establecimientos', 'Establecimientos']]} valor={vista} onCambiar={setVista} /></div>
        <div className="mt-1.5 mb-3"><Filtros etiqueta="Periodo del top" opciones={PERIODOS_LISTA} valor={periodo} onCambiar={setPeriodo} /></div>
        <BarrasTop filas={top.map((f) => ({ ...f, avatar: <button type="button" onClick={() => (vista === 'profesionales' ? onFicha(f.item) : onVerEst(f.item))} className="cursor-pointer shrink-0">{f.avatar}</button> }))}
          vacio={vista === 'profesionales' ? 'Ningún profesional ha facturado en este periodo.' : 'Ningún establecimiento ha facturado en este periodo.'} />
        <button type="button" onClick={() => ir(vista)} className="mt-3 w-full py-2.5 rounded-xl bg-slate-50 text-sm font-extrabold text-blue-700 flex items-center justify-center gap-1 cursor-pointer">Ver todos los {vista === 'profesionales' ? 'profesionales' : 'establecimientos'} <ChevronRight size={15} /></button>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-1.5"><Moon size={16} className="text-amber-500" /> Depuración automática</h2>
        <p className="text-xs text-slate-500 mt-0.5">Las cuentas de profesionales y establecimientos con {DIAS_DEPURACION} días sin movimiento quedan en pausa. Si piden la reactivación desde su panel, se reactivan solas al instante.</p>
        {depuradas.length > 0 && <p className="mt-2 text-xs font-extrabold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Hoy se pausaron {depuradas.length} cuenta{depuradas.length === 1 ? '' : 's'}.</p>}
        {enPausa.length === 0 ? <p className="mt-2 text-sm text-slate-500">Ninguna cuenta en pausa por inactividad.</p> : (
          <ul className="mt-2 divide-y divide-slate-100">
            {enPausa.slice(0, 6).map(({ p, tipo }) => (
              <li key={`${tipo}${p.id}`}>
                <button type="button" onClick={() => (tipo === 'profesional' ? onFicha(p) : onVerEst(p))} className="w-full flex items-center gap-2 py-2 text-left cursor-pointer">
                  <span className={`text-[9px] font-black px-1.5 py-px rounded-full shrink-0 ${tipo === 'profesional' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}>{tipo === 'profesional' ? 'Profesional' : 'Establecimiento'}</span>
                  <span className="flex-1 min-w-0 text-sm font-bold text-slate-800 truncate">{tipo === 'profesional' ? nombreDe(p) : p.nombre}</span>
                  <ChevronRight size={14} className="text-slate-300" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {enPausa.length > 6 && <p className="text-xs text-slate-500 mt-1">y {enPausa.length - 6} más.</p>}
        {inhabilitados > enPausa.length && (
          <button type="button" onClick={() => ir('profesionales', 'inhabilitados')} className="vk-presion mt-2 w-full flex items-center gap-2 bg-rose-50 text-rose-700 rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer">
            <ShieldOff size={14} /> {inhabilitados - enPausa.length} inhabilitada{inhabilitados - enPausa.length === 1 ? '' : 's'} por el admin <ChevronRight size={14} className="ml-auto" />
          </button>
        )}
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-1.5"><UserPlus size={16} className="text-blue-600" /> Registros recientes</h2>
        {nuevos.length === 0 ? <p className="text-sm text-slate-500 py-4 text-center">Sin registros en los últimos 30 días.</p> : (
          <ul className="mt-2 divide-y divide-slate-100">
            {nuevos.map((n) => (
              <li key={n.id}>
                <button type="button" disabled={!n.abrir} onClick={n.abrir} className="w-full flex items-center gap-2 py-2 text-left cursor-pointer disabled:cursor-default">
                  <span className={`text-[9px] font-black px-1.5 py-px rounded-full shrink-0 ${n.tipo === 'Profesional' ? 'bg-blue-50 text-blue-700' : n.tipo === 'Establecimiento' ? 'bg-violet-50 text-violet-700' : 'bg-emerald-50 text-emerald-700'}`}>{n.tipo}</span>
                  <span className="flex-1 min-w-0 text-sm font-bold text-slate-800 truncate">{n.nombre}</span>
                  <span className="text-[11px] text-slate-400 shrink-0">{n.f.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
