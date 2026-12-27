import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { LayoutDashboard, PlayCircle, Megaphone, Scissors, Store, Users, ShoppingBag, Crown, Truck, LogOut, Loader2, AlertTriangle, ArrowLeftRight, Gift, MoreHorizontal, X, ShieldCheck, ShieldOff, BadgeCheck, Wallet, Server, Building2, Trash2 } from 'lucide-react';
import { auth } from '../components/firebase';
import { actividadCuentas, cuentasParaDepurar, depurarCuenta, useDatosAdmin } from './datosAdmin';
import ResumenAdmin from './ResumenAdmin';
import ProfesionalesAdmin, { FichaProfesional } from './ProfesionalesAdmin';
import EstablecimientosAdmin from './BarberiasAdmin';
import ClientesAdmin, { FichaCliente } from './ClientesAdmin';
import { DetalleCuenta, ModalEliminarCuenta } from './CuentaAdmin';
import { serviciosPorAtender, useServiciosVisarka } from './visarka/datosVisarka';
import MarketplaceAdmin from './MarketplaceAdmin';
import MembresiasAdmin from './MembresiasAdmin';
import ReferidosAdmin from './ReferidosAdmin';
import EquipoAdmin from './EquipoAdmin';
import { ModalHabilitacion } from './uiAdmin';
import { useRetirosAdmin } from '../referidos/referidos';
import { useCertificadosPendientes } from '../components/verificacion/certificados';

const PanelAdminMx = lazy(() => import('../mensajeria/PanelAdminMx.jsx'));
const PanelSedeAdmin = lazy(() => import('../barberias/PanelBarberia').then((m) => ({ default: m.PanelSedeAdmin })));
const OficinaSocios = lazy(() => import('../equipo/OficinaSocios'));
const FinanzasVisarka = lazy(() => import('./visarka/FinanzasVisarka'));
const ServiciosVisarka = lazy(() => import('./visarka/ServiciosVisarka'));
const AnunciosAdmin = lazy(() => import('./AnunciosAdmin'));
const TutorialesAdmin = lazy(() => import('./TutorialesAdmin'));
const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

const SECCIONES = [
  { id: 'resumen', txt: 'Inicio', Icono: LayoutDashboard },
  { id: 'profesionales', txt: 'Profesionales', Icono: Scissors },
  { id: 'establecimientos', txt: 'Establecimientos', corto: 'Locales', Icono: Store },
  { id: 'clientes', txt: 'Clientes', Icono: Users },
  { id: 'finanzas', txt: 'Finanzas VISARKA', corto: 'Finanzas', Icono: Wallet },
  { id: 'servicios', txt: 'Servicios', Icono: Server },
  { id: 'membresias', txt: 'Membresías', Icono: Crown },
  { id: 'referidos', txt: 'Referidos', Icono: Gift },
  { id: 'equipo', txt: 'Equipo VISARKA', corto: 'Equipo', Icono: BadgeCheck },
  { id: 'anuncios', txt: 'Anuncios', Icono: Megaphone },
  { id: 'tutoriales', txt: 'Tutoriales', Icono: PlayCircle },
  { id: 'marketplace', txt: 'Marketplace', Icono: ShoppingBag },
  { id: 'socios', txt: 'Oficina Socios', corto: 'Socios', Icono: Building2 },
];
// En el teléfono solo cuatro accesos abajo; el resto está en «Más».
const EN_BARRA = ['resumen', 'profesionales', 'establecimientos', 'clientes'];

const leer = (k, def) => new URLSearchParams(window.location.search).get(k) || def;
const escribir = (cambios) => {
  const url = new URL(window.location.href);
  Object.entries(cambios).forEach(([k, v]) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k)));
  window.history.replaceState(null, '', url);
};
const seccionInicial = () => {
  const s = leer('s') === 'barberias' ? 'establecimientos' : leer('s') === 'oro' ? 'socios' : leer('s');
  return SECCIONES.some((x) => x.id === s) ? s : 'resumen';
};

