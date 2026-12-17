import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, List, Plus, CalendarDays, Coffee, Users, BellRing, Hourglass, SlidersHorizontal, ReceiptText } from 'lucide-react';
import {
  ESTADOS, barberoDe, citasDelDia, clienteDe, fechaLarga, hhmm, hora12, horarioDia, hoyISO,
  nombreBarbero, pesos, precioDe, servicioDe, sumarDias, turnoBarbero,
} from './utilBarberia';
import { AvatarBarbero, Boton, Encabezado, Vacio } from './ui';
import CalendarioEquipo from './CalendarioEquipo';
import { ModalListaEspera, ModalRecordatorios } from './HerramientasAgenda';
import { ModalPagos } from './RevisionPago';
import { pagoPendiente } from './pagosCita';
import { canalDe, porConfirmar } from './agendaPro';
import { huecoPara, useListaEspera } from './listaEspera';
import { estadoDe } from './utilBarberia';

const FILTRO_ESTADOS = [['', 'Todos los estados'], ['pendiente', 'Pendientes'], ['confirmada', 'Confirmadas'], ['en_servicio', 'En servicio'], ['finalizada', 'Finalizadas'], ['cancelada', 'Canceladas'], ['inasistente', 'No asistió']];
const FILTRO_CANALES = [['', 'Todos los canales'], ['link', 'Enlace de reservas'], ['manual', 'Agendada en el panel'], ['domicilio', 'Domicilio']];

const PX = 1.15; // píxeles por minuto en el mapa del día

function useMinutoActual() {
  const [m, setM] = useState(() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); });
  useEffect(() => {
    const t = setInterval(() => { const d = new Date(); setM(d.getHours() * 60 + d.getMinutes()); }, 60000);
    return () => clearInterval(t);
  }, []);
  return m;
}

