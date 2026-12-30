import { fijarPais, fijarMoneda, monedaDePais } from '../components/ubicacion/moneda';
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { db as dbPanel, auth as authPanel } from '../components/firebase';
import { fijarDuenoActividad } from '../components/registroActividad/registro';
import { useNotificacionesEstablecimiento } from '../components/registroActividad/notificaciones';
import CampanaNotificaciones from '../components/registroActividad/CampanaNotificaciones';
import AnuncioNovedad from '../components/anuncios/AnuncioNovedad';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { useGuardarPopularidad } from '../clientes/popularidad';
import VistaMembresia, { BannerMembresia, ModalBloqueo, AlertaVencida, ModalLimite, SeccionBloqueada } from './Membresia';
import { estadoMembresia, planDeSeccion, planPermite, usePagosBarberia, useCitasPerdidas, citasDelDia, avisarLimite, LIMITES_GRATIS } from './membresia';
import CuentaInhabilitada from '../components/CuentaInhabilitada';
import FotoObligatoria from '../components/FotoObligatoria';
import VerificarCorreo, { faltaVerificarCorreo } from '../components/VerificarCorreo';
import ElegirCategoria from './ElegirCategoria';
import { tieneCategoria } from './categorias';
import { useMarcarActividad } from '../components/actividad';
import { contarVinculados } from '../components/perfilCompleto';
import InterruptorTema, { useTemaPanel } from '../components/InterruptorTema';
import { ArrowLeft, Eye, Bike,
  Building2, ChevronDown, LayoutDashboard, CalendarDays, Users, Contact, Scissors, Package, ShoppingBag, Settings, LogOut, MoreHorizontal, Landmark, Plus, Loader2, X, Crown, Lock, Briefcase, Gift,
  ShieldCheck, UserCog,
} from 'lucide-react';
import { accesoCliente } from '../clientes/pasarRol';
import ConfirmarSalida from '../clientes/ConfirmarSalida';
import { useDatosBarberia, useSesionBarberia } from './useDatosBarberia';
import ResumenBarberia from './ResumenBarberia';
import { paisDe } from '../components/ubicacion/moneda';
import { CapaNivel, InsigniaNivel, InsigniaVerificado, useNivel } from '../components/niveles/Niveles';
import BotonTutorial from '../components/tutoriales/BotonTutorial';
import { useTutoriales } from '../components/tutoriales/tutoriales';
import { metricasDe } from '../components/niveles/niveles';
import AgendaBarberia from './AgendaBarberia';
import { DetalleCita, ModalCita } from './CitasBarberia';
import { hoyISO } from './utilBarberia';
import { Encabezado } from './ui';
import { useClientesBarberia } from './clientesBarberia';
import { vincularDueno } from './duenoBarbero';
import { useSucursales, leerSucursalActiva, guardarSucursalActiva } from './sucursales';
import { useSeccionAsistente } from '../components/asistente/irA.js';
import { metodosDelNegocio } from './metodosPago';
import { BloqueoMetodosPago, AvisoMetodosPago } from './BloqueoMetodosPago';
import EstadoConexion from '../components/EstadoConexion';
import UbicacionObligatoria, { faltaUbicacion } from '../components/ubicacion/UbicacionObligatoria';
import { sincronizarFichas } from '../clientes/fichasReserva';
import { claveTelefono } from '../clientes/claveCliente';
import { useRolEquipo } from '../equipo/equipoVisarka';
import EtiquetaJefe from '../equipo/EtiquetaJefe';
import EtiquetaEmbajador from '../equipo/EtiquetaEmbajador';
import { PrivacidadContext } from '../equipo/privacidad';

const ClientesBarberia = lazy(() => import('./ClientesBarberia'));
const EquipoBarberia = lazy(() => import('./EquipoBarberia'));
const VacantesBarberia = lazy(() => import('./VacantesBarberia'));
const BilleteraReferidos = lazy(() => import('../referidos/BilleteraReferidos'));
const MarketplaceBarberia = lazy(() => import('./MarketplaceBarberia'));
const AjustesBarberia = lazy(() => import('./AjustesBarberia'));
const DomiciliosBarberia = lazy(() => import('./DomiciliosBarberia'));
const SucursalesBarberia = lazy(() => import('./SucursalesBarberia'));
const Servicios = lazy(() => import('../pages/profesionales/establecimientos/Servicios'));
const Caja = lazy(() => import('./caja/Caja'));
const OficinaSocios = lazy(() => import('../equipo/OficinaSocios'));
const AdministradorasBarberia = lazy(() => import('../equipo/AdministradorasBarberia'));

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

