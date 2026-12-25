import React, { useEffect, useMemo, useRef, useState } from 'react';
import AvisoCorreoReserva from '../components/AvisoCorreoReserva';
import { useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  ChevronLeft, ChevronRight, Check, Loader2, Scissors, Phone, MapPin, Building2,
  Landmark, Car, UserRound, Mail, Clock, CalendarDays, Sun, Sunset, Moon, Home, PencilLine, ShieldCheck, PartyPopper, LogIn, LogOut,
} from 'lucide-react';
import { dbCliente as db } from '../components/firebase';
import { horaAMinutos } from '../pages/profesionales/agenda/agendaUtils';
import FormularioDatosCliente from './FormularioDatosCliente';
import ModalAccesoCliente from './ModalAccesoCliente';
import { usePopularidad } from './popularidad';
import SelectorServicios, { BarraFija } from './SelectorServicios';
import { fmtCOP, leerServicios, serviciosParaGuardar } from './servicios';
import { combosDe, filasCombo } from '../barberias/combos';
import { fijarMoneda, fijarPais, moneda, monedaDePais } from '../components/ubicacion/moneda';
import {
  PERFIL_VACIO, CAMPOS_DIRECCION, camposFaltantes, camposFaltantesDe, correoValido, normalizarTelefono,
  buscarClientePorTelefono, buscarClientePorCorreo, datosClienteParaCita, nombreCompleto,
} from './cuentaCliente';
import { iniciales } from './profesionalesInfo';
import { avisarCita } from '../components/correosCitas';
import { AvisoListaEspera, FormListaEspera } from '../components/espera/ListaEsperaCliente';
import { buscarFichaCliente, guardarFichaCliente, direccionCorta, esCorreo, telefonoPorCorreo } from './fichasReserva';
import CampoCelularOCorreo from '../components/ubicacion/CampoCelularOCorreo';

/*
  Reserva paso a paso con un profesional:
  1 día (calendario) → 2 hora → 3 servicios (+/-) → 4 celular → 5 dirección/datos → 6 confirmar → ¡listo!
*/