// Panel único de administración de VISARKA en /admin, con dos áreas separadas:
// 1) Profesionales, establecimientos, clientes y marketplace.  2) Mensajería Express (tiendas y domiciliarios).
export default function AdminVisarka({ usuario }) {
  const [area, setAreaEstado] = useState(() => leer('area', 'belleza'));
  const [seccion, setSeccionEstado] = useState(seccionInicial);
  const [filtroProf, setFiltroProf] = useState('todos');
  const [ficha, setFicha] = useState(null);
  const [verEst, setVerEst] = useState(null);
  const [habilitarEst, setHabilitarEst] = useState(null);
  const [mas, setMas] = useState(false);
  const [aviso, setAviso] = useState('');
  const [detalle, setDetalle] = useState(null); // { tipo, item }
  const [cliente, setCliente] = useState(null);
  const [eliminar, setEliminar] = useState(null); // { tipo, item }
  // La Oficina Socios lee sus propios datos: si se entra directo a ella no se descarga todo lo del admin.
  const [conDatos, setConDatos] = useState(() => area !== 'belleza' || seccion !== 'socios');
  if (!conDatos && (area !== 'belleza' || seccion !== 'socios')) setConDatos(true);
  const datos = useDatosAdmin(conDatos);
  const servicios = useServiciosVisarka(area === 'belleza');
  const porAtender = serviciosPorAtender(servicios || []);
  const retiros = useRetirosAdmin(conDatos);
  const certPendientes = useCertificadosPendientes(conDatos);
  const actividad = useMemo(() => (datos.cargando ? null : actividadCuentas(datos)), [datos]);
  const [depuradas, setDepuradas] = useState([]);

  // Depuración automática: al abrir el admin, las cuentas con 60 días sin movimiento quedan en pausa.
  // Solo corre con todos los datos leídos (si falta alguno no se depura nada).
  const depuracionHecha = useRef(false);
  useEffect(() => {
    if (!actividad || depuracionHecha.current) return;
    const faltan = ['profesionales', 'establecimientos', 'citas', 'wallet'].some((c) => datos.errores[c]);
    if (faltan) return;
    depuracionHecha.current = true;
    const lista = cuentasParaDepurar(datos, actividad, usuario?.uid);
    if (!lista.length) return;
    (async () => {
      const hechas = [];
      for (const x of lista) {
        try { await depurarCuenta(x); hechas.push(x); } catch (e) { console.warn('Depuración', x.item.id, e?.code || e); }
      }
      setDepuradas(hechas);
      if (hechas.length) mostrarAviso(`${hechas.length} cuenta${hechas.length === 1 ? '' : 's'} sin movimiento en 60 días quedaron en pausa`);
    })();
  }, [actividad]); // eslint-disable-line react-hooks/exhaustive-deps

  const setArea = (a) => { setAreaEstado(a); escribir({ area: a === 'belleza' ? '' : a }); window.scrollTo({ top: 0 }); };
  const ir = (s, filtro) => {
    setSeccionEstado(s);
    setMas(false);
    if (filtro) setFiltroProf(filtro);
    escribir({ s: s === 'resumen' ? '' : s });
    window.scrollTo({ top: 0 });
  };
  function mostrarAviso(t) { setAviso(t); setTimeout(() => setAviso(''), 3200); }
  const salir = () => signOut(auth);
  const cargando = <div className="min-h-dvh flex items-center justify-center"><Loader2 className="animate-spin text-blue-600" /></div>;

  if (area === 'mensajeria') {
    const volver = (
      <button type="button" onClick={() => setArea('belleza')} className="vk-presion h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
        <ArrowLeftRight size={14} /> <span className="hidden sm:inline">Profesionales y establecimientos</span><span className="sm:hidden">Volver</span>
      </button>
    );
    return <Suspense fallback={cargando}><PanelAdminMx usuario={usuario} selector={volver} /></Suspense>;
  }

  // El administrador abre el panel completo de un establecimiento (agenda en tiempo real, equipo, finanzas…).
  if (verEst) {
    const actualEst = (datos.establecimientos || []).find((e) => e.id === verEst.id) || verEst;
    return (
      <Suspense fallback={cargando}>
        <PanelSedeAdmin key={verEst.id} establecimientoId={verEst.id} duenoUid={verEst.duenoId || verEst.id}
          onVolver={() => { setVerEst(null); window.scrollTo({ top: 0 }); }}
          acciones={() => (
            <span className="inline-flex gap-1.5">
              <button type="button" onClick={() => setHabilitarEst(actualEst)} className={`vk-presion h-8 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer ${actualEst.inhabilitado ? 'bg-emerald-600 text-white' : 'bg-white/90 text-rose-700'}`}>
                {actualEst.inhabilitado ? <ShieldCheck size={14} /> : <ShieldOff size={14} />} {actualEst.inhabilitado ? 'Habilitar' : 'Inhabilitar'}
              </button>
              <button type="button" onClick={() => setEliminar({ tipo: 'establecimiento', item: actualEst })} aria-label="Eliminar establecimiento" className="vk-presion h-8 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer bg-rose-600 text-white">
                <Trash2 size={14} /> <span className="hidden sm:inline">Eliminar</span>
              </button>
            </span>
          )} />
        {eliminar && <ModalEliminarCuenta tipo={eliminar.tipo} item={eliminar.item} onAviso={mostrarAviso} onCerrar={(hecho) => { setEliminar(null); if (hecho) setVerEst(null); }} />}
        {habilitarEst && <ModalHabilitacion coleccion="establecimientos" item={habilitarEst} nombre={habilitarEst.nombre || 'Establecimiento'} onCerrar={() => setHabilitarEst(null)} onAviso={mostrarAviso} />}
        {aviso && <div role="status" className="fixed z-[130] left-1/2 -translate-x-1/2 bottom-24 lg:bottom-8 bg-slate-900 text-white text-sm font-bold px-4 py-2.5 rounded-full shadow-xl">{aviso}</div>}
      </Suspense>
    );
  }

  const actual = SECCIONES.find((s) => s.id === seccion);
  const permisosFaltan = Object.keys(datos.errores).length > 0;
  const pagosPorAprobar = (datos.pagosMembresia || []).filter((p) => p.estado === 'pendiente').length;
  const retirosPendientes = (retiros || []).filter((r) => r.estado === 'pendiente').length;
  const burbuja = (id) => (id === 'profesionales' ? certPendientes.length : id === 'membresias' ? pagosPorAprobar : id === 'referidos' ? retirosPendientes : id === 'servicios' ? porAtender.length : 0);
  const burbujaMas = SECCIONES.filter((s) => !EN_BARRA.includes(s.id)).reduce((n, s) => n + burbuja(s.id), 0);
  const props = { datos, actividad, onAviso: mostrarAviso };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-800 lg:pl-64">
      {/* Barra lateral (PC) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-[#0a1124] text-white flex-col p-5 z-40">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-white p-1.5"><img src={LOGO} alt="" className="w-full h-full object-contain" /></span>
          <div><p className="font-black tracking-widest">VISARKA</p><p className="text-[10px] font-black tracking-[0.2em] text-sky-300">ADMINISTRADOR</p></div>
        </div>
        <p className="mt-8 mb-2 px-3 text-[10px] font-black tracking-widest uppercase text-white/40">Profesionales y establecimientos</p>
        <nav className="space-y-1" aria-label="Secciones">
          {SECCIONES.map(({ id, txt, Icono }) => (
            <button key={id} type="button" onClick={() => ir(id)} aria-current={seccion === id ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${seccion === id ? 'bg-white/10 text-white ring-1 ring-white/15' : 'text-white/60 hover:text-white hover:bg-white/5'}`}>
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${seccion === id ? 'bg-vk' : 'bg-white/5'}`}><Icono size={16} /></span>{txt}
              {burbuja(id) > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-slate-900 text-[11px] font-black flex items-center justify-center">{burbuja(id)}</span>}
            </button>
          ))}
        </nav>
        <p className="mt-6 mb-2 px-3 text-[10px] font-black tracking-widest uppercase text-white/40">Otras áreas</p>
        <button type="button" onClick={() => setArea('mensajeria')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-white/60 hover:text-white hover:bg-white/5 cursor-pointer">
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/20 text-orange-300"><Truck size={16} /></span>Mensajería Express
        </button>
        <div className="mt-auto rounded-2xl bg-white/5 ring-1 ring-white/10 p-3">
          <p className="text-[10px] font-black tracking-widest uppercase text-sky-300">Sesión</p>
          <p className="text-sm font-bold truncate mt-0.5">{usuario.email}</p>
          <button type="button" onClick={salir} className="mt-2.5 w-full flex items-center justify-center gap-2 text-xs font-bold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg py-2 cursor-pointer"><LogOut size={14} /> Cerrar sesión</button>
        </div>
      </aside>

      {/* Cabecera (teléfono): solo el logo y el nombre de la sección */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="h-12 px-4 flex items-center gap-2.5">
          <img src={LOGO} alt="" className="w-7 h-7 object-contain" />
          <p className="font-black text-slate-900 truncate flex-1">{actual?.txt}</p>
          <span className="text-[10px] font-black tracking-widest text-slate-400">ADMIN</span>
        </div>
      </header>

      <main className="px-3 sm:px-6 lg:px-8 py-4 lg:py-5 pb-28 lg:pb-10 max-w-7xl">
        {permisosFaltan && seccion !== 'socios' && (
          <p role="alert" className="mb-4 flex items-start gap-2 text-sm text-amber-900 bg-amber-50 ring-1 ring-amber-200 rounded-2xl px-3 py-2.5">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Algunos datos no se pudieron leer ({Object.keys(datos.errores).join(', ')}). Publica las reglas de Firestore más recientes.
          </p>
        )}
        {seccion === 'socios' ? (
          <Suspense fallback={<div className="vk-esqueleto h-96 rounded-3xl" />}><OficinaSocios /></Suspense>
        ) : seccion === 'servicios' ? (
          <Suspense fallback={<div className="vk-esqueleto h-96 rounded-3xl" />}><ServiciosVisarka servicios={servicios} usuario={usuario} onAviso={mostrarAviso} /></Suspense>
        ) : datos.cargando || !actividad ? (
          <div className="space-y-3"><div className="vk-esqueleto h-10 w-48 rounded-xl" /><div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-20 rounded-2xl" />)}</div><div className="vk-esqueleto h-72 rounded-3xl" /></div>
        ) : (
          <div key={seccion} className="vk-aparecer">
            {seccion === 'resumen' && <ResumenAdmin {...props} ir={ir} onFicha={setFicha} onVerEst={setVerEst} onDetalle={(tipo, item) => setDetalle({ tipo, item })} onCliente={setCliente} depuradas={depuradas} pagosPorAprobar={pagosPorAprobar} retirosPendientes={retirosPendientes} serviciosPorAtender={porAtender} />}
            {seccion === 'finanzas' && <Suspense fallback={<div className="vk-esqueleto h-96 rounded-3xl" />}><FinanzasVisarka datos={datos} onAviso={mostrarAviso} /></Suspense>}
            {seccion === 'profesionales' && <ProfesionalesAdmin key={filtroProf} {...props} filtroInicial={filtroProf} onFicha={setFicha} />}
            {seccion === 'establecimientos' && <EstablecimientosAdmin {...props} onVerEst={setVerEst} />}
            {seccion === 'clientes' && <ClientesAdmin {...props} onCliente={setCliente} />}
            {seccion === 'marketplace' && <MarketplaceAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'membresias' && <MembresiasAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'referidos' && <ReferidosAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'equipo' && <EquipoAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'anuncios' && <Suspense fallback={<div className="vk-esqueleto h-96 rounded-3xl" />}><AnunciosAdmin onAviso={mostrarAviso} /></Suspense>}
            {seccion === 'tutoriales' && <Suspense fallback={<div className="vk-esqueleto h-96 rounded-3xl" />}><TutorialesAdmin onAviso={mostrarAviso} /></Suspense>}
          </div>
        )}
      </main>

      {/* Barra inferior (teléfono) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]" aria-label="Secciones">
        <div className="grid grid-cols-5 max-w-lg mx-auto">
          {[...SECCIONES.filter((s) => EN_BARRA.includes(s.id)), { id: 'mas', txt: 'Más', Icono: MoreHorizontal }].map(({ id, txt, corto, Icono }) => {
            const activa = id === 'mas' ? !EN_BARRA.includes(seccion) : seccion === id;
            const n = id === 'mas' ? burbujaMas : burbuja(id);
            return (
              <button key={id} type="button" onClick={() => (id === 'mas' ? setMas(true) : ir(id))} aria-current={activa ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10.5px] font-extrabold cursor-pointer ${activa ? 'text-blue-700' : 'text-slate-400'}`}>
                <span className={`relative w-11 h-7 rounded-full flex items-center justify-center transition ${activa ? 'bg-blue-50' : ''}`}><Icono size={18} />{n > 0 && <span className="absolute -top-1 right-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-slate-900 text-[9px] font-black flex items-center justify-center">{n}</span>}</span>
                <span className="truncate max-w-full px-0.5">{corto || txt}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {mas && (
        <div className="vk-capa lg:hidden fixed inset-0 z-[80] bg-slate-950/50 backdrop-blur-sm flex items-end" onClick={(e) => e.target === e.currentTarget && setMas(false)}>
          <div className="w-full bg-white rounded-t-[2rem] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between px-1 mb-3">
              <p className="font-black text-slate-900">Más</p>
              <button type="button" onClick={() => setMas(false)} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={17} /></button>
            </div>
            <div className="space-y-1.5">
              {SECCIONES.filter((s) => !EN_BARRA.includes(s.id)).map(({ id, txt, Icono }) => (
                <button key={id} type="button" onClick={() => ir(id)} className={`vk-presion w-full flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold cursor-pointer ${seccion === id ? 'bg-blue-50 text-blue-700' : 'bg-slate-50 text-slate-800'}`}>
                  <Icono size={18} /> {txt}
                  {burbuja(id) > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-slate-900 text-[11px] font-black flex items-center justify-center">{burbuja(id)} por revisar</span>}
                </button>
              ))}
              <button type="button" onClick={() => { setMas(false); setArea('mensajeria'); }} className="vk-presion w-full flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold bg-orange-50 text-orange-700 cursor-pointer"><Truck size={18} /> Mensajería Express</button>
              <button type="button" onClick={salir} className="vk-presion w-full flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold text-slate-500 cursor-pointer"><LogOut size={18} /> Cerrar sesión</button>
            </div>
          </div>
        </div>
      )}

      {ficha && <FichaProfesional prof={ficha} datos={datos} actividad={actividad} onCerrar={() => setFicha(null)} onAviso={mostrarAviso} onVerEst={(e) => { setFicha(null); setVerEst(e); }} onEliminar={(p) => { setFicha(null); setEliminar({ tipo: 'profesional', item: p }); }} />}
      {detalle && !datos.cargando && <DetalleCuenta tipo={detalle.tipo} item={detalle.item} datos={datos} onAviso={mostrarAviso} onCerrar={() => setDetalle(null)}
        onAbrir={(x) => { setDetalle(null); if (detalle.tipo === 'profesional') setFicha(x); else setVerEst(x); }} />}
      {cliente && !datos.cargando && <FichaCliente cliente={cliente} datos={datos} onCerrar={() => setCliente(null)} onNegocio={(tipo, item) => { setCliente(null); setDetalle({ tipo, item }); }} />}
      {eliminar && <ModalEliminarCuenta tipo={eliminar.tipo} item={eliminar.item} onAviso={mostrarAviso} onCerrar={() => setEliminar(null)} />}
      {aviso && <div role="status" className="fixed z-[100] left-1/2 -translate-x-1/2 bottom-24 lg:bottom-8 bg-slate-900 text-white text-sm font-bold px-4 py-2.5 rounded-full shadow-xl max-w-[90vw] text-center">{aviso}</div>}
    </div>
  );
}
