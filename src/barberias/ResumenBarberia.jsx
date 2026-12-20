import React, { useMemo, useState } from 'react';
import {
  Target, CalendarCheck, CheckCircle2, Scissors, Clock, Wallet, XCircle, TrendingUp, ChevronRight, Plus, AlertTriangle, Coffee, Package,
} from 'lucide-react';
import {
  ESTADOS, barberoDe, bloqueosDelDia, calcularFinanzas, citasDelDia, clienteDe, hoyISO, hora12, nombreBarbero, pesos, servicioDe, turnoBarbero, fechaLarga,
} from './utilBarberia';
import { MapaDia } from './AgendaBarberia';
import { AvatarBarbero, Boton, Kpi } from './ui';
import EnlaceReservas from './EnlaceReservas';
import RankingResumen from './RankingResumen';
import { activarDuenoBarbero } from './duenoBarbero';
import { sumarDias, ingresosEstablecimiento } from './utilBarberia';
import { analizarMetas } from '../pages/profesionales/metasAutomaticas';
import ModalMetaAutomatica from '../components/ModalMetaAutomatica';
import { fmtDinero } from '../components/ubicacion/moneda';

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

      {!establecimiento?.duenoId && <TuSilla uid={uid} establecimiento={establecimiento} activos={activos} citas={citas} registros={registros} gastos={gastos} onNueva={onNueva} />}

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

      <MetaEstablecimiento citas={citas} registros={registros} equipo={equipo} hoy={hoy} />

      <RankingResumen establecimiento={establecimiento} equipo={equipo} />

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

