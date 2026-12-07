import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  Star, MapPin, Check, CalendarDays, ChevronRight, X, Loader2, CheckCircle2, Scissors,
  Package, Building2, Landmark, Car, Phone, UserRound, ShieldCheck, ArrowLeft,
} from 'lucide-react';
import { db } from '../../components/firebase';
import { horaAMinutos } from './agenda/agendaUtils';
import { LOGO_VISARKA, useClienteSesion, perfilCompleto, nombreCompleto, datosClienteParaCita } from '../../clientes/cuentaCliente';
import ModalAccesoCliente from '../../clientes/ModalAccesoCliente';
import { iniciales } from '../../clientes/profesionalesInfo';

const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fmtCOP = (n) => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
const partesFecha = (f) => {
  const [y, m, d] = f.split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  return {
    dia: fecha.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', ''),
    num: d,
    mes: fecha.toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''),
    largo: fecha.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }),
  };
};

// Avisos por correo en segundo plano: no frenan la confirmación de la cita.
const enviarCorreos = (cita, profesional) => {
  import('@emailjs/browser').then(({ default: emailjs }) => {
    const srvTxt = cita.servicios.map((s) => s.nombre).join(', ');
    const envios = [];
    if (cita.clienteEmail) {
      envios.push(emailjs.send('service_z91pc3e', 'template_qqht1ab', { to_name: cita.clienteNombre, to_email: cita.clienteEmail, barbero_nombre: profesional.nombre, fecha_cita: cita.fecha, hora_cita: cita.hora, servicios: srvTxt, total: cita.precioTotal }, 'JkBxr3kN07cKntGLN'));
    }
    if (profesional.email) {
      envios.push(emailjs.send('service_z91pc3e', 'template_reteht9', { to_name: profesional.nombre, to_email: profesional.email, cliente_nombre: cita.clienteNombre, cliente_telefono: cita.clienteTelefono, fecha_cita: cita.fecha, hora_cita: cita.hora, direccion: `${cita.direccion} ${cita.torreApto}`.trim(), servicios: srvTxt, total: cita.precioTotal }, 'JkBxr3kN07cKntGLN'));
    }
    return Promise.allSettled(envios);
  }).catch(() => { /* sin correo no se bloquea nada */ });
};

