import React, { useMemo, useState } from 'react';
import { BannerNivel } from '../components/niveles/Niveles';
import VisitaVerificacion from '../components/verificacion/VisitaVerificacion';
import {
  Star, Target, CalendarCheck, CheckCircle2, Scissors, Clock, Wallet, XCircle, TrendingUp, ChevronRight, Plus, AlertTriangle, Package,
} from 'lucide-react';
import {
  ESTADOS, calcularFinanzas, citasDelDia, clienteDe, hoyISO, hora12, pesos, servicioDe, turnoBarbero, fechaLarga,
} from './utilBarberia';
import { AvatarBarbero, Boton } from './ui';
import EnlaceReservas from './EnlaceReservas';
import RankingResumen from './RankingResumen';
import { activarDuenoBarbero } from './duenoBarbero';
import { sumarDias, ingresosEstablecimiento } from './utilBarberia';
import { analizarMetas } from '../pages/profesionales/metasAutomaticas';
import ModalMetaAutomatica from '../components/ModalMetaAutomatica';
import { fmtDinero, paisDe, useTasaBs } from '../components/ubicacion/moneda';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../components/firebase';
import { useCalificacionEstablecimiento } from './calificacionEstablecimiento';

export default function ResumenBarberia({ uid, establecimiento, equipo, activos, citas, registros, gastos, onCita, onNueva, ir, permisos = null, estadoNivel = null, moneda = 'COP', onAviso }) {
  const hoy = hoyISO();
  const delDia = useMemo(() => citasDelDia(citas, hoy), [citas, hoy]);
  const fin = useMemo(() => calcularFinanzas({ citas, registros, gastos, equipo: activos, rango: [hoy, hoy] }), [citas, registros, gastos, activos, hoy]);
  const minAhora = new Date().getHours() * 60 + new Date().getMinutes();
  const proximas = delDia.filter((c) => ['pendiente', 'confirmada', 'en_servicio'].includes(c._est) && c._ini + c._dur >= minAhora).slice(0, 5);
  const pendientesVinculo = equipo.filter((b) => b.estadoVinculacion === 'pendiente');
  const bajoStock = (establecimiento.inventario || []).filter((p) => Number(p.stock) <= Number(p.stockMinimo ?? 5));
  const activas = delDia.filter((c) => !['cancelada', 'inasistente', 'bloqueado'].includes(c._est));

  const trabajan = activos.filter((b) => turnoBarbero(establecimiento, b.id, hoy).trabaja);
  const puede = (sec) => !permisos || permisos.includes(sec);
  const califEst = useCalificacionEstablecimiento(db, uid);
  const tiles = [
    puede('caja') && { t: 'Producido hoy', v: pesos(fin.bruto), d: `Utilidad ${pesos(fin.bruto - fin.comisiones)}`, I: Wallet, c: 'from-blue-600 to-sky-500', ir: 'finanzas', fuerte: true },
    { t: 'Citas hoy', v: activas.length, d: `${proximas.length} por atender`, I: CalendarCheck, c: 'bg-blue-50 text-blue-600', ir: 'agenda' },
    { t: 'Finalizadas', v: fin.finalizadas, d: puede('caja') ? `Ticket ${pesos(fin.ticket)}` : 'Hoy', I: CheckCircle2, c: 'bg-emerald-50 text-emerald-600', ir: 'agenda' },
    { t: 'Canceladas', v: fin.canceladas, d: `${fin.inasistencias} no asistieron`, I: XCircle, c: 'bg-rose-50 text-rose-600', ir: 'agenda' },
    puede('caja') && { t: 'Comisiones', v: pesos(fin.comisiones), d: 'A pagar hoy', I: TrendingUp, c: 'bg-violet-50 text-violet-600', ir: 'finanzas' },
  ].filter(Boolean);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-500 first-letter:uppercase">{fechaLarga(hoy)}</p>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight truncate">Hola, {establecimiento.nombre || 'tu barbería'} 👋</h1>
        </div>
        <Boton onClick={() => onNueva({ fecha: hoy })}><Plus size={16} /> <span className="hidden sm:inline">Nueva cita</span><span className="sm:hidden">Cita</span></Boton>
      </div>

      {/* 1. Ranking de profesionales (por defecto, el equipo) */}
      <RankingResumen establecimiento={establecimiento} equipo={equipo} ocultarMontos={!puede('caja')} />

      {/* Venezuela: tasa del día para mostrar los precios también en bolívares */}
      {paisDe(establecimiento.pais).conversion && (puede('caja') || puede('ajustes')) && <TasaDelDia uid={uid} establecimiento={establecimiento} onAviso={onAviso} />}

      {/* Nivel VISARKA del establecimiento */}
      <BannerNivel calc={estadoNivel?.calc} tipo="establecimiento" moneda={moneda} tasas={estadoNivel?.tasas} cargando={!estadoNivel?.calc} ocultarDinero={!puede('caja')} compacto />

      {/* Check azul: visita de un jefe de operaciones */}
      {puede('ajustes') && <VisitaVerificacion establecimiento={establecimiento} onAviso={onAviso} />}

      {/* Calificación del establecimiento (la dejan los clientes desde el correo) */}
      {califEst && (
        <div className="rounded-3xl bg-gradient-to-r from-amber-50 to-white ring-1 ring-amber-100 p-3.5">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-amber-400 text-white grid place-items-center shrink-0 shadow-md shadow-amber-400/30"><Star size={20} className="fill-white" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">Calificación de tus clientes</p>
              <p className="text-lg font-black text-slate-900 leading-tight">{califEst.promedio.toFixed(1)} <span className="text-amber-400">{'★'.repeat(Math.round(califEst.promedio))}</span> <span className="text-xs font-bold text-slate-500">· {califEst.total} {califEst.total === 1 ? 'calificación' : 'calificaciones'}</span></p>
            </div>
          </div>
          {califEst.ultimas.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {califEst.ultimas.map((c) => (
                <li key={c.id} className="rounded-2xl bg-white ring-1 ring-slate-100 px-3 py-2 text-[12.5px]">
                  <span className="font-extrabold text-amber-500">{'★'.repeat(Number(c.estrellas) || 0)}</span> <span className="text-slate-700">«{c.comentario}»</span>
                  {c.clienteNombre && <span className="text-slate-400"> — {String(c.clienteNombre).split(' ')[0]}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 2. Cifras del día: cada una lleva a su sección */}
      <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1 pb-0.5">
        {tiles.map(({ t, v, d, I, c, ir: destino, fuerte }) => (
          <button key={t} type="button" onClick={() => ir(destino)}
            className={`vk-presion shrink-0 min-w-[8.5rem] text-left rounded-2xl px-3 py-2.5 cursor-pointer ${fuerte ? `bg-gradient-to-br ${c} text-white shadow-md shadow-blue-500/25` : 'bg-white ring-1 ring-slate-200/80 shadow-sm'}`}>
            <span className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-bold ${fuerte ? 'text-white/80' : 'text-slate-500'}`}>{t}</span>
              {fuerte ? <I size={14} className="text-white/80" /> : <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${c}`}><I size={13} /></span>}
            </span>
            <span className="block text-lg font-black tabular-nums leading-tight mt-0.5">{v}</span>
            <span className={`block text-[10px] font-semibold truncate ${fuerte ? 'text-white/75' : 'text-slate-400'}`}>{d}</span>
          </button>
        ))}
      </div>

      {(pendientesVinculo.length > 0 || bajoStock.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-2">
          {pendientesVinculo.length > 0 && puede('equipo') && (
            <button type="button" onClick={() => ir('equipo')} className="vk-presion bg-amber-50 ring-1 ring-amber-200 rounded-2xl px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer">
              <AlertTriangle size={16} className="text-amber-600 shrink-0" />
              <span className="text-[13px] text-amber-900 flex-1"><b>{pendientesVinculo.length}</b> invitación(es) sin aceptar</span>
              <ChevronRight size={16} className="text-amber-500" />
            </button>
          )}
          {bajoStock.length > 0 && puede('caja') && (
            <button type="button" onClick={() => ir('caja')} className="vk-presion bg-rose-50 ring-1 ring-rose-200 rounded-2xl px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer">
              <Package size={16} className="text-rose-600 shrink-0" />
              <span className="text-[13px] text-rose-900 flex-1"><b>{bajoStock.length}</b> producto(s) con stock bajo</span>
              <ChevronRight size={16} className="text-rose-500" />
            </button>
          )}
        </div>
      )}

      {puede('caja') && <MetaEstablecimiento citas={citas} registros={registros} equipo={equipo} hoy={hoy} />}

      {!permisos && <EnlaceReservas compacto uid={uid} establecimiento={establecimiento} activos={activos} ir={ir} />}

      {!permisos && !establecimiento?.duenoId && <TuSilla uid={uid} establecimiento={establecimiento} activos={activos} citas={citas} registros={registros} gastos={gastos} onNueva={onNueva} />}

      <div className="grid sm:grid-cols-2 gap-3">
        {/* Próximas citas (las 3 siguientes) */}
        <section className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Clock size={15} className="text-blue-600" /> Próximas citas</h2>
            <button type="button" onClick={() => ir('agenda')} className="text-xs font-bold text-blue-700 flex items-center gap-0.5 cursor-pointer">Agenda <ChevronRight size={14} /></button>
          </div>
          {proximas.length === 0 ? <p className="text-[13px] text-slate-500 mt-1.5">No hay más citas por atender hoy.</p> : (
            <ul className="mt-1.5 space-y-0.5">
              {proximas.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onCita(c)} className="w-full flex items-center gap-2.5 py-1.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
                    <span className="text-xs font-black text-slate-900 w-[4.2rem] shrink-0 tabular-nums">{hora12(c._ini)}</span>
                    <span className="flex-1 min-w-0 text-[13px] font-bold text-slate-900 truncate">{clienteDe(c)} <span className="font-medium text-slate-400">· {servicioDe(c)}</span></span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${ESTADOS[c._est].bloque}`} />
                  </button>
                </li>
              ))}
              {proximas.length > 3 && <li className="text-[11px] font-bold text-slate-400 pt-0.5">+{proximas.length - 3} más hoy</li>}
            </ul>
          )}
        </section>

        {/* Equipo de hoy */}
        <button type="button" onClick={() => ir(puede('equipo') ? 'equipo' : 'agenda')} className="vk-presion text-left bg-white ring-1 ring-slate-200/80 rounded-2xl p-3.5 shadow-sm cursor-pointer">
          <span className="flex items-center justify-between">
            <span className="text-sm font-black text-slate-900">Equipo hoy</span>
            <span className="text-xs font-bold text-blue-700 flex items-center gap-0.5">Turnos <ChevronRight size={14} /></span>
          </span>
          {activos.length === 0 ? <span className="block text-[13px] text-slate-500 mt-1.5">Vincula a tus profesionales en Equipo.</span> : (
            <span className="flex items-center gap-2.5 mt-2">
              <span className="flex -space-x-2.5">
                {activos.slice(0, 6).map((b) => {
                  const t = turnoBarbero(establecimiento, b.id, hoy);
                  return <AvatarBarbero key={b.id} b={b} tam="w-9 h-9 text-xs" anillo={t.trabaja ? 'ring-2 ring-white' : 'ring-2 ring-white grayscale opacity-50'} />;
                })}
              </span>
              <span className="text-[13px] text-slate-600"><b className="text-emerald-600">{trabajan.length}</b> de {activos.length} trabajan hoy</span>
            </span>
          )}
        </button>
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

// Tasa del dólar en bolívares que el establecimiento fija cada día; su link de reserva muestra $ y Bs.
function TasaDelDia({ uid, establecimiento, onAviso }) {
  const hoy = new Date().toLocaleDateString('en-CA');
  const actual = establecimiento.tasaBs || null;
  const [valor, setValor] = useState(actual?.valor ? String(actual.valor) : '');
  const [guardando, setGuardando] = useState(false);
  const referencia = useTasaBs(true);
  const vigente = actual?.valor && actual?.fecha === hoy;
  const guardar = async () => {
    const v = Number(String(valor).replace(',', '.'));
    if (!(v > 0)) { onAviso?.('Escribe la tasa: cuántos bolívares vale 1 dólar.'); return; }
    setGuardando(true);
    try {
      await updateDoc(doc(db, 'establecimientos', establecimiento.id || uid), { tasaBs: { valor: v, fecha: hoy, actualizadaEn: serverTimestamp() } });
      onAviso?.('Tasa del día guardada: tus clientes ya ven los precios en bolívares');
    } catch (e) { console.error(e); onAviso?.('No se pudo guardar la tasa. Revisa tu conexión.'); }
    setGuardando(false);
  };
  return (
    <section className={`rounded-3xl p-4 shadow-sm ring-1 ${vigente ? 'bg-gradient-to-br from-emerald-50 to-sky-50 ring-emerald-200' : 'bg-gradient-to-br from-amber-50 to-orange-50 ring-amber-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">🇻🇪 Tasa del día</p>
          <p className="text-lg font-black text-slate-900 tabular-nums">{actual?.valor ? `1 $ = Bs ${Number(actual.valor).toLocaleString('es-VE', { maximumFractionDigits: 2 })}` : 'Sin tasa'}</p>
          <p className={`text-xs font-bold ${vigente ? 'text-emerald-700' : 'text-amber-800'}`}>{vigente ? 'Actualizada hoy · tus clientes ven $ y Bs' : actual?.valor ? `Es del ${actual.fecha}: actualízala para hoy` : 'Ponla para que tus clientes vean los precios en bolívares'}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <label className="flex-1 min-w-0 flex items-center gap-2 bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 rounded-2xl px-3 py-2.5">
          <span className="text-sm font-black text-slate-500 shrink-0">Bs</span>
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value.replace(/[^0-9.,]/g, ''))} placeholder="Ej. 52,40" aria-label="Bolívares por dólar"
            className="w-full min-w-0 bg-transparent text-base font-black text-slate-900 tabular-nums outline-none placeholder:text-slate-300" />
        </label>
        <button type="button" onClick={guardar} disabled={guardando} className="vk-presion shrink-0 px-4 py-3 rounded-2xl bg-vk text-white text-sm font-extrabold cursor-pointer disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
      {referencia && <p className="mt-2 text-[11px] font-semibold text-slate-500">Referencia de internet: Bs {Number(referencia).toLocaleString('es-VE', { maximumFractionDigits: 2 })} por dólar</p>}
    </section>
  );
}
