import React, { useEffect, useMemo, useState } from 'react';
import { InsigniaNivel, InsigniaVerificado } from '../../../components/niveles/Niveles';
import { useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  Star, MapPin, ChevronRight, Check, Loader2, Home, PencilLine, X, Radar, Zap, CheckCircle2, Clock, Scissors, Navigation, HandCoins,
} from 'lucide-react';
import { dbCliente as db } from '../../../components/firebase';
import {
  PERFIL_VACIO, CAMPOS_DIRECCION, camposFaltantesDe, datosClienteParaCita, nombreCompleto, useClienteSesion,
} from '../../../clientes/cuentaCliente';
import ModalAccesoCliente from '../../../clientes/ModalAccesoCliente';
import FormularioDatosCliente from '../../../clientes/FormularioDatosCliente';
import BarraCliente from '../../../clientes/BarraCliente';
import OfertaDomicilio from './OfertaDomicilio';
import SelectorServicios from '../../../clientes/SelectorServicios';
import { fmtCOP, leerServicios, serviciosParaGuardar } from '../../../clientes/servicios';
import { fijarMoneda, fijarPais, moneda, monedaDePais } from '../../../components/ubicacion/moneda';
import { iniciales, nombreProfesional, fotoProfesional } from '../../../clientes/profesionalesInfo';
import { useProfesionalesPublicos, useCalificacionesProfesionales, atiendeEnZona, zonasDe } from '../../../clientes/profesionalesDisponibles';

const MOTIVOS_CANCELACION = [
  'Demora del profesional',
  'Cambio de planes',
  'Ya no necesito el servicio',
  'Precio no ajustado',
  'Problema de ubicación o acceso',
  'Emergencia personal',
  'Equivocación en el servicio elegido',
  'Encontré disponibilidad más rápido',
  'Otro',
];
const CLAVE_SOLICITUD = 'visarka_solicitud_inmediata';
const DATOS_BASICOS = ['nombre', 'apellido', 'telefono'];

// Posición fija (según el id) de cada profesional dentro del radar.
const posicionRadar = (id, n) => {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const angulo = ((h % 360) + n * 67) * (Math.PI / 180);
  const radio = 0.55 + ((h >> 8) % 100) / 100 * 0.3;
  return { left: `${50 + Math.cos(angulo) * radio * 50}%`, top: `${50 + Math.sin(angulo) * radio * 50}%` };
};

