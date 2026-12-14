import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where, addDoc, serverTimestamp } from 'firebase/firestore';
import {
  ChevronLeft, ChevronRight, Check, Loader2, Scissors, Phone, MapPin, UserRound, Mail, Clock, CalendarDays,
  Sun, Sunset, Moon, ShieldCheck, PartyPopper, LogIn, LogOut, Users, Sparkles,
} from 'lucide-react';
import { dbCliente as db } from '../components/firebase';
import ModalAccesoCliente from '../clientes/ModalAccesoCliente';
import { usePopularidad } from '../clientes/popularidad';
import SelectorServicios, { BarraFija } from '../clientes/SelectorServicios';
import { fmtCOP } from '../clientes/servicios';
import { buscarClientePorTelefono, correoValido, normalizarTelefono, nombreCompleto } from '../clientes/cuentaCliente';
import { iniciales } from '../clientes/profesionalesInfo';
import { duracionDe, estadoDe, hora12, minutosDe, turnoBarbero } from './utilBarberia';
import { hayCupo } from './membresia';
import { fijarMoneda } from '../components/ubicacion/moneda';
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
const DIAS_AGENDA = 90; // hasta cuándo se puede reservar
const PASO_MIN = 30;
const CUALQUIERA = '*';

const nombreDe = (b) => [b?.nombre, b?.apellido].filter(Boolean).join(' ').trim() || 'Barbero';

const PASOS = [
  ['barbero', 'Barbero'],
  ['dia', 'Día'],
  ['hora', 'Hora'],
  ['servicios', 'Servicios'],
  ['telefono', 'Tus datos'],
  ['confirmar', 'Confirmar'],
];
const indicePaso = (p) => (p === 'datos' ? 4 : PASOS.findIndex(([id]) => id === p));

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

// Rangos ocupados [inicio, fin) del barbero ese día (citas y bloqueos).
const ocupadosDe = (citas, barberoId) => citas
  .filter((c) => (c.barberoId || c.profesionalId) === barberoId && !['cancelada', 'inasistente'].includes(estadoDe(c)))
  .map((c) => { const i = minutosDe(c.hora); return i == null ? null : [i, i + duracionDe(c)]; })
  .filter(Boolean);
const libreEntre = (ocupados, ini, fin) => ocupados.every(([a, b]) => fin <= a || ini >= b);

