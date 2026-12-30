import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { collection, doc, getDoc, onSnapshot, query, setDoc, updateDoc, where, serverTimestamp } from 'firebase/firestore';
import {
  Home, CalendarClock, UserRound, Zap, CalendarDays, Star, LogOut, MapPin, ChevronRight,
  AlertTriangle, Loader2, CheckCircle2, X, Clock, Scissors, Navigation, ScanFace, Plus, ShoppingBag, Package,
} from 'lucide-react';
import { accesoCliente, cerrarTodo, entrarAlRol, irARegistroMx, rolPorId } from '../../clientes/pasarRol';
import { abrirPerfilRol, estadoCuentas } from '../../clientes/solicitudesRol';
import SolicitudRol from '../../clientes/SolicitudRol';
import ConfirmarPanel from '../../clientes/ConfirmarPanel';
import { vincularDueno } from '../../barberias/duenoBarbero';
import { dbCliente as db } from '../../components/firebase';
import UbicacionObligatoria, { faltaUbicacion } from '../../components/ubicacion/UbicacionObligatoria';
import {
  LOGO_VISARKA, PERFIL_VACIO, activarPanelCliente, esCuentaCliente, useClienteSesion, perfilCompleto, camposFaltantes, porcentajePerfil,
  guardarPerfilCliente, nombreCompleto, buscarClientePorTelefono, normalizarTelefono,
} from '../../clientes/cuentaCliente';
import FormularioDatosCliente from '../../clientes/FormularioDatosCliente';
import ConfirmarSalida from '../../clientes/ConfirmarSalida';
import ModalAccesoCliente from '../../clientes/ModalAccesoCliente';
import { useProfesionales, nombreProfesional, fotoProfesional, iniciales } from '../../clientes/profesionalesInfo';
import { recordarCliente, olvidarCliente } from '../../clientes/sesionRecordada';
import { escucharMarketplace } from '../../marketplace/datosMarketplace';
import TarjetaProducto from '../../marketplace/TarjetaProducto';
import BarberiasCercanas from '../../clientes/BarberiasCercanas';
import { claveTelefono } from '../../clientes/claveCliente';
import {
  DetalleServicio, ResumenHistorial, dinero, faltaCalificar, logoEst, montoDe, nombreEst, useEstablecimientosInfo,
} from '../../clientes/historialCliente';

const nombreProfDe = (p, item) => (p ? nombreProfesional(p) : (item?.profesionalNombre || item?.barberoNombre || 'Profesional VISARKA'));

const MisAsesorias = lazy(() => import('../../visagismo/MisAsesorias'));

function TiendaCliente() {
  const [productos, setProductos] = useState(null);
  useEffect(() => escucharMarketplace(setProductos, () => setProductos([]), 60), []);
  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white p-5">
        <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/15" />
        <span className="relative w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center"><ShoppingBag size={22} /></span>
        <h1 className="relative text-2xl font-black mt-3">Tienda VISARKA</h1>
        <p className="relative text-sm text-white/85 mt-1">Productos de las barberías VISARKA. Pídelos directo por WhatsApp.</p>
      </section>
      {productos === null ? (
        <div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="vk-esqueleto h-64 rounded-3xl" />)}</div>
      ) : !productos.length ? (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-6 text-center">
          <Package size={30} className="mx-auto text-slate-300" />
          <p className="font-black text-slate-900 mt-2">Aún no hay productos publicados</p>
          <p className="text-sm text-slate-500">Muy pronto verás aquí los productos de las barberías.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{productos.map((p) => <TarjetaProducto key={p.id} p={p} clase="" />)}</div>
      )}
    </>
  );
}

const ETAPAS_CLIENTE = [
  { id: 'aceptada', texto: 'Aceptado' },
  { id: 'en_camino', texto: 'En camino' },
  { id: 'llegue', texto: 'Llegó' },
  { id: 'en_servicio', texto: 'En servicio' },
];

const fechaBonita = (f) => {
  if (!f) return '';
  const [y, m, d] = String(f).split('-').map(Number);
  if (!y || !m || !d) return String(f);
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
};

const textoServicios = (x) => {
  if (Array.isArray(x.servicios) && x.servicios.length) return x.servicios.map((s) => (typeof s === 'string' ? s : s.nombre)).filter(Boolean).join(', ');
  return x.servicio || 'Servicio VISARKA';
};

// Agrupa citas y solicitudes del cliente en: en curso, pendientes e historial.
const clasificar = (citas, solicitudes) => {
  const conCita = new Set(citas.map((c) => c.solicitudId).filter(Boolean));
  const items = [
    ...citas.map((c) => ({ ...c, tipo: 'cita' })),
    ...solicitudes.filter((s) => !conCita.has(s.id)).map((s) => ({ ...s, tipo: 'solicitud' })),
  ];
  const grupos = { curso: [], pendientes: [], historial: [] };
  items.forEach((x) => {
    const estado = String(x.estado || '').toLowerCase();
    const etapa = String(x.etapa || '').toLowerCase();
    if (['finalizada', 'completada'].includes(estado) || etapa === 'finalizada' || ['cancelada', 'rechazada', 'expirada'].includes(estado)) grupos.historial.push(x);
    else if (['en_camino', 'llegue', 'en_servicio'].includes(etapa) || (etapa === 'aceptada' && x.origen === 'serviciosenlinea') || (x.tipo === 'solicitud' && estado === 'aceptada')) grupos.curso.push(x);
    else grupos.pendientes.push(x);
  });
  const clave = (x) => `${x.fecha || ''} ${x.hora || ''}`;
  grupos.pendientes.sort((a, b) => clave(a).localeCompare(clave(b)));
  grupos.historial.sort((a, b) => clave(b).localeCompare(clave(a)));
  return grupos;
};

const Estrellas = ({ valor = 0, tam = 16, onElegir }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        disabled={!onElegir}
        onClick={() => onElegir?.(n)}
        aria-label={`${n} estrellas`}
        className={onElegir ? 'vk-presion cursor-pointer p-0.5' : 'cursor-default'}
      >
        <Star size={tam} className={n <= valor ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
      </button>
    ))}
  </div>
);

