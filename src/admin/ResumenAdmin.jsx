import React, { useMemo, useState } from 'react';
import { Store, Users, Scissors, UserPlus, ShieldOff, ChevronRight, ChevronDown, Crown, Gift, Moon, Sparkles, Activity, Bike, Server, AlertTriangle } from 'lucide-react';
import { AvatarBarbero } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { facturacion, fechaRegistro, nombreDe } from './datosAdmin';
import { BarrasTop, Filtros, PERIODOS_LISTA, rangoAdmin } from './uiAdmin';
import { facturacionDe } from './BarberiasAdmin';
import { categoriaDe } from '../barberias/categorias';
import { DIAS_DEPURACION } from '../components/actividad';
import { cuandoFue, cuentasActivas, panoramaDomicilios } from './movimientosAdmin';

const Etiqueta = ({ tipo }) => {
  const t = { profesional: ['Profesional', 'bg-blue-50 text-blue-700'], establecimiento: ['Establecimiento', 'bg-violet-50 text-violet-700'], cliente: ['Cliente', 'bg-emerald-50 text-emerald-700'] }[tipo];
  return <span className={`text-[9px] font-black px-1.5 py-px rounded-full shrink-0 ${t[1]}`}>{t[0]}</span>;
};
const Avatar = ({ tipo, item }) => (tipo === 'establecimiento'
  ? <span className="w-8 h-8 rounded-lg bg-slate-900 text-white overflow-hidden flex items-center justify-center shrink-0">{item.foto ? <img src={item.foto} alt="" className="w-full h-full object-cover" /> : <Store size={14} />}</span>
  : <AvatarBarbero b={item} tam="w-8 h-8 text-[10px]" />);

// Barra que se pliega: muestra el número y al tocarla despliega la lista.
function Plegable({ Icono, color, titulo, n, sub, children, abierta: abiertaInicial = false }) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  return (
    <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
      <button type="button" onClick={() => setAbierta((a) => !a)} aria-expanded={abierta} className="vk-presion w-full flex items-center gap-3 p-3.5 sm:p-4 text-left cursor-pointer">
        <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${color}`}><Icono size={18} /></span>
        <div className="flex-1 min-w-0">
          <p className="font-black text-slate-900 leading-tight">{titulo}</p>
          {sub && <p className="text-[11px] text-slate-500 leading-snug">{sub}</p>}
        </div>
        <span className="text-xl font-black tabular-nums text-slate-900">{n}</span>
        <ChevronDown size={18} className={`text-slate-400 transition-transform duration-300 ${abierta ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden"><div className="px-3.5 sm:px-4 pb-3.5 border-t border-slate-100">{children}</div></div>
      </div>
    </section>
  );
}

