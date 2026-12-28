import { rutaBarberia } from '../../barberias/enlaceBarberia';
import React, { useEffect, useState } from 'react';
import { TarjetasBarberias, TarjetasBarberos, useVitrina } from './VitrinaInicio';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Zap, CalendarDays, ChevronRight, Scissors, MapPin, Star, ShieldCheck, Navigation, BadgeCheck,
  Wallet, Users, LineChart, UserRound, Package, ShoppingBag, Store, ScanFace, Clock,
  BarChart3, CalendarCheck, Boxes, Menu, X,
} from 'lucide-react';
import { clienteRecordado, esCuentaCliente, olvidarCliente } from '../../clientes/sesionRecordada';
import TarjetaProducto from '../../marketplace/TarjetaProducto';
import PortadaVisarka, { SeccionVacantes } from './PortadaVisarka';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

// Todas las acciones de pedir llevan al acceso del cliente; tras entrar se abre el pedido.
const accesoCliente = (pedir) => `/cliente?acceso=entrar${pedir ? `&pedir=${pedir}` : ''}`;
// Barberos, barberías, domiciliarios y tiendas también entran con su cuenta de cliente y
// desde ahí pasan a su acceso (destino).
const accesoRol = (destino, registro = false) => `/cliente?acceso=${registro ? 'registro' : 'entrar'}&destino=${destino}`;

const MINI_BANNERS = [
  { titulo: 'Pide en segundos', texto: 'Sin llamadas ni esperas', Icono: Zap, color: 'from-emerald-400 to-teal-500', pedir: 'inmediato' },
  { titulo: 'Síguelo en vivo', texto: 'Mira cuándo llega', Icono: Navigation, color: 'from-sky-400 to-blue-600', pedir: 'inmediato' },
  { titulo: 'Reserva tu hora', texto: 'Hoy, mañana o la otra semana', Icono: Clock, color: 'from-violet-500 to-indigo-600', pedir: 'anticipacion' },
  { titulo: 'Califica', texto: 'Tu opinión cuenta', Icono: Star, color: 'from-amber-400 to-orange-500', pedir: '' },
];

const CINTA = ['Cortes', 'Barba HD', 'Color', 'Alisado', 'Peinados', 'Uñas', 'Cejas', 'Facial', 'Masajes', 'Maquillaje', 'Novias y novios', 'Niños'];

const BENEFICIOS = [
  { Icono: BadgeCheck, titulo: 'Profesionales verificados', color: 'bg-blue-50 text-blue-600' },
  { Icono: ShieldCheck, titulo: 'Tus datos protegidos', color: 'bg-emerald-50 text-emerald-600' },
  { Icono: Star, titulo: 'Calificaciones reales', color: 'bg-amber-50 text-amber-600' },
  { Icono: MapPin, titulo: 'En tu casa u oficina', color: 'bg-indigo-50 text-indigo-600' },
];

const PASOS = [
  { Icono: UserRound, titulo: 'Crea tu cuenta', texto: 'Guardas tu dirección una sola vez.' },
  { Icono: Zap, titulo: 'Pide ya o agenda', texto: 'Desde tu panel de cliente, con un toque.' },
  { Icono: Navigation, titulo: 'Síguelo en vivo', texto: 'Ves cuándo acepta, sale y llega.' },
  { Icono: Star, titulo: 'Califica', texto: 'Al terminar, con estrellas y comentario.' },
];

const SISTEMA_BARBERIAS = [
  { Icono: CalendarCheck, titulo: 'Agenda inteligente', texto: 'Citas de todo tu equipo en un solo tablero, con confirmación, cancelación y finalización.' },
  { Icono: Users, titulo: 'Equipo y turnos', texto: 'Vincula profesionales VISARKA y define qué días trabaja cada uno.' },
  { Icono: Wallet, titulo: 'Finanzas claras', texto: 'Producido del día, comisiones por profesional, gastos y utilidad del negocio.' },
  { Icono: Boxes, titulo: 'Inventario', texto: 'Entradas, salidas y alertas de stock mínimo de tus productos.' },
  { Icono: ShoppingBag, titulo: 'Tus productos a la venta', texto: 'Publica en el marketplace de VISARKA y recibe pedidos por WhatsApp.' },
  { Icono: BarChart3, titulo: 'Reportes', texto: 'Servicios más vendidos, ranking del equipo y comparativos por periodo.' },
];


