import React, { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { escucharCalificacionesProfesional } from './calificacionesProfesional';
import { 
  CalendarDays, Sparkles, CheckCircle2, Edit3, RefreshCw, AlertCircle, 
  Plus, Tag, ArrowRight, AlertTriangle, 
  Loader2, Eye, EyeOff, UserRound, Share2, Copy, Trash2, ChevronDown, Search, X, FileText, Check, Bell, Menu, User, Users, Trophy, ScanFace, Crown, Bike, Store, LogOut, ShieldCheck, Home, Wallet as IconoWallet, XCircle,
  Landmark,
} from 'lucide-react';
import InicioProfesional from './InicioProfesional';
import { CapaNivel, useNivel } from '../../components/niveles/Niveles';
import MetodosPagoPro from '../../components/verificacion/MetodosPagoPro';
import VerificarCelular from '../../components/verificacion/VerificarCelular';
import { metodoDe } from '../../barberias/metodosPago';
import { onAuthStateChanged } from 'firebase/auth';
import { accesoCliente } from '../../clientes/pasarRol';
import ConfirmarSalida from '../../clientes/ConfirmarSalida';
import { doc, updateDoc, collection, setDoc, onSnapshot, addDoc, deleteDoc, query, where, getDocs, getDoc, writeBatch } from 'firebase/firestore';
import { limpiarHorasEnBarberia } from '../../barberias/vinculaciones';
import { esGratis, LIMITES_GRATIS, estadoBarbero } from '../../barberias/membresia';
import { VistaPro, ModalPro, BloqueoPro } from './MembresiaBarbero';
import { auth, db } from '../../components/firebase';
import CuentaInhabilitada from '../../components/CuentaInhabilitada';
import { useMarcarActividad } from '../../components/actividad';
import { fijarMoneda, fijarPais, fmtDinero, monedaDePais } from '../../components/ubicacion/moneda';
import { errorPrecio, precioBajo } from '../../components/precios';
import { comprimirFoto } from '../../clientes/solicitudesRol';
import { useGuardarPopularidad } from '../../clientes/popularidad';
import HojaEnPanel from '../../vacantes/HojaEnPanel';
import EfectosTemporada from '../../components/efectos/EfectosTemporada';
import useTemporada from '../../components/efectos/useTemporada';
import InterruptorTema, { useTemaPanel } from '../../components/InterruptorTema';
import Wallet from './Wallet';
import WalletConAgenda from './agendaBarberia/WalletConAgenda';
import ProducidoDomicilio from './ProducidoDomicilio';
import { faltantesBarbero } from '../../components/perfilCompleto';
import { GRUPOS_SERVICIO, grupoServicio, normalizarServicio } from '../../components/cartaPrecios';
import Comunidad from './Comunidad';
import CalendarioProfesionales from './Calendarioprofesionales';
import ClientesProfesional from './ClientesProfesional';
import RankingProfesionales from './RankingProfesionales';
import EditarPerfil from './perfil/EditarPerfil';
import ModalidadObligatoria, { modalidadValida } from './ModalidadTrabajo';
const AsesoriaVisagista = lazy(() => import('../../visagismo/AsesoriaVisagista'));
import useNotificacionesProfesional, { tiempoRelativo } from './useNotificacionesProfesional';
import FotoObligatoria from '../../components/FotoObligatoria';
import VerificarCorreo, { faltaVerificarCorreo } from '../../components/VerificarCorreo';
import UbicacionObligatoria, { faltaUbicacion } from '../../components/ubicacion/UbicacionObligatoria';
import { useTransicionModales } from '../../components/transicionModales';
import { ocultarTelefono } from '../../barberias/clientesBarberia';
import { useSeccionAsistente } from '../../components/asistente/irA.js';
import { correoVinculacion, correoRespuestaVinculo } from '../../components/correos';
import { useRolEquipo } from '../../equipo/equipoVisarka';
import EtiquetaJefe from '../../equipo/EtiquetaJefe';
import EtiquetaEmbajador from '../../equipo/EtiquetaEmbajador';
import { avisarCita } from '../../components/correosCitas';
import OficinaSocios from '../../equipo/OficinaSocios';

// Horario completo de las 24 horas del día
const horasCalendario = [
  { label: '12:00 a. m.', val24: '00:00' }, { label: '1:00 a. m.', val24: '01:00' },
  { label: '2:00 a. m.', val24: '02:00' }, { label: '3:00 a. m.', val24: '03:00' },
  { label: '4:00 a. m.', val24: '04:00' }, { label: '5:00 a. m.', val24: '05:00' },
  { label: '6:00 a. m.', val24: '06:00' }, { label: '7:00 a. m.', val24: '07:00' },
  { label: '8:00 a. m.', val24: '08:00' }, { label: '9:00 a. m.', val24: '09:00' },
  { label: '10:00 a. m.', val24: '10:00' }, { label: '11:00 a. m.', val24: '11:00' },
  { label: '12:00 p. m.', val24: '12:00' }, { label: '1:00 p. m.', val24: '13:00' },
  { label: '2:00 p. m.', val24: '14:00' }, { label: '3:00 p. m.', val24: '15:00' },
  { label: '4:00 p. m.', val24: '16:00' }, { label: '5:00 p. m.', val24: '17:00' },
  { label: '6:00 p. m.', val24: '18:00' }, { label: '7:00 p. m.', val24: '19:00' },
  { label: '8:00 p. m.', val24: '20:00' }, { label: '9:00 p. m.', val24: '21:00' },
  { label: '10:00 p. m.', val24: '22:00' }, { label: '11:00 p. m.', val24: '23:00' }
];

export default function PanelProfesionales() {
  useTransicionModales();
  const [authUser, setAuthUser] = useState(auth.currentUser || null);
  const [correoOk, setCorreoOk] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [perfilCargando, setPerfilCargando] = useState(!auth.currentUser);
  const [activeTab, setActiveTab] = useState('inicio');
  const [resumenInicio, setResumenInicio] = useState(null);
  const [metodosPro, setMetodosPro] = useState(false);
  const [verificarTel, setVerificarTel] = useState(false);
  const [telVerificado, setTelVerificado] = useState(false);
  const { jefe, embajador } = useRolEquipo(authUser?.uid);
  const [notifUid, setNotifUid] = useState(() => auth.currentUser?.uid || '');
  useEffect(() => onAuthStateChanged(auth, (u) => setNotifUid(u?.uid || '')), []);
  const { lista: notificaciones, noLeidas, vistasHasta: notifVistasHasta, marcarVistas } = useNotificacionesProfesional(notifUid);
  const [notifResaltarDesde, setNotifResaltarDesde] = useState(0);
  const [calificacionPerfil, setCalificacionPerfil] = useState(null);
  // Si esta misma cuenta tiene un establecimiento registrado y activo, puede pasar a su panel.
  const [miEstablecimiento, setMiEstablecimiento] = useState(null);
  useEffect(() => {
    if (!notifUid) return undefined;
    let vivo = true;
    getDoc(doc(db, 'establecimientos', notifUid)).then((s) => {
      const d = s.exists() ? s.data() : null;
      if (vivo) setMiEstablecimiento(d && d.activo !== false && !['suspendido', 'inactivo', 'depurado', 'eliminado'].includes(d.estado) ? { nombre: d.nombre || 'Mi establecimiento' } : null);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [notifUid]);
  // Cliente a abrir en «Clientes» desde las calificaciones del Inicio.
  const [clienteAbrir, setClienteAbrir] = useState(null);
  useEffect(() => {
    if (!notifUid) return undefined;
    return escucharCalificacionesProfesional(notifUid, (todas) => {
      const notas = todas.map(c => Number(c.estrellas) || 0).filter(Boolean);
      setCalificacionPerfil(notas.length ? { promedio: notas.reduce((a, b) => a + b, 0) / notas.length, total: notas.length } : null);
    });
  }, [notifUid]);
  // Solicitudes a domicilio pendientes (las reporta la agenda) para el contador de la barra inferior.
  const [pendientesDomicilio, setPendientesDomicilio] = useState(0);
  // Pestaña «Finanzas y agenda»: Finanzas | Agenda (Calendario | Domicilios).
  const [pestanaFin, setPestanaFinEstado] = useState(() => (sessionStorage.getItem('vk-wallet-pestana') === 'agenda' ? 'agenda' : 'finanzas'));
  const [subAgenda, setSubAgendaEstado] = useState(() => (sessionStorage.getItem('vk-agenda-sub') === 'domicilios' ? 'domicilios' : 'calendario'));
  const setPestanaFin = useCallback((p) => { setPestanaFinEstado(p); sessionStorage.setItem('vk-wallet-pestana', p); }, []);
  const setSubAgenda = useCallback((p) => { setSubAgendaEstado(p); sessionStorage.setItem('vk-agenda-sub', p); }, []);
  // El panel abre en Inicio; según cómo trabaja, Inicio pone primero Domicilios o Finanzas.
  const modalidadAplicada = useRef('');
  const aplicarModalidad = useCallback((m) => {
    if (!modalidadValida(m) || modalidadAplicada.current === m) return;
    modalidadAplicada.current = m;
    if (m === 'domicilio') { setPestanaFin('agenda'); setSubAgenda('domicilios'); } else setPestanaFin('finanzas');
  }, [setPestanaFin, setSubAgenda]);
  // Secciones principales: Inicio, Finanzas, Domicilios, Agenda (las tres últimas viven en «facturación»).
  const seccion = activeTab === 'facturacion' ? (pestanaFin === 'finanzas' ? 'finanzas' : subAgenda === 'domicilios' ? 'domicilios' : 'agenda') : activeTab;
  const irSeccion = useCallback((s) => {
    if (s === 'finanzas') { setActiveTab('facturacion'); setPestanaFin('finanzas'); }
    else if (s === 'agenda') { setActiveTab('facturacion'); setPestanaFin('agenda'); setSubAgenda('calendario'); }
    else if (s === 'domicilios') { setActiveTab('facturacion'); setPestanaFin('agenda'); setSubAgenda('domicilios'); }
    else setActiveTab(s);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [setPestanaFin, setSubAgenda]);
  const irAAgenda = useCallback(() => { setActiveTab('facturacion'); setPestanaFin('agenda'); setSubAgenda('domicilios'); }, [setPestanaFin, setSubAgenda]);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [vistaCalendario, setVistaCalendario] = useState('semanal');
  const [fechaSeleccionada, setFechaSeleccionada] = useState(new Date());
  const [currentTimeMinutes, setCurrentTimeMinutes] = useState(0);

  const primerCargaRef = useRef(true);

  const [citaSeleccionada, setCitaSeleccionada] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [nuevaFechaCita, setNuevaFechaCita] = useState('');
  const [nuevaHoraCita, setNuevaHoraCita] = useState('');
  const [nuevaHoraFinCita, setNuevaHoraFinCita] = useState('1:00 a. m.');
  const [nuevoMotivoBloqueo, setNuevoMotivoBloqueo] = useState('');
  const [nuevoServicioCita, setNuevoServicioCita] = useState('');
  const [pestanaActiva, setPestanaActiva] = useState('externos');
  const [buscarServicio, setBuscarServicio] = useState('');
  // Selección para eliminar varios servicios a la vez.
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [seleccionados, setSeleccionados] = useState(() => new Set());
  const [confirmarBorradoMasivo, setConfirmarBorradoMasivo] = useState(false);
  const [borrandoVarios, setBorrandoVarios] = useState(false);
  const salirSeleccion = () => { setModoSeleccion(false); setSeleccionados(new Set()); setConfirmarBorradoMasivo(false); };
  const alternarSeleccion = (id) => setSeleccionados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [menuHamburguesaAbierto, setMenuHamburguesaAbierto] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const temporada = useTemporada();
  const [asesoriaAbierta, setAsesoriaAbierta] = useState(false);
  const [verPro, setVerPro] = useState(false);
  useSeccionAsistente('/panelprofesionales', (s) => {
    if (s === 'pro') { setVerPro(true); return; }
    if (['inicio', 'facturacion', 'servicios', 'perfil', 'clientes', 'ranking', 'comunidad', 'estadisticas'].includes(s)) { setVerPro(false); setActiveTab(s); window.scrollTo({ top: 0 }); }
  });
  const [modalPro, setModalPro] = useState('');
  const menuRef = useRef(null);

  // Cierra el menú de hamburguesa al tocar fuera de él.
  useEffect(() => {
    if (!menuHamburguesaAbierto) return undefined;
    const alTocar = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuHamburguesaAbierto(false);
    };
    document.addEventListener('pointerdown', alTocar);
    return () => document.removeEventListener('pointerdown', alTocar);
  }, [menuHamburguesaAbierto]);
  const [modalBloqueoAbierto, setModalBloqueoAbierto] = useState(false);
  const [modalNuevaCitaAbierto, setModalNuevaCitaAbierto] = useState(false);
  const [datosBloqueo, setDatosBloqueo] = useState({ 
    fechaStr: new Date().toISOString().split('T')[0], 
    horaInicio: '12:00 a. m.', 
    horaFin: '7:00 a. m.', 
    motivo: 'No disponible' 
  });

  const [porcentaje, setPorcentaje] = useState('');
  const [datosNuevaCita, setDatosNuevaCita] = useState({
    clienteNombre: '',
    telefono: '',
    servicio: '',
    fechaStr: new Date().toISOString().split('T')[0],
    hora: '12:00 a. m.'
  });

  const [serviciosFirebase, setServiciosFirebase] = useState([]);
  const [showServicioModal, setShowServicioModal] = useState(false);
  const [servicioEditando, setServicioEditando] = useState(null);
  const [formServicio, setFormServicio] = useState({ nombre: '', descripcion: '', precio: '', duracion: '45 min', categoria: 'servicio' });

  const [barberData, setBarberData] = useState(null);
  useEffect(() => { aplicarModalidad(barberData?.modalidadTrabajo); }, [barberData?.modalidadTrabajo, aplicarModalidad]);
  fijarMoneda(monedaDePais(barberData?.pais));
  fijarPais(barberData?.pais);
  // VISARKA Pro: sin él solo se usan Finanzas y los servicios internos.
  const estadoPro = estadoBarbero(barberData || {});
  const pro = estadoPro.activa;
  useMarcarActividad(db, 'profesionales', barberData);
  useEffect(() => { if (barberData && !pro) setPestanaActiva((t) => (t === 'externos' ? 'internos' : t)); }, [barberData, pro]);
  
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [foto, setFoto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correoPerfil, setCorreoPerfil] = useState('');
  const [zonasTrabajo, setZonasTrabajo] = useState([]);
  const [experiencia, setExperiencia] = useState('1 a 3 años');
  const [ciudad, setCiudad] = useState('Bogotá D.C.');
  const [pais, setPais] = useState('Colombia');
  const [estadoGeo, setEstadoGeo] = useState('');
  const [especialidad, setEspecialidad] = useState('Fade & Visagismo');
  const [modalidadTrabajo, setModalidadTrabajo] = useState('');
  const [citasFirestore, setCitasFirestore] = useState([]);
  const citasPropiasPop = useMemo(() => citasFirestore.filter((c) => !c.esBloqueo && !c.establecimientoId && c.origen !== 'barberia'), [citasFirestore]);
  useGuardarPopularidad(db, authUser?.uid, citasPropiasPop);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [notificacionesAbiertas, setNotificacionesAbiertas] = useState(false);
  const [notifAbierta, setNotifAbierta] = useState(null);
  const { tema, alternar: alternarTema } = useTemaPanel();

  const [nuevaFechaFinCita, setNuevaFechaFinCita] = useState('');
  const [esRangoBloqueo, setEsRangoBloqueo] = useState(false);

  const [modalHorarioSemanalAbierto, setModalHorarioSemanalAbierto] = useState(false);
  const [horarioSemanal, setHorarioSemanal] = useState({
    lunes: { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' },
    martes: { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' },
    miercoles: { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' },
    jueves: { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' },
    viernes: { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' },
    sabado: { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' },
    domingo: { abierto: false, apertura: '8:00 a. m.', cierre: '7:00 p. m.' }
  });

  const idEstablecimientoVinculado = barberData?.establecimientoId || barberData?.establecimiento || null;

  // Servicios de la pestaña actual, filtrados por el buscador ("#Grupo" filtra por grupo) y
  // ordenados como en la carta de precios.
  const ordenGrupo = Object.fromEntries(GRUPOS_SERVICIO.map((g, i) => [g.id, i]));
  const textoBusqueda = buscarServicio.trim();
  const grupoBuscado = textoBusqueda.startsWith('#') ? GRUPOS_SERVICIO.find((g) => g.nombre === textoBusqueda.slice(1)) : null;
  const serviciosVisibles = serviciosFirebase
    .filter((serv) => (pestanaActiva === 'internos' ? serv.duracion === 'interno' : serv.duracion !== 'interno'))
    .filter((serv) => (grupoBuscado ? serv.grupo === grupoBuscado.id : !textoBusqueda || normalizarServicio(`${serv.nombre} ${grupoServicio(serv.grupo)?.nombre || ''}`).includes(normalizarServicio(textoBusqueda))))
    .sort((a, b) => (ordenGrupo[a.grupo] ?? 99) - (ordenGrupo[b.grupo] ?? 99) || (a.orden ?? 999) - (b.orden ?? 999) || String(a.nombre).localeCompare(String(b.nombre)));

  const serviciosDisponiblesParaElegir = serviciosFirebase.filter(s => {
    if (!idEstablecimientoVinculado) {
      return String(s.barberoId || '') === String(authUser?.uid);
    }
    const idBarberoServ = String(s.barberoId || '');
    const idEstServ = String(s.establecimientoId || s.idEstablecimiento || s.uid || '');
    const idEstVinculadoStr = String(idEstablecimientoVinculado);
    const idAuthUserStr = String(authUser?.uid || '');

    return idBarberoServ === idAuthUserStr || idBarberoServ === idEstVinculadoStr || idEstServ === idEstVinculadoStr;
  });

  const horaAMinutos = (horaStr) => {
    if (!horaStr) return 0;
    const limpio = horaStr.trim().toUpperCase().replace(/\./g, '');
    const partesHora = limpio.split(':');
    const h = parseInt(partesHora[0], 10) || 0;
    const m = parseInt(partesHora[1], 10) || 0;
    
    const esPM = limpio.includes('P');
    const esAM = limpio.includes('A');

    let realH = h;
    if (esPM && realH < 12) realH += 12;
    if (esAM && realH === 12) realH = 0;
    return realH * 60 + m;
  };

  const aceptarVinculacion = async () => {
    try {
      // Plan Gratis de la barbería: hasta 2 barberos vinculados.
      if (barberData?.establecimientoId) {
        const e = await getDoc(doc(db, 'establecimientos', barberData.establecimientoId));
        if (e.exists() && esGratis(e.data())) {
          const eq = await getDocs(query(collection(db, 'profesionales'), where('establecimientoId', '==', e.id)));
          const vinculados = eq.docs.filter((d) => d.id !== authUser.uid && d.id !== e.id && d.data().estadoVinculacion === 'aceptado').length;
          if (vinculados >= LIMITES_GRATIS.barberos) {
            setErrorMsg(`${e.data().nombre || 'La barbería'} alcanzó el límite de ${LIMITES_GRATIS.barberos} barberos de su plan Gratis. Pídele que active su plan para vincularte.`);
            setTimeout(() => setErrorMsg(''), 8000);
            return;
          }
        }
      }
      const profRef = doc(db, 'profesionales', authUser.uid);
      await updateDoc(profRef, { estadoVinculacion: 'aceptado', vinculadoDesde: new Date().toISOString() });
      setSuccessMsg('¡Te has vinculado exitosamente al establecimiento!');
      correoVinculacion({ email: authUser.email || barberData?.email, nombre: barberData?.nombre, negocio: barberData?.establecimientoNombre || barberData?.establecimiento, vinculado: true });
      avisarEstablecimiento(barberData?.establecimientoId, true);
      // Las horas de domicilio que chocan con el horario de la barbería dejan de estar disponibles.
      if (barberData?.establecimientoId) {
        getDoc(doc(db, 'establecimientos', barberData.establecimientoId))
          .then((e) => e.exists() && limpiarHorasEnBarberia(authUser.uid, { id: e.id, ...e.data() }))
          .catch((e) => console.error(e));
      }
    } catch (err) {
      console.error("Error al aceptar:", err);
    }
  };

  // Correo al establecimiento con la respuesta del profesional a su invitación.
  const avisarEstablecimiento = (estId, aceptado) => {
    if (!estId) return;
    getDoc(doc(db, 'establecimientos', estId)).then((e) => {
      if (!e.exists()) return;
      const d = e.data();
      correoRespuestaVinculo({ email: d.email || d.correo, negocio: d.nombre, profesional: [barberData?.nombre, barberData?.apellido].filter(Boolean).join(' '), aceptado });
    }).catch(() => {});
  };

  const rechazarVinculacion = async () => {
    try {
      const estPrevio = barberData?.establecimientoId;
      const profRef = doc(db, 'profesionales', authUser.uid);
      await updateDoc(profRef, {
        establecimientoId: '',
        establecimientoNombre: '',
        estadoVinculacion: 'rechazado'
      });
      avisarEstablecimiento(estPrevio, false);
    } catch (err) {
      console.error("Error al rechazar:", err);
    }
  };

  // EFECTO PRINCIPAL OPTIMIZADO
  useEffect(() => {
    let unsubFirestoreStatus = () => {};
    let unsubServicios = () => {};
    let unsubCitas = () => {};
    let unsubBloqueos = () => {};
    let controlEscuchas = null;
    let perfilListo = null;

    const unsubAuth = onAuthStateChanged(auth, async (userAuth) => {
      if (userAuth) {
        setAuthUser(userAuth);
        const currentUserId = userAuth.uid;

        // 1. Escuchar datos de perfil del profesional
        unsubFirestoreStatus = onSnapshot(doc(db, 'profesionales', currentUserId), async (docSnap) => {
          if (docSnap.exists()) {
            const d = docSnap.data();
            perfilListo = !d.inhabilitado;
            if (controlEscuchas) controlEscuchas(perfilListo);
            setBarberData({ id: docSnap.id, ...d });
            setModalidadTrabajo(d.modalidadTrabajo || '');
            setNombre(d.nombre || 'Profesional'); 
            setCiudad(d.ciudad || 'Bogotá D.C.');
            setPais(d.pais || 'Colombia');
            setEstadoGeo(d.estado || '');
            setExperiencia(d.experiencia || '1 a 3 años'); 
            setEspecialidad(d.especialidad || 'Fade & Visagismo');
            setDescripcion(d.descripcion || '');
            setFoto(d.foto || '');
            setTelefono(d.telefono || '');
            setCorreoPerfil(d.correo || userAuth.email || '');
            setPorcentaje(d.porcentaje !== undefined && d.porcentaje !== null ? d.porcentaje : '');
            setZonasTrabajo(d.zonasTrabajo || []);

            const establecimientoVinculadoId = d.establecimientoId || d.establecimiento;
            if (establecimientoVinculadoId) {
              try {
                const estSnap = await getDoc(doc(db, 'establecimientos', establecimientoVinculadoId));
                if (estSnap.exists()) {
                  const serviciosEstablecimiento = estSnap.data().servicios || [];
                  const serviciosFormateados = serviciosEstablecimiento.map((serv, index) => ({
                    id: serv.id || `est_serv_${index}`,
                    nombre: serv.nombre || serv.name || 'Servicio Establecimiento',
                    precio: serv.precio || (serv.precioNum ? `$${serv.precioNum}` : '$0'),
                    precioNum: serv.precioNum || parseInt(String(serv.precio || '').replace(/[^0-9]/g, ''), 10) || 0,
                    duracion: serv.duracion || '45 min',
                    color: serv.color || '#8b5cf6',
                    barberoId: establecimientoVinculadoId,
                    esDelEstablecimiento: true
                  }));
                  setServiciosFirebase(prev => [...prev.filter(s => !s.esDelEstablecimiento), ...serviciosFormateados]);
                }
              } catch (errEst) {
                console.error("Error al obtener documento del establecimiento:", errEst);
              }
            }
          } else {
            // Sin perfil de barbero aprobado: vuelve a su cuenta de cliente (allí ve su solicitud).
            setCorreoPerfil(userAuth.email || '');
            // Solo con la respuesta del servidor: sin conexión la caché podría decir "no existe".
            if (!docSnap.metadata.fromCache) { window.location.href = '/cliente?cuentas=1'; return; }
          }
          setPerfilCargando(false);
        });

        // 2-4. Servicios, citas y bloqueos: solo mientras la cuenta esté habilitada
        // (una cuenta inhabilitada no hace ninguna consulta además de su perfil).
        let escuchando = false;
        const detenerEscuchas = () => { unsubServicios(); unsubCitas(); unsubBloqueos(); escuchando = false; };
        const iniciarEscuchas = () => {
        if (escuchando) return;
        escuchando = true;
        // 2. Escuchar servicios del barbero
        const qServicios = query(collection(db, 'servicios'), where('barberoId', '==', currentUserId));
        unsubServicios = onSnapshot(qServicios, (servSnap) => {
          const listaServicios = [];
          servSnap.forEach(docServ => listaServicios.push({ id: docServ.id, ...docServ.data() }));
          setServiciosFirebase(prev => [...prev.filter(s => s.esDelEstablecimiento), ...listaServicios]);
        });

        let citasTemp = [];
        let bloqueosTemp = [];

        const actualizarEstadoGlobal = () => {
          setCitasFirestore([...citasTemp, ...bloqueosTemp]);
        };

        // 3. CONSULTA DE CITAS OPTIMIZADA: Filtrada directamente en Firestore por barberoId
        const qCitas = query(collection(db, 'citas'), where('barberoId', '==', currentUserId));
        unsubCitas = onSnapshot(qCitas, (snapshot) => {
          citasTemp = [];
          snapshot.forEach(docSnap => {
            const data = docSnap.data();
            let horaBD = (data.hora || '').trim();
            if (horaBD.includes(':') && !horaBD.toLowerCase().includes('m') && !horaBD.toLowerCase().includes('a')) {
              const partes = horaBD.split(':');
              let hNum = parseInt(partes[0], 10);
              const mNum = partes[1] || '00';
              if (!isNaN(hNum)) {
                const ampm = hNum >= 12 ? 'p. m.' : 'a. m.';
                const h12 = hNum % 12 || 12;
                horaBD = `${h12}:${mNum.substring(0, 2)} ${ampm}`;
              }
            }

            const matchHora = horasCalendario.find(h => 
              h.val24 === data.hora || 
              h.label.toLowerCase() === horaBD.toLowerCase() ||
              horaBD.toLowerCase().includes(h.val24)
            );

            citasTemp.push({
              ...data,
              id: docSnap.id,
              cliente: data.clienteNombre || data.cliente || 'CLIENTE',
              servicio: data.servicio || 'Servicio General',
              hora: matchHora ? matchHora.label : (horaBD || '12:00 a. m.'),
              fechaStr: data.fecha || data.fechaStr || '',
              estado: (data.estado || 'pendiente').toLowerCase(),
              esBloqueo: false,
              motivo: data.motivo || ''
            });
          });
          actualizarEstadoGlobal();
        });

        // 4. Escuchar bloqueos del barbero
        const qBloqueos = query(collection(db, 'bloqueos'), where('barberoId', '==', currentUserId));
        unsubBloqueos = onSnapshot(qBloqueos, (snapBloq) => {
          bloqueosTemp = [];
          snapBloq.forEach(docBloq => {
            const bData = docBloq.data();
            bloqueosTemp.push({
              id: docBloq.id,
              ...bData,
              cliente: 'BLOQUEADO',
              clienteNombre: 'BLOQUEADO',
              servicio: 'Bloqueo de Horario',
              estado: 'bloqueado',
              esBloqueo: true,
              fechaStr: bData.fechaStr || bData.fecha,
              hora: bData.horaInicio || bData.hora,
              color: 'bg-slate-100/90 border-slate-300 text-slate-700 font-medium select-none cursor-pointer backdrop-blur-xs hover:bg-slate-200/90'
            });
          });

          actualizarEstadoGlobal();
        });
        };
        controlEscuchas = (habilitada) => (habilitada ? iniciarEscuchas() : detenerEscuchas());
        if (perfilListo !== null) controlEscuchas(perfilListo);

      } else { 
        setAuthUser(null); 
        setPerfilCargando(false);
        window.location.href = accesoCliente('barbero');
      }
    });

    return () => { 
      unsubAuth(); 
      unsubFirestoreStatus();
      unsubServicios();
      unsubCitas();
      unsubBloqueos();
    };
  }, []);

  const [serviciosModalCita, setServiciosModalCita] = useState([]);

  const actualizarCitaFirestore = async (nuevoEstado) => {
    if (!citaSeleccionada) return;
    setModalLoading(true);
    try {
      const citaRef = doc(db, 'citas', citaSeleccionada.id);
      let datosActualizacion = {
        fecha: nuevaFechaCita,
        hora: nuevaHoraCita
      };

      if (citaSeleccionada.esBloqueo) {
        const minInicio = horaAMinutos(nuevaHoraCita);
        const minFin = horaAMinutos(nuevaHoraFinCita);
        if (minFin <= minInicio) {
          alert('La hora fin debe ser posterior a la hora de inicio.');
          setModalLoading(false);
          return;
        }
        datosActualizacion.horaFin = nuevaHoraFinCita;
        datosActualizacion.duracionTotal = minFin - minInicio;
        datosActualizacion.motivo = nuevoMotivoBloqueo;
      } else {
        datosActualizacion.estado = nuevoEstado;
        if (nuevoServicioCita) {
          datosActualizacion.servicio = nuevoServicioCita;
        }
      }

      await updateDoc(citaRef, datosActualizacion);
      setSuccessMsg(citaSeleccionada.esBloqueo ? 'Bloqueo actualizado correctamente' : `Cita actualizada a: ${nuevoEstado}`);
      setCitaSeleccionada(null);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setErrorMsg('Error al actualizar el elemento');
      setTimeout(() => setErrorMsg(''), 3000);
    }
    setModalLoading(false);
  };

  const handleGuardarServicio = async (e) => {
    e.preventDefault();
    if (!formServicio.nombre || !formServicio.precio) return alert('Nombre y precio son obligatorios');
    const errP = errorPrecio(formServicio.precio, monedaDePais(barberData?.pais));
    if (errP) { setFormServicio((f) => ({ ...f, errorPrecio: errP })); return; }
    const extra = { foto: formServicio.foto || '', recomendado: Boolean(formServicio.recomendado) };

    try {
      const colorSeleccionado = formServicio.color || (formServicio.categoria === 'paquete' ? '#3b82f6' : '#eab308');

      if (servicioEditando) {
        await updateDoc(doc(db, 'servicios', servicioEditando.id), {
          nombre: formServicio.nombre,
          descripcion: formServicio.descripcion,
          precio: formServicio.precio,
          duracion: formServicio.duracion,
          categoria: formServicio.categoria || 'servicio',
          color: colorSeleccionado,
          ...extra
        });
        setSuccessMsg('Elemento actualizado con éxito');
      } else {
        await addDoc(collection(db, 'servicios'), {
          barberoId: authUser.uid,
          nombre: formServicio.nombre,
          descripcion: formServicio.descripcion,
          precio: formServicio.precio,
          duracion: formServicio.duracion,
          categoria: formServicio.categoria || 'servicio',
          color: colorSeleccionado,
          ...extra
        });
        setSuccessMsg('Elemento agregado con éxito');
      }
      setShowServicioModal(false);
      setServicioEditando(null);
      setFormServicio({ nombre: '', descripcion: '', precio: '', duracion: '45 min', categoria: 'servicio', color: '#eab308' });
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setErrorMsg('Error al guardar el elemento');
      setTimeout(() => setErrorMsg(''), 3000);
    }
  };

  const eliminarSeleccionados = async () => {
    const ids = [...seleccionados];
    if (!ids.length) return;
    setBorrandoVarios(true);
    try {
      for (let i = 0; i < ids.length; i += 400) {
        const lote = writeBatch(db);
        ids.slice(i, i + 400).forEach((id) => lote.delete(doc(db, 'servicios', id)));
        await lote.commit();
      }
      setSuccessMsg(`${ids.length} ${ids.length === 1 ? 'servicio eliminado' : 'servicios eliminados'}`);
      setTimeout(() => setSuccessMsg(''), 3000);
      salirSeleccion();
    } catch (e) {
      console.error(e);
      setErrorMsg('No se pudieron eliminar los servicios.');
      setTimeout(() => setErrorMsg(''), 3000);
    } finally { setBorrandoVarios(false); }
  };

  const eliminarServicioFirestore = async (id) => {
    if (window.confirm('¿Estás seguro de eliminar este servicio?')) {
      try {
        await deleteDoc(doc(db, 'servicios', id));
        setSuccessMsg('Servicio eliminado');
        setTimeout(() => setSuccessMsg(''), 3000);
      } catch {
        setErrorMsg('Error al eliminar');
      }
    }
  };


  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFoto(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const linkReserva = `${window.location.origin}/reservar/${authUser?.uid}`;
  // Nivel VISARKA: se calcula con todo el historial y se guarda en el perfil.
  const estadoNivel = useNivel({ tipo: 'profesional', id: authUser?.uid, perfil: barberData, metricas: resumenInicio?.nivel || null, moneda: resumenInicio?.moneda || 'COP', coleccion: 'profesionales' });

  if (barberData?.inhabilitado) return <CuentaInhabilitada tipo="cuenta" motivo={barberData.motivoInhabilitado} coleccion="profesionales" id={barberData.id} porInactividad={!!barberData.inhabilitadoPorInactividad} />;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/60 text-slate-800 font-sans flex flex-col justify-between pb-36 relative select-none">
      <EfectosTemporada tema={temporada.tema} activa={temporada.activos} />
      {/* Foto de perfil obligatoria: no se puede usar el panel sin ella. */}
      {notifAbierta && (
        <div className="vk-capa fixed inset-0 z-[80] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setNotifAbierta(null)} role="dialog" aria-modal="true" aria-label="Detalle de la notificación">
          <div className="vk-aparecer w-full max-w-lg bg-white rounded-[2rem] shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col">
            <div className="bg-vk-intenso text-white px-5 pt-5 pb-6 relative">
              <button type="button" onClick={() => setNotifAbierta(null)} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"><X size={18} /></button>
              <span className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center text-3xl">{notifAbierta.icono}</span>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-sky-100 mt-3">{notifAbierta.det?.titulo || 'Notificación'}</p>
              <h2 className="text-xl font-black leading-snug mt-0.5 pr-8">{notifAbierta.texto}</h2>
              <p className="text-xs text-white/80 mt-1">{new Date(notifAbierta.momento).toLocaleString('es-CO', { dateStyle: 'full', timeStyle: 'short' })} · {tiempoRelativo(notifAbierta.momento)}</p>
            </div>
            <dl className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto">
              {(notifAbierta.det?.filas || []).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '').map(([k, v]) => (
                <div key={k} className={`bg-slate-50 rounded-2xl px-3.5 py-2.5 ${String(v).length > 40 ? 'sm:col-span-2' : ''}`}>
                  <dt className="text-[11px] font-bold text-slate-400 uppercase">{k}</dt>
                  <dd className="text-sm font-semibold text-slate-800 break-words">{String(v)}</dd>
                </div>
              ))}
              {!(notifAbierta.det?.filas || []).some(([, v]) => v && String(v).trim()) && <p className="text-sm text-slate-500">No hay más información de este movimiento.</p>}
            </dl>
            <div className="px-5 pb-5"><button type="button" onClick={() => setNotifAbierta(null)} className="vk-presion w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Cerrar</button></div>
          </div>
        </div>
      )}
      {authUser && !correoOk && faltaVerificarCorreo(authUser) && <VerificarCorreo usuario={authUser} onVerificado={() => setCorreoOk(true)} />}
      {barberData?.id && !perfilCargando && barberData.foto && faltaUbicacion(barberData) && <UbicacionObligatoria db={db} coleccion="profesionales" id={barberData.id} tipo="profesional" />}
      {barberData?.id && !perfilCargando && barberData.foto && !faltaUbicacion(barberData) && !modalidadValida(barberData.modalidadTrabajo) && <ModalidadObligatoria db={db} id={barberData.id} onGuardada={(m) => { setModalidadTrabajo(m); setBarberData((b) => ({ ...b, modalidadTrabajo: m })); }} />}
      {barberData?.id && !perfilCargando && !barberData.foto && <FotoObligatoria db={db} coleccion="profesionales" id={barberData.id} onGuardada={(f) => setFoto(f)} />}
      <header className="fixed top-0 left-0 right-0 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/70 px-3 sm:px-5 py-2.5 flex items-center justify-between z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          {barberData?.foto ? (
            <button type="button" onClick={() => setIsModalOpen(true)} aria-label="Tu perfil" className="vk-presion w-10 h-10 rounded-2xl overflow-hidden ring-2 ring-sky-300 shadow-sm shrink-0 cursor-pointer">
              <img src={barberData.foto} alt="" className="w-full h-full object-cover" />
            </button>
          ) : (
            <div className="w-10 h-10 rounded-2xl overflow-hidden bg-vk-suave ring-1 ring-sky-200 flex items-center justify-center p-1.5 shrink-0">
              <img
                src="https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png"
                alt="VISARKA"
                className="w-full h-full object-contain"
              />
            </div>
          )}
          {perfilCargando && !barberData ? (
            <div className="flex flex-col gap-1 animate-pulse">
              <div className="vk-esqueleto h-4 w-24" />
              <div className="vk-esqueleto h-3 w-32" />
            </div>
          ) : (
            <div className="flex flex-col min-w-0">
              <span className="text-base font-black text-slate-900 leading-tight truncate">Hola, {nombre ? nombre.split(' ')[0] : 'Profesional'} 👋</span>
              {(jefe || embajador) && <span className="flex flex-wrap gap-1 my-0.5">{jefe && <EtiquetaJefe />}{embajador && <EtiquetaEmbajador />}</span>}
              <span className="text-[11px] text-slate-500 font-semibold truncate"><span className="text-vk font-extrabold">VISARKA</span> · {ciudad}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 relative">
          <InterruptorTema tema={tema} onAlternar={alternarTema} />
          <div className="relative">
            <button 
              onClick={() => {
                if (!notificacionesAbiertas) {
                  // Se resaltan las nuevas en esta apertura y la burbuja vuelve a cero.
                  setNotifResaltarDesde(notifVistasHasta);
                  marcarVistas();
                }
                setNotificacionesAbiertas(!notificacionesAbiertas);
                setMenuHamburguesaAbierto(false);
              }}
              className="vk-presion w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer relative flex items-center justify-center"
              title="Notificaciones"
              aria-label="Notificaciones"
            >
              <Bell className="w-[18px] h-[18px]" />
              {noLeidas > 0 && (
                <span key={noLeidas} className="vk-aparecer absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white rounded-full text-[10px] font-black flex items-center justify-center ring-2 ring-white">
                  {noLeidas > 9 ? '9+' : noLeidas}
                </span>
              )}
            </button>

            {notificacionesAbiertas && (
              <div className="vk-aparecer absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] bg-white ring-1 ring-slate-200 rounded-3xl shadow-2xl p-3 z-50 text-slate-800">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                  <span className="text-sm font-black text-slate-900">Notificaciones</span>
                  <button 
                    onClick={() => setNotificacionesAbiertas(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="max-h-[60vh] overflow-y-auto space-y-1">
                  {barberData?.establecimientoId && barberData?.estadoVinculacion === 'pendiente' && (
                    <div className="p-2 rounded-xl bg-gradient-to-r from-blue-50 to-sky-50 border border-blue-200 flex items-center justify-between gap-2 text-[10px] shadow-2xs">
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-xs p-1 bg-white rounded-lg border border-blue-100 shadow-2xs shrink-0">🏢</span>
                        <div className="truncate">
                          <p className="font-black text-blue-950 leading-tight">Solicitud de Vinculación</p>
                          <p className="text-slate-600 truncate mt-0.5">
                            <strong className="text-slate-900">{barberData.establecimientoNombre || 'Establecimiento'}</strong> te invitó.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button 
                          onClick={aceptarVinculacion}
                          className="w-6 h-6 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 text-xs"
                          title="Aceptar"
                        >
                          ✓
                        </button>
                        <button 
                          onClick={rechazarVinculacion}
                          className="w-6 h-6 rounded-md bg-rose-100 hover:bg-rose-200 text-rose-600 border border-rose-200 font-black flex items-center justify-center transition-all cursor-pointer shadow-2xs active:scale-95 text-xs"
                          title="Rechazar"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )}

                  {notificaciones.length === 0 && (!barberData?.establecimientoId || barberData?.estadoVinculacion !== 'pendiente') ? (
                    <div className="py-8 text-center text-slate-400 text-sm">
                      🔔 Aquí verás cada movimiento de tu panel.
                    </div>
                  ) : (
                    notificaciones.map((notif, i) => {
                      const nueva = notif.momento > notifResaltarDesde;
                      return (
                        <button
                          type="button"
                          key={notif.id}
                          onClick={() => { setNotifAbierta(notif); setNotificacionesAbiertas(false); }}
                          className={`vk-aparecer w-full text-left p-2.5 rounded-2xl transition flex items-start gap-2.5 cursor-pointer ${nueva ? 'bg-vk-suave ring-1 ring-sky-200' : 'hover:bg-slate-50'}`}
                          style={{ animationDelay: `${Math.min(i, 8) * 25}ms` }}
                        >
                          <span className="w-9 h-9 rounded-full bg-white ring-1 ring-slate-200 flex items-center justify-center text-base shrink-0">{notif.icono}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-semibold text-slate-800 leading-snug">{notif.texto}</p>
                            <span className="text-[11px] text-slate-400 mt-0.5 block">{tiempoRelativo(notif.momento)}</span>
                          </div>
                          {nueva && <span className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" aria-label="Nueva" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setMenuHamburguesaAbierto(!menuHamburguesaAbierto);
                setNotificacionesAbiertas(false);
              }}
              className={`vk-presion relative z-50 w-10 h-10 rounded-full cursor-pointer flex items-center justify-center ${menuHamburguesaAbierto ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}
              title="Menú"
              aria-label="Menú"
              aria-expanded={menuHamburguesaAbierto}
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>

            {menuHamburguesaAbierto && (
              <>
                <div className="vk-aparecer absolute right-0 mt-2 w-60 bg-white ring-1 ring-slate-200 rounded-3xl shadow-2xl p-2 z-50 text-slate-800">
                  <button type="button" onClick={() => { setMenuHamburguesaAbierto(false); setVerPro(true); }}
                    className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left flex items-center gap-3 cursor-pointer bg-gradient-to-r from-amber-50 to-yellow-50 ring-1 ring-amber-200 mb-1">
                    <span className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-900 flex items-center justify-center shrink-0"><Crown className="w-[18px] h-[18px]" /></span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold text-slate-900">{pro ? 'VISARKA Pro' : 'Activar Pro'}</span>
                      <span className="block text-[11px] text-slate-500 font-medium">{pro ? `Activo · ${estadoPro.dias} día${estadoPro.dias === 1 ? '' : 's'}` : 'Domicilios, externos y visagismo'}</span>
                    </span>
                  </button>
                  {[
                    { id: 'servicios', titulo: 'Servicios', texto: 'Tu carta de servicios y precios', Icono: Tag, color: 'bg-sky-50 text-sky-600' },
                    { id: 'clientes', titulo: 'Clientes', texto: 'Tu cartera y su información', Icono: Users, color: 'bg-blue-50 text-blue-600' },
                    { id: 'ranking', titulo: 'Ranking', texto: 'Top del mes en VISARKA', Icono: Trophy, color: 'bg-amber-50 text-amber-600' },
                  ].map(({ id, titulo, texto, Icono, color }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveTab(id);
                        setMenuHamburguesaAbierto(false);
                      }}
                      className={`vk-presion w-full px-3 py-2.5 rounded-2xl text-left flex items-center gap-3 cursor-pointer ${activeTab === id ? 'bg-vk-suave' : 'hover:bg-slate-50'}`}
                    >
                      <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${color}`}>
                        <Icono className="w-[18px] h-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-extrabold text-slate-900">{titulo}</span>
                        <span className="block text-[11px] text-slate-500 font-medium">{texto}</span>
                      </span>
                    </button>
                  ))}

                  {jefe && (
                    <button
                      type="button"
                      onClick={() => { setActiveTab('socios'); setMenuHamburguesaAbierto(false); }}
                      className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left hover:bg-amber-50 flex items-center gap-3 cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-500/30">
                        <ShieldCheck className="w-[18px] h-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-extrabold text-slate-900">Oficina Socios</span>
                        <span className="block text-[11px] text-slate-500 font-medium">Meta 1: 1000 usuarios</span>
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('comunidad');
                      setMenuHamburguesaAbierto(false);
                    }}
                    className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold text-slate-900">Comunidad</span>
                      <span className="block text-[11px] text-slate-500 font-medium">Otros profesionales VISARKA</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuHamburguesaAbierto(false);
                      if (pro) setAsesoriaAbierta(true); else setModalPro('La asesoría visagista');
                    }}
                    className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left hover:bg-slate-50 flex items-center gap-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#060b1a] text-cyan-300 flex items-center justify-center shrink-0">
                      <ScanFace className="w-[18px] h-[18px]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold text-slate-900">Asesoría Visagista</span>
                      <span className="block text-[11px] text-slate-500 font-medium">Escáner facial y ficha técnica</span>
                    </span>
                  </button>

                  {temporada.tema ? (
                    <button
                      type="button"
                      onClick={temporada.alternar}
                      className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left hover:bg-sky-50 flex items-center gap-3 cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-100 to-indigo-100 flex items-center justify-center shrink-0 text-lg">
                        {temporada.tema.icono}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-extrabold text-slate-900">Efecto de {temporada.tema.nombre}</span>
                        <span className="block text-[11px] text-slate-500 font-medium">{temporada.tema.descripcion}</span>
                      </span>
                      <span className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${temporada.activos ? 'bg-sky-500' : 'bg-slate-300'}`}>
                        <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${temporada.activos ? 'translate-x-4' : ''}`} />
                      </span>
                    </button>
                  ) : temporada.proximo && (
                    <div className="w-full px-3 py-2.5 rounded-2xl flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0 text-lg grayscale">
                        {temporada.proximo.icono}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-extrabold text-slate-900">Efectos de temporada</span>
                        <span className="block text-[11px] text-slate-500 font-medium">
                          Próximo: {temporada.proximo.nombre} en {temporada.proximo.dias} {temporada.proximo.dias === 1 ? 'día' : 'días'}
                        </span>
                      </span>
                    </div>
                  )}

                  <div className="border-t border-slate-100 my-1.5 mx-2" />

                  {miEstablecimiento && (
                    <a href="/panelestablecimientos" className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left hover:bg-sky-50 flex items-center gap-3 cursor-pointer">
                      <span className="w-9 h-9 rounded-full bg-vk text-white flex items-center justify-center shrink-0">
                        <Store className="w-[18px] h-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-extrabold text-blue-700">Mi panel de establecimiento</span>
                        <span className="block text-xs text-slate-500 font-semibold truncate">{miEstablecimiento.nombre}</span>
                      </span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuHamburguesaAbierto(false);
                      setConfirmarSalida(true);
                    }}
                    className="vk-presion w-full px-3 py-2.5 rounded-2xl text-left hover:bg-rose-50 flex items-center gap-3 text-rose-600 cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shrink-0">
                      <LogOut className="w-[18px] h-[18px]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold">Cerrar sesión</span>
                      <span className="block text-xs text-slate-500 font-semibold">Salir de tu panel de profesional</span>
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <ConfirmarSalida abierto={confirmarSalida} onCancelar={() => setConfirmarSalida(false)} texto="Para volver a tu panel de profesional tendrás que iniciar sesión otra vez." />

      <main className="flex-1 px-3 pt-3 sm:px-5 w-full max-w-lg md:max-w-2xl lg:max-w-4xl mx-auto overflow-x-clip mt-16">
        {asesoriaAbierta && (
          <Suspense fallback={<div className="fixed inset-0 z-[9999] bg-[#060b1a] flex items-center justify-center"><span className="w-10 h-10 rounded-full border-4 border-sky-400 border-t-transparent animate-spin" /></div>}>
            <AsesoriaVisagista onCerrar={() => setAsesoriaAbierta(false)} />
          </Suspense>
        )}
        {successMsg && <div className="mb-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />{successMsg}</div>}
        {errorMsg && <div className="mb-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[10px] flex gap-1.5"><AlertCircle className="w-3.5 h-3.5 text-red-600" />{errorMsg}</div>}


        {verPro && authUser?.uid && <VistaPro uid={authUser.uid} barbero={barberData} onIrPerfil={() => { setVerPro(false); setActiveTab('perfil'); window.scrollTo({ top: 0 }); }} onCerrar={() => setVerPro(false)} onAviso={(t) => { setSuccessMsg(t); setTimeout(() => setSuccessMsg(''), 3500); }} />}
        {modalPro && <ModalPro que={modalPro} onIr={() => { setModalPro(''); setVerPro(true); }} onCerrar={() => setModalPro('')} />}

        {modalBloqueoAbierto && (
          <div className="vk-capa fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-xs font-black text-slate-900 uppercase flex items-center gap-1">
                    🚫 {citaSeleccionada?.id ? 'GESTIONAR BLOQUEO DE HORARIO' : 'NUEVO BLOQUEO DE HORARIO'}
                  </h3>
                  <p className="text-[10px] text-indigo-600 font-bold">{nuevoMotivoBloqueo || 'No disponible'}</p>
                </div>
                <button 
                  type="button"
                  onClick={() => {
                    setModalBloqueoAbierto(false);
                    setCitaSeleccionada(null);
                  }} 
                  className="text-slate-400 font-bold cursor-pointer hover:text-slate-600 transition"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-[10px]">
                <div className="space-y-1">
                  <label className="font-bold text-slate-500 uppercase text-[9px]">MOTIVO DEL BLOQUEO:</label>
                  <input 
                    type="text" 
                    value={nuevoMotivoBloqueo} 
                    onChange={(e) => setNuevoMotivoBloqueo(e.target.value)} 
                    placeholder="Ej: Almuerzo, Diligencia personal..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px] text-slate-800 outline-none focus:border-indigo-600"
                  />
                </div>

                {!citaSeleccionada?.id && (
                  <div className="flex items-center justify-between bg-slate-50 border border-slate-200 p-2 rounded-xl">
                    <span className="font-bold text-slate-700 uppercase text-[9px]">¿Aplicar a varios días?</span>
                    <input 
                      type="checkbox" 
                      checked={esRangoBloqueo} 
                      onChange={(e) => setEsRangoBloqueo(e.target.checked)}
                      className="rounded text-indigo-600 cursor-pointer w-4 h-4"
                    />
                  </div>
                )}

                {!citaSeleccionada?.id && esRangoBloqueo ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-500 uppercase text-[9px]">DESDE LA FECHA:</label>
                      <input 
                        type="date" 
                        value={nuevaFechaCita} 
                        onChange={(e) => setNuevaFechaCita(e.target.value)} 
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[10px] text-slate-800 outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-500 uppercase text-[9px]">HASTA LA FECHA:</label>
                      <input 
                        type="date" 
                        value={nuevaFechaFinCita} 
                        onChange={(e) => setNuevaFechaFinCita(e.target.value)} 
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[10px] text-slate-800 outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="font-bold text-slate-500 uppercase text-[9px]">FECHA DEL BLOQUEO:</label>
                    <input 
                      type="date" 
                      value={nuevaFechaCita} 
                      onChange={(e) => setNuevaFechaCita(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px] text-slate-800 outline-none focus:border-indigo-600"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-500 uppercase text-[9px]">HORA INICIO:</label>
                    <select 
                      value={nuevaHoraCita} 
                      onChange={(e) => setNuevaHoraCita(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[10px] text-slate-800 outline-none focus:border-indigo-600 font-medium"
                    >
                      {horasCalendario.map((h, i) => (
                        <option key={i} value={h.label}>{h.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-500 uppercase text-[9px]">HORA FIN:</label>
                    <select 
                      value={nuevaHoraFinCita} 
                      onChange={(e) => setNuevaHoraFinCita(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[10px] text-slate-800 outline-none focus:border-indigo-600 font-medium"
                    >
                      {horasCalendario.map((h, i) => (
                        <option key={i} value={h.label}>{h.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                {citaSeleccionada?.id && (
                  <button 
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      try {
                        setLoading(true);
                        await deleteDoc(doc(db, "bloqueos", citaSeleccionada.id));
                        setModalBloqueoAbierto(false);
                        setCitaSeleccionada(null);
                        setSuccessMsg('¡Bloqueo eliminado!');
                        setTimeout(() => setSuccessMsg(''), 3000);
                      } catch (error) {
                        console.error("Error al eliminar el bloqueo:", error);
                        setErrorMsg("No se pudo eliminar el bloqueo.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                    disabled={loading}
                    className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold py-2.5 rounded-xl text-[10px] uppercase flex items-center justify-center gap-1 cursor-pointer transition"
                  >
                    🗑️ Eliminar
                  </button>
                )}

                <button 
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    try {
                      setLoading(true);

                      const minInicio = horaAMinutos(nuevaHoraCita);
                      const minFin = horaAMinutos(nuevaHoraFinCita);
                      let duracionTotal = minFin - minInicio;
                      if (duracionTotal <= 0) duracionTotal += 1440;

                      const payloadBase = {
                        barberoId: authUser.uid,
                        motivo: nuevoMotivoBloqueo || 'No disponible',
                        horaInicio: nuevaHoraCita,
                        hora: nuevaHoraCita,
                        horaFin: nuevaHoraFinCita,
                        duracionTotal,
                        esBloqueo: true,
                        creadoEn: new Date().toISOString()
                      };

                      if (citaSeleccionada?.id) {
                        const payloadEditar = {
                          ...payloadBase,
                          fechaStr: nuevaFechaCita,
                          fecha: nuevaFechaCita
                        };
                        await updateDoc(doc(db, "bloqueos", citaSeleccionada.id), payloadEditar);
                        setSuccessMsg('¡Bloqueo actualizado con éxito!');
                      } else if (esRangoBloqueo) {
                        const fechaInicioObj = new Date(nuevaFechaCita + 'T00:00:00');
                        const fechaFinObj = new Date((nuevaFechaFinCita || nuevaFechaCita) + 'T00:00:00');

                        if (fechaFinObj < fechaInicioObj) {
                          setErrorMsg('La fecha de fin no puede ser anterior a la fecha de inicio.');
                          setLoading(false);
                          return;
                        }

                        let fechaActualObj = new Date(fechaInicioObj);
                        while (fechaActualObj <= fechaFinObj) {
                          const fechaStrActual = fechaActualObj.toISOString().split('T')[0];
                          const payloadRango = {
                            ...payloadBase,
                            fechaStr: fechaStrActual,
                            fecha: fechaStrActual
                          };
                          await addDoc(collection(db, "bloqueos"), payloadRango);
                          fechaActualObj.setDate(fechaActualObj.getDate() + 1);
                        }
                        setSuccessMsg('¡Bloqueos en rango guardados con éxito!');
                      } else {
                        const payloadUnico = {
                          ...payloadBase,
                          fechaStr: nuevaFechaCita,
                          fecha: nuevaFechaCita
                        };
                        await addDoc(collection(db, "bloqueos"), payloadUnico);
                        setSuccessMsg('¡Bloqueo guardado con éxito!');
                      }

                      setModalBloqueoAbierto(false);
                      setCitaSeleccionada(null);
                      setEsRangoBloqueo(false);
                      setTimeout(() => setSuccessMsg(''), 3000);
                    } catch (error) {
                      console.error("Error al guardar el bloqueo:", error);
                      setErrorMsg('Ocurrió un error al guardar el bloqueo.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                  disabled={loading}
                  className="flex-1 bg-vk vk-presion hover:opacity-95 text-white font-bold py-2.5 rounded-xl text-[10px] uppercase shadow-xs flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    citaSeleccionada?.id ? '✓ GUARDAR CAMBIOS' : '✓ GUARDAR'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {modalNuevaCitaAbierto && (
          <div className="vk-capa fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-xs font-black text-slate-800 uppercase flex items-center gap-1.5">
                  ✨ Registrar Cita Nueva
                </h3>
                <button onClick={() => setModalNuevaCitaAbierto(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
              </div>

              <div className="space-y-3 text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Nombre:</label>
                    <input 
                      type="text" 
                      value={datosNuevaCita.clienteNombre || ''} 
                      onChange={(e) => setDatosNuevaCita({...datosNuevaCita, clienteNombre: e.target.value})}
                      placeholder="Ej: Carlos"
                      className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-700 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Apellido:</label>
                    <input 
                      type="text" 
                      value={datosNuevaCita.clienteApellido || ''} 
                      onChange={(e) => setDatosNuevaCita({...datosNuevaCita, clienteApellido: e.target.value})}
                      placeholder="Ej: Pérez"
                      className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-700 bg-slate-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Teléfono:</label>
                  <input 
                    type="tel" 
                    value={datosNuevaCita.telefono || ''} 
                    onChange={(e) => setDatosNuevaCita({...datosNuevaCita, telefono: e.target.value})}
                    placeholder="+57 300 0000000"
                    className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-700 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Correo Electrónico:</label>
                  <input 
                    type="email" 
                    value={datosNuevaCita.correo || ''} 
                    onChange={(e) => setDatosNuevaCita({...datosNuevaCita, correo: e.target.value})}
                    placeholder="cliente@email.com"
                    className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-700 bg-slate-50"
                  />
                </div>

                <div className="space-y-2 pt-1 border-t border-slate-100">
                  <label className="font-bold text-slate-700 uppercase text-[9px] block">Servicios Seleccionados:</label>
                  
                  <div className="flex flex-wrap gap-1.5 min-h-[36px] p-2 bg-slate-50 border border-slate-200 rounded-xl">
                    {(!datosNuevaCita.serviciosArray || datosNuevaCita.serviciosArray.length === 0) ? (
                      <span className="text-slate-400 italic text-[10px]">No hay servicios seleccionados.</span>
                    ) : (
                      datosNuevaCita.serviciosArray.map((s, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-950 px-2 py-1 rounded-lg font-bold text-[9px] shadow-xs">
                          <span>{s.nombre}</span>
                          <span className="text-indigo-600 font-normal">({s.precio})</span>
                          <button 
                            type="button" 
                            onClick={() => {
                              const nuevosServicios = datosNuevaCita.serviciosArray.filter((_, i) => i !== idx);
                              setDatosNuevaCita({...datosNuevaCita, serviciosArray: nuevosServicios});
                            }}
                            className="text-slate-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <select 
                      id="select-nuevo-servicio-cita"
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium text-[10px]"
                    >
                      <option value="">-- Seleccionar servicio --</option>
                      {serviciosDisponiblesParaElegir.map((serv) => (
                        <option key={serv.id} value={serv.id}>{serv.nombre} - {serv.precio}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const selectEl = document.getElementById('select-nuevo-servicio-cita');
                        const servId = selectEl.value;
                        if (!servId) return;
                        const servEncontrado = serviciosDisponiblesParaElegir.find(s => s.id === servId);
                        if (servEncontrado) {
                          const actualServicios = datosNuevaCita.serviciosArray || [];
                          setDatosNuevaCita({
                            ...datosNuevaCita, 
                            serviciosArray: [...actualServicios, {
                              nombre: servEncontrado.nombre,
                              precio: servEncontrado.precio,
                              precioNum: servEncontrado.precioNum || parseInt(String(servEncontrado.precio || '').replace(/[^0-9]/g, ''), 10) || 0,
                              duracion: servEncontrado.duracion || 30,
                              color: servEncontrado.color || '#2563eb'
                            }]
                          });
                          selectEl.value = '';
                        }
                      }}
                      className="bg-vk vk-presion hover:opacity-95 text-white shadow-md shadow-sky-500/25 font-bold px-3 py-2 rounded-xl text-[10px] uppercase cursor-pointer shadow-xs transition"
                    >
                      Añadir
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Fecha:</label>
                    <input 
                      type="date" 
                      value={datosNuevaCita.fechaStr} 
                      onChange={(e) => setDatosNuevaCita({...datosNuevaCita, fechaStr: e.target.value})}
                      className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-700 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Hora:</label>
                    <select 
                      value={datosNuevaCita.hora} 
                      onChange={(e) => setDatosNuevaCita({...datosNuevaCita, hora: e.target.value})}
                      className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-700 bg-slate-50 text-[10px]"
                    >
                      {horasCalendario.map((h, i) => (
                        <option key={i} value={h.label}>{h.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <button 
                  onClick={() => setModalNuevaCitaAbierto(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2.5 rounded-xl transition text-[10px] cursor-pointer"
                >
                  Cancelar
                </button>
                <button 
                  onClick={async () => {
                    const nombreCompleto = `${datosNuevaCita.clienteNombre || ''} ${datosNuevaCita.clienteApellido || ''}`.trim();
                    const listaServicios = datosNuevaCita.serviciosArray || [];

                    if (!nombreCompleto || listaServicios.length === 0) {
                      alert('Debes ingresar el nombre del cliente y al menos un servicio.');
                      return;
                    }

                    const nombresServiciosStr = listaServicios.map(s => s.nombre).join(', ');
                    
                    const sumaTotal = listaServicios.reduce((acc, s) => acc + (s.precioNum || 0), 0);
                    const totalFormateado = sumaTotal > 0 ? fmtDinero(sumaTotal) : fmtDinero(0);

                    const estVinculadoId = barberData?.establecimientoId || barberData?.establecimiento || null;

                    const nuevaCitaDoc = {
                      barberoId: authUser.uid,
                      barberoName: nombre,
                      establecimientoId: estVinculadoId || authUser.uid,
                      clienteNombre: nombreCompleto,
                      telefono: datosNuevaCita.telefono || '',
                      correo: datosNuevaCita.correo || '',
                      servicio: nombresServiciosStr,
                      servicios: listaServicios,
                      serviciosArray: listaServicios,
                      precioTotal: totalFormateado,
                      monto: totalFormateado,
                      fecha: datosNuevaCita.fechaStr,
                      fechaStr: datosNuevaCita.fechaStr,
                      hora: datosNuevaCita.hora,
                      duracionTotal: listaServicios.reduce((acc, s) => acc + (Number(s.duracion) || 30), 0),
                      estado: 'confirmada',
                      creadoEn: new Date().toISOString()
                    };

                    try {
                      const refCita = await addDoc(collection(db, 'citas'), nuevaCitaDoc);
                      avisarCita({ ...nuevaCitaDoc, id: refCita.id, profesionalId: authUser.uid, establecimientoId: estVinculadoId || '' }, 'nueva');
                      setSuccessMsg('¡Cita creada correctamente!');
                      setModalNuevaCitaAbierto(false);
                      setDatosNuevaCita({ 
                        clienteNombre: '', 
                        clienteApellido: '', 
                        telefono: '', 
                        correo: '', 
                        serviciosArray: [], 
                        fechaStr: new Date().toISOString().split('T')[0], 
                        hora: '12:00 a. m.' 
                      });
                      setTimeout(() => setSuccessMsg(''), 3000);
                    } catch (err) {
                      console.error("Error al registrar la cita:", err);
                      setErrorMsg('Error al registrar la cita.');
                      setTimeout(() => setErrorMsg(''), 3000);
                    }
                  }}
                  className="flex-1 bg-vk vk-presion hover:opacity-95 text-white shadow-md shadow-sky-500/25 font-bold py-2.5 rounded-xl transition text-[10px] shadow-sm cursor-pointer uppercase"
                >
                  Crear Cita
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'servicios' && (
          <div className="space-y-3 bg-white p-4 rounded-2xl shadow-sm text-slate-800">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-xs font-black uppercase text-slate-900">Mis Servicios y Paquetes</h3>
                <p className="text-[9px] text-slate-500">Configura los servicios y paquetes que ofreces a tus clientes</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button 
                  type="button"
                  onClick={() => {
                    setServicioEditando(null);
                    setFormServicio({ 
                      nombre: '', 
                      descripcion: '', 
                      precio: '', 
                      duracion: pestanaActiva === 'internos' ? 'interno' : '45 min', 
                      categoria: 'servicio', 
                      color: pestanaActiva === 'internos' ? '#10b981' : '#0ea5e9' 
                    });
                    setShowServicioModal(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer transition shadow-sm ${
                    pestanaActiva === 'internos'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white border border-emerald-600/30 shadow-emerald-500/20'
                      : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white border border-sky-600/30 shadow-sky-500/20'
                  }`}
                >
                  <Plus className="w-3 h-3 text-white" /> Servicio
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    setServicioEditando(null);
                    setFormServicio({ 
                      nombre: '', 
                      descripcion: '', 
                      precio: '', 
                      duracion: pestanaActiva === 'internos' ? 'interno' : '60 min', 
                      categoria: 'paquete', 
                      color: pestanaActiva === 'internos' ? '#059669' : '#3b82f6' 
                    });
                    setShowServicioModal(true);
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-2.5 py-1.5 rounded-lg text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer transition"
                >
                  <Plus className="w-3 h-3 text-slate-600" /> Paquete
                </button>
              </div>
            </div>

            <div className="flex border-b border-slate-200 gap-4">
              <button
                type="button"
                onClick={() => { if (!pro) { setModalPro('Los servicios externos'); return; } setPestanaActiva('externos'); salirSeleccion(); }}
                className={`pb-2 text-[10px] font-bold uppercase border-b-2 cursor-pointer transition-colors ${
                  pestanaActiva === 'externos' 
                    ? 'border-sky-500 text-sky-600' 
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                Servicios Externos{!pro && ' 🔒'}
              </button>
              <button
                type="button"
                onClick={() => { setPestanaActiva('internos'); salirSeleccion(); }}
                className={`pb-2 text-[10px] font-bold uppercase border-b-2 cursor-pointer transition-colors ${
                  pestanaActiva === 'internos' 
                    ? 'border-emerald-500 text-emerald-600' 
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                Servicios Internos
              </button>
            </div>

            {/* Buscador para encontrar rápido el servicio */}
            <label className="relative block">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={buscarServicio} onChange={(e) => setBuscarServicio(e.target.value)} placeholder={`Buscar en ${pestanaActiva === 'internos' ? 'servicios internos' : 'servicios externos'}`}
                aria-label="Buscar servicio" className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl pl-8 pr-8 py-2 text-[16px] sm:text-xs outline-none transition" />
              {buscarServicio && <button type="button" onClick={() => setBuscarServicio('')} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"><X className="w-3 h-3" /></button>}
            </label>
            {pestanaActiva === 'internos' && serviciosFirebase.some((s) => s.duracion === 'interno' && s.grupo) && (
              <div className="flex flex-wrap gap-1.5">
                {GRUPOS_SERVICIO.filter((g) => serviciosFirebase.some((s) => s.duracion === 'interno' && s.grupo === g.id)).map((g) => (
                  <button key={g.id} type="button" onClick={() => setBuscarServicio(buscarServicio === `#${g.nombre}` ? '' : `#${g.nombre}`)}
                    className="text-[9px] font-bold px-2 py-1 rounded-full border cursor-pointer transition"
                    style={buscarServicio === `#${g.nombre}` ? { background: g.color, borderColor: g.color, color: '#fff' } : { background: `${g.color}14`, borderColor: `${g.color}55`, color: g.color }}>
                    {g.nombre}
                  </button>
                ))}
              </div>
            )}

            {serviciosVisibles.length > 0 && (() => {
              const idsVisibles = serviciosVisibles.map((x) => x.id);
              const todos = idsVisibles.every((id) => seleccionados.has(id));
              return modoSeleccion ? (
                <div className="sticky top-[4.5rem] z-20 flex items-center gap-2 rounded-2xl bg-slate-900 text-white px-2.5 py-2 shadow-lg">
                  <button type="button" onClick={() => setSeleccionados((sel) => { const n = new Set(sel); idsVisibles.forEach((id) => (todos ? n.delete(id) : n.add(id))); return n; })}
                    className="vk-presion flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center ring-1 ${todos ? 'bg-emerald-500 ring-emerald-500' : 'ring-white/60'}`}>{todos && <Check className="w-3 h-3" />}</span>
                    Todos ({idsVisibles.length})
                  </button>
                  <span className="flex-1 text-[11px] font-bold text-white/80 truncate">{seleccionados.size} {seleccionados.size === 1 ? 'elegido' : 'elegidos'}</span>
                  <button type="button" disabled={!seleccionados.size} onClick={() => setConfirmarBorradoMasivo(true)}
                    className="vk-presion flex items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer disabled:opacity-40">
                    <Trash2 className="w-3.5 h-3.5" /> Eliminar
                  </button>
                  <button type="button" onClick={salirSeleccion} aria-label="Cancelar selección" className="vk-presion w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setModoSeleccion(true)} className="vk-presion flex items-center gap-1.5 rounded-xl bg-white ring-1 ring-slate-200 px-3 py-1.5 text-[11px] font-extrabold text-slate-700 cursor-pointer">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Seleccionar para eliminar
                  </button>
                </div>
              );
            })()}

            {confirmarBorradoMasivo && (
              <div className="vk-capa fixed inset-0 z-[9999] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Eliminar servicios"
                onClick={(e) => e.target === e.currentTarget && !borrandoVarios && setConfirmarBorradoMasivo(false)}>
                <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-5">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center"><Trash2 className="w-6 h-6" /></div>
                  <h3 className="mt-3 text-lg font-black text-slate-900">¿Eliminar {seleccionados.size} {seleccionados.size === 1 ? 'servicio' : 'servicios'}?</h3>
                  <p className="mt-1 text-sm text-slate-500">Se borran de tus servicios {pestanaActiva === 'internos' ? 'internos' : 'externos'}. Esto no se puede deshacer; lo ya registrado en Finanzas no cambia.</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" disabled={borrandoVarios} onClick={() => setConfirmarBorradoMasivo(false)} className="flex-1 py-3 rounded-2xl bg-slate-100 font-bold text-slate-700 cursor-pointer">Volver</button>
                    <button type="button" disabled={borrandoVarios} onClick={eliminarSeleccionados} className="flex-1 py-3 rounded-2xl bg-rose-600 text-white font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                      {borrandoVarios ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Eliminar
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {serviciosVisibles.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200 p-6 rounded-2xl text-center text-slate-500 text-[10px]">
                  {buscarServicio ? `Ningún servicio coincide con «${buscarServicio.replace(/^#/, '')}».` : pestanaActiva === 'internos' 
                    ? 'No tienes servicios internos creados.' 
                    : 'No tienes servicios externos creados.'}
                </div>
              ) : (
                serviciosVisibles
                  .map(serv => {
                    const esPaquete = serv.categoria === 'paquete';
                    const esInterno = pestanaActiva === 'internos';
                    const colorServicio = serv.color || (esPaquete ? (esInterno ? '#059669' : '#3b82f6') : (esInterno ? '#10b981' : '#0ea5e9'));
                    const grupo = grupoServicio(serv.grupo);

                    const marcado = seleccionados.has(serv.id);
                    return (
                      <div key={serv.id} onClick={modoSeleccion ? () => alternarSeleccion(serv.id) : undefined} role={modoSeleccion ? 'checkbox' : undefined} aria-checked={modoSeleccion ? marcado : undefined}
                        className={`border p-3.5 rounded-2xl flex justify-between items-start shadow-xs gap-3 relative overflow-hidden transition-colors ${modoSeleccion ? 'cursor-pointer select-none' : ''} ${marcado ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200/80'}`}>
                        <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: colorServicio }} />
                        {modoSeleccion && (
                          <span className={`mt-0.5 ml-1 w-5 h-5 rounded-md shrink-0 flex items-center justify-center ring-2 ${marcado ? 'bg-rose-500 ring-rose-500 text-white' : 'bg-white ring-slate-300'}`}>{marcado && <Check className="w-3.5 h-3.5" />}</span>
                        )}
                        
                        <div className="flex items-start gap-2.5 pl-1">
                          <div 
                            className="w-3 h-3 rounded-full mt-1 shrink-0 border border-slate-300 shadow-xs" 
                            style={{ backgroundColor: colorServicio }} 
                            title={`Color: ${colorServicio}`}
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-[8px] px-2 py-0.5 rounded-lg font-bold uppercase border ${
                                esInterno 
                                  ? (esPaquete ? 'bg-teal-50 border-teal-200 text-teal-600' : 'bg-emerald-50 border-emerald-200 text-emerald-600')
                                  : (esPaquete ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-sky-50 border-sky-200 text-sky-600')
                              }`}>
                                {esPaquete ? 'Paquete' : 'Servicio'}
                              </span>
                              {grupo && <span className="text-[8px] px-2 py-0.5 rounded-lg font-bold uppercase border" style={{ background: `${grupo.color}14`, borderColor: `${grupo.color}55`, color: grupo.color }}>{grupo.nombre}</span>}
                              <p className="text-[11px] font-bold text-slate-800">{serv.nombre}</p>
                              {serv.recomendado && <span className="text-[8px] font-black text-amber-700 bg-amber-100 rounded-lg px-1.5 py-0.5">★ Recomendado</span>}
                              {precioBajo(serv, monedaDePais(barberData?.pais)) && <span className="text-[8px] font-black text-red-700 bg-red-50 border border-red-200 rounded-lg px-1.5 py-0.5">⚠ Corrige el precio</span>}
                              {pestanaActiva !== 'internos' && (
                                <span className="text-[8px] bg-slate-200/70 border border-slate-300 text-slate-600 px-2 py-0.5 rounded-lg font-bold">Duración: {serv.duracion}</span>
                              )}
                            </div>
                            {serv.descripcion && <p className="text-[9px] text-slate-500 leading-snug">{serv.descripcion}</p>}
                          </div>
                        </div>
                        <div className="text-right flex flex-col items-end gap-1 shrink-0">
                          <p className={`text-[11px] font-bold bg-gradient-to-r bg-clip-text text-transparent ${esInterno ? 'from-emerald-600 to-teal-600' : 'from-sky-600 to-blue-600'}`}>{/^\d+$/.test(String(serv.precio)) ? `$${Number(serv.precio).toLocaleString('es-CO')}` : serv.precio}</p>
                          <div className={`flex items-center gap-1 ${modoSeleccion ? 'hidden' : ''}`}>
                            <button 
                              type="button"
                              onClick={() => {
                                setServicioEditando(serv);
                                setFormServicio({ 
                                  nombre: serv.nombre, 
                                  descripcion: serv.descripcion || '', 
                                  precio: serv.precio, 
                                  duracion: pestanaActiva === 'internos' ? 'interno' : (serv.duracion || '45 min'),
                                  categoria: serv.categoria || 'servicio',
                                  color: serv.color || (serv.categoria === 'paquete' ? (esInterno ? '#059669' : '#3b82f6') : (esInterno ? '#10b981' : '#0ea5e9')),
                                  foto: serv.foto || '', recomendado: Boolean(serv.recomendado)
                                });
                                setShowServicioModal(true);
                              }}
                              className={`p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 cursor-pointer transition-colors shadow-xs ${
                                esInterno ? 'hover:bg-emerald-50 hover:text-emerald-600' : 'hover:bg-sky-50 hover:text-sky-600'
                              }`}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button 
                              type="button"
                              onClick={() => eliminarServicioFirestore(serv.id)}
                              className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 cursor-pointer transition-colors shadow-xs"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            {showServicioModal && (
              <div className="vk-capa fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 w-full max-w-sm space-y-4 shadow-2xl animate-in fade-in zoom-in-95 text-slate-800">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-xs font-black uppercase text-slate-900 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full inline-block ${pestanaActiva === 'internos' ? 'bg-emerald-500' : 'bg-sky-500'}`}></span>
                      {servicioEditando ? '✏️ EDITAR SERVICIO / PAQUETE' : '✨ NUEVO SERVICIO O PAQUETE'}
                    </h3>
                    <button 
                      type="button"
                      onClick={() => setShowServicioModal(false)} 
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer transition"
                    >
                      ✕
                    </button>
                  </div>

                  <form onSubmit={(e) => {
                    if (pestanaActiva === 'internos') {
                      e.preventDefault();
                    }
                    handleGuardarServicio(e);
                  }} className="space-y-3 text-[10px]">
                    
                    <div className="space-y-1">
                      <label className="font-bold text-slate-500 uppercase text-[9px]">Tipo</label>
                      <select 
                        value={formServicio.categoria} 
                        onChange={e => setFormServicio({...formServicio, categoria: e.target.value})}
                        className={`w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-800 outline-none font-medium uppercase ${
                          pestanaActiva === 'internos' ? 'focus:border-emerald-500' : 'focus:border-sky-500'
                        }`}
                      >
                        <option value="servicio">SERVICIO</option>
                        <option value="paquete">PAQUETE</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-500 uppercase text-[9px]">Nombre del Servicio / Paquete *</label>
                      <input 
                        type="text" 
                        required
                        placeholder="EJ: CORTE FADE + BARBA VIP" 
                        value={formServicio.nombre} 
                        onChange={e => setFormServicio({...formServicio, nombre: e.target.value.toUpperCase()})}
                        className={`w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-[11px] text-slate-800 outline-none uppercase ${
                          pestanaActiva === 'internos' ? 'focus:border-emerald-500' : 'focus:border-sky-500'
                        }`} 
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-500 uppercase text-[9px]">Descripción</label>
                      <textarea 
                        rows="2" 
                        placeholder="DETALLES DE LO QUE INCLUYE..." 
                        value={formServicio.descripcion} 
                        onChange={e => setFormServicio({...formServicio, descripcion: e.target.value.toUpperCase()})}
                        className={`w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-[11px] text-slate-800 outline-none resize-none uppercase ${
                          pestanaActiva === 'internos' ? 'focus:border-emerald-500' : 'focus:border-sky-500'
                        }`} 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-bold text-slate-500 uppercase text-[9px]">Color del Servicio</label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                          <input 
                            type="color" 
                            value={formServicio.color || (pestanaActiva === 'internos' ? '#10b981' : '#0ea5e9')} 
                            onChange={e => setFormServicio({...formServicio, color: e.target.value})}
                            className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer outline-none"
                          />
                          <span className="ml-2 text-xs font-mono uppercase text-slate-600">
                            {formServicio.color || (pestanaActiva === 'internos' ? '#10b981' : '#0ea5e9')}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                        {(pestanaActiva === 'internos' 
                          ? ['#10b981', '#34d399', '#059669', '#0d9488', '#14b8a6', '#22c55e', '#84cc16', '#6366f1', '#ec4899', '#64748b']
                          : ['#0ea5e9', '#38bdf8', '#3b82f6', '#6366f1', '#06b6d4', '#10b981', '#8b5cf6', '#ec4899', '#f43f5e', '#64748b']
                        ).map((colorHex) => (
                          <button
                            key={colorHex}
                            type="button"
                            onClick={() => setFormServicio({ ...formServicio, color: colorHex })}
                            className="w-5 h-5 rounded-full border border-slate-300 hover:scale-110 transition-transform cursor-pointer shadow-xs"
                            style={{ backgroundColor: colorHex }}
                            title={colorHex}
                          />
                        ))}
                      </div>
                    </div>

                    <div className={pestanaActiva === 'internos' ? "space-y-1" : "grid grid-cols-2 gap-2"}>
                      <div className="space-y-1">
                        <label className="font-bold text-slate-500 uppercase text-[9px]">Precio *</label>
                        <input 
                          type="text" 
                          required
                          placeholder="EJ: $45.000" 
                          value={formServicio.precio} 
                          onChange={e => setFormServicio({...formServicio, precio: e.target.value, errorPrecio: ''})}
                          className={`w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-[11px] text-slate-800 outline-none ${
                            pestanaActiva === 'internos' ? 'focus:border-emerald-500' : 'focus:border-sky-500'
                          }`} 
                        />
                      </div>
                      {pestanaActiva !== 'internos' && (
                        <div className="space-y-1">
                          <label className="font-bold text-slate-500 uppercase text-[9px]">Duración</label>
                          <input 
                            type="text" 
                            placeholder="EJ: 45 MIN" 
                            value={formServicio.duracion} 
                            onChange={e => setFormServicio({...formServicio, duracion: e.target.value.toUpperCase()})}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-[11px] text-slate-800 outline-none focus:border-sky-500 uppercase" 
                          />
                        </div>
                      )}
                    </div>

                    {formServicio.errorPrecio && <p className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{formServicio.errorPrecio}</p>}
                    {pestanaActiva !== 'internos' && (
                      <div className="flex items-center gap-2.5">
                        <label className="relative w-16 h-16 rounded-xl border-2 border-dashed border-sky-200 bg-sky-50/50 flex flex-col items-center justify-center text-[8px] font-bold text-sky-700 cursor-pointer overflow-hidden shrink-0">
                          {formServicio.foto ? <img src={formServicio.foto} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <>📷 Foto</>}
                          <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const foto = await comprimirFoto(f, 420, 0.62); setFormServicio((x) => ({ ...x, foto })); } }} />
                        </label>
                        <div className="space-y-1.5 min-w-0">
                          <p className="text-[9px] text-slate-500 leading-snug">Foto opcional para tu catálogo de reservas.{formServicio.foto && <button type="button" onClick={() => setFormServicio((x) => ({ ...x, foto: '' }))} className="ml-1 font-bold text-red-600 cursor-pointer">Quitar</button>}</p>
                          <button type="button" onClick={() => setFormServicio((x) => ({ ...x, recomendado: !x.recomendado }))} className={`text-[10px] font-black rounded-lg px-2.5 py-1.5 cursor-pointer ${formServicio.recomendado ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
                            {formServicio.recomendado ? '★ Recomendado: sale primero' : '☆ Marcar como recomendado'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2 pt-3 border-t border-slate-100">
                      <button 
                        type="button" 
                        onClick={() => setShowServicioModal(false)}
                        className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 rounded-xl text-[10px] transition-colors cursor-pointer border border-slate-200 uppercase"
                      >
                        Cancelar
                      </button>
                      <button 
                        type="submit" 
                        onClick={() => {
                          if (pestanaActiva === 'internos') {
                            setFormServicio(prev => ({ ...prev, duracion: 'interno' }));
                          }
                        }}
                        className={`flex-1 font-black py-2 rounded-xl text-[10px] uppercase transition-all cursor-pointer shadow-md ${
                          pestanaActiva === 'internos'
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-emerald-500/20'
                            : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white shadow-sky-500/20'
                        }`}
                      >
                        Guardar
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'clientes' && authUser?.uid && <ClientesProfesional uid={authUser.uid} abrir={clienteAbrir} onAbierto={() => setClienteAbrir(null)} />}

        {activeTab === 'ranking' && <RankingProfesionales miId={authUser?.uid} />}

        <CapaNivel estado={estadoNivel} tipo="profesional" moneda={resumenInicio?.moneda || 'COP'} />
        {activeTab === 'socios' && jefe && <OficinaSocios />}

        {activeTab === 'comunidad' && (
          <Comunidad />
        )}

        {activeTab === 'inicio' && (
          <InicioProfesional
            barbero={barberData} nombre={nombre} foto={foto} ciudad={ciudad} especialidad={especialidad}
            pro={pro} diasPro={estadoPro?.dias || 0} calificacion={calificacionPerfil} resumen={resumenInicio} miEstablecimiento={miEstablecimiento}
            pendientesDomicilio={pendientesDomicilio} modalidad={barberData?.modalidadTrabajo || ''} jefe={jefe} embajador={embajador} miId={authUser?.uid}
            estadoNivel={estadoNivel}
            onAviso={(m) => { setSuccessMsg(m); setTimeout(() => setSuccessMsg(''), 3500); }}
            onIr={irSeccion} onEditarPerfil={() => irSeccion('perfil')} onVerPro={() => setVerPro(true)}
            onVerCliente={(ref) => { setClienteAbrir(ref); irSeccion('clientes'); }}
            onCopiarLink={() => { navigator.clipboard?.writeText(linkReserva); setSuccessMsg('¡Tu link de reservas quedó copiado!'); setTimeout(() => setSuccessMsg(''), 3000); }}
          />
        )}

        {/* Finanzas y Agenda quedan montadas para que Inicio tenga el resumen al día. */}
        {authUser ? (
          <div hidden={activeTab !== 'facturacion'}>
            <WalletConAgenda uid={authUser.uid} barbero={barberData} pro={pro} onPro={setModalPro} onVerPro={() => setVerPro(true)} pestana={pestanaFin} sub={subAgenda} onPestana={setPestanaFin} onSub={setSubAgenda} pendientes={pendientesDomicilio} sinPestanas>
              <Wallet setPestanaActiva={setPestanaActiva} setActiveTab={setActiveTab} pro={pro} onVerPro={() => setVerPro(true)} modalidad={barberData?.modalidadTrabajo || ''} onResumen={setResumenInicio}/>
            </WalletConAgenda>
          </div>
        ) : activeTab === 'facturacion' && (
          <Wallet setPestanaActiva={setPestanaActiva} setActiveTab={setActiveTab}/>
        )}

        {/* Domicilios queda montado aunque se vea otra pestaña, para avisar de solicitudes nuevas. */}
        <div className={activeTab === 'facturacion' && pestanaFin === 'agenda' && subAgenda === 'domicilios' ? 'mt-3' : 'hidden'}>
          {pro ? <><ProducidoDomicilio /><CalendarioProfesionales onPendientesChange={setPendientesDomicilio} onIrAAgenda={irAAgenda} /></>
            : <BloqueoPro Icono={Bike} titulo="Recibe clientes a domicilio" texto="Publica tus horas libres, aparece en VISARKA y recibe solicitudes de servicio a domicilio." onIr={() => setVerPro(true)} />}
        </div>

        {activeTab === 'estadisticas' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs"><p className="text-[9px] font-bold text-slate-400 uppercase">Calificación</p><p className="text-2xl font-black text-indigo-600 mt-1">4.9 ★</p></div>
            <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs"><p className="text-[9px] font-bold text-slate-400 uppercase">Ingresos Semana</p><p className="text-xl font-black text-fuchsia-600 mt-1">$680.000</p></div>
          </div>
        )}

        {activeTab === 'perfil' && (
          <div className="space-y-4 pb-2">
            {barberData && (() => {
              const faltan = faltantesBarbero(barberData);
              return (
                <p className={`text-xs font-semibold rounded-2xl px-3.5 py-2.5 ${faltan.length ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'}`}>
                  {faltan.length
                    ? `Para salir en la página principal de VISARKA completa: ${faltan.join(', ')}. También necesitas VISARKA Pro y horas libres para domicilio.`
                    : pro ? '✓ Perfil completo. Sales en la página principal mientras tengas horas libres para domicilio en tu agenda.'
                      : '✓ Perfil completo. Activa VISARKA Pro para salir en la página principal y recibir domicilios.'}
                </p>
              );
            })()}
            {/* Portada del perfil */}
            <section className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] overflow-hidden shadow-sm">
              <div className="bg-vk-intenso h-28 relative overflow-hidden">
                <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10" />
                <div className="absolute left-1/3 -bottom-16 w-40 h-40 rounded-full bg-cyan-300/15" />
                <span className="absolute right-4 top-4 flex items-center gap-1.5 bg-white/15 ring-1 ring-white/25 text-white text-[11px] font-extrabold tracking-widest px-2.5 py-1 rounded-full">
                  <img src="https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png" alt="" className="w-4 h-4 object-contain bg-white rounded" /> VISARKA
                </span>
              </div>
              <div className="px-5 pb-5 -mt-14 relative">
                <div className="flex items-end justify-between gap-3">
                  <span className="w-28 h-28 rounded-[2rem] overflow-hidden ring-4 ring-white shadow-xl bg-vk text-white text-3xl font-black flex items-center justify-center shrink-0">
                    {perfilCargando && !barberData ? <span className="vk-esqueleto w-full h-full" /> : foto ? <img src={foto} alt={nombre} className="w-full h-full object-cover" /> : (nombre || 'P').split(' ').slice(0, 2).map(t => t[0]).join('').toUpperCase()}
                  </span>
                  <div className="flex gap-2 pb-1">
                    <button onClick={() => setModalHorarioSemanalAbierto(true)} className="vk-presion bg-slate-100 hover:bg-slate-200 text-slate-800 px-3.5 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 cursor-pointer">🕒 Horarios</button>
                    <button onClick={() => setIsModalOpen(true)} className="vk-presion bg-vk text-white shadow-md shadow-sky-500/25 px-3.5 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 cursor-pointer"><Edit3 className="w-3.5 h-3.5" /> Editar</button>
                  </div>
                </div>
                {perfilCargando && !barberData ? (
                  <div className="mt-3 space-y-2"><div className="vk-esqueleto h-6 w-48" /><div className="vk-esqueleto h-4 w-32" /></div>
                ) : (
                  <>
                    <h1 className="text-2xl font-black text-slate-900 mt-3 leading-tight">{nombre || 'Tu nombre'}</h1>
                    <p className="text-sm text-slate-500 font-semibold">{especialidad || 'Profesional'} · {ciudad || 'Bogotá'}</p>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-xs font-extrabold px-2.5 py-1 rounded-full">⭐ {calificacionPerfil ? `${calificacionPerfil.promedio.toFixed(1)} (${calificacionPerfil.total})` : 'Sin calificaciones'}</span>
                      {experiencia && <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-xs font-extrabold px-2.5 py-1 rounded-full">🎓 {experiencia}</span>}
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-xs font-extrabold px-2.5 py-1 rounded-full">💼 {porcentaje !== '' && porcentaje !== null && porcentaje !== undefined ? `${porcentaje}%` : '0%'} comisión</span>
                    </div>
                    {descripcion
                      ? <p className="text-sm text-slate-600 mt-3 leading-relaxed">{descripcion}</p>
                      : <button type="button" onClick={() => setIsModalOpen(true)} className="mt-3 text-sm font-bold text-rose-600 cursor-pointer">⚠️ Agrega una descripción para tus clientes</button>}
                  </>
                )}
              </div>
            </section>

            {authUser?.uid && <HojaEnPanel db={db} uid={authUser.uid} perfil={barberData || {}} />}

            {/* Link de reservas */}
            <section className="bg-vk-suave ring-1 ring-sky-200 rounded-3xl p-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-2xl bg-vk text-white flex items-center justify-center shrink-0"><Share2 className="w-5 h-5" /></span>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-slate-900">Tu link de reservas</h3>
                  <p className="text-xs text-slate-600">Compártelo y tus clientes agendan contigo directo.</p>
                </div>
              </div>
              {!pro && <button type="button" onClick={() => setVerPro(true)} className="mt-3 w-full text-left text-xs font-bold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl px-3 py-2 cursor-pointer">🔒 Tu link de reservas funciona con VISARKA Pro. Toca para activarlo.</button>}
              <div className="flex items-center gap-2 bg-white ring-1 ring-sky-200 rounded-2xl p-1.5 pl-3 mt-3">
                <input type="text" readOnly value={linkReserva} aria-label="Link de reservas" className="w-full bg-transparent text-xs text-slate-700 outline-none truncate" />
                <button onClick={() => { navigator.clipboard.writeText(linkReserva); setSuccessMsg('¡Enlace copiado al portapapeles!'); setTimeout(() => setSuccessMsg(''), 3000); }} className="vk-presion bg-vk text-white px-3 py-2 rounded-xl cursor-pointer shrink-0 text-xs font-bold flex items-center gap-1.5"><Copy className="w-3.5 h-3.5" /> Copiar</button>
                {typeof navigator !== 'undefined' && navigator.share && (
                  <button onClick={() => navigator.share({ title: 'Agenda conmigo en VISARKA', url: linkReserva }).catch(() => {})} aria-label="Compartir" className="vk-presion bg-slate-900 text-white p-2 rounded-xl cursor-pointer shrink-0"><Share2 className="w-3.5 h-3.5" /></button>
                )}
              </div>
            </section>

            {/* Datos del perfil */}
            <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
              <h3 className="text-sm font-black text-slate-900 px-4 pt-4 pb-2">Información profesional</h3>
              <div className="divide-y divide-slate-100">
                {[
                  ['📞', 'Teléfono / WhatsApp', telefono],
                  ['✉️', 'Correo', correoPerfil],
                  ['📍', 'Ciudad', ciudad],
                  ['✂️', 'Especialidad', especialidad],
                  ['🎓', 'Experiencia', experiencia],
                ].map(([icono, etiqueta, valor]) => {
                  const cargandoFila = perfilCargando && !barberData;
                  const esCorreo = etiqueta === 'Correo' && Boolean(authUser?.email);
                  const esTel = etiqueta === 'Teléfono / WhatsApp' && Boolean(valor);
                  const verificado = esCorreo ? Boolean(authUser.emailVerified || correoOk || barberData?.correoVerificado)
                    : esTel ? Boolean(telVerificado || authUser?.phoneNumber || barberData?.telefonoVerificado) : null;
                  const alerta = !cargandoFila && (!valor || verificado === false);
                  return (
                    <div key={etiqueta} className="flex items-center gap-2 pr-3 hover:bg-slate-50">
                      <button type="button" onClick={() => setIsModalOpen(true)} className="flex-1 min-w-0 pl-4 py-3 flex items-center gap-3 text-left cursor-pointer">
                        <span className="w-9 h-9 rounded-xl bg-slate-50 ring-1 ring-slate-200 flex items-center justify-center shrink-0">{icono}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[11px] font-bold text-slate-400">{etiqueta}</span>
                          {cargandoFila
                            ? <span className="vk-esqueleto block h-4 w-32 mt-1" />
                            : valor
                              ? <span className="block text-sm font-semibold text-slate-900 truncate">{valor}</span>
                              : <span className="block text-sm font-semibold text-rose-600">Falta completar</span>}
                          {verificado !== null && !cargandoFila && (verificado
                            ? <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 px-2 py-0.5 text-[10px] font-extrabold"><CheckCircle2 size={12} /> Verificado</span>
                            : <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200 px-2 py-0.5 text-[10px] font-extrabold"><AlertTriangle size={12} /> No verificado</span>)}
                        </span>
                      </button>
                      {esTel && verificado === false && !cargandoFila && (
                        <button type="button" onClick={() => setVerificarTel(true)} className="vk-presion shrink-0 h-8 px-3 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer">Verificar</button>
                      )}
                      {alerta
                        ? <AlertTriangle aria-label={valor ? 'Sin verificar' : 'Falta completar'} className={`w-5 h-5 shrink-0 ${valor ? 'text-amber-500' : 'text-rose-500'}`} />
                        : <ArrowRight className="w-4 h-4 text-slate-300 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </section>
            {verificarTel && authUser?.uid && createPortal(
              <VerificarCelular telefono={telefono} pais={barberData?.pais} onCerrar={() => setVerificarTel(false)}
                onListo={() => { setVerificarTel(false); setTelVerificado(true); setSuccessMsg('Celular verificado ✓'); setTimeout(() => setSuccessMsg(''), 3000); }} />,
              document.body,
            )}

            {barberData && (() => {
              const metodos = (barberData.metodosPago || []).filter((m) => m?.tipo && String(m.dato || '').trim());
              return (
                <section className={`rounded-3xl p-4 ring-1 ${metodos.length ? 'bg-white ring-slate-200/80 shadow-sm' : 'bg-amber-50 ring-amber-200'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Landmark className="w-4 h-4 text-blue-600" /> Métodos de pago</h3>
                    <button type="button" onClick={() => setMetodosPro(true)} className="text-xs font-bold text-blue-700 cursor-pointer">{metodos.length ? 'Editar' : 'Agregar'}</button>
                  </div>
                  {metodos.length
                    ? <div className="flex flex-wrap gap-1.5 mt-2.5">{metodos.map((m, i) => <span key={i} className="bg-slate-50 ring-1 ring-slate-200 text-slate-700 px-3 py-1 rounded-full font-bold text-xs">{metodoDe(barberData.pais, m.tipo)?.nombre || m.tipo} · {String(m.dato).slice(-4).padStart(String(m.dato).length > 4 ? 8 : 0, '•')}</span>)}</div>
                    : <p className="text-sm text-amber-800 font-semibold mt-1">Agrega dónde te pagan tus clientes. Es un requisito del check azul.</p>}
                </section>
              );
            })()}
            {metodosPro && authUser?.uid && <MetodosPagoPro uid={authUser.uid} perfil={barberData || {}} onCerrar={() => setMetodosPro(false)} onAviso={(m) => { setSuccessMsg(m); setTimeout(() => setSuccessMsg(''), 3000); }} />}

            <section className={`rounded-3xl p-4 ring-1 ${!zonasTrabajo || zonasTrabajo.length === 0 ? 'bg-rose-50 ring-rose-200' : 'bg-white ring-slate-200/80 shadow-sm'}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900">Zonas donde trabajas</h3>
                <button type="button" onClick={() => setIsModalOpen(true)} className="text-xs font-bold text-blue-700 cursor-pointer">Editar</button>
              </div>
              {(!zonasTrabajo || zonasTrabajo.length === 0) ? (
                <p className="text-sm text-rose-600 font-semibold mt-1">⚠️ Elige al menos una zona para recibir domicilios.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {zonasTrabajo.map(z => <span key={z} className="bg-vk-suave ring-1 ring-sky-200 text-blue-800 px-3 py-1 rounded-full font-bold text-xs">📍 {z}</span>)}
                </div>
              )}
            </section>

            {modalHorarioSemanalAbierto && (
              <div className="vk-capa fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-xs font-black text-slate-900 uppercase">🕒 Horario Semanal</h3>
                    <button onClick={() => setModalHorarioSemanalAbierto(false)} className="text-slate-400 font-bold cursor-pointer">✕</button>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1 text-[10px]">
                    {['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'].map((diaKey) => {
                      const configDia = horarioSemanal[diaKey] || { abierto: true, apertura: '8:00 a. m.', cierre: '7:00 p. m.' };
                      return (
                        <div key={diaKey} className="flex items-center justify-between bg-slate-50 p-2 rounded-xl border border-slate-200 gap-2">
                          <div className="flex items-center gap-2 shrink-0 w-24">
                            <input 
                              type="checkbox" 
                              checked={configDia.abierto} 
                              onChange={(e) => setHorarioSemanal({ ...horarioSemanal, [diaKey]: { ...configDia, abierto: e.target.checked } })}
                              className="rounded text-indigo-600 cursor-pointer"
                            />
                            <span className="capitalize font-bold text-slate-700">{diaKey}</span>
                          </div>

                          {configDia.abierto ? (
                            <div className="flex items-center gap-1 flex-1 justify-end">
                              <select 
                                value={configDia.apertura}
                                onChange={(e) => setHorarioSemanal({ ...horarioSemanal, [diaKey]: { ...configDia, apertura: e.target.value } })}
                                className="bg-white border border-slate-200 rounded-lg p-1 text-[9px] font-medium text-slate-800"
                              >
                                {horasCalendario.map((h, i) => <option key={i} value={h.label}>{h.label}</option>)}
                              </select>
                              <span className="text-slate-400">a</span>
                              <select 
                                value={configDia.cierre}
                                onChange={(e) => setHorarioSemanal({ ...horarioSemanal, [diaKey]: { ...configDia, cierre: e.target.value } })}
                                className="bg-white border border-slate-200 rounded-lg p-1 text-[9px] font-medium text-slate-800"
                              >
                                {horasCalendario.map((h, i) => <option key={i} value={h.label}>{h.label}</option>)}
                              </select>
                            </div>
                          ) : (
                            <span className="text-red-500 font-bold italic pr-2">Cerrado</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button onClick={() => setModalHorarioSemanalAbierto(false)} className="flex-1 bg-slate-100 text-slate-600 font-bold py-2 rounded-xl text-[10px]">Cancelar</button>
                    <button 
                      onClick={async () => {
                        try {
                          await updateDoc(doc(db, 'profesionales', authUser.uid), { horarioSemanal });
                          setSuccessMsg('¡Horario semanal actualizado correctamente!');
                          setModalHorarioSemanalAbierto(false);
                          setTimeout(() => setSuccessMsg(''), 3000);
                        } catch (err) {
                          setErrorMsg('Error al guardar el horario.');
                        }
                      }}
                      className="flex-1 bg-vk vk-presion text-white shadow-md shadow-sky-500/25 font-bold py-2 rounded-xl text-[10px] uppercase shadow-xs"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              </div>
            )}

            <EditarPerfil
              abierto={isModalOpen}
              valores={{ nombre, descripcion, foto, telefono, correoPerfil, zonasTrabajo, experiencia, ciudad, pais, estado: estadoGeo, especialidad, porcentaje, modalidadTrabajo }}
              cambiar={(campo, valor) => campo === 'ubicacion' ? (setPais(valor.pais), setEstadoGeo(valor.estado || ''), setCiudad(valor.ciudad || '')) : ({ nombre: setNombre, descripcion: setDescripcion, telefono: setTelefono, zonasTrabajo: setZonasTrabajo, experiencia: setExperiencia, ciudad: setCiudad, especialidad: setEspecialidad, porcentaje: setPorcentaje, modalidadTrabajo: setModalidadTrabajo })[campo]?.(valor)}
              onFoto={handleFileChange}
              guardando={loading}
              onCerrar={() => setIsModalOpen(false)}
              onGuardar={async (e) => {
                e.preventDefault();
                if (!authUser?.uid) return;
                setLoading(true);
                try {
                  await updateDoc(doc(db, 'profesionales', authUser.uid), {
                    nombre: nombre ?? '',
                    descripcion: descripcion ?? '',
                    foto: foto ?? '',
                    telefono: telefono ?? '',
                    correo: correoPerfil ?? '',
                    zonasTrabajo: Array.isArray(zonasTrabajo) ? zonasTrabajo : [],
                    experiencia: experiencia ?? '',
                    ciudad: ciudad ?? '',
                    pais: pais || 'Colombia',
                    estado: estadoGeo || '',
                    moneda: monedaDePais(pais),
                    especialidad: especialidad ?? '',
                    ...(modalidadValida(modalidadTrabajo) ? { modalidadTrabajo } : {}),
                    porcentaje: porcentaje !== '' && porcentaje !== undefined ? Number(porcentaje) : 0
                  });
                  setSuccessMsg('¡Perfil actualizado con éxito!');
                  setIsModalOpen(false);
                  setTimeout(() => setSuccessMsg(''), 3000);
                } catch (err) {
                  console.error('Error al actualizar perfil:', err);
                } finally {
                  setLoading(false);
                }
              }}
            />
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/70 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-40 shadow-[0_-4px_24px_rgba(15,23,42,0.07)] font-sans" aria-label="Navegación principal">
        <div className="max-w-lg md:max-w-xl mx-auto grid grid-cols-5">
          {[
            ['inicio', 'Inicio', Home, 0],
            ['finanzas', 'Finanzas', IconoWallet, 0],
            ['domicilios', 'Domicilios', Bike, pendientesDomicilio],
            ['agenda', 'Agenda', CalendarDays, 0],
            ['perfil', 'Perfil', User, 0],
          ].map(([id, etiqueta, Icono, contador]) => {
            const activa = seccion === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => irSeccion(id)}
                aria-current={activa ? 'page' : undefined}
                className={`vk-presion relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl cursor-pointer ${activa ? 'text-blue-700' : 'text-slate-400 hover:text-slate-700'}`}
              >
                <span className={`flex items-center justify-center w-12 h-8 rounded-full transition-all duration-300 ${activa ? 'bg-vk text-white shadow-md shadow-sky-500/30' : ''}`}>
                  <Icono className="w-[18px] h-[18px]" />
                </span>
                <span className={`text-[10.5px] sm:text-[11px] ${activa ? 'font-extrabold' : 'font-semibold'}`}>{etiqueta}</span>
                {contador > 0 && (
                  <span className="absolute top-0.5 left-1/2 ml-2 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">{contador}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {citaSeleccionada && (() => {
        const estadoActual = (citaSeleccionada.estado || '').toLowerCase();
        const esFinalizada = estadoActual === 'finalizada' || estadoActual === 'finalizado';
        const esCancelada = estadoActual === 'cancelada' || estadoActual === 'cancelado';
        // Las citas que agenda la barbería solo las modifica la barbería.
        const deBarberia = citaSeleccionada.origen === 'barberia';

        const calcularTotalDinamico = () => {
          let suma = 0;
          serviciosModalCita.forEach(s => {
            if (s.precioNum) {
              suma += Number(s.precioNum);
            } else if (s.precio) {
              const num = parseInt(s.precio.toString().replace(/[^0-9]/g, ''), 10);
              if (!isNaN(num)) suma += num;
            }
          });
          return suma > 0 ? fmtDinero(suma) : (citaSeleccionada.precioTotal || '$0');
        };

        return (
          <div className="vk-capa fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 w-full max-w-md space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-xs font-black uppercase text-slate-900">
                    {citaSeleccionada.esBloqueo ? '🚫 Gestionar Horario No Disponible' : esFinalizada ? '📋 Detalle de Cita Finalizada' : esCancelada ? '❌ Detalle de Cita Cancelada' : 'Gestionar Cita / Servicio'}
                  </h3>
                  <p className="text-[9px] text-indigo-600 font-bold">{citaSeleccionada.esBloqueo ? citaSeleccionada.motivo : 'Actualización de servicios y agenda'}</p>
                </div>
                <button onClick={() => setCitaSeleccionada(null)} className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer">✕</button>
              </div>

              <div className="space-y-3 text-[10px]">
                {citaSeleccionada.esBloqueo ? (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="font-bold text-slate-700 uppercase text-[9px] block mb-1">Motivo del Bloqueo:</label>
                      <input 
                        type="text" 
                        value={nuevoMotivoBloqueo} 
                        onChange={e => setNuevoMotivoBloqueo(e.target.value)} 
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium" 
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 uppercase text-[9px] block mb-1">Fecha del Bloqueo:</label>
                      <input 
                        type="date" 
                        value={nuevaFechaCita} 
                        onChange={e => setNuevaFechaCita(e.target.value)} 
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium" 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="font-bold text-slate-700 uppercase text-[9px] block mb-1">Hora Inicio:</label>
                        <select 
                          value={nuevaHoraCita} 
                          onChange={e => setNuevaHoraCita(e.target.value)} 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium text-[10px]"
                        >
                          {horasCalendario.map((h, i) => (
                            <option key={i} value={h.label}>{h.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 uppercase text-[9px] block mb-1">Hora Fin:</label>
                        <select 
                          value={nuevaHoraFinCita} 
                          onChange={e => setNuevaHoraFinCita(e.target.value)} 
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium text-[10px]"
                        >
                          {horasCalendario.map((h, i) => (
                            <option key={i} value={h.label}>{h.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl space-y-1">
                      <p><strong className="text-slate-500">Cliente:</strong> <span className="text-slate-900 font-bold">{citaSeleccionada.clienteNombre || citaSeleccionada.cliente}</span></p>
                      {deBarberia ? (
                        (citaSeleccionada.clienteTelefonoOculto || citaSeleccionada.clienteTelefono) && <p><strong className="text-slate-500">Teléfono:</strong> <span className="text-slate-900">{citaSeleccionada.clienteTelefonoOculto || ocultarTelefono(citaSeleccionada.clienteTelefono)}</span></p>
                      ) : citaSeleccionada.clienteTelefono && <p><strong className="text-slate-500">Teléfono:</strong> <span className="text-slate-900">{citaSeleccionada.clienteTelefono}</span></p>}
                      {deBarberia && <p className="text-violet-700 font-bold">💈 Cita de {citaSeleccionada.establecimientoNombre || 'la barbería'}: gestiónala desde Finanzas › Agenda.</p>}
                      <p><strong className="text-slate-500">Dirección:</strong> <span className="text-slate-900">{citaSeleccionada.direccion || 'No especificada'}</span></p>
                      <p><strong className="text-slate-500">Estado:</strong> <span className={`uppercase font-bold ${esCancelada ? 'text-rose-600' : esFinalizada ? 'text-slate-500' : 'text-emerald-600'}`}>{citaSeleccionada.estado}</span></p>
                    </div>

                    {!esFinalizada && !esCancelada && !deBarberia && (
                      <div className="space-y-2.5 pt-1 border-t border-slate-100">
                        <label className="font-bold text-slate-700 uppercase text-[9px] block">Servicios Seleccionados:</label>
                        
                        <div className="flex flex-wrap gap-1.5 min-h-[32px] p-2 bg-slate-50 border border-slate-200 rounded-xl">
                          {serviciosModalCita.length === 0 ? (
                            <span className="text-slate-400 italic">No hay servicios seleccionados.</span>
                          ) : (
                            serviciosModalCita.map((s, idx) => (
                              <span key={idx} className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-950 px-2 py-1 rounded-lg font-bold text-[9px] shadow-xs">
                                <span>{s.nombre || s.name}</span>
                                <span className="text-indigo-600 font-normal">({s.precio})</span>
                                <button 
                                  type="button" 
                                  onClick={() => {
                                    setServiciosModalCita(prev => prev.filter((_, i) => i !== idx));
                                  }}
                                  className="text-slate-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </span>
                            ))
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <select 
                            id="select-agregar-servicio"
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium text-[10px]"
                          >
                            <option value="">-- Añadir otro servicio --</option>
                            {serviciosDisponiblesParaElegir.map((serv) => (
                              <option key={serv.id} value={serv.id}>{serv.nombre} - {serv.precio}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const selectEl = document.getElementById('select-agregar-servicio');
                              const servId = selectEl.value;
                              if (!servId) return;
                              const servEncontrado = serviciosDisponiblesParaElegir.find(s => s.id === servId);
                              if (servEncontrado) {
                                setServiciosModalCita(prev => [...prev, {
                                  nombre: servEncontrado.nombre,
                                  precio: servEncontrado.precio,
                                  precioNum: servEncontrado.precioNum || parseInt((servEncontrado.precio || '').replace(/[^0-9]/g, ''), 10) || 0
                                }]);
                                selectEl.value = '';
                              }
                            }}
                            className="bg-vk vk-presion hover:opacity-95 text-white shadow-md shadow-sky-500/25 font-bold px-3 py-2 rounded-xl text-[10px] uppercase cursor-pointer shadow-xs transition"
                          >
                            Añadir
                          </button>
                        </div>

                        <div className="flex justify-between items-center bg-indigo-50/60 border border-indigo-100 p-2.5 rounded-xl font-bold">
                          <span className="text-slate-600 uppercase text-[9px]">Total Actualizado:</span>
                          <span className="text-indigo-600 text-[11px]">{calcularTotalDinamico()}</span>
                        </div>
                      </div>
                    )}

                    {!esFinalizada && !esCancelada && !deBarberia && (
                      <div className="space-y-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
                        <div>
                          <label className="font-bold text-slate-700 uppercase text-[9px] block mb-1">Reprogramar Fecha:</label>
                          <input 
                            type="date" 
                            value={nuevaFechaCita} 
                            onChange={e => setNuevaFechaCita(e.target.value)} 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium" 
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 uppercase text-[9px] block mb-1">Reprogramar Hora:</label>
                          <select 
                            value={nuevaHoraCita} 
                            onChange={e => setNuevaHoraCita(e.target.value)} 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-900 outline-none focus:border-indigo-600 font-medium text-[10px]"
                          >
                            <option value={nuevaHoraCita}>{nuevaHoraCita} (Actual)</option>
                            {horasCalendario.map((h, i) => (
                              <option key={i} value={h.label}>{h.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 mt-2 border-t border-slate-100">
                {citaSeleccionada.esBloqueo ? (
                  <div className="flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm('¿Estás seguro de eliminar este bloqueo?')) {
                          try {
                            await deleteDoc(doc(db, 'bloqueos', citaSeleccionada.id));
                            setSuccessMsg('Bloqueo eliminado correctamente');
                            setCitaSeleccionada(null);
                            setTimeout(() => setSuccessMsg(''), 3000);
                          } catch (err) {
                            console.error(err);
                            setErrorMsg('Error al eliminar el bloqueo');
                            setTimeout(() => setErrorMsg(''), 3000);
                          }
                        }
                      }}
                      className="flex-1 px-3 py-2 rounded-xl text-[10px] font-bold bg-rose-100 text-rose-700 hover:bg-rose-200 border border-rose-300 transition-all cursor-pointer shadow-sm active:scale-95 flex items-center justify-center gap-1"
                    >
                      🗑️ Eliminar
                    </button>
                    <button 
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        try {
                          setLoading(true);

                          const minInicio = horaAMinutos(nuevaHoraCita);
                          const minFin = horaAMinutos(nuevaHoraFinCita);
                          let duracionTotal = minFin - minInicio;
                          if (duracionTotal <= 0) duracionTotal += 1440;

                          const payloadBloqueo = {
                            barberoId: authUser.uid,
                            motivo: nuevoMotivoBloqueo || 'No disponible',
                            fechaStr: nuevaFechaCita,
                            fecha: nuevaFechaCita,
                            horaInicio: nuevaHoraCita,
                            hora: nuevaHoraCita,
                            horaFin: nuevaHoraFinCita,
                            duracionTotal,
                            esBloqueo: true,
                            creadoEn: new Date().toISOString()
                          };

                          if (citaSeleccionada?.id) {
                            await updateDoc(doc(db, "bloqueos", citaSeleccionada.id), payloadBloqueo);
                            setSuccessMsg('¡Bloqueo actualizado con éxito!');
                          } else {
                            await addDoc(collection(db, "bloqueos"), payloadBloqueo);
                            setSuccessMsg('¡Bloqueo guardado con éxito!');
                          }

                          setModalBloqueoAbierto(false);
                          setCitaSeleccionada(null);
                          setTimeout(() => setSuccessMsg(''), 3000);
                        } catch (error) {
                          console.error("Error al guardar el bloqueo:", error);
                          setErrorMsg('Ocurrió un error al guardar el bloqueo.');
                        } finally {
                          setLoading(false);
                        }
                      }}
                      disabled={loading}
                      className="flex-1 bg-vk vk-presion hover:opacity-95 text-white font-bold py-2.5 rounded-xl text-[10px] uppercase shadow-xs flex items-center justify-center gap-1 cursor-pointer transition"
                    >
                      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (citaSeleccionada?.id ? '✓ GUARDAR CAMBIOS' : '✓ GUARDAR')}
                    </button>
                  </div>
                ) : (esFinalizada || deBarberia) ? (
                  <button
                    type="button"
                    onClick={() => setCitaSeleccionada(null)}
                    className="w-full px-4 py-2 rounded-xl text-[10px] font-black uppercase bg-slate-800 text-white hover:bg-slate-900 border border-slate-700 transition-all cursor-pointer shadow-md active:scale-95"
                  >
                    Cerrar Detalle
                  </button>
                ) : esCancelada ? (
                  <div className="flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => setCitaSeleccionada(null)}
                      className="flex-1 px-3 py-2 rounded-xl text-[10px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-300 transition-all cursor-pointer"
                    >
                      Cerrar
                    </button>
                    <button
                      type="button"
                      onClick={() => actualizarCitaFirestore('confirmada')}
                      disabled={modalLoading}
                      className="flex-1 px-3 py-2 rounded-xl text-[10px] font-black uppercase bg-emerald-600 text-white hover:bg-emerald-700 border border-emerald-800 transition-all cursor-pointer shadow-md flex items-center justify-center gap-1"
                    >
                      {modalLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <>✨ Activar Cita</>}
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => actualizarCitaFirestore('cancelada')}
                      disabled={modalLoading}
                      className="px-3 py-2 rounded-xl text-[10px] font-bold bg-rose-600 text-white hover:bg-rose-700 border border-rose-800 transition-all cursor-pointer shadow-sm active:scale-95 flex items-center gap-1"
                    >
                      ❌ Cancelar
                    </button>

                    <button
                      type="button"
                      onClick={() => actualizarCitaFirestore('finalizada')}
                      disabled={modalLoading}
                      className="px-3 py-2 rounded-xl text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 border border-emerald-800 transition-all cursor-pointer shadow-md active:scale-95 flex items-center gap-1"
                    >
                      ✅ Finalizar
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        if (!citaSeleccionada) return;
                        setModalLoading(true);
                        try {
                          const citaRef = doc(db, 'citas', citaSeleccionada.id);
                          const nombresServicios = serviciosModalCita.map(s => s.nombre || s.name).join(', ');
                          const totalCalculado = calcularTotalDinamico();
                          
                          const payloadCitaActualizada = {
                            fecha: nuevaFechaCita,
                            fechaStr: nuevaFechaCita,
                            hora: nuevaHoraCita,
                            servicios: serviciosModalCita,
                            serviciosArray: serviciosModalCita,
                            servicio: nombresServicios || 'Servicio General',
                            precioTotal: totalCalculado,
                            precio: serviciosModalCita.reduce((acc, sv) => acc + (Number(sv.precioNum) || parseInt(String(sv.precio ?? '').replace(/[^0-9]/g, ''), 10) || 0), 0),
                            monto: totalCalculado
                          };

                          await updateDoc(citaRef, payloadCitaActualizada);
                          
                          setCitasFirestore(prev => 
                            prev.map(c => ((c.id || c.uid) === citaSeleccionada.id ? { ...c, ...payloadCitaActualizada } : c))
                          );

                          setSuccessMsg('Cita actualizada correctamente');
                          setCitaSeleccionada(null);
                          setTimeout(() => setSuccessMsg(''), 3000);
                        } catch (err) {
                          console.error(err);
                          setErrorMsg('Error al actualizar la cita');
                          setTimeout(() => setErrorMsg(''), 3000);
                        } finally {
                          setModalLoading(false);
                        }
                      }}
                      disabled={modalLoading}
                      className="px-4 py-2 rounded-xl text-[10px] font-black uppercase bg-blue-600 text-white hover:bg-blue-700 border border-blue-800 transition-all cursor-pointer shadow-md active:scale-95 flex items-center gap-1"
                    >
                      {modalLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Check className="w-3.5 h-3.5" /> Guardar</>}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}