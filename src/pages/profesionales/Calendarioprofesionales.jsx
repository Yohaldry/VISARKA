import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, getDocs, query, where, deleteDoc, doc, setDoc, updateDoc, onSnapshot, addDoc, getDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../../components/firebase';
import {
  HORAS, norm, parsePrecioNumero, formatearCOP, ubicarSolicitudEnMapa, fechaLocal, normalizarServicios,
  horaAMinutos, tiempoTranscurrido, fechaDeCreacion, ETAPAS, indiceEtapa, esFinalizada, esCancelada, esBloqueo,
  esDomicilio, nombreCliente, telefonoCliente, totalDeCita, textoServicios, estadoDe,
  enlaceLlamada, enlaceWhatsApp, enlaceGoogleMaps, enlaceWaze,
} from './agenda/agendaUtils';
import { ocultarCorreo, ocultarTelefono } from '../../barberias/clientesBarberia';
import { horaEnTurnoBarberia, limpiarHorasEnBarberia } from '../../barberias/vinculaciones';
import { HojaInferior, DeslizarParaConfirmar, Insignia, EstadoVacio, Icono, EstilosAgenda } from './agenda/componentesBase';
import MapaDemanda from './agenda/MapaDemanda';
import { useDemanda, zonaAprox } from '../../clientes/demanda';
import { avisarCita } from '../../components/correosCitas';
import { esOferta, tomarOferta, contraofertar, precioDeOferta } from '../../clientes/ofertas';

// Citas que agenda la barbería: el barbero las ve, pero solo la barbería las modifica,
// y el contacto del cliente se muestra en parte.
const deBarberia = (c) => c?.origen === 'barberia';
const telefonoVisible = (c) => (deBarberia(c) ? (c.clienteTelefonoOculto || ocultarTelefono(telefonoCliente(c))) : (c.telefono || telefonoCliente(c)));
const correoVisible = (c) => (deBarberia(c) ? (c.clienteEmailOculto || ocultarCorreo(c.email || c.clienteEmail || c.correo)) : (c.email || c.clienteEmail || c.correo));

const SEGUNDOS_AVISO = 45;
const OPCIONES_LLEGADA = [15, 30, 45, 60];

// Sonido corto de aviso sin archivos externos (Web Audio).
const reproducirAviso = (ctx) => {
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    [0, 0.18, 0.36].forEach((t, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === 2 ? 1175 : 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.17);
    });
  } catch { /* sin audio disponible */ }
};

