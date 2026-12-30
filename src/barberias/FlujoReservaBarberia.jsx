import { numeroWhatsApp } from '../components/ubicacion/moneda';
import AvisoCorreoReserva from '../components/AvisoCorreoReserva';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where, addDoc, serverTimestamp } from 'firebase/firestore';
import {
  ChevronLeft, ChevronRight, Check, Loader2, Scissors, MapPin, UserRound, Mail, Clock, CalendarDays,
  Sun, Sunset, Moon, ShieldCheck, PartyPopper, LogIn, LogOut, Users, Sparkles, Copy, ImagePlus, Wallet, Store, Hourglass, Lightbulb,
} from 'lucide-react';
import { dbCliente as db } from '../components/firebase';
import ModalAccesoCliente from '../clientes/ModalAccesoCliente';
import { usePopularidad } from '../clientes/popularidad';
import SelectorServicios, { BarraFija } from '../clientes/SelectorServicios';
import { fmtCOP } from '../clientes/servicios';
import { buscarClientePorTelefono, buscarClientePorCorreo, correoValido, normalizarTelefono, nombreCompleto } from '../clientes/cuentaCliente';
import { buscarFichaCliente, guardarFichaCliente, esCorreo, telefonoPorCorreo } from '../clientes/fichasReserva';
import { guardarClienteDesdeReserva } from './clientesBarberia';
import CampoCelularOCorreo from '../components/ubicacion/CampoCelularOCorreo';
import { iniciales } from '../clientes/profesionalesInfo';
import { estadoDe, hora12, horarioDia, minutosDeDuracion, turnoBarbero } from './utilBarberia';
import { hayCupo } from './membresia';
import { combosDe, filasCombo } from './combos';
import { cruzan, montoAnticipo, rangosDeCita, rangosNuevos, reglasDe, textoPolitica, tiemposDeServicios } from './agendaPro';
import { lineasMetodo, metodoDe, metodosDelNegocio } from './metodosPago';
import { guardarComprobante } from './pagosCita';
import { avisarCita } from '../components/correosCitas';
import { comprimirFoto } from '../clientes/solicitudesRol';
import { AvisoListaEspera, FormListaEspera } from '../components/espera/ListaEsperaCliente';
import { fijarMoneda, fijarPais, fijarTasaBs, fmtBs, paisDe, tasaBsFija } from '../components/ubicacion/moneda';
import Bs from '../components/ubicacion/Bs';
import { claveTelefono } from '../clientes/claveCliente';
import { monedaBarberia } from '../components/precios';

/*
  Reserva paso a paso en una barbería (mismo diseño que el link del profesional):
  1 barbero → 2 día → 3 hora → 4 servicios → 5 tus datos → 6 confirmar → ¡listo!
*/

const aFecha = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoyLocal = () => aFecha(new Date());
const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const desdeFecha = (f) => { const [y, m, d] = f.split('-').map(Number); return new Date(y, m - 1, d); };
const fechaLarga = (f) => desdeFecha(f).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fechaCorta = (f) => desdeFecha(f).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ');
const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const CUALQUIERA = '*';

const nombreDe = (b) => [b?.nombre, b?.apellido].filter(Boolean).join(' ').trim() || 'Barbero';

// El celular va primero: así el link reconoce al cliente y llena sus datos solo.
const PASOS = [
  ['telefono', 'Tus datos'],
  ['barbero', 'Barbero'],
  ['dia', 'Día'],
  ['hora', 'Hora'],
  ['servicios', 'Servicios'],
  ['confirmar', 'Confirmar'],
];
const indicePaso = (p) => (p === 'datos' ? 0 : PASOS.findIndex(([id]) => id === p));

const BotonPrincipal = ({ children, cargando, disabled, onClick, type = 'button' }) => (
  <button
    type={type}
    onClick={onClick}
    disabled={cargando || disabled}
    className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-4 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-50 disabled:shadow-none cursor-pointer flex items-center justify-center gap-2"
  >
    {cargando && <Loader2 size={17} className="animate-spin" />} {children}
  </button>
);

// Tramos ocupados [inicio, fin) del barbero ese día (citas y bloqueos), con su limpieza y sin el reposo.
const ocupadosDe = (citas, barberoId, catalogo) => citas
  .filter((c) => (c.barberoId || c.profesionalId) === barberoId && !['cancelada', 'inasistente'].includes(estadoDe(c)))
  .flatMap((c) => rangosDeCita(c, catalogo));
const libreEntre = (ocupados, ini, fin) => ocupados.every(([a, b]) => fin <= a || ini >= b);