// Inicio del administrador: lo que hay por revisar, la actividad real de las cuentas y el top.
export default function ResumenAdmin({ datos, actividad, ir, onFicha, onVerEst, onDetalle, onCliente, depuradas = [], pagosPorAprobar = 0, retirosPendientes = 0, serviciosPorAtender = [] }) {
  const { profesionales, establecimientos, clientes } = datos;
  const [periodo, setPeriodo] = useState('ultimos30');
  const [vista, setVista] = useState('profesionales');
  const rango = useMemo(() => rangoAdmin(periodo), [periodo]);

  const topPro = useMemo(() => facturacion(datos, rango).barberos.filter((b) => b.bruto > 0 && !b.barbero.inhabilitado).slice(0, 5).map((b) => ({
    id: b.barbero.id, nombre: nombreDe(b.barbero), valor: b.bruto, item: b.barbero,
    avatar: <AvatarBarbero b={b.barbero} tam="w-8 h-8 text-[10px]" />,
    detalle: `${b.servicios} servicio${b.servicios === 1 ? '' : 's'} · ganancia ${pesos(b.comision)}`,
  })), [datos, rango]);
  const topEst = useMemo(() => establecimientos.filter((e) => !e.inhabilitado).map((e) => ({ e, fin: facturacionDe(e, datos, rango).fin }))
    .filter((x) => x.fin.bruto > 0).sort((a, b) => b.fin.bruto - a.fin.bruto).slice(0, 5)
    .map(({ e, fin }) => ({
      id: e.id, nombre: e.nombre || 'Establecimiento', valor: fin.bruto, item: e,
      avatar: <Avatar tipo="establecimiento" item={e} />,
      detalle: `${categoriaDe(e).nombre} · ${fin.finalizadas} servicio${fin.finalizadas === 1 ? '' : 's'}`,
    })), [datos, establecimientos, rango]);

  const activosSemana = useMemo(() => cuentasActivas(datos, 7), [datos]);
  const domicilios = useMemo(() => panoramaDomicilios(datos, 30), [datos]);
  const totalDom = domicilios.reduce((a, d) => ({ activas: a.activas + d.activas, finalizadas: a.finalizadas + d.finalizadas, manual: a.manual + d.manual }), { activas: 0, finalizadas: 0, manual: 0 });

  const enPausa = [...profesionales.map((p) => ({ item: p, tipo: 'profesional' })), ...establecimientos.map((p) => ({ item: p, tipo: 'establecimiento' }))].filter((x) => x.item.inhabilitado && x.item.inhabilitadoPorInactividad);
  const inhabilitadosAdmin = profesionales.filter((p) => p.inhabilitado && !p.inhabilitadoPorInactividad).length + establecimientos.filter((e) => e.inhabilitado && !e.inhabilitadoPorInactividad).length;
  const recientes = useMemo(() => [
    ...profesionales.map((p) => ({ tipo: 'profesional', item: p, nombre: nombreDe(p), f: fechaRegistro(p) })),
    ...establecimientos.map((e) => ({ tipo: 'establecimiento', item: e, nombre: e.nombre || 'Establecimiento', f: fechaRegistro(e) })),
    ...clientes.map((c) => ({ tipo: 'cliente', item: c, nombre: nombreDe(c), f: fechaRegistro(c) })),
  ].filter((x) => x.f).sort((a, b) => b.f - a.f).slice(0, 50), [profesionales, establecimientos, clientes]);
  const hace7 = Date.now() - 7 * 864e5;

  const abrir = (tipo, item) => (tipo === 'cliente' ? onCliente(item) : onDetalle(tipo, item));
  const pendientes = [
    serviciosPorAtender.length > 0 && { id: 'servicios', Icono: Server, txt: `${serviciosPorAtender.length} servicio${serviciosPorAtender.length === 1 ? '' : 's'} de VISARKA por vencer o vencido${serviciosPorAtender.length === 1 ? '' : 's'}: ${serviciosPorAtender.slice(0, 2).map((s) => s.nombre).join(', ')}`, color: 'bg-rose-50 text-rose-800 ring-rose-200' },
    pagosPorAprobar > 0 && { id: 'membresias', Icono: Crown, txt: `${pagosPorAprobar} pago${pagosPorAprobar === 1 ? '' : 's'} de membresía por aprobar`, color: 'bg-amber-50 text-amber-800 ring-amber-200' },
    retirosPendientes > 0 && { id: 'referidos', Icono: Gift, txt: `${retirosPendientes} retiro${retirosPendientes === 1 ? '' : 's'} de referidos por pagar`, color: 'bg-violet-50 text-violet-800 ring-violet-200' },
  ].filter(Boolean);

  const cuentas = [
    { id: 'profesionales', Icono: Scissors, txt: 'Profesionales', n: profesionales.length, sub: `${activosSemana.filter((x) => x.tipo === 'profesional').length} activos esta semana`, color: 'text-blue-600 bg-blue-50' },
    { id: 'establecimientos', Icono: Store, txt: 'Establecimientos', n: establecimientos.length, sub: `${activosSemana.filter((x) => x.tipo === 'establecimiento').length} activos esta semana`, color: 'text-violet-600 bg-violet-50' },
    { id: 'clientes', Icono: Users, txt: 'Clientes', n: clientes.length, sub: `${recientes.filter((x) => x.tipo === 'cliente' && x.f.getTime() >= hace7).length} nuevos en 7 días`, color: 'text-emerald-600 bg-emerald-50' },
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

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          {/* Activos esta semana */}
          <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-black text-slate-900 flex items-center gap-1.5"><Activity size={16} className="text-emerald-600" /> Activos esta semana</h2>
              <span className="text-xs font-black text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5 tabular-nums">{activosSemana.length}</span>
            </div>
            <p className="text-[11px] text-slate-500">Profesionales y establecimientos con citas, registros de finanzas, pagos o uso del panel en los últimos 7 días.</p>
            {activosSemana.length === 0 ? <p className="text-sm text-slate-500 py-4 text-center">Nadie se ha movido esta semana.</p> : (
              <ul className="mt-2 divide-y divide-slate-100 max-h-[26rem] overflow-y-auto -mx-1 px-1">
                {activosSemana.map((x) => (
                  <li key={`${x.tipo}${x.item.id}`}>
                    <button type="button" onClick={() => abrir(x.tipo, x.item)} className="w-full flex items-center gap-2.5 py-2 text-left cursor-pointer">
                      <Avatar tipo={x.tipo} item={x.item} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{x.nombre}</p>
                        <p className="text-[11px] text-slate-500 truncate">{x.movs[0].titulo} · {cuandoFue(x.ultimo)}</p>
                      </div>
                      <span className="text-[10px] font-black text-slate-500 bg-slate-100 rounded-full px-1.5 py-0.5 shrink-0">{x.movs.length} mov.</span>
                      <ChevronRight size={14} className="text-slate-300 shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Panorama de domicilios */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1430] via-[#0f2c5c] to-[#0f766e] text-white p-3.5 sm:p-5 shadow-xl shadow-teal-900/20">
            <span className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-teal-400/20 blur-2xl pointer-events-none" />
            <div className="relative">
              <h2 className="font-black flex items-center gap-1.5"><Bike size={17} className="text-teal-300" /> Domicilios · últimos 30 días</h2>
              <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                {[['Profesionales', domicilios.length], ['Activas', totalDom.activas], ['Finalizadas', totalDom.finalizadas], ['Manuales', totalDom.manual]].map(([t, v]) => (
                  <div key={t} className="rounded-2xl bg-white/10 ring-1 ring-white/10 py-2">
                    <p className="text-lg font-black tabular-nums leading-none">{v}</p>
                    <p className="text-[9.5px] font-bold text-white/70 mt-1">{t}</p>
                  </div>
                ))}
              </div>
              {domicilios.length === 0 ? <p className="text-sm text-white/70 py-4 text-center">Ningún profesional ha hecho domicilios en 30 días.</p> : (
                <ul className="mt-3 space-y-1.5 max-h-[24rem] overflow-y-auto">
                  {domicilios.map((d) => (
                    <li key={d.id}>
                      <button type="button" onClick={() => onDetalle('profesional', d.item)} className="vk-presion w-full flex items-center gap-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] px-2.5 py-2 text-left cursor-pointer">
                        <AvatarBarbero b={d.item} tam="w-8 h-8 text-[10px]" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold truncate">{d.nombre}</p>
                          <p className="text-[10.5px] text-white/65 truncate">{[d.activas && `${d.activas} activa${d.activas === 1 ? '' : 's'}`, d.finalizadas && `${d.finalizadas} finalizada${d.finalizadas === 1 ? '' : 's'}`, d.manual && `${d.manual} manual${d.manual === 1 ? '' : 'es'}`].filter(Boolean).join(' · ')} · {cuandoFue(d.ultimo)}</p>
                        </div>
                        <span className="text-xs font-black tabular-nums text-teal-200 shrink-0">{pesos(d.total)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm">
            <h2 className="font-black text-slate-900 flex items-center gap-1.5"><Sparkles size={16} className="text-blue-600" /> Los que más facturan</h2>
            <div className="mt-2"><Filtros etiqueta="Ver top de" opciones={[['profesionales', 'Profesionales'], ['establecimientos', 'Establecimientos']]} valor={vista} onCambiar={setVista} /></div>
            <div className="mt-1.5 mb-3"><Filtros etiqueta="Periodo del top" opciones={PERIODOS_LISTA} valor={periodo} onCambiar={setPeriodo} /></div>
            <BarrasTop filas={top.map((f) => ({ ...f, avatar: <button type="button" onClick={() => (vista === 'profesionales' ? onFicha(f.item) : onVerEst(f.item))} className="cursor-pointer shrink-0">{f.avatar}</button> }))}
              vacio={vista === 'profesionales' ? 'Ningún profesional ha facturado en este periodo.' : 'Ningún establecimiento ha facturado en este periodo.'} />
            <button type="button" onClick={() => ir(vista)} className="mt-3 w-full py-2.5 rounded-xl bg-slate-50 text-sm font-extrabold text-blue-700 flex items-center justify-center gap-1 cursor-pointer">Ver todos los {vista === 'profesionales' ? 'profesionales' : 'establecimientos'} <ChevronRight size={15} /></button>
          </section>

          <Plegable Icono={UserPlus} color="bg-blue-50 text-blue-600" titulo="Registros recientes" n={recientes.length}
            sub={`Los últimos ${recientes.length} · ${recientes.filter((x) => x.f.getTime() >= hace7).length} esta semana`}>
            <ul className="divide-y divide-slate-100 max-h-[28rem] overflow-y-auto">
              {recientes.map((x) => (
                <li key={`${x.tipo}${x.item.id}`}>
                  <button type="button" onClick={() => abrir(x.tipo, x.item)} className="w-full flex items-center gap-2 py-2 text-left cursor-pointer">
                    <Etiqueta tipo={x.tipo} />
                    <span className="flex-1 min-w-0 text-sm font-bold text-slate-800 truncate">{x.nombre}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{x.f.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                    <ChevronRight size={14} className="text-slate-300 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </Plegable>

          <Plegable Icono={Moon} color="bg-amber-50 text-amber-600" titulo="Depuración automática" n={enPausa.length}
            sub={`Cuentas en pausa por ${DIAS_DEPURACION} días sin movimiento${depuradas.length ? ` · ${depuradas.length} hoy` : ''}`}>
            <p className="text-[11px] text-slate-500 pt-2.5">Si piden la reactivación desde su panel, se reactivan solas al instante. Mientras están en pausa no aparecen en el ranking ni en las búsquedas.</p>
            {enPausa.length === 0 ? <p className="text-sm text-slate-500 py-3 text-center">Ninguna cuenta en pausa.</p> : (
              <ul className="mt-1 divide-y divide-slate-100 max-h-[24rem] overflow-y-auto">
                {enPausa.map(({ item, tipo }) => (
                  <li key={`${tipo}${item.id}`}>
                    <button type="button" onClick={() => abrir(tipo, item)} className="w-full flex items-center gap-2 py-2 text-left cursor-pointer">
                      <Etiqueta tipo={tipo} />
                      <span className="flex-1 min-w-0 text-sm font-bold text-slate-800 truncate">{tipo === 'profesional' ? nombreDe(item) : item.nombre}</span>
                      <ChevronRight size={14} className="text-slate-300" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {inhabilitadosAdmin > 0 && (
              <button type="button" onClick={() => ir('profesionales', 'inhabilitados')} className="vk-presion mt-2 w-full flex items-center gap-2 bg-rose-50 text-rose-700 rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer">
                <ShieldOff size={14} /> {inhabilitadosAdmin} inhabilitada{inhabilitadosAdmin === 1 ? '' : 's'} por el admin <ChevronRight size={14} className="ml-auto" />
              </button>
            )}
          </Plegable>

          {Object.keys(datos.errores || {}).length > 0 && (
            <p className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 ring-1 ring-amber-200 rounded-2xl px-3 py-2.5"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> Algunos datos no se leyeron: la actividad puede estar incompleta.</p>
          )}
        </div>
      </div>
    </div>
  );
}