export default function FlujoReservaBarberia({ est, estId, equipo, sesion }) {
  const navigate = useNavigate();
  const hoy = hoyLocal();
  const raiz = useRef(null);
  fijarMoneda(monedaBarberia(est));
  const conteo = usePopularidad(db, estId);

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
      paquete: false,
    })), [est]);

  const [paso, setPaso] = useState('barbero');
  const [barberoId, setBarberoId] = useState('');
  const [mesElegido, setMesElegido] = useState(null);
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
  const diasDisponibles = useMemo(() => {
    const set = new Set();
    if (!candidatos.length) return set;
    const base = desdeFecha(hoy);
    const ahora = minutosAhora();
    for (let n = 0; n < DIAS_AGENDA; n += 1) {
      const f = aFecha(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
      const ok = candidatos.some((b) => {
        const t = turnoBarbero(est, b.id, f);
        return t.trabaja && (f > hoy || t.fin - PASO_MIN > ahora);
      });
      if (ok) set.add(f);
    }
    return set;
  }, [candidatos, est, hoy]);
  const primerDia = useMemo(() => [...diasDisponibles].sort()[0] || '', [diasDisponibles]);
  const ultimoDia = useMemo(() => [...diasDisponibles].sort().pop() || '', [diasDisponibles]);

  const inicioMesActual = new Date(desdeFecha(hoy).getFullYear(), desdeFecha(hoy).getMonth(), 1);
  const mes = mesElegido || (primerDia ? new Date(desdeFecha(primerDia).getFullYear(), desdeFecha(primerDia).getMonth(), 1) : inicioMesActual);
  const puedeAtras = mes > inicioMesActual;
  const limiteMes = ultimoDia ? new Date(desdeFecha(ultimoDia).getFullYear(), desdeFecha(ultimoDia).getMonth(), 1) : inicioMesActual;
  const puedeAdelante = mes < limiteMes;
  const moverMes = (n) => setMesElegido(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const celdas = (() => {
    const desfase = (mes.getDay() + 6) % 7;
    const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    return [...Array(desfase).fill(null), ...Array.from({ length: dias }, (_, n) => aFecha(new Date(mes.getFullYear(), mes.getMonth(), n + 1)))];
  })();
  const disponiblesEnMes = celdas.filter((f) => f && diasDisponibles.has(f)).length;

  // Horas libres del día: inicio cada 30 min dentro del turno, sin chocar con citas o bloqueos.
  const cargandoHoras = !!fecha && citasDia.fecha !== fecha;
  const horas = useMemo(() => {
    if (!fecha || cargandoHoras) return [];
    const ahora = minutosAhora();
    const mapa = new Map();
    candidatos.forEach((b) => {
      const t = turnoBarbero(est, b.id, fecha);
      if (!t.trabaja) return;
      const ocupados = ocupadosDe(citasDia.lista, b.id);
      for (let m = Math.ceil(t.inicio / PASO_MIN) * PASO_MIN; m + PASO_MIN <= t.fin; m += PASO_MIN) {
        if (fecha === hoy && m <= ahora + 10) continue;
        if (!libreEntre(ocupados, m, m + PASO_MIN)) continue;
        if (!mapa.has(m)) mapa.set(m, []);
        mapa.get(m).push(b.id);
      }
    });
    return [...mapa.entries()].sort((a, b) => a[0] - b[0]).map(([min, ids]) => ({ min, texto: hora12(min), ids }));
  }, [fecha, cargandoHoras, candidatos, est, citasDia, hoy]);
  const franjas = [
    ['Mañana', Sun, horas.filter((h) => h.min < 12 * 60)],
    ['Tarde', Sunset, horas.filter((h) => h.min >= 12 * 60 && h.min < 18 * 60)],
    ['Noche', Moon, horas.filter((h) => h.min >= 18 * 60)],
  ].filter(([, , l]) => l.length);
  const horaSigueLibre = !hora || cargandoHoras || horas.some((h) => h.min === hora.min);

  const elegidos = servicios.filter((s) => cantidades[s.id] > 0).map((s) => ({ ...s, cantidad: cantidades[s.id] }));
  const unidades = elegidos.reduce((a, s) => a + s.cantidad, 0);
  const total = elegidos.reduce((a, s) => a + s.precio * s.cantidad, 0);
  const duracion = Math.max(PASO_MIN, elegidos.reduce((a, s) => a + s.duracionMin * s.cantidad, 0));
  const cambiarCantidad = (id, d) => setCantidades((c) => ({ ...c, [id]: Math.max(0, Math.min(10, (c[id] || 0) + d)) }));

  // Barbero que atiende: el elegido o, con "cualquiera", el primero que tenga todo el tiempo libre.
  const asignado = useMemo(() => {
    if (!hora) return null;
    const lista = barberoId === CUALQUIERA ? equipo : equipo.filter((b) => b.id === barberoId);
    const conTiempo = lista.find((b) => {
      const t = turnoBarbero(est, b.id, fecha);
      return t.trabaja && hora.min + duracion <= t.fin && libreEntre(ocupadosDe(citasDia.lista, b.id), hora.min, hora.min + duracion);
    });
    return conTiempo || null;
  }, [hora, barberoId, equipo, est, fecha, citasDia, duracion]);

  const perfilSesion = sesion?.usuario && sesion?.perfil ? sesion.perfil : null;
  const telefonoMostrado = telefono || (perfilSesion?.telefono || '');
  const ir = (p) => { setError(''); setMostrarErrores(false); setPaso(p); };

  const elegirBarbero = (id) => { setBarberoId(id); setFecha(''); setHora(null); setMesElegido(null); ir('dia'); };
  const elegirDia = (f) => { setFecha(f); setHora(null); ir('hora'); };
  const elegirHora = (h) => { setHora(h); ir('servicios'); };

  const verificarTelefono = async (e) => {
    e?.preventDefault();
    const tel = normalizarTelefono(telefonoMostrado);
    if (tel.length < 10) return setError('Escribe tu número de celular (10 dígitos).');
    setCargando(true);
    setError('');
    try {
      if (perfilSesion && normalizarTelefono(perfilSesion.telefono) === tel) {
        setCliente({ tipo: 'sesion', info: perfilSesion });
        ir('confirmar');
      } else {
        const info = await buscarClientePorTelefono(tel);
        if (info) { setCliente({ tipo: 'registrado', info }); ir('confirmar'); } else { setCliente({ tipo: 'nuevo' }); ir('datos'); }
      }
    } catch (err) {
      console.error(err);
      setError('No pudimos verificar tu número. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const faltan = () => [
    ...(datos.nombre.trim() ? [] : ['Nombre']),
    ...(datos.apellido.trim() ? [] : ['Apellido']),
    ...(correoValido(datos.email) ? [] : ['Correo']),
  ];
  const continuarDatos = () => {
    setMostrarErrores(true);
    const f = faltan();
    if (f.length) return setError(`Completa: ${f.join(', ')}.`);
    ir('confirmar');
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
    return { clienteNombre: nombre, nombreCliente: nombre, clienteTelefono: tel, telefono: tel, clienteEmail: correo, correo, reservaInvitado: true };
  };

  const confirmar = async () => {
    if (cargando) return;
    if (!horaSigueLibre) { setHora(null); ir('hora'); return; }
    if (!asignado) { setError(`No alcanza el tiempo para ${duracion} min a las ${hora.texto}. Elige otra hora o menos servicios.`); return; }
    setCargando(true);
    setError('');
    try {
      if (!(await hayCupo(est, estId, fecha, 'enlace'))) {
        setError('Esta barbería ya no tiene cupos en línea ese día. Elige otro día.');
        return;
      }
      const lista = elegidos.flatMap((s) => Array.from({ length: s.cantidad }, () => ({
        nombre: s.nombre, precio: s.precio, duracion: s.duracionMin, ...(s.color ? { color: s.color } : {}),
      })));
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
        fecha,
        fechaStr: fecha,
        hora: hora.texto,
        estado: 'confirmada',
        tipo: 'establecimiento',
        tipoReserva: 'link_barberia',
        createdAt: new Date().toISOString(),
        creadoEn: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'citas'), cita);
      setCitaCreada({ id: ref.id, ...cita, fotoBarbero: asignado.foto || asignado.fotoUrl || '' });
      setPaso('exito');
    } catch (err) {
      console.error(err);
      setError('No se pudo agendar. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const reiniciar = () => {
    setCitaCreada(null); setBarberoId(''); setFecha(''); setHora(null); setCantidades({}); setCliente(null); setTelefono('');
    setDatos({ nombre: '', apellido: '', email: '' }); ir('barbero');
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
          <p className="relative text-sm text-sky-100 mt-1 max-w-sm mx-auto">Tu cita en <b className="text-white">{est.nombre}</b> quedó agendada.</p>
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
              <p className="flex items-center justify-between font-black text-slate-900 pt-1 border-t border-slate-200"><span>Total</span><span className="tabular-nums">{fmtCOP(citaCreada.precioTotal)}</span></p>
            </div>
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
          modoInicial={cliente?.tipo === 'nuevo' ? 'registro' : 'telefono'}
          perfilActual={cliente?.tipo === 'nuevo' ? { nombre: datos.nombre, apellido: datos.apellido, email: datos.email, telefono: normalizarTelefono(telefonoMostrado) } : null}
          encontradoInicial={cliente?.tipo === 'registrado' ? cliente.info : null}
          telefonoInicial={normalizarTelefono(telefonoMostrado)}
          titulo="Tus citas"
          onCerrar={() => setAcceso(false)}
          onListo={() => { setAcceso(false); navigate('/cliente?seccion=servicios'); }}
        />
      </div>
    );
  }

  const i = indicePaso(paso);
  const volver = { dia: 'barbero', hora: 'dia', servicios: 'hora', telefono: 'servicios', datos: 'telefono', confirmar: cliente?.tipo === 'nuevo' ? 'datos' : 'telefono' }[paso];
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
              {{ barbero: '¿Con quién te quieres atender?', dia: 'Elige el día', hora: 'Elige la hora', servicios: '¿Qué te quieres hacer?', telefono: 'Tu número de celular', datos: 'Tus datos', confirmar: 'Confirma tu cita' }[paso]}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-1.5 mt-3" aria-hidden="true">
          {PASOS.map(([id], n) => (
            <span key={id} className={`h-1.5 rounded-full transition-colors duration-300 ${n < i ? 'bg-emerald-500' : n === i ? 'bg-vk' : 'bg-slate-200'}`} />
          ))}
        </div>
        {paso !== 'barbero' && (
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
                <div className="flex items-center justify-between mb-3">
                  <button type="button" onClick={() => moverMes(-1)} disabled={!puedeAtras} aria-label="Mes anterior" className="vk-presion w-10 h-10 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronLeft size={18} /></button>
                  <div className="text-center">
                    <p className="text-lg font-black text-slate-900">{mayus(mes.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }))}</p>
                    <p className="text-[11px] font-bold text-emerald-600">{disponiblesEnMes ? `${disponiblesEnMes} ${disponiblesEnMes === 1 ? 'día disponible' : 'días disponibles'}` : 'Sin días libres este mes'}</p>
                  </div>
                  <button type="button" onClick={() => moverMes(1)} disabled={!puedeAdelante} aria-label="Mes siguiente" className="vk-presion w-10 h-10 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronRight size={18} /></button>
                </div>
                <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center mb-1.5">
                  {DIAS_SEMANA.map((d, n) => <span key={n} className="text-[11px] font-extrabold text-slate-400">{d}</span>)}
                </div>
                <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                  {celdas.map((f, n) => {
                    if (!f) return <span key={`v${n}`} />;
                    const libre = diasDisponibles.has(f);
                    const pasado = f < hoy;
                    const sel = f === fecha;
                    const esHoy = f === hoy;
                    return (
                      <button key={f} type="button" disabled={!libre} onClick={() => elegirDia(f)}
                        aria-label={`${fechaLarga(f)}${libre ? ', disponible' : ', no disponible'}`}
                        className={`relative aspect-square rounded-xl sm:rounded-2xl flex flex-col items-center justify-center text-sm sm:text-base font-black tabular-nums transition-all ${
                          sel ? 'bg-vk text-white shadow-lg shadow-sky-500/30 scale-105'
                            : libre ? 'vk-presion bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 hover:ring-emerald-400 cursor-pointer'
                              : pasado ? 'text-slate-300' : 'text-slate-400 bg-slate-50/60'
                        }`}>
                        {Number(f.slice(8))}
                        {esHoy && <span className={`absolute bottom-0.5 sm:bottom-1 text-[8px] sm:text-[9px] font-extrabold uppercase ${sel ? 'text-sky-100' : libre ? 'text-emerald-600' : 'text-slate-400'}`}>Hoy</span>}
                        {libre && !sel && !esHoy && <span className="absolute bottom-1 sm:bottom-1.5 w-1 h-1 rounded-full bg-emerald-500" />}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
                  <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-100 ring-1 ring-emerald-300" /> Abierto</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-100" /> Cerrado</span>
                  </div>
                  {primerDia && (
                    <button type="button" onClick={() => elegirDia(primerDia)} className="vk-presion text-xs font-extrabold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200 rounded-full px-3 py-1.5 cursor-pointer">
                      Próximo: {primerDia === hoy ? 'hoy' : fechaCorta(primerDia)}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* 3. Hora */}
        {paso === 'hora' && (
          <div className="vk-aparecer">
            <p className="text-sm text-slate-600 mb-3"><b className="text-slate-900">{mayus(fechaLarga(fecha))}</b>{fecha === hoy ? ' · desde ahora' : ''}</p>
            {cargandoHoras ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{Array.from({ length: 8 }, (_, n) => <div key={n} className="vk-esqueleto h-12 rounded-2xl" />)}</div>
            ) : horas.length === 0 ? (
              <div className="text-center py-8">
                <p className="font-black text-slate-900">Ya no quedan horas libres este día</p>
                <button type="button" onClick={() => ir('dia')} className="vk-presion mt-3 text-sm font-extrabold text-blue-700 bg-blue-50 rounded-full px-4 py-2 cursor-pointer">Elegir otro día</button>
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
                          <button key={h.min} type="button" onClick={() => elegirHora(h)}
                            className={`vk-presion py-3 rounded-2xl text-sm font-extrabold tabular-nums cursor-pointer transition-colors whitespace-nowrap ${sel ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:ring-emerald-400'}`}>
                            {h.texto}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. Servicios */}
        {paso === 'servicios' && (
          <div className="vk-aparecer">
            {!horaSigueLibre && (
              <p className="mb-3 text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Alguien acaba de tomar las {hora?.texto}. <button type="button" onClick={() => ir('hora')} className="font-extrabold underline cursor-pointer">Elige otra hora</button></p>
            )}
            <SelectorServicios servicios={servicios} cantidades={cantidades} onCambiar={cambiarCantidad} conteo={conteo} />
            {unidades > 0 && horaSigueLibre && !asignado && (
              <p className="mt-3 text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Estos servicios toman {duracion} min y no alcanzan a las {hora?.texto}. <button type="button" onClick={() => ir('hora')} className="font-extrabold underline cursor-pointer">Elige otra hora</button></p>
            )}
            <div className="h-24" aria-hidden="true" />
            <BarraFija>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-500 font-semibold">{unidades ? `${unidades} ${unidades === 1 ? 'servicio' : 'servicios'} · ${duracion} min` : 'Elige al menos uno'}</p>
                <p className="text-xl font-black text-slate-900 tabular-nums">{fmtCOP(total)}</p>
              </div>
              <button type="button" disabled={!unidades || !horaSigueLibre || !asignado} onClick={() => ir('telefono')} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:bg-none disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none">
                Siguiente <ChevronRight size={16} />
              </button>
            </BarraFija>
          </div>
        )}

        {/* 5. Celular */}
        {paso === 'telefono' && (
          <form onSubmit={verificarTelefono} className="vk-aparecer space-y-4">
            <p className="text-sm text-slate-600">Con tu número revisamos si ya eres cliente VISARKA para no pedirte los datos otra vez.</p>
            <label className="block">
              <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Phone size={13} className="text-blue-600" /> Celular</span>
              <div className="flex items-center gap-2 bg-slate-50 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white rounded-2xl px-3.5">
                <span className="text-base font-bold text-slate-500">🇨🇴 +57</span>
                <input autoFocus name="telefono" type="tel" inputMode="numeric" autoComplete="tel-national" value={telefonoMostrado}
                  onChange={(e) => setTelefono(e.target.value.replace(/[^\d\s]/g, '').slice(0, 14))} placeholder="300 000 0000"
                  className="flex-1 min-w-0 bg-transparent py-3.5 text-lg font-black tracking-wide text-slate-900 outline-none placeholder:text-slate-300 placeholder:font-bold" />
              </div>
            </label>
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal type="submit" cargando={cargando}>Siguiente <ChevronRight size={16} /></BotonPrincipal>
            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1"><ShieldCheck size={12} /> Tu número solo lo ve la barbería que te atiende.</p>
          </form>
        )}

        {/* 5b. Datos del cliente nuevo */}
        {paso === 'datos' && (
          <div className="vk-aparecer space-y-3">
            <p className="text-sm text-slate-600">Es tu primera vez en VISARKA. Déjanos tus datos para agendarte.</p>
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
                {cliente.tipo === 'nuevo' ? `${datos.nombre} ${datos.apellido}` : cliente.tipo === 'sesion' ? nombreCompleto(cliente.info) : `${cliente.info.nombre || 'Cliente'} ${cliente.info.inicialApellido ? `${cliente.info.inicialApellido}.` : ''}`} · {normalizarTelefono(telefonoMostrado)}
              </p>
              <p className="flex items-center justify-between font-black text-slate-900 pt-1.5 border-t border-slate-200"><span>Total</span><span className="tabular-nums">{fmtCOP(total)}</span></p>
            </div>
            <p className="text-[11px] text-slate-500 text-center">Pagas en la barbería al terminar tu servicio.</p>
            {!horaSigueLibre && <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Alguien acaba de tomar las {hora?.texto}. Al confirmar te pediremos otra hora.</p>}
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal onClick={confirmar} cargando={cargando}>{!cargando && <Check size={17} strokeWidth={3} />} Confirmar cita</BotonPrincipal>
          </div>
        )}
      </div>
    </div>
  );
}