// Carga Firebase cuando el navegador está libre, para no frenar el primer pintado.
function useDatosInicio() {
  const [productos, setProductos] = useState(null);
  const [vacantes, setVacantes] = useState(null);
  useEffect(() => {
    const cierres = [];
    let vivo = true;
    const cargar = async () => {
      const [{ db }, fs] = await Promise.all([import('../../components/firebase'), import('firebase/firestore')]);
      if (!vivo) return;
      cierres.push(fs.onSnapshot(fs.query(fs.collection(db, 'marketplace'), fs.where('activo', '==', true), fs.limit(24)), (s) => {
        setProductos(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0)));
      }, () => setProductos([])));
      cierres.push(fs.onSnapshot(fs.query(fs.collection(db, 'vacantes'), fs.where('estado', '==', 'abierta'), fs.limit(40)), (s) => {
        setVacantes(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0)));
      }, () => setVacantes([])));
    };
    const programar = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    const id = programar(cargar, { timeout: 1200 });
    return () => { vivo = false; cierres.forEach((c) => c()); (window.cancelIdleCallback || clearTimeout)(id); };
  }, []);
  return { productos, vacantes };
}

// ¿Hay un cliente con sesión en este dispositivo? (La sesión del cliente es independiente
// de la de barberos y barberías: usa su propia instancia de Firebase.)
function useSesion() {
  const [sesion, setSesion] = useState({ tipo: clienteRecordado() ? 'cliente' : 'cargando' });
  useEffect(() => {
    let cerrar = () => {};
    let vivo = true;
    Promise.all([import('../../components/firebase'), import('firebase/auth'), import('firebase/firestore')]).then(([{ authCliente, dbCliente }, a, fs]) => {
      if (!vivo) return;
      cerrar = a.onAuthStateChanged(authCliente, async (u) => {
        if (!u) { olvidarCliente(); setSesion({ tipo: 'ninguna' }); return; }
        try {
          // Solo una cuenta de cliente va directo a su panel; un profesional o establecimiento
          // con sesión ve la página principal y entra por el icono (que muestra los 3 paneles).
          const cli = await fs.getDoc(fs.doc(dbCliente, 'clientes', u.uid));
          const d = cli.exists() ? cli.data() : null;
          let otroPanel = false;
          if (d && !d.panelCliente && !d.origenRol) {
            const [p, e] = await Promise.all(['profesionales', 'establecimientos'].map((c) => fs.getDoc(fs.doc(dbCliente, c, u.uid)).catch(() => null)));
            otroPanel = !!(p?.exists() || e?.exists());
          }
          if (esCuentaCliente(d, otroPanel)) { setSesion({ tipo: 'cliente' }); return; }
        } catch { /* sin permisos o sin red */ }
        olvidarCliente();
        setSesion({ tipo: 'ninguna' });
      });
    });
    return () => { vivo = false; cerrar(); };
  }, []);
  return sesion;
}