// Mapa general del día: columnas por barbero y bloques por cita.
export function MapaDia({ establecimiento, barberos, citas, bloqueos = [], fecha, onCita, onHueco, compacto = false }) {
  const ahoraMin = useMinutoActual();
  const esHoy = fecha === hoyISO();
  const contenedor = useRef(null);
  const base = horarioDia(establecimiento, fecha);
  const turnos = barberos.map((b) => turnoBarbero(establecimiento, b.id, fecha));
  const inicios = [base.inicio, ...turnos.filter((t) => t.trabaja).map((t) => t.inicio), ...citas.map((c) => c._ini)];
  const fines = [base.fin, ...turnos.filter((t) => t.trabaja).map((t) => t.fin), ...citas.map((c) => c._ini + c._dur)];
  const desde = Math.max(0, Math.floor(Math.min(...inicios) / 60) * 60);
  const hasta = Math.min(1440, Math.ceil(Math.max(...fines) / 60) * 60);
  const alto = (hasta - desde) * PX;
  const horas = [];
  for (let h = desde; h < hasta; h += 60) horas.push(h);

  useEffect(() => {
    if (!esHoy || !contenedor.current) return;
    contenedor.current.scrollTop = Math.max(0, (ahoraMin - desde) * PX - 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fecha, esHoy]);

  if (!barberos.length) {
    return <Vacio Icono={Users} titulo="Aún no tienes barberos en tu equipo" texto="Vincula a tus barberos desde la sección Equipo para ver aquí el mapa del día." />;
  }

  return (
    <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
      <div ref={contenedor} className={`overflow-auto ${compacto ? 'max-h-[26rem]' : 'max-h-[calc(100dvh-15rem)] min-h-[22rem]'}`}>
        <div className="flex min-w-full w-max">
          {/* Columna de horas */}
          <div className="sticky left-0 z-20 bg-white border-r border-slate-100 w-14 shrink-0">
            <div className="h-16 sticky top-0 bg-white z-10 border-b border-slate-100" />
            <div className="relative" style={{ height: alto }}>
              {horas.map((h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-[10px] font-bold text-slate-400 tabular-nums" style={{ top: (h - desde) * PX }}>{hora12(h).replace(':00', '')}</span>
              ))}
            </div>
          </div>
          {barberos.map((b, n) => {
            const t = turnos[n];
            const propias = citas.filter((c) => barberoDe(c) === b.id);
            return (
              <div key={b.id} className="min-w-[10.5rem] sm:min-w-[11rem] flex-1 shrink-0 border-r border-slate-100 last:border-r-0">
                <div className="h-16 sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-100 px-2.5 flex items-center gap-2">
                  <AvatarBarbero b={b} tam="w-9 h-9 text-xs" anillo={t.trabaja ? 'ring-2 ring-emerald-400' : 'grayscale opacity-60'} />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">{nombreBarbero(b).split(' ').slice(0, 2).join(' ')}</p>
                    <p className={`text-[10px] font-bold truncate ${t.trabaja ? 'text-emerald-600' : 'text-slate-400'}`}>{t.trabaja ? `${propias.filter((c) => !['cancelada', 'inasistente', 'bloqueado'].includes(c._est)).length} citas · ${hora12(t.inicio)}` : t.motivo}</p>
                  </div>
                </div>
                <div
                  className={`relative cursor-copy ${t.trabaja ? '' : 'bg-[repeating-linear-gradient(135deg,#f8fafc_0,#f8fafc_8px,#f1f5f9_8px,#f1f5f9_16px)]'}`}
                  style={{ height: alto }}
                  onClick={(e) => {
                    if (e.target !== e.currentTarget) return;
                    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                    const min = Math.round((desde + y / PX) / 15) * 15;
                    onHueco?.(b.id, hhmm(Math.min(min, 1425)));
                  }}
                >
                  {horas.map((h) => <span key={h} className="absolute inset-x-0 border-t border-slate-100 pointer-events-none" style={{ top: (h - desde) * PX }} />)}
                  {t.trabaja && (
                    <>
                      {t.inicio > desde && <span className="absolute inset-x-0 top-0 bg-slate-100/70 pointer-events-none" style={{ height: (t.inicio - desde) * PX }} />}
                      {t.fin < hasta && <span className="absolute inset-x-0 bottom-0 bg-slate-100/70 pointer-events-none" style={{ height: (hasta - t.fin) * PX }} />}
                    </>
                  )}
                  {!t.trabaja && <span className="absolute inset-x-2 top-4 text-center text-[11px] font-bold text-slate-400 pointer-events-none flex flex-col items-center gap-1"><Coffee size={16} /> No trabaja</span>}
                  {bloqueos.filter((c) => barberoDe(c) === b.id).map((c) => (
                    <span key={c.id} className="absolute left-1 right-1 rounded-xl px-2 py-1 overflow-hidden ring-1 ring-slate-200 text-[11px] font-bold text-slate-500 pointer-events-none"
                      style={{ top: (c._ini - desde) * PX + 1, height: Math.max(c._dur * PX - 2, 18), backgroundImage: 'repeating-linear-gradient(135deg, rgba(148,163,184,.22) 0 6px, rgba(241,245,249,.9) 6px 12px)' }}>
                      {clienteDe(c)}
                    </span>
                  ))}
                  {propias.map((c) => {
                    const e = ESTADOS[c._est];
                    const h = Math.max(c._dur * PX - 2, 30);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onCita(c)}
                        className={`vk-presion absolute left-1 right-1 rounded-xl px-2 py-1 text-left overflow-hidden border-l-4 ${e.borde} cursor-pointer shadow-sm ${c._est === 'cancelada' || c._est === 'inasistente' ? 'bg-slate-50 opacity-60 line-through' : c._est === 'finalizada' ? 'bg-emerald-50' : c._est === 'en_servicio' ? 'bg-violet-50' : c._est === 'pendiente' ? 'bg-amber-50' : 'bg-blue-50'}`}
                        style={{ top: (c._ini - desde) * PX + 1, height: h }}
                        title={`${clienteDe(c)} · ${servicioDe(c)}`}
                      >
                        <span className="block text-[10px] font-black text-slate-500 tabular-nums">{hora12(c._ini)}</span>
                        <span className="block text-xs font-extrabold text-slate-900 truncate">{clienteDe(c)}</span>
                        {h > 50 && <span className="block text-[10px] text-slate-500 truncate">{servicioDe(c)}</span>}
                      </button>
                    );
                  })}
                  {esHoy && ahoraMin >= desde && ahoraMin <= hasta && (
                    <span className="absolute inset-x-0 z-[5] h-0.5 bg-rose-500 pointer-events-none" style={{ top: (ahoraMin - desde) * PX }}>
                      {n === 0 && <span className="absolute -left-1 -top-1 w-2.5 h-2.5 rounded-full bg-rose-500" />}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 px-4 py-2.5 border-t border-slate-100 text-[10px] font-bold text-slate-500">
        {['pendiente', 'confirmada', 'en_servicio', 'finalizada', 'cancelada'].map((k) => (
          <span key={k} className="flex items-center gap-1"><span className={`w-2.5 h-2.5 rounded-full ${ESTADOS[k].bloque}`} /> {ESTADOS[k].texto}</span>
        ))}
        <span className="ml-auto text-slate-400">Toca un espacio vacío para agendar</span>
      </div>
    </div>
  );
}

export function ListaCitas({ citas, equipo, onCita }) {
  if (!citas.length) return <Vacio Icono={CalendarDays} titulo="Sin citas este día" texto="Agenda una cita nueva o elige otra fecha." />;
  return (
    <ul className="bg-white ring-1 ring-slate-200/80 rounded-3xl shadow-sm divide-y divide-slate-100 overflow-hidden">
      {citas.map((c) => {
        const b = equipo.find((x) => x.id === barberoDe(c));
        const e = ESTADOS[c._est];
        return (
          <li key={c.id}>
            <button type="button" onClick={() => onCita(c)} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 cursor-pointer">
              <span className="w-14 shrink-0 text-center">
                <span className="block text-sm font-black text-slate-900 tabular-nums">{hora12(c._ini).split(' ')[0]}</span>
                <span className="block text-[10px] font-bold text-slate-400">{hora12(c._ini).split(' ').slice(1).join(' ')}</span>
              </span>
              <span className={`w-1 self-stretch rounded-full ${e.bloque}`} />
              <span className="flex-1 min-w-0">
                <span className="block font-extrabold text-slate-900 truncate">{clienteDe(c)}</span>
                <span className="block text-xs text-slate-500 truncate">{servicioDe(c)} · {b ? nombreBarbero(b) : c.barberoName || 'Sin barbero'}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-sm font-black text-slate-900">{pesos(precioDe(c))}</span>
                <span className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full ring-1 mt-0.5 ${e.chip}`}>{e.texto}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function AgendaBarberia({ uid, establecimiento, activos, citas: todas, clientes = [], onCita, onNueva, onAviso }) {
  const [fEstado, setFEstado] = useState('');
  const [fCanal, setFCanal] = useState('');
  const [verFiltros, setVerFiltros] = useState(false);
  const [modal, setModal] = useState('');
  const espera = useListaEspera(uid);
  const porAprobar = todas.filter(pagoPendiente).length;
  const conHueco = espera.filter((x) => huecoPara(x, todas)).length;
  const sinConfirmar = porConfirmar(todas, hoyISO()).length + porConfirmar(todas, sumarDias(hoyISO(), 1)).length;
  const citas = useMemo(() => todas.filter((c) => (!fEstado || estadoDe(c) === fEstado) && (!fCanal || (!c.esBloqueo && canalDe(c) === fCanal))), [todas, fEstado, fCanal]);
  const [fecha, setFecha] = useState(hoyISO());
  const [vista, setVista] = useState(() => (localStorage.getItem('vk-agenda-equipo-vista') === 'lista' ? 'lista' : 'mapa'));
  const [filtro, setFiltro] = useState('');
  const delDia = useMemo(() => citasDelDia(citas, fecha), [citas, fecha]);
  const visibles = filtro ? delDia.filter((c) => barberoDe(c) === filtro) : delDia;
  const barberos = filtro ? activos.filter((b) => b.id === filtro) : activos;
  const resumen = {
    total: delDia.filter((c) => !['cancelada', 'inasistente', 'bloqueado'].includes(c._est)).length,
    finalizadas: delDia.filter((c) => c._est === 'finalizada').length,
    canceladas: delDia.filter((c) => c._est === 'cancelada').length,
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Agenda" texto={`${resumen.total} citas · ${resumen.finalizadas} finalizadas · ${resumen.canceladas} canceladas`}>
        <Boton onClick={() => onNueva({ fecha, barberoId: filtro || undefined })} className="max-lg:hidden"><Plus size={16} /> Nueva cita</Boton>
      </Encabezado>

      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-0.5">
        {porAprobar > 0 && (
          <button type="button" onClick={() => setModal('pagos')} className="vk-presion shrink-0 flex items-center gap-1.5 bg-amber-50 ring-1 ring-amber-300 shadow-sm rounded-full pl-3 pr-3.5 h-9 text-xs font-extrabold text-amber-900 cursor-pointer animate-pulse">
            <ReceiptText size={14} className="text-amber-600" /> Pagos por aprobar <span className="bg-amber-500 text-white rounded-full px-1.5 min-w-5 text-center">{porAprobar}</span>
          </button>
        )}
        <button type="button" onClick={() => setModal('recordatorios')} className="vk-presion shrink-0 flex items-center gap-1.5 bg-white ring-1 ring-slate-200/80 shadow-sm rounded-full pl-3 pr-3.5 h-9 text-xs font-extrabold text-slate-700 cursor-pointer">
          <BellRing size={14} className="text-emerald-600" /> Recordatorios {sinConfirmar > 0 && <span className="bg-emerald-600 text-white rounded-full px-1.5 min-w-5 text-center">{sinConfirmar}</span>}
        </button>
        <button type="button" onClick={() => setModal('espera')} className={`vk-presion shrink-0 flex items-center gap-1.5 ring-1 shadow-sm rounded-full pl-3 pr-3.5 h-9 text-xs font-extrabold cursor-pointer ${conHueco ? 'bg-emerald-50 ring-emerald-300 text-emerald-800' : 'bg-white ring-slate-200/80 text-slate-700'}`}>
          <Hourglass size={14} className="text-amber-600" /> Lista de espera {espera.length > 0 && <span className="bg-amber-500 text-white rounded-full px-1.5 min-w-5 text-center">{espera.length}</span>}
          {conHueco > 0 && <span className="text-emerald-700">· {conHueco} con espacio</span>}
        </button>
        <button type="button" onClick={() => setVerFiltros((v) => !v)} aria-expanded={verFiltros} className={`vk-presion shrink-0 flex items-center gap-1.5 ring-1 shadow-sm rounded-full pl-3 pr-3.5 h-9 text-xs font-extrabold cursor-pointer ${fEstado || fCanal ? 'bg-blue-50 ring-blue-300 text-blue-800' : 'bg-white ring-slate-200/80 text-slate-700'}`}>
          <SlidersHorizontal size={14} /> Filtros {(fEstado || fCanal) && <span className="bg-blue-600 text-white rounded-full px-1.5">{[fEstado, fCanal].filter(Boolean).length}</span>}
        </button>
      </div>
      {verFiltros && (
        <div className="flex flex-wrap items-center gap-2">
          <select value={fEstado} onChange={(e) => setFEstado(e.target.value)} aria-label="Estado" className="flex-1 sm:flex-none min-w-0 bg-white ring-1 ring-slate-200/80 rounded-full px-3 h-10 text-sm font-bold text-slate-700 outline-none shadow-sm">
            {FILTRO_ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          <select value={fCanal} onChange={(e) => setFCanal(e.target.value)} aria-label="Canal" className="flex-1 sm:flex-none min-w-0 bg-white ring-1 ring-slate-200/80 rounded-full px-3 h-10 text-sm font-bold text-slate-700 outline-none shadow-sm">
            {FILTRO_CANALES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          {(fEstado || fCanal) && <button type="button" onClick={() => { setFEstado(''); setFCanal(''); }} className="text-xs font-extrabold text-blue-700 px-2 cursor-pointer">Quitar filtros</button>}
        </div>
      )}
      {modal === 'pagos' && <ModalPagos citas={todas} onCerrar={() => setModal('')} onAviso={onAviso} />}
      {modal === 'recordatorios' && <ModalRecordatorios citas={todas} clientes={clientes} establecimiento={establecimiento} onCerrar={() => setModal('')} onAviso={onAviso} />}
      {modal === 'espera' && <ModalListaEspera uid={uid} lista={espera} citas={todas} activos={activos} establecimiento={establecimiento} onCerrar={() => setModal('')} onNueva={onNueva} onAviso={onAviso} />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex-1 sm:flex-none flex items-center bg-white ring-1 ring-slate-200/80 rounded-full p-1 shadow-sm min-w-0">
            <button type="button" onClick={() => setFecha(sumarDias(fecha, -1))} aria-label="Día anterior" className="vk-presion w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"><ChevronLeft size={17} /></button>
            <label className="relative flex-1 px-1 text-center text-sm font-extrabold text-slate-900 cursor-pointer whitespace-nowrap">
              {fechaLarga(fecha)}
              <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Elegir fecha" />
            </label>
            <button type="button" onClick={() => setFecha(sumarDias(fecha, 1))} aria-label="Día siguiente" className="vk-presion w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0"><ChevronRight size={17} /></button>
          </div>
          <button type="button" onClick={() => setFecha(hoyISO())} disabled={fecha === hoyISO()} className="vk-presion shrink-0 text-xs font-extrabold text-blue-700 bg-blue-50 px-3.5 h-10 rounded-full cursor-pointer disabled:opacity-40">Hoy</button>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1">
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Barbero" className="flex-1 sm:flex-none min-w-0 bg-white ring-1 ring-slate-200/80 rounded-full px-3 h-10 text-sm font-bold text-slate-700 outline-none shadow-sm">
            <option value="">Todos los barberos</option>
            {activos.map((b) => <option key={b.id} value={b.id}>{nombreBarbero(b)}</option>)}
          </select>
          <div className="sm:ml-auto flex shrink-0 bg-white ring-1 ring-slate-200/80 rounded-full p-1 shadow-sm">
            {[['mapa', LayoutGrid, 'Calendario'], ['lista', List, 'Lista']].map(([id, I, t]) => (
              <button key={id} type="button" onClick={() => { setVista(id); localStorage.setItem('vk-agenda-equipo-vista', id); }} className={`vk-presion px-3 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${vista === id ? 'bg-slate-900 text-white' : 'text-slate-600'}`}><I size={14} /> <span className="max-sm:sr-only">{t}</span></button>
            ))}
          </div>
        </div>
      </div>

      {vista === 'mapa'
        ? <CalendarioEquipo uid={uid} establecimiento={establecimiento} barberos={barberos} citas={citas} fecha={fecha} hoy={hoyISO()} onCita={onCita} onNueva={onNueva} onAviso={onAviso} />
        : <ListaCitas citas={visibles} equipo={activos} onCita={onCita} />}
    </div>
  );
}
