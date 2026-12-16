import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { CalendarDays, Lock, Users } from 'lucide-react';
import { db } from '../components/firebase';
import { barberoDe, hhmm, hora12, nombreBarbero, turnoBarbero } from './utilBarberia';
import { AvatarBarbero, Vacio } from './ui';
import { PPM, PX_HORA, aEvento, ajustar, enCarriles, horaCorta, segmentosDe } from '../pages/profesionales/agendaBarberia/utilAgenda';
import { Evento } from '../pages/profesionales/agendaBarberia/AgendaBarberiaPro';
import { ModalBloqueo, Ventana } from '../pages/profesionales/agendaBarberia/ModalesAgenda';

const PRESION_MS = 420;
const RAIL = 46;
const ANCHO_MIN = 104; // ancho mínimo de cada columna de barbero (px)
const minutoActual = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/*
  Agenda de la barbería tipo calendario: un día, una columna por barbero.
  - Tocar una cita abre su detalle completo (finalizar, cancelar, editar servicios…).
  - Mantener presionada una cita y arrastrar: cambia la hora o la pasa a otro barbero.
  - Arrastrar el borde inferior: cambia la duración.
  - Tocar un espacio libre: nueva cita o bloqueo para ese barbero.
*/
export default function CalendarioEquipo({ uid, establecimiento, barberos: equipo, citas, fecha, hoy, onCita, onNueva, onAviso }) {
  const [ahoraMin, setAhoraMin] = useState(minutoActual);
  const [hueco, setHueco] = useState(null);
  const [bloqueo, setBloqueo] = useState(null);
  const [personal, setPersonal] = useState(null);
  const [arrastre, setArrastre] = useState(null);
  const [aviso, setAviso] = useState(null);
  const scrollRef = useRef(null);
  const gridRef = useRef(null);
  const gesto = useRef(null);
  const arrastreRef = useRef(null);
  const finArrastre = useRef(0);
  const avisoTimer = useRef(null);
  const centrado = useRef('');

  useEffect(() => {
    const t = setInterval(() => setAhoraMin(minutoActual()), 30000);
    return () => clearInterval(t);
  }, []);

  const mostrarAviso = useCallback((texto, deshacer) => {
    clearTimeout(avisoTimer.current);
    if (!deshacer) { setAviso(null); onAviso?.(texto); return; }
    setAviso({ texto, deshacer });
    avisoTimer.current = setTimeout(() => setAviso(null), 6000);
  }, [onAviso]);

  // Orden estable de columnas: por nombre.
  const barberos = useMemo(() => [...equipo].sort((a, b) => nombreBarbero(a).localeCompare(nombreBarbero(b), 'es')), [equipo]);
  const ids = useMemo(() => barberos.map((b) => b.id), [barberos]);
  const turnos = useMemo(() => barberos.map((b) => turnoBarbero(establecimiento, b.id, fecha)), [barberos, establecimiento, fecha]);
  const eventos = useMemo(() => citas
    .map((c) => {
      const ev0 = aEvento(c, { uid: '', estId: uid, catalogo: establecimiento?.servicios });
      const ev = ev0 && ev0.tipo === 'domicilio' ? { ...ev0, tipo: 'personal' } : ev0;
      if (!ev || ev.fecha !== fecha || !ids.includes(barberoDe(c))) return null;
      const editable = ev.tipo === 'bloqueo' || (ev.tipo === 'cita' && ['pendiente', 'confirmada'].includes(ev.estado));
      // Las citas personales del barbero se muestran como horario ocupado, sin datos del cliente.
      const cita = ev.tipo === 'personal' ? { ...c, clienteNombre: 'Ocupado', servicios: [], servicio: '' } : c;
      const segmentos = ev.tipo === 'cita' ? segmentosDe(c, ev.ini, ev.dur, establecimiento?.servicios) : null;
      return { ...ev, cita, icono: '', editable, segmentos, barbero: barberoDe(c) };
    })
    .filter(Boolean), [citas, fecha, ids, uid, establecimiento?.servicios]);

  const [rIni, rFin] = useMemo(() => {
    let a = 24 * 60; let b = 0;
    turnos.forEach((t) => { if (t.trabaja) { a = Math.min(a, t.inicio); b = Math.max(b, t.fin); } });
    if (a >= b) { a = 480; b = 1200; }
    eventos.forEach((e) => { if (e.tipo !== 'bloqueo') { a = Math.min(a, e.ini); b = Math.max(b, e.fin); } });
    return [Math.max(0, Math.floor(a / 60) * 60 - 60), Math.min(24 * 60, Math.ceil(b / 60) * 60 + 60)];
  }, [turnos, eventos]);
  const alto = (rFin - rIni) * PPM;
  const porBarbero = useMemo(() => ids.map((id) => enCarriles(eventos.filter((e) => e.barbero === id))), [ids, eventos]);
  const esHoy = fecha === hoy;

  // Centrar en la hora actual (hoy) o en la apertura, una vez por fecha.
  useEffect(() => {
    if (!scrollRef.current || centrado.current === fecha) return;
    centrado.current = fecha;
    const objetivo = esHoy && ahoraMin > rIni && ahoraMin < rFin ? ahoraMin - 60 : rIni + 60;
    scrollRef.current.scrollTop = Math.max(0, (objetivo - rIni) * PPM);
  }, [fecha, esHoy, ahoraMin, rIni, rFin]);

  // ---------- Gestos ----------
  const posicion = (x, y) => {
    const r = gridRef.current.getBoundingClientRect();
    const col = Math.min(ids.length - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * ids.length)));
    return { col, min: (y - r.top) / PPM + rIni };
  };
  const calcular = (g, x, y) => {
    const { col, min } = posicion(x, y);
    if (g.modo === 'mover') {
      const ini = Math.min(rFin - g.ev.dur, Math.max(rIni, ajustar(min - g.agarre)));
      return { ev: g.ev, modo: 'mover', barbero: ids[col], ini, dur: g.ev.dur };
    }
    const dur = Math.max(10, Math.min(rFin - g.ev.ini, ajustar(min - g.ev.ini)));
    return { ev: g.ev, modo: 'duracion', barbero: g.ev.barbero, ini: g.ev.ini, dur };
  };
  const iniciar = (g) => {
    g.arrastrando = true;
    navigator.vibrate?.(12);
    const a = calcular(g, g.x, g.y);
    arrastreRef.current = a;
    setArrastre(a);
  };
  const alPresionar = (e, ev) => {
    if (e.button > 0) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const { min } = posicion(e.clientX, e.clientY);
    const g = {
      ev, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, raton: e.pointerType === 'mouse', arrastrando: false, id: e.pointerId,
      modo: e.clientY > rect.bottom - Math.min(16, rect.height / 3) ? 'duracion' : 'mover', agarre: min - ev.ini,
    };
    gesto.current = g;
    if (ev.editable && !g.raton) g.timer = setTimeout(() => { if (gesto.current === g) iniciar(g); }, PRESION_MS);
  };

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return undefined;
    const bloquearScroll = (e) => { if (gesto.current?.arrastrando) e.preventDefault(); };
    const alMover = (e) => {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      g.x = e.clientX; g.y = e.clientY;
      const lejos = Math.hypot(g.x - g.x0, g.y - g.y0) > 6;
      if (!g.arrastrando) {
        if (lejos && g.raton && g.ev.editable) { iniciar(g); return; }
        if (lejos && !g.raton) { clearTimeout(g.timer); gesto.current = null; }
        return;
      }
      const a = calcular(g, g.x, g.y);
      arrastreRef.current = a;
      setArrastre(a);
    };
    const alSoltar = (e) => {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      clearTimeout(g.timer);
      gesto.current = null;
      if (!g.arrastrando) {
        if (e.type === 'pointerup' && Math.hypot(g.x - g.x0, g.y - g.y0) <= 6) abrir(g.ev);
        return;
      }
      const a = arrastreRef.current;
      arrastreRef.current = null;
      finArrastre.current = Date.now();
      setArrastre(null);
      if (e.type === 'pointerup' && a) confirmar(a);
    };
    let raf;
    const bucle = () => {
      const g = gesto.current;
      if (g?.arrastrando) {
        const r = scroller.getBoundingClientRect();
        let dy = 0; let dx = 0;
        if (g.y < r.top + 88) dy = -10; else if (g.y > r.bottom - 48) dy = 10;
        if (g.x < r.left + RAIL + 24) dx = -10; else if (g.x > r.right - 28) dx = 10;
        if (dy || dx) {
          scroller.scrollTop += dy;
          scroller.scrollLeft += dx;
          const a = calcular(g, g.x, g.y);
          arrastreRef.current = a;
          setArrastre(a);
        }
      }
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
    scroller.addEventListener('touchmove', bloquearScroll, { passive: false });
    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alSoltar);
    window.addEventListener('pointercancel', alSoltar);
    return () => {
      cancelAnimationFrame(raf);
      scroller.removeEventListener('touchmove', bloquearScroll);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
    };
  });

  function abrir(ev) {
    if (ev.tipo === 'bloqueo') setBloqueo({ ev, barberoId: ev.barbero });
    else if (ev.tipo === 'cita') onCita(ev.cita);
    else setPersonal(ev);
  }

  const datosHorario = (ev, barberoId, ini, dur) => {
    const b = barberos.find((x) => x.id === barberoId);
    const quien = barberoId !== ev.barbero ? { barberoId, profesionalId: barberoId, barberoName: nombreBarbero(b) } : {};
    if (ev.tipo === 'bloqueo') {
      return { ...quien, hora: hora12(ini), horaInicio: hora12(ini), horaFin: hora12(ini + dur), duracion: dur, duracionTotal: dur, todoElDia: false };
    }
    return { ...quien, hora: hora12(ini), duracion: dur, duracionTotal: dur, duracionManual: true };
  };

  async function confirmar(a) {
    const { ev } = a;
    if (a.barbero === ev.barbero && a.ini === ev.ini && a.dur === ev.dur) return;
    try {
      await updateDoc(doc(db, 'citas', ev.id), { ...datosHorario(ev, a.barbero, a.ini, a.dur), actualizadoEn: new Date().toISOString() });
      const b = barberos.find((x) => x.id === a.barbero);
      const texto = a.modo === 'duracion'
        ? `Duración: ${a.dur} min`
        : a.barbero !== ev.barbero ? `Pasada a ${nombreBarbero(b).split(' ')[0]}, ${horaCorta(a.ini, true)}` : `Movida a las ${horaCorta(a.ini, true)}`;
      mostrarAviso(texto, async () => {
        setAviso(null);
        await updateDoc(doc(db, 'citas', ev.id), { ...datosHorario({ ...ev, barbero: a.barbero }, ev.barbero, ev.ini, ev.dur), actualizadoEn: new Date().toISOString() });
      });
    } catch (err) {
      console.error(err);
      mostrarAviso('No se pudo mover. Revisa tu conexión.');
    }
  }

  const tocarHueco = (e, barberoId) => {
    if (gesto.current || arrastre || Date.now() - finArrastre.current < 500) return;
    const { min } = posicion(e.clientX, e.clientY);
    const ini = Math.max(rIni, Math.min(rFin - 15, Math.floor(min / 15) * 15));
    setHueco({ barberoId, ini });
  };

  if (!barberos.length) {
    return <Vacio Icono={Users} titulo="Aún no tienes barberos en tu equipo" texto="Vincula a tus barberos desde la sección Equipo para ver aquí su agenda." />;
  }

  const horas = [];
  for (let m = rIni + 60; m < rFin; m += 60) horas.push(m);
  const ahoraVisible = esHoy && ahoraMin >= rIni && ahoraMin <= rFin;
  const cols = `repeat(${ids.length}, minmax(${ANCHO_MIN}px, 1fr))`;
  const barberoHueco = hueco && barberos.find((b) => b.id === hueco.barberoId);

  return (
    <div className="space-y-2">
      <div ref={scrollRef} className="relative overflow-auto overscroll-contain rounded-3xl lg:[--vk-agenda-resta:17rem] bg-white ring-1 ring-slate-200/80 shadow-sm select-none [-webkit-touch-callout:none]"
        style={{ height: 'calc(100dvh - var(--vk-agenda-resta, 23rem))', minHeight: 380 }} onContextMenu={(e) => e.preventDefault()}>
        <div className="min-w-full" style={{ width: `max(100%, ${RAIL + ids.length * ANCHO_MIN}px)` }}>
          {/* Encabezado: un barbero por columna */}
          <div className="sticky top-0 z-30 flex bg-white/95 backdrop-blur border-b border-slate-200">
            <div style={{ width: RAIL }} className="shrink-0 sticky left-0 z-10 bg-white" />
            <div className="flex-1 grid" style={{ gridTemplateColumns: cols }}>
              {barberos.map((b, i) => {
                const t = turnos[i];
                const n = eventos.filter((e) => e.barbero === b.id && e.tipo === 'cita').length;
                return (
                  <div key={b.id} className={`py-2 px-1 flex flex-col items-center gap-1 min-w-0 ${i ? 'border-l border-slate-100' : ''}`}>
                    <AvatarBarbero b={b} tam="w-9 h-9 text-xs" anillo={t.trabaja ? 'ring-2 ring-emerald-400' : 'grayscale opacity-60'} />
                    <span className={`max-w-full text-xs font-extrabold whitespace-nowrap overflow-hidden text-ellipsis ${t.trabaja ? 'text-slate-900' : 'text-slate-400'}`}>{nombreBarbero(b).split(' ')[0]}</span>
                    <span className={`text-[10px] font-bold whitespace-nowrap ${t.trabaja ? 'text-emerald-600' : 'text-slate-400'}`}>{t.trabaja ? `${n} ${n === 1 ? 'cita' : 'citas'}` : 'No trabaja'}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative flex" style={{ height: alto }}>
            {/* Horas */}
            <div style={{ width: RAIL }} className="shrink-0 sticky left-0 z-20 bg-white border-r border-slate-100">
              {horas.filter((m) => !ahoraVisible || Math.abs(m - ahoraMin) > 12).map((m) => (
                <div key={m} className="absolute right-1.5 text-right leading-none" style={{ top: (m - rIni) * PPM - 5 }}>
                  <span className="block text-[11px] font-bold text-slate-600 tabular-nums">{horaCorta(m)}</span>
                  <span className="block text-[9px] font-semibold text-slate-400">{Math.floor(m / 60) % 24 >= 12 ? 'p. m.' : 'a. m.'}</span>
                </div>
              ))}
              {ahoraVisible && (
                <span className="absolute right-0.5 z-20 text-[10px] font-black text-rose-600 bg-white ring-2 ring-rose-500 rounded-full px-1 tabular-nums" style={{ top: (ahoraMin - rIni) * PPM - 9 }}>{horaCorta(ahoraMin)}</span>
              )}
            </div>

            {/* Columnas de barberos */}
            <div ref={gridRef} className="flex-1 grid relative" style={{ gridTemplateColumns: cols }}>
              {barberos.map((b, i) => {
                const t = turnos[i];
                return (
                  <div key={b.id} onClick={(e) => tocarHueco(e, b.id)} className={`relative cursor-copy ${i ? 'border-l border-slate-100' : ''}`}
                    style={{ backgroundImage: `repeating-linear-gradient(to bottom, #e2e8f0 0, #e2e8f0 1px, transparent 1px, transparent ${PX_HORA}px)`, backgroundPositionY: `${((60 - (rIni % 60)) % 60) * PPM}px` }}>
                    {(t.trabaja ? [[rIni, t.inicio], [t.fin, rFin]] : [[rIni, rFin]]).filter(([x, y]) => y > x).map(([x, y]) => (
                      <div key={x} className="absolute inset-x-0 pointer-events-none" style={{ top: (x - rIni) * PPM, height: (y - x) * PPM, backgroundImage: 'repeating-linear-gradient(135deg, rgba(148,163,184,.18) 0 6px, transparent 6px 12px)' }}>
                        {!t.trabaja && x === rIni && <p className="text-center text-[11px] font-bold text-slate-500 px-1 pt-2 break-words">{t.motivo}</p>}
                      </div>
                    ))}
                    {porBarbero[i].map((ev) => (
                      <Evento key={ev.id} ev={ev} rIni={rIni} compacto={false} unDia={false} tenue={arrastre?.ev.id === ev.id} onPointerDown={(e) => alPresionar(e, ev)} />
                    ))}
                    {arrastre && arrastre.barbero === b.id && (
                      <Evento ev={{ ...arrastre.ev, ini: arrastre.ini, dur: arrastre.dur, fin: arrastre.ini + arrastre.dur, carril: 0, carriles: 1 }} rIni={rIni} compacto={false} unDia={false} flotante />
                    )}
                    {ahoraVisible && (
                      <div className="absolute inset-x-0 z-20 pointer-events-none" style={{ top: (ahoraMin - rIni) * PPM }}>
                        <div className="h-0.5 bg-rose-500" />{i === 0 && <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-rose-500" />}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <p className="max-lg:hidden text-[11px] font-semibold text-slate-500 px-1">Toca un espacio libre para agendar o bloquear · mantén presionada una cita para moverla de hora o de barbero · arrastra su borde inferior para cambiar la duración</p>

      {hueco && (
        <Ventana titulo={`${nombreBarbero(barberoHueco)} · ${horaCorta(hueco.ini, true)}`} onCerrar={() => setHueco(null)}>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { onNueva({ fecha, barberoId: hueco.barberoId, hora: hhmm(hueco.ini) }); setHueco(null); }} className="vk-presion rounded-2xl bg-blue-50 text-blue-800 py-5 flex flex-col items-center gap-2 font-extrabold cursor-pointer"><CalendarDays size={22} /> Nueva cita</button>
            <button type="button" onClick={() => { setBloqueo({ barberoId: hueco.barberoId, inicial: { fecha, ini: hueco.ini } }); setHueco(null); }} className="vk-presion rounded-2xl bg-slate-100 text-slate-800 py-5 flex flex-col items-center gap-2 font-extrabold cursor-pointer"><Lock size={22} /> Bloquear</button>
          </div>
        </Ventana>
      )}

      {bloqueo && (
        <ModalBloqueo
          uid={bloqueo.barberoId}
          est={{ ...establecimiento, id: uid }}
          bloqueo={bloqueo.ev || null}
          inicial={bloqueo.inicial || null}
          subtitulo={`${nombreBarbero(barberos.find((b) => b.id === bloqueo.barberoId))} no estará disponible en este horario`}
          onCerrar={() => setBloqueo(null)}
          onAviso={(t) => onAviso?.(t)}
        />
      )}

      {personal && (
        <Ventana titulo="Cita personal del barbero" subtitulo={`${horaCorta(personal.ini, true)} – ${horaCorta(personal.fin, true)}`} onCerrar={() => setPersonal(null)}>
          <p className="text-sm text-slate-600">Este horario lo ocupa una cita que el barbero agendó por su cuenta. Solo él puede modificarla.</p>
        </Ventana>
      )}

      {aviso && (
        <div role="status" className="vk-aparecer fixed left-1/2 -translate-x-1/2 bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-8 z-[10000] bg-slate-900 text-white text-sm font-bold pl-4 pr-2 py-2 rounded-full shadow-xl flex items-center gap-3 max-w-[92vw]">
          <span className="truncate">{aviso.texto}</span>
          <button type="button" onClick={aviso.deshacer} className="text-sky-300 font-extrabold px-2 py-1 cursor-pointer shrink-0">Deshacer</button>
        </div>
      )}
    </div>
  );
}
