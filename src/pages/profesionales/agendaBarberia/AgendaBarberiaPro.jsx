import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { deleteDoc, setDoc, updateDoc } from '../../../components/escrituraLocal';
import {
  Bike, CalendarDays, Hourglass, ChevronDown, ChevronLeft, ChevronRight, Columns3, Lock, Plus, Rows3, Square, Trash2, Loader2,
} from 'lucide-react';
import { db } from '../../../components/firebase';
import { deISO, hoyISO, hora12, minutosDe, pad, pesos, sumarDias, turnoBarbero } from '../../../barberias/utilBarberia';
import { horaEnTurnoBarberia } from '../../../barberias/vinculaciones';
import { duracionServicio, numero, registroAEvento } from './ocupacion';
import {
  COLOR_EVENTO, PPM, PX_HORA, VISTAS, aEvento, segmentosDe, ajustar, diaCorto, diasVisibles, enCarriles, horaCorta, tituloRango,
} from './utilAgenda';
import { DetalleEvento, ElegirTipoCita, ModalBloqueo, ModalHorasDomicilio, ModalNuevaCita, Ventana } from './ModalesAgenda';
import ListaEsperaNegocio from '../../../components/espera/ListaEsperaNegocio';
import { huecoPara, useListaEspera } from '../../../barberias/listaEspera';
import { minutosDe as minutosDeHora } from '../../../barberias/utilBarberia';

const ICONO_VISTA = { dia: Square, tres: Columns3, semana: Rows3 };
const LLAVE_VISTA = 'vk-agenda-barberia-vista';
const PRESION_MS = 420;
const RAIL = 46;