const SECCIONES = [
  { id: 'resumen', texto: 'Resumen', Icono: LayoutDashboard },
  { id: 'agenda', texto: 'Agenda', Icono: CalendarDays },
  { id: 'domicilios', texto: 'Domicilios', Icono: Bike },
  { id: 'clientes', texto: 'Clientes', Icono: Contact },
  { id: 'equipo', texto: 'Equipo', Icono: Users },
  { id: 'vacantes', texto: 'Vacantes', Icono: Briefcase },
  { id: 'servicios', texto: 'Servicios', Icono: Scissors },
  { id: 'caja', texto: 'Caja, finanzas y existencia', corto: 'Caja', Icono: Landmark },
  { id: 'marketplace', texto: 'Marketplace', Icono: ShoppingBag },
  { id: 'sucursales', texto: 'Sucursales', Icono: Building2 },
  { id: 'ajustes', texto: 'Ajustes', Icono: Settings },
  { id: 'membresia', texto: 'Membresía', Icono: Crown },
  { id: 'referidos', texto: 'Referidos', Icono: Gift },
  { id: 'administradoras', texto: 'Administradoras', Icono: UserCog },
];
// Solo para el jefe de operaciones de VISARKA.
const SECCION_SOCIOS = { id: 'socios', texto: 'Oficina Socios', Icono: ShieldCheck };
const EN_BARRA = ['resumen', 'agenda', 'equipo', 'caja'];

// Permisos de la administradora; «inventario» (Existencia) y «finanzas» ahora son «caja» (Caja y finanzas).
const UNIDAS_EN_CAJA = ['inventario', 'finanzas'];
const permisosDe = (r) => [...new Set((r?.permisos || []).map((p) => (UNIDAS_EN_CAJA.includes(p) ? 'caja' : p)))];
// Secciones viejas que ahora son pestañas de Caja y finanzas.
const PESTANA_CAJA = { inventario: 'existencia', finanzas: 'finanzas' };

const leerSeccion = () => {
  const s = new URLSearchParams(window.location.search).get('s');
  if (PESTANA_CAJA[s]) return 'caja'; // Existencia y Finanzas ahora viven dentro de Caja y finanzas
  return SECCIONES.some((x) => x.id === s) || s === 'socios' ? s : 'resumen';
};