export default function HomePrincipal() {
  const navigate = useNavigate();
  const sesion = useSesion();
  const { productos, vacantes } = useDatosInicio();
  const vitrina = useVitrina();
  const [menu, setMenu] = useState(false);

  // El cliente con sesión ya no ve la página principal: va directo a su panel.
  if (sesion.tipo === 'cliente') return <Navigate to="/cliente" replace />;

  const ir = (ruta) => navigate(ruta);
  const enlaces = [['#domicilio', 'A domicilio'], ['#barberias-cerca', 'Establecimientos'], ['#vacantes', 'Vacantes'], ['#barberias', 'Para negocios']];

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/70 text-slate-800">
      {/* Cabecera */}
      <header className="fixed top-0 inset-x-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <a href="/" className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-1.5"><img src={LOGO} alt="VISARKA" className="w-full h-full object-contain" /></span>
            <span className="text-lg font-black tracking-widest text-slate-900">VISARKA</span>
          </a>
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 rounded-full p-1">
            {enlaces.map(([h, t]) => <a key={h} href={h} className="px-3.5 py-1.5 rounded-full text-sm font-bold text-slate-600 hover:bg-white hover:text-slate-900">{t}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            {sesion.tipo !== 'cliente' && <a href="/acceso" className="hidden sm:inline-flex text-sm font-bold text-slate-600 hover:text-slate-900 px-3 py-2">Iniciar sesión</a>}
            <button
              type="button"
              onClick={() => ir('/acceso')}
              aria-label="Iniciar sesión"
              title="Iniciar sesión"
              className="vk-presion relative w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/20 cursor-pointer"
            >
              <UserRound size={20} />
            </button>
            <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Menú" className="md:hidden vk-presion w-11 h-11 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer">
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {menu && (
          <div className="md:hidden vk-aparecer border-t border-slate-200/70 bg-white px-4 py-3 grid gap-1">
            {enlaces.map(([h, t]) => <a key={h} href={h} onClick={() => setMenu(false)} className="px-3 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50">{t}</a>)}
            {sesion.tipo !== 'cliente' && <a href="/acceso" className="px-3 py-2.5 rounded-xl text-sm font-bold text-blue-700 bg-blue-50">Iniciar sesión</a>}
          </div>
        )}
      </header>

      <main className="pt-16">
        {/* Portada: qué es VISARKA en una mirada */}
        <PortadaVisarka ir={ir} accesoCliente={accesoCliente} accesoRol={accesoRol} />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16 py-8 sm:py-12">
          {/* Beneficios */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 -mt-16 sm:-mt-24 relative">
            {BENEFICIOS.map(({ Icono, titulo, color }) => (
              <div key={titulo} className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 shadow-lg shadow-slate-900/5">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}><Icono size={19} /></span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">{titulo}</span>
              </div>
            ))}
          </section>

          {/* Mini banners animados */}
          <section>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">Pide tu servicio de belleza sin salir de casa</h2>
            <p className="text-sm text-slate-500">Toca cualquiera para entrar a tu cuenta y pedir.</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
              {MINI_BANNERS.map(({ titulo, texto, Icono, color, pedir }, n) => (
                <button key={titulo} type="button" onClick={() => ir(accesoCliente(pedir))} style={{ animationDelay: `${n * 70}ms` }}
                  className={`vk-aparecer vk-presion group relative overflow-hidden text-left rounded-3xl p-4 text-white bg-gradient-to-br ${color} shadow-lg cursor-pointer min-h-[8.5rem]`}>
                  <span className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-white/15 transition-transform duration-500 group-hover:scale-150" />
                  <Icono size={24} className="vk-flotar relative" style={{ animationDelay: `${n * 400}ms` }} />
                  <span className="relative block font-black text-base mt-3 leading-tight">{titulo}</span>
                  <span className="relative block text-xs text-white/85">{texto}</span>
                  <ChevronRight size={18} className="absolute right-3 top-3 opacity-70 transition-transform group-hover:translate-x-1" />
                </button>
              ))}
            </div>
          </section>

          {/* Cinta en movimiento */}
          <section className="-mx-4 sm:mx-0 overflow-hidden" aria-label="Servicios">
            <div className="vk-cinta flex gap-2.5">
              {[...CINTA, ...CINTA].map((t, n) => (
                <button key={n} type="button" onClick={() => ir(accesoCliente('anticipacion'))} className="shrink-0 bg-white ring-1 ring-slate-200/80 rounded-full px-4 py-2 text-sm font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer hover:ring-sky-300">
                  <Scissors size={14} className="text-blue-600" /> {t}
                </button>
              ))}
            </div>
          </section>

          {/* Cómo funciona */}
          <section className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] p-5 sm:p-8 shadow-sm">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">Así de fácil funciona</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
              {PASOS.map(({ Icono, titulo, texto }, n) => (
                <div key={titulo} className="flex sm:flex-col gap-3">
                  <span className="relative w-12 h-12 rounded-2xl bg-vk-suave ring-1 ring-sky-200 text-blue-700 flex items-center justify-center shrink-0">
                    <Icono size={20} />
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-vk text-white text-[10px] font-black flex items-center justify-center">{n + 1}</span>
                  </span>
                  <div>
                    <p className="font-extrabold text-slate-900">{titulo}</p>
                    <p className="text-sm text-slate-500">{texto}</p>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => ir(accesoCliente('inmediato'))} className="vk-presion vk-destello w-full sm:w-auto mt-6 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold px-6 py-3.5 rounded-2xl shadow-lg shadow-emerald-500/25 cursor-pointer inline-flex items-center justify-center gap-2">
              <Zap size={17} /> Solicitar servicio ya
            </button>
          </section>

          {/* Profesionales a domicilio y barberías (aleatorio en cada visita) */}
          <section id="domicilio" className="scroll-mt-20">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full">🛵 A domicilio</span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">Profesionales que van a tu casa</h2>
            <p className="text-sm text-slate-500">Con perfil verificado y horas libres para atenderte.</p>
            <ChipCiudad vitrina={vitrina} />
            <TarjetasBarberos lista={vitrina.barberos} onElegir={(p) => ir(`/reservar/${p.id}`)} />
          </section>

          <section id="barberias-cerca" className="scroll-mt-20">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-violet-700 bg-violet-50 px-2.5 py-1 rounded-full">✨ Establecimientos</span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">Establecimientos VISARKA</h2>
            <p className="text-sm text-slate-500">Barberías, peluquerías, manicura y spa. Elige uno y agenda tu cita en el local.</p>
            <ChipCiudad vitrina={vitrina} />
            <TarjetasBarberias lista={vitrina.barberias} onElegir={(e) => ir(rutaBarberia(e))} />
          </section>

          {/* Vacantes: clasificados de los establecimientos */}
          <SeccionVacantes vacantes={vacantes} />

          {/* Marketplace */}
          <section id="marketplace" className="scroll-mt-20">
            <div className="flex items-end justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full"><ShoppingBag size={12} /> Marketplace</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">Productos de nuestros establecimientos</h2>
                <p className="text-sm text-slate-500">Cuidado del cabello, barba, piel, uñas y más, directo de los establecimientos VISARKA.</p>
              </div>
            </div>
            <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-3 overflow-x-auto sm:overflow-visible scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-4 pb-2 snap-x">
              {productos === null
                ? [0, 1, 2, 3, 4].map((n) => <div key={n} className="vk-esqueleto shrink-0 w-44 sm:w-auto h-64 rounded-3xl" />)
                : productos.length === 0
                  ? (
                    <div className="w-full sm:col-span-3 lg:col-span-5 bg-white ring-1 ring-dashed ring-slate-300 rounded-3xl p-6 text-center">
                      <Package size={30} className="mx-auto text-slate-300" />
                      <p className="font-extrabold text-slate-900 mt-2">Muy pronto, productos de establecimientos</p>
                      <p className="text-sm text-slate-500">¿Tienes un establecimiento? Publica tus productos aquí desde tu panel.</p>
                    </div>
                  )
                  : productos.map((p) => <TarjetaProducto key={p.id} p={p} />)}
            </div>
          </section>

          {/* Sistema para barberías */}
          <section id="barberias" className="scroll-mt-20 relative overflow-hidden bg-[#0a1124] text-white rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-10">
            <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-vk opacity-30 blur-3xl pointer-events-none" />
            <div className="absolute -left-20 -bottom-24 w-80 h-80 rounded-full bg-cyan-400/15 blur-3xl pointer-events-none" />
            <div className="relative grid lg:grid-cols-[1fr_1.3fr] gap-8 items-start">
              <div>
                <p className="text-xs font-extrabold tracking-widest text-cyan-300 uppercase">Para establecimientos</p>
                <h2 className="text-2xl sm:text-4xl font-black mt-2 leading-tight">Todo tu negocio en un solo panel</h2>
                <p className="text-white/70 mt-3">Agenda, equipo, finanzas, inventario y venta de productos. Funciona en el computador de la recepción y en tu celular.</p>
                <div className="grid grid-cols-3 gap-2 mt-5 max-w-sm">
                  {[['Agenda', CalendarDays], ['Caja', Wallet], ['Equipo', Users]].map(([t, I]) => (
                    <span key={t} className="bg-white/10 ring-1 ring-white/10 rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-bold"><I size={18} className="text-cyan-300" /> {t}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2.5 mt-6">
                  <a href={accesoRol('establecimiento', true)} className="vk-presion vk-destello bg-vk text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center gap-1.5 shadow-lg shadow-sky-500/30">
                    <Store size={17} /> Registrar mi establecimiento
                  </a>
                  <a href={accesoRol('establecimiento')} className="vk-presion bg-white/10 ring-1 ring-white/20 text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center gap-1.5">
                    Ya tengo cuenta <ChevronRight size={16} />
                  </a>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {SISTEMA_BARBERIAS.map(({ Icono, titulo, texto }, n) => (
                  <div key={titulo} className="vk-aparecer bg-white/[0.06] ring-1 ring-white/10 rounded-2xl p-4 hover:bg-white/10 transition-colors" style={{ animationDelay: `${n * 60}ms` }}>
                    <span className="w-10 h-10 rounded-xl bg-vk flex items-center justify-center shadow-md shadow-sky-500/30"><Icono size={19} /></span>
                    <p className="font-extrabold mt-3">{titulo}</p>
                    <p className="text-sm text-white/60 mt-0.5">{texto}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Para barberos independientes */}
          <section className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] p-5 sm:p-8 shadow-sm grid md:grid-cols-[1fr_auto] gap-5 items-center">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-blue-700 uppercase">Para profesionales</p>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">Recibe domicilios y lleva tus finanzas</h2>
              <div className="flex flex-wrap gap-2 mt-3">
                {[[CalendarDays, 'Agenda'], [Wallet, 'Quincenas'], [Navigation, 'Domicilios'], [ScanFace, 'Visagismo'], [LineChart, 'Ranking'], [Users, 'Clientes']].map(([I, t]) => (
                  <span key={t} className="bg-slate-50 ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"><I size={14} className="text-blue-600" /> {t}</span>
                ))}
              </div>
            </div>
            <a href={accesoRol('barbero', true)} className="vk-presion bg-slate-900 text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center justify-center gap-1.5">Soy profesional <ChevronRight size={16} /></a>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60 py-8 px-4 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <img src={LOGO} alt="" className="h-7 w-auto object-contain" />
          <span className="text-base font-black tracking-widest text-slate-900">VISARKA</span>
        </div>
        <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto">Belleza profesional a domicilio y software para establecimientos de belleza.</p>
        <div className="flex flex-wrap justify-center gap-5 text-xs font-bold text-blue-700 mt-3">
          <a href="/acceso/cliente">Entrar como cliente</a>
          <a href={accesoRol('barbero')}>Soy profesional</a>
          <a href={accesoRol('establecimiento', true)}>Registrar establecimiento</a>
        </div>
        <p className="text-[11px] text-slate-400 font-semibold mt-4">VISARKA © 2026 · Bogotá, Colombia</p>
      </footer>
    </div>
  );
}

// Ciudad (según el GPS) de la que se muestran profesionales y establecimientos.
function ChipCiudad({ vitrina }) {
  if (vitrina.barberos === null) return null;
  if (vitrina.sinGps) {
    return (
      <button type="button" onClick={() => { try { localStorage.removeItem('vk_mi_ciudad_gps'); } catch { /* */ } navigator.geolocation?.getCurrentPosition(() => window.location.reload(), () => alert('Activa la ubicación (GPS) de tu dispositivo y permite el acceso a VISARKA para ver lo de tu ciudad.')); }}
        className="vk-presion mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 ring-1 ring-amber-300 text-amber-800 text-xs font-extrabold px-3 py-1.5 cursor-pointer">
        📍 Activa tu ubicación para ver solo lo de tu ciudad
      </button>
    );
  }
  if (!vitrina.ciudad) return null;
  return <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sky-50 ring-1 ring-sky-200 text-sky-800 text-xs font-extrabold px-3 py-1.5">📍 En {vitrina.ciudad}</span>;
}