const minutoActual = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
// 600 → "10:00 AM" (formato de las horas para domicilio).
const horaSlot = (min) => { const h = Math.floor(min / 60); return `${pad(h % 12 || 12)}:00 ${h >= 12 ? 'PM' : 'AM'}`; };
/*
  Agenda del profesional (estilo calendario), con o sin barbería:
  - Vistas Día, 3 días y Semana.
  - Tocar una cita abre su detalle; dejarla presionada y arrastrar la mueve de hora o de día;
    presionar su borde inferior y arrastrar cambia la duración.
  - Tocar un hueco: nueva cita, hora libre para domicilio o bloqueo de horario.
*/
export default function AgendaBarberiaPro({ uid, barbero, pro = true, onPro, onDomicilios }) {
  const estId = barbero?.estadoVinculacion === 'aceptado' ? barbero?.establecimientoId : null;
  const [estDoc, setEst] = useState(null);
  const est = estId && estDoc?.id === estId ? estDoc : null;
  const [citas, setCitas] = useState(null);
  const [registros, setRegistros] = useState([]);
  const [slots, setSlots] = useState([]);
  const [propios, setPropios] = useState([]);
  const [horasDom, setHorasDom] = useState(null);
  const [verRegistro, setVerRegistro] = useState(null);
  const [verSlot, setVerSlot] = useState(null);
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
  const [elegirTipo, setElegirTipo] = useState(null);
  const [verEspera, setVerEspera] = useState(false);
  const espera = useListaEspera(uid, 'profesionalId');
  const [aviso, setAviso] = useState(null);
  const [arrastre, setArrastre] = useState(null);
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
  // Lo que se registra a mano en Finanzas, las horas libres para domicilio y los servicios propios.
  useEffect(() => {
    if (!uid) return undefined;
    const fallo = (e) => console.error('agenda', e);
    const a = onSnapshot(query(collection(db, 'wallet'), where('barberId', '==', uid)), (s) => setRegistros(s.docs.map((d) => ({ id: d.id, ...d.data() }))), fallo);
    const b = onSnapshot(query(collection(db, 'calendarioprofesionales'), where('barberoId', '==', uid)), (s) => setSlots(s.docs.map((d) => ({ id: d.id, ...d.data() }))), fallo);
    const c = onSnapshot(query(collection(db, 'servicios'), where('barberoId', '==', uid)), (s) => setPropios(s.docs.map((d) => {
      const x = d.data();
      return { id: d.id, ...x, interno: x.duracion === 'interno', nombre: x.nombre || x.servicio || 'Servicio', precio: numero(x.precio ?? x.precioNum ?? x.precioText), duracion: duracionServicio(x) };
    })), fallo);
    return () => { a(); b(); c(); };
  }, [uid]);
  useEffect(() => {
    const t = setInterval(() => { setAhoraMin(minutoActual()); setHoy(hoyISO()); }, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { localStorage.setItem(LLAVE_VISTA, vista); }, [vista]);

  // A domicilio solo se ofrecen los servicios externos (los internos son del trabajo en el local).
  const externos = useMemo(() => propios.filter((x) => !x.interno), [propios]);
  // Clientes que ya conoces (tus citas propias y registros), para reconocerlos al instante por el celular.
  const conocidos = useMemo(() => {
    const tel = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length === 12 && d.startsWith('57') ? d.slice(2) : d; };
    const deCitas = (citas || []).filter((c) => c.origen !== 'barberia' && c.tipoReserva !== 'link_barberia').map((c) => ({
      telefono: tel(c.clienteTelefono || c.telefono), nombre: c.clienteNombre || c.nombreCliente || '', apellido: c.clienteApellido || '',
      email: c.clienteEmail || c.email || '', direccion: c.direccionRegistrada ? '' : c.direccion || '', zona: c.zona || '', torreApto: c.torreApto || '', referencia: c.referencia || '', fecha: c.fecha || '',
    }));
    const deRegistros = registros.map((r) => ({ telefono: tel(r.telefono || r.clienteTelefono), nombre: r.cliente || r.clienteNombre || '', fecha: r.fecha || '' }));
    return [...deCitas, ...deRegistros].filter((x) => x.telefono.length === 10);
  }, [citas, registros]);
  const mostrarAviso = useCallback((texto, deshacer) => {
    clearTimeout(avisoTimer.current);
    setAviso({ texto, deshacer });
    avisoTimer.current = setTimeout(() => setAviso(null), deshacer ? 6000 : 2800);
  }, []);

  const dias = useMemo(() => diasVisibles(vista, cursor), [vista, cursor]);
  const eventos = useMemo(() => {
    const deCitas = (citas || []).map((c) => aEvento(c, { uid, estId, catalogo: c.establecimientoId === estId ? est?.servicios : propios })).filter(Boolean)
      .map((ev) => (ev.tipo === 'bloqueo' ? ev : { ...ev, segmentos: segmentosDe(ev.cita, ev.ini, ev.dur, ev.tipo === 'cita' ? est?.servicios : propios) }));
    const deRegistros = registros.map((r) => registroAEvento(r, propios)).filter(Boolean);
    // Horas libres para domicilio que nadie ha reservado.
    const libres = slots.filter((x) => !x.ocupado && x.fecha && minutosDe(x.hora) != null).map((x) => {
      const ini = minutosDe(x.hora);
      return { id: `s_${x.id}`, tipo: 'libre', estado: 'libre', fecha: x.fecha, ini, dur: 60, fin: ini + 60, cita: x, editable: false };
    });
    return [...deCitas, ...deRegistros, ...libres];
  }, [citas, registros, slots, propios, uid, estId, est]);
  // Producido del día: cubre todo el día en la agenda.
  const producidos = useMemo(() => {
    const m = {};
    registros.filter((r) => r.esProducidoDia && r.fecha).forEach((r) => {
      const f = String(r.fecha).slice(0, 10);
      const x = m[f] || { fecha: f, total: 0, ganancia: 0, servicios: 0, lista: [] };
      x.total += numero(r.total); x.ganancia += numero(r.ganancias); x.servicios += Number(r.cantidadServicios) || 0; x.lista.push(r);
      m[f] = x;
    });
    return m;
  }, [registros]);
  const turnos = useMemo(() => dias.map((iso) => (est ? turnoBarbero(est, uid, iso) : { trabaja: true, inicio: 480, fin: 1200, libre: true })), [dias, est, uid]);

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
      return { ev: g.ev, modo: 'mover', fecha: dias[col], ini, dur: g.ev.dur, col0: g.col0 };
    }
    const dur = Math.max(10, Math.min(rFin - g.ev.ini, ajustar(min - g.ev.ini)));
    return { ev: g.ev, modo: 'duracion', fecha: g.ev.fecha, ini: g.ev.ini, dur, col0: g.col0 };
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
      modo: e.clientY > rect.bottom - Math.min(16, rect.height / 3) ? 'duracion' : 'mover', agarre: min - ev.ini, el: e.currentTarget, col0: Math.max(0, dias.indexOf(ev.fecha)),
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
          if (g.ev.tipo === 'bloqueo') setBloqueo(g.ev);
          else if (g.ev.tipo === 'registro') setVerRegistro(g.ev);
          else if (g.ev.tipo === 'libre') setVerSlot(g.ev);
          else setDetalle(g.ev);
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
        // Al sostener la cita contra el borde izquierdo o derecho, la agenda pasa al día anterior o siguiente.
        const lado = g.modo === 'mover' ? (g.x < r.left + RAIL + 14 ? -1 : g.x > r.right - 18 ? 1 : 0) : 0;
        if (!lado) g.borde = null;
        else if (!g.borde || g.borde.lado !== lado) g.borde = { lado, desde: performance.now() };
        else if (performance.now() - g.borde.desde > 650) {
          g.borde = { lado, desde: performance.now() };
          navigator.vibrate?.(8);
          setCursor((c) => sumarDias(c, lado));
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

  // Registro de Finanzas: conserva el formato de su fecha (solo cambia el día) y fija la duración.
  const datosRegistro = (ev, fecha, ini, dur) => {
    const f = String(ev.cita.fecha || '');
    return { fecha: f.length > 10 ? fecha + f.slice(10) : fecha, hora: hora12(ini), duracion: dur, duracionAjustada: true };
  };
  const guardarHorario = (ev, fecha, ini, dur) => (ev.tipo === 'registro'
    ? updateDoc(doc(db, 'wallet', ev.cita.id), datosRegistro(ev, fecha, ini, dur))
    : updateDoc(doc(db, 'citas', ev.id), { ...datosHorario(ev, fecha, ini, dur), actualizadoEn: new Date().toISOString() }));
  const datosHorario = (ev, fecha, ini, dur) => (ev.tipo === 'bloqueo'
    ? { fecha, fechaStr: fecha, hora: hora12(ini), horaInicio: hora12(ini), horaFin: hora12(ini + dur), duracion: dur, duracionTotal: dur, todoElDia: false }
    : { fecha, fechaStr: fecha, hora: hora12(ini), duracion: dur, duracionTotal: dur, duracionManual: true });

  async function confirmarArrastre(a) {
    const { ev } = a;
    if (a.fecha === ev.fecha && a.ini === ev.ini && a.dur === ev.dur) return;
    try {
      await guardarHorario(ev, a.fecha, a.ini, a.dur);
      const texto = a.modo === 'duracion'
        ? `Duración: ${a.dur} min`
        : `Movida a ${diaCorto(a.fecha)} ${deISO(a.fecha).getDate()}, ${horaCorta(a.ini, true)}`;
      mostrarAviso(texto, async () => {
        setAviso(null);
        await guardarHorario(ev, ev.fecha, ev.ini, ev.dur);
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

  const enTurno = (fecha, ini) => { if (!est) return false; const t = turnoBarbero(est, uid, fecha); return Boolean(t.trabaja && ini >= t.inicio && ini < t.fin); };
  // Cita nueva: vinculado a un establecimiento → pregunta si es para el local o un cliente propio a domicilio.
  // Sin establecimiento → directo a la cita a domicilio. Los domicilios propios piden VISARKA Pro.
  const abrirNueva = (h) => {
    if (est) { setElegirTipo(h); return; }
    if (!pro) { onPro?.('Agendar tus propios clientes a domicilio'); return; }
    setNueva({ ...h, deBarberia: false });
  };
  const elegirNueva = (tipo) => {
    const h = elegirTipo;
    setElegirTipo(null);
    if (tipo === 'domicilio' && !pro) { onPro?.('Agendar tus propios clientes a domicilio'); return; }
    setNueva({ ...h, deBarberia: tipo === 'barberia' });
  };
  const slotBloqueado = (fecha, ini) => Boolean(est) && horaEnTurnoBarberia(est, uid, fecha, horaSlot(ini));
  const publicarSlot = async ({ fecha, ini }) => {
    if (!pro) { onPro?.('Los servicios a domicilio'); return; }
    const h = horaSlot(ini);
    if (slotBloqueado(fecha, ini)) { mostrarAviso('Esa hora es de tu horario en la barbería.'); return; }
    if (slots.some((x) => x.fecha === fecha && x.hora === h)) { mostrarAviso('Esa hora ya está publicada.'); return; }
    try {
      await setDoc(doc(db, 'calendarioprofesionales', `${uid}_${fecha}_${h.replace(/\s+/g, '_')}`), { barberoId: uid, fecha, hora: h, ocupado: false, creadoEn: new Date().toISOString() }, { merge: true });
      mostrarAviso(`🛵 Libre para domicilio: ${diaCorto(fecha)} ${horaCorta(Math.floor(ini / 60) * 60, true)}`);
    } catch (e) { console.error(e); mostrarAviso('No se pudo publicar la hora.'); }
  };
  const quitarSlot = async (ev) => {
    try { await deleteDoc(doc(db, 'calendarioprofesionales', ev.cita.id)); setVerSlot(null); mostrarAviso('Hora de domicilio quitada'); } catch (e) { console.error(e); mostrarAviso('No se pudo quitar.'); }
  };
  const libresSemana = slots.filter((x) => !x.ocupado && x.fecha >= hoy && x.fecha <= sumarDias(hoy, 6)).length;
  const activoDom = Boolean(barbero?.activodomicilios);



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
      <button type="button" onClick={onDomicilios}
        className={`vk-presion w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left cursor-pointer ring-1 ${activoDom ? 'bg-emerald-50 ring-emerald-200' : 'bg-white ring-slate-200'}`}>
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activoDom ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`}><Bike size={17} /></span>
        <span className="min-w-0 flex-1">
          <span className={`block text-xs font-extrabold truncate ${activoDom ? 'text-emerald-800' : 'text-slate-700'}`}>{activoDom ? 'Domicilios activos' : 'Domicilios apagados'}</span>
          <span className="block text-[11px] text-slate-500 truncate">{libresSemana ? `${libresSemana} ${libresSemana === 1 ? 'hora libre' : 'horas libres'} esta semana` : 'Sin horas libres publicadas'}</span>
        </span>
        <span className="text-xs font-extrabold text-indigo-700 shrink-0">Gestionar ›</span>
      </button>
      {(() => {
        const conHueco = espera.filter((x) => huecoPara(x, citas || [], slots)).length;
        return (
          <button type="button" onClick={() => setVerEspera(true)}
            className={`vk-presion w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left cursor-pointer ring-1 ${conHueco ? 'bg-emerald-50 ring-emerald-300' : espera.length ? 'bg-orange-50 ring-orange-200' : 'bg-white ring-slate-200'}`}>
            <span className={`relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${espera.length ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
              <Hourglass size={16} />
              {espera.length > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">{espera.length}</span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-extrabold text-slate-800 truncate">Lista de espera</span>
              <span className={`block text-[11px] truncate ${conHueco ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
                {conHueco ? `${conHueco} ${conHueco === 1 ? 'cliente tiene' : 'clientes tienen'} un espacio libre que le sirve` : espera.length ? `${espera.length} ${espera.length === 1 ? 'cliente espera' : 'clientes esperan'} una hora` : 'Nadie esperando'}
              </span>
            </span>
            <span className="text-xs font-extrabold text-orange-700 shrink-0">Ver ›</span>
          </button>
        );
      })()}
      <div className="flex gap-1.5 overflow-x-auto px-0.5 pb-0.5 text-[10px] font-extrabold whitespace-nowrap [scrollbar-width:none]">
        {est && <span className="rounded-full px-2 py-1 bg-violet-100 text-violet-800">💈 {est.nombre || 'Barbería'}</span>}
        <span className="rounded-full px-2 py-1 bg-indigo-100 text-indigo-800">👤 Tus clientes</span>
        <span className="rounded-full px-2 py-1 bg-orange-100 text-orange-800">🛵 Domicilio</span>
        <span className="rounded-full px-2 py-1 bg-emerald-100 text-emerald-800">✓ Registrado</span>
        <span className="rounded-full px-2 py-1 ring-1 ring-dashed ring-emerald-400 text-emerald-700 border border-dashed border-emerald-400">Libre domicilio</span>
        <span className="rounded-full px-2 py-1 bg-slate-200 text-slate-700">🔒 Bloqueo</span>
      </div>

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
                // Columnas por posición: así la cita que se arrastra sigue montada (el dedo no se suelta) al cambiar de día.
                // eslint-disable-next-line react/no-array-index-key
                <div key={i} onClick={(e) => tocarHueco(e, iso)} className={`relative ${i ? 'border-l border-slate-100' : ''}`}
                  style={{ backgroundImage: `repeating-linear-gradient(to bottom, #e2e8f0 0, #e2e8f0 1px, transparent 1px, transparent ${PX_HORA}px)`, backgroundPositionY: `${((60 - (rIni % 60)) % 60) * PPM}px` }}>
                  {/* Fuera de horario */}
                  {!t.libre && (t.trabaja ? [[rIni, t.inicio], [t.fin, rFin]] : [[rIni, rFin]]).filter(([a, b]) => b > a).map(([a, b]) => (
                    <div key={a} className="absolute inset-x-0 pointer-events-none" style={{ top: (a - rIni) * PPM, height: (b - a) * PPM, backgroundImage: 'repeating-linear-gradient(135deg, rgba(148,163,184,.18) 0 6px, transparent 6px 12px)' }}>
                      {!t.trabaja && a === rIni && !compacto && <p className="text-center text-[11px] font-bold text-slate-500 px-1 pt-2">{t.motivo}</p>}
                    </div>
                  ))}
                  {producidos[iso] && (
                    <div className="absolute inset-x-0 top-0 bottom-0 pointer-events-none bg-gradient-to-b from-emerald-100/80 via-emerald-50/60 to-emerald-100/70 border-x-2 border-emerald-300/70">
                      <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setVerRegistro({ producido: producidos[iso] }); }}
                        className={`pointer-events-auto sticky top-[4.75rem] z-[15] mx-auto mt-2 block rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 text-left cursor-pointer ${compacto ? 'w-[calc(100%-4px)] px-1 py-1.5' : 'w-[calc(100%-12px)] px-2.5 py-2'}`}>
                        <span className={`block font-black ${compacto ? 'text-[9px]' : 'text-xs'}`}>💰 {compacto ? '' : 'Producido del día'}</span>
                        <span className={`block font-extrabold leading-tight ${compacto ? 'text-[9px]' : 'text-[13px]'}`}>{producidos[iso].servicios} serv.</span>
                        {!compacto && <span className="block text-[11px] font-bold opacity-90">{pesos(producidos[iso].total)} · tuyo {pesos(producidos[iso].ganancia)}</span>}
                      </button>
                    </div>
                  )}
                  {(arrastre && i === arrastre.col0 && !dias.includes(arrastre.ev.fecha) ? [...porDia[i], { ...arrastre.ev, carril: 0, carriles: 1, fuera: true }] : porDia[i]).map((ev) => {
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

      {/* Mientras se arrastra: a dónde queda la cita */}
      {arrastre && (
        <div className="fixed left-1/2 -translate-x-1/2 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 pointer-events-none whitespace-nowrap rounded-2xl bg-slate-900/95 text-white px-4 py-2 shadow-2xl text-center">
          <p className="text-[13px] font-black">{diaCorto(arrastre.fecha)} {deISO(arrastre.fecha).getDate()} · {horaCorta(arrastre.ini, true)} – {horaCorta(arrastre.ini + arrastre.dur, true)}</p>
          <p className="text-[10px] font-semibold text-slate-300">{arrastre.modo === 'duracion' ? `${arrastre.dur} min` : 'Lleva la cita al borde para cambiar de día'}</p>
        </div>
      )}
      <p className="text-[11px] font-semibold text-slate-500 px-1">Mantén presionada una cita para moverla · arrastra su borde inferior para cambiar la duración · llévala al borde para pasarla a otro día</p>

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
            <button type="button" onClick={() => { setMenuVista(false); abrirNueva({ fecha: hoy, ini: ajustar(Math.max(ahoraMin, 480), 15) }); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-800 cursor-pointer"><CalendarDays size={17} /> Nueva cita</button>
            <button type="button" onClick={() => { setMenuVista(false); setBloqueo({ nuevo: true, fecha: cursor, ini: 780 }); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-800 cursor-pointer"><Lock size={17} /> Bloquear horario o día</button>
            <button type="button" onClick={() => { setMenuVista(false); if (!pro) { onPro?.('Los servicios a domicilio'); return; } setHorasDom({ fecha: cursor }); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-emerald-800 cursor-pointer"><Bike size={17} /> Horas para domicilio</button>
          </div>
        </Ventana>
      )}

      {menuMas && (
        <Ventana titulo="Agregar" onCerrar={() => setMenuMas(false)}>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { setMenuMas(false); abrirNueva({ fecha: idxHoy >= 0 ? hoy : dias[0], ini: ajustar(Math.max(ahoraMin, 480), 15) }); }} className="vk-presion rounded-2xl bg-indigo-50 text-indigo-800 py-4 px-1 flex flex-col items-center gap-2 text-xs font-extrabold text-center cursor-pointer"><CalendarDays size={22} /> Nueva cita</button>
            <button type="button" onClick={() => { setMenuMas(false); if (!pro) { onPro?.('Los servicios a domicilio'); return; } setHorasDom({ fecha: idxHoy >= 0 ? hoy : dias[0] }); }} className="vk-presion rounded-2xl bg-emerald-50 text-emerald-800 py-4 px-1 flex flex-col items-center gap-2 text-xs font-extrabold text-center cursor-pointer"><Bike size={22} /> Horas para domicilio</button>
            <button type="button" onClick={() => { setMenuMas(false); setBloqueo({ nuevo: true, fecha: idxHoy >= 0 ? hoy : dias[0], ini: 780 }); }} className="vk-presion rounded-2xl bg-slate-100 text-slate-800 py-4 px-1 flex flex-col items-center gap-2 text-xs font-extrabold text-center cursor-pointer"><Lock size={22} /> Bloquear horario</button>
          </div>
          {est && <p className="mt-3 text-[11px] text-slate-500">Las citas dentro de tu horario en {est.nombre || 'la barbería'} quedan a nombre de la barbería. Fuera de ese horario, el cliente es tuyo.</p>}
        </Ventana>
      )}

      {hueco && (
        <Ventana titulo={`${diaCorto(hueco.fecha)} ${deISO(hueco.fecha).getDate()} · ${horaCorta(hueco.ini, true)}`} onCerrar={() => setHueco(null)}>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { abrirNueva(hueco); setHueco(null); }} className="vk-presion rounded-2xl bg-indigo-50 text-indigo-800 py-4 px-1 flex flex-col items-center gap-2 text-xs font-extrabold text-center cursor-pointer"><CalendarDays size={22} /> Nueva cita</button>
            <button type="button" disabled={slotBloqueado(hueco.fecha, hueco.ini)} onClick={() => { publicarSlot(hueco); setHueco(null); }} className="vk-presion rounded-2xl bg-emerald-50 text-emerald-800 py-4 px-1 flex flex-col items-center gap-2 text-xs font-extrabold text-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"><Bike size={22} /> Libre para domicilio</button>
            <button type="button" onClick={() => { setBloqueo({ nuevo: true, ...hueco }); setHueco(null); }} className="vk-presion rounded-2xl bg-slate-100 text-slate-800 py-4 px-1 flex flex-col items-center gap-2 text-xs font-extrabold text-center cursor-pointer"><Lock size={22} /> Bloquear</button>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">{enTurno(hueco.fecha, hueco.ini) ? `💈 Es tu horario en ${est?.nombre || 'la barbería'}: la cita queda a nombre de la barbería y no puedes usarla para domicilio.` : '👤 Fuera de barbería: la cita y el cliente son tuyos. «Libre para domicilio» publica la hora completa.'}</p>
        </Ventana>
      )}

      {detalle && <DetalleEvento key={detalle.id} ev={eventos.find((x) => x.id === detalle.id) || detalle} est={est} servicios={(eventos.find((x) => x.id === detalle.id) || detalle).tipo === 'domicilio' ? externos : propios} onCerrar={() => setDetalle(null)} onAviso={mostrarAviso} onDomicilios={onDomicilios ? () => { setDetalle(null); onDomicilios(); } : undefined} />}
      {bloqueo && (
        <ModalBloqueo uid={uid} est={est} bloqueo={bloqueo.nuevo ? null : bloqueo} inicial={bloqueo.nuevo ? bloqueo : null} onCerrar={() => setBloqueo(null)} onAviso={mostrarAviso} />
      )}
      {elegirTipo && <ElegirTipoCita est={est} pro={pro} enTurno={enTurno(elegirTipo.fecha, elegirTipo.ini)} onElegir={elegirNueva} onCerrar={() => setElegirTipo(null)} />}
      {nueva && (nueva.deBarberia ? est : true) && <ModalNuevaCita uid={uid} est={nueva.deBarberia ? est : null} barbero={barbero} servicios={externos} conocidos={conocidos} inicial={nueva} onCerrar={() => setNueva(null)} onAviso={mostrarAviso} />}
      {verEspera && (
        <Ventana titulo="Lista de espera" subtitulo="Clientes que no encontraron hora en tu enlace. Llámalos y asígnales una." onCerrar={() => setVerEspera(false)}>
          <ListaEsperaNegocio duenio={{ profesionalId: uid }} lista={espera} citas={citas || []} slots={slots}
            negocio={{ nombre: [barbero?.nombre, barbero?.apellido].filter(Boolean).join(' '), pais: barbero?.pais }} onAviso={mostrarAviso}
            onAsignar={(x, hora) => {
              setVerEspera(false);
              if (!pro) { onPro?.('Agendar tus propios clientes a domicilio'); return; }
              const min = minutosDeHora(hora);
              const dia = x._huecoFecha || x.fecha;
              setNueva({ fecha: dia && dia >= hoy ? dia : hoy, ini: min ?? ajustar(Math.max(ahoraMin, 540), 15), deBarberia: false, telefono: x.telefono, nombre: x.clienteNombre, email: x.email, notas: x.servicio, esperaId: x.id });
            }} />
        </Ventana>
      )}
      {horasDom && <ModalHorasDomicilio uid={uid} est={est} inicial={horasDom} slots={slots} onCerrar={() => setHorasDom(null)} onAviso={mostrarAviso} />}
      {verSlot && (
        <Ventana titulo="🛵 Libre para domicilio" subtitulo={`${diaCorto(verSlot.fecha)} ${deISO(verSlot.fecha).getDate()} · ${horaCorta(verSlot.ini, true)} – ${horaCorta(verSlot.fin, true)}`} onCerrar={() => setVerSlot(null)}
          pie={<button type="button" onClick={() => quitarSlot(verSlot)} className="vk-presion w-full py-3 rounded-2xl bg-rose-50 text-rose-700 font-extrabold flex items-center justify-center gap-2 cursor-pointer"><Trash2 size={16} /> Quitar esta hora</button>}>
          <p className="text-sm text-slate-600">Los clientes pueden reservarte a domicilio en esta hora. Si la quitas, deja de aparecerles.</p>
        </Ventana>
      )}
      {verRegistro && <DetalleRegistro dato={verRegistro} onCerrar={() => setVerRegistro(null)} />}

      {aviso && (
        <div role="status" className="vk-aparecer fixed left-1/2 -translate-x-1/2 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[10000] bg-slate-900 text-white text-sm font-bold pl-4 pr-2 py-2 rounded-full shadow-xl flex items-center gap-3 max-w-[92vw]">
          <span className="truncate">{aviso.texto}</span>
          {aviso.deshacer && <button type="button" onClick={aviso.deshacer} className="text-indigo-300 font-extrabold px-2 py-1 cursor-pointer shrink-0">Deshacer</button>}
        </div>
      )}
    </div>
  );
}

// Marco de cada tipo de servicio: así se distingue de un vistazo de dónde viene.
const MARCO = {
  cita: { pill: '💈', clase: 'ring-1 ring-violet-300', fondo: '#ffffff' },
  personal: { pill: '👤', clase: 'ring-1 ring-indigo-200', fondo: '#ffffff' },
  domicilio: { pill: '🛵', clase: 'ring-2 ring-orange-400 ring-offset-0 border-2 border-dashed border-orange-400', fondo: 'repeating-linear-gradient(135deg, #fff7ed 0 8px, #ffedd5 8px 16px)' },
  registro: { pill: '✓', clase: 'ring-1 ring-emerald-300', fondo: '#ecfdf5' },
};

export function Evento({ ev, rIni, compacto, unDia, tenue, flotante, onPointerDown }) {
  const color = COLOR_EVENTO[ev.tipo === 'cita' ? ev.estado : ev.tipo] || COLOR_EVENTO.confirmada;
  const c = ev.cita;
  const nombre = ev.tipo === 'bloqueo' ? (c.motivo || 'Bloqueo') : (c.clienteNombre || c.nombreCliente || c.cliente || 'Cliente');
  const nombreVisible = compacto && ev.tipo !== 'bloqueo' ? nombre.split(' ')[0] : nombre;
  const servicio = ev.tipo === 'bloqueo' ? '' : (Array.isArray(c.servicios) && c.servicios.length ? c.servicios.map((s) => (typeof s === 'string' ? s : s?.nombre)).join(', ') : c.servicio || '');
  const alto = Math.max(ev.dur * PPM, 18);
  const ancho = 100 / (ev.carriles || 1);
  const posicion = { top: (ev.ini - rIni) * PPM + 1, height: alto - 2, left: `calc(${ev.carril * ancho}% + 1px)`, width: `calc(${ancho}% - 2px)` };
  const comunes = {
    role: 'button', tabIndex: -1, 'aria-label': `${nombre}, ${horaCorta(ev.ini, true)}`, onPointerDown, onClick: (e) => e.stopPropagation(),
  };

  if (ev.tipo === 'libre') {
    return (
      <div {...comunes} className={`absolute rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-50/70 text-emerald-800 overflow-hidden ${tenue ? (ev.fuera ? 'opacity-0' : 'opacity-30') : ''} z-[5] cursor-pointer touch-manipulation`} style={posicion}>
        <div className={`px-1 pt-0.5 leading-tight ${compacto ? 'text-[9px]' : 'text-[11px]'}`}>
          <p className="font-black whitespace-nowrap overflow-hidden">🛵 {compacto ? 'Libre' : 'Libre para domicilio'}</p>
          {!compacto && alto > 34 && <p className="font-semibold opacity-80">{horaCorta(ev.ini)} – {horaCorta(ev.fin)}</p>}
        </div>
      </div>
    );
  }

  const marco = MARCO[ev.tipo];
  if (marco && ev.segmentos?.length) {
    const marca = { pendiente: ['bg-amber-400', 'Pendiente'], en_servicio: ['bg-teal-500', 'En servicio'], finalizada: ['bg-slate-400', 'Finalizada'], inasistente: ['bg-red-500', 'No asistió'] }[ev.estado];
    // Finalizada en gris e inasistente en rojo (los registros de Finanzas conservan su color).
    const tono = ev.tipo === 'registro' ? null : ev.estado === 'finalizada' ? '#94a3b8' : ev.estado === 'inasistente' ? '#ef4444' : null;
    const etiquetaEstado = ev.tipo === 'registro' ? null
      : c.pago?.estado === 'pendiente' && ev.estado === 'pendiente' ? ['bg-amber-500 text-white', compacto ? '$ Por aprobar' : '💳 Pago por aprobar']
      : ev.estado === 'en_servicio' ? ['bg-teal-600 text-white', compacto ? 'En servicio' : '✂️ En servicio']
      : ev.estado === 'inasistente' ? ['bg-red-600 text-white', 'No asistió']
      : ev.estado === 'finalizada' ? ['bg-slate-500 text-white', 'Finalizada']
      : c.llegoEn && ['pendiente', 'confirmada'].includes(ev.estado) ? ['bg-sky-600 text-white', compacto ? 'Llegó' : '🚶 Llegó el cliente']
      : null;
    const texto = compacto ? 'text-[10px]' : unDia ? 'text-[13px]' : 'text-[11px]';
    const domicilio = ev.tipo === 'domicilio';
    const limpieza = !flotante && Number(c.limpieza) > 0 ? Number(c.limpieza) : 0;
    return (
      <>
      {limpieza > 0 && (
        <div aria-hidden className="absolute rounded-b-lg pointer-events-none z-[9] flex items-center justify-center overflow-hidden"
          style={{ top: (ev.fin - rIni) * PPM, height: limpieza * PPM - 1, left: posicion.left, width: posicion.width, background: 'repeating-linear-gradient(135deg, #e2e8f0 0 4px, #f8fafc 4px 8px)' }}>
          {limpieza * PPM >= 12 && <span className="text-[8px] font-black text-slate-500">Limpieza</span>}
        </div>
      )}
      <div {...comunes}
        className={`absolute rounded-lg overflow-hidden ${flotante ? 'z-30 shadow-2xl ring-2 ring-indigo-500 scale-[1.02]' : `z-10 shadow-sm ${marco.clase}`} ${tenue ? (ev.fuera ? 'opacity-0' : 'opacity-30') : ''} ${ev.editable && !flotante ? 'cursor-grab' : 'cursor-pointer'} transition-[opacity] touch-manipulation`}
        style={{ ...posicion, background: tono ? `${tono}1f` : marco.fondo }}>
        {ev.segmentos.map((sg0, i) => {
          const sg = tono ? { ...sg0, color: tono } : sg0;
          const h = sg.dur * PPM;
          return (
            <div key={i} className={`absolute inset-x-0 overflow-hidden border-l-[3px] ${texto} leading-tight text-slate-900`}
              style={{ top: (sg.ini - ev.ini) * PPM, height: Math.max(h - (i < ev.segmentos.length - 1 ? 1 : 0), 4), borderColor: domicilio ? '#f97316' : sg.color, background: domicilio ? 'transparent' : `linear-gradient(135deg, ${sg.color}40, ${sg.color}22)` }}>
              <div className={`${unDia ? 'px-2' : 'px-1'} pt-0.5 ${i === 0 ? (compacto ? 'pr-3' : 'pr-6') : ''}`}>
                {(i === 0 ? h >= 14 : h >= 26) && <p className="font-bold tabular-nums opacity-75 whitespace-nowrap overflow-hidden">{horaCorta(sg.ini)}{!compacto && ` – ${horaCorta(sg.ini + sg.dur)}`}</p>}
                {i === 0 && h >= 28 && <p className={`font-extrabold ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`}>{nombreVisible}</p>}
                {h >= (i === 0 ? 38 : 12) && (
                  <p className={`font-semibold ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`} style={{ color: domicilio ? '#9a3412' : sg.color, filter: domicilio ? 'none' : 'brightness(.55)' }}>
                    {!domicilio && <span className="inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle" style={{ background: sg.color }} />}{sg.nombre}
                  </p>
                )}
                {domicilio && i === ev.segmentos.length - 1 && unDia && c.direccion && ev.dur * PPM >= 70 && <p className="font-semibold text-orange-800 break-words">📍 {c.direccion}</p>}
              </div>
            </div>
          );
        })}
        {!flotante && (
          <span className={`absolute top-0.5 right-0.5 flex items-center gap-0.5 rounded-full text-[9px] font-black leading-none ${domicilio ? 'bg-orange-500 text-white px-1 py-0.5' : ev.tipo === 'registro' ? 'bg-emerald-600 text-white px-1 py-0.5' : 'bg-white/90 px-0.5 py-0.5'}`}>
            {marco.pill}{!compacto && domicilio && unDia && ' Domicilio'}
            {marca && ev.tipo !== 'registro' && <span title={marca[1]} className={`w-2 h-2 rounded-full ${marca[0]}`} />}
            {c.confirmoCliente && ['pendiente', 'confirmada'].includes(ev.estado) && <span title="El cliente confirmó" className="w-3 h-3 rounded-full bg-emerald-500 text-white text-[8px] flex items-center justify-center">✓</span>}
            {c.clienteNoAsistira && !c.confirmoCliente && ['pendiente', 'confirmada'].includes(ev.estado) && <span title="El cliente avisó que no asistirá" className="w-3 h-3 rounded-full bg-rose-500 text-white text-[8px] flex items-center justify-center">✕</span>}
          </span>
        )}
        {!flotante && etiquetaEstado && alto >= 30 && (
          <span className={`absolute bottom-0.5 right-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-black leading-none shadow-sm pointer-events-none ${etiquetaEstado[0]}`}>{etiquetaEstado[1]}</span>
        )}
        {!flotante && c.espera?.min > 0 && Number(c.espera.desde) >= 0 && Number(c.espera.desde) < ev.dur && (
          <div className="absolute inset-x-0 pointer-events-none flex items-center justify-center bg-white/55 border-y border-dashed border-slate-400/60"
            style={{ top: Number(c.espera.desde) * PPM, height: Math.min(Number(c.espera.min), ev.dur - Number(c.espera.desde)) * PPM }}>
            {Number(c.espera.min) * PPM >= 14 && <span className="text-[9px] font-black text-slate-600 bg-white/90 rounded px-1">Reposo · libre</span>}
          </div>
        )}
        {flotante && <span className="absolute right-1 bottom-0.5 text-[10px] font-black bg-white/90 text-indigo-700 rounded px-1 tabular-nums">{horaCorta(ev.ini)}–{horaCorta(ev.fin)}</span>}
        {ev.editable && !flotante && alto >= 28 && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-slate-900 opacity-25 pointer-events-none" />}
      </div>
      </>
    );
  }
  return (
    <div
      {...comunes}
      className={`absolute rounded-lg border-l-[3px] overflow-hidden ${color} ${flotante ? 'z-30 shadow-2xl ring-2 ring-indigo-500 scale-[1.02]' : 'z-10 shadow-sm'} ${tenue ? (ev.fuera ? 'opacity-0' : 'opacity-30') : ''} ${ev.editable && !flotante ? 'cursor-grab' : 'cursor-pointer'} transition-[opacity] touch-manipulation`}
      style={posicion}
    >
      <div className={`px-1 pt-0.5 leading-tight ${compacto ? 'text-[10px]' : unDia ? 'text-[13px] px-2' : 'text-[11px]'}`}>
        <p className="font-bold tabular-nums opacity-80 whitespace-nowrap overflow-hidden">{horaCorta(ev.ini)}{!compacto && ` – ${horaCorta(ev.fin)}`}</p>
        {alto > 30 && <p className={`font-extrabold ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`}>{ev.icono ?? (ev.tipo === 'bloqueo' ? '🔒 ' : '')}{nombreVisible}</p>}
        {alto > 52 && servicio && <p className={`opacity-80 ${compacto ? 'whitespace-nowrap overflow-hidden' : 'break-words'}`}>{servicio}</p>}
      </div>
      {flotante && <span className="absolute right-1 bottom-0.5 text-[10px] font-black bg-white/90 text-indigo-700 rounded px-1 tabular-nums">{horaCorta(ev.ini)}–{horaCorta(ev.fin)}</span>}
      {ev.editable && !flotante && alto >= 28 && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-current opacity-25 pointer-events-none" />}
    </div>
  );
}

// Detalle de lo registrado a mano en Finanzas (un servicio o el producido del día).
function DetalleRegistro({ dato, onCerrar }) {
  if (dato.producido) {
    const p = dato.producido;
    return (
      <Ventana titulo="💰 Producido del día" subtitulo={`${diaCorto(p.fecha)} ${deISO(p.fecha).getDate()} · registrado en Finanzas`} onCerrar={onCerrar}>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-slate-50 py-3"><p className="text-[11px] font-bold text-slate-500">Servicios</p><p className="text-xl font-black text-slate-900">{p.servicios}</p></div>
          <div className="rounded-2xl bg-slate-50 py-3"><p className="text-[11px] font-bold text-slate-500">Total</p><p className="text-sm font-black text-slate-900">{pesos(p.total)}</p></div>
          <div className="rounded-2xl bg-emerald-50 py-3"><p className="text-[11px] font-bold text-emerald-700">Tu ganancia</p><p className="text-sm font-black text-emerald-800">{pesos(p.ganancia)}</p></div>
        </div>
        {p.lista.length > 1 && <p className="mt-3 text-xs text-slate-500">Suma de {p.lista.length} registros de producido para este día.</p>}
        <p className="mt-3 text-xs text-slate-500">Para corregirlo, edítalo o elimínalo en la pestaña Finanzas.</p>
      </Ventana>
    );
  }
  const ev = dato;
  const r = ev.cita;
  return (
    <Ventana titulo={r.cliente || 'Cliente'} subtitulo={`${diaCorto(ev.fecha)} ${deISO(ev.fecha).getDate()} · ${horaCorta(ev.ini, true)} · registrado en Finanzas`} onCerrar={onCerrar}>
      <div className="space-y-2">
        {ev.segmentos.map((sg, i) => (
          <div key={i} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2">
            <span className="w-2.5 h-8 rounded-full shrink-0" style={{ background: sg.color }} />
            <span className="text-sm font-bold text-slate-800 flex-1 min-w-0 break-words">{sg.nombre}</span>
          </div>
        ))}
        <div className="flex justify-between rounded-xl bg-emerald-50 px-3 py-2.5 text-sm"><span className="font-bold text-slate-600">Total</span><span className="font-black text-slate-900">{pesos(numero(r.total))}</span></div>
        <div className="flex justify-between px-3 text-sm"><span className="font-bold text-slate-600">Tu ganancia ({Number(r.porcentajeValor) || 0}%)</span><span className="font-black text-emerald-700">{pesos(numero(r.ganancias))}</span></div>
        {(r.clienteTelefono || r.clienteEmail) && <p className="px-3 text-xs text-slate-500">{[r.clienteTelefono, r.clienteEmail].filter(Boolean).join(' · ')}</p>}
        <p className="px-3 pt-1 text-xs text-slate-500">Para corregirlo, edítalo o elimínalo en la pestaña Finanzas.</p>
      </div>
    </Ventana>
  );
}
