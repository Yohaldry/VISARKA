import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Columns3, Lock, Plus, Rows3, Square, Unlink, Loader2,
} from 'lucide-react';
import { db } from '../../../components/firebase';
import { deISO, hoyISO, hora12, sumarDias, turnoBarbero } from '../../../barberias/utilBarberia';
import { cerrarVinculacion } from '../../../barberias/vinculaciones';
import {
  COLOR_EVENTO, PPM, PX_HORA, VISTAS, aEvento, segmentosDe, ajustar, diaCorto, diasVisibles, enCarriles, horaCorta, tituloRango,
} from './utilAgenda';
import { DetalleEvento, ModalBloqueo, ModalNuevaCita, Ventana } from './ModalesAgenda';

const ICONO_VISTA = { dia: Square, tres: Columns3, semana: Rows3 };
const LLAVE_VISTA = 'vk-agenda-barberia-vista';
const PRESION_MS = 420;
const RAIL = 46;

const minutoActual = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/*
  Agenda del barbero vinculado a una barbería (estilo calendario):
  - Vistas Día, 3 días y Semana.
  - Tocar una cita abre su detalle; dejarla presionada y arrastrar la mueve de hora o de día;
    presionar su borde inferior y arrastrar cambia la duración.
  - Tocar un hueco: nueva cita (a nombre de la barbería) o bloqueo de horario.
*/
export default function AgendaBarberiaPro({ uid, barbero }) {
  const estId = barbero?.establecimientoId;
  const [est, setEst] = useState(null);
  const [citas, setCitas] = useState(null);
  const [vista, setVista] = useState(() => (VISTAS.some((v) => v.id === localStorage.getItem(LLAVE_VISTA)) ? localStorage.getItem(LLAVE_VISTA) : 'semana'));
  const [cursor, setCursor] = useState(hoyISO);
  const [ahoraMin, setAhoraMin] = useState(minutoActual);
  const [hoy, setHoy] = useState(hoyISO);
  const [menuVista, setMenuVista] = useState(false);
  const [menuMas, setMenuMas] = useState(false);
  const [hueco, setHueco] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [bloqueo, setBloqueo] = useState(null);
  const [nueva, setNueva] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [arrastre, setArrastre] = useState(null);
  const [desvincular, setDesvincular] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const scrollRef = useRef(null);
  const gridRef = useRef(null);
  const gesto = useRef(null);
  const arrastreRef = useRef(null);
  const avisoTimer = useRef(null);
  const yaCentrado = useRef(false);
  const finArrastre = useRef(0);

  useEffect(() => {
    if (!estId) return undefined;
    return onSnapshot(doc(db, 'establecimientos', estId), (s) => setEst(s.exists() ? { id: s.id, ...s.data() } : { id: estId }), () => setEst({ id: estId }));
  }, [estId]);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, 'citas'), where('barberoId', '==', uid)),
      (s) => setCitas(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { console.error('agenda barbería', e); setCitas([]); });
  }, [uid]);
  useEffect(() => {
    const t = setInterval(() => { setAhoraMin(minutoActual()); setHoy(hoyISO()); }, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { localStorage.setItem(LLAVE_VISTA, vista); }, [vista]);

  const mostrarAviso = useCallback((texto, deshacer) => {
    clearTimeout(avisoTimer.current);
    setAviso({ texto, deshacer });
    avisoTimer.current = setTimeout(() => setAviso(null), deshacer ? 6000 : 2800);
  }, []);

  const dias = useMemo(() => diasVisibles(vista, cursor), [vista, cursor]);
  const eventos = useMemo(() => (citas || []).map((c) => aEvento(c, { uid, estId })).filter(Boolean)
    .map((ev) => (ev.tipo === 'cita' ? { ...ev, segmentos: segmentosDe(ev.cita, ev.ini, ev.dur, est?.servicios) } : ev)), [citas, uid, estId, est]);
  const turnos = useMemo(() => dias.map((iso) => (est ? turnoBarbero(est, uid, iso) : { trabaja: true, inicio: 480, fin: 1200 })), [dias, est, uid]);

  // Rango de horas visible: el turno más amplio de los días visibles y lo que haya agendado, con una hora de margen.
  const [rIni, rFin] = useMemo(() => {
    let a = 24 * 60; let b = 0;
    turnos.forEach((t) => { if (t.trabaja) { a = Math.min(a, t.inicio); b = Math.max(b, t.fin); } });
    if (a >= b) { a = 480; b = 1200; }
    eventos.forEach((e) => { if (dias.includes(e.fecha) && e.tipo !== 'bloqueo') { a = Math.min(a, e.ini); b = Math.max(b, e.fin); } });
    return [Math.max(0, Math.floor(a / 60) * 60 - 60), Math.min(24 * 60, Math.ceil(b / 60) * 60 + 60)];
  }, [turnos, eventos, dias]);
  const alto = (rFin - rIni) * PPM;

  const porDia = useMemo(() => dias.map((iso) => enCarriles(eventos.filter((e) => e.fecha === iso))), [dias, eventos]);

  // Al abrir, centrar la vista en la hora actual (o el inicio del turno).
  useEffect(() => {
    if (yaCentrado.current || !scrollRef.current || citas === null) return;
    yaCentrado.current = true;
    const objetivo = dias.includes(hoy) && ahoraMin > rIni && ahoraMin < rFin ? ahoraMin - 60 : rIni + 60;
    scrollRef.current.scrollTop = Math.max(0, (objetivo - rIni) * PPM);
  }, [citas, dias, hoy, ahoraMin, rIni, rFin]);

  const mover = (n) => setCursor((c) => sumarDias(c, n * (VISTAS.find((v) => v.id === vista)?.dias || 7)));

  // ---------- Gestos: tocar, mantener presionado y arrastrar ----------
  const posicion = (x, y) => {
    const r = gridRef.current.getBoundingClientRect();
    const col = Math.min(dias.length - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * dias.length)));
    return { col, min: (y - r.top) / PPM + rIni };
  };

  const calcularArrastre = (g, x, y) => {
    const { col, min } = posicion(x, y);
    if (g.modo === 'mover') {
      const ini = Math.min(rFin - g.ev.dur, Math.max(rIni, ajustar(min - g.agarre)));
      return { ev: g.ev, modo: 'mover', fecha: dias[col], ini, dur: g.ev.dur };
    }
    const dur = Math.max(10, Math.min(rFin - g.ev.ini, ajustar(min - g.ev.ini)));
    return { ev: g.ev, modo: 'duracion', fecha: g.ev.fecha, ini: g.ev.ini, dur };
  };

  const iniciarArrastre = (g) => {
    g.arrastrando = true;
    navigator.vibrate?.(12);
    const a = calcularArrastre(g, g.x, g.y);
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
      modo: e.clientY > rect.bottom - Math.min(16, rect.height / 3) ? 'duracion' : 'mover', agarre: min - ev.ini, el: e.currentTarget,
    };
    gesto.current = g;
    if (ev.editable && !g.raton) g.timer = setTimeout(() => { if (gesto.current === g) iniciarArrastre(g); }, PRESION_MS);
  };

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return undefined;
    // Mientras se arrastra, el dedo no debe desplazar la agenda.
    const bloquearScroll = (e) => { if (gesto.current?.arrastrando) e.preventDefault(); };
    const alMover = (e) => {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      g.x = e.clientX; g.y = e.clientY;
      const lejos = Math.hypot(g.x - g.x0, g.y - g.y0) > 6;
      if (!g.arrastrando) {
        if (lejos && g.raton && g.ev.editable) { iniciarArrastre(g); return; }
        if (lejos && !g.raton) { clearTimeout(g.timer); gesto.current = null; }
        return;
      }
      const a = calcularArrastre(g, g.x, g.y);
      arrastreRef.current = a;
      setArrastre(a);
    };
    const alSoltar = (e) => {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      clearTimeout(g.timer);
      gesto.current = null;
      if (!g.arrastrando) {
        if (e.type === 'pointerup' && Math.hypot(g.x - g.x0, g.y - g.y0) <= 6) {
          if (g.ev.tipo === 'bloqueo') setBloqueo(g.ev); else setDetalle(g.ev);
        }
        return;
      }
      const a = arrastreRef.current;
      arrastreRef.current = null;
      finArrastre.current = Date.now();
      setArrastre(null);
      if (e.type === 'pointerup' && a) confirmarArrastre(a);
    };
    // Desplazamiento automático cerca de los bordes al arrastrar.
    let raf;
    const bucle = () => {
      const g = gesto.current;
      if (g?.arrastrando) {
        const r = scroller.getBoundingClientRect();
        const borde = 48;
        let d = 0;
        if (g.y < r.top + borde + 40) d = -10; else if (g.y > r.bottom - borde) d = 10;
        if (d) {
          scroller.scrollTop += d;
          const a = calcularArrastre(g, g.x, g.y);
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

  const datosHorario = (ev, fecha, ini, dur) => (ev.tipo === 'bloqueo'
    ? { fecha, fechaStr: fecha, hora: hora12(ini), horaInicio: hora12(ini), horaFin: hora12(ini + dur), duracion: dur, duracionTotal: dur, todoElDia: false }
    : { fecha, fechaStr: fecha, hora: hora12(ini), duracion: dur });

  async function confirmarArrastre(a) {
    const { ev } = a;
    if (a.fecha === ev.fecha && a.ini === ev.ini && a.dur === ev.dur) return;
    try {
      await updateDoc(doc(db, 'citas', ev.id), { ...datosHorario(ev, a.fecha, a.ini, a.dur), actualizadoEn: new Date().toISOString() });
      const texto = a.modo === 'duracion'
        ? `Duración: ${a.dur} min`
        : `Movida a ${diaCorto(a.fecha)} ${deISO(a.fecha).getDate()}, ${horaCorta(a.ini, true)}`;
      mostrarAviso(texto, async () => {
        setAviso(null);
        await updateDoc(doc(db, 'citas', ev.id), { ...datosHorario(ev, ev.fecha, ev.ini, ev.dur), actualizadoEn: new Date().toISOString() });
      });
    } catch (err) {
      console.error(err);
      mostrarAviso('No se pudo mover. Revisa tu conexión.');
    }
  }

  const tocarHueco = (e, iso) => {
    if (gesto.current || arrastre || Date.now() - finArrastre.current < 500) return;
    const { min } = posicion(e.clientX, e.clientY);
    const ini = Math.max(rIni, Math.min(rFin - 15, Math.floor(min / 15) * 15));
    setHueco({ fecha: iso, ini });
  };

  const salir = async () => {
    setSaliendo(true);
    try {
      await cerrarVinculacion({ barbero: { id: uid, ...barbero }, establecimientoId: estId, establecimientoNombre: barbero.establecimientoNombre, por: 'barbero' });
    } catch (e) {
      console.error(e);
      mostrarAviso('No se pudo desvincular.');
      setSaliendo(false);
    }
  };

  if (!estId) return null;
  const vistaActual = VISTAS.find((v) => v.id === vista);
  const compacto = dias.length === 7;
  const horas = [];
  for (let m = rIni; m <= rFin; m += 60) horas.push(m);
  const idxHoy = dias.indexOf(hoy);

  return (
    <div className="space-y-2">
      {/* Barra superior */}
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => mover(-1)} aria-label="Anterior" className="vk-presion w-10 h-10 rounded-full bg-white ring-1 ring-slate-200 flex items-center justify-center cursor-pointer shrink-0"><ChevronLeft size={18} /></button>
        <button type="button" onClick={() => setMenuVista(true)} className="vk-presion flex-1 min-w-0 h-10 rounded-full bg-white ring-1 ring-slate-200 px-3 flex items-center justify-center gap-1.5 cursor-pointer">
          <span className="text-[15px] font-black text-slate-900 truncate">{tituloRango(dias)}</span>
          <ChevronDown size={16} className="text-slate-500 shrink-0" />
        </button>
        <button type="button" onClick={() => mover(1)} aria-label="Siguiente" className="vk-presion w-10 h-10 rounded-full bg-white ring-1 ring-slate-200 flex items-center justify-center cursor-pointer shrink-0"><ChevronRight size={18} /></button>
        <button type="button" onClick={() => { setCursor(hoyISO()); yaCentrado.current = false; }} className="vk-presion h-10 px-3 rounded-full bg-white ring-1 ring-slate-200 text-sm font-extrabold text-slate-800 cursor-pointer shrink-0">Hoy</button>
      </div>
      <p className="text-[11px] font-semibold text-slate-500 px-1">💈 {est?.nombre || barbero.establecimientoNombre || 'Barbería'} · {vistaActual.texto} · mantén presionada una cita para moverla</p>

      {/* Cuadrícula */}
      <div ref={scrollRef} className="relative overflow-y-auto overscroll-contain rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm select-none [-webkit-touch-callout:none]" style={{ height: 'calc(100dvh - 250px)', minHeight: 380 }} onContextMenu={(e) => e.preventDefault()}>
        <div className="sticky top-0 z-30 flex bg-white/95 backdrop-blur border-b border-slate-200">
          <div style={{ width: RAIL }} className="shrink-0" />
          <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
            {dias.map((iso, i) => {
              const esHoy = iso === hoy;
              return (
                <button key={iso} type="button" onClick={() => { if (dias.length > 1) { setVista('dia'); setCursor(iso); } }}
                  className={`py-1.5 flex flex-col items-center gap-0.5 min-w-0 cursor-pointer ${i ? 'border-l border-slate-100' : ''}`}>
                  <span className={`text-[11px] font-bold ${esHoy ? 'text-indigo-600' : !turnos[i].trabaja ? 'text-slate-300' : 'text-slate-400'}`}>{diaCorto(iso)}</span>
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[15px] font-black ${esHoy ? 'bg-indigo-600 text-white' : 'text-slate-900'}`}>{deISO(iso).getDate()}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative flex" style={{ height: alto }}>
          {/* Horas */}
          <div style={{ width: RAIL }} className="shrink-0 relative">
            {horas.filter((m) => m > rIni && (idxHoy < 0 || Math.abs(m - ahoraMin) > 12)).map((m) => (
              <div key={m} className="absolute right-1.5 text-right leading-none" style={{ top: (m - rIni) * PPM - 5 }}>
                <span className="block text-[11px] font-bold text-slate-600 tabular-nums">{horaCorta(m)}</span>
                <span className="block text-[9px] font-semibold text-slate-400">{Math.floor(m / 60) % 24 >= 12 ? 'p. m.' : 'a. m.'}</span>
              </div>
            ))}
            {idxHoy >= 0 && ahoraMin >= rIni && ahoraMin <= rFin && (
              <span className="absolute right-0.5 z-20 text-[10px] font-black text-rose-600 bg-white ring-2 ring-rose-500 rounded-full px-1 tabular-nums" style={{ top: (ahoraMin - rIni) * PPM - 9 }}>{horaCorta(ahoraMin)}</span>
            )}
          </div>

          {/* Columnas */}
          <div ref={gridRef} className="flex-1 grid relative" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
            {dias.map((iso, i) => {
              const t = turnos[i];
              return (
                <div key={iso} onClick={(e) => tocarHueco(e, iso)} className={`relative ${i ? 'border-l border-slate-100' : ''}`}
                  style={{ backgroundImage: `repeating-linear-gradient(to bottom, #e2e8f0 0, #e2e8f0 1px, transparent 1px, transparent ${PX_HORA}px)`, backgroundPositionY: `${((60 - (rIni % 60)) % 60) * PPM}px` }}>
                  {/* Fuera de horario */}
                  {(t.trabaja ? [[rIni, t.inicio], [t.fin, rFin]] : [[rIni, rFin]]).filter(([a, b]) => b > a).map(([a, b]) => (
                    <div key={a} className="absolute inset-x-0 pointer-events-none" style={{ top: (a - rIni) * PPM, height: (b - a) * PPM, backgroundImage: 'repeating-linear-gradient(135deg, rgba(148,163,184,.18) 0 6px, transparent 6px 12px)' }}>
                      {!t.trabaja && a === rIni && !compacto && <p className="text-center text-[11px] font-bold text-slate-500 px-1 pt-2">{t.motivo}</p>}
                    </div>
                  ))}
                  {porDia[i].map((ev) => {
                    const fantasma = arrastre?.ev.id === ev.id;
                    return (
                      <Evento key={ev.id} ev={ev} rIni={rIni} compacto={compacto} unDia={dias.length === 1} tenue={fantasma}
                        onPointerDown={(e) => alPresionar(e, ev)} />
                    );
                  })}
                  {arrastre && arrastre.fecha === iso && (
                    <Evento ev={{ ...arrastre.ev, ini: arrastre.ini, dur: arrastre.dur, fin: arrastre.ini + arrastre.dur, carril: 0, carriles: 1 }} rIni={rIni} compacto={compacto} unDia={dias.length === 1} flotante />
                  )}
                  {i === idxHoy && ahoraMin >= rIni && ahoraMin <= rFin && (
                    <div className="absolute inset-x-0 z-20 pointer-events-none" style={{ top: (ahoraMin - rIni) * PPM }}>
                      <div className="h-0.5 bg-rose-500" /><span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-rose-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        {citas === null && <div className="absolute inset-0 flex items-center justify-center bg-white/60"><Loader2 className="animate-spin text-indigo-600" /></div>}
      </div>

      {/* Botón flotante */}
      <button type="button" onClick={() => setMenuMas(true)} aria-label="Agregar" className="vk-presion fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 w-14 h-14 rounded-full bg-indigo-600 text-white shadow-xl shadow-indigo-600/30 flex items-center justify-center cursor-pointer"><Plus size={26} /></button>

      {menuVista && (
        <Ventana titulo="Vista del calendario" onCerrar={() => setMenuVista(false)}>
          <div className="grid grid-cols-3 gap-2">
            {VISTAS.map((v) => {
              const I = ICONO_VISTA[v.id];
              return (
                <button key={v.id} type="button" onClick={() => { setVista(v.id); setMenuVista(false); }}
                  className={`vk-presion rounded-2xl py-4 flex flex-col items-center gap-2 cursor-pointer ring-2 ${vista === v.id ? 'ring-indigo-600 bg-indigo-50 text-indigo-800' : 'ring-slate-200 text-slate-700'}`}>
                  <I size={22} /><span className="text-sm font-extrabold">{v.texto}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
            <button type="button" onClick={() => { setMenuVista(false); setNueva({ fecha: hoy, ini: ajustar(Math.max(ahoraMin, 480), 15) }); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-800 cursor-pointer"><CalendarDays size={17} /> Nueva cita</button>
            <button type="button" onClick={() => { setMenuVista(false); setBloqueo({ nuevo: true, fecha: cursor, ini: 780 }); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-800 cursor-pointer"><Lock size={17} /> Bloquear horario o día</button>
            <button type="button" onClick={() => { setMenuVista(false); setDesvincular(true); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-rose-700 cursor-pointer"><Unlink size={17} /> Desvincularme de {est?.nombre || 'la barbería'}</button>
          </div>
        </Ventana>
      )}

      {menuMas && (
        <Ventana titulo="Agregar" onCerrar={() => setMenuMas(false)}>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setMenuMas(false); setNueva({ fecha: idxHoy >= 0 ? hoy : dias[0], ini: ajustar(Math.max(ahoraMin, 480), 15) }); }} className="vk-presion rounded-2xl bg-indigo-50 text-indigo-800 py-5 flex flex-col items-center gap-2 font-extrabold cursor-pointer"><CalendarDays size={22} /> Nueva cita</button>
            <button type="button" onClick={() => { setMenuMas(false); setBloqueo({ nuevo: true, fecha: idxHoy >= 0 ? hoy : dias[0], ini: 780 }); }} className="vk-presion rounded-2xl bg-slate-100 text-slate-800 py-5 flex flex-col items-center gap-2 font-extrabold cursor-pointer"><Lock size={22} /> Bloquear horario</button>
          </div>
        </Ventana>
      )}

      {hueco && (
        <Ventana titulo={`${diaCorto(hueco.fecha)} ${deISO(hueco.fecha).getDate()} · ${horaCorta(hueco.ini, true)}`} onCerrar={() => setHueco(null)}>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setNueva(hueco); setHueco(null); }} className="vk-presion rounded-2xl bg-indigo-50 text-indigo-800 py-5 flex flex-col items-center gap-2 font-extrabold cursor-pointer"><CalendarDays size={22} /> Nueva cita</button>
            <button type="button" onClick={() => { setBloqueo({ nuevo: true, ...hueco }); setHueco(null); }} className="vk-presion rounded-2xl bg-slate-100 text-slate-800 py-5 flex flex-col items-center gap-2 font-extrabold cursor-pointer"><Lock size={22} /> Bloquear</button>
          </div>
        </Ventana>
      )}

      {detalle && est && <DetalleEvento key={detalle.id} ev={eventos.find((x) => x.id === detalle.id) || detalle} est={est} onCerrar={() => setDetalle(null)} onAviso={mostrarAviso} />}
      {bloqueo && est && (
        <ModalBloqueo uid={uid} est={est} bloqueo={bloqueo.nuevo ? null : bloqueo} inicial={bloqueo.nuevo ? bloqueo : null} onCerrar={() => setBloqueo(null)} onAviso={mostrarAviso} />
      )}
      {nueva && est && <ModalNuevaCita uid={uid} est={est} barbero={barbero} inicial={nueva} onCerrar={() => setNueva(null)} onAviso={mostrarAviso} />}

      {desvincular && (
        <Ventana titulo={`¿Desvincularte de ${est?.nombre || 'la barbería'}?`} onCerrar={() => setDesvincular(false)}
          pie={(
            <div className="flex gap-2">
              <button type="button" onClick={() => setDesvincular(false)} className="flex-1 py-3 rounded-2xl bg-slate-100 font-bold cursor-pointer">Volver</button>
              <button type="button" onClick={salir} disabled={saliendo} className="flex-1 py-3 rounded-2xl bg-rose-600 text-white font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">{saliendo ? <Loader2 size={16} className="animate-spin" /> : <Unlink size={16} />} Desvincularme</button>
            </div>
          )}>
          <p className="text-sm text-slate-600">Tus números hasta hoy quedan guardados, para ti y para la barbería. Desde ahora sigues con tus finanzas propias y puedes vincularte a otra barbería.</p>
        </Ventana>
      )}

      {aviso && (
        <div role="status" className="vk-aparecer fixed left-1/2 -translate-x-1/2 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[10000] bg-slate-900 text-white text-sm font-bold pl-4 pr-2 py-2 rounded-full shadow-xl flex items-center gap-3 max-w-[92vw]">
          <span className="truncate">{aviso.texto}</span>
          {aviso.deshacer && <button type="button" onClick={aviso.deshacer} className="text-indigo-300 font-extrabold px-2 py-1 cursor-pointer shrink-0">Deshacer</button>}
        </div>
      )}
    </div>
  );
}

export function Evento({ ev, rIni, compacto, unDia, tenue, flotante, onPointerDown }) {
  const color = COLOR_EVENTO[ev.tipo === 'cita' ? ev.estado : ev.tipo] || COLOR_EVENTO.confirmada;
  const c = ev.cita;
  const nombre = ev.tipo === 'bloqueo' ? (c.motivo || 'Bloqueo') : (c.clienteNombre || c.nombreCliente || c.cliente || 'Cliente');
  const nombreVisible = compacto && ev.tipo !== 'bloqueo' ? nombre.split(' ')[0] : nombre;
  const servicio = ev.tipo === 'bloqueo' ? '' : (Array.isArray(c.servicios) && c.servicios.length ? c.servicios.map((s) => (typeof s === 'string' ? s : s?.nombre)).join(', ') : c.servicio || '');
  const alto = Math.max(ev.dur * PPM, 18);
  const ancho = 100 / (ev.carriles || 1);
  const posicion = { top: (ev.ini - rIni) * PPM + 1, height: alto - 2, left: `calc(${ev.carril * ancho}% + 1px)`, width: `calc(${ancho}% - 2px)` };
  if (ev.tipo === 'cita' && ev.segmentos?.length) {
    const marca = { pendiente: ['bg-amber-400', 'Pendiente'], en_servicio: ['bg-teal-500', 'En servicio'], finalizada: ['bg-emerald-500', 'Finalizada'], inasistente: ['bg-slate-400', 'No asistió'] }[ev.estado];
    const texto = compacto ? 'text-[10px]' : unDia ? 'text-[13px]' : 'text-[11px]';
    return (
      <div role="button" tabIndex={-1} aria-label={`${nombre}, ${horaCorta(ev.ini, true)}`} onPointerDown={onPointerDown} onClick={(e) => e.stopPropagation()}
        className={`absolute rounded-lg overflow-hidden ${flotante ? 'z-30 shadow-2xl ring-2 ring-indigo-500 scale-[1.02]' : 'z-10 shadow-sm ring-1 ring-black/5'} ${tenue ? 'opacity-30' : ''} ${ev.estado === 'finalizada' || ev.estado === 'inasistente' ? 'saturate-50' : ''} ${ev.editable && !flotante ? 'cursor-grab' : 'cursor-pointer'} transition-[opacity] touch-manipulation bg-white`}
        style={posicion}>
        {ev.segmentos.map((sg, i) => {
          const h = sg.dur * PPM;
          return (
            <div key={i} className={`absolute inset-x-0 overflow-hidden border-l-[3px] ${texto} leading-tight text-slate-900`}
              style={{ top: (sg.ini - ev.ini) * PPM, height: Math.max(h - (i < ev.segmentos.length - 1 ? 1 : 0), 4), borderColor: sg.color, background: `linear-gradient(135deg, ${sg.color}40, ${sg.color}22)` }}>
              <div className={`${unDia ? 'px-2' : 'px-1'} pt-0.5`}>
                {(i === 0 ? h >= 14 : h >= 26) && <p className="font-bold tabular-nums opacity-75 whitespace-nowrap overflow-hidden">{horaCorta(sg.ini)}{!compacto && ` – ${horaCorta(sg.ini + sg.dur)}`}</p>}
                {i === 0 && h >= 28 && <p className={`font-extrabold ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`}>{nombreVisible}</p>}
                {h >= (i === 0 ? 42 : 12) && <p className={`font-semibold ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`} style={{ color: sg.color, filter: 'brightness(.55)' }}>{sg.nombre}</p>}
              </div>
            </div>
          );
        })}
        {marca && <span title={marca[1]} className={`absolute top-1 right-1 w-2.5 h-2.5 rounded-full ring-2 ring-white ${marca[0]}`} />}
        {flotante && <span className="absolute right-1 bottom-0.5 text-[10px] font-black bg-white/90 text-indigo-700 rounded px-1 tabular-nums">{horaCorta(ev.ini)}–{horaCorta(ev.fin)}</span>}
        {ev.editable && !flotante && alto >= 28 && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-slate-900 opacity-25 pointer-events-none" />}
      </div>
    );
  }
  return (
    <div
      role="button"
      tabIndex={-1}
      aria-label={`${nombre}, ${horaCorta(ev.ini, true)}`}
      onPointerDown={onPointerDown}
      onClick={(e) => e.stopPropagation()}
      className={`absolute rounded-lg border-l-[3px] overflow-hidden ${color} ${flotante ? 'z-30 shadow-2xl ring-2 ring-indigo-500 scale-[1.02]' : 'z-10 shadow-sm'} ${tenue ? 'opacity-30' : ''} ${ev.editable && !flotante ? 'cursor-grab' : 'cursor-pointer'} transition-[opacity] touch-manipulation`}
      style={posicion}
    >
      <div className={`px-1 pt-0.5 leading-tight ${compacto ? 'text-[10px]' : unDia ? 'text-[13px] px-2' : 'text-[11px]'}`}>
        <p className="font-bold tabular-nums opacity-80 whitespace-nowrap overflow-hidden">{horaCorta(ev.ini)}{!compacto && ` – ${horaCorta(ev.fin)}`}</p>
        {alto > 30 && <p className={`font-extrabold ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`}>{ev.icono ?? (ev.tipo === 'personal' ? '🛵 ' : '')}{nombreVisible}</p>}
        {alto > 52 && servicio && <p className={`opacity-80 ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`}>{servicio}</p>}
      </div>
      {flotante && <span className="absolute right-1 bottom-0.5 text-[10px] font-black bg-white/90 text-indigo-700 rounded px-1 tabular-nums">{horaCorta(ev.ini)}–{horaCorta(ev.fin)}</span>}
      {ev.editable && !flotante && alto >= 28 && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-current opacity-25 pointer-events-none" />}
    </div>
  );
}