const Estrellas = ({ calif }) => (calif ? (
  <span className="flex items-center gap-0.5 text-xs font-bold text-slate-700"><Star size={12} className="fill-amber-400 text-amber-400" /> {calif.promedio.toFixed(1)} <span className="text-slate-400 font-semibold">({calif.total})</span></span>
) : <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">Nuevo</span>);

export default function AgendarInmediato() {
  const navigate = useNavigate();
  const sesion = useClienteSesion();
  const perfil = sesion.usuario ? sesion.perfil : null;
  const { activos } = useProfesionalesPublicos();
  const calificaciones = useCalificacionesProfesionales();

  const [buscando, setBuscando] = useState(true);
  const [zona, setZona] = useState(null); // null = aún no elegida (usa la del cliente si tiene)
  const [vista, setVista] = useState('radar'); // radar | servicios | direccion
  const [elegido, setElegido] = useState(null);
  const [servicios, setServicios] = useState(null);
  const [cantidades, setCantidades] = useState({});
  const [descripcion, setDescripcion] = useState('');
  const [acceso, setAcceso] = useState(null);
  const [usarRegistrada, setUsarRegistrada] = useState(true);
  const [datosDir, setDatosDir] = useState(null);
  const [mostrarErrores, setMostrarErrores] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [solicitudId, setSolicitudId] = useState(() => { try { return sessionStorage.getItem(CLAVE_SOLICITUD) || ''; } catch { return ''; } });
  const [solicitud, setSolicitud] = useState(null);
  const [aviso, setAviso] = useState('');
  const [cancelar, setCancelar] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVOS_CANCELACION[0]);
  const [otroMotivo, setOtroMotivo] = useState('');
  // «Haz tu oferta»: se abre si la eligió o si tiene una oferta en curso.
  const [ofertando, setOfertando] = useState(() => { try { return Boolean(sessionStorage.getItem('visarka_oferta_domicilio')) || new URLSearchParams(window.location.search).get('oferta') === '1'; } catch { return false; } });

  // Unos segundos de búsqueda en el radar antes de mostrar resultados.
  useEffect(() => { const t = setTimeout(() => setBuscando(false), 1900); return () => clearTimeout(t); }, []);

  // Servicios del profesional elegido.
  const elegidoId = elegido?.id || '';
  useEffect(() => {
    if (!elegidoId) return undefined;
    return onSnapshot(query(collection(db, 'servicios'), where('barberoId', '==', elegidoId)), (s) => setServicios(leerServicios(s.docs)), () => setServicios([]));
  }, [elegidoId]);

  // Seguimiento de la solicitud enviada.
  useEffect(() => {
    if (!solicitudId) return undefined;
    return onSnapshot(doc(db, 'serviciosenlinea', solicitudId), (s) => {
      const data = s.exists() ? { id: s.id, ...s.data() } : null;
      const estado = String(data?.estado || '').toLowerCase();
      if (!data || ['rechazada', 'cancelada'].includes(estado) || (data.etapa === 'finalizada')) {
        if (data && estado === 'rechazada') setAviso(`${(data.profesionalNombre || 'El profesional').split(' ')[0]} no puede atenderte ahora. Elige otro profesional.`);
        if (!data && !s.metadata.fromCache) setAviso('El profesional no pudo tomar tu solicitud. Elige otro profesional.');
        if (!data && s.metadata.fromCache) return;
        try { sessionStorage.removeItem(CLAVE_SOLICITUD); } catch { /* sin almacenamiento */ }
        setSolicitudId('');
        setSolicitud(null);
        return;
      }
      setSolicitud(data);
    }, () => {});
  }, [solicitudId]);

  const zonaCliente = perfil?.zona || '';
  const zonaActiva = zona ?? zonaCliente;
  const zonasDisponibles = useMemo(() => {
    const vistas = new Map();
    (activos || []).forEach((p) => zonasDe(p).forEach((z) => { const k = String(z).trim(); if (k && !vistas.has(k.toLowerCase())) vistas.set(k.toLowerCase(), k); }));
    return [...vistas.values()].sort((a, b) => a.localeCompare(b)).slice(0, 14);
  }, [activos]);

  const lista = useMemo(() => {
    const base = (activos || []).map((p) => ({ ...p, enZona: atiendeEnZona(p, zonaActiva) }));
    return base.sort((a, b) => (b.enZona - a.enZona) || ((calificaciones[b.id]?.promedio || 0) - (calificaciones[a.id]?.promedio || 0)));
  }, [activos, zonaActiva, calificaciones]);
  const enZona = lista.filter((p) => p.enZona);
  const otros = lista.filter((p) => !p.enZona);
  const cargandoLista = buscando || activos === null;

  const elegidos = (servicios || []).filter((s) => cantidades[s.id] > 0).map((s) => ({ ...s, cantidad: cantidades[s.id] }));
  const unidades = elegidos.reduce((a, s) => a + s.cantidad, 0);
  const total = elegidos.reduce((a, s) => a + s.precio * s.cantidad, 0);
  const cambiarCantidad = (id, d) => setCantidades((c) => ({ ...c, [id]: Math.max(0, Math.min(10, (c[id] || 0) + d)) }));

  const tieneDireccion = !!perfil && camposFaltantesDe(perfil, CAMPOS_DIRECCION).length === 0;
  const faltanBasicos = !!perfil && camposFaltantesDe(perfil, DATOS_BASICOS).length > 0;
  const usaRegistrada = usarRegistrada && tieneDireccion;
  const formDir = datosDir ?? { ...PERFIL_VACIO, ...(tieneDireccion ? {} : perfil || {}) };

  const elegirProfesional = (p) => {
    setAviso('');
    if (elegido?.id !== p.id) { setServicios(null); setCantidades({}); }
    setElegido(p);
    fijarMoneda(monedaDePais(p?.pais));
    fijarPais(p?.pais);
    setVista('servicios');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Al continuar se pide la sesión solo si hace falta.
  const continuarServicios = () => {
    setError('');
    if (!sesion.usuario) return setAcceso('telefono');
    if (faltanBasicos) return setAcceso('completar');
    setVista('direccion');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enviar = async () => {
    if (enviando || !perfil || !elegido) return;
    setMostrarErrores(true);
    if (!usaRegistrada) {
      const f = camposFaltantesDe(formDir, CAMPOS_DIRECCION);
      if (f.length) return setError(`Completa: ${f.map((c) => c.etiqueta).join(', ')}.`);
    }
    setEnviando(true);
    setError('');
    try {
      const lista = serviciosParaGuardar(elegidos);
      const nombreP = nombreProfesional(elegido);
      const direccion = usaRegistrada ? {} : {
        direccion: formDir.direccion.trim(), zona: formDir.zona.trim(), torreApto: formDir.torreApto.trim(),
        referencia: formDir.referencia.trim(), parqueadero: formDir.parqueadero, parqueaderoMoto: formDir.parqueadero === 'si',
      };
      const ref = await addDoc(collection(db, 'serviciosenlinea'), {
        ...datosClienteParaCita(sesion.usuario.uid, perfil),
        ...direccion,
        servicios: lista,
        serviciosDetalle: lista,
        precioTotal: `${fmtCOP(total)} ${moneda()}`,
        descripcion: descripcion.trim(),
        profesionalId: elegido.id,
        profesionalDestinoId: elegido.id,
        profesionalNombre: nombreP,
        soloProfesional: true,
        estado: 'pendiente',
        tipoSolicitud: 'seleccion_profesional',
        creadoEn: serverTimestamp(),
      });
      try { sessionStorage.setItem(CLAVE_SOLICITUD, ref.id); } catch { /* sin almacenamiento */ }
      setSolicitudId(ref.id);
      setVista('radar');
      window.scrollTo({ top: 0 });
    } catch (e) {
      console.error(e);
      setError('No se pudo enviar tu solicitud. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const confirmarCancelacion = async (e) => {
    e.preventDefault();
    const motivoFinal = motivo === 'Otro' ? otroMotivo.trim() : motivo;
    if (!motivoFinal) return;
    setEnviando(true);
    try {
      await updateDoc(doc(db, 'serviciosenlinea', solicitudId), { estado: 'cancelada', motivoCancelacion: motivoFinal, canceladoEn: serverTimestamp() });
      setCancelar(false);
    } catch (err) {
      console.error(err);
    } finally {
      setEnviando(false);
    }
  };

  const fotoElegido = elegido ? fotoProfesional(elegido) : '';
  const nombreElegido = elegido ? nombreProfesional(elegido) : '';

  if (ofertando && !solicitudId) return <OfertaDomicilio onVolver={() => { setOfertando(false); window.scrollTo({ top: 0 }); }} />;

  // ---------- Solicitud enviada: esperando o aceptada ----------
  if (solicitudId) {
    const aceptada = String(solicitud?.estado || '').toLowerCase() === 'aceptada';
    const pid = solicitud?.profesionalId || solicitud?.profesionalDestinoId;
    const prof = (activos || []).find((p) => p.id === pid) || { nombre: solicitud?.profesionalNombre };
    const foto = fotoProfesional(prof);
    const nombre = solicitud?.profesionalNombre || nombreProfesional(prof);
    return (
      <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60">
        <header className={`${aceptada ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-vk-intenso'} text-white rounded-b-[2.5rem] relative overflow-hidden transition-colors duration-500`}>
          <div className="relative max-w-xl mx-auto px-4 pt-4 pb-10">
            <BarraCliente sesion={sesion} onEntrar={() => setAcceso('entrar')} />
            <div className="relative mx-auto mt-8 w-52 h-52 flex items-center justify-center">
              {!aceptada && [0, 1, 2].map((n) => (
                <span key={n} className="vk-radar-onda absolute inset-0 rounded-full ring-2 ring-white/50" style={{ animationDelay: `${n * 0.85}s` }} />
              ))}
              <span className="relative w-28 h-28 rounded-[2rem] overflow-hidden ring-4 ring-white/40 shadow-2xl bg-white/20 flex items-center justify-center text-3xl font-black">
                {!solicitud ? <span className="vk-esqueleto bg-white/25! w-full h-full" /> : foto ? <img src={foto} alt={nombre} className="w-full h-full object-cover" /> : iniciales(nombre)}
              </span>
              {aceptada && <span className="absolute bottom-6 right-10 w-10 h-10 rounded-full bg-white text-emerald-600 flex items-center justify-center shadow-lg"><Check size={22} strokeWidth={3} /></span>}
            </div>
            <div className="text-center mt-2">
              <h1 className="text-2xl font-black leading-tight">{aceptada ? `¡${nombre.split(' ')[0]} aceptó tu servicio!` : `Esperando a ${nombre.split(' ')[0] || 'tu profesional'}…`}</h1>
              <p className="text-sm text-white/85 mt-1 max-w-xs mx-auto">{aceptada ? `Llega en unos ${solicitud?.minutosLlegada || 30} minutos. Te avisamos cada paso.` : 'Le enviamos tu solicitud. En cuanto la acepte lo verás aquí.'}</p>
            </div>
          </div>
        </header>
        <main className="max-w-xl mx-auto px-4 -mt-5 relative space-y-3 pb-10">
          <div className="bg-white rounded-3xl ring-1 ring-slate-200/80 shadow-lg shadow-slate-900/5 p-4 space-y-2 text-sm">
            <p className="flex items-start gap-2"><Scissors size={15} className="text-blue-600 mt-0.5 shrink-0" /> {(solicitud?.servicios || []).map((s) => (typeof s === 'string' ? s : s.nombre)).join(', ') || '…'}</p>
            <p className="flex items-start gap-2"><MapPin size={15} className="text-blue-600 mt-0.5 shrink-0" /> {[solicitud?.direccion, solicitud?.torreApto].filter(Boolean).join(' · ') || '…'}</p>
            {solicitud?.precioTotal && <p className="flex items-center justify-between font-black text-slate-900 pt-2 border-t border-slate-100"><span>Total</span><span className="tabular-nums">{solicitud.precioTotal}</span></p>}
          </div>
          {aceptada ? (
            <>
              <button type="button" onClick={() => { try { sessionStorage.removeItem(CLAVE_SOLICITUD); } catch { /* */ } navigate('/cliente?seccion=servicios'); }} className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-4 rounded-2xl shadow-lg shadow-sky-500/25 cursor-pointer flex items-center justify-center gap-2"><Navigation size={17} /> Seguir mi servicio</button>
              <button type="button" onClick={() => { try { sessionStorage.removeItem(CLAVE_SOLICITUD); } catch { /* */ } navigate('/'); }} className="vk-presion w-full bg-slate-100 text-slate-700 font-bold text-sm py-3 rounded-2xl cursor-pointer">Volver al inicio</button>
            </>
          ) : (
            <>
              <p className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500"><Clock size={13} /> Normalmente responden en pocos minutos</p>
              <button type="button" onClick={() => setCancelar(true)} className="vk-presion w-full bg-white ring-1 ring-rose-200 text-rose-600 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Cancelar solicitud</button>
            </>
          )}
        </main>

        {cancelar && (
          <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setCancelar(false)} role="dialog" aria-modal="true" aria-label="Cancelar solicitud">
            <form onSubmit={confirmarCancelacion} className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-slate-900">¿Por qué cancelas?</h2>
                <button type="button" onClick={() => setCancelar(false)} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={17} /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                {MOTIVOS_CANCELACION.map((m) => (
                  <button key={m} type="button" onClick={() => setMotivo(m)} className={`vk-presion text-xs font-bold px-3 py-2 rounded-full cursor-pointer ${motivo === m ? 'bg-vk text-white' : 'bg-slate-100 text-slate-700'}`}>{m}</button>
                ))}
              </div>
              {motivo === 'Otro' && <textarea value={otroMotivo} onChange={(e) => setOtroMotivo(e.target.value)} rows={2} placeholder="Cuéntanos el motivo" className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-2xl px-3.5 py-2.5 text-sm outline-none" />}
              <button type="submit" disabled={enviando || (motivo === 'Otro' && !otroMotivo.trim())} className="vk-presion w-full bg-rose-600 text-white font-extrabold text-sm py-3.5 rounded-2xl disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2">{enviando && <Loader2 size={16} className="animate-spin" />} Cancelar solicitud</button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ---------- Servicios del profesional elegido ----------
  if (vista === 'servicios' || vista === 'direccion') {
    return (
      <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60 pb-28">
        <header className="bg-vk-intenso text-white rounded-b-[2.5rem] relative overflow-hidden">
          <div className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-white/10 pointer-events-none" />
          <div className="relative max-w-xl mx-auto px-4 pt-4 pb-9">
            <BarraCliente sesion={sesion} onEntrar={() => setAcceso('entrar')} onVolver={() => setVista(vista === 'direccion' ? 'servicios' : 'radar')} />
            <div className="flex items-center gap-3.5 mt-5">
              <span className="w-16 h-16 rounded-2xl overflow-hidden ring-2 ring-white/40 bg-white/20 flex items-center justify-center text-xl font-black shrink-0">{fotoElegido ? <img src={fotoElegido} alt="" className="w-full h-full object-cover" /> : iniciales(nombreElegido)}</span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-sky-100 uppercase tracking-wider flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" /> Disponible ahora</p>
                <h1 className="text-xl font-black leading-tight truncate">{nombreElegido}</h1>
                <p className="text-xs text-sky-100 truncate">{elegido?.especialidad || 'Profesional VISARKA'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-xl mx-auto px-3 sm:px-4 -mt-5 relative">
          <div className="bg-white rounded-[2rem] ring-1 ring-slate-200/80 shadow-xl shadow-slate-900/5 p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-1.5 mb-4" aria-hidden="true">
              <span className="h-1.5 rounded-full bg-vk" />
              <span className={`h-1.5 rounded-full ${vista === 'direccion' ? 'bg-vk' : 'bg-slate-200'}`} />
            </div>
            {vista === 'servicios' ? (
              <>
                <h2 className="text-lg font-black text-slate-900 mb-3">¿Qué te quieres hacer?</h2>
                <SelectorServicios servicios={servicios} cantidades={cantidades} onCambiar={cambiarCantidad} />
                <label className="block mt-4">
                  <span className="text-xs font-bold text-slate-600 mb-1 block">¿Algo que deba saber? (opcional)</span>
                  <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} placeholder="Ej: degradado bajo, somos 2 personas…" className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-2.5 text-sm outline-none" />
                </label>
              </>
            ) : sesion.cargando || !perfil ? (
              <div className="space-y-2">{[0, 1].map((n) => <div key={n} className="vk-esqueleto h-16 rounded-2xl" />)}</div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-lg font-black text-slate-900">¿A dónde va {nombreElegido.split(' ')[0]}?</h2>
                {tieneDireccion ? (
                  <div className="space-y-2" role="radiogroup" aria-label="Dirección del servicio">
                    {[
                      [true, Home, 'A mi dirección registrada', [perfil.direccion, perfil.torreApto, perfil.zona].filter(Boolean).join(' · ')],
                      [false, PencilLine, 'Cambiar a otra dirección', 'Escribe dónde te atendemos esta vez'],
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
                  <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Aún no tienes una dirección registrada. Escríbela para que {nombreElegido.split(' ')[0]} pueda llegar.</p>
                )}
                {!usaRegistrada && (
                  <div className="vk-aparecer">
                    <FormularioDatosCliente valores={formDir} onCambiar={setDatosDir} mostrarErrores={mostrarErrores} conNombre={false} conTelefono={false} conEmail={false} />
                  </div>
                )}
                <div className="bg-slate-50 rounded-2xl p-3.5 text-sm space-y-1">
                  {elegidos.map((s) => <p key={s.id} className="flex justify-between gap-2"><span><b className="text-blue-700">{s.cantidad}×</b> {s.nombre}</span><span className="font-bold tabular-nums">{fmtCOP(s.precio * s.cantidad)}</span></p>)}
                  <p className="flex justify-between font-black text-slate-900 pt-1.5 border-t border-slate-200"><span>Total</span><span className="tabular-nums">{fmtCOP(total)}</span></p>
                  <p className="text-xs text-slate-500 pt-1">A nombre de {nombreCompleto(perfil)} · {perfil.telefono}</p>
                </div>
                {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              </div>
            )}
          </div>
        </main>

        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/70 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="max-w-xl mx-auto flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-slate-500 font-semibold">{unidades ? `${unidades} ${unidades === 1 ? 'servicio' : 'servicios'}` : 'Elige al menos uno'}</p>
              <p className="text-xl font-black text-slate-900 tabular-nums">{fmtCOP(total)}</p>
            </div>
            {vista === 'servicios' ? (
              <button type="button" disabled={!unidades} onClick={continuarServicios} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:bg-none disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none">Continuar <ChevronRight size={16} /></button>
            ) : (
              <button type="button" disabled={enviando || !perfil} onClick={faltanBasicos ? () => setAcceso('completar') : enviar} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:opacity-60">
                {enviando ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />} Pedir ahora
              </button>
            )}
          </div>
        </div>

        <ModalAccesoCliente
          abierto={!!acceso}
          modoInicial={acceso || 'entrar'}
          perfilActual={perfil}
          titulo="Inicia sesión para pedir"
          onCerrar={() => setAcceso(null)}
          onListo={() => { setAcceso(null); setVista('direccion'); window.scrollTo({ top: 0 }); }}
        />
      </div>
    );
  }

  // ---------- Radar ----------
  const enRadar = enZona.slice(0, 7);
  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60 pb-10">
      <header className="bg-vk-intenso text-white rounded-b-[2.5rem] relative overflow-hidden">
        <div className="relative max-w-3xl mx-auto px-4 pt-4 pb-8">
          <BarraCliente sesion={sesion} onEntrar={() => setAcceso('entrar')} />
          <div className="sm:flex sm:items-center sm:gap-8 mt-4">
            <div className="relative mx-auto sm:mx-0 w-60 h-60 sm:w-64 sm:h-64 shrink-0">
              <span className="absolute inset-0 rounded-full bg-white/5 ring-1 ring-white/20" />
              <span className="absolute inset-[16%] rounded-full ring-1 ring-white/20" />
              <span className="absolute inset-[33%] rounded-full ring-1 ring-white/25" />
              <span className="absolute left-1/2 top-0 bottom-0 w-px bg-white/10" />
              <span className="absolute top-1/2 left-0 right-0 h-px bg-white/10" />
              {[0, 1].map((n) => <span key={n} className="vk-radar-onda absolute inset-0 rounded-full ring-2 ring-cyan-200/60" style={{ animationDelay: `${n * 1.3}s` }} />)}
              <span className="vk-radar-barrido absolute inset-0 rounded-full" style={{ background: 'conic-gradient(from 0deg, rgba(165,243,252,0.45), rgba(165,243,252,0) 70deg)' }} />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white text-blue-700 flex items-center justify-center shadow-xl ring-4 ring-white/30"><MapPin size={22} /></span>
              {!cargandoLista && enRadar.map((p, n) => {
                const foto = fotoProfesional(p);
                return (
                  <button key={p.id} type="button" onClick={() => elegirProfesional(p)} aria-label={`Elegir a ${nombreProfesional(p)}`}
                    className="vk-aparecer absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full overflow-hidden ring-2 ring-white shadow-lg bg-emerald-400 text-white text-xs font-black flex items-center justify-center cursor-pointer hover:scale-110 transition-transform"
                    style={{ ...posicionRadar(p.id, n), animationDelay: `${n * 120}ms` }}>
                    {foto ? <img src={foto} alt="" className="w-full h-full object-cover" /> : iniciales(nombreProfesional(p))}
                  </button>
                );
              })}
            </div>
            <div className="text-center sm:text-left mt-4 sm:mt-0">
              <p className="text-xs font-extrabold tracking-widest text-sky-100 uppercase flex items-center justify-center sm:justify-start gap-1.5"><Radar size={14} /> Pedir ya</p>
              <h1 className="text-2xl sm:text-3xl font-black leading-tight mt-1" aria-live="polite">
                {cargandoLista ? 'Buscando profesionales cerca de ti…' : lista.length ? `${lista.length} ${lista.length === 1 ? 'profesional disponible' : 'profesionales disponibles'} ahora` : 'Nadie disponible en este momento'}
              </h1>
              <p className="text-sm text-sky-100 mt-1">{cargandoLista ? 'Revisando quién puede atenderte ya' : 'Elige uno y pide tu servicio a domicilio.'}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3 sm:px-6 -mt-5 relative space-y-4">
        <button type="button" onClick={() => { setOfertando(true); window.scrollTo({ top: 0 }); }}
          className="vk-presion vk-aparecer w-full text-left bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-3xl p-4 shadow-lg shadow-emerald-600/25 flex items-center gap-3.5 cursor-pointer">
          <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0"><HandCoins size={24} /></span>
          <span className="flex-1 min-w-0">
            <span className="block font-black text-lg leading-tight">Haz tu oferta</span>
            <span className="block text-xs text-white/90">Tú pones el precio y llega a todos a la vez. El primero que acepte va en camino.</span>
          </span>
          <ChevronRight size={20} className="shrink-0" />
        </button>
        {aviso && <p className="vk-aparecer bg-amber-50 ring-1 ring-amber-200 text-amber-900 text-sm font-semibold rounded-2xl p-3.5 shadow-sm">{aviso}</p>}
        {zonasDisponibles.length > 0 && (
          <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl shadow-lg shadow-slate-900/5 p-2 flex gap-1.5 overflow-x-auto scrollbar-none">
            {[['', 'Todas las zonas'], ...zonasDisponibles.map((z) => [z, z])].map(([v, t]) => (
              <button key={t} type="button" onClick={() => setZona(v)} className={`vk-presion shrink-0 text-xs font-bold px-3.5 py-2 rounded-full cursor-pointer ${zonaActiva.toLowerCase() === v.toLowerCase() ? 'bg-vk text-white' : 'bg-slate-50 text-slate-700'}`}>{t}</button>
            ))}
          </div>
        )}

        {cargandoLista ? (
          <div className="grid sm:grid-cols-2 gap-3">{[0, 1, 2, 3].map((n) => <div key={n} className="vk-esqueleto h-24 rounded-3xl" />)}</div>
        ) : lista.length === 0 ? (
          <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-6 text-center">
            <p className="font-black text-slate-900">Ningún profesional está conectado ahora</p>
            <p className="text-sm text-slate-500 mt-1">Puedes agendar una cita con anticipación.</p>
            <button type="button" onClick={() => navigate('/profesionalesactivos?modo=anticipacion')} className="vk-presion mt-3 bg-vk text-white font-extrabold text-sm px-5 py-3 rounded-2xl cursor-pointer">Agendar con anticipación</button>
          </div>
        ) : (
          [[enZona, zonaActiva ? `En ${zonaActiva}` : 'Disponibles ahora'], [otros, 'En otras zonas']].filter(([l]) => l.length).map(([grupo, titulo]) => (
            <section key={titulo}>
              <h2 className="text-sm font-black text-slate-700 mb-2 px-1 flex items-center gap-2">{titulo} <span className="text-xs font-bold text-slate-400">{grupo.length}</span></h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {grupo.map((p, n) => {
                  const foto = fotoProfesional(p);
                  const nombre = nombreProfesional(p);
                  return (
                    <button key={p.id} type="button" onClick={() => elegirProfesional(p)} style={{ animationDelay: `${Math.min(n, 8) * 50}ms` }}
                      className="vk-aparecer vk-presion text-left bg-white ring-1 ring-slate-200/80 hover:ring-blue-300 rounded-3xl p-3.5 shadow-sm flex items-center gap-3 cursor-pointer">
                      <span className="relative shrink-0">
                        <span className="w-16 h-16 rounded-2xl overflow-hidden bg-vk text-white text-lg font-black flex items-center justify-center">{foto ? <img src={foto} alt="" className="w-full h-full object-cover" loading="lazy" /> : iniciales(nombre)}</span>
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1 font-extrabold text-slate-900 min-w-0"><span className="truncate">{nombre}</span>{p.verificado && <InsigniaVerificado tam={11} />}{p.nivel?.n > 0 && <InsigniaNivel nivel={p.nivel.n} className="shrink-0" />}</span>
                        <span className="block text-xs text-slate-500 truncate">{p.especialidad || 'Profesional VISARKA'}</span>
                        <span className="flex items-center gap-2 mt-1">
                          <Estrellas calif={calificaciones[p.id]} />
                          {zonasDe(p)[0] && <span className="text-[11px] text-slate-500 truncate flex items-center gap-0.5"><MapPin size={11} /> {zonasDe(p).slice(0, 2).join(', ')}</span>}
                        </span>
                      </span>
                      <span className="shrink-0 w-9 h-9 rounded-full bg-vk-suave text-blue-700 flex items-center justify-center"><ChevronRight size={18} /></span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}
        <p className="text-center text-xs text-slate-500 flex items-center justify-center gap-1.5 pt-2"><CheckCircle2 size={13} className="text-emerald-500" /> Profesionales verificados por VISARKA</p>
      </main>

      <ModalAccesoCliente abierto={!!acceso} modoInicial={acceso || 'entrar'} perfilActual={perfil} onCerrar={() => setAcceso(null)} onListo={() => setAcceso(null)} />
    </div>
  );
}