export default function Calendarioprofesionales({ barberoId: propId, onPendientesChange, onIrAAgenda }) {
  const [barberoId, setBarberoId] = useState(propId || '');
  const [authUid, setAuthUid] = useState(auth.currentUser?.uid || '');
  const [tab, setTab] = useState('solicitudes');
  const [subTabCitas, setSubTabCitas] = useState('pendientes');
  const [selectedDate, setSelectedDate] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modoRango, setModoRango] = useState(false);
  const [citaModal, setCitaModal] = useState(null);
  const [editandoFechaHora, setEditandoFechaHora] = useState(false);
  const [fechaCitaEdit, setFechaCitaEdit] = useState('');
  const [horaCitaEdit, setHoraCitaEdit] = useState('');
  const [guardandoFechaHora, setGuardandoFechaHora] = useState(false);
  const [editarHoraModal, setEditarHoraModal] = useState(null);
  const [nuevaHoraEdit, setNuevaHoraEdit] = useState('');
  const [editandoServicios, setEditandoServicios] = useState(false);
  const [datosEdit, setDatosEdit] = useState(null);
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [serviciosDisponibles, setServiciosDisponibles] = useState([]);
  const [serviciosSeleccionadosCita, setServiciosSeleccionadosCita] = useState([]);
  const [filtroDiaSemana, setFiltroDiaSemana] = useState('');
  const [enLinea, setEnLinea] = useState(false);
  // Posición del profesional conectado: se muestra en su mapa y a los clientes solo su zona (~1 km).
  const [miPosicion, setMiPosicion] = useState(null);
  const demanda = useDemanda(db, enLinea);
  const [modalConfirmarEncendido, setModalConfirmarEncendido] = useState(false);
  const [solicitudesEnLinea, setSolicitudesEnLinea] = useState([]);
  const [detalleSolicitudModal, setDetalleSolicitudModal] = useState(null);
  const [confirmarSolicitudModal, setConfirmarSolicitudModal] = useState(null);
  const [serviciosAceptarSel, setServiciosAceptarSel] = useState([]);
  const [minutosLlegada, setMinutosLlegada] = useState(30);
  const [aceptando, setAceptando] = useState(false);
  const [zonasProfesional, setZonasProfesional] = useState([]);
  const [confirmarFinalizar, setConfirmarFinalizar] = useState(false);
  const [modalIni, setModalIni] = useState('');
  const [modalFin, setModalFin] = useState('');
  const [horasModal, setHorasModal] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [fUnica, setFUnica] = useState('');
  const [fIni, setFIni] = useState('');
  const [fFin, setFFin] = useState('');
  const [loading, setLoading] = useState(false);
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [disp, setDisp] = useState([]);
  const [citasBase, setCitas] = useState([]);
  const [direccionesClientes, setDireccionesClientes] = useState({});
  const [toDelete, setToDelete] = useState([]);
  const [currDate, setCurrDate] = useState(new Date());
  const [gestionModalOpen, setGestionModalOpen] = useState(false);
  const [filtroFechaGestion, setFiltroFechaGestion] = useState('');
  const [solicitudEnMapa, setSolicitudEnMapa] = useState(null);
  const [solicitudEntrante, setSolicitudEntrante] = useState(null);
  const [contraModal, setContraModal] = useState(null); // { sol, precio, minutos }
  const [ocultas, setOcultas] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem('vk_ofertas_ocultas') || '[]')); } catch { return new Set(); } });
  const ocultasRef = useRef(ocultas);
  ocultasRef.current = ocultas;
  const [segundosAviso, setSegundosAviso] = useState(SEGUNDOS_AVISO);
  const [mostrarMapa, setMostrarMapa] = useState(true);
  const [confirmacion, setConfirmacion] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [ahora, setAhora] = useState(Date.now());
  const [avanzandoEtapa, setAvanzandoEtapa] = useState(null);

  const [vinculo, setVinculo] = useState('');
  const [estVinculado, setEstVinculado] = useState(null);
  const horariosBoxRef = useRef(null);
  const switchDragRef = useRef({ startX: 0, moved: false, pointerId: null });
  const audioRef = useRef(null);
  const vistosRef = useRef(new Set());

  const mostrarAviso = (texto, tipo = 'ok') => setAviso({ texto, tipo, id: Date.now() });

  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 3800);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const desbloquearAudio = () => {
    if (audioRef.current) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioRef.current = new Ctx();
  };

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(u => {
      const uid = u?.uid || '';
      setAuthUid(uid);
      if (propId) setBarberoId(propId);
      else if (uid) setBarberoId(uid);
    });
    return () => unsub();
  }, [propId]);

  // Estado conectado / zonas: en tiempo real, así se mantiene sincronizado con el Wallet.
  useEffect(() => {
    if (!barberoId) return undefined;
    const unsub = onSnapshot(doc(db, 'profesionales', barberoId), (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      if (typeof d?.activodomicilios === 'boolean') setEnLinea(d.activodomicilios);
      const zonas = Array.isArray(d?.zonasTrabajo) ? d.zonasTrabajo : [d?.localidad, d?.zona].filter(Boolean);
      setZonasProfesional(zonas);
      setVinculo(d?.establecimientoId && d?.estadoVinculacion === 'aceptado' ? d.establecimientoId : '');
    }, (e) => console.error(e));
    return () => unsub();
  }, [barberoId]);

  // Barbería vinculada: sus horas no se pueden habilitar para domicilios.
  useEffect(() => {
    if (!vinculo) { setEstVinculado(null); return undefined; }
    return onSnapshot(doc(db, 'establecimientos', vinculo), (snap) => setEstVinculado(snap.exists() ? { id: snap.id, ...snap.data() } : null), () => setEstVinculado(null));
  }, [vinculo]);
  useEffect(() => {
    if (estVinculado && barberoId) limpiarHorasEnBarberia(barberoId, estVinculado).catch((e) => console.error(e));
  }, [estVinculado, barberoId]);
  const enBarberia = (fecha, h) => Boolean(estVinculado && fecha && horaEnTurnoBarberia(estVinculado, barberoId, fecha, h));
  const diasModal = (() => {
    if (!modalIni) return [];
    const res = [];
    const a = new Date(`${modalIni}T12:00:00`);
    const b = modoRango && modalFin ? new Date(`${modalFin}T12:00:00`) : new Date(a);
    for (let d = new Date(a); d <= b && res.length < 62; d.setDate(d.getDate() + 1)) res.push(fechaLocal(d));
    return res;
  })();
  // Bloqueada si choca con el horario de la barbería en todos los días elegidos.
  const horaModalBloqueada = (h) => diasModal.length > 0 && diasModal.every((f) => enBarberia(f, h));

  // Horarios disponibles y citas del profesional, en tiempo real.
  useEffect(() => {
    if (!barberoId) return undefined;
    let listos = 0;
    const marcarListo = () => { listos += 1; if (listos >= 2) setCargandoDatos(false); };
    const unsubDisp = onSnapshot(query(collection(db, 'calendarioprofesionales'), where('barberoId', '==', barberoId)), (snap) => {
      setDisp(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      marcarListo();
    }, (e) => { console.error(e); marcarListo(); });
    const unsubCitas = onSnapshot(query(collection(db, 'citas'), where('barberoId', '==', barberoId)), (snap) => {
      setCitas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      marcarListo();
    }, (e) => { console.error(e); marcarListo(); });
    return () => { unsubDisp(); unsubCitas(); };
  }, [barberoId]);

  // Reservas hechas sin sesión con "mi dirección registrada": la dirección se lee del perfil del cliente.
  const idsConDireccionRegistrada = [...new Set(citasBase.filter((c) => c.direccionRegistrada && c.clienteId).map((c) => c.clienteId))].sort().join('|');
  useEffect(() => {
    if (!idsConDireccionRegistrada) return undefined;
    let vivo = true;
    Promise.all(idsConDireccionRegistrada.split('|').map((id) =>
      getDoc(doc(db, 'clientes', id)).then((d) => [id, d.exists() ? d.data() : null]).catch(() => [id, null])
    )).then((pares) => { if (vivo) setDireccionesClientes(Object.fromEntries(pares)); });
    return () => { vivo = false; };
  }, [idsConDireccionRegistrada]);

  const citas = useMemo(() => citasBase.map((c) => {
    const p = c.direccionRegistrada && direccionesClientes[c.clienteId];
    if (!p) return c;
    return {
      ...c,
      direccion: c.direccion || p.direccion || '',
      zona: c.zona || p.zona || '',
      torreApto: c.torreApto || p.torreApto || '',
      referencia: c.referencia || p.referencia || '',
      parqueadero: c.parqueadero || p.parqueadero || '',
      parqueaderoMoto: c.parqueaderoMoto ?? p.parqueadero === 'si',
      clienteNombre: [p.nombre, p.apellido].filter(Boolean).join(' ') || c.clienteNombre,
      nombreCliente: [p.nombre, p.apellido].filter(Boolean).join(' ') || c.nombreCliente,
    };
  }), [citasBase, direccionesClientes]);

  useEffect(() => {
    if (!barberoId) return;
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'servicios'), where('barberoId', '==', barberoId)));
        const lista = [];
        snap.forEach(d => {
          const s = d.data();
          if (!String(s.duracion || s.categoria || s.nombre || '').toLowerCase().includes('interno')) {
            const p = parsePrecioNumero(s.precioNum ?? s.precio ?? s.precioText ?? s.valor) ?? 35000;
            lista.push({ id: d.id, nombre: s.nombre || s.name || 'Servicio', precioNum: p, precioFormatted: s.precioText || formatearCOP(p) });
          }
        });
        setServiciosDisponibles(lista);
      } catch (e) { console.error(e); }
    })();
  }, [barberoId]);

  useEffect(() => {
    const uidActual = barberoId || authUid || '';
    // Solo las solicitudes pendientes (las aceptadas o canceladas se acumulan en la colección).
    const unsub = onSnapshot(query(collection(db, 'serviciosenlinea'), where('estado', '==', 'pendiente')), (snap) => {
      const lista = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(s => (s.estado || 'pendiente').toLowerCase() === 'pendiente')
        .filter(s => !(s.tipoSolicitud === 'oferta' && ocultasRef.current.has(s.id)))
        .filter(s => {
          const destino = s.profesionalId || s.profesionalDestinoId || s.barberoId || s.profesionalUid || s.idProfesional || '';
          if (!destino) return !s.soloProfesional;
          if (!uidActual) return true;
          return String(destino) === String(uidActual);
        })
        .sort((a, b) => (fechaDeCreacion(b.creadoEn)?.getTime() || 0) - (fechaDeCreacion(a.creadoEn)?.getTime() || 0));
      setSolicitudesEnLinea(lista);
    }, (e) => console.error(e));
    return () => unsub();
  }, [barberoId, authUid, ocultas]);

  const estaEnMiZona = (sol) => {
    const obj = norm(sol.zona || sol.direccion || '');
    if (!obj || !zonasProfesional.length) return true;
    return zonasProfesional.some(z => { const zn = norm(z); return zn && (zn.includes(obj) || obj.includes(zn)); });
  };

  // Primero la coincidencia exacta; si no hay, la parcial ("Barba" no debe ganarle a "Corte + barba").
  const buscarServicioDisponible = (nombre) => {
    const n = norm(nombre);
    return serviciosDisponibles.find(sd => norm(sd.nombre) === n) ||
      serviciosDisponibles.find(sd => norm(sd.nombre).includes(n) || n.includes(norm(sd.nombre)));
  };

  const resolverServiciosCliente = (sol) => {
    // Oferta del cliente: los servicios valen lo que ofertó (o lo acordado en la contraoferta).
    if (esOferta(sol)) {
      const items = Array.isArray(sol.servicios) ? sol.servicios : [];
      const base = items.reduce((a, it) => a + (Number(it.precioNum) || 0), 0) || 1;
      const total = precioDeOferta(sol);
      return items.map((it) => { const n = Math.round(((Number(it.precioNum) || 0) / base) * total); return { nombre: it.nombre || 'Servicio', precioNum: n, precio: formatearCOP(n) }; });
    }
    const raw = Array.isArray(sol?.servicios) ? sol.servicios : [];
    const preciosDetalle = Array.isArray(sol?.serviciosDetalle) ? sol.serviciosDetalle : [];

    return raw.map((item) => {
      if (typeof item === 'object' && item !== null) {
        const nombre = item.nombre || item.name || item.servicio || 'Servicio';
        const matchDetalle = preciosDetalle.find(
          (pd) => norm(pd?.nombre || pd?.name || '') === norm(nombre)
        );
        const matchDisp = buscarServicioDisponible(nombre);
        const rawPrecio =
          item.precioNum ?? item.precio ?? item.precioFormatted ?? item.valor ?? item.price ??
          matchDetalle?.precioNum ?? matchDetalle?.precio ?? matchDetalle?.precioFormatted ??
          matchDisp?.precioNum ?? matchDisp?.precioFormatted ?? 35000;
        const precioNum = parsePrecioNumero(rawPrecio) ?? 35000;
        const precioTexto =
          (typeof item.precioFormatted === 'string' && item.precioFormatted.trim()) ||
          (typeof item.precio === 'string' && item.precio.trim()) ||
          (typeof matchDetalle?.precioFormatted === 'string' && matchDetalle.precioFormatted.trim()) ||
          (typeof matchDetalle?.precio === 'string' && matchDetalle.precio.trim()) ||
          matchDisp?.precioFormatted ||
          formatearCOP(precioNum);
        return { nombre, precioNum, precio: precioTexto };
      }

      const nombreStr = String(item);
      const matchDetalle = preciosDetalle.find(
        (pd) => norm(pd?.nombre || pd?.name || '') === norm(nombreStr)
      );
      const matchDisp = buscarServicioDisponible(nombreStr);
      const rawPrecio =
        matchDetalle?.precioNum ?? matchDetalle?.precio ?? matchDetalle?.precioFormatted ??
        matchDisp?.precioNum ?? matchDisp?.precioFormatted ?? 35000;
      const precioNum = parsePrecioNumero(rawPrecio) ?? 35000;
      const precioTexto =
        (typeof matchDetalle?.precioFormatted === 'string' && matchDetalle.precioFormatted.trim()) ||
        (typeof matchDetalle?.precio === 'string' && matchDetalle.precio.trim()) ||
        matchDisp?.precioFormatted ||
        formatearCOP(precioNum);
      return { nombre: matchDisp?.nombre || nombreStr, precioNum, precio: precioTexto };
    });
  };

  // Solicitudes con servicios, total y posición en el mapa ya calculados.
  const solicitudesConMapa = useMemo(() => solicitudesEnLinea.map((sol) => {
    const ubic = ubicarSolicitudEnMapa(sol);
    const serviciosRes = resolverServiciosCliente(sol);
    const totalNum = serviciosRes.reduce((acc, s) => acc + s.precioNum, 0);
    return {
      ...sol,
      cliente: sol.clienteNombre || 'Cliente',
      servicio: serviciosRes.length ? serviciosRes.map(s => s.nombre).join(', ') : 'Servicio',
      serviciosResueltos: serviciosRes,
      zonaTexto: sol.zona || sol.direccion || 'Bogotá',
      valor: esOferta(sol) ? formatearCOP(precioDeOferta(sol)) : (sol.precioTotal || (serviciosRes.length ? formatearCOP(totalNum) : 'N/A')),
      miContraoferta: sol.contraofertas?.[barberoId] || null,
      enZona: estaEnMiZona(sol),
      coords: ubic.coords,
      pin: ubic.pin
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [solicitudesEnLinea, serviciosDisponibles, zonasProfesional]);

  useEffect(() => {
    onPendientesChange?.(enLinea ? solicitudesEnLinea.length : 0);
  }, [enLinea, solicitudesEnLinea.length, onPendientesChange]);

  // Aviso de solicitud nueva (sonido + vibración) mientras estás conectado.
  useEffect(() => {
    if (!enLinea) return;
    const nuevas = solicitudesConMapa.filter(s => !vistosRef.current.has(s.id));
    solicitudesConMapa.forEach(s => vistosRef.current.add(s.id));
    if (nuevas.length) {
      setSolicitudEntrante(nuevas[0]);
      setSegundosAviso(SEGUNDOS_AVISO);
      reproducirAviso(audioRef.current);
      try { navigator.vibrate?.([250, 120, 250]); } catch { /* sin vibración */ }
    }
  }, [enLinea, solicitudesConMapa]);

  // Si la solicitud del aviso ya no está pendiente (cancelada o aceptada), se cierra.
  useEffect(() => {
    if (solicitudEntrante && !solicitudesEnLinea.some(s => s.id === solicitudEntrante.id)) setSolicitudEntrante(null);
  }, [solicitudesEnLinea, solicitudEntrante]);

  useEffect(() => {
    if (!solicitudEntrante) return undefined;
    const t = setInterval(() => setSegundosAviso(s => {
      if (s <= 1) { setSolicitudEntrante(null); return SEGUNDOS_AVISO; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [solicitudEntrante]);

  const abrirDetalleSolicitud = (sol) => {
    setDetalleSolicitudModal({ ...sol, serviciosResueltos: resolverServiciosCliente(sol) });
  };

  const abrirConfirmarSolicitud = (sol) => {
    if (!barberoId) return mostrarAviso('Inicia sesión para aceptar.', 'error');
    setSolicitudEntrante(null);
    setDetalleSolicitudModal(null);
    setServiciosAceptarSel(resolverServiciosCliente(sol));
    setMinutosLlegada(30);
    setConfirmarSolicitudModal(sol);
  };

  const handleEliminarSolicitudLista = async (solId) => {
    try {
      await deleteDoc(doc(db, 'serviciosenlinea', solId));
      if (confirmarSolicitudModal?.id === solId) setConfirmarSolicitudModal(null);
      if (detalleSolicitudModal?.id === solId) setDetalleSolicitudModal(null);
      if (solicitudEntrante?.id === solId) setSolicitudEntrante(null);
      mostrarAviso('Solicitud rechazada.');
    } catch (e) {
      console.error(e);
      mostrarAviso('Error al rechazar la solicitud.', 'error');
    }
  };

  const ocultarOferta = (sol) => {
    setOcultas((o) => { const n = new Set(o); n.add(sol.id); try { localStorage.setItem('vk_ofertas_ocultas', JSON.stringify([...n].slice(-200))); } catch { /* */ } return n; });
    if (detalleSolicitudModal?.id === sol.id) setDetalleSolicitudModal(null);
    if (solicitudEntrante?.id === sol.id) setSolicitudEntrante(null);
    mostrarAviso('Oferta descartada.');
  };

  const pedirRechazo = (sol) => (esOferta(sol) ? ocultarOferta(sol) : setConfirmacion({
    titulo: 'Rechazar solicitud',
    texto: `La solicitud de ${sol.clienteNombre || 'este cliente'} se eliminará y no podrás recuperarla.`,
    boton: 'Sí, rechazar',
    peligro: true,
    accion: () => handleEliminarSolicitudLista(sol.id),
  }));

  // Acepta una solicitud u oferta. Con transacción: si otro profesional la tomó primero, avisa.
  const aceptarSolicitud = async (sol, serviciosSel, minutos) => {
    const momento = new Date();
    const llegada = new Date(momento.getTime() + minutos * 60000);
    const fecha = fechaLocal(llegada);
    const hora = llegada.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const serviciosLimpios = normalizarServicios(serviciosSel);
    const precioTotal = esOferta(sol)
      ? formatearCOP(precioDeOferta(sol))
      : serviciosLimpios.length ? formatearCOP(serviciosLimpios.reduce((a, s) => a + s.precioNum, 0)) : 'N/A';
    let nombreYo = '';
    try { const p = await getDoc(doc(db, 'profesionales', barberoId)); const d = p.data() || {}; nombreYo = [d.nombre, d.apellido].filter(Boolean).join(' ') || d.name || ''; } catch { /* sin nombre */ }
    const gane = await tomarOferta(db, sol.id, {
      aceptadaEn: momento.toISOString(), barberoId, profesionalId: barberoId, ...(nombreYo ? { profesionalNombre: nombreYo } : {}),
      etapa: 'aceptada', minutosLlegada: minutos, ...(esOferta(sol) ? { precioAcordado: precioDeOferta(sol) } : {}),
    });
    if (!gane) return { hora, gane: false };
    const nuevaCita = {
      barberoId,
      ...(nombreYo ? { profesionalNombre: nombreYo } : {}),
      nombreCliente: sol.clienteNombre || 'Cliente',
      clienteNombre: sol.clienteNombre || 'Cliente',
      clienteId: sol.clienteId || null,
      telefono: sol.clienteTelefono || '',
      clienteTelefono: sol.clienteTelefono || '',
      email: sol.email || sol.clienteEmail || '',
      clienteEmail: sol.clienteEmail || sol.email || '',
      direccion: sol.direccion || '',
      zona: sol.zona || '',
      torreApto: sol.torreApto || '',
      referencia: sol.referencia || '',
      parqueadero: sol.parqueadero || '',
      parqueaderoMoto: Boolean(sol.parqueaderoMoto),
      servicios: serviciosLimpios,
      precioTotal,
      descripcion: sol.descripcion || '',
      fecha,
      hora,
      estado: 'confirmada',
      origen: 'serviciosenlinea',
      ...(esOferta(sol) ? { deOferta: true } : {}),
      solicitudId: sol.id,
      etapa: 'aceptada',
      minutosLlegada: minutos,
      aceptadaEn: momento.toISOString()
    };
    const ref = await addDoc(collection(db, 'citas'), nuevaCita);
    avisarCita({ ...nuevaCita, id: ref.id }, 'nueva');
    return { hora, gane: true };
  };

  const confirmarAceptarSolicitud = async () => {
    const sol = confirmarSolicitudModal;
    if (!sol || !barberoId || aceptando) return;
    setAceptando(true);
    try {
      const { hora, gane } = await aceptarSolicitud(sol, serviciosAceptarSel, minutosLlegada);
      setConfirmarSolicitudModal(null);
      setDetalleSolicitudModal(null);
      if (!gane) { mostrarAviso('Otro profesional la tomó primero.', 'error'); return; }
      setTab('en_curso');
      onIrAAgenda?.();
      mostrarAviso(`Servicio aceptado · ${sol.clienteNombre || 'Cliente'} · llegada ${hora}`);
    } catch (e) {
      console.error(e);
      mostrarAviso('No se pudo aceptar la solicitud.', 'error');
    } finally {
      setAceptando(false);
    }
  };

  // Contraoferta del profesional a una oferta del cliente.
  const enviarContraoferta = async () => {
    const c = contraModal;
    if (!c || !barberoId) return;
    try {
      const p = await getDoc(doc(db, 'profesionales', barberoId)); const d = p.data() || {};
      await contraofertar(db, c.sol.id, { id: barberoId, barberoId, tipo: 'profesional', nombre: [d.nombre, d.apellido].filter(Boolean).join(' ') || d.name || 'Profesional', foto: d.foto || d.fotoPerfil || d.photoURL || '' }, c.precio, c.minutos);
      setContraModal(null);
      mostrarAviso(`Contraoferta enviada: ${formatearCOP(c.precio)}`);
    } catch (e) {
      console.error(e);
      mostrarAviso('No se pudo enviar la contraoferta.', 'error');
    }
  };

  // Si el cliente acepta mi contraoferta, el servicio se confirma solo.
  const confirmandoRef = useRef(new Set());
  useEffect(() => {
    if (!barberoId) return undefined;
    return onSnapshot(query(collection(db, 'serviciosenlinea'), where('aceptoContraofertaDe', '==', barberoId), where('estado', '==', 'contraoferta_aceptada')), (snap) => {
      snap.docs.forEach(async (d) => {
        if (confirmandoRef.current.has(d.id)) return;
        confirmandoRef.current.add(d.id);
        const sol = { id: d.id, ...d.data() };
        try {
          const { hora, gane } = await aceptarSolicitud(sol, resolverServiciosCliente(sol), Number(sol.minutosLlegada) || 30);
          if (gane) { setTab('en_curso'); onIrAAgenda?.(); mostrarAviso(`¡${sol.clienteNombre || 'El cliente'} aceptó tu contraoferta! Llegada ${hora}`); }
        } catch (e) { console.error(e); confirmandoRef.current.delete(d.id); }
      });
    }, () => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barberoId]);

  const guardarEstadoDomicilios = async (estado) => {
    if (!barberoId) return;
    try {
      const encendido = Boolean(estado);
      await setDoc(doc(db, 'profesionales', barberoId), { activodomicilios: encendido }, { merge: true });
      if (encendido) {
        const profSnap = await getDoc(doc(db, 'profesionales', barberoId));
        const profData = profSnap.exists() ? profSnap.data() : {};
        await setDoc(doc(db, 'profesionalesactivos', barberoId), {
          ...profData,
          barberoId,
          activodomicilios: true,
          activoEnLinea: true,
          actualizadoEn: new Date().toISOString()
        }, { merge: true });
      } else {
        await deleteDoc(doc(db, 'profesionalesactivos', barberoId));
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (!enLinea || !barberoId || !navigator.geolocation) return undefined;
    let ultima = '';
    const guardar = (p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      setMiPosicion(pos);
      const z = zonaAprox(pos, 0.01);
      const k = `${z.lat},${z.lng}`;
      if (k === ultima) return;
      ultima = k;
      setDoc(doc(db, 'profesionalesactivos', barberoId), { ubicacionZona: z, ubicacionZonaEn: new Date().toISOString() }, { merge: true }).catch(() => {});
    };
    const id = navigator.geolocation.watchPosition(guardar, () => {}, { enableHighAccuracy: false, maximumAge: 120000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [enLinea, barberoId]);

  const solicitarCambioEstado = (objetivoEncendido) => {
    desbloquearAudio();
    if (objetivoEncendido) {
      if (!enLinea) setModalConfirmarEncendido(true);
    } else {
      setEnLinea(false);
      setSolicitudEntrante(null);
      guardarEstadoDomicilios(false);
    }
  };

  const confirmarEncendidoDomicilios = async () => {
    desbloquearAudio();
    setModalConfirmarEncendido(false);
    vistosRef.current = new Set();
    setEnLinea(true);
    await guardarEstadoDomicilios(true);
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!modalIni || !horasModal.length) return mostrarAviso('Elige la fecha y al menos una hora.', 'error');
    setLoading(true);
    try {
      let start = new Date(modalIni), end = modoRango && modalFin ? new Date(modalFin) : new Date(modalIni);
      while (start <= end) {
        const fStr = start.toISOString().split('T')[0];
        for (const h of horasModal) if (!enBarberia(fStr, h)) await setDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fStr}_${h.replace(/\s+/g, '_')}`), { barberoId, fecha: fStr, hora: h, ocupado: false }, { merge: true });
        start.setDate(start.getDate() + 1);
      }
      setIsModalOpen(false); setHorasModal([]);
      mostrarAviso('Horarios guardados.');
    } catch { mostrarAviso('Error al guardar los horarios.', 'error'); } finally { setLoading(false); }
  };

  const handleUpdateHora = async (e) => {
    e.preventDefault();
    if (!nuevaHoraEdit) return;
    if (enBarberia(editarHoraModal.fecha, nuevaHoraEdit)) return mostrarAviso('Esa hora está dentro de tu horario en la barbería.', 'error');
    try {
      await deleteDoc(doc(db, 'calendarioprofesionales', editarHoraModal.id));
      await setDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${editarHoraModal.fecha}_${nuevaHoraEdit.replace(/\s+/g, '_')}`), { barberoId, fecha: editarHoraModal.fecha, hora: nuevaHoraEdit, ocupado: false });
      setEditarHoraModal(null); setNuevaHoraEdit('');
      mostrarAviso('Horario actualizado.');
    } catch { mostrarAviso('Error al actualizar el horario.', 'error'); }
  };

  // Editar todos los datos del cliente y la dirección de la cita.
  const abrirEditarDatos = (c) => setDatosEdit({
    nombre: nombreCliente(c) || '',
    telefono: c.telefono || telefonoCliente(c) || '',
    email: c.email || c.clienteEmail || c.correo || '',
    direccion: c.direccion || '',
    torreApto: c.torreApto || '',
    referencia: c.referencia || '',
    parqueaderoMoto: Boolean(c.parqueaderoMoto),
  });
  const handleGuardarDatosCita = async (e) => {
    e.preventDefault();
    if (!citaModal || !datosEdit) return;
    const d = Object.fromEntries(Object.entries(datosEdit).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    if (!d.nombre) return mostrarAviso('Escribe el nombre del cliente.', 'error');
    if (esDomicilio(citaModal) && !d.direccion) return mostrarAviso('Escribe la dirección.', 'error');
    setGuardandoDatos(true);
    try {
      const cambios = {
        nombreCliente: d.nombre, clienteNombre: d.nombre,
        telefono: d.telefono, clienteTelefono: d.telefono,
        email: d.email, clienteEmail: d.email,
        direccion: d.direccion, torreApto: d.torreApto, referencia: d.referencia,
        parqueaderoMoto: d.parqueaderoMoto, parqueadero: d.parqueaderoMoto ? 'si' : 'no',
        // Lo escrito aquí manda sobre los datos guardados del cliente.
        direccionRegistrada: false,
      };
      await updateDoc(doc(db, 'citas', citaModal.id), cambios);
      if (citaModal.solicitudId) {
        try { await updateDoc(doc(db, 'serviciosenlinea', citaModal.solicitudId), { direccion: d.direccion, torreApto: d.torreApto, referencia: d.referencia, parqueaderoMoto: d.parqueaderoMoto }); } catch { /* la solicitud pudo eliminarse */ }
      }
      setCitaModal((prev) => ({ ...prev, ...cambios }));
      setDatosEdit(null);
      mostrarAviso('Datos de la cita actualizados.');
    } catch (err) {
      console.error(err);
      mostrarAviso('No se pudieron guardar los datos.', 'error');
    } finally {
      setGuardandoDatos(false);
    }
  };

  const handleGuardarFechaHoraCita = async (e) => {
    e.preventDefault();
    if (!citaModal || !fechaCitaEdit || !horaCitaEdit) return mostrarAviso('Selecciona fecha y hora.', 'error');
    setGuardandoFechaHora(true);
    try {
      const fechaAnterior = citaModal.fecha;
      const horaAnterior = citaModal.hora;
      await updateDoc(doc(db, 'citas', citaModal.id), { fecha: fechaCitaEdit, hora: horaCitaEdit });
      if (fechaAnterior && horaAnterior && (fechaAnterior !== fechaCitaEdit || horaAnterior !== horaCitaEdit)) {
        try {
          await updateDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fechaAnterior}_${horaAnterior.replace(/\s+/g, '_')}`), { ocupado: false });
        } catch { /* el horario anterior puede no existir */ }
      }
      try {
        await setDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fechaCitaEdit}_${horaCitaEdit.replace(/\s+/g, '_')}`), {
          barberoId,
          fecha: fechaCitaEdit,
          hora: horaCitaEdit,
          ocupado: true,
          clienteNombre: citaModal.nombreCliente || citaModal.clienteNombre || 'Cliente',
          clienteEmail: citaModal.email || '',
          clienteTelefono: citaModal.telefono || ''
        }, { merge: true });
      } catch { /* no bloquea el cambio de la cita */ }
      setCitaModal(prev => ({ ...prev, fecha: fechaCitaEdit, hora: horaCitaEdit }));
      setEditandoFechaHora(false);
      mostrarAviso('Fecha y hora actualizadas.');
    } catch (err) {
      console.error(err);
      mostrarAviso('Error al actualizar fecha y hora.', 'error');
    } finally {
      setGuardandoFechaHora(false);
    }
  };

  const eliminarCita = async (citaId, fechaCita, horaCita) => {
    try {
      await deleteDoc(doc(db, 'citas', citaId));
      try { await updateDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fechaCita}_${String(horaCita || '').replace(/\s+/g, '_')}`), { ocupado: false }); } catch { /* sin horario asociado */ }
      cerrarDrawerCita();
      mostrarAviso('Cita eliminada.');
    } catch { mostrarAviso('Error al eliminar la cita.', 'error'); }
  };

  const handleDeleteCita = (citaId, fechaCita, horaCita) => setConfirmacion({
    titulo: 'Eliminar cita',
    texto: '¿Seguro que quieres eliminar y cancelar esta cita? Esta acción no se puede deshacer.',
    boton: 'Sí, eliminar',
    peligro: true,
    accion: () => eliminarCita(citaId, fechaCita, horaCita),
  });

  const handleFinalizarCita = async (citaId, fechaCita, horaCita) => {
    try {
      await updateDoc(doc(db, 'citas', citaId), { estado: 'finalizada', etapa: 'finalizada', finalizadaEn: new Date().toISOString() });
      try { await updateDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fechaCita}_${String(horaCita || '').replace(/\s+/g, '_')}`), { ocupado: false }); } catch { /* sin horario asociado */ }
      const c = citasBase.find((x) => x.id === citaId);
      if (c && c.estado !== 'finalizada') avisarCita({ ...c, estado: 'finalizada' }, 'finalizada');
      cerrarDrawerCita();
      mostrarAviso('¡Servicio finalizado!');
    } catch { mostrarAviso('Error al finalizar.', 'error'); }
  };

  // Avanza el servicio a la siguiente etapa; desde "En servicio" lo finaliza.
  const avanzarEtapa = async (cita) => {
    const i = indiceEtapa(cita);
    setAvanzandoEtapa(cita.id);
    try {
      if (i >= ETAPAS.length - 1) {
        await handleFinalizarCita(cita.id, cita.fecha, cita.hora);
        if (cita.solicitudId) {
          try { await updateDoc(doc(db, 'serviciosenlinea', cita.solicitudId), { etapa: 'finalizada', etapaActualizadaEn: new Date().toISOString() }); } catch { /* la solicitud pudo eliminarse */ }
        }
      } else {
        const siguiente = ETAPAS[i + 1].id;
        const marca = new Date().toISOString();
        await updateDoc(doc(db, 'citas', cita.id), { etapa: siguiente, etapaActualizadaEn: marca });
        if (cita.solicitudId) {
          try { await updateDoc(doc(db, 'serviciosenlinea', cita.solicitudId), { etapa: siguiente, etapaActualizadaEn: marca }); } catch { /* la solicitud pudo eliminarse */ }
        }
      }
    } catch (e) {
      console.error(e);
      mostrarAviso('No se pudo actualizar el servicio.', 'error');
    } finally {
      setAvanzandoEtapa(null);
    }
  };

  const handleGuardarServicios = async () => {
    if (!serviciosSeleccionadosCita.length) return mostrarAviso('Selecciona al menos un servicio.', 'error');
    const serviciosLimpios = normalizarServicios(serviciosSeleccionadosCita);
    const totalF = formatearCOP(serviciosLimpios.reduce((a, s) => a + s.precioNum, 0));
    try {
      await updateDoc(doc(db, 'citas', citaModal.id), { servicios: serviciosLimpios, servicio: serviciosLimpios.map((s) => s?.nombre || s).filter(Boolean).join(', '), precioTotal: totalF, precio: serviciosLimpios.reduce((a, s) => a + (Number(s.precioNum) || 0), 0) });
      setCitaModal(prev => ({ ...prev, servicios: serviciosLimpios, precioTotal: totalF }));
      setEditandoServicios(false);
      mostrarAviso('Servicios actualizados.');
    } catch (e) { console.error('Error al actualizar:', e); mostrarAviso(`Error al guardar: ${e.message}`, 'error'); }
  };

  const borrarHorarios = async (ids) => {
    setLoading(true);
    try {
      // En lotes: eliminar todos de un solo golpe es rápido aunque sean cientos.
      for (let k = 0; k < ids.length; k += 400) {
        const lote = writeBatch(db);
        ids.slice(k, k + 400).forEach((i) => lote.delete(doc(db, 'calendarioprofesionales', i)));
        await lote.commit();
      }
      setToDelete([]);
      setEditarHoraModal(null);
      mostrarAviso(ids.length > 1 ? `${ids.length} horarios eliminados.` : 'Horario eliminado.');
    } finally { setLoading(false); }
  };

  const handleDelete = (id) => {
    const ids = id ? [id] : toDelete;
    if (!ids.length) return;
    setConfirmacion({
      titulo: ids.length > 1 ? `Eliminar ${ids.length} horarios` : 'Eliminar horario',
      texto: 'Los clientes ya no podrán reservar en estos horarios.',
      boton: 'Eliminar',
      peligro: true,
      accion: () => borrarHorarios(ids),
    });
  };

  const daysInMonth = () => {
    const y = currDate.getFullYear(), m = currDate.getMonth(), first = new Date(y, m, 1).getDay() - 1, total = new Date(y, m + 1, 0).getDate();
    let res = Array(first < 0 ? 6 : first).fill({ vacio: true });
    for (let i = 1; i <= total; i++) res.push({ fechaStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`, diaMes: i, vacio: false });
    return res;
  };

  const citasFiltradas = citas.filter(c => {
    const estado = (c.estado || 'pendiente').toLowerCase();
    if (estado === 'cancelada') return false;
    if (subTabCitas === 'pendientes' && estado === 'finalizada') return false;
    if (subTabCitas === 'finalizadas' && estado !== 'finalizada') return false;
    if (filtroTipo === 'dia') return fUnica ? c.fecha === fUnica : true;
    if (filtroTipo === 'rango') return (!fIni || !fFin) || (c.fecha >= fIni && c.fecha <= fFin);
    return true;
  }).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || horaAMinutos(a.hora) - horaAMinutos(b.hora));

  const dispFiltrados = disp.filter(item => {
    if (!filtroDiaSemana && filtroDiaSemana !== 0 && filtroDiaSemana !== '0') return true;
    const [y, m, d] = item.fecha.split('-').map(Number);
    return new Date(y, m - 1, d).getDay() === Number(filtroDiaSemana);
  });

  const hoyStr = fechaLocal();

  const openCita = (c) => {
    setCitaModal(c);
    setEditandoServicios(false);
    setEditandoFechaHora(false);
    setFechaCitaEdit(c.fecha || '');
    setHoraCitaEdit(c.hora || '');
    setConfirmarFinalizar(false);
    setServiciosSeleccionadosCita(c.servicios || []);
  };

  const cerrarDrawerCita = () => {
    setCitaModal(null);
    setEditandoServicios(false);
    setEditandoFechaHora(false);
    setDatosEdit(null);
    setConfirmarFinalizar(false);
  };

  // Mantiene el detalle abierto sincronizado con los cambios en tiempo real.
  useEffect(() => {
    if (!citaModal) return;
    const actual = citas.find(c => c.id === citaModal.id);
    if (actual && (actual.etapa !== citaModal.etapa || actual.estado !== citaModal.estado)) {
      setCitaModal(prev => (prev ? { ...prev, etapa: actual.etapa, estado: actual.estado } : prev));
    }
  }, [citas, citaModal]);

  const totalAceptarModal = serviciosAceptarSel.reduce((acc, s) => acc + (parsePrecioNumero(s.precioNum ?? s.precio ?? s.precioFormatted) ?? 35000), 0);

  // ---- Datos derivados para "En curso" y el resumen del día ----
  const citasVigentes = citas.filter(c => !esFinalizada(c) && !esCancelada(c) && !esBloqueo(c));
  const ordenarPorHora = (a, b) => (a.fecha || '').localeCompare(b.fecha || '') || horaAMinutos(a.hora) - horaAMinutos(b.hora);
  const enMarcha = citasVigentes.filter(c => ['en_camino', 'llegue', 'en_servicio'].includes(c.etapa));
  const deHoy = citasVigentes.filter(c => c.fecha === hoyStr && !enMarcha.includes(c)).sort(ordenarPorHora);
  const servicioPrincipal = enMarcha.sort((a, b) => indiceEtapa(b) - indiceEtapa(a))[0] || deHoy[0] || null;
  const siguientesHoy = [...enMarcha, ...deHoy].filter(c => c !== servicioPrincipal);
  const proximosDias = citasVigentes.filter(c => (c.fecha || '') > hoyStr).sort(ordenarPorHora).slice(0, 6);
  const sinCerrar = citasVigentes.filter(c => c.fecha && c.fecha < hoyStr && !enMarcha.includes(c)).sort(ordenarPorHora);
  const citasHoyTotal = citas.filter(c => c.fecha === hoyStr && !esCancelada(c) && !esBloqueo(c));
  const producidoHoy = citasHoyTotal.filter(esFinalizada).reduce((acc, c) => acc + totalDeCita(c), 0);
  const enCursoCount = (servicioPrincipal ? 1 : 0) + siguientesHoy.length;

  // ---------------- Vistas ----------------

  const tarjetaEstado = (
    <section className={`relative overflow-hidden rounded-[28px] text-white p-5 shadow-xl transition-colors duration-500 ${enLinea ? 'bg-vk-intenso shadow-blue-800/25' : 'bg-slate-900'}`}>
      <div className={`absolute -top-16 -right-10 w-48 h-48 rounded-full blur-3xl transition-colors duration-500 ${enLinea ? 'bg-cyan-300/30' : 'bg-slate-600/25'}`} />
      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="relative flex w-2.5 h-2.5">
              {enLinea && <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />}
              <span className={`relative inline-flex w-2.5 h-2.5 rounded-full ${enLinea ? 'bg-emerald-400' : 'bg-slate-500'}`} />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">Domicilios</span>
          </div>
          <p className="text-2xl font-black mt-1 leading-none">{enLinea ? 'Conectado' : 'Desconectado'}</p>
          <p className="text-xs text-white/60 mt-1.5">{enLinea ? 'Estás recibiendo solicitudes de clientes' : 'Conéctate para recibir solicitudes'}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enLinea}
          aria-label={enLinea ? 'Desconectarme' : 'Conectarme'}
          onPointerDown={(e) => {
            switchDragRef.current = { startX: e.clientX, moved: false, pointerId: e.pointerId };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (switchDragRef.current.pointerId !== e.pointerId) return;
            const deltaX = e.clientX - switchDragRef.current.startX;
            if (Math.abs(deltaX) > 10) {
              switchDragRef.current.moved = true;
              solicitarCambioEstado(deltaX > 10);
              switchDragRef.current.pointerId = null;
            }
          }}
          onPointerUp={() => {
            const wasMoved = switchDragRef.current.moved;
            switchDragRef.current.pointerId = null;
            if (!wasMoved) solicitarCambioEstado(!enLinea);
          }}
          className={`shrink-0 w-[76px] h-10 rounded-full p-1 transition-colors duration-300 cursor-pointer flex items-center touch-none ${enLinea ? 'bg-emerald-500' : 'bg-white/15'}`}
        >
          <span className={`w-8 h-8 rounded-full bg-white shadow-md transition-transform duration-300 flex items-center justify-center ${enLinea ? 'translate-x-9 text-emerald-600' : 'translate-x-0 text-slate-400'}`}>
            <Icono.rayo className="w-4 h-4" />
          </span>
        </button>
      </div>

      <div className="relative grid grid-cols-3 gap-2 mt-5">
        {[
          ['Solicitudes', enLinea ? solicitudesEnLinea.length : '–'],
          ['Citas hoy', citasHoyTotal.length],
          ['Producido hoy', producidoHoy ? `$${producidoHoy.toLocaleString('es-CO')}` : '$0'],
        ].map(([lbl, val]) => (
          <div key={lbl} className="rounded-2xl bg-white/[0.07] ring-1 ring-white/10 px-3 py-2.5">
            <p className="text-[10px] font-semibold text-white/55 uppercase tracking-wide">{lbl}</p>
            <p className="text-base font-extrabold mt-0.5 truncate">{val}</p>
          </div>
        ))}
      </div>
    </section>
  );

  const pestanas = [
    ['solicitudes', 'Solicitudes', Icono.rayo, enLinea ? solicitudesEnLinea.length : 0],
    ['en_curso', 'En curso', Icono.moto, enCursoCount],
    ['calendario', 'Horarios', Icono.calendario, 0],
    ['agendados', 'Citas', Icono.lista, 0],
  ];

  const barraPestanas = (
    <nav className="sticky top-[61px] z-20 -mx-3 px-3 py-2 bg-slate-50/90 backdrop-blur-md" aria-label="Secciones de la agenda">
      <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-2xl ring-1 ring-slate-200 shadow-sm">
        {pestanas.map(([id, lbl, Ico, badge]) => {
          const activa = tab === id;
          return (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={activa ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${activa ? 'bg-vk text-white shadow-md shadow-sky-500/25' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}`}>
              <Ico className="w-[18px] h-[18px]" />
              <span>{lbl}</span>
              {badge > 0 && (
                <span className={`absolute top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center ${activa ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-500 text-white'}`}>{badge}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );

  const tarjetaSolicitud = (sol) => (
    <article key={sol.id} className={`bg-white rounded-3xl ring-1 shadow-sm overflow-hidden transition ${solicitudEnMapa?.id === sol.id ? 'ring-slate-900' : 'ring-slate-200'}`}>
      <button type="button" onClick={() => { setSolicitudEnMapa(sol); abrirDetalleSolicitud(sol); }} className="w-full text-left p-4 cursor-pointer">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Insignia tono={sol.enZona ? 'emerald' : 'amber'}>{sol.enZona ? 'En tu zona' : 'Fuera de tu zona'}</Insignia>
              {esOferta(sol) && <Insignia tono="emerald">Oferta del cliente</Insignia>}
              {sol.creadoEn && <span className="text-[11px] font-semibold text-slate-400">{tiempoTranscurrido(sol.creadoEn, ahora)}</span>}
            </div>
            <p className="text-base font-extrabold text-slate-900 mt-1.5 truncate">{sol.cliente}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase">{esOferta(sol) ? 'Ofrece' : 'Ganancia'}</p>
            <p className="text-lg font-black text-slate-900 leading-tight">{sol.valor}</p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5 text-[13px]">
          <p className="flex items-start gap-2 text-slate-700"><Icono.tijera className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" /><span className="line-clamp-2">{sol.servicio}</span></p>
          <p className="flex items-start gap-2 text-slate-700"><Icono.pin className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" /><span className="truncate">{sol.zonaTexto}</span></p>
          {sol.descripcion && <p className="text-xs text-slate-500 bg-slate-50 rounded-xl px-3 py-2 line-clamp-2">“{sol.descripcion}”</p>}
        </div>
      </button>
      {esOferta(sol) ? (
        <div className="px-4 pb-4 space-y-2">
          {sol.miContraoferta && <p className="text-xs font-bold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-3 py-2">Tu contraoferta: {formatearCOP(sol.miContraoferta.precio)} · esperando al cliente</p>}
          <div className="grid grid-cols-[auto_auto_1fr] gap-2">
            <button type="button" onClick={() => pedirRechazo(sol)} className="px-3 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer transition">Descartar</button>
            <button type="button" onClick={() => setContraModal({ sol, precio: precioDeOferta(sol) + 5000, minutos: 30 })} className="px-3 py-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-sm font-extrabold cursor-pointer transition">Reofertar</button>
            <button type="button" onClick={() => abrirConfirmarSolicitud(sol)} className="py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold cursor-pointer transition shadow-md shadow-emerald-600/25">Aceptar {sol.valor}</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[auto_1fr] gap-2 px-4 pb-4">
          <button type="button" onClick={() => pedirRechazo(sol)} className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer transition">Rechazar</button>
          <button type="button" onClick={() => abrirConfirmarSolicitud(sol)} className="py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold cursor-pointer transition shadow-md shadow-emerald-600/25">Aceptar servicio</button>
        </div>
      )}
    </article>
  );

  const vistaSolicitudes = (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-extrabold text-slate-900">Cerca de ti</h2>
        <button type="button" onClick={() => setMostrarMapa(m => !m)} className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer">{mostrarMapa ? 'Ocultar mapa' : 'Ver mapa'}</button>
      </div>
      {mostrarMapa && (
        <MapaDemanda enLinea={enLinea} demanda={demanda} yo={miPosicion} solicitudes={solicitudesConMapa} seleccionada={solicitudEnMapa}
          onSeleccionar={(sol) => { setSolicitudEnMapa(sol); abrirDetalleSolicitud(sol); }} />
      )}
      {!enLinea ? (
        <div className="bg-white rounded-3xl ring-1 ring-slate-200">
          <EstadoVacio icono="🛵" titulo="Estás desconectado" texto="Cuando te conectes, los clientes cercanos podrán enviarte solicitudes de servicio a domicilio."
            accion={<button type="button" onClick={() => solicitarCambioEstado(true)} className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold cursor-pointer shadow-md shadow-emerald-600/25">Conectarme</button>} />
        </div>
      ) : solicitudesConMapa.length === 0 ? (
        <div className="bg-white rounded-3xl ring-1 ring-slate-200">
          <EstadoVacio icono="📡" titulo="Buscando solicitudes…" texto="Te avisaremos con un sonido apenas un cliente te envíe una solicitud. Mantén esta pantalla abierta." />
        </div>
      ) : (
        <div className="space-y-3">{solicitudesConMapa.map(tarjetaSolicitud)}</div>
      )}
    </div>
  );

  const etapasProgreso = (cita) => {
    const actual = indiceEtapa(cita);
    return (
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Progreso del servicio">
        {ETAPAS.map((e, i) => (
          <li key={e.id} className="space-y-1.5">
            <span className={`block h-1.5 rounded-full transition-colors duration-500 ${i <= actual ? 'bg-emerald-500' : 'bg-slate-200'}`} />
            <span className={`block text-[10px] font-bold ${i === actual ? 'text-slate-900' : i < actual ? 'text-emerald-700' : 'text-slate-400'}`}>{e.corto}</span>
          </li>
        ))}
      </ol>
    );
  };

  const avisoBarberia = (cita) => deBarberia(cita) && (
    <div className="flex items-start gap-2.5 rounded-2xl bg-violet-50 ring-1 ring-violet-200 px-3 py-2.5">
      <span className="text-lg leading-none">💈</span>
      <p className="text-xs font-semibold text-violet-900">Cita de <strong>{cita.establecimientoNombre || 'tu barbería'}</strong>. Muévela o cambia sus servicios desde Finanzas › Agenda; el contacto del cliente se muestra en parte.</p>
    </div>
  );

  const botonesContacto = (cita) => {
    if (deBarberia(cita)) return avisoBarberia(cita);
    const tel = telefonoCliente(cita);
    const opciones = [
      ['Cómo llegar', Icono.ruta, enlaceGoogleMaps(cita.direccion, cita.zona)],
      ['Waze', Icono.moto, enlaceWaze(cita.direccion, cita.zona)],
      ['Llamar', Icono.telefono, enlaceLlamada(tel)],
      ['WhatsApp', Icono.chat, enlaceWhatsApp(tel, `Hola ${nombreCliente(cita)}, soy tu barbero de VISARKA.`)],
    ];
    return (
      <div className="grid grid-cols-4 gap-2">
        {opciones.map(([lbl, Ico, href]) => href ? (
          <a key={lbl} href={href} target={href.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer"
            className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold transition">
            <Ico className="w-5 h-5" />{lbl}
          </a>
        ) : (
          <span key={lbl} className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-slate-50 text-slate-300 text-[11px] font-bold" aria-disabled="true">
            <Ico className="w-5 h-5" />{lbl}
          </span>
        ))}
      </div>
    );
  };

  const tarjetaServicioActivo = (cita) => {
    const i = indiceEtapa(cita);
    const etapa = ETAPAS[i];
    const domicilio = esDomicilio(cita);
    const iniciado = ['en_camino', 'llegue', 'en_servicio'].includes(cita.etapa);
    return (
      <article className="bg-white rounded-[28px] ring-1 ring-slate-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 text-white px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/20 text-white">{iniciado ? etapa.descripcion : cita.fecha === hoyStr ? 'Próximo servicio' : 'Servicio pendiente'}</span>
            <span className="text-xs font-bold text-white/80 flex items-center gap-1"><Icono.reloj className="w-4 h-4" />{cita.fecha === hoyStr ? 'Hoy' : cita.fecha} · {cita.hora}</span>
          </div>
          <p className="text-xl font-black mt-2 truncate">{nombreCliente(cita)}</p>
          <p className="text-sm text-white/85 truncate">{textoServicios(cita)}</p>
        </div>
        <div className="p-5 space-y-4">
          {domicilio && etapasProgreso(cita)}
          {domicilio && (
            <div className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
              <span className="w-9 h-9 rounded-xl bg-white ring-1 ring-slate-200 flex items-center justify-center shrink-0"><Icono.pin className="w-5 h-5 text-slate-700" /></span>
              <div className="min-w-0 text-sm">
                <p className="font-bold text-slate-900 truncate">{cita.direccion || cita.zona || 'Dirección no especificada'}</p>
                <p className="text-xs text-slate-500 truncate">{[cita.zona, cita.torreApto, cita.referencia].filter(Boolean).join(' · ') || 'Sin datos adicionales'}</p>
                {cita.parqueaderoMoto && <p className="text-[11px] font-bold text-emerald-700 mt-1">Hay parqueadero para moto</p>}
              </div>
            </div>
          )}
          {botonesContacto(cita)}
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-500">Total a cobrar</span>
            <span className="text-lg font-black text-slate-900">{cita.precioTotal || formatearCOP(totalDeCita(cita))}</span>
          </div>
          {deBarberia(cita) ? null : domicilio ? (
            <DeslizarParaConfirmar key={`${cita.id}-${cita.etapa}`} texto={etapa.accion} color={i === ETAPAS.length - 1 ? 'slate' : 'emerald'}
              deshabilitado={avanzandoEtapa === cita.id} onConfirmar={() => avanzarEtapa(cita)} />
          ) : (
            <DeslizarParaConfirmar key={cita.id} texto="Finalizar servicio" color="slate" onConfirmar={() => handleFinalizarCita(cita.id, cita.fecha, cita.hora)} />
          )}
          <button type="button" onClick={() => openCita(cita)} className="w-full text-sm font-bold text-slate-500 hover:text-slate-900 py-1 cursor-pointer">{deBarberia(cita) ? 'Ver detalle' : 'Ver detalle, editar o cancelar'}</button>
        </div>
      </article>
    );
  };

  const filaCita = (c, { mostrarFecha = false } = {}) => (
    <button key={c.id} type="button" onClick={() => openCita(c)} className="w-full flex items-center gap-3 bg-white rounded-2xl ring-1 ring-slate-200 p-3 text-left hover:ring-slate-300 cursor-pointer transition">
      <span className="w-14 shrink-0 text-center">
        <span className="block text-sm font-black text-slate-900 leading-tight">{String(c.hora || '').replace(/\s?(AM|PM)$/i, '')}</span>
        <span className="block text-[10px] font-bold text-slate-400 uppercase">{(String(c.hora || '').match(/(AM|PM)$/i) || [''])[0]}</span>
      </span>
      <span className="w-px self-stretch bg-slate-100" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900 truncate">{nombreCliente(c)}</span>
        <span className="block text-xs text-slate-500 truncate">{mostrarFecha ? `${c.fecha} · ` : ''}{esDomicilio(c) ? (c.direccion || c.zona) : textoServicios(c)}</span>
      </span>
      {['en_camino', 'llegue', 'en_servicio'].includes(c.etapa) && <Insignia tono="emerald">{ETAPAS[indiceEtapa(c)].corto}</Insignia>}
      <Icono.flecha className="w-4 h-4 text-slate-300 shrink-0" />
    </button>
  );

  const vistaEnCurso = (
    <div className="space-y-5">
      {cargandoDatos ? (
        <div className="h-64 rounded-[28px] bg-white ring-1 ring-slate-200 animate-pulse" />
      ) : servicioPrincipal ? tarjetaServicioActivo(servicioPrincipal) : (
        <div className="bg-white rounded-3xl ring-1 ring-slate-200">
          <EstadoVacio icono="✂️" titulo="No tienes servicios para hoy" texto={enLinea ? 'Acepta una solicitud y aquí verás la ruta, el contacto del cliente y el progreso del servicio.' : 'Conéctate para empezar a recibir solicitudes a domicilio.'}
            accion={<button type="button" onClick={() => setTab('solicitudes')} className="px-5 py-2.5 rounded-2xl bg-vk vk-presion shadow-md shadow-sky-500/25 text-white text-sm font-bold cursor-pointer">Ver solicitudes</button>} />
        </div>
      )}
      {siguientesHoy.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wide px-1">Más tarde hoy</h3>
          {siguientesHoy.map(c => filaCita(c))}
        </section>
      )}
      {proximosDias.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wide px-1">Próximos días</h3>
          {proximosDias.map(c => filaCita(c, { mostrarFecha: true }))}
        </section>
      )}
      {sinCerrar.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-extrabold text-amber-700 uppercase tracking-wide px-1">Pendientes por cerrar ({sinCerrar.length})</h3>
          <p className="text-xs text-slate-500 px-1">Citas de días anteriores que no se marcaron como finalizadas.</p>
          {sinCerrar.slice(0, 5).map(c => filaCita(c, { mostrarFecha: true }))}
          {sinCerrar.length > 5 && <button type="button" onClick={() => { setTab('agendados'); setSubTabCitas('pendientes'); }} className="text-xs font-bold text-slate-600 px-1 cursor-pointer">Ver todas en Citas →</button>}
        </section>
      )}
    </div>
  );

  const vistaCalendario = (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-3xl ring-1 ring-slate-200 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Mes anterior" onClick={() => setCurrDate(new Date(currDate.setMonth(currDate.getMonth() - 1)))} className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center cursor-pointer"><Icono.flecha className="w-4 h-4 rotate-180" /></button>
            <h3 className="font-extrabold text-slate-900 capitalize text-sm w-32 text-center">{currDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</h3>
            <button type="button" aria-label="Mes siguiente" onClick={() => setCurrDate(new Date(currDate.setMonth(currDate.getMonth() + 1)))} className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center cursor-pointer"><Icono.flecha className="w-4 h-4" /></button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setGestionModalOpen(true)} aria-label="Gestionar horarios" className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"><Icono.ajustes className="w-4 h-4" /></button>
            <button type="button" onClick={() => { setModalIni(selectedDate || hoyStr); setHorasModal([]); setModoRango(false); setIsModalOpen(true); }} className="h-9 px-3 rounded-xl bg-vk vk-presion text-white text-xs font-bold cursor-pointer">+ Horarios</button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-2">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {daysInMonth().map((item, idx) => {
            if (item.vacio) return <div key={idx} />;
            const hasCitaPendiente = citas.some(c => c.fecha === item.fechaStr && (c.estado || '').toLowerCase() !== 'cancelada' && (c.estado || '').toLowerCase() !== 'finalizada');
            const hasCitaFinalizada = citas.some(c => c.fecha === item.fechaStr && (c.estado || '').toLowerCase() === 'finalizada');
            const hasDisp = disp.some(d => d.fecha === item.fechaStr);
            const isSel = selectedDate === item.fechaStr;
            const isToday = item.fechaStr === hoyStr;
            return (
              <button
                key={item.fechaStr}
                type="button"
                onClick={() => {
                  setSelectedDate(item.fechaStr);
                  setTimeout(() => horariosBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
                }}
                className={`aspect-square rounded-2xl flex flex-col items-center justify-center text-sm transition cursor-pointer relative ${isSel ? 'bg-blue-600 text-white font-extrabold shadow-md shadow-blue-600/25' : hasCitaPendiente ? 'bg-emerald-50 text-emerald-900 font-extrabold ring-1 ring-emerald-200' : hasCitaFinalizada ? 'bg-slate-100 text-slate-700 font-bold' : hasDisp ? 'bg-amber-50 text-amber-900 font-bold ring-1 ring-amber-200' : 'text-slate-400 hover:bg-slate-50'} ${isToday && !isSel ? 'ring-2 ring-slate-900' : ''}`}
              >
                <span>{item.diaMes}</span>
                <span className="flex gap-0.5 mt-0.5 h-1.5">
                  {hasCitaPendiente && <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-emerald-300' : 'bg-emerald-500'}`} />}
                  {hasCitaFinalizada && <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-slate-300' : 'bg-slate-400'}`} />}
                  {hasDisp && !hasCitaPendiente && <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-amber-300' : 'bg-amber-400'}`} />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-[11px] font-semibold text-slate-500">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" />Con citas</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />Horarios libres</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-slate-400" />Finalizadas</span>
        </div>
      </div>

      {selectedDate && (
        <div ref={horariosBoxRef} className="bg-white p-4 rounded-3xl ring-1 ring-slate-200 shadow-sm space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase">Horarios del día</p>
              <p className="text-sm font-extrabold text-slate-900 capitalize">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
            <button type="button" onClick={() => { setModalIni(selectedDate); setHorasModal([]); setModoRango(false); setIsModalOpen(true); }} className="text-xs font-bold text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl cursor-pointer">+ Agregar hora</button>
          </div>
          {(() => {
            const libres = disp.filter(d => d.fecha === selectedDate && !citas.some(c => c.fecha === selectedDate && c.hora?.toLowerCase() === d.hora?.toLowerCase() && (c.estado || '').toLowerCase() !== 'cancelada'));
            const ocupadas = citas.filter(c => c.fecha === selectedDate && (c.estado || '').toLowerCase() !== 'cancelada');
            const items = [
              ...libres.map(s => ({ tipo: 'libre', min: horaAMinutos(s.hora), s })),
              ...ocupadas.map(c => ({ tipo: 'cita', min: horaAMinutos(c.hora), c })),
            ].sort((a, b) => a.min - b.min);
            if (!items.length) return <p className="text-xs text-slate-400 text-center py-6">Sin horarios para este día. Agrega horas para que los clientes puedan reservar.</p>;
            return (
              <div className="grid grid-cols-2 gap-2">
                {items.map(it => it.tipo === 'libre' ? (
                  <button key={it.s.id} type="button" onClick={() => setEditarHoraModal(it.s)} className="text-left bg-amber-50 ring-1 ring-amber-200 text-amber-900 p-3 rounded-2xl text-xs cursor-pointer hover:bg-amber-100 transition">
                    <span className="flex justify-between items-center"><span className="font-extrabold text-sm">{it.s.hora}</span><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-amber-800">Libre</span></span>
                    <span className="block text-[11px] text-amber-700/80 mt-1">Toca para editar</span>
                  </button>
                ) : (
                  <button key={it.c.id} type="button" onClick={() => openCita(it.c)} className={`text-left p-3 rounded-2xl text-xs cursor-pointer transition ${esFinalizada(it.c) ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                    <span className="flex justify-between items-center"><span className="font-extrabold text-sm">{it.c.hora}</span><span className="text-[10px] font-bold opacity-80">{esFinalizada(it.c) ? 'Finalizada ✓' : 'Ocupada'}</span></span>
                    <span className="block font-bold truncate mt-1">{nombreCliente(it.c)}</span>
                  </button>
                ))}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );

  const vistaCitas = (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-2xl ring-1 ring-slate-200">
        {[['pendientes', 'Pendientes'], ['finalizadas', 'Finalizadas']].map(([id, lbl]) => (
          <button key={id} type="button" onClick={() => setSubTabCitas(id)} className={`py-2.5 text-sm font-bold rounded-xl transition cursor-pointer ${subTabCitas === id ? 'bg-vk text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>{lbl}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        {[['todos', 'Todas'], ['dia', 'Por día'], ['rango', 'Por rango']].map(([t, lbl]) => (
          <button key={t} type="button" onClick={() => setFiltroTipo(t)} className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${filtroTipo === t ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>{lbl}</button>
        ))}
        {filtroTipo === 'dia' && <input type="date" value={fUnica} onChange={e => setFUnica(e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-xs" />}
        {filtroTipo === 'rango' && <span className="flex gap-2"><input type="date" value={fIni} onChange={e => setFIni(e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-xs" /><input type="date" value={fFin} onChange={e => setFFin(e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-xs" /></span>}
      </div>
      {citasFiltradas.length === 0 ? (
        <div className="bg-white rounded-3xl ring-1 ring-slate-200"><EstadoVacio icono="📋" titulo="Sin citas" texto="No hay citas en esta categoría." /></div>
      ) : (
        <div className="space-y-2">
          {citasFiltradas.map(c => {
            const fin = esFinalizada(c);
            return (
              <button key={c.id} type="button" onClick={() => openCita(c)} className="w-full text-left bg-white rounded-2xl ring-1 ring-slate-200 p-4 hover:ring-slate-300 cursor-pointer transition">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Insignia tono={fin ? 'slate' : 'emerald'}>{fin ? 'Finalizada ✓' : 'Confirmada'}</Insignia>
                    <p className="text-sm font-extrabold text-slate-900 mt-1.5 truncate">{nombreCliente(c)}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{c.fecha} · {c.hora}</p>
                    <p className="text-xs text-slate-400 truncate">{c.direccion || 'Sin dirección'}</p>
                  </div>
                  <span className="text-sm font-black text-slate-900 shrink-0">{c.precioTotal || ''}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  // ---------------- Hojas y diálogos ----------------

  const detalleSolicitud = detalleSolicitudModal && (() => {
    const serviciosDet = detalleSolicitudModal.serviciosResueltos || resolverServiciosCliente(detalleSolicitudModal);
    const totalDet = serviciosDet.reduce((acc, s) => acc + s.precioNum, 0);
    const filas = [
      ['Teléfono', detalleSolicitudModal.clienteTelefono || detalleSolicitudModal.telefono],
      ['Correo', detalleSolicitudModal.email],
      ['Zona', detalleSolicitudModal.zona],
      ['Dirección', detalleSolicitudModal.direccion],
      ['Torre / Apto', detalleSolicitudModal.torreApto],
      ['Referencia', detalleSolicitudModal.referencia],
      ['Parqueadero moto', detalleSolicitudModal.parqueaderoMoto ? 'Sí' : 'No'],
    ];
    return (
      <HojaInferior abierta onCerrar={() => setDetalleSolicitudModal(null)}
        titulo={detalleSolicitudModal.clienteNombre || detalleSolicitudModal.nombreCliente || 'Solicitud'}
        subtitulo={`Solicitud de servicio a domicilio${detalleSolicitudModal.creadoEn ? ` · ${tiempoTranscurrido(detalleSolicitudModal.creadoEn, ahora).toLowerCase()}` : ''}`}
        pie={
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" onClick={() => pedirRechazo(detalleSolicitudModal)} className="px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer">Rechazar</button>
            <button type="button" onClick={() => abrirConfirmarSolicitud(detalleSolicitudModal)} className="py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold cursor-pointer shadow-md shadow-emerald-600/25">{esOferta(detalleSolicitudModal) ? 'Aceptar oferta' : 'Aceptar servicio'}</button>
            {esOferta(detalleSolicitudModal) && <button type="button" onClick={() => { const sol = detalleSolicitudModal; setDetalleSolicitudModal(null); setContraModal({ sol, precio: precioDeOferta(sol) + 5000, minutos: 30 }); }} className="col-span-2 py-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-sm font-extrabold cursor-pointer">Reofertar otro precio</button>}
          </div>
        }>
        <div className="space-y-4">
          <div className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100">
            {serviciosDet.length > 0 ? serviciosDet.map((s, i) => (
              <div key={i} className="flex justify-between items-center px-4 py-3 text-sm">
                <span className="font-semibold text-slate-800">{s.nombre}</span>
                <span className="font-bold text-slate-900">{s.precio}</span>
              </div>
            )) : <p className="px-4 py-3 text-sm text-slate-500">Servicio estándar</p>}
            <div className="flex justify-between items-center px-4 py-3 bg-slate-50 rounded-b-2xl">
              <span className="text-sm font-bold text-slate-600">Total</span>
              <span className="text-lg font-black text-slate-900">{detalleSolicitudModal.precioTotal || (serviciosDet.length ? formatearCOP(totalDet) : 'N/A')}</span>
            </div>
          </div>
          {detalleSolicitudModal.descripcion && <p className="text-sm text-slate-600 bg-slate-50 rounded-2xl px-4 py-3">“{detalleSolicitudModal.descripcion}”</p>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {filas.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] font-bold text-slate-400 uppercase">{k}</dt>
                <dd className="font-semibold text-slate-800 break-words">{v || 'No especificado'}</dd>
              </div>
            ))}
          </dl>
        </div>
      </HojaInferior>
    );
  })();

  const hojaAceptar = confirmarSolicitudModal && (
    <HojaInferior abierta onCerrar={() => !aceptando && setConfirmarSolicitudModal(null)}
      titulo="Confirmar servicio" subtitulo={`Cliente: ${confirmarSolicitudModal.clienteNombre || 'Cliente'}`}
      pie={
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button type="button" disabled={aceptando} onClick={() => setConfirmarSolicitudModal(null)} className="px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer">Cancelar</button>
          <button type="button" disabled={aceptando} onClick={confirmarAceptarSolicitud} className="py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer shadow-md shadow-emerald-600/25">
            {aceptando ? 'Aceptando…' : `Aceptar · llego en ${minutosLlegada} min`}
          </button>
        </div>
      }>
      <div className="space-y-4">
        <div>
          <p className="text-xs font-bold text-slate-500 uppercase mb-2">¿En cuánto tiempo llegas?</p>
          <div className="grid grid-cols-4 gap-2">
            {OPCIONES_LLEGADA.map(m => (
              <button key={m} type="button" onClick={() => setMinutosLlegada(m)} className={`py-3 rounded-2xl text-sm font-extrabold transition cursor-pointer ${minutosLlegada === m ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{m} min</button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100">
          {serviciosAceptarSel.length > 0 ? serviciosAceptarSel.map((s, idx) => (
            <div key={idx} className="flex justify-between items-center px-4 py-3 text-sm">
              <span className="font-semibold text-slate-800">{s.nombre}</span>
              <span className="font-bold text-slate-900">{s.precio}</span>
            </div>
          )) : <p className="px-4 py-3 text-sm text-slate-500">Servicio estándar</p>}
          <div className="flex justify-between items-center px-4 py-3 bg-slate-50 rounded-b-2xl">
            <span className="text-sm font-bold text-slate-600">Total a cobrar</span>
            <span className="text-lg font-black text-slate-900">{serviciosAceptarSel.length > 0 ? formatearCOP(totalAceptarModal) : 'N/A'}</span>
          </div>
        </div>
        <p className="text-xs text-slate-500 flex items-start gap-2"><Icono.pin className="w-4 h-4 shrink-0 text-slate-400" />{confirmarSolicitudModal.direccion || confirmarSolicitudModal.zona || 'Dirección no especificada'}</p>
      </div>
    </HojaInferior>
  );

  const hojaContra = contraModal && (() => {
    const ref = contraModal.sol.rangoReferencia || {};
    const base = precioDeOferta(contraModal.sol);
    return (
      <HojaInferior abierta onCerrar={() => setContraModal(null)} titulo="Reofertar" subtitulo={`${contraModal.sol.clienteNombre || 'El cliente'} ofrece ${formatearCOP(base)}`}
        pie={<button type="button" onClick={enviarContraoferta} disabled={!(contraModal.precio >= 2000)} className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-extrabold cursor-pointer shadow-md shadow-amber-500/25">Enviar contraoferta · {formatearCOP(contraModal.precio || 0)}</button>}>
        <div className="space-y-4">
          <div className="text-center">
            <p className="text-xs font-bold text-slate-500 uppercase">Tu precio</p>
            <input type="number" inputMode="numeric" step={1000} min={2000} value={contraModal.precio || ''} onChange={(e) => setContraModal((c) => ({ ...c, precio: Number(e.target.value) }))}
              className="mt-1 w-full text-center text-4xl font-black text-slate-900 bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-amber-500 rounded-2xl py-3 outline-none tabular-nums" />
            {ref.tipico ? <p className="text-xs text-slate-500 mt-1.5">Lo normal en VISARKA: {formatearCOP(ref.min)} – {formatearCOP(ref.max)} (típico {formatearCOP(ref.tipico)})</p> : null}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[2000, 5000, 10000].map((m) => (
              <button key={m} type="button" onClick={() => setContraModal((c) => ({ ...c, precio: base + m }))} className={`py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer ${contraModal.precio === base + m ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'}`}>+{formatearCOP(m)}</button>
            ))}
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase mb-2">¿En cuánto tiempo llegas?</p>
            <div className="grid grid-cols-4 gap-2">
              {OPCIONES_LLEGADA.map((m) => (
                <button key={m} type="button" onClick={() => setContraModal((c) => ({ ...c, minutos: m }))} className={`py-3 rounded-2xl text-sm font-extrabold cursor-pointer ${contraModal.minutos === m ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{m} min</button>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500">Si el cliente la acepta, el servicio queda confirmado solo y te aparece en curso.</p>
        </div>
      </HojaInferior>
    );
  })();

  const avisoEntrante = solicitudEntrante && (() => {
    const sol = solicitudesConMapa.find(s => s.id === solicitudEntrante.id) || solicitudEntrante;
    const progreso = segundosAviso / SEGUNDOS_AVISO;
    return (
      <HojaInferior abierta cerrarAlTocarFondo={false} onCerrar={() => setSolicitudEntrante(null)}
        pie={
          <div className="space-y-2">
            <button type="button" onClick={() => abrirConfirmarSolicitud(sol)} className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-extrabold cursor-pointer shadow-lg shadow-emerald-600/30">{esOferta(sol) ? `Aceptar oferta · ${sol.valor || formatearCOP(precioDeOferta(sol))}` : 'Aceptar servicio'}</button>
            {esOferta(sol) && <button type="button" onClick={() => { setSolicitudEntrante(null); setContraModal({ sol, precio: precioDeOferta(sol) + 5000, minutos: 30 }); }} className="w-full py-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-sm font-extrabold cursor-pointer">Reofertar otro precio</button>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setSolicitudEntrante(null); abrirDetalleSolicitud(sol); }} className="py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold cursor-pointer">Ver detalle</button>
              <button type="button" onClick={() => setSolicitudEntrante(null)} className="py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold cursor-pointer">Ahora no</button>
            </div>
          </div>
        }>
        <div className="text-center space-y-4 pt-1">
          <div className="relative mx-auto w-20 h-20">
            <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90">
              <circle cx="40" cy="40" r="36" fill="none" stroke="#e2e8f0" strokeWidth="6" />
              <circle cx="40" cy="40" r="36" fill="none" stroke="#059669" strokeWidth="6" strokeLinecap="round" strokeDasharray={2 * Math.PI * 36} strokeDashoffset={2 * Math.PI * 36 * (1 - progreso)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xl font-black text-slate-900">{segundosAviso}</span>
          </div>
          <div>
            <p className="text-xs font-bold text-emerald-700 uppercase tracking-[0.14em]">Nueva solicitud</p>
            <p className="text-3xl font-black text-slate-900 mt-1">{sol.valor}</p>
            <p className="text-sm font-semibold text-slate-600 mt-1">{sol.cliente}</p>
          </div>
          <div className="text-left rounded-2xl bg-slate-50 p-4 space-y-2 text-sm">
            <p className="flex items-start gap-2 text-slate-800"><Icono.tijera className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />{sol.servicio}</p>
            <p className="flex items-start gap-2 text-slate-800"><Icono.pin className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />{sol.zonaTexto}</p>
            {sol.enZona !== undefined && <Insignia tono={sol.enZona ? 'emerald' : 'amber'}>{sol.enZona ? 'En tu zona' : 'Fuera de tu zona'}</Insignia>}
          </div>
        </div>
      </HojaInferior>
    );
  })();

  const detalleCita = citaModal && (() => {
    const fin = esFinalizada(citaModal);
    const soloLectura = fin || deBarberia(citaModal);
    const iniciado = ['en_camino', 'llegue', 'en_servicio'].includes(citaModal.etapa);
    return (
      <HojaInferior abierta ancho="max-w-lg" onCerrar={cerrarDrawerCita}
        titulo={nombreCliente(citaModal)}
        subtitulo={`${citaModal.fecha || ''} · ${citaModal.hora || ''} · ${fin ? 'Finalizada' : estadoDe(citaModal)}`}
        pie={!editandoServicios && !confirmarFinalizar && !editandoFechaHora && !datosEdit && !soloLectura ? (
          <div className="space-y-2">
            <DeslizarParaConfirmar texto="Desliza para finalizar" color="slate" onConfirmar={() => setConfirmarFinalizar(true)} />
            <button type="button" onClick={() => handleDeleteCita(citaModal.id, citaModal.fecha, citaModal.hora)} className="w-full py-3 rounded-2xl text-rose-600 hover:bg-rose-50 text-sm font-bold cursor-pointer">Eliminar cita</button>
          </div>
        ) : null}>
        <div className="space-y-4 text-sm">
          {esDomicilio(citaModal) && !fin && iniciado && etapasProgreso(citaModal)}
          {(!fin || deBarberia(citaModal)) && botonesContacto(citaModal)}

          <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-2xl p-3">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase">Fecha y hora</p>
              <p className="font-bold text-slate-900">{citaModal.fecha} · {citaModal.hora}</p>
            </div>
            {!soloLectura && !editandoFechaHora && (
              <button type="button" onClick={() => { setFechaCitaEdit(citaModal.fecha || ''); setHoraCitaEdit(citaModal.hora || ''); setEditandoFechaHora(true); }} className="text-xs bg-white ring-1 ring-slate-200 text-slate-800 px-3 py-2 rounded-xl font-bold hover:bg-slate-100 cursor-pointer">Cambiar</button>
            )}
          </div>

          {editandoFechaHora && (
            <form onSubmit={handleGuardarFechaHoraCita} className="ring-1 ring-slate-200 p-4 rounded-2xl space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-bold text-slate-500">Nueva fecha
                  <input type="date" value={fechaCitaEdit} onChange={e => setFechaCitaEdit(e.target.value)} required className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900" />
                </label>
                <label className="text-xs font-bold text-slate-500">Nueva hora
                  <select value={horaCitaEdit} onChange={e => setHoraCitaEdit(e.target.value)} required className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900">
                    <option value="">Selecciona</option>
                    {HORAS.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setEditandoFechaHora(false)} className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer">Cancelar</button>
                <button type="submit" disabled={guardandoFechaHora} className="py-2.5 rounded-xl bg-vk vk-presion shadow-md shadow-sky-500/25 text-white font-bold cursor-pointer">{guardandoFechaHora ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          )}

          {datosEdit ? (
            <form onSubmit={handleGuardarDatosCita} className="ring-1 ring-sky-200 bg-sky-50/40 p-4 rounded-2xl space-y-3">
              <p className="text-xs font-black text-slate-700 uppercase">Editar datos de la cita</p>
              {[
                ['nombre', 'Nombre del cliente', 'text'],
                ['telefono', 'Teléfono', 'tel'],
                ['email', 'Correo', 'email'],
                ['direccion', 'Dirección', 'text'],
                ['torreApto', 'Torre / Apto', 'text'],
                ['referencia', 'Referencia', 'text'],
              ].map(([k, etiqueta, tipo]) => (
                <label key={k} className="block text-xs font-bold text-slate-500">{etiqueta}
                  <input type={tipo} value={datosEdit[k]} onChange={(e) => setDatosEdit((p) => ({ ...p, [k]: e.target.value }))}
                    inputMode={tipo === 'tel' ? 'tel' : undefined}
                    className="mt-1 w-full bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 outline-none rounded-xl px-3 py-2.5 text-base text-slate-900" />
                </label>
              ))}
              <div className="flex items-center justify-between gap-3 bg-white ring-1 ring-slate-200 rounded-xl px-3 py-2.5">
                <span className="text-sm font-bold text-slate-700">Parqueadero para moto</span>
                <div className="flex gap-1">
                  {[['Sí', true], ['No', false]].map(([t, v]) => (
                    <button key={t} type="button" onClick={() => setDatosEdit((p) => ({ ...p, parqueaderoMoto: v }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${datosEdit.parqueaderoMoto === v ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{t}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDatosEdit(null)} className="py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer">Cancelar</button>
                <button type="submit" disabled={guardandoDatos} className="py-2.5 rounded-xl bg-vk vk-presion shadow-md shadow-sky-500/25 text-white font-bold cursor-pointer disabled:opacity-50">{guardandoDatos ? 'Guardando…' : 'Guardar cambios'}</button>
              </div>
            </form>
          ) : (
          <div className="space-y-2">
          {!soloLectura && (
            <div className="flex justify-between items-center">
              <p className="text-xs font-bold text-slate-500 uppercase">Datos del cliente</p>
              <button type="button" onClick={() => abrirEditarDatos(citaModal)} className="text-xs font-bold text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl cursor-pointer">Editar datos</button>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {[
              ['Teléfono', telefonoVisible(citaModal)],
              ['Correo', correoVisible(citaModal)],
              ['Dirección', citaModal.direccion],
              ['Torre / Apto', citaModal.torreApto],
              ['Referencia', citaModal.referencia],
              ['Parqueadero moto', citaModal.parqueaderoMoto ? 'Sí' : 'No'],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] font-bold text-slate-400 uppercase">{k}</dt>
                <dd className="font-semibold text-slate-800 break-words">{v || 'No especificado'}</dd>
              </div>
            ))}
          </dl>
          </div>
          )}

          {!editandoServicios && !confirmarFinalizar && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <p className="text-xs font-bold text-slate-500 uppercase">Servicios</p>
                {!soloLectura && <button type="button" onClick={() => setEditandoServicios(true)} className="text-xs font-bold text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl cursor-pointer">Cambiar servicio</button>}
              </div>
              <div className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100">
                {Array.isArray(citaModal.servicios) && citaModal.servicios.length ? citaModal.servicios.map((s, i) => (
                  <div key={i} className="flex justify-between px-4 py-2.5"><span className="text-slate-800">{typeof s === 'object' ? s.nombre : String(s)}</span><span className="font-bold text-slate-900">{typeof s === 'object' ? s.precio : ''}</span></div>
                )) : <p className="px-4 py-2.5 text-slate-500">Servicio estándar</p>}
                <div className="flex justify-between px-4 py-3 bg-slate-50 rounded-b-2xl"><span className="font-bold text-slate-600">Total</span><span className="font-black text-slate-900">{citaModal.precioTotal || 'N/A'}</span></div>
              </div>
            </div>
          )}

          {editandoServicios && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 uppercase">Selecciona los servicios</p>
              {serviciosDisponibles.map(s => {
                const sel = serviciosSeleccionadosCita.some(item => item.nombre === s.nombre);
                return (
                  <button key={s.id} type="button" onClick={() => setServiciosSeleccionadosCita(sel ? serviciosSeleccionadosCita.filter(item => item.nombre !== s.nombre) : [...serviciosSeleccionadosCita, { nombre: s.nombre, precio: s.precioFormatted, precioNum: s.precioNum }])}
                    className={`w-full p-3 rounded-2xl flex justify-between items-center cursor-pointer transition ${sel ? 'bg-blue-600 text-white' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-800'}`}>
                    <span className="font-semibold flex items-center gap-2">{sel && <Icono.check className="w-4 h-4" />}{s.nombre}</span><span className="font-bold">{s.precioFormatted}</span>
                  </button>
                );
              })}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onClick={() => setEditandoServicios(false)} className="py-3 rounded-2xl bg-slate-100 font-bold cursor-pointer">Cancelar</button>
                <button type="button" onClick={handleGuardarServicios} className="py-3 rounded-2xl bg-vk vk-presion shadow-md shadow-sky-500/25 text-white font-bold cursor-pointer">Guardar cambios</button>
              </div>
            </div>
          )}

          {confirmarFinalizar && (
            <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4 text-center space-y-3">
              <p className="font-extrabold text-emerald-900">¿Confirmas que el servicio terminó?</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfirmarFinalizar(false)} className="py-3 rounded-2xl bg-white ring-1 ring-slate-200 font-bold cursor-pointer">No</button>
                <button type="button" onClick={() => handleFinalizarCita(citaModal.id, citaModal.fecha, citaModal.hora)} className="py-3 rounded-2xl bg-emerald-600 text-white font-extrabold cursor-pointer">Sí, finalizar</button>
              </div>
            </div>
          )}
        </div>
      </HojaInferior>
    );
  })();

  const hojaGestion = gestionModalOpen && (() => {
    const listaGestion = dispFiltrados.filter(item => !filtroFechaGestion || item.fecha === filtroFechaGestion).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || horaAMinutos(a.hora) - horaAMinutos(b.hora));
    return (
      <HojaInferior abierta ancho="max-w-lg" onCerrar={() => setGestionModalOpen(false)} titulo="Gestionar horarios" subtitulo="Selecciona los horarios que quieras eliminar"
        pie={
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setGestionModalOpen(false)} className="py-3 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold cursor-pointer">Cerrar</button>
            <button type="button" disabled={!toDelete.length || loading} onClick={() => handleDelete()} className="py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-bold cursor-pointer">Eliminar ({toDelete.length})</button>
          </div>
        }>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-center">
            <input type="date" value={filtroFechaGestion} onChange={e => setFiltroFechaGestion(e.target.value)} className="bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2 text-xs font-semibold" aria-label="Filtrar por fecha" />
            <select value={filtroDiaSemana || ''} onChange={e => setFiltroDiaSemana(e.target.value)} className="bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2 text-xs font-semibold" aria-label="Filtrar por día">
              <option value="">Todos los días</option><option value="1">Lunes</option><option value="2">Martes</option><option value="3">Miércoles</option><option value="4">Jueves</option><option value="5">Viernes</option><option value="6">Sábado</option><option value="0">Domingo</option>
            </select>
            {(filtroFechaGestion || filtroDiaSemana) && <button type="button" onClick={() => { setFiltroFechaGestion(''); setFiltroDiaSemana(''); }} className="text-xs font-bold text-slate-600 cursor-pointer">Limpiar</button>}
          </div>
          {listaGestion.length > 0 && (() => {
            const ids = listaGestion.map(i => i.id);
            const todos = ids.every(i => toDelete.includes(i));
            return (
              <button type="button" onClick={() => setToDelete(todos ? toDelete.filter(i => !ids.includes(i)) : [...new Set([...toDelete, ...ids])])}
                className={`vk-presion w-full flex items-center justify-between gap-3 p-3 rounded-2xl text-sm font-black cursor-pointer transition ${todos ? 'bg-rose-600 text-white shadow-md shadow-rose-500/25' : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'}`}>
                <span className="flex items-center gap-2.5">
                  <span className={`w-5 h-5 rounded-md grid place-items-center text-[11px] font-black ${todos ? 'bg-white text-rose-600' : 'bg-white ring-1 ring-rose-300 text-transparent'}`}>✓</span>
                  {todos ? 'Quitar selección' : 'Seleccionar todos'}
                </span>
                <span className={`text-xs font-bold ${todos ? 'text-white/85' : 'text-rose-500'}`}>{ids.length} {ids.length === 1 ? 'horario' : 'horarios'}{filtroFechaGestion || filtroDiaSemana ? ' del filtro' : ''}</span>
              </button>
            );
          })()}
          {listaGestion.length === 0 ? <p className="text-xs text-slate-400 text-center py-8">Sin horarios configurados para este filtro.</p> : (
            <div className="grid grid-cols-2 gap-2">
              {listaGestion.map(item => {
                const marcado = toDelete.includes(item.id);
                return (
                  <label key={item.id} className={`p-3 rounded-2xl flex items-center gap-2.5 text-xs cursor-pointer transition ${marcado ? 'bg-rose-50 ring-2 ring-rose-400' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                    <input type="checkbox" checked={marcado} onChange={() => setToDelete(marcado ? toDelete.filter(i => i !== item.id) : [...toDelete, item.id])} className="accent-rose-600 w-4 h-4" />
                    <span><span className="block font-semibold text-slate-500">{item.fecha}</span><span className="block font-extrabold text-slate-900 text-sm">{item.hora}</span></span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </HojaInferior>
    );
  })();

  const hojaAgregarHoras = isModalOpen && (
    <HojaInferior abierta onCerrar={() => setIsModalOpen(false)} titulo="Agregar horarios disponibles" subtitulo="Los clientes podrán reservar en estas horas"
      pie={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setIsModalOpen(false)} className="py-3 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold cursor-pointer">Cancelar</button>
          <button type="submit" form="form-agregar-horas" disabled={loading} className="py-3 rounded-2xl bg-vk vk-presion shadow-md shadow-sky-500/25 text-white text-sm font-bold cursor-pointer disabled:opacity-60">{loading ? 'Guardando…' : `Guardar (${horasModal.length})`}</button>
        </div>
      }>
      <form id="form-agregar-horas" onSubmit={handleSaveModal} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-2xl">
          <button type="button" onClick={() => setModoRango(false)} className={`py-2 rounded-xl text-sm font-bold cursor-pointer ${!modoRango ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>Un día</button>
          <button type="button" onClick={() => setModoRango(true)} className={`py-2 rounded-xl text-sm font-bold cursor-pointer ${modoRango ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>Varios días</button>
        </div>
        <div className={`grid gap-3 ${modoRango ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <label className="text-xs font-bold text-slate-500">{modoRango ? 'Desde' : 'Fecha'}
            <input type="date" value={modalIni} onChange={e => setModalIni(e.target.value)} required className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900" />
          </label>
          {modoRango && (
            <label className="text-xs font-bold text-slate-500">Hasta
              <input type="date" value={modalFin} onChange={e => setModalFin(e.target.value)} required className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900" />
            </label>
          )}
        </div>
        <div>
          <div className="flex justify-between items-center mb-2">
            <p className="text-xs font-bold text-slate-500">Horas disponibles</p>
            {(() => {
              const libres = HORAS.filter((h) => !horaModalBloqueada(h));
              const todas = libres.length > 0 && libres.every((h) => horasModal.includes(h));
              return <button type="button" onClick={() => setHorasModal(todas ? [] : libres)} className="text-xs font-bold text-slate-900 cursor-pointer">{todas ? 'Quitar todas' : 'Elegir todas'}</button>;
            })()}
          </div>
          {estVinculado && (
            <p className="mb-2 text-[11px] font-semibold text-violet-800 bg-violet-50 ring-1 ring-violet-200 rounded-xl px-3 py-2">💈 Estás vinculado a {estVinculado.nombre || 'una barbería'}: las horas de tu horario allí no se pueden habilitar para domicilios.</p>
          )}
          <div className="grid grid-cols-3 gap-2">
            {HORAS.map(h => {
              const bloqueada = horaModalBloqueada(h);
              const sel = !bloqueada && horasModal.includes(h);
              return (
                <button key={h} type="button" disabled={bloqueada} onClick={() => setHorasModal(sel ? horasModal.filter(i => i !== h) : [...horasModal, h])}
                  className={`py-2 rounded-xl text-xs font-bold transition flex flex-col items-center leading-tight ${bloqueada ? 'bg-slate-100 text-slate-400 line-through cursor-not-allowed' : sel ? 'bg-blue-600 text-white cursor-pointer' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-700 cursor-pointer'}`}>
                  {h}{bloqueada && <span className="no-underline text-[9px] font-extrabold text-violet-500" style={{ textDecoration: 'none' }}>Barbería</span>}
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </HojaInferior>
  );

  const hojaEditarHora = editarHoraModal && (
    <HojaInferior abierta onCerrar={() => setEditarHoraModal(null)} titulo="Editar horario" subtitulo={`${editarHoraModal.fecha} · ${editarHoraModal.hora}`}
      pie={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => handleDelete(editarHoraModal.id)} className="py-3 rounded-2xl bg-rose-50 text-rose-700 text-sm font-bold cursor-pointer">Eliminar</button>
          <button type="submit" form="form-editar-hora" className="py-3 rounded-2xl bg-vk vk-presion shadow-md shadow-sky-500/25 text-white text-sm font-bold cursor-pointer">Guardar</button>
        </div>
      }>
      <form id="form-editar-hora" onSubmit={handleUpdateHora}>
        <label className="text-xs font-bold text-slate-500">Nueva hora
          <select value={nuevaHoraEdit} onChange={e => setNuevaHoraEdit(e.target.value)} required className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-3 text-sm text-slate-900">
            <option value="">Selecciona la nueva hora</option>
            {HORAS.map(h => <option key={h} value={h} disabled={enBarberia(editarHoraModal.fecha, h)}>{h}{enBarberia(editarHoraModal.fecha, h) ? ' · barbería' : ''}</option>)}
          </select>
        </label>
      </form>
    </HojaInferior>
  );

  const hojaEncender = modalConfirmarEncendido && (
    <HojaInferior abierta onCerrar={() => setModalConfirmarEncendido(false)} titulo="¿Conectarte a domicilios?"
      pie={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setModalConfirmarEncendido(false)} className="py-3.5 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold cursor-pointer">Cancelar</button>
          <button type="button" onClick={confirmarEncendidoDomicilios} className="py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold cursor-pointer">Conectarme</button>
        </div>
      }>
      <div className="flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0"><Icono.moto className="w-6 h-6" /></span>
        <p className="text-sm text-slate-600 leading-relaxed">Desde este momento quedarás disponible para los clientes que necesitan un servicio de inmediato. Te avisaremos con sonido cuando llegue una solicitud.</p>
      </div>
    </HojaInferior>
  );

  const hojaConfirmacion = confirmacion && (
    <HojaInferior abierta onCerrar={() => setConfirmacion(null)} titulo={confirmacion.titulo}
      pie={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setConfirmacion(null)} className="py-3.5 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold cursor-pointer">Cancelar</button>
          <button type="button" onClick={async () => { const accion = confirmacion.accion; setConfirmacion(null); await accion(); }} className={`py-3.5 rounded-2xl text-white text-sm font-extrabold cursor-pointer ${confirmacion.peligro ? 'bg-rose-600 hover:bg-rose-700' : 'bg-slate-900'}`}>{confirmacion.boton}</button>
        </div>
      }>
      <p className="text-sm text-slate-600">{confirmacion.texto}</p>
    </HojaInferior>
  );

  return (
    <div className="font-sans text-slate-900 space-y-3 pb-4" onPointerDown={desbloquearAudio}>
      <EstilosAgenda />
      {tarjetaEstado}
      {barraPestanas}
      {tab === 'solicitudes' && vistaSolicitudes}
      {tab === 'en_curso' && vistaEnCurso}
      {tab === 'calendario' && vistaCalendario}
      {tab === 'agendados' && vistaCitas}

      {detalleSolicitud}
      {hojaAceptar}
      {hojaContra}
      {detalleCita}
      {hojaGestion}
      {hojaAgregarHoras}
      {hojaEditarHora}
      {hojaEncender}
      {hojaConfirmacion}
      {avisoEntrante}

      {aviso && (
        <div key={aviso.id} role="status" className={`fixed left-1/2 -translate-x-1/2 bottom-24 z-[70] max-w-[92vw] px-4 py-3 rounded-2xl shadow-xl text-sm font-bold agenda-sheet ${aviso.tipo === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}>
          {aviso.texto}
        </div>
      )}
    </div>
  );
}