function EtiquetaAdministradora({ nombre, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full bg-violet-100 text-violet-700 ring-1 ring-violet-200 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider whitespace-nowrap ${className}`}><UserCog size={10} /> Administradora{nombre ? ` · ${nombre.split(' ')[0]}` : ''}</span>;
}

function Pantalla({ children }) {
  return <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-6 text-center">{children}</div>;
}

export default function PanelBarberia() {
  const sesion = useSesionBarberia();
  // Administradora de un local: entra al panel del dueño, solo a su sede y con sus permisos.
  const adm = sesion.administradora || null;
  const duenoUid = adm ? adm.duenoId : sesion.usuario?.uid;
  const sucursales = useSucursales(duenoUid);
  const [elegida, setElegida] = useState(null);
  const [correoOk, setCorreoOk] = useState(false);
  // Sede abierta: la principal (id de la cuenta) o una sucursal propia guardada en este equipo.
  let uid = duenoUid;
  if (adm) uid = adm.establecimientoId;
  else if (duenoUid) {
    const pedida = elegida || leerSucursalActiva(duenoUid);
    if (pedida !== duenoUid && sucursales === null) uid = null; // esperando la lista de sucursales
    else if (pedida === duenoUid || (sucursales || []).some((x) => x.id === pedida)) uid = pedida;
  }
  const cambiarSede = (id, seccion = 'resumen') => {
    guardarSucursalActiva(duenoUid, id);
    const url = new URL(window.location.href);
    if (seccion === 'resumen') url.searchParams.delete('s'); else url.searchParams.set('s', seccion);
    window.history.replaceState(null, '', url);
    window.scrollTo({ top: 0 });
    setElegida(id);
  };
  if (duenoUid && !uid) return <Pantalla><Loader2 size={30} className="animate-spin text-blue-600" /></Pantalla>;
  return (
    <>
      {sesion.usuario && !correoOk && faltaVerificarCorreo(sesion.usuario) && <VerificarCorreo usuario={sesion.usuario} onVerificado={() => setCorreoOk(true)} />}
      <PanelSede key={uid || 'sin'} sesion={sesion} uid={uid} duenoUid={duenoUid} sucursales={adm ? [] : sucursales || []} onCambiarSede={cambiarSede} restringido={adm} />
    </>
  );
}

// Vista del administrador de VISARKA: el panel completo del establecimiento, tal como lo ve su dueño.
export function PanelSedeAdmin({ establecimientoId, duenoUid, onVolver, acciones }) {
  const sucursales = useSucursales(duenoUid);
  const [sede, setSede] = useState(establecimientoId);
  return (
    <PanelSede key={sede} sesion={{ cargando: false }} uid={sede} duenoUid={duenoUid} sucursales={sucursales || []}
      onCambiarSede={(id) => { setSede(id); window.scrollTo({ top: 0 }); }} admin={{ onVolver, acciones }} />
  );
}

// Si la cuenta está inhabilitada (por el admin o en pausa por inactividad) solo se lee su perfil:
// el resto del panel (agenda, clientes, caja…) no hace ninguna consulta hasta que se reactive.
function PanelSede(props) {
  const { uid, admin = null } = props;
  const [perfil, setPerfil] = useState(undefined);
  useEffect(() => {
    if (admin || !uid) return undefined;
    return onSnapshot(doc(dbPanel, 'establecimientos', uid), (s) => setPerfil(s.exists() ? { id: s.id, ...s.data() } : null), () => setPerfil(null));
  }, [uid, admin]);
  if (!admin && perfil === undefined) return <Pantalla><Loader2 size={30} className="animate-spin text-blue-600" /></Pantalla>;
  if (!admin && perfil?.inhabilitado) return <CuentaInhabilitada tipo="barbería" motivo={perfil.motivoInhabilitado} coleccion="establecimientos" id={uid} porInactividad={!!perfil.inhabilitadoPorInactividad} />;
  return <PanelSedeActiva {...props} />;
}

function PanelSedeActiva({ sesion, uid, duenoUid, sucursales, onCambiarSede, admin = null, restringido = null }) {
  const esPrincipal = uid === duenoUid;
  const datos = useDatosBarberia(uid);
  const { jefe, embajador } = useRolEquipo(admin || restringido ? null : duenoUid);
  // La administradora solo ve el Resumen y las secciones que el dueño le habilitó.
  const secciones = restringido
    ? SECCIONES.filter((x) => x.id === 'resumen' || permisosDe(restringido).includes(x.id))
    : jefe ? [...SECCIONES, SECCION_SOCIOS] : SECCIONES;
  const ajeno = Boolean(admin || restringido);
  const citasPropias = useMemo(() => (datos.citas || []).filter((c) => c.establecimientoId === uid), [datos.citas, uid]);
  // Nivel VISARKA del establecimiento (solo el dueño lo guarda).
  const ajenoNivel = Boolean(admin || restringido);
  const monedaEst = paisDe(datos?.establecimiento?.pais).moneda || 'COP';
  const metricasNivel = useMemo(() => (datos?.establecimiento ? metricasDe({ tipo: 'establecimiento', citas: citasPropias, registros: datos.registros || [] }) : null), [datos?.establecimiento, citasPropias, datos.registros]);
  const estadoNivel = useNivel({ tipo: 'establecimiento', id: ajenoNivel ? null : uid, perfil: datos?.establecimiento, metricas: metricasNivel, moneda: monedaEst, coleccion: 'establecimientos' });
  useGuardarPopularidad(dbPanel, admin ? null : uid, citasPropias);
  useMarcarActividad(dbPanel, 'establecimientos', ajeno ? null : datos?.establecimiento);
  // Campana: lo que hacen los clientes y cada cambio hecho desde este panel (dueño, administradora o VISARKA).
  const notificaciones = useNotificacionesEstablecimiento(dbPanel, uid);
  const actorNombre = admin ? 'Administrador VISARKA' : restringido ? (restringido.nombre || 'Administradora') : '';
  useEffect(() => (uid ? fijarDuenoActividad({ dueno: uid, panel: 'establecimiento', actor: authPanel.currentUser?.uid || '', actorNombre }) : undefined), [uid, actorNombre]);
  const clientes = useClientesBarberia(uid);
  // Fichas para que el link de reservas reconozca a los clientes guardados por su celular.
  useEffect(() => { if (!admin && clientes?.length) sincronizarFichas(dbPanel, uid, 'establecimiento', clientes); }, [admin, clientes, uid]);
  // Citas guardadas antes de la clave del cliente: se la pone para que el servicio
  // aparezca en el historial de su panel (una sola vez por cita).
  useEffect(() => {
    if (admin || !clientes?.length || !citasPropias.length) return;
    const porId = new Map(clientes.map((c) => [c.id, c]));
    citasPropias.filter((c) => c.clienteBarberiaId && !c.clienteClave).slice(0, 60).forEach((c) => {
      const clave = claveTelefono(porId.get(c.clienteBarberiaId)?.telefono);
      if (clave) updateDoc(doc(dbPanel, 'citas', c.id), { clienteClave: clave }).catch(() => {});
    });
  }, [admin, clientes, citasPropias]);
  const [seccionPedida, setSeccionEstado] = useState(() => (admin ? 'resumen' : leerSeccion()));
  const [pestanaCaja, setPestanaCaja] = useState(() => PESTANA_CAJA[new URLSearchParams(window.location.search).get('s')] || 'arqueo');
  const seccion = secciones.some((x) => x.id === seccionPedida) ? seccionPedida : 'resumen';
  const [mas, setMas] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  // Dueño que también es barbero: su perfil de profesional se une a su barbería (una sola vista).
  const estCargado = !!datos?.establecimiento;
  useEffect(() => {
    if (!uid || !estCargado || !esPrincipal || ajeno) return;
    vincularDueno(uid, datos.establecimiento).catch((e) => console.warn('Vincular dueño', e?.code || e));
  }, [uid, estCargado]); // eslint-disable-line react-hooks/exhaustive-deps
  const [principalSede, setPrincipalSede] = useState(null);
  useEffect(() => {
    if (esPrincipal || !duenoUid) return undefined;
    return onSnapshot(doc(dbPanel, 'establecimientos', duenoUid), (x) => setPrincipalSede(x.exists() ? { id: x.id, ...x.data() } : null), () => {});
  }, [esPrincipal, duenoUid]);
  const [citaAbierta, setCitaAbierta] = useState(null);
  const [nueva, setNueva] = useState(null);
  const [editar, setEditar] = useState(null);
  const [aviso, setAviso] = useState('');
  const { tema, alternar: alternarTema } = useTemaPanel();
  const pagosMembresia = usePagosBarberia(uid);
  const [bloqueo, setBloqueo] = useState(null);
  const [alertaVista, setAlertaVista] = useState(() => sessionStorage.getItem('vk_alerta_membresia') === '1');
  const [limite, setLimite] = useState('');
  const perdidas = useCitasPerdidas(uid);
  useEffect(() => {
    const ver = (e) => setLimite(e.detail || 'Llegaste al límite del plan Gratis.');
    window.addEventListener('vk-limite', ver);
    return () => window.removeEventListener('vk-limite', ver);
  }, []);

  const setSeccion = (destino) => {
    const s = PESTANA_CAJA[destino] ? 'caja' : destino;
    if (PESTANA_CAJA[destino]) setPestanaCaja(PESTANA_CAJA[destino]);
    else if (destino === 'caja') setPestanaCaja('arqueo');
    setSeccionEstado(s);
    setMas(false);
    window.scrollTo({ top: 0 });
    if (admin) return;
    const url = new URL(window.location.href);
    if (s === 'resumen') url.searchParams.delete('s'); else url.searchParams.set('s', s);
    window.history.replaceState(null, '', url);
  };  useSeccionAsistente('/panelestablecimientos', (s) => { if (SECCIONES.some((x) => x.id === s) || PESTANA_CAJA[s]) setSeccion(s); }, !admin);

  const mostrarAviso = (t) => { setAviso(t); setTimeout(() => setAviso(''), 2800); };
  const salir = () => (admin ? admin.onVolver() : setConfirmarSalida(true));
  const textoSalir = admin ? 'Volver al admin' : 'Cerrar sesión';
  const IconoSalir = admin ? ArrowLeft : LogOut;

  // Videos tutoriales por sección (antes de cualquier return: es un hook).
  const tutoriales = useTutoriales(dbPanel, 'establecimientos');
  if (sesion.cargando || (uid && datos.cargando)) {
    return <Pantalla><Loader2 size={30} className="animate-spin text-blue-600" /></Pantalla>;
  }
  if (!uid) {
    const textos = {
      barbero: ['Esta cuenta es de profesional', 'Si también tienes un establecimiento, créalo desde el acceso de establecimientos.', '/acceso/establecimiento', 'Crear mi establecimiento'],
      'sin-establecimiento': ['Esta cuenta aún no tiene panel de establecimiento', 'Créalo en un momento desde el acceso de establecimientos.', '/acceso/establecimiento', 'Crear mi panel'],
      'administradora-pausada': ['Tu acceso está pausado', 'El dueño del establecimiento pausó tu cuenta de administradora. Escríbele para reactivarla.', accesoCliente('establecimiento'), 'Usar otra cuenta'],
      red: ['Sin conexión', 'No pudimos verificar tu cuenta. Revisa tu internet.', '/panelestablecimientos', 'Reintentar'],
    }[sesion.error] || ['Inicia sesión', 'Entra con tu cuenta de establecimiento.', accesoCliente('establecimiento'), 'Iniciar sesión'];
    return (
      <Pantalla>
        <div className="max-w-sm">
          <img src={LOGO} alt="VISARKA" className="w-14 h-14 mx-auto object-contain" />
          <h1 className="text-xl font-black text-slate-900 mt-4">{textos[0]}</h1>
          <p className="text-sm text-slate-500 mt-1">{textos[1]}</p>
          <a href={textos[2]} className="inline-block mt-5 bg-vk text-white font-extrabold text-sm px-5 py-3 rounded-full">{textos[3]}</a>
        </div>
      </Pantalla>
    );
  }

  const { establecimiento, equipo, activos, exBarberos, citas, registros, gastos } = datos;
  fijarPais(establecimiento?.pais);
  fijarMoneda(monedaDePais(establecimiento?.pais));
  const principalDatos = esPrincipal ? establecimiento : (principalSede || { id: duenoUid, nombre: establecimiento?.marca });
  if (establecimiento?.inhabilitado && !admin) return <CuentaInhabilitada tipo="barbería" motivo={establecimiento.motivoInhabilitado} coleccion="establecimientos" id={uid} porInactividad={!!establecimiento.inhabilitadoPorInactividad} />;
  const props = { uid, establecimiento, equipo, activos, exBarberos, citas, registros, gastos, onAviso: mostrarAviso };
  // Membresía: el plan Gratis usa todo con límites; finanzas, existencia y marketplace piden el plan Total.
  const membresia = estadoMembresia(establecimiento);
  const pagoPendiente = pagosMembresia.some((p) => p.estado === 'pendiente');
  const requerido = planDeSeccion(seccion);
  const bloqueada = !admin && Boolean(requerido) && !planPermite(membresia.plan, requerido);
  const irMembresia = () => { setBloqueo(null); setLimite(''); setAlertaVista(true); sessionStorage.setItem('vk_alerta_membresia', '1'); setSeccion('membresia'); };
  // Captura los toques dentro de la sección bloqueada antes de que lleguen a los botones.
  const interceptar = (ev) => {
    if (!bloqueada || ev.target.closest('[data-libre]')) return;
    // Sin pointerdown no arrancan los arrastres de la agenda; el desplazamiento sigue funcionando.
    if (ev.type === 'pointerdown') { ev.stopPropagation(); return; }
    const control = ev.target.closest('button, a, input, select, textarea, label, [role=button], [draggable=true]');
    if (!control) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.type === 'focus') control.blur?.();
    setBloqueo(requerido);
  };
  const abrirNueva = (inicial) => setNueva({ fecha: hoyISO(), ...inicial });
  const abrirCita = setCitaAbierta;
  const gratis = membresia.gratis;
  const citasHoy = citasDelDia(citas, hoyISO());
  const actual = secciones.find((s) => s.id === seccion);
  // Dueño que también trabaja como barbero en su barbería: acceso directo a su panel de profesional.
  const soyBarbero = !ajeno && (equipo || []).some((b) => b.id === duenoUid && b.estadoVinculacion === 'aceptado');
  const todasSedes = [{ ...(principalDatos || {}), id: duenoUid }, ...sucursales];
  // En la agenda el menú lateral se reduce a iconos para dar todo el ancho al calendario.
  const angosta = seccion === 'agenda';
  // Sin al menos un método de pago el panel queda bloqueado (menos Ajustes, donde se configuran).
  const sinMetodos = !ajeno && metodosDelNegocio(establecimiento).length === 0;
  const irMetodos = () => { setSeccion('ajustes'); setTimeout(() => document.getElementById('metodos-pago')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 450); };

  const contenido = (
    <Suspense fallback={<div className="space-y-3"><div className="vk-esqueleto h-10 w-48 rounded-xl" /><div className="vk-esqueleto h-64 rounded-3xl" /></div>}>
      {tutoriales[seccion]?.url && <div className="flex justify-end mb-2"><BotonTutorial panel="establecimientos" seccion={seccion} nombreSeccion={actual?.corto || actual?.texto || 'esta sección'} tutoriales={tutoriales} /></div>}
      {seccion === 'resumen' && <ResumenBarberia {...props} estadoNivel={estadoNivel} moneda={monedaEst} onCita={abrirCita} onNueva={abrirNueva} ir={setSeccion} permisos={restringido ? permisosDe(restringido) : null} />}
      {seccion === 'agenda' && <AgendaBarberia {...props} clientes={clientes} onCita={abrirCita} onNueva={abrirNueva} />}
      {seccion === 'clientes' && <ClientesBarberia {...props} clientes={clientes} onNueva={abrirNueva} limite={gratis ? LIMITES_GRATIS.clientes : null} />}
      {seccion === 'domicilios' && <DomiciliosBarberia {...props} />}
      {seccion === 'equipo' && <EquipoBarberia {...props} />}
      {seccion === 'vacantes' && <VacantesBarberia {...props} />}
      {seccion === 'servicios' && <div className="space-y-4"><Encabezado titulo="Servicios" texto="Precios y duración de lo que ofreces; se usan al agendar y en tu enlace de reservas." /><Servicios authUser={{ uid }} limite={gratis ? LIMITES_GRATIS.servicios : null} onLimite={avisarLimite} /></div>}
      {seccion === 'caja' && <Caja key={pestanaCaja} {...props} onAviso={mostrarAviso} pestanaInicial={pestanaCaja} />}
      {seccion === 'marketplace' && <MarketplaceBarberia {...props} />}
      {seccion === 'ajustes' && <AjustesBarberia {...props} onSalir={salir} />}
      {seccion === 'referidos' && <div className="space-y-4 max-w-2xl"><Encabezado titulo="Referidos" texto="Invita establecimientos y profesionales: ganas el 10 % de cada membresía que paguen." /><BilleteraReferidos uid={duenoUid} nombre={establecimiento?.nombre || ''} correo={establecimiento?.email || ''} /></div>}
      {seccion === 'socios' && jefe && <OficinaSocios />}
      {seccion === 'administradoras' && <AdministradorasBarberia duenoUid={duenoUid} sedes={[{ ...(principalDatos || {}), id: duenoUid }, ...sucursales]} sedeActiva={uid} onAviso={mostrarAviso} />}
      {seccion === 'sucursales' && <SucursalesBarberia duenoUid={duenoUid} principal={esPrincipal ? establecimiento : principalDatos} sucursales={sucursales} activaId={uid} onCambiar={onCambiarSede} onAviso={mostrarAviso} />}
      {seccion === 'membresia' && <VistaMembresia duenoUid={duenoUid} uid={uid} establecimiento={establecimiento} onAviso={mostrarAviso} vinculados={contarVinculados(equipo, uid)} onIrAjustes={() => setSeccion('ajustes')} />}
    </Suspense>
  );

  return (
    <PrivacidadContext.Provider value={{ ocultarContacto: Boolean(restringido) }}>
    <div className={`min-h-dvh bg-slate-100/70 text-slate-800 ${angosta ? 'lg:pl-[4.5rem]' : 'lg:pl-64'}`}>
      {!admin && <EstadoConexion db={dbPanel} />}
      {!ajeno && <CapaNivel estado={estadoNivel} tipo="establecimiento" moneda={monedaEst} />}
      {!admin && authPanel.currentUser?.uid && <AnuncioNovedad db={dbPanel} uid={authPanel.currentUser.uid} panel="establecimientos" nombre={`${datos?.establecimiento?.nombre || 'Establecimiento'}${restringido ? ' · administradora' : ''}`} />}
      <ConfirmarSalida abierto={confirmarSalida} onCancelar={() => setConfirmarSalida(false)} texto="Para volver a tu panel de establecimiento tendrás que iniciar sesión otra vez." />
      {!ajeno && !tieneCategoria(establecimiento) && <ElegirCategoria id={uid} nombre={establecimiento.nombre} />}
      {!ajeno && !establecimiento.foto && <FotoObligatoria db={dbPanel} coleccion="establecimientos" id={uid} tipo="barberia" />}
      {!ajeno && tieneCategoria(establecimiento) && establecimiento.foto && faltaUbicacion(establecimiento) && <UbicacionObligatoria db={dbPanel} coleccion="establecimientos" id={uid} tipo="establecimiento" />}
      {sinMetodos && seccion !== 'ajustes' && tieneCategoria(establecimiento) && establecimiento.foto && !faltaUbicacion(establecimiento) && <BloqueoMetodosPago nombre={establecimiento.nombre} onIr={irMetodos} />}
      {/* Barra lateral (computador) */}
      <aside className={`hidden lg:flex fixed inset-y-0 left-0 ${angosta ? 'w-[4.5rem]' : 'w-64'} bg-[#0a1124] text-white flex-col z-40`}>
        <div className={`${angosta ? 'px-3.5 justify-center' : 'px-5'} pt-6 pb-5 flex items-center gap-3`}>
          <span className="w-11 h-11 rounded-2xl bg-white p-1.5 shrink-0"><img src={LOGO} alt="" className="w-full h-full object-contain" /></span>
          <div className={`min-w-0 ${angosta ? 'hidden' : ''}`}>
            <p className="font-black truncate flex items-center gap-1"><span className="truncate">{establecimiento.nombre || 'Mi barbería'}</span>{establecimiento.verificado && <InsigniaVerificado tam={11} />}</p>
            {estadoNivel?.calc?.nivel.n > 0 && <InsigniaNivel nivel={estadoNivel.calc.nivel.n} className="mt-1" />}
            {(jefe || embajador) && <span className="flex flex-wrap gap-1 mt-1">{jefe && <EtiquetaJefe />}{embajador && <EtiquetaEmbajador />}</span>}
            {restringido && <EtiquetaAdministradora nombre={restringido.nombre} className="mt-1" />}
            {todasSedes.length > 1 ? (
              <label className="relative mt-1 flex items-center gap-1 text-[11px] font-extrabold text-cyan-300">
                <Building2 size={12} className="shrink-0" />
                <select value={uid} onChange={(e) => onCambiarSede(e.target.value, seccion === 'sucursales' ? 'resumen' : seccion)} aria-label="Cambiar de sucursal" className="appearance-none bg-transparent pr-4 truncate max-w-full cursor-pointer outline-none">
                  {todasSedes.map((x) => <option key={x.id} value={x.id} className="text-slate-900">{x.id === duenoUid ? `${x.nombreSucursal || 'Principal'}` : x.nombreSucursal || x.nombre}</option>)}
                </select>
                <ChevronDown size={12} className="absolute right-0 pointer-events-none" />
              </label>
            ) : <p className="text-[11px] font-bold text-cyan-300 tracking-widest">VISARKA BARBERÍAS</p>}
          </div>
        </div>
        <div className={`mx-4 mb-3 flex items-center justify-between gap-2 rounded-2xl bg-white/5 ring-1 ring-white/10 pl-3 pr-1.5 py-1.5 ${angosta ? 'hidden' : ''}`}>
          <span className="text-xs font-bold text-white/70">{tema === 'oscuro' ? 'Modo noche' : 'Modo día'}</span>
          <InterruptorTema tema={tema} onAlternar={alternarTema} />
        </div>
        <button type="button" onClick={() => abrirNueva({})} title="Nueva cita" aria-label="Nueva cita" className={`vk-presion ${angosta ? 'mx-3' : 'mx-4'} mb-3 bg-vk text-white font-extrabold text-sm py-3 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-sky-500/20 cursor-pointer`}><Plus size={17} /> {!angosta && 'Nueva cita'}</button>
        <nav className="flex-1 overflow-y-auto px-3 space-y-0.5" aria-label="Secciones">
          {secciones.map(({ id, texto, Icono }) => (
            <button key={id} type="button" onClick={() => setSeccion(id)} aria-current={seccion === id ? 'page' : undefined} title={texto} aria-label={texto}
              className={`relative w-full flex items-center ${angosta ? 'justify-center' : ''} gap-3 px-3 py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-colors ${seccion === id ? 'bg-white/10 text-white' : 'text-white/55 hover:text-white hover:bg-white/5'}`}>
              <Icono size={18} className={id === 'membresia' ? 'text-amber-300' : seccion === id ? 'text-cyan-300' : ''} /> {!angosta && texto}
              {!angosta && planDeSeccion(id) && !planPermite(membresia.plan, planDeSeccion(id)) && <Lock size={13} className="ml-auto text-white/35" />}
              {id === 'equipo' && equipo.some((b) => b.estadoVinculacion === 'pendiente') && <span className={`${angosta ? 'absolute top-2 right-2' : 'ml-auto'} w-2 h-2 rounded-full bg-amber-400`} />}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-white/10 space-y-0.5">
          {!angosta && <div className="px-1 pb-1 flex items-center gap-2"><CampanaNotificaciones {...notificaciones} oscura abajo={false} /><span className="text-sm font-bold text-white/70">Notificaciones{notificaciones.noLeidas > 0 ? ` · ${notificaciones.noLeidas}` : ''}</span></div>}
          {angosta && <div className="flex justify-center pb-1"><CampanaNotificaciones {...notificaciones} oscura abajo={false} /></div>}
          {soyBarbero && <a href="/panelprofesionales" title="Mi panel de profesional" aria-label="Mi panel de profesional" className={`w-full flex items-center ${angosta ? 'justify-center' : ''} gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-cyan-200 hover:text-white hover:bg-white/5`}><Scissors size={18} /> {!angosta && 'Mi panel de profesional'}</a>}
          <button type="button" onClick={salir} title={textoSalir} aria-label={textoSalir} className={`w-full flex items-center ${angosta ? 'justify-center' : ''} gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-white/70 hover:text-white hover:bg-white/5 cursor-pointer`}><IconoSalir size={18} /> {!angosta && textoSalir}</button>
        </div>
      </aside>

      {/* Cabecera (celular) */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="px-4 h-14 flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-vk-suave ring-1 ring-sky-200 p-1 shrink-0"><img src={LOGO} alt="" className="w-full h-full object-contain" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-slate-900 truncate flex items-center gap-1.5"><span className="truncate">{establecimiento.nombre || 'Mi barbería'}</span>{establecimiento.verificado && <InsigniaVerificado tam={11} />}{jefe && <EtiquetaJefe className="shrink-0 !text-[8.5px] !px-1.5" />}{embajador && <EtiquetaEmbajador className="shrink-0 !text-[8.5px] !px-1.5" />}{restringido && <EtiquetaAdministradora className="shrink-0" />}</p>
            {todasSedes.length > 1 ? (
              <label className="relative flex items-center gap-1 text-[11px] font-extrabold text-blue-700">
                <Building2 size={12} className="shrink-0" />
                <select value={uid} onChange={(e) => onCambiarSede(e.target.value, seccion === 'sucursales' ? 'resumen' : seccion)} aria-label="Cambiar de sucursal" className="appearance-none bg-transparent pr-4 truncate max-w-full cursor-pointer outline-none">
                  {todasSedes.map((x) => <option key={x.id} value={x.id} className="text-slate-900">{x.id === duenoUid ? `${x.nombreSucursal || 'Principal'}` : x.nombreSucursal || x.nombre}</option>)}
                </select>
                <ChevronDown size={12} className="absolute right-0 pointer-events-none" />
              </label>
            ) : <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{actual?.texto}</p>}
          </div>
          <CampanaNotificaciones {...notificaciones} />
          <InterruptorTema tema={tema} onAlternar={alternarTema} />
          <button type="button" onClick={() => abrirNueva({})} aria-label="Nueva cita" className="vk-presion w-10 h-10 rounded-full bg-vk text-white flex items-center justify-center shadow-md shadow-sky-500/30 cursor-pointer"><Plus size={20} /></button>
        </div>
      </header>

      <main className={angosta ? 'px-2 sm:px-3 lg:px-4 pt-3 lg:pt-4 pb-28 lg:pb-4' : 'px-4 sm:px-6 lg:px-8 pt-4 lg:pt-8 pb-28 lg:pb-10 max-w-[90rem] mx-auto'}>
        {admin && (
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 px-3 py-2.5 flex flex-wrap items-center gap-2 shadow-md">
            <Eye size={16} className="shrink-0" />
            <p className="text-xs sm:text-sm font-extrabold flex-1 min-w-0">Vista de administrador · ves el panel tal como lo ve {establecimiento.nombre || 'el establecimiento'}{establecimiento.inhabilitado ? ' (cuenta inhabilitada)' : ''}</p>
            {admin.acciones?.(establecimiento)}
            <button type="button" onClick={admin.onVolver} className="vk-presion h-8 px-3 rounded-xl bg-slate-950 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"><ArrowLeft size={14} /> Volver</button>
          </div>
        )}
        {sinMetodos && seccion === 'ajustes' && <AvisoMetodosPago onIr={irMetodos} />}
        {!ajeno && seccion !== 'membresia' && <BannerMembresia estado={membresia} pendiente={pagoPendiente} onIr={irMembresia} citasHoy={citasHoy} perdidas={perdidas} />}
        <div onClickCapture={interceptar} onPointerDownCapture={interceptar} onFocusCapture={interceptar} onSubmitCapture={interceptar} onDragStartCapture={interceptar} onKeyDownCapture={(e) => bloqueada && (e.key === 'Enter' || e.key === ' ') && interceptar(e)}>
          {bloqueada ? <SeccionBloqueada requerido={requerido} onIr={irMembresia}>{contenido}</SeccionBloqueada> : contenido}
        </div>
      </main>

      {/* Barra inferior (celular) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/70 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]" aria-label="Secciones">
        <div className="grid grid-cols-5 max-w-lg mx-auto">
          {[...secciones.filter((s) => EN_BARRA.includes(s.id)), { id: 'mas', texto: 'Más', Icono: MoreHorizontal }].map(({ id, texto, corto, Icono }) => {
            const activa = id === 'mas' ? !EN_BARRA.includes(seccion) : seccion === id;
            return (
              <button key={id} type="button" onClick={() => (id === 'mas' ? setMas(true) : setSeccion(id))} className={`vk-presion flex flex-col items-center gap-1 py-1.5 cursor-pointer ${activa ? 'text-blue-700' : 'text-slate-400'}`}>
                <span className={`flex items-center justify-center w-12 h-8 rounded-full transition-colors ${activa ? 'bg-vk-suave' : ''}`}><Icono size={19} /></span>
                <span className="text-[11px] font-bold">{corto || texto}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {mas && (
        <div className="vk-capa lg:hidden fixed inset-0 z-[80] bg-slate-950/50 backdrop-blur-sm flex items-end" onClick={(e) => e.target === e.currentTarget && setMas(false)}>
          <div className="w-full bg-white rounded-t-[2rem] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between px-1 mb-3">
              <p className="font-black text-slate-900">Más herramientas</p>
              <button type="button" onClick={() => setMas(false)} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={17} /></button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {secciones.filter((s) => !EN_BARRA.includes(s.id)).map(({ id, texto, Icono }) => (
                <button key={id} type="button" onClick={() => setSeccion(id)} className={`vk-presion rounded-2xl py-3 flex flex-col items-center gap-1.5 cursor-pointer ${seccion === id ? 'bg-vk-suave text-blue-700' : 'bg-slate-50 text-slate-700'}`}>
                  <Icono size={20} /> <span className="text-[11px] font-bold">{texto}</span>
                </button>
              ))}
            </div>
            {soyBarbero && <a href="/panelprofesionales" className="w-full mt-3 py-3 rounded-2xl bg-vk text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md shadow-sky-500/20"><Scissors size={16} /> Mi panel de profesional</a>}
            <button type="button" onClick={salir} className="w-full mt-3 py-3 rounded-2xl bg-vk-suave ring-1 ring-sky-200 text-blue-700 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"><IconoSalir size={16} /> {textoSalir}</button>
          </div>
        </div>
      )}

      {citaAbierta && (
        <DetalleCita
          cita={citas.find((c) => c.id === citaAbierta.id) || citaAbierta}
          equipo={activos}
          clientes={clientes}
          citas={citas}
          establecimiento={establecimiento}
          onCerrar={() => setCitaAbierta(null)}
          onEditar={(c) => { setCitaAbierta(null); setEditar(c); }}
          onNueva={(x) => { setCitaAbierta(null); abrirNueva(x); }}
          onAviso={mostrarAviso}
        />
      )}
      {(nueva || editar) && (
        <ModalCita
          uid={uid}
          establecimiento={establecimiento}
          equipo={activos}
          clientes={clientes}
          citas={citas}
          inicial={nueva}
          cita={editar}
          onCerrar={() => { setNueva(null); setEditar(null); }}
          onListo={(t) => { setNueva(null); setEditar(null); mostrarAviso(t); }}
        />
      )}

      {bloqueo && <ModalBloqueo requerido={bloqueo} estado={membresia} pendiente={pagoPendiente} onIr={irMembresia} onCerrar={() => setBloqueo(null)} />}
      {limite && <ModalLimite texto={limite} estado={membresia} onIr={irMembresia} onCerrar={() => setLimite('')} />}
      {!admin && gratis && (membresia.vencida || membresia.oferta) && !pagoPendiente && !alertaVista && seccion !== 'membresia' && (
        <AlertaVencida estado={membresia} onIr={irMembresia} onCerrar={() => { setAlertaVista(true); sessionStorage.setItem('vk_alerta_membresia', '1'); }} />
      )}
      {aviso && <div role="status" className="vk-aparecer fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-slate-900 text-white text-sm font-bold px-4 py-2.5 rounded-full shadow-xl max-w-[90vw] text-center">{aviso}</div>}
    </div>
    </PrivacidadContext.Provider>
  );
}