const aFecha = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoyLocal = () => aFecha(new Date());
const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const desdeFecha = (f) => { const [y, m, d] = f.split('-').map(Number); return new Date(y, m - 1, d); };
const fechaLarga = (f) => desdeFecha(f).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fechaCorta = (f) => desdeFecha(f).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ');
const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// El celular va primero: el link reconoce al cliente, carga sus datos y pregunta a qué dirección ir.
const PASOS = [
  ['telefono', 'Tus datos'],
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

export default function FlujoReserva({ barberoId, prof, sesion }) {
  const navigate = useNavigate();
  fijarMoneda(monedaDePais(prof?.pais));
  fijarPais(prof?.pais);
  const conteo = usePopularidad(db, barberoId);
  const hoy = hoyLocal();
  const nombreProf = prof ? ([prof.nombre, prof.apellido].filter(Boolean).join(' ').trim() || 'Profesional') : '';
  const fotoProf = prof?.foto || prof?.fotoUrl || '';

  const [servicios, setServicios] = useState(null);
  const [slots, setSlots] = useState(null);
  const [citasDia, setCitasDia] = useState({ fecha: '', lista: [] });

  const [paso, setPaso] = useState('telefono');
  const [mesElegido, setMesElegido] = useState(null);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [cantidades, setCantidades] = useState({});

  const [telefono, setTelefono] = useState('');
  const [cliente, setCliente] = useState(null); // { tipo: 'sesion' | 'registrado' | 'nuevo', info }
  const [usarRegistrada, setUsarRegistrada] = useState(true);
  const [idxDir, setIdxDir] = useState(0); // dirección guardada elegida (cliente con ficha)
  const [datos, setDatos] = useState(PERFIL_VACIO);
  const [mostrarErrores, setMostrarErrores] = useState(false);

  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  // Cada minuto se recalcula: nunca se ofrecen horas que ya pasaron.
  const [tic, setTic] = useState(0);
  useEffect(() => { const t = setInterval(() => setTic((n) => n + 1), 60000); return () => clearInterval(t); }, []);
  const [citaCreada, setCitaCreada] = useState(null);
  const [espera, setEspera] = useState(false); // formulario de lista de espera
  const [acceso, setAcceso] = useState(false);
  const raiz = useRef(null);

  // Servicios y horarios del profesional, en tiempo real.
  useEffect(() => {
    if (!barberoId) return undefined;
    const subs = [
      onSnapshot(query(collection(db, 'servicios'), where('barberoId', '==', barberoId)), (s) => {
        setServicios(leerServicios(s.docs));
      }, () => setServicios([])),
      onSnapshot(query(collection(db, 'calendarioprofesionales'), where('barberoId', '==', barberoId)), (s) => {
        setSlots(s.docs.map((d) => d.data()).filter((x) => x.fecha && x.fecha >= hoy && !x.ocupado && x.hora));
      }, () => setSlots([])),
    ];
    return () => subs.forEach((u) => u());
  }, [barberoId, hoy]);

  // Citas del día elegido, para no ofrecer horas ya tomadas.
  useEffect(() => {
    if (!fecha) return undefined;
    return onSnapshot(
      query(collection(db, 'citas'), where('barberoId', '==', barberoId), where('fecha', '==', fecha)),
      (s) => setCitasDia({ fecha, lista: s.docs.map((d) => d.data()).filter((c) => !['cancelada', 'rechazada'].includes(String(c.estado || '').toLowerCase())) }),
      () => setCitasDia({ fecha, lista: [] })
    );
  }, [barberoId, fecha]);

  // Al cambiar de paso, el inicio del asistente queda a la vista.
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const arriba = el.getBoundingClientRect().top;
    if (arriba < 0 || arriba > window.innerHeight * 0.6) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [paso]);

  // Días con al menos una hora libre desde ahora.
  const diasDisponibles = useMemo(() => {
    if (!slots) return new Set();
    const ahora = minutosAhora();
    return new Set(slots.filter((x) => x.fecha > hoy || horaAMinutos(x.hora) > ahora).map((x) => x.fecha));
  }, [slots, hoy, tic]); // eslint-disable-line react-hooks/exhaustive-deps
  const primerDia = useMemo(() => [...diasDisponibles].sort()[0] || '', [diasDisponibles]);
  const ultimoDia = useMemo(() => [...diasDisponibles].sort().pop() || '', [diasDisponibles]);

  const inicioMesActual = new Date(desdeFecha(hoy).getFullYear(), desdeFecha(hoy).getMonth(), 1);
  const mes = mesElegido || (primerDia ? new Date(desdeFecha(primerDia).getFullYear(), desdeFecha(primerDia).getMonth(), 1) : inicioMesActual);
  const puedeAtras = mes > inicioMesActual;
  const limiteMes = ultimoDia ? new Date(desdeFecha(ultimoDia).getFullYear(), desdeFecha(ultimoDia).getMonth(), 1) : inicioMesActual;
  const puedeAdelante = mes < limiteMes;
  const moverMes = (n) => setMesElegido(new Date(mes.getFullYear(), mes.getMonth() + n, 1));

  const celdas = (() => {
    const desfase = (mes.getDay() + 6) % 7; // lunes primero
    const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    return [...Array(desfase).fill(null), ...Array.from({ length: dias }, (_, n) => aFecha(new Date(mes.getFullYear(), mes.getMonth(), n + 1)))];
  })();
  const disponiblesEnMes = celdas.filter((f) => f && diasDisponibles.has(f)).length;

  const horas = useMemo(() => {
    if (!slots || !fecha) return [];
    const ocupadas = new Set((citasDia.fecha === fecha ? citasDia.lista : []).map((c) => horaAMinutos(c.hora)));
    const ahora = minutosAhora();
    const vistas = new Set();
    return slots
      .filter((x) => x.fecha === fecha)
      .map((x) => ({ hora: x.hora, min: horaAMinutos(x.hora) }))
      .filter((x) => !ocupadas.has(x.min) && (fecha > hoy || x.min > ahora) && !vistas.has(x.min) && vistas.add(x.min))
      .sort((a, b) => a.min - b.min);
  }, [slots, fecha, citasDia, hoy, tic]); // eslint-disable-line react-hooks/exhaustive-deps
  const cargandoHoras = !!fecha && citasDia.fecha !== fecha;
  const franjas = [
    ['Mañana', Sun, horas.filter((h) => h.min < 12 * 60)],
    ['Tarde', Sunset, horas.filter((h) => h.min >= 12 * 60 && h.min < 18 * 60)],
    ['Noche', Moon, horas.filter((h) => h.min >= 18 * 60)],
  ].filter(([, , l]) => l.length);

  // Si otra persona toma la hora mientras eligía, vuelve a elegir.
  const horaSigueLibre = !hora || cargandoHoras || horas.some((h) => h.hora === hora);

  // Combos del profesional (servicios a domicilio juntos con un % de descuento).
  const combos = useMemo(() => combosDe({ servicios: servicios || [], combos: prof?.combos })
    .map((c) => ({ ...c, cid: c.id, id: `combo:${c.id}` })), [servicios, prof?.combos]);
  const elegidos = [...combos, ...(servicios || [])].filter((s) => cantidades[s.id] > 0).map((s) => ({ ...s, cantidad: cantidades[s.id] }));
  // Cada servicio de un combo queda como su propio renglón, con el precio del combo repartido.
  const renglones = elegidos.flatMap((s) => (s.esCombo
    ? Array.from({ length: s.cantidad }, (_, vez) => filasCombo({ ...s, id: s.cid }, vez)).flat()
      .map((f) => ({ nombre: f.nombre, cantidad: 1, precioUnitario: f.precio, precioNum: f.precio, precio: `${fmtCOP(f.precio)} ${moneda()}`, comboId: f.comboId, comboNombre: f.comboNombre }))
    : serviciosParaGuardar([s])));
  const unidades = elegidos.reduce((a, s) => a + s.cantidad, 0);
  const total = elegidos.reduce((a, s) => a + s.precio * s.cantidad, 0);
  const cambiarCantidad = (id, d) => setCantidades((c) => ({ ...c, [id]: Math.max(0, Math.min(10, (c[id] || 0) + d)) }));

  const perfilSesion = sesion?.usuario && sesion?.perfil ? sesion.perfil : null;
  const telefonoMostrado = telefono || (perfilSesion?.telefono || '');
  // Si entró con su correo y encontramos su celular, solo mostramos los últimos 4 dígitos.
  const [telOculto, setTelOculto] = useState(false);
  const telVisible = () => { const t = normalizarTelefono(telefonoMostrado); return telOculto ? `•••• ${t.slice(-4)}` : t; };
  // Lista de espera (si no encuentra hora o el profesional aún no abre días).
  const formEspera = (conDia) => (
    <FormListaEspera negocio={{ tipo: 'profesional', id: barberoId, nombre: nombreProf }} fecha={conDia ? fecha : ''}
      inicial={{
        nombre: ['nuevo', 'ficha'].includes(cliente?.tipo) ? nombreCompleto(datos) : cliente?.tipo === 'sesion' ? nombreCompleto(perfilSesion || {}) : (cliente?.info?.nombre || ''),
        telefono: normalizarTelefono(telefonoMostrado),
        email: datos.email || (cliente?.tipo === 'sesion' ? perfilSesion?.email : '') || (String(cliente?.info?.acceso || '').includes('@') ? cliente.info.acceso : ''),
      }}
      onCerrar={() => setEspera(false)} />
  );

  const ir = (p) => { setError(''); setMostrarErrores(false); setPaso(p); };

  const elegirDia = (f) => { setFecha(f); setHora(''); ir('hora'); };
  const elegirHora = (h) => { setHora(h); ir('servicios'); };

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
        // Con el correo buscamos su celular: cliente de este profesional o cuenta VISARKA.
        const [delNegocio, cuenta] = await Promise.all([
          telefonoPorCorreo(db, { negocioId: barberoId, campo: 'barberoId', email: entrada }),
          buscarClientePorCorreo(entrada).catch(() => null),
        ]);
        tel = normalizarTelefono(delNegocio || cuenta?.telefono || '');
        if (tel.length < 7) {
          setTelefono('');
          setCliente({ tipo: 'nuevo', porCorreo: true });
          setDatos({ ...PERFIL_VACIO, email: entrada.toLowerCase() });
          ir('datos');
          return;
        }
        setTelefono(tel);
        setTelOculto(true);
      } else setTelOculto(false);
      if (perfilSesion && normalizarTelefono(perfilSesion.telefono) === tel) {
        const conDireccion = camposFaltantesDe(perfilSesion, CAMPOS_DIRECCION).length === 0;
        setCliente({ tipo: 'sesion', info: perfilSesion, conDireccion });
        setUsarRegistrada(conDireccion);
        setDatos({ ...PERFIL_VACIO, ...perfilSesion });
      } else {
        // 1) Cliente que ya atendió este profesional (ficha o citas anteriores); 2) cuenta VISARKA.
        const [ficha, info] = await Promise.all([
          buscarFichaCliente(db, { negocioId: barberoId, campo: 'barberoId', telefono: tel }),
          buscarClientePorTelefono(tel).catch(() => null),
        ]);
        if (ficha && ficha.nombre) {
          const conDireccion = ficha.direcciones.length > 0;
          setCliente({ tipo: 'ficha', info: { ...ficha, uid: info?.uid || '' }, conDireccion });
          setUsarRegistrada(conDireccion); setIdxDir(0);
          setDatos({ ...PERFIL_VACIO, nombre: ficha.nombre, apellido: ficha.apellido || '', email: ficha.email || info?.acceso || '', telefono: tel });
        } else if (info) {
          const conDireccion = info.tieneDireccion !== false && !!info.direccionParcial;
          setCliente({ tipo: 'registrado', info, conDireccion });
          setUsarRegistrada(conDireccion);
          setDatos({ ...PERFIL_VACIO, telefono: tel });
        } else {
          setCliente({ tipo: 'nuevo' });
          setDatos((d) => ({ ...PERFIL_VACIO, ...(d.telefono === tel ? d : {}), telefono: tel, ...(porCorreo ? { email: entrada.toLowerCase() } : {}) }));
        }
      }
      ir('datos');
    } catch (err) {
      console.error(err);
      setError('No pudimos verificar tu número. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const faltantesDatos = () => {
    if (!cliente) return ['celular'];
    if (cliente.tipo === 'nuevo') {
      const f = camposFaltantes(datos).map((c) => c.etiqueta);
      if (!correoValido(datos.email)) f.push('Correo');
      return f;
    }
    if (usarRegistrada && cliente.conDireccion) return [];
    return camposFaltantesDe(datos, CAMPOS_DIRECCION).map((c) => c.etiqueta);
  };

  const continuarDatos = () => {
    setMostrarErrores(true);
    const f = faltantesDatos();
    if (f.length) return setError(`Completa: ${f.join(', ')}.`);
    ir(fecha && hora && unidades ? 'confirmar' : 'dia');
  };

  // Datos del cliente que viajan en la cita.
  const datosCliente = () => {
    const tel = normalizarTelefono(telefonoMostrado);
    const direccionNueva = {
      direccion: datos.direccion.trim(), zona: datos.zona.trim(), torreApto: datos.torreApto.trim(),
      referencia: datos.referencia.trim(), parqueadero: datos.parqueadero, parqueaderoMoto: datos.parqueadero === 'si',
      direccionRegistrada: false,
    };
    if (cliente.tipo === 'sesion') {
      const base = datosClienteParaCita(sesion.usuario.uid, perfilSesion);
      return usarRegistrada && cliente.conDireccion ? { ...base, direccionRegistrada: false } : { ...base, ...direccionNueva };
    }
    if (cliente.tipo === 'ficha') {
      const nombre = nombreCompleto(datos) || cliente.info.nombre;
      const base = {
        ...(cliente.info.uid ? { clienteId: cliente.info.uid } : {}), clienteNombre: nombre, nombreCliente: nombre,
        clienteTelefono: tel, telefono: tel, clienteEmail: datos.email || '', email: datos.email || '',
      };
      const guardada = cliente.info.direcciones[idxDir];
      return usarRegistrada && guardada
        ? { ...base, ...guardada, parqueaderoMoto: guardada.parqueadero === 'si', direccionRegistrada: false }
        : { ...base, ...direccionNueva };
    }
    if (cliente.tipo === 'registrado') {
      const { info } = cliente;
      const nombre = [info.nombre, info.inicialApellido ? `${info.inicialApellido}.` : ''].filter(Boolean).join(' ');
      const base = {
        clienteId: info.uid, clienteNombre: nombre, nombreCliente: nombre,
        clienteTelefono: tel, telefono: tel, clienteEmail: info.acceso || '', email: info.acceso || '',
      };
      // La dirección completa no se muestra en una página pública: el profesional la ve en su agenda.
      return usarRegistrada && cliente.conDireccion
        ? { ...base, direccion: '', zona: info.zona || '', torreApto: '', referencia: '', parqueadero: '', direccionRegistrada: true }
        : { ...base, ...direccionNueva };
    }
    return { ...datosClienteParaCita(null, { ...datos, telefono: tel }), reservaInvitado: true, direccionRegistrada: false };
  };

  const confirmar = async () => {
    if (cargando) return;
    if (!horaSigueLibre) { setHora(''); ir('hora'); return; }
    if (fecha === hoyLocal() && horaAMinutos(hora) <= minutosAhora()) { setHora(''); ir('hora'); setError('Esa hora ya pasó. Elige una hora desde ahora en adelante.'); return; }
    setCargando(true);
    setError('');
    try {
      const cita = {
        barberoId,
        profesionalId: barberoId,
        barberoName: nombreProf,
        profesionalNombre: nombreProf,
        ...datosCliente(),
        fecha,
        hora,
        servicios: renglones,
        precioTotal: `${fmtCOP(total)} ${moneda()}`,
        estado: 'confirmada',
        tipoReserva: 'link_profesional',
        createdAt: new Date().toISOString(),
        creadoEn: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'citas'), cita);
      // Ficha del cliente con este profesional: la próxima vez el link lo reconoce y le ofrece esta dirección.
      guardarFichaCliente(db, {
        negocioId: barberoId, tipo: 'profesional', telefono: cita.clienteTelefono,
        nombre: cliente.tipo === 'registrado' ? cliente.info.nombre : datos.nombre || perfilSesion?.nombre,
        apellido: cliente.tipo === 'registrado' ? '' : datos.apellido || perfilSesion?.apellido,
        email: cita.clienteEmail,
        direccion: cita.direccion ? { direccion: cita.direccion, zona: cita.zona, torreApto: cita.torreApto, referencia: cita.referencia, parqueadero: cita.parqueadero } : null,
        direccionesPrevias: cliente.tipo === 'ficha' ? cliente.info.direcciones : [],
      }).catch((e) => console.warn('ficha', e));
      updateDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fecha}_${hora.replace(/\s+/g, '_')}`), {
        ocupado: true, clienteNombre: cita.clienteNombre, clienteEmail: cita.clienteEmail, clienteTelefono: cita.clienteTelefono,
      }).catch(() => { /* el horario puede no tener documento propio */ });
      avisarCita({ ...cita, id: ref.id }, 'nueva', { negocio: prof || null });
      setCitaCreada({ id: ref.id, ...cita });
      setPaso('exito');
    } catch (err) {
      console.error(err);
      setError('No se pudo agendar. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const reiniciar = () => {
    setCitaCreada(null); setFecha(''); setHora(''); setCantidades({}); setCliente(null); setTelefono('');
    setDatos(PERFIL_VACIO); ir('telefono');
  };

  // ---------- ¡Listo! ----------
  if (paso === 'exito' && citaCreada) {
    const conSesion = !!sesion?.usuario;
    return (
      <div ref={raiz} className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-[2rem] shadow-xl shadow-slate-900/5 overflow-hidden scroll-mt-4">
        <div className="bg-vk-intenso text-white text-center px-5 pt-7 pb-28 relative overflow-hidden">
          <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-white/10" />
          <div className="absolute -right-12 bottom-0 w-44 h-44 rounded-full bg-cyan-300/15" />
          <span className="relative mx-auto w-14 h-14 rounded-full bg-white/20 ring-1 ring-white/30 flex items-center justify-center"><PartyPopper size={26} /></span>
          <h2 className="relative text-2xl sm:text-3xl font-black mt-3 leading-tight">¡Felicitaciones{cliente?.tipo === 'nuevo' ? `, ${datos.nombre.split(' ')[0]}` : cliente?.info?.nombre ? `, ${cliente.info.nombre.split(' ')[0]}` : ''}!</h2>
          <p className="relative text-sm text-sky-100 mt-1 max-w-sm mx-auto">Gracias por solicitar los servicios de <b className="text-white">VISARKA</b>. Tu cita quedó agendada.</p>
          <AvisoCorreoReserva email={citaCreada.clienteEmail || citaCreada.correo || citaCreada.email} />
        </div>
        <div className="px-5 pb-6 -mt-12 relative">
          <div className="bg-white rounded-3xl ring-1 ring-slate-200 shadow-lg p-4 text-center">
            <span className="mx-auto -mt-12 w-24 h-24 rounded-[1.75rem] overflow-hidden ring-4 ring-white shadow-xl bg-vk text-white text-3xl font-black flex items-center justify-center">
              {fotoProf ? <img src={fotoProf} alt={nombreProf} className="w-full h-full object-cover" /> : iniciales(nombreProf)}
            </span>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-3">Tu profesional</p>
            <p className="text-xl font-black text-slate-900">{nombreProf}</p>
            {prof?.especialidad && <p className="text-xs text-slate-500">{prof.especialidad}</p>}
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
              <p className="flex items-start gap-2"><Scissors size={14} className="text-blue-600 mt-0.5 shrink-0" /> {citaCreada.servicios.map((s) => s.nombre).join(', ')}</p>
              <p className="flex items-start gap-2"><MapPin size={14} className="text-blue-600 mt-0.5 shrink-0" /> {citaCreada.direccionRegistrada ? 'Tu dirección registrada' : [citaCreada.direccion, citaCreada.torreApto].filter(Boolean).join(' · ')}</p>
              <p className="flex items-center justify-between font-black text-slate-900 pt-1 border-t border-slate-200"><span>Total</span><span className="tabular-nums">{citaCreada.precioTotal}</span></p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {conSesion ? (
              <BotonPrincipal onClick={() => navigate('/cliente?seccion=servicios')}><LogIn size={17} /> Ver y seguir mi servicio</BotonPrincipal>
            ) : (
              <>
                <BotonPrincipal onClick={() => setAcceso(true)}><LogIn size={17} /> {cliente?.tipo === 'nuevo' ? 'Crear cuenta para seguir mi servicio' : 'Iniciar sesión para seguir mi servicio'}</BotonPrincipal>
                <p className="text-[11px] text-slate-500 text-center">Así ves cuándo tu profesional va en camino, cuando llega y puedes calificarlo.</p>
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
          perfilActual={cliente?.tipo === 'nuevo' || (cliente?.tipo === 'ficha' && !cliente.info.uid) ? datos : null}
          encontradoInicial={cliente?.tipo === 'registrado' ? cliente.info : null}
          telefonoInicial={normalizarTelefono(telefonoMostrado)}
          titulo="Sigue tu servicio"
          onCerrar={() => setAcceso(false)}
          onListo={() => { setAcceso(false); navigate('/cliente?seccion=servicios'); }}
        />
      </div>
    );
  }

  const i = indicePaso(paso);
  const volver = { datos: 'telefono', dia: 'datos', hora: 'dia', servicios: 'hora', confirmar: 'servicios' }[paso];

  return (
    <div ref={raiz} className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] shadow-xl shadow-slate-900/5 overflow-hidden scroll-mt-4">
      {/* Progreso */}
      <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          {volver ? (
            <button type="button" onClick={() => ir(volver)} aria-label="Paso anterior" className="vk-presion w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"><ChevronLeft size={18} /></button>
          ) : (
            <span className="w-9 h-9 rounded-full bg-vk-suave text-blue-700 flex items-center justify-center shrink-0"><CalendarDays size={17} /></span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Paso {i + 1} de {PASOS.length}</p>
            <p className="text-base font-black text-slate-900 leading-tight truncate">
              {{ dia: 'Elige el día', hora: 'Elige la hora', servicios: '¿Qué te quieres hacer?', telefono: 'Tu celular o correo', datos: cliente?.tipo === 'nuevo' ? 'Tus datos para el domicilio' : '¿A dónde vamos?', confirmar: 'Confirma tu cita' }[paso]}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1.5 mt-3" aria-hidden="true">
          {PASOS.map(([id], n) => (
            <span key={id} className={`h-1.5 rounded-full transition-colors duration-300 ${n < i ? 'bg-emerald-500' : n === i ? 'bg-vk' : 'bg-slate-200'}`} />
          ))}
        </div>
        {cliente && !['telefono', 'datos'].includes(paso) && (() => {
          const d = datosCliente();
          return (
            <div className="vk-aparecer mt-3 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 ring-1 ring-emerald-200 px-3 py-2">
              <span className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0"><Home size={14} /></span>
              <span className="text-xs font-bold text-emerald-900 min-w-0 truncate">{d.clienteNombre} · {d.direccionRegistrada ? 'Tu dirección registrada' : [d.direccion, d.zona].filter(Boolean).join(' · ')}</span>
              <button type="button" onClick={() => ir('datos')} className="ml-auto text-[11px] font-extrabold text-emerald-700 cursor-pointer shrink-0">Cambiar</button>
            </div>
          );
        })()}
        {(fecha || hora || unidades > 0) && !['dia', 'telefono', 'datos'].includes(paso) && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {fecha && <button type="button" onClick={() => ir('dia')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><CalendarDays size={12} className="text-blue-600" />{mayus(fechaCorta(fecha))}</button>}
            {hora && paso !== 'hora' && <button type="button" onClick={() => ir('hora')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><Clock size={12} className="text-blue-600" />{hora}</button>}
            {unidades > 0 && !['servicios'].includes(paso) && <button type="button" onClick={() => ir('servicios')} className="vk-presion text-xs font-bold bg-slate-100 text-slate-700 rounded-full pl-2 pr-2.5 py-1 flex items-center gap-1 cursor-pointer"><Scissors size={12} className="text-blue-600" />{unidades} · {fmtCOP(total)}</button>}
          </div>
        )}
      </div>

      <div className="p-4 sm:p-6">
        {/* 1. Calendario */}
        {paso === 'dia' && (
          <div className="vk-aparecer">
            {!slots ? (
              <div className="space-y-2">
                <div className="vk-esqueleto h-9 rounded-xl" />
                <div className="grid grid-cols-7 gap-1.5">{Array.from({ length: 35 }, (_, n) => <div key={n} className="vk-esqueleto aspect-square rounded-xl" />)}</div>
              </div>
            ) : diasDisponibles.size === 0 ? (
              <div className="text-center py-10">
                <span className="mx-auto w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center"><CalendarDays size={24} /></span>
                <p className="font-black text-slate-900 mt-3">Sin días disponibles por ahora</p>
                <p className="text-sm text-slate-500 mt-1">{nombreProf.split(' ')[0] || 'El profesional'} aún no abre agenda. Vuelve pronto.</p>
                {!espera && <div className="mt-4 text-left"><AvisoListaEspera sinHoras onAbrir={() => setEspera(true)} /></div>}
                {espera && <div className="text-left">{formEspera(false)}</div>}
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
                      <button
                        key={f}
                        type="button"
                        disabled={!libre}
                        onClick={() => elegirDia(f)}
                        aria-label={`${fechaLarga(f)}${libre ? ', disponible' : ', no disponible'}`}
                        className={`relative aspect-square rounded-xl sm:rounded-2xl flex flex-col items-center justify-center text-sm sm:text-base font-black tabular-nums transition-all ${
                          sel ? 'bg-vk text-white shadow-lg shadow-sky-500/30 scale-105'
                            : libre ? 'vk-presion bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 hover:ring-emerald-400 cursor-pointer'
                              : pasado ? 'text-slate-300' : 'text-slate-400 bg-slate-50/60'
                        }`}
                      >
                        {Number(f.slice(8))}
                        {esHoy && <span className={`absolute bottom-0.5 sm:bottom-1 text-[8px] sm:text-[9px] font-extrabold uppercase ${sel ? 'text-sky-100' : libre ? 'text-emerald-600' : 'text-slate-400'}`}>Hoy</span>}
                        {libre && !sel && !esHoy && <span className="absolute bottom-1 sm:bottom-1.5 w-1 h-1 rounded-full bg-emerald-500" />}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
                  <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-100 ring-1 ring-emerald-300" /> Disponible</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-100" /> Sin cupo</span>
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

        {/* 2. Hora */}
        {paso === 'hora' && (
          <div className="vk-aparecer">
            <p className="text-sm text-slate-600 mb-3"><b className="text-slate-900">{mayus(fechaLarga(fecha))}</b>{fecha === hoy ? ' · desde ahora' : ''}</p>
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
                        const sel = hora === h.hora;
                        return (
                          <button key={h.min} type="button" onClick={() => elegirHora(h.hora)}
                            className={`vk-presion py-3 rounded-2xl text-sm font-extrabold tabular-nums cursor-pointer transition-colors ${sel ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 hover:ring-emerald-400'}`}>
                            {h.hora}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {!espera && <AvisoListaEspera onAbrir={() => setEspera(true)} />}
              </div>
            )}
            {espera && formEspera(true)}
          </div>
        )}

        {/* 3. Servicios con cantidades */}
        {paso === 'servicios' && (
          <div className="vk-aparecer">
            {!horaSigueLibre && (
              <p className="mb-3 text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Alguien acaba de tomar las {hora}. <button type="button" onClick={() => ir('hora')} className="font-extrabold underline cursor-pointer">Elige otra hora</button></p>
            )}
            <SelectorServicios servicios={servicios} combos={combos} cantidades={cantidades} onCambiar={cambiarCantidad} conteo={conteo} />
            <div className="h-24" aria-hidden="true" />
            <BarraFija>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-500 font-semibold">{unidades ? `${unidades} ${unidades === 1 ? 'servicio' : 'servicios'}` : 'Elige al menos uno'}</p>
                <p className="text-xl font-black text-slate-900 tabular-nums">{fmtCOP(total)}</p>
              </div>
              <button type="button" disabled={!unidades || !horaSigueLibre} onClick={() => ir(cliente ? 'confirmar' : 'telefono')} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:bg-none disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none">
                Siguiente <ChevronRight size={16} />
              </button>
            </BarraFija>
          </div>
        )}

        {/* 1. Celular */}
        {paso === 'telefono' && (
          <form onSubmit={verificarTelefono} className="vk-aparecer space-y-4">
            <p className="text-sm text-slate-600">Escribe tu celular o tu correo. Si {nombreProf.split(' ')[0]} ya te ha atendido o tienes cuenta VISARKA, cargamos tus datos solos.</p>
            <CampoCelularOCorreo valor={telefonoMostrado} onChange={setTelefono} pais={prof?.pais} />
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal type="submit" cargando={cargando}>Siguiente <ChevronRight size={16} /></BotonPrincipal>
            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1"><ShieldCheck size={12} /> Tu número solo lo ve el profesional que te atiende.</p>
          </form>
        )}

        {/* 5. Dirección o datos */}
        {paso === 'datos' && cliente && (
          <div className="vk-aparecer space-y-4">
            {cliente.tipo === 'ficha' ? (
              <>
                <div className="bg-vk-suave ring-1 ring-sky-200 rounded-2xl p-3.5 flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-vk text-white font-black flex items-center justify-center shrink-0">{(datos.nombre || '?').charAt(0).toUpperCase()}</span>
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 truncate">¡Hola de nuevo, {datos.nombre}!</p>
                    <p className="text-xs text-slate-600">Ya cargamos tus datos.</p>
                  </div>
                </div>
                <div className="space-y-2" role="radiogroup" aria-label="Dirección del domicilio">
                  <p className="text-sm font-bold text-slate-700">{cliente.conDireccion ? '¿Quieres el domicilio en la dirección de siempre o en una nueva?' : '¿A qué dirección vamos?'}</p>
                  {cliente.info.direcciones.map((dir, n) => {
                    const sel = usarRegistrada && idxDir === n;
                    return (
                      <button key={n} type="button" role="radio" aria-checked={sel} onClick={() => { setUsarRegistrada(true); setIdxDir(n); setError(''); }}
                        style={{ animationDelay: `${n * 60}ms` }}
                        className={`vk-aparecer vk-presion w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${sel ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sel ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}><Home size={18} /></span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-extrabold text-slate-900 text-sm">{n === 0 ? 'La dirección de siempre' : 'Otra dirección que usaste'}</span>
                          <span className="block text-xs text-slate-500 truncate">{[direccionCorta(dir), dir.zona].filter(Boolean).join(' · ')}</span>
                        </span>
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${sel ? 'bg-blue-600 text-white' : 'ring-2 ring-slate-300'}`}>{sel && <Check size={12} strokeWidth={3} />}</span>
                      </button>
                    );
                  })}
                  {(() => {
                    const sel = !usarRegistrada || !cliente.conDireccion;
                    return (
                      <button type="button" role="radio" aria-checked={sel} onClick={() => { setUsarRegistrada(false); setError(''); }}
                        className={`vk-presion w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${sel ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sel ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}><PencilLine size={18} /></span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-extrabold text-slate-900 text-sm">Agregar una nueva dirección</span>
                          <span className="block text-xs text-slate-500 truncate">El domicilio va a otro lugar esta vez</span>
                        </span>
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${sel ? 'bg-blue-600 text-white' : 'ring-2 ring-slate-300'}`}>{sel && <Check size={12} strokeWidth={3} />}</span>
                      </button>
                    );
                  })()}
                </div>
                {(!usarRegistrada || !cliente.conDireccion) && (
                  <div className="vk-aparecer">
                    <FormularioDatosCliente valores={datos} onCambiar={setDatos} mostrarErrores={mostrarErrores} conNombre={false} conTelefono={false} conEmail={false} />
                  </div>
                )}
              </>
            ) : cliente.tipo !== 'nuevo' ? (
              <>
                <div className="bg-vk-suave ring-1 ring-sky-200 rounded-2xl p-3.5 flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-vk text-white font-black flex items-center justify-center shrink-0">{(cliente.info.nombre || '?').charAt(0).toUpperCase()}</span>
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 truncate">¡Hola de nuevo, {cliente.tipo === 'sesion' ? nombreCompleto(cliente.info) : `${cliente.info.nombre}${cliente.info.inicialApellido ? ` ${cliente.info.inicialApellido}.` : ''}`}!</p>
                    <p className="text-xs text-slate-600">Ya eres cliente VISARKA.</p>
                  </div>
                </div>
                {cliente.conDireccion ? (
                  <div className="space-y-2" role="radiogroup" aria-label="Dirección del servicio">
                    <p className="text-sm font-bold text-slate-700">¿Quieres el domicilio en la dirección de siempre o en una nueva?</p>
                    {[
                      [true, Home, 'La dirección de siempre', cliente.tipo === 'sesion' ? [cliente.info.direccion, cliente.info.torreApto].filter(Boolean).join(' · ') : `${cliente.info.direccionParcial}${cliente.info.zona ? ` · ${cliente.info.zona}` : ''}`],
                      [false, PencilLine, 'Agregar una nueva dirección', 'El domicilio va a otro lugar esta vez'],
                    ].map(([v, I, t, sub]) => {
                      const sel = usarRegistrada === v;
                      return (
                        <button key={String(v)} type="button" role="radio" aria-checked={sel} onClick={() => { setUsarRegistrada(v); setError(''); }}
                          className={`vk-presion w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${sel ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                          <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sel ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}><I size={18} /></span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-extrabold text-slate-900 text-sm">{t}</span>
                            <span className="block text-xs text-slate-500 truncate">{sub}</span>
                          </span>
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${sel ? 'bg-blue-600 text-white' : 'ring-2 ring-slate-300'}`}>{sel && <Check size={12} strokeWidth={3} />}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Aún no tienes una dirección registrada. Escríbela para que tu profesional pueda llegar.</p>
                )}
                {(!usarRegistrada || !cliente.conDireccion) && (
                  <div className="vk-aparecer">
                    <FormularioDatosCliente valores={datos} onCambiar={setDatos} mostrarErrores={mostrarErrores} conNombre={false} conTelefono={false} conEmail={false} />
                  </div>
                )}
              </>
            ) : (
              <>
                {cliente.porCorreo ? (
                  <>
                    <p className="text-sm text-slate-600">Es tu primera vez con <b>{datos.email}</b>. Completa tus datos para que tu profesional llegue sin problema.</p>
                    <CampoCelularOCorreo valor={telefonoMostrado} onChange={(v) => { setTelefono(v); setDatos((d) => ({ ...d, telefono: normalizarTelefono(v) })); }} pais={prof?.pais} soloCelular />
                  </>
                ) : (
                  <p className="text-sm text-slate-600">Es tu primera vez con <b>{normalizarTelefono(telefonoMostrado)}</b>. Completa tus datos para que tu profesional llegue sin problema.</p>
                )}
                <FormularioDatosCliente valores={datos} onCambiar={setDatos} mostrarErrores={mostrarErrores} conTelefono={false} emailObligatorio />
              </>
            )}
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal onClick={continuarDatos}>Siguiente <ChevronRight size={16} /></BotonPrincipal>
          </div>
        )}

        {/* 6. Confirmar */}
        {paso === 'confirmar' && cliente && (
          <div className="vk-aparecer space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-14 h-14 rounded-2xl overflow-hidden bg-vk text-white font-black flex items-center justify-center shrink-0">{fotoProf ? <img src={fotoProf} alt="" className="w-full h-full object-cover" /> : iniciales(nombreProf)}</span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-slate-900 truncate">{nombreProf}</p>
                <p className="text-sm text-slate-600">{mayus(fechaLarga(fecha))} · <b className="normal-case">{hora}</b></p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Servicios</p>
              <div className="space-y-1.5">
                {elegidos.map((s) => (
                  <p key={s.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-slate-800"><b className="text-blue-700 tabular-nums">{s.cantidad}×</b> {s.nombre}</span>
                    <span className="font-bold text-slate-900 tabular-nums">{fmtCOP(s.precio * s.cantidad)}</span>
                  </p>
                ))}
              </div>
              <p className="flex items-center justify-between font-black text-slate-900 text-lg pt-2 mt-2 border-t border-slate-200"><span>Total</span><span className="tabular-nums">{fmtCOP(total)}</span></p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 space-y-2 text-sm">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-600" /> Datos del domicilio</p>
              {(() => {
                const d = datosCliente();
                const filas = [
                  [UserRound, cliente.tipo === 'nuevo' || cliente.tipo === 'ficha' ? nombreCompleto(datos) : d.clienteNombre],
                  [Phone, telVisible()],
                ];
                if (cliente.tipo === 'nuevo') filas.push([Mail, datos.email]);
                if (d.direccionRegistrada) filas.push([Home, `Tu dirección registrada (${cliente.info.direccionParcial}${d.zona ? ` · ${d.zona}` : ''})`]);
                else {
                  filas.push([MapPin, `${d.direccion} · ${d.zona}`], [Building2, d.torreApto], [Landmark, d.referencia], [Car, d.parqueadero === 'si' ? 'Hay parqueadero' : 'No hay parqueadero']);
                }
                return filas.map(([I, t], n) => (
                  <p key={n} className="flex items-start gap-2 text-slate-800"><I size={15} className="text-blue-600 mt-0.5 shrink-0" /> <span className="min-w-0 break-words">{t}</span></p>
                ));
              })()}
              <button type="button" onClick={() => ir('datos')} className="text-xs font-bold text-blue-700 cursor-pointer">Cambiar datos</button>
            </div>
            {!horaSigueLibre && <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Alguien acaba de tomar las {hora}. Al confirmar te pediremos otra hora.</p>}
            {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            <BotonPrincipal onClick={confirmar} cargando={cargando}>{!cargando && <Check size={17} strokeWidth={3} />} Confirmar cita</BotonPrincipal>
          </div>
        )}
      </div>
    </div>
  );
}