const Paso = ({ n, titulo, listo, children, id }) => (
  <section id={id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm scroll-mt-20">
    <div className="flex items-center gap-2.5 mb-3">
      <span className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center transition-colors ${listo ? 'bg-emerald-500 text-white' : 'bg-vk text-white'}`}>
        {listo ? <Check size={14} strokeWidth={3} /> : n}
      </span>
      <h2 className="text-base font-black text-slate-900">{titulo}</h2>
    </div>
    {children}
  </section>
);

export default function BarberBookingView() {
  const { barberoId } = useParams();
  const navigate = useNavigate();
  const sesion = useClienteSesion();
  const hoy = hoyLocal();

  const [prof, setProf] = useState(null);
  const [noExiste, setNoExiste] = useState(false);
  const [servicios, setServicios] = useState(null);
  const [slots, setSlots] = useState(null);
  const [citasDia, setCitasDia] = useState([]);
  const [resenas, setResenas] = useState([]);

  const [elegidos, setElegidos] = useState([]);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [verPaquetes, setVerPaquetes] = useState(false);
  const [verResenas, setVerResenas] = useState(false);
  const [acceso, setAcceso] = useState(null);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [citaCreada, setCitaCreada] = useState(null);
  const esperaConfirmar = useRef(false);

  // Todo se escucha en paralelo y se pinta en cuanto llega (la caché local responde al instante).
  useEffect(() => {
    if (!barberoId) return undefined;
    const subs = [
      onSnapshot(doc(db, 'profesionales', barberoId), (s) => {
        if (!s.exists()) { if (!s.metadata.fromCache) setNoExiste(true); return; }
        setProf({ id: s.id, ...s.data() });
      }, () => setNoExiste(true)),
      onSnapshot(query(collection(db, 'servicios'), where('barberoId', '==', barberoId)), (s) => {
        setServicios(s.docs.map((d) => {
          const x = d.data();
          const precio = Number(x.precioNum || String(x.precio || '').replace(/[^\d]/g, '') || 35000) || 35000;
          return { id: d.id, nombre: x.nombre || x.name || 'Servicio', descripcion: x.descripcion || '', precio, duracion: x.duracion || '', paquete: x.categoria === 'paquete' };
        }).filter((x) => !String(x.duracion).toLowerCase().includes('interno')));
      }, () => setServicios([])),
      onSnapshot(query(collection(db, 'calendarioprofesionales'), where('barberoId', '==', barberoId)), (s) => {
        setSlots(s.docs.map((d) => d.data()).filter((x) => x.fecha && x.fecha >= hoy && !x.ocupado && x.hora));
      }, () => setSlots([])),
      onSnapshot(query(collection(db, 'calificaciones'), where('barberoId', '==', barberoId)), (s) => {
        setResenas(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, () => setResenas([])),
    ];
    return () => subs.forEach((u) => u());
  }, [barberoId, hoy]);

  // Citas solo del día elegido (consulta liviana) para descartar horas ya tomadas.
  useEffect(() => {
    if (!fecha) return undefined;
    return onSnapshot(
      query(collection(db, 'citas'), where('barberoId', '==', barberoId), where('fecha', '==', fecha)),
      (s) => setCitasDia(s.docs.map((d) => d.data()).filter((c) => !['cancelada', 'rechazada'].includes(String(c.estado || '').toLowerCase()))),
      () => setCitasDia([])
    );
  }, [barberoId, fecha]);

  const fechas = useMemo(() => {
    if (!slots) return [];
    const ahora = minutosAhora();
    return [...new Set(slots.filter((x) => x.fecha > hoy || horaAMinutos(x.hora) > ahora).map((x) => x.fecha))].sort().slice(0, 45);
  }, [slots, hoy]);

  const fechaActiva = fecha || fechas[0] || '';

  const horas = useMemo(() => {
    if (!slots || !fechaActiva) return [];
    const ocupadas = new Set((fechaActiva === fecha ? citasDia : []).map((c) => horaAMinutos(c.hora)));
    const ahora = minutosAhora();
    const vistas = new Set();
    return slots
      .filter((x) => x.fecha === fechaActiva)
      .map((x) => ({ hora: x.hora, min: horaAMinutos(x.hora) }))
      .filter((x) => !ocupadas.has(x.min) && (fechaActiva > hoy || x.min > ahora) && !vistas.has(x.min) && vistas.add(x.min))
      .sort((a, b) => a.min - b.min);
  }, [slots, fechaActiva, fecha, citasDia, hoy]);

  // Si la hora elegida deja de estar libre (otro cliente la tomó), se libera la selección.
  const horaValida = hora && fecha === fechaActiva && horas.some((h) => h.hora === hora) ? hora : '';

  const rating = useMemo(() => {
    if (!resenas.length) return null;
    return { promedio: resenas.reduce((a, r) => a + (Number(r.estrellas) || 0), 0) / resenas.length, total: resenas.length };
  }, [resenas]);
  const comentarios = useMemo(
    () => resenas.filter((r) => r.comentario).sort((a, b) => (b.estrellas - a.estrellas) || ((b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
    [resenas]
  );

  const total = elegidos.reduce((a, s) => a + s.precio, 0);
  const listo = elegidos.length > 0 && !!fechaActiva && !!horaValida;
  const nombreProf = prof ? ([prof.nombre, prof.apellido].filter(Boolean).join(' ') || 'Profesional') : '';
  const perfil = sesion.perfil;
  const clienteListo = !!sesion.usuario && perfilCompleto(perfil);

  const alternar = (s) => setElegidos((p) => (p.some((x) => x.id === s.id) ? p.filter((x) => x.id !== s.id) : [...p, s]));

  const irA = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const continuar = () => {
    setError('');
    if (!elegidos.length) return irA('paso-servicios');
    if (!horaValida) return irA('paso-hora');
    if (clienteListo) return setConfirmando(true);
    esperaConfirmar.current = true;
    setAcceso(sesion.usuario ? 'completar' : 'telefono');
  };

  // Al terminar de identificarse, se abre la confirmación con todos sus datos.
  useEffect(() => {
    if (!esperaConfirmar.current || acceso || sesion.cargando || !sesion.usuario) return;
    if (clienteListo) {
      esperaConfirmar.current = false;
      setConfirmando(true);
    } else {
      // Entró con una cuenta a la que le faltan datos de dirección: se los pedimos.
      setAcceso('completar');
    }
  }, [clienteListo, acceso, sesion.cargando, sesion.usuario]);

  const confirmar = async () => {
    if (enviando) return;
    setEnviando(true);
    setError('');
    try {
      const cita = {
        barberoId,
        profesionalId: barberoId,
        barberoName: nombreProf,
        profesionalNombre: nombreProf,
        ...datosClienteParaCita(sesion.usuario.uid, perfil),
        fecha: fechaActiva,
        hora: horaValida,
        servicios: elegidos.map((s) => ({ nombre: s.nombre, precioNum: s.precio, precio: `${fmtCOP(s.precio)} COP` })),
        precioTotal: `${fmtCOP(total)} COP`,
        estado: 'confirmada',
        tipoReserva: 'link_profesional',
        createdAt: new Date().toISOString(),
        creadoEn: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'citas'), cita);
      updateDoc(doc(db, 'calendarioprofesionales', `${barberoId}_${fechaActiva}_${horaValida.replace(/\s+/g, '_')}`), {
        ocupado: true, clienteNombre: cita.clienteNombre, clienteEmail: cita.clienteEmail, clienteTelefono: cita.clienteTelefono,
      }).catch(() => { /* el horario puede no tener documento propio */ });
      enviarCorreos(cita, { nombre: nombreProf, email: prof?.correo || prof?.email || '' });
      setCitaCreada({ id: ref.id, ...cita });
      setConfirmando(false);
    } catch (e) {
      console.error(e);
      setError('No se pudo agendar. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  if (noExiste) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-50">
        <img src={LOGO_VISARKA} alt="VISARKA" className="w-14 h-14 object-contain" />
        <p className="font-black text-slate-900 text-lg">Este link ya no está disponible</p>
        <button type="button" onClick={() => navigate('/')} className="vk-presion bg-vk text-white font-extrabold px-5 py-2.5 rounded-full cursor-pointer">Ir a VISARKA</button>
      </div>
    );
  }

  const listaServicios = (servicios || []).filter((s) => s.paquete === verPaquetes);
  const hayPaquetes = (servicios || []).some((s) => s.paquete);

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/60 text-slate-800 pb-32">
      {/* Portada del profesional */}
      <header className="bg-vk-intenso text-white relative overflow-hidden rounded-b-[2.5rem]">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-20 bottom-0 w-60 h-60 rounded-full bg-cyan-300/15 pointer-events-none" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-8">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => navigate('/')} className="flex items-center gap-2 bg-white/15 ring-1 ring-white/25 px-3 py-1.5 rounded-full cursor-pointer">
              <span className="w-6 h-6 rounded-lg bg-white p-0.5"><img src={LOGO_VISARKA} alt="" className="w-full h-full object-contain" /></span>
              <span className="text-xs font-extrabold tracking-widest">VISARKA</span>
            </button>
            {sesion.usuario && perfil ? (
              <button type="button" onClick={() => navigate('/cliente')} className="vk-presion flex items-center gap-2 bg-white/15 ring-1 ring-white/25 pl-1 pr-3 py-1 rounded-full cursor-pointer">
                <span className="w-7 h-7 rounded-full bg-white text-blue-700 text-xs font-black flex items-center justify-center">{iniciales(nombreCompleto(perfil))}</span>
                <span className="text-xs font-bold">Mi cuenta</span>
              </button>
            ) : (
              <button type="button" onClick={() => setAcceso('entrar')} className="vk-presion bg-white text-blue-800 text-xs font-extrabold px-3.5 py-2 rounded-full cursor-pointer">Iniciar sesión</button>
            )}
          </div>

          <div className="flex items-center gap-4 mt-6">
            <span className="w-24 h-24 sm:w-28 sm:h-28 rounded-[1.75rem] overflow-hidden bg-white/20 ring-4 ring-white/30 shadow-xl shrink-0 flex items-center justify-center text-3xl font-black">
              {!prof ? <span className="vk-esqueleto bg-white/25! w-full h-full" /> : prof.foto ? <img src={prof.foto} alt={nombreProf} className="w-full h-full object-cover" fetchpriority="high" /> : iniciales(nombreProf)}
            </span>
            <div className="min-w-0">
              {!prof ? (
                <><span className="vk-esqueleto bg-white/25! block h-7 w-44" /><span className="vk-esqueleto bg-white/20! block h-4 w-28 mt-2" /></>
              ) : (
                <>
                  <p className="text-xs font-bold text-sky-100 uppercase tracking-wider">{prof.especialidad || 'Profesional VISARKA'}</p>
                  <h1 className="text-2xl sm:text-3xl font-black leading-tight">{nombreProf}</h1>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <button type="button" onClick={() => rating && setVerResenas(true)} className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer">
                      <Star size={13} className="fill-amber-300 text-amber-300" />
                      {rating ? <>{rating.promedio.toFixed(1)} <span className="text-sky-100 font-semibold">({rating.total})</span></> : 'Nuevo'}
                    </button>
                    <span className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold"><MapPin size={13} /> {prof.ciudad || 'Bogotá D.C.'}</span>
                  </div>
                </>
              )}
            </div>
          </div>
          {prof?.descripcion && <p className="text-sm text-sky-50/90 mt-4 line-clamp-2 max-w-xl">{prof.descripcion}</p>}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 -mt-4 relative space-y-4">
        {/* Guía rápida */}
        <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl shadow-lg shadow-slate-900/5 px-4 py-3 grid grid-cols-3 text-center text-[11px] sm:text-xs font-bold text-slate-500">
          {[['Servicios', elegidos.length > 0], ['Día', !!fechaActiva && !!fecha], ['Hora', !!horaValida]].map(([t, ok], i) => (
            <span key={t} className={`flex items-center justify-center gap-1.5 ${ok ? 'text-emerald-600' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${ok ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`}>{ok ? <Check size={11} strokeWidth={3} /> : i + 1}</span>{t}
            </span>
          ))}
        </div>

        <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-4 space-y-4 lg:space-y-0 lg:items-start">
          <Paso n={1} titulo="¿Qué te quieres hacer?" listo={elegidos.length > 0} id="paso-servicios">
            {hayPaquetes && (
              <div className="bg-slate-100 rounded-full p-1 grid grid-cols-2 gap-1 mb-3">
                {[[false, 'Servicios', Scissors], [true, 'Paquetes', Package]].map(([v, t, I]) => (
                  <button key={t} type="button" onClick={() => setVerPaquetes(v)} className={`vk-presion py-2 rounded-full text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${verPaquetes === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}><I size={14} /> {t}</button>
                ))}
              </div>
            )}
            {!servicios ? (
              <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-16 rounded-2xl" />)}</div>
            ) : listaServicios.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">Este profesional aún no publica servicios.</p>
            ) : (
              <div className="space-y-2">
                {listaServicios.map((s, i) => {
                  const sel = elegidos.some((x) => x.id === s.id);
                  return (
                    <button key={s.id} type="button" onClick={() => alternar(s)} style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}
                      className={`vk-aparecer vk-presion w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${sel ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200/80 hover:ring-slate-300'}`}>
                      <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${sel ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}>{s.paquete ? <Package size={18} /> : <Scissors size={18} />}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-extrabold text-slate-900 truncate">{s.nombre}</span>
                        <span className="block text-xs text-slate-500 truncate">{s.descripcion || s.duracion || 'Servicio profesional'}</span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block font-black text-slate-900 tabular-nums">{fmtCOP(s.precio)}</span>
                        <span className={`ml-auto mt-1 w-6 h-6 rounded-full flex items-center justify-center ${sel ? 'bg-blue-600 text-white' : 'ring-2 ring-slate-300'}`}>{sel && <Check size={13} strokeWidth={3} />}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Paso>

          <div className="space-y-4">
            <Paso n={2} titulo="Elige el día" listo={!!fecha && !!fechaActiva} id="paso-dia">
              {!slots ? (
                <div className="flex gap-2 overflow-hidden">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="vk-esqueleto w-16 h-20 rounded-2xl shrink-0" />)}</div>
              ) : fechas.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No hay días disponibles por ahora. Vuelve pronto.</p>
              ) : (
                <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1 pb-1 snap-x">
                  {fechas.map((f) => {
                    const p = partesFecha(f);
                    const sel = f === fechaActiva;
                    return (
                      <button key={f} type="button" onClick={() => { setFecha(f); setHora(''); }}
                        className={`vk-presion snap-start shrink-0 w-16 rounded-2xl py-2.5 flex flex-col items-center cursor-pointer transition-colors ${sel ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-700'}`}>
                        <span className={`text-[11px] font-bold capitalize ${sel ? 'text-sky-100' : 'text-slate-500'}`}>{f === hoy ? 'Hoy' : p.dia}</span>
                        <span className="text-xl font-black leading-tight">{p.num}</span>
                        <span className={`text-[10px] font-semibold capitalize ${sel ? 'text-sky-100' : 'text-slate-400'}`}>{p.mes}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Paso>

            <Paso n={3} titulo="Elige la hora" listo={!!horaValida} id="paso-hora">
              {!slots ? (
                <div className="grid grid-cols-3 gap-2">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="vk-esqueleto h-11 rounded-xl" />)}</div>
              ) : !fechaActiva ? (
                <p className="text-sm text-slate-500 text-center py-2">Primero elige un día.</p>
              ) : horas.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-2">Ya no quedan horas libres este día.</p>
              ) : (
                <>
                  <p className="text-xs text-slate-500 mb-2 capitalize">{partesFecha(fechaActiva).largo}</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2">
                    {horas.map((h) => {
                      const sel = horaValida === h.hora;
                      return (
                        <button key={h.min} type="button" onClick={() => { setFecha(fechaActiva); setHora(h.hora); }}
                          className={`vk-presion py-2.5 rounded-xl text-sm font-bold tabular-nums cursor-pointer transition-colors ${sel ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-700 hover:ring-blue-300'}`}>
                          {h.hora}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </Paso>
          </div>
        </div>

        {/* Reseñas */}
        {comentarios.length > 0 && (
          <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2"><Star size={18} className="fill-amber-400 text-amber-400" /> {rating.promedio.toFixed(1)} · Lo que dicen sus clientes</h2>
              {comentarios.length > 2 && <button type="button" onClick={() => setVerResenas(true)} className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full cursor-pointer">Ver todas</button>}
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {comentarios.slice(0, 2).map((r) => (
                <div key={r.id} className="bg-slate-50 rounded-2xl p-3">
                  <div className="flex items-center gap-1">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= r.estrellas ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                  <p className="text-sm text-slate-700 mt-1 line-clamp-3">“{r.comentario}”</p>
                  <p className="text-xs font-bold text-slate-500 mt-1">{(r.clienteNombre || 'Cliente').split(' ')[0]}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Barra fija con el resumen y el siguiente paso */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/70 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 font-semibold truncate">
              {elegidos.length ? `${elegidos.length} ${elegidos.length === 1 ? 'servicio' : 'servicios'}` : 'Elige tus servicios'}
              {horaValida ? ` · ${partesFecha(fechaActiva).dia} ${partesFecha(fechaActiva).num} · ${horaValida}` : ''}
            </p>
            <p className="text-xl font-black text-slate-900 tabular-nums">{fmtCOP(total)}</p>
          </div>
          <button type="button" onClick={continuar}
            className={`vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer ${listo ? 'bg-vk text-white shadow-lg shadow-sky-500/30' : 'bg-slate-200 text-slate-500'}`}>
            {!elegidos.length ? 'Elegir servicio' : !horaValida ? 'Elegir hora' : 'Agendar'} <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Confirmación con todos los datos del cliente */}
      {confirmando && clienteListo && (
        <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && !enviando && setConfirmando(false)} role="dialog" aria-modal="true" aria-label="Confirma tu cita">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-vk-intenso text-white p-5 relative">
              <button type="button" onClick={() => setConfirmando(false)} aria-label="Volver" className="vk-presion w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><ArrowLeft size={18} /></button>
              <h2 className="text-xl font-black mt-3">Confirma tu cita</h2>
              <p className="text-sm text-sky-100 capitalize">{partesFecha(fechaActiva).largo} · {horaValida}</p>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-2xl overflow-hidden bg-vk text-white font-black flex items-center justify-center shrink-0">{prof?.foto ? <img src={prof.foto} alt="" className="w-full h-full object-cover" /> : iniciales(nombreProf)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-slate-900 truncate">{nombreProf}</p>
                  <p className="text-xs text-slate-500 truncate">{elegidos.map((s) => s.nombre).join(', ')}</p>
                </div>
                <p className="font-black text-slate-900 tabular-nums">{fmtCOP(total)}</p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-4 space-y-2 text-sm">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-600" /> Tus datos</p>
                {[
                  [UserRound, nombreCompleto(perfil)],
                  [Phone, perfil.telefono],
                  [MapPin, `${perfil.direccion} · ${perfil.zona}`],
                  [Building2, perfil.torreApto],
                  [Landmark, perfil.referencia],
                  [Car, perfil.parqueadero === 'si' ? 'Hay parqueadero' : 'No hay parqueadero'],
                ].map(([I, t], i) => (
                  <p key={i} className="flex items-start gap-2 text-slate-800"><I size={15} className="text-blue-600 mt-0.5 shrink-0" /> <span className="min-w-0 break-words">{t}</span></p>
                ))}
                <button type="button" onClick={() => { setConfirmando(false); esperaConfirmar.current = true; setAcceso('completar'); }} className="text-xs font-bold text-blue-700 cursor-pointer">Editar mis datos</button>
              </div>
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              <button type="button" onClick={confirmar} disabled={enviando} className="vk-presion w-full bg-vk text-white font-extrabold py-4 rounded-2xl shadow-lg shadow-sky-500/30 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
                {enviando ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />} Confirmar cita
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cita creada */}
      {citaCreada && (
        <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Cita confirmada">
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 text-center">
            <span className="mx-auto w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center"><span className="w-14 h-14 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30"><Check size={30} strokeWidth={3} /></span></span>
            <h2 className="text-2xl font-black text-slate-900 mt-4">¡Cita agendada!</h2>
            <p className="text-sm text-slate-600 mt-1">{nombreProf.split(' ')[0]} te espera el <b className="capitalize">{partesFecha(citaCreada.fecha).largo}</b> a las <b>{citaCreada.hora}</b>.</p>
            <div className="bg-slate-50 rounded-2xl p-3 mt-4 text-left text-sm space-y-1">
              <p className="flex items-center gap-2"><Scissors size={14} className="text-blue-600" /> {citaCreada.servicios.map((s) => s.nombre).join(', ')}</p>
              <p className="flex items-center gap-2"><MapPin size={14} className="text-blue-600" /> {citaCreada.direccion} · {citaCreada.torreApto}</p>
              <p className="flex items-center gap-2 font-black"><CalendarDays size={14} className="text-blue-600" /> {citaCreada.precioTotal}</p>
            </div>
            <button type="button" onClick={() => navigate('/cliente?seccion=servicios')} className="vk-presion w-full mt-4 bg-vk text-white font-extrabold py-3.5 rounded-2xl cursor-pointer">Ver mi solicitud</button>
            <button type="button" onClick={() => { setCitaCreada(null); setElegidos([]); setHora(''); }} className="w-full mt-2 text-sm font-bold text-slate-500 py-2 cursor-pointer">Agendar otra cita</button>
          </div>
        </div>
      )}

      {/* Todas las reseñas */}
      {verResenas && rating && (
        <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setVerResenas(false)} role="dialog" aria-modal="true" aria-label="Reseñas">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-5 max-h-[85dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">Reseñas</h2>
              <button type="button" onClick={() => setVerResenas(false)} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={17} /></button>
            </div>
            <div className="flex items-center gap-3 mt-3 mb-4">
              <span className="text-4xl font-black text-slate-900">{rating.promedio.toFixed(1)}</span>
              <div>
                <div className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} className={n <= Math.round(rating.promedio) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                <p className="text-xs text-slate-500">{rating.total} {rating.total === 1 ? 'calificación' : 'calificaciones'}</p>
              </div>
            </div>
            <div className="space-y-2">
              {comentarios.length === 0 && <p className="text-sm text-slate-500">Aún no hay comentarios.</p>}
              {comentarios.map((r) => (
                <div key={r.id} className="bg-slate-50 rounded-2xl p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-800">{(r.clienteNombre || 'Cliente').split(' ')[0]}</p>
                    <div className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= r.estrellas ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">“{r.comentario}”</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ModalAccesoCliente
        abierto={!!acceso}
        modoInicial={acceso || 'entrar'}
        perfilActual={perfil}
        titulo="¿Ya eres cliente VISARKA?"
        onCerrar={() => { setAcceso(null); esperaConfirmar.current = false; }}
        onListo={() => setAcceso(null)}
      />
    </div>
  );
}