function ModalCalificar({ item, profesional, est, perfil, uid, usuario, onCerrar }) {
  const yaProf = Boolean(item.calificacion);
  const conEst = Boolean(item.establecimientoId) && !item.calificacionEstablecimiento;
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState('');
  const [estrellasEst, setEstrellasEst] = useState(0);
  const [comentarioEst, setComentarioEst] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const barberoId = item.barberoId || item.profesionalId;

  const enviar = async () => {
    if (!yaProf && !estrellas) return setError('Elige de 1 a 5 estrellas para tu profesional.');
    if (conEst && !estrellasEst) return setError('Elige de 1 a 5 estrellas para el establecimiento.');
    setGuardando(true);
    try {
      if (item.establecimientoId && item.tipo === 'cita') {
        // Citas de establecimientos: las guarda el servidor (comprueba que el servicio es tuyo).
        const token = await usuario.getIdToken();
        const r = await fetch('/api/calificar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ accion: 'calificarCliente', id: item.id, estrellas: yaProf ? 0 : estrellas, comentario, estrellasEst: conEst ? estrellasEst : 0, comentarioEst }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok && r.status !== 409) throw new Error(j.error || 'No se pudo guardar');
        onCerrar(true);
        return;
      }
      await setDoc(doc(db, 'calificaciones', item.id), {
        barberoId, clienteId: uid, clienteNombre: nombreCompleto(perfil), citaId: item.id,
        estrellas, comentario: comentario.trim(), servicio: textoServicios(item), creadoEn: serverTimestamp(),
      });
      await updateDoc(doc(db, item.tipo === 'cita' ? 'citas' : 'serviciosenlinea', item.id), { calificacion: estrellas, comentarioCalificacion: comentario.trim() });
      onCerrar(true);
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar tu calificación.');
    } finally {
      setGuardando(false);
    }
  };

  const textos = ['', 'Muy malo', 'Malo', 'Bueno', 'Muy bueno', '¡Excelente!'];
  return (
    <div className="vk-capa fixed inset-0 z-[80] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-5 text-center max-h-[92vh] overflow-y-auto">
        <div className="flex justify-end"><button type="button" onClick={() => onCerrar()} aria-label="Cerrar" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={16} /></button></div>
        {!yaProf && (
          <>
            <Avatar foto={fotoProfesional(profesional)} nombre={nombreProfDe(profesional, item)} tam="w-20 h-20 text-2xl" anillo />
            <h3 className="text-lg font-black text-slate-900 mt-3">¿Cómo te atendió {nombreProfDe(profesional, item).split(' ')[0]}?</h3>
            <p className="text-xs text-slate-500">{textoServicios(item)}</p>
            <div className="flex justify-center mt-4"><Estrellas valor={estrellas} tam={34} onElegir={setEstrellas} /></div>
            <p className="text-sm font-bold text-amber-600 h-5 mt-1">{textos[estrellas]}</p>
            <textarea rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={280} placeholder="Cuéntanos lo que más te gustó (opcional)" className="w-full mt-2 bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-2xl px-3.5 py-2.5 text-base outline-none resize-none" />
          </>
        )}
        {conEst && (
          <div className={yaProf ? '' : 'mt-4 pt-4 border-t border-slate-100'}>
            <Avatar foto={logoEst(est)} nombre={nombreEst(item, est) || 'Establecimiento'} tam={yaProf ? 'w-20 h-20 text-2xl' : 'w-12 h-12 text-base'} anillo />
            <h3 className="text-base font-black text-slate-900 mt-2">¿Y cómo te fue en {nombreEst(item, est) || 'el establecimiento'}?</h3>
            <p className="text-xs text-slate-500">Atención, lugar, limpieza y ambiente</p>
            <div className="flex justify-center mt-3"><Estrellas valor={estrellasEst} tam={30} onElegir={setEstrellasEst} /></div>
            <p className="text-sm font-bold text-amber-600 h-5 mt-1">{textos[estrellasEst]}</p>
            <textarea rows={2} value={comentarioEst} onChange={(e) => setComentarioEst(e.target.value)} maxLength={280} placeholder="¿Algo que quieras contarle al establecimiento? (opcional)" className="w-full mt-2 bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-2xl px-3.5 py-2.5 text-base outline-none resize-none" />
          </div>
        )}
        {error && <p className="text-sm text-rose-600 font-semibold mt-2">{error}</p>}
        <button type="button" onClick={enviar} disabled={guardando} className="vk-presion w-full mt-3 bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
          {guardando && <Loader2 size={16} className="animate-spin" />} Enviar calificación
        </button>
      </div>
    </div>
  );
}

const Avatar = ({ foto, nombre, tam = 'w-12 h-12 text-base', anillo = false }) => (
  <span className={`${tam} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center font-black text-white bg-vk mx-auto ${anillo ? 'ring-4 ring-sky-100' : ''}`}>
    {foto ? <img src={foto} alt={nombre} className="w-full h-full object-cover" loading="lazy" /> : iniciales(nombre)}
  </span>
);

function TarjetaServicio({ item, profesional, est, onCalificar, onAbrir, retraso = 0 }) {
  const nombre = profesional ? nombreProfesional(profesional) : (item.profesionalNombre || item.barberoNombre || (item.tipo === 'solicitud' ? 'Buscando profesional…' : 'Profesional VISARKA'));
  const lugar = nombreEst(item, est);
  const estado = String(item.estado || '').toLowerCase();
  const etapa = String(item.etapa || '').toLowerCase();
  const finalizado = ['finalizada', 'completada'].includes(estado) || etapa === 'finalizada';
  const cancelado = ['cancelada', 'rechazada', 'expirada'].includes(estado);
  const buscando = item.tipo === 'solicitud' && estado === 'pendiente';
  const iEtapa = ETAPAS_CLIENTE.findIndex((e) => e.id === etapa);
  const enCurso = !finalizado && !cancelado && iEtapa >= 0 && (iEtapa > 0 || item.origen === 'serviciosenlinea');

  const chip = finalizado ? ['Finalizado', 'bg-emerald-50 text-emerald-700']
    : cancelado ? ['Cancelado', 'bg-rose-50 text-rose-700']
      : buscando ? ['Buscando', 'bg-amber-50 text-amber-700']
        : enCurso ? [ETAPAS_CLIENTE[iEtapa].texto, 'bg-blue-50 text-blue-700']
          : ['Confirmada', 'bg-sky-50 text-sky-700'];

  return (
    <div role="button" tabIndex={0} onClick={() => onAbrir?.(item)} onKeyDown={(e) => e.key === 'Enter' && onAbrir?.(item)} className="vk-aparecer vk-presion bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm cursor-pointer text-left" style={{ animationDelay: `${retraso}ms` }}>
      <div className="flex items-center gap-3">
        {buscando ? (
          <span className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><Loader2 size={20} className="animate-spin" /></span>
        ) : (
          <Avatar foto={fotoProfesional(profesional)} nombre={nombre} />
        )}
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-slate-900 truncate">{nombre}</p>
          {lugar && <p className="text-[11px] font-bold text-indigo-600 truncate">📍 {lugar}</p>}
          <p className="text-xs text-slate-500 truncate">{textoServicios(item)}</p>
        </div>
        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${chip[1]}`}>{chip[0]}</span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-slate-600">
        {(item.fecha || item.tipo === 'solicitud') && (
          <span className="flex items-center gap-1.5"><CalendarDays size={13} className="text-blue-600" /> {item.fecha ? fechaBonita(item.fecha) : 'Lo antes posible'}</span>
        )}
        {item.hora && <span className="flex items-center gap-1.5"><Clock size={13} className="text-blue-600" /> {item.hora}</span>}
        {montoDe(item) > 0 && <span className="flex items-center gap-1.5 font-bold text-slate-800"><Scissors size={13} className="text-blue-600" /> {dinero(montoDe(item) + (finalizado ? Number(item.propina) || 0 : 0), item, est)}</span>}
      </div>

      {enCurso && (
        <div className="mt-3">
          <div className="flex gap-1">
            {ETAPAS_CLIENTE.map((e, i) => (
              <span key={e.id} className={`h-1.5 flex-1 rounded-full ${i <= iEtapa ? 'bg-vk' : 'bg-slate-200'}`} />
            ))}
          </div>
          <p className="text-xs font-bold text-blue-700 mt-1.5 flex items-center gap-1.5">
            <Navigation size={12} /> {etapa === 'en_camino' ? 'Tu profesional va en camino' : etapa === 'llegue' ? 'Tu profesional llegó' : etapa === 'en_servicio' ? 'Servicio en curso' : `Llega aprox. a las ${item.hora || '—'}`}
          </p>
        </div>
      )}

      {finalizado && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          {!faltaCalificar(item) ? (
            <>
              <Estrellas valor={item.calificacion || item.calificacionEstablecimiento} tam={15} />
              <span className="text-xs text-slate-500 truncate">{item.comentarioCalificacion ? `“${item.comentarioCalificacion}”` : 'Gracias por calificar'}</span>
            </>
          ) : (
            <button type="button" onClick={(e) => { e.stopPropagation(); onCalificar(item); }} className="vk-presion w-full bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold text-sm py-2.5 rounded-2xl cursor-pointer flex items-center justify-center gap-1.5">
              <Star size={15} className="fill-amber-400 text-amber-400" /> {item.establecimientoId ? 'Calificar profesional y establecimiento' : 'Calificar a tu profesional'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function PanelCliente() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { usuario, perfil, cargando } = useClienteSesion();
  const tab = params.get('seccion') || 'inicio';
  const setTab = (t) => setParams(t === 'inicio' ? {} : { seccion: t }, { replace: true });

  const [citas, setCitas] = useState([]);
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargandoServicios, setCargandoServicios] = useState(true);
  const [grupoElegido, setGrupo] = useState(null);
  const [calificando, setCalificando] = useState(null);
  const [acceso] = useState(() => (['entrar', 'registro'].includes(params.get('acceso')) ? params.get('acceso') : null));
  const [hojaPedir, setHojaPedir] = useState(false);
  const [solicitud, setSolicitud] = useState(null);
  const [bloqueoBarberia, setBloqueoBarberia] = useState('');
  const [confirmarPanel, setConfirmarPanel] = useState(null); // { rol, enlazar, fase }
  const [entrando, setEntrando] = useState('');
  const [cuentas, setCuentas] = useState(null);
  // Desde la página principal ("Registrar mi barbería", "Soy barbero"…): primero la cuenta
  // de cliente y luego se pasa directo al acceso de ese rol.
  const destino = rolPorId(params.get('destino'))?.id || '';
  const vacantePendiente = params.get('vacante');
  const [formEditado, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [mostrarErrores, setMostrarErrores] = useState(false);

  const form = formEditado ?? { ...PERFIL_VACIO, ...(perfil || {}) };

  // Sus servicios por cuenta y, además, los que reservó sin sesión con su mismo celular.
  const telefonoPerfil = normalizarTelefono(perfil?.telefono || '');
  useEffect(() => {
    if (!usuario) return undefined;
    const fuentes = { citas: {}, solicitudes: {} };
    const publicar = () => {
      setCitas(Object.values(fuentes.citas).flat().filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i));
      setSolicitudes(Object.values(fuentes.solicitudes).flat().filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i));
    };
    const escuchar = (col, campo, valor, destino, alTerminar) => onSnapshot(
      query(collection(db, col), where(campo, '==', valor)),
      (s) => { fuentes[destino][campo] = s.docs.map((d) => ({ id: d.id, ...d.data() })); publicar(); alTerminar?.(); },
      () => alTerminar?.()
    );
    const subs = [
      escuchar('citas', 'clienteId', usuario.uid, 'citas', () => setCargandoServicios(false)),
      escuchar('serviciosenlinea', 'clienteId', usuario.uid, 'solicitudes'),
    ];
    if (telefonoPerfil.length >= 10) {
      subs.push(escuchar('citas', 'clienteTelefono', telefonoPerfil, 'citas'));
      // Citas que el establecimiento le agendó desde su panel (sin su celular a la vista).
      const clave = claveTelefono(telefonoPerfil);
      if (clave) subs.push(escuchar('citas', 'clienteClave', clave, 'citas'));
      subs.push(escuchar('serviciosenlinea', 'clienteTelefono', telefonoPerfil, 'solicitudes'));
    }
    return () => subs.forEach((u) => u());
  }, [usuario, telefonoPerfil]);

  const grupos = useMemo(() => clasificar(citas, solicitudes), [citas, solicitudes]);
  const profesionales = useProfesionales([...citas, ...solicitudes].map((x) => x.barberoId || x.profesionalId));
  const establecimientos = useEstablecimientosInfo(citas.map((x) => x.establecimientoId));
  const [detalle, setDetalle] = useState(null);
  const detalleItem = detalle ? [...grupos.curso, ...grupos.pendientes, ...grupos.historial].find((x) => x.id === detalle) || null : null;
  const completo = perfilCompleto(perfil);
  const faltan = camposFaltantes(perfil || PERFIL_VACIO);

  const grupo = grupoElegido ?? (grupos.curso.length || !grupos.pendientes.length ? 'curso' : 'pendientes');

  const mostrarAviso = (t) => { setAviso(t); setTimeout(() => setAviso(''), 2600); };

  const guardarPerfil = async (e) => {
    e.preventDefault();
    setMostrarErrores(true);
    if (!perfilCompleto(form)) return mostrarAviso(`Falta: ${camposFaltantes(form).map((c) => c.etiqueta).join(', ')}`);
    setGuardando(true);
    try {
      const otro = await buscarClientePorTelefono(form.telefono).catch(() => null);
      if (otro && otro.uid !== usuario.uid) { mostrarAviso('Ese celular ya pertenece a otra cuenta.'); return; }
      await guardarPerfilCliente(usuario.uid, { ...form, email: perfil?.email || usuario.email || form.email });
      mostrarAviso('¡Datos guardados!');
      setMostrarErrores(false);
    } catch (err) {
      console.error(err);
      mostrarAviso('No se pudieron guardar tus datos.');
    } finally {
      setGuardando(false);
    }
  };

  const solicitar = (modo) => {
    setHojaPedir(false);
    if (!completo) { setTab('perfil'); setMostrarErrores(true); return; }
    try { sessionStorage.setItem('visarka_modo_reserva', modo); } catch { /* sin almacenamiento */ }
    navigate(`/profesionalesactivos?modo=${modo}`);
  };

  // Solo abre el panel de cliente a quien entró como cliente (no a un profesional o
  // establecimiento que nunca entró aquí). Mientras se sabe, se espera sin mostrar datos vacíos.
  const otroPanel = !!cuentas && ['barbero', 'establecimiento'].some((r) => (cuentas[r]?.estado || 'ninguna') !== 'ninguna');
  const esCliente = esCuentaCliente(perfil, otroPanel);
  const sabiendoCliente = !!usuario && (cargando || (!perfil?.panelCliente && !cuentas));

  // La sesión queda guardada en este dispositivo hasta que el cliente la cierre.
  useEffect(() => {
    if (cargando) return;
    if (usuario && esCliente) recordarCliente(usuario.uid);
    else olvidarCliente();
  }, [usuario, esCliente, cargando]);

  // Si llegó desde un banner del inicio ("Solicitar servicio ya"), tras entrar se abre el pedido.
  const pedirPendiente = params.get('pedir');
  useEffect(() => {
    if (!pedirPendiente || cargando || !usuario || !perfil) return;
    setParams({}, { replace: true });
    if (['inmediato', 'anticipacion'].includes(pedirPendiente)) solicitar(pedirPendiente);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedirPendiente, cargando, usuario, perfil]);

  // Estado de sus cuentas de barbero, barbería, domiciliario y tienda (aprobada, pendiente…).
  const recargarCuentas = () => (usuario ? estadoCuentas(usuario.uid).then((c) => { setCuentas(c); return c; }) : Promise.resolve(null));
  useEffect(() => {
    if (!usuario) return undefined;
    let vivo = true;
    estadoCuentas(usuario.uid).then((c) => { if (vivo) setCuentas(c); });
    return () => { vivo = false; };
  }, [usuario]);
  const tieneOtraCuenta = !!cuentas && Object.values(cuentas).some((c) => c.estado !== 'ninguna');
  // Un profesional que entró por aquí sin perfil de cliente ve de una vez sus cuentas.
  // Solo se abre al tocar «Pasar a» (o una vez si llega con ?cuentas=1, que se quita de la dirección).
  useEffect(() => {
    if (params.get('cuentas') !== '1') return;
    const u = new URL(window.location.href); u.searchParams.delete('cuentas');
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cerrarCuentas = () => {};

  // Aprobado: pasa directo a su panel con la misma sesión. Si no, la solicitud o su estado.
  const pasarA = async (id, lista = cuentas) => {
    const c = lista || await recargarCuentas();
    const estado = c?.[id]?.estado || 'ninguna';
    try {
      if (estado === 'aprobado') {
        setEntrando(id);
        navigate(await entrarAlRol(id));
        return;
      }
      // Quien trabaja en una barbería ajena primero debe desvincularse para abrir la suya.
      if (id === 'establecimiento' && usuario?.uid) {
        const pr = await getDoc(doc(db, 'profesionales', usuario.uid)).catch(() => null);
        const d = pr?.exists() ? pr.data() : null;
        if (d?.establecimientoId && d.establecimientoId !== usuario.uid && d.estadoVinculacion === 'aceptado') {
          cerrarCuentas();
          setBloqueoBarberia(d.establecimientoNombre || 'otra barbería');
          return;
        }
      }
      // Profesional y establecimiento: primero confirma que quiere iniciar ese panel.
      if ((id === 'barbero' || id === 'establecimiento') && estado !== 'inhabilitado') {
        const otro = id === 'barbero' ? 'establecimiento' : 'barbero';
        cerrarCuentas();
        setConfirmarPanel({ rol: id, enlazar: c?.[otro]?.estado === 'aprobado' });
        return;
      }
      if ((id === 'tienda' || id === 'domiciliario') && estado === 'ninguna') {
        setEntrando(id);
        navigate(await irARegistroMx(id));
        return;
      }
      cerrarCuentas();
      setSolicitud({ rol: id, estado, motivo: c?.[id]?.motivo || '' });
    } catch (e) {
      console.error(e);
      mostrarAviso('No pudimos abrir ese panel. Intenta de nuevo.');
    } finally {
      setEntrando('');
    }
  };

  // Llegó desde la página principal ("Registrar mi barbería", "Soy barbero"…).
  useEffect(() => {
    // Espera a que termine el registro o el ingreso (la ventana se cierra al terminar).
    // (la ventana de acceso solo existe sin sesión)
    if (!destino || cargando || !usuario || !cuentas) return;
    setParams({}, { replace: true });
    if (destino === 'establecimiento' || destino === 'barbero') { navigate(accesoCliente(destino)); return; }
    pasarA(destino, cuentas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destino, cargando, usuario, cuentas]);

  // Crea el panel elegido; si ya tenía el otro, los enlaza en una sola vista.
  const iniciarPanel = async () => {
    const { rol, enlazar } = confirmarPanel;
    try {
      if (enlazar) setConfirmarPanel({ rol, enlazar, fase: 'enlazando' });
      else setEntrando(rol);
      const inicio = Date.now();
      await abrirPerfilRol(usuario, perfil || {}, rol);
      if (enlazar) {
        const est = await getDoc(doc(db, 'establecimientos', usuario.uid)).catch(() => null);
        await vincularDueno(usuario.uid, est?.exists() ? est.data() : {}, db);
        await new Promise((r) => setTimeout(r, Math.max(0, 3200 - (Date.now() - inicio))));
        setConfirmarPanel({ rol, enlazar, fase: 'listo' });
        return;
      }
      setConfirmarPanel(null);
      navigate(await entrarAlRol(rol));
    } catch (e) {
      console.error(e);
      setConfirmarPanel(null);
      mostrarAviso('No pudimos abrir ese panel. Intenta de nuevo.');
    } finally {
      setEntrando('');
    }
  };
  const entrarEnlazado = async () => {
    setEntrando('establecimiento');
    try { navigate(await entrarAlRol('establecimiento')); } catch { mostrarAviso('No pudimos abrir tu panel. Intenta de nuevo.'); setEntrando(''); }
  };

  const [confirmarSalir, setConfirmarSalir] = useState(false);

  // Venía de postularse a una vacante: al entrar vuelve a ella y sigue la postulación.
  useEffect(() => {
    if (vacantePendiente && usuario && !cargando) navigate(`/vacantes/${encodeURIComponent(vacantePendiente)}?postular=1`, { replace: true });
  }, [vacantePendiente, usuario, cargando, navigate]);

  // ---------- Sin sesión ----------
  // Cada panel tiene su propio login: el cliente entra por /acceso/cliente y vuelve aquí
  // con lo que estaba haciendo (pedir un servicio, una vacante, Mensajería).
  if (!cargando && !usuario) {
    if (destino === 'establecimiento' || destino === 'barbero') return <Navigate to={accesoCliente(destino, acceso === 'registro')} replace />;
    const volver = pedirPendiente ? `/cliente?pedir=${pedirPendiente}` : vacantePendiente ? `/cliente?vacante=${encodeURIComponent(vacantePendiente)}` : destino ? `/cliente?destino=${destino}` : '';
    const q = new URLSearchParams();
    if (acceso === 'registro') q.set('modo', 'registro');
    if (volver) q.set('volver', volver);
    return <Navigate to={`/acceso/cliente${q.toString() ? `?${q}` : ''}`} replace />;
  }

  if (sabiendoCliente) return <CargandoCuenta />;
  if (usuario && !esCliente) return <SinPanelCliente usuario={usuario} cuentas={cuentas} />;

  const nombre = perfil?.nombre || usuario?.email?.split('@')[0] || '';
  const navItems = [
    { id: 'inicio', texto: 'Inicio', Icono: Home },
    { id: 'servicios', texto: 'Servicios', Icono: CalendarClock, burbuja: grupos.curso.length + grupos.pendientes.length },
    { id: 'asesorias', texto: 'Asesorías', Icono: ScanFace },
    { id: 'perfil', texto: 'Perfil', Icono: UserRound, alerta: !completo },
  ];

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/60 text-slate-800 pb-28">
      {usuario && perfil && faltaUbicacion(perfil) && <UbicacionObligatoria db={db} coleccion="clientes" id={usuario.uid} />}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button type="button" onClick={() => setTab('inicio')} className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left">
            <span className="w-10 h-10 rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-1.5 shrink-0"><img src={LOGO_VISARKA} alt="VISARKA" className="w-full h-full object-contain" /></span>
            <span className="min-w-0">
              {cargando ? <span className="vk-esqueleto block h-4 w-28" /> : <span className="block text-base font-black text-slate-900 truncate">Hola, {nombre} 👋</span>}
              <span className="block text-[11px] font-semibold text-slate-500 truncate"><span className="text-vk font-extrabold">VISARKA</span> · Cliente</span>
            </span>
          </button>
          <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => setConfirmarSalir(true)} aria-label="Cerrar sesión" className="vk-presion w-10 h-10 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 flex items-center justify-center cursor-pointer"><LogOut size={18} /></button>
          <ConfirmarSalida abierto={confirmarSalir} onCancelar={() => setConfirmarSalir(false)} texto="Tendrás que volver a entrar con tu correo y contraseña para ver tus citas y pedir servicios." />
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
        {tab === 'inicio' && (
          <>
            <BarberiasCercanas ciudadCliente={perfil?.ciudad || ''} onPedirDomicilio={solicitar} />

            <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3 shadow-sm">
              <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide px-1">¿Qué necesitas hoy?</p>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <button type="button" onClick={() => solicitar('inmediato')} disabled={cargando} className="vk-presion relative overflow-hidden rounded-2xl px-3 py-2.5 text-left cursor-pointer bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md shadow-emerald-500/25 disabled:opacity-60 flex items-center gap-2">
                  <span className="absolute right-2 top-2 flex w-2 h-2"><span className="absolute inset-0 rounded-full bg-white animate-ping opacity-70" /><span className="relative w-2 h-2 rounded-full bg-white" /></span>
                  <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><Zap size={16} /></span>
                  <span className="min-w-0"><span className="block font-black text-sm leading-tight">A domicilio ya</span><span className="block text-[10.5px] text-white/85 leading-tight">Un profesional va a tu casa</span></span>
                </button>
                <button type="button" onClick={() => solicitar('anticipacion')} disabled={cargando} className="vk-presion relative overflow-hidden rounded-2xl px-3 py-2.5 text-left cursor-pointer bg-vk text-white shadow-md shadow-sky-500/25 disabled:opacity-60 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><CalendarDays size={16} /></span>
                  <span className="min-w-0"><span className="block font-black text-sm leading-tight">Agendar</span><span className="block text-[10.5px] text-white/85 leading-tight">Elige día, hora y profesional</span></span>
                </button>
              </div>
            </section>

            <section className="grid grid-cols-4 gap-2">
              {[
                { id: 'servicios', texto: 'Mis servicios', Icono: CalendarClock, color: 'bg-blue-50 text-blue-600', burbuja: grupos.curso.length + grupos.pendientes.length },
                { id: 'asesorias', texto: 'Asesorías', Icono: ScanFace, color: 'bg-slate-900 text-cyan-300' },
                { id: 'tienda', texto: 'Tienda', Icono: ShoppingBag, color: 'bg-emerald-50 text-emerald-600' },
                { id: 'perfil', texto: 'Mi dirección', Icono: MapPin, color: 'bg-indigo-50 text-indigo-600', alerta: !completo },
              ].map(({ id, texto, Icono, color, burbuja, alerta }) => (
                <button key={id} type="button" onClick={() => setTab(id)} className="vk-presion bg-white ring-1 ring-slate-200/80 rounded-2xl py-2 px-1 flex flex-col items-center gap-1 cursor-pointer shadow-sm">
                  <span className={`relative w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>
                    <Icono size={17} />
                    {burbuja > 0 && <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">{burbuja}</span>}
                    {alerta && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-500 ring-2 ring-white" />}
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 text-center leading-tight">{texto}</span>
                </button>
              ))}
            </section>

            {!cargando && !completo && (
              <section className="vk-aparecer bg-amber-50 ring-1 ring-amber-200 rounded-3xl p-4">
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><AlertTriangle size={18} /></span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-amber-900">Aún no puedes pedir servicios</p>
                    <p className="text-sm text-amber-800 mt-0.5">Falta: {faltan.map((c) => c.etiqueta).join(', ')}.</p>
                  </div>
                </div>
                <button type="button" onClick={() => { setTab('perfil'); setMostrarErrores(true); }} className="vk-presion w-full mt-3 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm py-3 rounded-2xl cursor-pointer">Completar mis datos</button>
              </section>
            )}

            {completo && (
              <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><MapPin size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-500 font-semibold">Te atendemos en</p>
                  <p className="font-extrabold text-slate-900 truncate">{perfil.direccion} · {perfil.torreApto}</p>
                  <p className="text-xs text-slate-500 truncate">{perfil.zona} · {perfil.parqueadero === 'si' ? 'Con parqueadero' : 'Sin parqueadero'}</p>
                </div>
                <button type="button" onClick={() => setTab('perfil')} className="text-sm font-bold text-blue-700 cursor-pointer shrink-0">Cambiar</button>
              </section>
            )}

            <section>
              <div className="flex items-center justify-between mb-2 px-1">
                <h2 className="text-base font-black text-slate-900">Tus servicios activos</h2>
                <button type="button" onClick={() => setTab('servicios')} className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full flex items-center gap-0.5 cursor-pointer">Ver todo <ChevronRight size={14} /></button>
              </div>
              {cargandoServicios ? (
                <div className="vk-esqueleto h-28 rounded-3xl" />
              ) : [...grupos.curso, ...grupos.pendientes].length === 0 ? (
                <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-6 text-center">
                  <p className="text-3xl">💈</p>
                  <p className="font-extrabold text-slate-900 mt-1">No tienes servicios activos</p>
                  <p className="text-sm text-slate-500">Pide uno ahora o agenda para otro día.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {[...grupos.curso, ...grupos.pendientes].slice(0, 2).map((x, i) => (
                    <TarjetaServicio key={x.id} item={x} profesional={profesionales[x.barberoId || x.profesionalId]} est={establecimientos[x.establecimientoId]} onAbrir={(it) => setDetalle(it.id)} onCalificar={setCalificando} retraso={i * 50} />
                  ))}
                </div>
              )}
            </section>


            {grupos.historial.some(faltaCalificar) && (
              <button type="button" onClick={() => { setTab('servicios'); setGrupo('historial'); }} className="vk-presion w-full bg-white ring-1 ring-amber-200 rounded-3xl p-4 flex items-center gap-3 text-left cursor-pointer">
                <span className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0"><Star size={18} className="fill-amber-400 text-amber-400" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-slate-900">Califica tus servicios</span>
                  <span className="block text-xs text-slate-500">Tu opinión ayuda a otros clientes.</span>
                </span>
                <ChevronRight size={18} className="text-slate-400" />
              </button>
            )}
          </>
        )}

        {tab === 'servicios' && (
          <>
            <h1 className="text-2xl font-black text-slate-900 px-1">Mis servicios</h1>
            <div className="bg-white ring-1 ring-slate-200/80 rounded-full p-1 grid grid-cols-3 gap-1">
              {[['curso', 'En curso'], ['pendientes', 'Pendientes'], ['historial', 'Historial']].map(([id, t]) => (
                <button key={id} type="button" onClick={() => setGrupo(id)} className={`vk-presion py-2 rounded-full text-sm font-bold cursor-pointer transition-colors ${grupo === id ? 'bg-vk text-white shadow-md shadow-sky-500/25' : 'text-slate-600'}`}>
                  {t} {grupos[id].length > 0 && <span className="opacity-80">({grupos[id].length})</span>}
                </button>
              ))}
            </div>
            {grupo === 'historial' && !cargandoServicios && (
              <ResumenHistorial historial={grupos.historial} profesionales={profesionales} establecimientos={establecimientos} nombreProf={nombreProfDe} onCalificar={setCalificando} />
            )}
            {cargandoServicios ? (
              <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="vk-esqueleto h-28 rounded-3xl" />)}</div>
            ) : grupos[grupo].length === 0 ? (
              <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-8 text-center">
                <p className="text-3xl">{grupo === 'historial' ? '🧾' : '✨'}</p>
                <p className="font-extrabold text-slate-900 mt-1">{grupo === 'historial' ? 'Aún no tienes historial' : grupo === 'curso' ? 'Nada en curso ahora' : 'No tienes citas pendientes'}</p>
                <button type="button" onClick={() => setTab('inicio')} className="vk-presion mt-3 bg-vk text-white font-extrabold text-sm px-5 py-2.5 rounded-full cursor-pointer">Pedir un servicio</button>
              </div>
            ) : (
              <div className="space-y-3">
                {grupos[grupo].map((x, i) => (
                  <TarjetaServicio key={x.id} item={x} profesional={profesionales[x.barberoId || x.profesionalId]} est={establecimientos[x.establecimientoId]} onAbrir={(it) => setDetalle(it.id)} onCalificar={setCalificando} retraso={Math.min(i, 6) * 40} />
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'tienda' && <TiendaCliente />}

        {tab === 'asesorias' && usuario && (
          <Suspense fallback={<div className="vk-esqueleto h-40 rounded-3xl" />}>
            <MisAsesorias email={usuario.email || perfil?.email || ''} telefono={telefonoPerfil} onAviso={mostrarAviso} />
          </Suspense>
        )}

        {tab === 'perfil' && (
          <form onSubmit={guardarPerfil} className="space-y-4">
            <section className="bg-vk-intenso text-white rounded-3xl p-5 relative overflow-hidden">
              <div className="absolute -right-10 -top-14 w-44 h-44 rounded-full bg-white/10" />
              <div className="relative flex items-center gap-4">
                <span className="w-16 h-16 rounded-full bg-white text-blue-700 text-2xl font-black flex items-center justify-center ring-4 ring-white/30 shrink-0">{iniciales(nombreCompleto(perfil) || nombre)}</span>
                <div className="min-w-0">
                  <p className="text-xl font-black truncate">{nombreCompleto(perfil) || 'Tu perfil'}</p>
                  <p className="text-sm text-sky-100 truncate">{perfil?.email || usuario?.email}</p>
                </div>
              </div>
              <div className="relative mt-4">
                <div className="flex justify-between text-xs font-semibold text-sky-100 mb-1.5">
                  <span>{completo ? 'Perfil completo · ya puedes pedir' : 'Completa tu perfil para pedir'}</span>
                  <span>{porcentajePerfil(form)}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-gradient-to-r from-white to-cyan-200 rounded-full transition-[width] duration-500" style={{ width: `${porcentajePerfil(form)}%` }} /></div>
              </div>
            </section>
            <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4">
              <h2 className="font-black text-slate-900 mb-3">Datos para tu domicilio</h2>
              <FormularioDatosCliente valores={form} onCambiar={setForm} mostrarErrores={mostrarErrores} emailBloqueado />
            </section>
            <button type="submit" disabled={guardando} className="vk-presion w-full bg-vk text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
              {guardando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Guardar mis datos
            </button>
          </form>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/70 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-40 shadow-[0_-4px_24px_rgba(15,23,42,0.07)]" aria-label="Navegación del cliente">
        <div className="max-w-md mx-auto grid grid-cols-5 items-end">
          {[navItems[0], navItems[1], null, navItems[2], navItems[3]].map((item) => {
            if (!item) {
              return (
                <div key="pedir" className="flex flex-col items-center">
                  <button type="button" onClick={() => setHojaPedir(true)} aria-label="Pedir un servicio" className="vk-presion -mt-7 w-[3.75rem] h-[3.75rem] rounded-full bg-vk text-white flex items-center justify-center shadow-xl shadow-sky-500/40 ring-4 ring-white cursor-pointer">
                    <Plus size={28} strokeWidth={2.6} />
                  </button>
                  <span className="text-[11px] font-extrabold text-blue-700 mt-1">Pedir</span>
                </div>
              );
            }
            const { id, texto, Icono, burbuja, alerta } = item;
            const activa = tab === id;
            return (
              <button key={id} type="button" onClick={() => setTab(id)} className={`vk-presion relative flex flex-col items-center gap-1 py-1.5 cursor-pointer ${activa ? 'text-blue-700' : 'text-slate-400'}`}>
                <span className={`relative flex items-center justify-center w-12 h-8 rounded-full transition-all duration-300 ${activa ? 'bg-vk-suave text-blue-700' : ''}`}>
                  <Icono size={19} />
                  {burbuja > 0 && <span className="absolute -top-1 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">{burbuja}</span>}
                  {alerta && <span className="absolute -top-0.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white" />}
                </span>
                <span className="text-[11px] font-bold">{texto}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {solicitud && (
        <SolicitudRol {...solicitud} usuario={usuario} perfil={perfil} onCerrar={() => setSolicitud(null)} onEnviada={recargarCuentas} />
      )}

      {hojaPedir && (
        <div className="vk-capa fixed inset-0 z-[85] bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={(e) => e.target === e.currentTarget && setHojaPedir(false)}>
          <div className="w-full sm:max-w-sm bg-white rounded-t-[2rem] sm:rounded-[2rem] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
            <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <div className="flex items-center justify-between mt-2">
              <h2 className="text-lg font-black text-slate-900">¿Cómo quieres tu servicio?</h2>
              <button type="button" onClick={() => setHojaPedir(false)} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={17} /></button>
            </div>
            {!completo && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2 mt-2">Primero completa tu dirección y datos para poder pedir.</p>}
            <div className="grid gap-2.5 mt-4">
              <button type="button" onClick={() => solicitar('inmediato')} className="vk-presion w-full rounded-2xl p-4 text-left text-white bg-gradient-to-r from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/25 flex items-center gap-3 cursor-pointer">
                <span className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><Zap size={21} /></span>
                <span className="flex-1"><span className="block font-black">Barbero ya</span><span className="block text-xs text-white/85">Un profesional disponible va hoy a tu domicilio</span></span>
                <ChevronRight size={18} />
              </button>
              <button type="button" onClick={() => solicitar('anticipacion')} className="vk-presion w-full rounded-2xl p-4 text-left text-white bg-vk shadow-lg shadow-sky-500/25 flex items-center gap-3 cursor-pointer">
                <span className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><CalendarDays size={21} /></span>
                <span className="flex-1"><span className="block font-black">Con anticipación</span><span className="block text-xs text-white/85">Elige profesional, día y hora</span></span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmarPanel && (
        <ConfirmarPanel {...confirmarPanel} cargando={!!entrando} onConfirmar={iniciarPanel} onEntrar={entrarEnlazado}
          onCerrar={() => { if (!confirmarPanel.fase) setConfirmarPanel(null); }} />
      )}

      {bloqueoBarberia && (
        <div className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) setBloqueoBarberia(''); }}>
          <div className="vk-aparecer w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl text-center">
            <span className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-2xl">⚠️</span>
            <h3 className="mt-3 text-lg font-black text-slate-900">Desvincúlate primero de tu barbería actual</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Hoy trabajas vinculado a <b>{bloqueoBarberia}</b>. Para abrir y activar tu propia barbería en VISARKA, primero desvincúlate de ella desde tu panel de profesional: Finanzas y agenda → Agenda → menú de la vista → «Desvincularme».
            </p>
            <div className="mt-4 grid gap-2">
              <button type="button" onClick={() => { setBloqueoBarberia(''); pasarA('barbero'); }} className="vk-presion bg-vk text-white font-extrabold rounded-2xl py-3">Ir a mi panel de profesional</button>
              <button type="button" onClick={() => setBloqueoBarberia('')} className="vk-presion bg-slate-100 text-slate-700 font-bold rounded-2xl py-3">Entendido</button>
            </div>
          </div>
        </div>
      )}

      {aviso && (
        <div className="vk-aparecer fixed top-20 left-1/2 -translate-x-1/2 z-[90] bg-slate-900 text-white text-sm font-bold px-4 py-2.5 rounded-full shadow-xl">{aviso}</div>
      )}

      {calificando && (
        <ModalCalificar
          item={calificando}
          profesional={profesionales[calificando.barberoId || calificando.profesionalId]}
          est={establecimientos[calificando.establecimientoId]}
          perfil={perfil}
          uid={usuario.uid}
          usuario={usuario}
          onCerrar={(ok) => { setCalificando(null); if (ok) mostrarAviso('¡Gracias por calificar!'); }}
        />
      )}

      {detalleItem && !calificando && (
        <DetalleServicio
          item={detalleItem}
          profesional={profesionales[detalleItem.barberoId || detalleItem.profesionalId]}
          est={establecimientos[detalleItem.establecimientoId]}
          nombreProf={nombreProfDe}
          fotoProf={fotoProfesional}
          onCalificar={setCalificando}
          onCerrar={() => setDetalle(null)}
        />
      )}

      <ModalAccesoCliente
        abierto={!cargando && !!usuario && !perfil && !destino && !!cuentas && !tieneOtraCuenta}
        modoInicial="completar"
        titulo="Completa tus datos"
        onCerrar={() => navigate('/')}
        onListo={() => {}}
      />
    </div>
  );
}

function CargandoCuenta() {
  return (
    <div className="min-h-dvh grid place-items-center bg-gradient-to-b from-slate-50 to-sky-50/60">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <span className="w-14 h-14 rounded-2xl bg-white shadow-lg shadow-sky-500/10 ring-1 ring-slate-200 grid place-items-center"><img src={LOGO_VISARKA} alt="VISARKA" className="w-9 h-9 object-contain animate-pulse" /></span>
        <p className="text-sm font-bold">Cargando tu cuenta…</p>
      </div>
    </div>
  );
}

// Cuenta con sesión que no es de cliente: no se abre el panel vacío; se le ofrece ir a su panel.
function SinPanelCliente({ usuario, cuentas }) {
  const navigate = useNavigate();
  const [ocupado, setOcupado] = useState('');
  const paneles = [['barbero', 'Ir a mi panel de profesional'], ['establecimiento', 'Ir a mi panel de establecimiento']]
    .filter(([r]) => cuentas?.[r]?.estado === 'aprobado');
  const ir = async (rol) => {
    setOcupado(rol);
    try { navigate(await entrarAlRol(rol), { replace: true }); } catch { setOcupado(''); }
  };
  const activar = async () => {
    setOcupado('cliente');
    try { await activarPanelCliente(usuario.uid); } catch { setOcupado(''); }
  };
  const salir = async () => {
    setOcupado('salir');
    try { await cerrarTodo(); } catch { /* sigue */ }
    window.location.href = '/acceso';
  };
  return (
    <div className="min-h-dvh grid place-items-center px-4 py-10 bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/70">
      <div className="w-full max-w-md rounded-[2rem] bg-white ring-1 ring-slate-200 shadow-[0_30px_70px_-35px_rgba(15,23,42,.45)] p-6 text-center">
        <span className="mx-auto w-14 h-14 rounded-2xl bg-white ring-1 ring-slate-200 shadow-md grid place-items-center"><img src={LOGO_VISARKA} alt="VISARKA" className="w-9 h-9 object-contain" /></span>
        <h1 className="mt-4 text-xl font-black text-slate-900">Esta cuenta no tiene panel de cliente</h1>
        <p className="mt-1.5 text-sm text-slate-500">Entraste con <b className="text-slate-700 break-all">{usuario.email}</b>. Elige a dónde quieres ir.</p>
        <div className="mt-5 grid gap-2.5">
          {paneles.map(([rol, texto], n) => (
            <button key={rol} type="button" disabled={!!ocupado} onClick={() => ir(rol)}
              className={`vk-presion h-12 rounded-2xl font-black text-sm cursor-pointer disabled:opacity-60 ${n === 0 ? 'bg-vk text-white shadow-lg shadow-sky-500/25' : 'bg-slate-900 text-white'}`}>
              {ocupado === rol ? 'Abriendo…' : texto}
            </button>
          ))}
          <button type="button" disabled={!!ocupado} onClick={activar}
            className={`vk-presion h-12 rounded-2xl font-black text-sm cursor-pointer disabled:opacity-60 ${paneles.length ? 'bg-slate-100 text-slate-800' : 'bg-vk text-white shadow-lg shadow-sky-500/25'}`}>
            {ocupado === 'cliente' ? 'Activando…' : 'Activar mi cuenta de cliente'}
          </button>
          <button type="button" disabled={!!ocupado} onClick={salir} className="vk-presion h-11 rounded-2xl text-sm font-bold text-rose-600 cursor-pointer">
            {ocupado === 'salir' ? 'Cerrando…' : 'Cerrar sesión'}
          </button>
        </div>
      </div>
    </div>
  );
}