// El dueño que también atiende clientes: su producido como barbero junto al de la barbería.
function TuSilla({ uid, establecimiento, activos, citas, registros, gastos, onNueva }) {
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState('');
  const [oculto, setOculto] = useState(() => { try { return localStorage.getItem(`vk_sin_silla_${uid}`) === '1'; } catch { return false; } });
  const yo = activos.find((b) => b.id === uid);
  const hoy = hoyISO();
  const datos = useMemo(() => {
    if (!yo) return null;
    const fila = (rango) => calcularFinanzas({ citas, registros, gastos, equipo: activos, rango }).barberos.find((r) => r.barbero.id === uid) || { servicios: 0, bruto: 0, comision: 0 };
    return { hoy: fila([hoy, hoy]), mes: fila([sumarDias(hoy, -29), hoy]) };
  }, [yo, citas, registros, gastos, activos, uid, hoy]);

  if (yo && datos) {
    return (
      <section className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <AvatarBarbero b={yo} tam="w-12 h-12 text-base" anillo="ring-2 ring-white/30" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-300">Dueño y barbero</p>
            <p className="font-black leading-tight">Tu trabajo como barbero</p>
            <p className="text-xs text-white/60">Estás en tu equipo: tus citas, tu agenda y tu producido viven aquí, junto a los de tu barbería.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          {[['Producido hoy', pesos(datos.hoy.bruto)], ['Servicios hoy', datos.hoy.servicios], ['Producido 30 días', pesos(datos.mes.bruto)], ['Servicios 30 días', datos.mes.servicios]].map(([t, v]) => (
            <div key={t} className="rounded-2xl bg-white/10 ring-1 ring-white/10 p-3">
              <p className="text-[11px] font-bold text-white/60">{t}</p>
              <p className="text-lg font-black tabular-nums">{v}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button type="button" onClick={() => onNueva({ fecha: hoy, barberoId: uid })} className="vk-presion bg-white text-blue-900 font-extrabold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"><Plus size={16} /> Agendarme</button>
          <a href="/panelprofesionales" className="vk-presion bg-white/10 ring-1 ring-white/20 font-extrabold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5"><Scissors size={15} /> Panel profesional</a>
        </div>
      </section>
    );
  }
  if (oculto) return null;
  const activar = async () => {
    setActivando(true); setError('');
    try {
      const ok = await activarDuenoBarbero(uid, establecimiento);
      if (!ok) setError('Tu perfil de barbero está vinculado a otra barbería.');
    } catch (e) {
      console.error(e);
      setError('No se pudo activar. Intenta de nuevo.');
    } finally { setActivando(false); }
  };
  return (
    <section className="rounded-3xl p-4 bg-white ring-1 ring-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center gap-3">
      <span className="w-11 h-11 rounded-2xl bg-vk text-white flex items-center justify-center shrink-0"><Scissors size={20} /></span>
      <div className="min-w-0 flex-1">
        <p className="font-black text-slate-900">¿También atiendes clientes en tu barbería?</p>
        <p className="text-sm text-slate-500">Actívate como barbero de tu equipo y ve tu agenda y tu producido aquí mismo, en una sola vista.</p>
        {error && <p className="text-xs font-bold text-rose-600 mt-1">{error}</p>}
      </div>
      <div className="flex gap-2 shrink-0">
        <Boton variante="suave" onClick={() => { setOculto(true); try { localStorage.setItem(`vk_sin_silla_${uid}`, '1'); } catch { /* */ } }}>Ahora no</Boton>
        <Boton onClick={activar} disabled={activando}>{activando ? 'Activando…' : 'Sí, también atiendo'}</Boton>
      </div>
    </section>
  );
}

// Meta automática por quincena del establecimiento: el mismo sistema del profesional,
// calculado con lo que le queda al establecimiento después de comisiones.
function MetaEstablecimiento({ citas, registros, equipo, hoy }) {
  const [abierta, setAbierta] = useState(false);
  const m = useMemo(() => analizarMetas(ingresosEstablecimiento({ citas, registros, equipo }), 0, new Date(`${hoy}T12:00:00`)), [citas, registros, equipo, hoy]);
  const pct = m.listo ? Math.max(0, m.progreso) : 0;
  const mensaje = !m.listo ? 'Meta en camino' : pct >= 100 ? '¡Meta superada! 🚀' : pct >= 75 ? '¡Ya casi! 🔥' : pct >= 40 ? '¡A mitad de camino! 💪' : '¡Vamos empezando! ⚡';
  return (
    <>
      <button type="button" onClick={() => setAbierta(true)} aria-label="Meta de la quincena"
        className="vk-presion w-full text-left bg-vk-intenso rounded-3xl px-4 sm:px-5 py-4 text-white shadow-lg shadow-blue-800/20 relative overflow-hidden cursor-pointer">
        <span className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10 pointer-events-none" />
        <span className="absolute -left-8 -bottom-16 w-40 h-40 rounded-full bg-cyan-300/15 pointer-events-none" />
        <span className="relative flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold text-sky-100/90">Ganancia del establecimiento · quincena {m.actual.nombre}</span>
            <span className="block text-[1.6rem] leading-tight font-black tracking-tight mt-0.5 tabular-nums">{fmtDinero(m.ganado)}</span>
          </span>
          <span className="shrink-0 bg-white/15 ring-1 ring-white/25 text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1"><Target size={12} /> Meta quincena</span>
        </span>
        <span className="relative block mt-2.5">
          <span className="flex justify-between items-center text-[10px] font-semibold text-sky-100 mb-1 gap-2">
            <span className="truncate">{mensaje}</span>
            {m.listo && <span className="shrink-0 tabular-nums">{Math.round(pct)}% de {fmtDinero(m.meta)}</span>}
          </span>
          <span className="block h-1.5 rounded-full bg-white/20 overflow-hidden">
            <span className="block h-full rounded-full bg-gradient-to-r from-white to-cyan-200 transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </span>
          <span className="block text-[10px] mt-1 text-sky-100/90 font-medium">
            {!m.listo
              ? 'La meta automática se activa al cerrar la primera quincena con servicios.'
              : m.falta <= 0
                ? `¡Cumplieron la meta! Van ${fmtDinero(m.ganado - m.meta)} por encima`
                : m.adelantado
                  ? `Van adelantados ${fmtDinero(m.diferencia)} · necesitan ${fmtDinero(m.porDia)}/día`
                  : `Van ${fmtDinero(Math.abs(m.diferencia))} atrás · necesitan ${fmtDinero(m.porDia)}/día`}
          </span>
        </span>
      </button>
      {abierta && <ModalMetaAutomatica m={m} quien="establecimiento" onCerrar={() => setAbierta(false)} />}
    </>
  );
}