export default function FlujoReservaBarberia({ est, estId, equipo, sesion }) {
  const navigate = useNavigate();
  const hoy = hoyLocal();
  const raiz = useRef(null);
  fijarMoneda(monedaBarberia(est));
  // Venezuela: precios en dólares con su equivalente en bolívares a la tasa del día del establecimiento.
  fijarTasaBs(paisDe(est?.pais).conversion ? est?.tasaBs?.valor : null);
  useEffect(() => () => fijarTasaBs(null), []);
  fijarPais(est?.pais);
  const conteo = usePopularidad(db, estId);
  const reglas = useMemo(() => reglasDe(est), [est]);
  const DIAS_AGENDA = reglas.diasMax;
  const PASO_MIN = reglas.intervalo;
  // Primera hora reservable: ahora + anticipación mínima (en minutos absolutos desde hoy 0:00).
  const limiteHoy = minutosAhora() + Math.max(10, Number(reglas.anticipacionMin) || 0);
  const [espera, setEspera] = useState(null); // formulario «Avísame si se libera»

  const servicios = useMemo(() => (Array.isArray(est?.servicios) ? est.servicios : [])
    .filter((s) => s && (s.nombre || s.servicio) && s.activo !== false)
    .map((s, n) => ({
      id: String(s.id || `${n}-${s.nombre || s.servicio}`),
      nombre: s.nombre || s.servicio,
      descripcion: s.descripcion || (Number(s.duracion) ? `${Number(s.duracion)} min` : ''),
      precio: Number(String(s.precio ?? s.total ?? '').replace(/[^\d]/g, '')) || 0,
      duracionMin: Number(s.duracion) || 30,
      color: s.color || '',
      foto: s.foto || '',
      recomendado: Boolean(s.recomendado),
      anticipo: Boolean(s.anticipoObligatorio),
      paquete: false,
    })), [est]);

  const [paso, setPaso] = useState('telefono');
  const [barberoId, setBarberoId] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState(null); // { min, texto }
  const [cantidades, setCantidades] = useState({});
  const [citasDia, setCitasDia] = useState({ fecha: '', lista: [] });

  const [telefono, setTelefono] = useState('');
  const [cliente, setCliente] = useState(null); // { tipo: 'sesion' | 'registrado' | 'nuevo', info }
  const [datos, setDatos] = useState({ nombre: '', apellido: '', email: '' });
  const [mostrarErrores, setMostrarErrores] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [citaCreada, setCitaCreada] = useState(null);
  const [acceso, setAcceso] = useState(false);
  const [modoPago, setModoPago] = useState('');
  const [metodoSel, setMetodoSel] = useState(-1);
  const [comprobante, setComprobante] = useState('');
  const [copiado, setCopiado] = useState('');
  // Vuelve a calcular cada minuto para que nunca se ofrezcan horas que ya pasaron.
  const [, setTic] = useState(0);
  useEffect(() => { const t = setInterval(() => setTic((n) => n + 1), 60000); return () => clearInterval(t); }, []);

  const idsEquipo = useMemo(() => equipo.map((b) => b.id).slice(0, 30), [equipo]);
  const candidatos = barberoId === CUALQUIERA ? equipo : equipo.filter((b) => b.id === barberoId);
  const barbero = equipo.find((b) => b.id === barberoId) || null;

  // Citas y bloqueos del día elegido, de todo el equipo.
  useEffect(() => {
    if (!fecha || !idsEquipo.length) return undefined;
    return onSnapshot(
      query(collection(db, 'citas'), where('barberoId', 'in', idsEquipo), where('fecha', '==', fecha)),
      (s) => setCitasDia({ fecha, lista: s.docs.map((d) => d.data()) }),
      () => setCitasDia({ fecha, lista: [] })
    );
  }, [idsEquipo, fecha]);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const arriba = el.getBoundingClientRect().top;
    if (arriba < 0 || arriba > window.innerHeight * 0.6) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [paso]);

  // Días en que el barbero (o alguno del equipo) trabaja, desde hoy.
  const diasDe = (lista) => {
    const set = new Set();
    if (!lista.length) return set;
    const base = desdeFecha(hoy);
    const ahora = minutosAhora();
    for (let n = 0; n < DIAS_AGENDA; n += 1) {
      const f = aFecha(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
      const ok = lista.some((b) => {
        const t = turnoBarbero(est, b.id, f);
        const dias = n * 1440;
        return t.trabaja && dias + t.fin - PASO_MIN > Math.max(ahora, limiteHoy);
      });
      if (ok) set.add(f);
    }
    return set;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const diasDisponibles = useMemo(() => diasDe(candidatos), [candidatos, est, hoy, DIAS_AGENDA, PASO_MIN, limiteHoy]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const diasEquipo = useMemo(() => diasDe(equipo), [equipo, est, hoy, DIAS_AGENDA, PASO_MIN, limiteHoy]);
  // ¿Cerrado ahora? Hoy no abre o ya pasó su hora de cierre: el cliente primero elige otro día.
  const horarioHoy = horarioDia(est, hoy);
  const cerradoAhora = !horarioHoy.abierto || minutosAhora() >= horarioHoy.fin;
  const [diaPrevio, setDiaPrevio] = useState('');
  const elegirDiaPrevio = (f) => { setDiaPrevio(f); setFecha(f); setHora(null); setError(''); };


  // Horas libres del día: inicio cada 30 min dentro del turno, sin chocar con citas o bloqueos.
  const cargandoHoras = !!fecha && citasDia.fecha !== fecha;
  const horas = useMemo(() => {
    if (!fecha || cargandoHoras) return [];
    const desfase = Math.round((desdeFecha(fecha) - desdeFecha(hoy)) / 864e5) * 1440;
    const mapa = new Map();
    candidatos.forEach((b) => {
      const t = turnoBarbero(est, b.id, fecha);
      if (!t.trabaja) return;
      const ocupados = ocupadosDe(citasDia.lista, b.id, est?.servicios);
      for (let m = Math.ceil(t.inicio / PASO_MIN) * PASO_MIN; m + PASO_MIN <= t.fin; m += PASO_MIN) {
        if (desfase + m < limiteHoy) continue;
        if (!libreEntre(ocupados, m, m + PASO_MIN)) continue;
        if (!mapa.has(m)) mapa.set(m, []);
        mapa.get(m).push(b.id);
      }
    });
    return [...mapa.entries()].sort((a, b) => a[0] - b[0]).map(([min, ids]) => ({ min, texto: hora12(min), ids }));
  }, [fecha, cargandoHoras, candidatos, est, citasDia, hoy, PASO_MIN, limiteHoy]);
  const franjas = [
    ['Mañana', Sun, horas.filter((h) => h.min < 12 * 60)],
    ['Tarde', Sunset, horas.filter((h) => h.min >= 12 * 60 && h.min < 18 * 60)],
    ['Noche', Moon, horas.filter((h) => h.min >= 18 * 60)],
  ].filter(([, , l]) => l.length);
  // Hora exacta (1:10, 2:13…): se valida contra el turno, el cierre y las citas del día.
  const durCorta = Math.max(5, Math.min(PASO_MIN, ...servicios.map((x) => Number(x.duracionMin) || PASO_MIN)));
  const desfaseDia = fecha ? Math.round((desdeFecha(fecha) - desdeFecha(hoy)) / 864e5) * 1440 : 0;
  const idsLibresA = (m, dur = durCorta) => candidatos.filter((b) => {
    const t = turnoBarbero(est, b.id, fecha);
    // Basta con empezar antes del cierre: el servicio puede terminar después.
    return t.trabaja && m >= t.inicio && m < t.fin && m + dur <= 1440 && libreEntre(ocupadosDe(citasDia.lista, b.id, est?.servicios), m, m + dur);
  }).map((b) => b.id);
  const horaValida = (m) => desfaseDia + m >= limiteHoy && idsLibresA(m).length > 0;
  const motivoHora = (m) => {
    if (desfaseDia + m < limiteHoy) return 'esa hora ya pasó o está muy cerca';
    const turnos = candidatos.map((b) => turnoBarbero(est, b.id, fecha)).filter((t) => t.trabaja);
    if (!turnos.length) return 'ese día no hay atención';
    const ini = Math.min(...turnos.map((t) => t.inicio));
    const fin = Math.max(...turnos.map((t) => t.fin));
    if (m < ini) return `abre a las ${hora12(ini)}`;
    if (m >= fin) return `cierra a las ${hora12(fin)}`;
    return 'ya hay una cita a esa hora';
  };
  // Las horas más cercanas (cada 5 min) en que algo sí cabe.
  const cercanas = (m, prueba, n = 4) => {
    const base = Math.round(m / 5) * 5;
    const out = [];
    for (let d = 0; d <= 300 && out.length < n; d += 5) {
      for (const x of d === 0 ? [base] : [base - d, base + d]) {
        if (x >= 0 && x < 1440 && x !== m && out.length < n && desfaseDia + x >= limiteHoy && prueba(x)) out.push(x);
      }
    }
    return out.sort((a, b) => a - b).map((min) => ({ min, texto: hora12(min) }));
  };
  const [horaExacta, setHoraExacta] = useState('');
  const [avisoHora, setAvisoHora] = useState(null);
  const usarHoraExacta = () => {
    const [hh, mm] = String(horaExacta || '').split(':').map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) { setAvisoHora({ texto: 'Escribe la hora que quieres.', sugerencias: [] }); return; }
    const m = hh * 60 + mm;
    if (horaValida(m)) { setAvisoHora(null); setHora({ min: m, texto: hora12(m) }); ir('servicios'); return; }
    setAvisoHora({ texto: `A las ${hora12(m)} no se puede: ${motivoHora(m)}`, sugerencias: cercanas(m, horaValida) });
  };
  const horaSigueLibre = !hora || cargandoHoras || horaValida(hora.min);

  // Combos: se eligen como un servicio más; en la cita quedan como sus servicios uno por uno.
  const combos = useMemo(() => combosDe(est).map((c) => ({ ...c, cid: c.id, id: `combo:${c.id}`, duracionMin: c.duracion })), [est]);
  const paraTiempos = (lista) => lista.flatMap((x) => (x.esCombo
    ? x.unidades.map((u) => ({ nombre: u.nombre, duracion: minutosDeDuracion(u.duracion) || 30, cantidad: x.cantidad }))
    : [{ nombre: x.nombre, duracion: x.duracionMin, cantidad: x.cantidad }]));
  const elegidos = [...combos, ...servicios].filter((s) => cantidades[s.id] > 0).map((s) => ({ ...s, cantidad: cantidades[s.id] }));
  const unidades = elegidos.reduce((a, s) => a + s.cantidad, 0);
  const total = elegidos.reduce((a, s) => a + s.precio * s.cantidad, 0);
  const duracion = Math.max(PASO_MIN, elegidos.reduce((a, s) => a + s.duracionMin * s.cantidad, 0));
  const tiempos = tiemposDeServicios(paraTiempos(elegidos), est?.servicios || []);
  const obligatorio = elegidos.some((s) => s.anticipo);
  const anticipo = montoAnticipo(reglas, total, { obligatorio, moneda: monedaBarberia(est) });
  const metodos = metodosDelNegocio(est);
  const modo = modoPago || (anticipo > 0 ? 'anticipo' : 'establecimiento');
  const montoPagar = modo === 'total' ? total : modo === 'anticipo' ? anticipo : 0;
  // Con una sola cuenta no hace falta tocar «Pagué aquí»: se entiende que pagó ahí.
  const metodoUsado = metodoSel >= 0 ? metodoSel : (metodos.length === 1 ? 0 : -1);
  const pagoListo = montoPagar === 0 || (metodoUsado >= 0 && Boolean(comprobante));
  const sinMetodosParaAnticipo = anticipo > 0 && !metodos.length;
  const politica = textoPolitica(reglas);
  const cambiarCantidad = (id, d) => setCantidades((c) => ({ ...c, [id]: Math.max(0, Math.min(10, (c[id] || 0) + d)) }));

  // Barbero que atiende: el elegido o, con "cualquiera", el primero que tenga todo el tiempo libre.
  const asignar = (dur, tiem, inicio = hora?.min) => {
    if (inicio == null) return null;
    const lista = barberoId === CUALQUIERA ? equipo : equipo.filter((b) => b.id === barberoId);
    const nuevos = rangosNuevos(inicio, dur, tiem);
    const conTiempo = lista
      .filter((b) => {
        const t = turnoBarbero(est, b.id, fecha);
        // Se puede agendar si empieza antes del cierre, aunque termine después (sin cruzarse con otra cita).
        return t.trabaja && inicio >= t.inicio && inicio < t.fin && inicio + dur <= 1440 && !cruzan(ocupadosDe(citasDia.lista, b.id, est?.servicios), nuevos);
      })
      // Con «cualquiera»: el que tenga menos citas ese día, para repartir el trabajo.
      .sort((a, b) => ocupadosDe(citasDia.lista, a.id, est?.servicios).length - ocupadosDe(citasDia.lista, b.id, est?.servicios).length);
    return (barberoId === CUALQUIERA ? conTiempo[0] : conTiempo.find((b) => b.id === barberoId)) || null;
  };
  const asignado = asignar(duracion, tiempos);

  // Hasta cuándo hay tiempo libre desde la hora elegida (el mejor barbero) y qué lo corta.
  const ventana = (() => {
    if (!hora || !fecha) return null;
    const lista = barberoId === CUALQUIERA ? equipo : equipo.filter((b) => b.id === barberoId);
    let mejor = null;
    lista.forEach((b) => {
      const t = turnoBarbero(est, b.id, fecha);
      if (!t.trabaja) return;
      const siguiente = ocupadosDe(citasDia.lista, b.id, est?.servicios).map(([a]) => a).filter((a) => a >= hora.min).sort((x, y) => x - y)[0];
      const fin = siguiente != null ? { min: siguiente, cita: true } : { min: 1440, cita: false };
      if (!mejor || fin.min > mejor.min) mejor = fin;
    });
    return mejor;
  })();
  // Servicios que no caben a esa hora salen en gris con el motivo.
  const bloquear = (s) => {
    const lista = paraTiempos([...elegidos, { ...s, cantidad: 1 }]);
    const dur = Math.max(PASO_MIN, lista.reduce((a, x) => a + x.duracion * x.cantidad, 0));
    const tiem = tiemposDeServicios(lista, est?.servicios || []);
    if (asignar(dur, tiem)) return s;
    const motivo = ventana?.cita
      ? `A las ${hora?.texto} no alcanza: hay otra cita a las ${hora12(ventana.min)}`
      : `A las ${hora?.texto} no alcanza: cierra a las ${ventana ? hora12(ventana.min) : 'esa hora'}`;
    return { ...s, bloqueado: motivo, sugerencias: cercanas(hora.min, (x) => asignar(dur, tiem, x), 3), onSugerencia: (h) => setHora({ min: h.min, texto: h.texto }) };
  };
  const serviciosVista = !hora ? servicios : servicios.map(bloquear);
  const combosVista = !hora ? combos : combos.map(bloquear);

  const perfilSesion = sesion?.usuario && sesion?.perfil ? sesion.perfil : null;
  const telefonoMostrado = telefono || (perfilSesion?.telefono || '');
  // Si entró con su correo y encontramos su celular, solo mostramos los últimos 4 dígitos.
  const [telOculto, setTelOculto] = useState(false);
  const telVisible = () => { const t = normalizarTelefono(telefonoMostrado); return telOculto ? `•••• ${t.slice(-4)}` : t; };
  const ir = (p) => { setError(''); setMostrarErrores(false); setPaso(p); };

  const elegirBarbero = (id) => {
    setBarberoId(id); setHora(null);
    const lista = id === CUALQUIERA ? equipo : equipo.filter((b) => b.id === id);
    if (diaPrevio && lista.some((b) => turnoBarbero(est, b.id, diaPrevio).trabaja)) { setFecha(diaPrevio); ir('hora'); return; }
    setFecha(''); ir('dia');
  };
  const elegirDia = (f) => { setFecha(f); setHora(null); ir('hora'); };
  const yaPaso = (h) => fecha === hoyLocal() && h.min < minutosAhora();
  const elegirHora = (h) => { if (yaPaso(h)) return; setHora(h); ir('servicios'); };

  const verificarTelefono = async (e) => {
    e?.preventDefault();
    const entrada = String(telefonoMostrado || '').trim();
    const porCorreo = /[@a-z]/i.test(entrada);
    if (porCorreo && !esCorreo(entrada)) return setError('Escribe un correo válido, por ejemplo tucorreo@gmail.com.');
    let tel = porCorreo ? '' : normalizarTelefono(entrada);
    if (!porCorreo && tel.length < 10) return setError('Escribe tu número de celular (10 dígitos) o tu correo.');
    setCargando(true);
    setError('');
    try {
      if (porCorreo) {
        // Con el correo buscamos su celular: cliente de este establecimiento o cuenta VISARKA.
        const [delNegocio, cuenta] = await Promise.all([
          telefonoPorCorreo(db, { negocioId: estId, campo: 'establecimientoId', email: entrada }),
          buscarClientePorCorreo(entrada).catch(() => null),
        ]);
        tel = normalizarTelefono(delNegocio || cuenta?.telefono || '');
        if (tel.length < 7) {
          setTelefono('');
          setCliente({ tipo: 'nuevo', porCorreo: true });
          setDatos((d) => ({ ...d, email: entrada.toLowerCase() }));
          ir('datos');
          return;
        }
        setTelefono(tel);
        setTelOculto(true);
      } else setTelOculto(false);
      if (perfilSesion && normalizarTelefono(perfilSesion.telefono) === tel) {
        setCliente({ tipo: 'sesion', info: perfilSesion });
        ir('barbero');
      } else {
        // 1) Cliente ya guardado por este establecimiento (o que ya reservó aquí); 2) cuenta VISARKA.
        const [ficha, info] = await Promise.all([
          buscarFichaCliente(db, { negocioId: estId, campo: 'establecimientoId', telefono: tel }),
          buscarClientePorTelefono(tel).catch(() => null),
        ]);
        if (ficha && ficha.nombre) {
          setCliente({ tipo: 'ficha', info: { ...ficha, uid: info?.uid || '' } });
          setDatos({ nombre: ficha.nombre, apellido: ficha.apellido || '', email: ficha.email || info?.acceso || '' });
          ir('barbero');
        } else if (info) { setCliente({ tipo: 'registrado', info }); ir('barbero'); } else { setCliente({ tipo: 'nuevo' }); if (porCorreo) setDatos((d) => ({ ...d, email: entrada.toLowerCase() })); ir('datos'); }
      }
    } catch (err) {
      console.error(err);
      setError('No pudimos verificar tu número. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const faltan = () => [
    ...(cliente?.porCorreo && normalizarTelefono(telefonoMostrado).length < 10 ? ['Celular'] : []),
    ...(datos.nombre.trim() ? [] : ['Nombre']),
    ...(datos.apellido.trim() ? [] : ['Apellido']),
    ...(correoValido(datos.email) ? [] : ['Correo']),
  ];
  const continuarDatos = () => {
    setMostrarErrores(true);
    const f = faltan();
    if (f.length) return setError(`Completa: ${f.join(', ')}.`);
    ir('barbero');
  };

  const datosCliente = () => {
    const tel = normalizarTelefono(telefonoMostrado);
    if (cliente.tipo === 'sesion') {
      const p = cliente.info;
      const nombre = nombreCompleto(p) || 'Cliente';
      return { clienteId: sesion.usuario.uid, clienteNombre: nombre, nombreCliente: nombre, clienteTelefono: tel, telefono: tel, clienteEmail: p.email || '', correo: p.email || '' };
    }
    if (cliente.tipo === 'registrado') {
      const { info } = cliente;
      const nombre = [info.nombre, info.inicialApellido ? `${info.inicialApellido}.` : ''].filter(Boolean).join(' ') || 'Cliente';
      return { clienteId: info.uid || '', clienteNombre: nombre, nombreCliente: nombre, clienteTelefono: tel, telefono: tel, clienteEmail: info.acceso || '', correo: info.acceso || '' };
    }
    const nombre = `${datos.nombre.trim()} ${datos.apellido.trim()}`.trim();
    const correo = datos.email.trim().toLowerCase();
    if (cliente.tipo === 'ficha') {
      return { ...(cliente.info.uid ? { clienteId: cliente.info.uid } : {}), clienteNombre: nombre, nombreCliente: nombre, clienteTelefono: tel, telefono: tel, clienteEmail: correo, correo, reservaInvitado: !cliente.info.uid };
    }
    return { clienteNombre: nombre, nombreCliente: nombre, clienteTelefono: tel, telefono: tel, clienteEmail: correo, correo, reservaInvitado: true };
  };

  const confirmar = async () => {
    if (cargando) return;
    if (!horaSigueLibre) { setHora(null); ir('hora'); return; }
    if (yaPaso(hora)) { setHora(null); ir('hora'); setError('Esa hora ya pasó. Elige una hora desde ahora en adelante.'); return; }
    if (!asignado) { setError(`No alcanza el tiempo para ${duracion} min a las ${hora.texto}. Elige otra hora o menos servicios.`); return; }
    if (sinMetodosParaAnticipo) { setError('Este servicio pide anticipo y el establecimiento aún no tiene métodos de pago. Escríbele por WhatsApp para reservar.'); return; }
    if (!pagoListo) { setError(metodoUsado < 0 ? 'Toca «Pagué aquí» en la cuenta a la que le pagaste.' : 'Sube la foto del comprobante de pago.'); return; }
    setCargando(true);
    setError('');
    try {
      if (!(await hayCupo(est, estId, fecha, 'enlace'))) {
        setError('Esta barbería ya no tiene cupos en línea ese día. Elige otro día.');
        return;
      }
      const lista = elegidos.flatMap((s) => (s.esCombo ? Array.from({ length: s.cantidad }, (_, vez) => filasCombo({ ...s, id: s.cid }, vez)).flat() : Array.from({ length: s.cantidad }, () => ({
        nombre: s.nombre, precio: s.precio, duracion: s.duracionMin, ...(s.color ? { color: s.color } : {}),
      }))));
      const nombreBarbero = nombreDe(asignado);
      const cita = {
        establecimientoId: estId,
        establecimientoNombre: est.nombre || 'Barbería',
        barberoId: asignado.id,
        profesionalId: asignado.id,
        barberoName: nombreBarbero,
        profesionalNombre: nombreBarbero,
        ...datosCliente(),
        servicio: lista.map((s) => s.nombre).join(', '),
        servicios: lista,
        precio: total,
        precioTotal: total,
        duracion,
        duracionTotal: duracion,
        ...(tiempos.limpieza ? { limpieza: tiempos.limpieza } : {}),
        ...(tiempos.espera ? { espera: tiempos.espera } : {}),
        fecha,
        fechaStr: fecha,
        hora: hora.texto,
        // Con pago en línea, la cita queda «pendiente por aprobar» hasta que el establecimiento revise el comprobante.
        estado: montoPagar > 0 ? 'pendiente' : 'confirmada',
        pago: montoPagar > 0
          ? { modo, monto: montoPagar, metodo: metodos[metodoUsado]?.tipo || '', metodoNombre: metodoDe(est.pais, metodos[metodoUsado]?.tipo)?.nombre || '', estado: 'pendiente', enviadoEn: new Date().toISOString() }
          : { modo: 'establecimiento', monto: 0, estado: 'en_local' },
        tipo: 'establecimiento',
        tipoReserva: 'link_barberia',
        createdAt: new Date().toISOString(),
        creadoEn: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'citas'), { ...cita, clienteClave: claveTelefono(cita.clienteTelefono) });
      avisarCita({ ...cita, id: ref.id }, montoPagar > 0 ? 'pendiente' : 'nueva', { negocio: est });
      if (cliente.tipo === 'nuevo' || cliente.tipo === 'ficha') {
        guardarFichaCliente(db, { negocioId: estId, tipo: 'establecimiento', telefono: cita.clienteTelefono, nombre: datos.nombre, apellido: datos.apellido, email: datos.email }).catch((e) => console.warn('ficha', e));
      }
      // Queda en la base de clientes del establecimiento (si ya estaba, se conservan sus datos).
      {
        const [n1, ...resto] = String(cita.clienteNombre || '').trim().split(/\s+/);
        guardarClienteDesdeReserva(estId, {
          telefono: cita.clienteTelefono,
          nombre: datos.nombre || n1 || '', apellido: datos.apellido || resto.join(' '),
          email: datos.email || cita.clienteEmail || '',
        });
      }
      let comprobanteFallo = false;
      if (montoPagar > 0) {
        try { await guardarComprobante(db, ref.id, { establecimientoId: estId, foto: comprobante, monto: montoPagar, metodo: cita.pago.metodoNombre }); } catch (e2) { console.error(e2); comprobanteFallo = true; }
      }
      setCitaCreada({ id: ref.id, ...cita, comprobanteFallo, fotoBarbero: asignado.foto || asignado.fotoUrl || '' });
      setPaso('exito');
    } catch (err) {
      console.error(err);
      setError('No se pudo agendar. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const reiniciar = () => {
    setCitaCreada(null); setBarberoId(''); setFecha(''); setDiaPrevio(''); setHora(null); setCantidades({}); setCliente(null); setTelefono('');
    setModoPago(''); setMetodoSel(-1); setComprobante('');
    setDatos({ nombre: '', apellido: '', email: '' }); ir('telefono');
  };

  // ---------- ¡Listo! ----------
  if (paso === 'exito' && citaCreada) {
    const conSesion = !!sesion?.usuario;
    const primerNombre = (cliente?.tipo === 'nuevo' ? datos.nombre : cliente?.info?.nombre || '').split(' ')[0];
    return (
      <div ref={raiz} className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-[2rem] shadow-xl shadow-slate-900/5 overflow-hidden scroll-mt-4">
        <div className="bg-vk-intenso text-white text-center px-5 pt-7 pb-28 relative overflow-hidden">
          <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-white/10" />
          <div className="absolute -right-12 bottom-0 w-44 h-44 rounded-full bg-cyan-300/15" />
          <span className="relative mx-auto w-14 h-14 rounded-full bg-white/20 ring-1 ring-white/30 flex items-center justify-center"><PartyPopper size={26} /></span>
          <h2 className="relative text-2xl sm:text-3xl font-black mt-3 leading-tight">¡Felicitaciones{primerNombre ? `, ${primerNombre}` : ''}!</h2>
          <p className="relative text-sm text-sky-100 mt-1 max-w-sm mx-auto">Tu reserva en <b className="text-white">{est.nombre}</b> quedó hecha con éxito. Puedes verla en tu perfil de VISARKA.</p>
          <AvisoCorreoReserva email={citaCreada.clienteEmail || citaCreada.correo || citaCreada.email} />
          {citaCreada.pago?.estado === 'pendiente' && !citaCreada.comprobanteFallo && <span className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/25 ring-1 ring-emerald-200/50 px-3 py-1 text-xs font-extrabold"><Check size={14} strokeWidth={3} /> Comprobante enviado</span>}
        </div>
        <div className="px-5 pb-6 -mt-12 relative">
          <div className="bg-white rounded-3xl ring-1 ring-slate-200 shadow-lg p-4 text-center">
            <span className="mx-auto -mt-12 w-24 h-24 rounded-[1.75rem] overflow-hidden ring-4 ring-white shadow-xl bg-vk text-white text-3xl font-black flex items-center justify-center">
              {citaCreada.fotoBarbero ? <img src={citaCreada.fotoBarbero} alt={citaCreada.barberoName} className="w-full h-full object-cover" /> : iniciales(citaCreada.barberoName)}
            </span>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-3">Te atiende</p>
            <p className="text-xl font-black text-slate-900">{citaCreada.barberoName}</p>
            <div className="grid grid-cols-2 gap-2 mt-4 text-left">
              <div className="bg-slate-50 rounded-2xl p-3">
                <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><CalendarDays size={12} /> Día</p>
                <p className="text-sm font-black text-slate-900">{mayus(fechaCorta(citaCreada.fecha))}</p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3">
                <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><Clock size={12} /> Hora</p>
                <p className="text-sm font-black text-slate-900">{citaCreada.hora}</p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-2xl p-3 mt-2 text-left text-sm space-y-1.5">
              <p className="flex items-start gap-2"><Scissors size={14} className="text-blue-600 mt-0.5 shrink-0" /> {citaCreada.servicio}</p>
              <p className="flex items-start gap-2"><MapPin size={14} className="text-blue-600 mt-0.5 shrink-0" /> {[est.direccion, est.barrio, est.ciudad].filter(Boolean).join(' · ')}</p>
              <p className="flex items-center justify-between font-black text-slate-900 pt-1 border-t border-slate-200"><span>Total</span><span className="tabular-nums text-right">{fmtCOP(citaCreada.precioTotal)}<Bs n={citaCreada.precioTotal} className="text-slate-500" /></span></p>
            </div>
            {citaCreada.pago?.estado === 'pendiente' && (
              <div className="mt-2 rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-left">
                <p className="text-sm font-black text-amber-900 flex items-center gap-1.5"><Hourglass size={15} /> Comprobante enviado · {fmtCOP(citaCreada.pago.monto)} en revisión</p>
                <p className="text-xs text-amber-800 mt-0.5">{citaCreada.comprobanteFallo ? `No pudimos subir tu comprobante. Envíaselo a ${est.nombre} por WhatsApp.` : `Tu cita queda apartada y se confirma cuando ${est.nombre} apruebe tu comprobante.`}</p>
                {citaCreada.comprobanteFallo && (est.whatsapp || est.telefono) && <a href={`https://wa.me/${numeroWhatsApp(est.whatsapp || est.telefono, est.pais)}?text=${encodeURIComponent(`Hola, reservé para el ${fechaLarga(citaCreada.fecha)} a las ${citaCreada.hora}. Te envío el comprobante de ${fmtCOP(citaCreada.pago.monto)}.`)}`} target="_blank" rel="noreferrer" className="vk-presion mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-sm font-extrabold py-2.5">Enviar comprobante por WhatsApp</a>}
              </div>
            )}
            {politica && <p className="mt-2 text-[11px] text-slate-500">{politica}</p>}
          </div>
          <div className="mt-4 space-y-2">
            {conSesion ? (
              <BotonPrincipal onClick={() => navigate('/cliente?seccion=servicios')}><LogIn size={17} /> Ver mis citas</BotonPrincipal>
            ) : (
              <>
                <BotonPrincipal onClick={() => setAcceso(true)}><LogIn size={17} /> {cliente?.tipo === 'nuevo' ? 'Crear cuenta para ver mis citas' : 'Iniciar sesión para ver mis citas'}</BotonPrincipal>
                <p className="text-[11px] text-slate-500 text-center">Así tienes tus citas a la mano y puedes calificar tu servicio.</p>
              </>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={reiniciar} className="vk-presion bg-slate-100 text-slate-700 font-bold text-sm py-3 rounded-2xl cursor-pointer">Agendar otra</button>
              <button type="button" onClick={() => navigate('/')} className="vk-presion bg-slate-100 text-slate-700 font-bold text-sm py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1.5"><LogOut size={15} /> Salir</button>
            </div>
          </div>
        </div>
        <ModalAccesoCliente
          abierto={acceso}
          modoInicial={cliente?.tipo === 'nuevo' || (cliente?.tipo === 'ficha' && !cliente.info.uid) ? 'registro' : 'telefono'}
          perfilActual={cliente?.tipo === 'nuevo' || (cliente?.tipo === 'ficha' && !cliente.info.uid) ? { nombre: datos.nombre, apellido: datos.apellido, email: datos.email, telefono: normalizarTelefono(telefonoMostrado) } : null}
          encontradoInicial={cliente?.tipo === 'registrado' ? cliente.info : null}
          telefonoInicial={normalizarTelefono(telefonoMostrado)}
          titulo="Tus citas"
          onCerrar={() => setAcceso(false)}
          onListo={() => { setAcceso(false); navigate('/cliente?seccion=servicios'); }}
        />
      </div>
    );
  }

  // Cerrado ahora: toda la tarjeta se "apaga" y solo deja elegir otro día.
  if (paso === 'telefono' && cerradoAhora && !diaPrevio) {
    return (
      <div ref={raiz} className="rounded-[2rem] overflow-hidden ring-1 ring-slate-800 shadow-2xl shadow-slate-950/30 scroll-mt-4">
        <EstablecimientoCerrado est={est} horario={horarioHoy} dias={diasEquipo} hoy={hoy} onElegir={elegirDiaPrevio} />
      </div>
    );
  }

  const i = indicePaso(paso);
  const volver = { barbero: cliente?.tipo === 'nuevo' ? 'datos' : 'telefono', dia: 'barbero', hora: 'dia', servicios: 'hora', datos: 'telefono', confirmar: 'servicios' }[paso];
  const claseCampo = (vacio) => `w-full bg-slate-50 ring-1 ${mostrarErrores && vacio ? 'ring-rose-300' : 'ring-slate-200'} focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-3.5 text-base font-bold text-slate-900 outline-none placeholder:text-slate-300`;

  return (
    <div ref={raiz} className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] shadow-xl shadow-slate-900/5 overflow-hidden scroll-mt-4">
      {/* Progreso */}
      <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          {volver ? (
            <button type="button" onClick={() => ir(volver)} aria-label="Paso anterior" className="vk-presion w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"><ChevronLeft size={18} /></button>
          ) : (
            <span className="w-9 h-9 rounded-full bg-vk-suave text-blue-700 flex items-center justify-center shrink-0"><Users size={17} /></span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Paso {i + 1} de {PASOS.length}</p>
            <p className="text-base font-black text-slate-900 leading-tight truncate">
              {{ barbero: '¿Con quién te quieres atender?', dia: 'Elige el día', hora: 'Elige la hora', servicios: '¿Qué te quieres hacer?', telefono: 'Tu celular o correo', datos: 'Tus datos', confirmar: 'Confirma tu cita' }[paso]}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-1.5 mt-3" aria-hidden="true">
          {PASOS.map(([id], n) => (
            <span key={id} className={`h-1.5 rounded-full transition-colors duration-300 ${n < i ? 'bg-emerald-500' : n === i ? 'bg-vk' : 'bg-slate-200'}`} />
          ))}
        </div>
        {cliente && !['telefono', 'datos'].includes(paso) && (
          <div key={`hola-${telefonoMostrado}`} className="vk-aparecer mt-3 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 ring-1 ring-emerald-200 px-3 py-2">
            <span className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0"><Check size={14} strokeWidth={3} /></span>
            <span className="text-xs font-bold text-emerald-900 min-w-0 truncate">
              {cliente.tipo === 'nuevo' ? `${datos.nombre} ${datos.apellido}` : cliente.tipo === 'sesion' ? nombreCompleto(cliente.info) : cliente.tipo === 'ficha' ? `¡Hola de nuevo, ${datos.nombre}!` : `¡Hola, ${cliente.info.nombre || 'cliente'}!`} · {telVisible()}
            </span>
            <button type="button" onClick={() => ir('telefono')} className="ml-auto text-[11px] font-extrabold text-emerald-700 cursor-pointer shrink-0">Cambiar</button>
          </div>
        )}
        {!['barbero', 'telefono', 'datos'].includes(paso) && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button type="button" onClick={() => ir('barbero')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><UserRound size={12} className="text-blue-600" />{barberoId === CUALQUIERA ? 'Cualquier barbero' : nombreDe(barbero).split(' ')[0]}</button>
            {fecha && paso !== 'dia' && <button type="button" onClick={() => ir('dia')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><CalendarDays size={12} className="text-blue-600" />{mayus(fechaCorta(fecha))}</button>}
            {hora && !['dia', 'hora'].includes(paso) && <button type="button" onClick={() => ir('hora')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><Clock size={12} className="text-blue-600" />{hora.texto}</button>}
            {unidades > 0 && paso !== 'servicios' && <button type="button" onClick={() => ir('servicios')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><Scissors size={12} className="text-blue-600" />{unidades} · {fmtCOP(total)}</button>}
          </div>
        )}
      </div>

      <div className="p-4 sm:p-6">
        {/* 1. Barbero */}
        {paso === 'barbero' && (
          <div className="vk-aparecer space-y-2">
            {equipo.length > 1 && (
              <button type="button" onClick={() => elegirBarbero(CUALQUIERA)}
                className="vk-presion w-full rounded-2xl p-3.5 flex items-center gap-3 text-left cursor-pointer bg-vk-suave ring-1 ring-sky-200 hover:ring-blue-400">
                <span className="w-12 h-12 rounded-2xl bg-vk text-white flex items-center justify-center shrink-0 shadow-md shadow-sky-500/25"><Sparkles size={20} /></span>
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-slate-900">Cualquier barbero</span>
                  <span className="block text-xs text-slate-500">Te damos la primera hora libre del equipo</span>
                </span>
                <ChevronRight size={18} className="text-blue-500 shrink-0" />
              </button>
            )}
            {equipo.map((b, n) => (
              <button key={b.id} type="button" onClick={() => elegirBarbero(b.id)} style={{ animationDelay: `${Math.min(n, 6) * 35}ms` }}
                className="vk-aparecer vk-presion w-full rounded-2xl p-3.5 flex items-center gap-3 text-left cursor-pointer bg-slate-50 ring-1 ring-slate-200/80 hover:ring-blue-400">
                <span className="w-12 h-12 rounded-2xl overflow-hidden bg-vk text-white font-black flex items-center justify-center shrink-0">
                  {b.foto || b.fotoUrl ? <img src={b.foto || b.fotoUrl} alt={nombreDe(b)} className="w-full h-full object-cover" loading="lazy" /> : iniciales(nombreDe(b))}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-slate-900 truncate">{nombreDe(b)}</span>
                  <span className="block text-xs text-slate-500 truncate">{b.especialidad || 'Barbero'}</span>
                </span>
                <ChevronRight size={18} className="text-slate-300 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* 2. Calendario */}
        {paso === 'dia' && (
          <div className="vk-aparecer">
            {diasDisponibles.size === 0 ? (
              <div className="text-center py-10">
                <span className="mx-auto w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center"><CalendarDays size={24} /></span>
                <p className="font-black text-slate-900 mt-3">Sin días disponibles por ahora</p>
                <button type="button" onClick={() => ir('barbero')} className="vk-presion mt-3 text-sm font-extrabold text-blue-700 bg-blue-50 rounded-full px-4 py-2 cursor-pointer">Elegir otro barbero</button>
              </div>
            ) : (
              <>
                <CalendarioDias dias={diasDisponibles} hoy={hoy} fecha={fecha} onElegir={elegirDia} />
              </>
            )}
          </div>
        )}

        {/* 3. Hora */}
        {paso === 'hora' && (
          <div className="vk-aparecer">
            <p className="text-sm text-slate-600 mb-3"><b className="text-slate-900">{mayus(fechaLarga(fecha))}</b>{fecha === hoy ? ' · desde ahora' : ''}</p>
            {!cargandoHoras && horas.length > 0 && (
              <div className="mb-4 rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 ring-1 ring-sky-200 p-3">
                <p className="text-xs font-extrabold text-slate-700 mb-2">¿Quieres otra hora? Escríbela exacta (ej. 1:10 o 2:15)</p>
                <div className="flex items-center gap-2">
                  <input type="time" step="60" value={horaExacta} onChange={(e) => { setHoraExacta(e.target.value); setAvisoHora(null); }} aria-label="Hora exacta"
                    className="flex-1 min-w-0 bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2.5 text-base font-black text-slate-900 tabular-nums outline-none" />
                  <button type="button" onClick={usarHoraExacta} disabled={!horaExacta} className="vk-presion shrink-0 px-4 py-2.5 rounded-xl bg-vk text-white text-sm font-extrabold cursor-pointer disabled:opacity-40">Usar esta hora</button>
                </div>
                {avisoHora && (
                  <div className="mt-2 text-[13px] font-semibold text-amber-800">
                    {avisoHora.texto}
                    {avisoHora.sugerencias.length > 0 && (
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5"><span className="text-slate-700">Prueba a las:</span>
                        {avisoHora.sugerencias.map((h) => <button key={h.min} type="button" onClick={() => { setAvisoHora(null); setHora(h); ir('servicios'); }} className="vk-presion rounded-full bg-emerald-600 text-white px-2.5 py-1 text-xs font-black tabular-nums cursor-pointer">{h.texto}</button>)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
            {cargandoHoras ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{Array.from({ length: 8 }, (_, n) => <div key={n} className="vk-esqueleto h-12 rounded-2xl" />)}</div>
            ) : horas.length === 0 ? (
              <div className="text-center py-8">
                <p className="font-black text-slate-900">Ya no quedan horas libres este día</p>
                <button type="button" onClick={() => ir('dia')} className="vk-presion mt-3 text-sm font-extrabold text-blue-700 bg-blue-50 rounded-full px-4 py-2 cursor-pointer">Elegir otro día</button>
                {!espera && <div className="mt-4 text-left"><AvisoListaEspera sinHoras onAbrir={() => setEspera(true)} /></div>}
              </div>
            ) : (
              <div className="space-y-4">
                {franjas.map(([t, I, lista]) => (
                  <div key={t}>
                    <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><I size={14} className="text-amber-500" /> {t}</p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {lista.map((h) => {
                        const sel = hora?.min === h.min;
                        return (
                          <button key={h.min} type="button" onClick={() => elegirHora(h)} disabled={yaPaso(h)}
                            className={`vk-presion py-3 rounded-2xl text-sm font-extrabold tabular-nums cursor-pointer transition-colors whitespace-nowrap ${sel ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:ring-emerald-400'}`}>
                            {h.texto}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {!espera && <AvisoListaEspera onAbrir={() => setEspera(true)} />}
              </div>
            )}
            {espera && (
              <FormListaEspera negocio={{ tipo: 'establecimiento', id: estId, nombre: est.nombre }} fecha={fecha} barberoId={barberoId === CUALQUIERA ? '' : barberoId}
                inicial={{
                  nombre: ['nuevo', 'ficha'].includes(cliente?.tipo) ? [datos.nombre, datos.apellido].filter(Boolean).join(' ') : cliente?.tipo === 'sesion' ? nombreCompleto(cliente.info) : (cliente?.info?.nombre || ''),
                  telefono: normalizarTelefono(telefonoMostrado), email: datos.email || cliente?.info?.email || (String(cliente?.info?.acceso || '').includes('@') ? cliente.info.acceso : ''),
                }}
                onCerrar={() => setEspera(null)} />
            )}
          </div>
        )}

        {/* 4. Servicios */}
        {paso === 'servicios' && (
          <div className="vk-aparecer">
            {!horaSigueLibre && (
              <p className="mb-3 text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Alguien acaba de tomar las {hora?.texto}. <button type="button" onClick={() => ir('hora')} className="font-extrabold underline cursor-pointer">Elige otra hora</button></p>
            )}
            <SelectorServicios servicios={serviciosVista} combos={combosVista} cantidades={cantidades} onCambiar={cambiarCantidad} conteo={conteo} />
            {unidades > 0 && horaSigueLibre && !asignado && (
              <div className="mt-3 text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">
                Estos servicios toman {duracion} min y no alcanzan a las {hora?.texto}.
                {(() => { const op = cercanas(hora.min, (x) => asignar(duracion, tiempos, x), 4); return op.length > 0 && (
                  <span className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-slate-700">Sí caben a las:</span>
                    {op.map((h) => <button key={h.min} type="button" onClick={() => setHora({ min: h.min, texto: h.texto })} className="vk-presion rounded-full bg-emerald-600 text-white px-2.5 py-1 text-xs font-black tabular-nums cursor-pointer">{h.texto}</button>)}
                  </span>
                ); })()}
                <button type="button" onClick={() => ir('hora')} className="mt-2 block font-extrabold underline cursor-pointer">Elegir otra hora</button>
              </div>
            )}
            <div className="h-24" aria-hidden="true" />
            <BarraFija>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-500 font-semibold">{unidades ? `${unidades} ${unidades === 1 ? 'servicio' : 'servicios'} · ${duracion} min` : 'Elige al menos uno'}</p>
                <p className="text-xl font-black text-slate-900 tabular-nums leading-tight">{fmtCOP(total)}<Bs n={total} className="text-slate-500" /></p>
              </div>
              <button type="button" disabled={!unidades || !horaSigueLibre || !asignado} onClick={() => ir(cliente ? 'confirmar' : 'telefono')} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:bg-none disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none">
                Siguiente <ChevronRight size={16} />
              </button>
            </BarraFija>
          </div>
        )}

        {/* 1. Celular */}
        {paso === 'telefono' && (!cerradoAhora || diaPrevio) && (
          <form onSubmit={verificarTelefono} className="vk-aparecer space-y-4">
            {diaPrevio && (
              <div className="vk-aparecer flex items-center gap-2 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 px-3 py-2">
                <CalendarDays size={16} className="text-emerald-600 shrink-0" />
                <p className="flex-1 min-w-0 text-sm font-bold text-emerald-800 truncate">Tu cita: {fechaLarga(diaPrevio)}</p>
                <button type="button" onClick={() => { setDiaPrevio(''); setFecha(''); }} className="vk-presion text-xs font-extrabold text-emerald-700 underline cursor-pointer shrink-0">Cambiar</button>
              </div>
            )}
            <p className="text-sm text-slate-600">Escribe tu celular o tu correo. Si ya eres cliente de {est.nombre || 'este establecimiento'} o de VISARKA, cargamos tus datos solos.</p>
            <CampoCelularOCorreo valor={telefonoMostrado} onChange={setTelefono} pais={est?.pais} />
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal type="submit" cargando={cargando}>Siguiente <ChevronRight size={16} /></BotonPrincipal>
            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1"><ShieldCheck size={12} /> Tu número solo lo ve la barbería que te atiende.</p>
          </form>
        )}

        {/* 5b. Datos del cliente nuevo */}
        {paso === 'datos' && (
          <div className="vk-aparecer space-y-3">
            <p className="text-sm text-slate-600">Es tu primera vez aquí. Déjanos tus datos para agendarte.</p>
            {cliente?.porCorreo && (
              <CampoCelularOCorreo valor={telefonoMostrado} onChange={(v) => setTelefono(v.replace(/[^\d\s]/g, ''))} pais={est?.pais} soloCelular />
            )}
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><UserRound size={13} className="text-blue-600" /> Nombre</span>
                <input value={datos.nombre} onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))} autoComplete="given-name" placeholder="Juan" className={claseCampo(!datos.nombre.trim())} />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 block">Apellido</span>
                <input value={datos.apellido} onChange={(e) => setDatos((d) => ({ ...d, apellido: e.target.value }))} autoComplete="family-name" placeholder="Pérez" className={claseCampo(!datos.apellido.trim())} />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Mail size={13} className="text-blue-600" /> Correo electrónico</span>
              <input type="email" inputMode="email" value={datos.email} onChange={(e) => setDatos((d) => ({ ...d, email: e.target.value }))} autoComplete="email" placeholder="tucorreo@gmail.com" className={claseCampo(!correoValido(datos.email))} />
            </label>
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal onClick={continuarDatos}>Siguiente <ChevronRight size={16} /></BotonPrincipal>
          </div>
        )}

        {/* 6. Confirmar */}
        {paso === 'confirmar' && cliente && (
          <div className="vk-aparecer space-y-3">
            <div className="flex items-center gap-3 bg-vk-suave ring-1 ring-sky-200 rounded-2xl p-3">
              <span className="w-12 h-12 rounded-2xl overflow-hidden bg-vk text-white font-black flex items-center justify-center shrink-0">
                {asignado?.foto || asignado?.fotoUrl ? <img src={asignado.foto || asignado.fotoUrl} alt="" className="w-full h-full object-cover" /> : iniciales(nombreDe(asignado))}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Te atiende</span>
                <span className="block font-black text-slate-900 truncate">{asignado ? nombreDe(asignado) : '—'}</span>
              </span>
            </div>
            <div className="bg-slate-50 rounded-2xl p-3.5 text-sm space-y-1.5">
              <p className="flex items-start gap-2 text-slate-800"><CalendarDays size={15} className="text-blue-600 mt-0.5 shrink-0" /> {mayus(fechaLarga(fecha))} · {hora?.texto}</p>
              <p className="flex items-start gap-2 text-slate-800"><Scissors size={15} className="text-blue-600 mt-0.5 shrink-0" /> <span className="min-w-0 break-words">{elegidos.map((s) => (s.cantidad > 1 ? `${s.nombre} ×${s.cantidad}` : s.nombre)).join(', ')} · {duracion} min</span></p>
              <p className="flex items-start gap-2 text-slate-800"><MapPin size={15} className="text-blue-600 mt-0.5 shrink-0" /> <span className="min-w-0 break-words">{[est.direccion, est.barrio, est.ciudad].filter(Boolean).join(' · ')}</span></p>
              <p className="flex items-start gap-2 text-slate-800"><UserRound size={15} className="text-blue-600 mt-0.5 shrink-0" />
                {cliente.tipo === 'nuevo' || cliente.tipo === 'ficha' ? `${datos.nombre} ${datos.apellido}` : cliente.tipo === 'sesion' ? nombreCompleto(cliente.info) : `${cliente.info.nombre || 'Cliente'} ${cliente.info.inicialApellido ? `${cliente.info.inicialApellido}.` : ''}`} · {telVisible()}
              </p>
              <p className="flex items-center justify-between font-black text-slate-900 pt-1.5 border-t border-slate-200"><span>Total</span><span className="tabular-nums text-right">{fmtCOP(total)}<Bs n={total} className="text-slate-500" /></span></p>
            </div>
            <SeccionPago
              est={est} total={total} anticipo={anticipo} obligatorio={obligatorio} porcentaje={reglas.anticipo.porcentaje}
              metodos={metodos} modo={modo} onModo={(m) => { setModoPago(m); setError(''); }}
              metodoSel={metodoUsado} onMetodo={(n) => { setMetodoSel(n); setError(''); }} comprobante={comprobante} onComprobante={setComprobante}
              copiado={copiado} onCopiar={(t, k) => { navigator.clipboard?.writeText(t).catch(() => {}); setCopiado(k); setTimeout(() => setCopiado(''), 1500); }}
            />
            {politica && <p className="text-[11px] text-slate-500 text-center">{politica}</p>}
            {!horaSigueLibre && <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Alguien acaba de tomar las {hora?.texto}. Al confirmar te pediremos otra hora.</p>}
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal onClick={confirmar} cargando={cargando} disabled={sinMetodosParaAnticipo || (montoPagar > 0 && !comprobante)}>{!cargando && <Check size={17} strokeWidth={3} />} {montoPagar > 0 ? 'Enviar comprobante y reservar' : 'Confirmar cita'}</BotonPrincipal>
          </div>
        )}
      </div>
    </div>
  );
}

// «Avísame si se libera»: el cliente queda en la lista de espera de la barbería para ese día.
// Pago de la reserva: en el establecimiento, o en línea (anticipo o total) con comprobante.
function CalendarioDias({ dias, hoy, fecha, onElegir, oscuro = false }) {
  const [mesElegido, setMesElegido] = useState(null);
  const orden = [...dias].sort();
  const primerDia = orden[0] || '';
  const ultimoDia = orden[orden.length - 1] || '';
  const inicioMesActual = new Date(desdeFecha(hoy).getFullYear(), desdeFecha(hoy).getMonth(), 1);
  const mes = mesElegido || (primerDia ? new Date(desdeFecha(primerDia).getFullYear(), desdeFecha(primerDia).getMonth(), 1) : inicioMesActual);
  const puedeAtras = mes > inicioMesActual;
  const limiteMes = ultimoDia ? new Date(desdeFecha(ultimoDia).getFullYear(), desdeFecha(ultimoDia).getMonth(), 1) : inicioMesActual;
  const puedeAdelante = mes < limiteMes;
  const moverMes = (n) => setMesElegido(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const desfase = (mes.getDay() + 6) % 7;
  const totalDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas = [...Array(desfase).fill(null), ...Array.from({ length: totalDias }, (_, n) => aFecha(new Date(mes.getFullYear(), mes.getMonth(), n + 1)))];
  const disponiblesEnMes = celdas.filter((f) => f && dias.has(f)).length;
  const flecha = oscuro ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-slate-100 text-slate-700';
  return (
    <>
      <div className="flex items-center justify-between mb-3">
        <button type="button" onClick={() => moverMes(-1)} disabled={!puedeAtras} aria-label="Mes anterior" className={`vk-presion w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-30 cursor-pointer ${flecha}`}><ChevronLeft size={18} /></button>
        <div className="text-center">
          <p className={`text-lg font-black ${oscuro ? 'text-white' : 'text-slate-900'}`}>{mayus(mes.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }))}</p>
          <p className={`text-[11px] font-bold ${oscuro ? 'text-emerald-300' : 'text-emerald-600'}`}>{disponiblesEnMes ? `${disponiblesEnMes} ${disponiblesEnMes === 1 ? 'día disponible' : 'días disponibles'}` : 'Sin días libres este mes'}</p>
        </div>
        <button type="button" onClick={() => moverMes(1)} disabled={!puedeAdelante} aria-label="Mes siguiente" className={`vk-presion w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-30 cursor-pointer ${flecha}`}><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center mb-1.5">
        {DIAS_SEMANA.map((d, n) => <span key={n} className={`text-[11px] font-extrabold ${oscuro ? 'text-slate-500' : 'text-slate-400'}`}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {celdas.map((f, n) => {
          if (!f) return <span key={`v${n}`} />;
          const libre = dias.has(f);
          const pasado = f < hoy;
          const sel = f === fecha;
          const esHoy = f === hoy;
          const estilo = sel ? 'bg-vk text-white shadow-lg shadow-sky-500/30 scale-105'
            : libre ? (oscuro ? 'vk-presion bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-400/25 hover:ring-emerald-300 hover:shadow-[0_0_18px_rgba(52,211,153,0.35)] cursor-pointer'
              : 'vk-presion bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 hover:ring-emerald-400 cursor-pointer')
              : oscuro ? (pasado ? 'text-slate-700' : 'text-slate-600 bg-white/[0.03]') : (pasado ? 'text-slate-300' : 'text-slate-400 bg-slate-50/60');
          return (
            <button key={f} type="button" disabled={!libre} onClick={() => onElegir(f)}
              aria-label={`${fechaLarga(f)}${libre ? ', disponible' : ', no disponible'}`}
              className={`relative aspect-square rounded-xl sm:rounded-2xl flex flex-col items-center justify-center text-sm sm:text-base font-black tabular-nums transition-all ${estilo}`}>
              {Number(f.slice(8))}
              {esHoy && <span className={`absolute bottom-0.5 sm:bottom-1 text-[8px] sm:text-[9px] font-extrabold uppercase ${sel ? 'text-sky-100' : libre ? (oscuro ? 'text-emerald-300' : 'text-emerald-600') : (oscuro ? 'text-slate-500' : 'text-slate-400')}`}>Hoy</span>}
              {libre && !sel && !esHoy && <span className={`absolute bottom-1 sm:bottom-1.5 w-1 h-1 rounded-full ${oscuro ? 'bg-emerald-300' : 'bg-emerald-500'}`} />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
        <div className={`flex items-center gap-3 text-[11px] font-bold ${oscuro ? 'text-slate-400' : 'text-slate-500'}`}>
          <span className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded ${oscuro ? 'bg-emerald-400/30 ring-1 ring-emerald-400/60' : 'bg-emerald-100 ring-1 ring-emerald-300'}`} /> Abierto</span>
          <span className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded ${oscuro ? 'bg-white/10' : 'bg-slate-100'}`} /> Cerrado</span>
        </div>
        {primerDia && (
          <button type="button" onClick={() => onElegir(primerDia)} className={`vk-presion text-xs font-extrabold rounded-full px-3 py-1.5 cursor-pointer ${oscuro ? 'text-emerald-200 bg-emerald-400/15 ring-1 ring-emerald-400/40' : 'text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200'}`}>
            Próximo: {primerDia === hoy ? 'hoy' : fechaCorta(primerDia)}
          </button>
        )}
      </div>
    </>
  );
}

// Establecimiento cerrado: "luces apagadas", sin pedir celular ni correo; primero se elige otro día.
function EstablecimientoCerrado({ est, horario, dias, hoy, onElegir }) {
  const hoyNoAbre = !horario.abierto;
  return (
    <div className="vk-aparecer">
      <div className="relative bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 px-4 sm:px-6 pt-7 pb-5 sm:pb-6 lg:grid lg:grid-cols-[0.9fr_1.1fr] lg:gap-6 lg:items-start">
        {/* resplandor apagado */}
        <span aria-hidden className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-amber-300/10 blur-3xl animate-pulse" />
        <div className="relative text-center lg:text-left lg:pt-4">
          <div className="relative mx-auto lg:mx-0 w-20 h-20">
            <span aria-hidden className="absolute inset-0 rounded-full bg-amber-200/10 blur-xl" />
            <span className="relative w-20 h-20 rounded-full bg-slate-800 ring-1 ring-white/10 flex items-center justify-center shadow-inner">
              <Lightbulb size={36} className="text-slate-500" />
            </span>
            <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-rose-500/90 ring-4 ring-slate-950 flex items-center justify-center"><Moon size={14} className="text-white" /></span>
          </div>
          <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-rose-300/90">Cerrado ahora</p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-white leading-tight">{hoyNoAbre ? `Hoy ${est.nombre || 'el establecimiento'} no abre` : `${est.nombre || 'El establecimiento'} ya cerró por hoy`}</p>
          <p className="mt-2 text-sm text-slate-400">{hoyNoAbre ? 'Las luces están apagadas.' : `Hoy atendió hasta las ${hora12(horario.fin)}.`} Elige otro día en el calendario y te agendamos en un momento.</p>
          <div className="hidden lg:flex mt-5 items-center gap-2 text-xs font-bold text-slate-500"><CalendarDays size={14} /> Los días en verde están abiertos</div>
        </div>
        <div className="relative mt-5 lg:mt-0 rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-3 sm:p-4 backdrop-blur">
          {dias.size ? <CalendarioDias dias={dias} hoy={hoy} fecha="" onElegir={onElegir} oscuro />
            : <p className="text-center text-sm font-bold text-slate-400 py-8">Por ahora no hay días con agenda abierta.</p>}
        </div>
      </div>
    </div>
  );
}

function SeccionPago({ est, total, anticipo, obligatorio, porcentaje, metodos, modo, onModo, metodoSel, onMetodo, comprobante, onComprobante, copiado, onCopiar }) {
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const opciones = anticipo > 0
    ? [['anticipo', `Pagar anticipo · ${fmtCOP(anticipo)}`, `${porcentaje} % ahora, el resto en el establecimiento`], ...(anticipo < total ? [['total', `Pagar todo · ${fmtCOP(total)}`, 'Y no pagas nada al llegar']] : [])]
    : [['establecimiento', 'Pagar en el establecimiento', 'Pagas al terminar tu servicio'], ...(metodos.length ? [['total', `Pagar ahora · ${fmtCOP(total)}`, 'Transfiere y sube el comprobante']] : [])];
  const monto = modo === 'total' ? total : modo === 'anticipo' ? anticipo : 0;
  const elegirFoto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setCargandoFoto(true);
    try { onComprobante(await comprimirFoto(f, 1000, 0.6)); } catch (err) { console.error(err); } finally { setCargandoFoto(false); }
  };
  if (anticipo > 0 && !metodos.length) {
    return (
      <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">
        <p className="font-black">Este servicio pide anticipo obligatorio</p>
        <p className="text-xs mt-0.5">{est.nombre} aún no tiene métodos de pago en línea. Escríbele por WhatsApp para reservarlo.</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl ring-1 ring-slate-200 p-3 space-y-3">
      <p className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Wallet size={15} className="text-blue-600" /> ¿Cómo quieres pagar?</p>
      {obligatorio && <p className="text-[11px] font-bold text-orange-800 bg-orange-50 ring-1 ring-orange-200 rounded-xl px-2.5 py-1.5">Tienes servicios con anticipo obligatorio: se reservan pagando en línea.</p>}
      <div className="grid gap-2">
        {opciones.map(([id, t, sub]) => (
          <button key={id} type="button" onClick={() => onModo(id)} className={`vk-presion text-left rounded-2xl px-3 py-2.5 ring-1 flex items-center gap-2.5 cursor-pointer ${modo === id ? 'bg-vk-suave ring-blue-500 ring-2' : 'bg-white ring-slate-200'}`}>
            <span className={`w-4 h-4 rounded-full ring-2 shrink-0 ${modo === id ? 'bg-blue-600 ring-blue-200' : 'ring-slate-300'}`} />
            <span className="min-w-0"><span className="block text-sm font-extrabold text-slate-900">{id === 'establecimiento' ? <span className="inline-flex items-center gap-1"><Store size={14} /> {t}</span> : t}</span><span className="block text-[11px] text-slate-500">{sub}</span></span>
          </button>
        ))}
      </div>
      {monto > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-slate-600">1. Paga {fmtCOP(monto)}{tasaBsFija() ? ` (${fmtBs(monto)})` : ''} a una de estas cuentas</p>
          <div className="grid gap-2">
            {metodos.map((m, n) => {
              const def = metodoDe(est.pais, m.tipo);
              const sel = metodoSel === n;
              return (
                <div key={n} className={`rounded-2xl ring-1 p-2.5 ${sel ? 'ring-2 ring-emerald-500 bg-emerald-50/60' : 'ring-slate-200 bg-slate-50'}`}>
                  <button type="button" onClick={() => onMetodo(n)} className="w-full flex items-center justify-between gap-2 text-left cursor-pointer">
                    <span className="text-sm font-black text-slate-900">{def?.nombre || m.tipo}</span>
                    <span className={`text-[11px] font-extrabold rounded-full px-2 py-0.5 ${sel ? 'bg-emerald-600 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>{sel ? '✓ Pagué aquí' : 'Pagué aquí'}</span>
                  </button>
                  <div className="mt-1.5 space-y-0.5">
                    {lineasMetodo(m, est.pais).map((l) => <p key={l} className="text-xs text-slate-700 break-words">{l}</p>)}
                  </div>
                  <button type="button" onClick={() => onCopiar(m.dato, `m${n}`)} className="mt-1.5 text-[11px] font-extrabold text-blue-700 inline-flex items-center gap-1 cursor-pointer"><Copy size={12} /> {copiado === `m${n}` ? '¡Copiado!' : `Copiar ${def?.dato?.etiqueta?.toLowerCase() || 'dato'}`}</button>
                </div>
              );
            })}
          </div>
          <p className="text-xs font-bold text-slate-600">2. Sube la foto del comprobante</p>
          <label className={`relative flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 cursor-pointer ${comprobante ? 'border-emerald-300 bg-emerald-50/50' : 'border-blue-200 bg-blue-50/40'}`}>
            {comprobante ? <img src={comprobante} alt="Comprobante" className="h-28 rounded-xl object-contain" /> : <span className="text-sm font-extrabold text-blue-700 flex items-center gap-1.5">{cargandoFoto ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={17} />} Subir comprobante</span>}
            <input type="file" accept="image/*" onChange={elegirFoto} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Subir comprobante de pago" />
          </label>
          {comprobante && <button type="button" onClick={() => onComprobante('')} className="text-[11px] font-bold text-slate-500 underline cursor-pointer">Cambiar foto</button>}
          <p className="text-[11px] text-slate-500">Tu cita queda «pendiente por aprobar» hasta que {est.nombre} revise el pago.</p>
        </div>
      )}
    </div>
  );
}
