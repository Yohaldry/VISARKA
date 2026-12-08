import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Zap, CalendarDays, ChevronRight, Scissors, MapPin, Star, ShieldCheck, Navigation, BadgeCheck,
  Wallet, Users, LineChart, UserRound, Package, ShoppingBag, Store, ScanFace, Clock, Sparkles,
  BarChart3, CalendarCheck, Boxes, Menu, X,
} from 'lucide-react';
import { clienteRecordado, olvidarCliente } from '../../clientes/sesionRecordada';
import TarjetaProducto from '../../marketplace/TarjetaProducto';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

// Todas las acciones de pedir llevan al acceso del cliente; tras entrar se abre el pedido.
const accesoCliente = (pedir) => `/cliente?acceso=entrar${pedir ? `&pedir=${pedir}` : ''}`;

const BANNERS = [
  {
    id: 'ya', etiqueta: 'Domicilio express', titulo: 'Solicita tu barbero ya', texto: 'Un profesional disponible sale hacia tu casa u oficina en minutos.',
    cta: 'Solicitar servicio ya', Icono: Zap, fondo: 'from-emerald-500 via-teal-500 to-cyan-600', pedir: 'inmediato',
  },
  {
    id: 'agenda', etiqueta: 'Con anticipación', titulo: 'Agenda el día y la hora', texto: 'Elige a tu barbero favorito y reserva para cuando lo necesites.',
    cta: 'Agendar mi cita', Icono: CalendarDays, fondo: 'from-blue-600 via-sky-500 to-cyan-500', pedir: 'anticipacion',
  },
  {
    id: 'combo', etiqueta: 'Corte + barba', titulo: 'La barbería llega a tu puerta', texto: 'Degradados, barba, color y más, con herramientas profesionales.',
    cta: 'Pedir a domicilio', Icono: Scissors, fondo: 'from-indigo-600 via-violet-600 to-fuchsia-500', pedir: 'inmediato',
  },
  {
    id: 'visagismo', etiqueta: 'Nuevo', titulo: 'Asesoría visagista', texto: 'Tu barbero escanea tu rostro y te deja la ficha del corte ideal.',
    cta: 'Quiero mi asesoría', Icono: ScanFace, fondo: 'from-slate-900 via-slate-800 to-sky-900', pedir: 'anticipacion',
  },
];

const MINI_BANNERS = [
  { titulo: 'Pide en segundos', texto: 'Sin llamadas ni esperas', Icono: Zap, color: 'from-emerald-400 to-teal-500', pedir: 'inmediato' },
  { titulo: 'Síguelo en vivo', texto: 'Mira cuándo llega', Icono: Navigation, color: 'from-sky-400 to-blue-600', pedir: 'inmediato' },
  { titulo: 'Reserva tu hora', texto: 'Hoy, mañana o la otra semana', Icono: Clock, color: 'from-violet-500 to-indigo-600', pedir: 'anticipacion' },
  { titulo: 'Califica', texto: 'Tu opinión cuenta', Icono: Star, color: 'from-amber-400 to-orange-500', pedir: '' },
];

const CINTA = ['Degradados', 'Barba HD', 'Clásicos', 'Color', 'Alisado', 'Freestyle', 'Cejas', 'Facial', 'Niños', 'Novios', 'Ejecutivo', 'Diseños'];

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
  { Icono: CalendarCheck, titulo: 'Agenda inteligente', texto: 'Citas de todos tus barberos en un solo tablero, con confirmación, cancelación y finalización.' },
  { Icono: Users, titulo: 'Equipo y turnos', texto: 'Vincula barberos VISARKA y define qué días trabaja cada uno.' },
  { Icono: Wallet, titulo: 'Finanzas claras', texto: 'Producido del día, comisiones por barbero, gastos y utilidad del negocio.' },
  { Icono: Boxes, titulo: 'Inventario', texto: 'Entradas, salidas y alertas de stock mínimo de tus productos.' },
  { Icono: ShoppingBag, titulo: 'Tus productos a la venta', texto: 'Publica en el marketplace de VISARKA y recibe pedidos por WhatsApp.' },
  { Icono: BarChart3, titulo: 'Reportes', texto: 'Servicios más vendidos, ranking de barberos y comparativos por periodo.' },
];

const iniciales = (t = '') => t.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'V';

// Carga Firebase cuando el navegador está libre, para no frenar el primer pintado.
function useDatosInicio() {
  const [destacados, setDestacados] = useState(null);
  const [productos, setProductos] = useState(null);
  useEffect(() => {
    const cierres = [];
    let vivo = true;
    const cargar = async () => {
      const [{ db }, fs] = await Promise.all([import('../../components/firebase'), import('firebase/firestore')]);
      if (!vivo) return;
      cierres.push(fs.onSnapshot(fs.query(fs.collection(db, 'profesionales'), fs.limit(12)), (s) => {
        setDestacados(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.nombre).sort((a, b) => Number(!!b.foto) - Number(!!a.foto)).slice(0, 10));
      }, () => setDestacados([])));
      cierres.push(fs.onSnapshot(fs.query(fs.collection(db, 'marketplace'), fs.where('activo', '==', true), fs.limit(24)), (s) => {
        setProductos(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0)));
      }, () => setProductos([])));
    };
    const programar = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    const id = programar(cargar, { timeout: 1200 });
    return () => { vivo = false; cierres.forEach((c) => c()); (window.cancelIdleCallback || clearTimeout)(id); };
  }, []);
  return { destacados, productos };
}

// ¿Quién tiene sesión en este dispositivo? cliente, profesional/barbería o nadie.
function useSesion() {
  const [sesion, setSesion] = useState({ tipo: clienteRecordado() ? 'cliente' : 'cargando' });
  useEffect(() => {
    let cerrar = () => {};
    let vivo = true;
    Promise.all([import('../../components/firebase'), import('firebase/auth'), import('firebase/firestore')]).then(([{ auth, db }, a, fs]) => {
      if (!vivo) return;
      cerrar = a.onAuthStateChanged(auth, async (u) => {
        if (!u) { olvidarCliente(); setSesion({ tipo: 'ninguna' }); return; }
        try {
          const cli = await fs.getDoc(fs.doc(db, 'clientes', u.uid));
          if (cli.exists()) { setSesion({ tipo: 'cliente' }); return; }
        } catch { /* sin permisos o sin red */ }
        olvidarCliente();
        setSesion({ tipo: 'profesional', email: u.email });
      });
    });
    return () => { vivo = false; cerrar(); };
  }, []);
  return sesion;
}

function CarruselBanners({ onIr }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  useEffect(() => {
    if (pausa) return undefined;
    const t = setTimeout(() => setI((x) => (x + 1) % BANNERS.length), 5200);
    return () => clearTimeout(t);
  }, [i, pausa]);
  const b = BANNERS[i];
  return (
    <div className="relative" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}>
      <div key={b.id} className={`vk-banner-entra relative overflow-hidden rounded-[2rem] bg-gradient-to-br ${b.fondo} text-white p-5 sm:p-7 min-h-[15.5rem] shadow-2xl shadow-blue-950/30`}>
        <div className="vk-orbita absolute -right-16 -top-16 w-64 h-64 rounded-full border-[18px] border-white/10 border-t-white/25" />
        <div className="absolute -left-10 -bottom-14 w-44 h-44 rounded-full bg-white/10 blur-xl" />
        <b.Icono size={120} className="vk-flotar absolute right-4 bottom-4 text-white/15" strokeWidth={1.4} />
        <span className="relative inline-flex items-center gap-1.5 bg-white/20 ring-1 ring-white/30 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full">
          <Sparkles size={12} /> {b.etiqueta}
        </span>
        <h2 className="relative text-2xl sm:text-3xl font-black mt-3 max-w-xs leading-tight">{b.titulo}</h2>
        <p className="relative text-sm text-white/85 mt-1.5 max-w-xs">{b.texto}</p>
        <button type="button" onClick={() => onIr(accesoCliente(b.pedir))} className="vk-presion vk-destello relative mt-5 bg-white text-slate-900 font-extrabold text-sm pl-4 pr-3 py-3 rounded-full inline-flex items-center gap-1.5 shadow-lg cursor-pointer">
          {b.cta} <ChevronRight size={16} />
        </button>
      </div>
      <div className="flex gap-1.5 mt-3 px-1" role="tablist" aria-label="Banners">
        {BANNERS.map((x, n) => (
          <button key={x.id} type="button" role="tab" aria-selected={n === i} aria-label={x.titulo} onClick={() => setI(n)} className="h-1.5 flex-1 rounded-full bg-white/25 overflow-hidden cursor-pointer">
            {n === i && <span className="vk-progreso block h-full bg-white rounded-full" style={{ animationDuration: '5.2s', animationPlayState: pausa ? 'paused' : 'running' }} />}
            {n < i && <span className="block h-full bg-white/70" />}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function HomePrincipal() {
  const navigate = useNavigate();
  const sesion = useSesion();
  const { destacados, productos } = useDatosInicio();
  const [menu, setMenu] = useState(false);

  // El cliente con sesión ya no ve la página principal: va directo a su panel.
  if (sesion.tipo === 'cliente') return <Navigate to="/cliente" replace />;

  const ir = (ruta) => navigate(ruta);
  const enlaces = [['#domicilio', 'A domicilio'], ['#marketplace', 'Marketplace'], ['#barberias', 'Para barberías']];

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
            <a href="/login" className="hidden sm:inline-flex text-sm font-bold text-slate-600 hover:text-slate-900 px-3 py-2">Soy profesional</a>
            <button
              type="button"
              onClick={() => ir(sesion.tipo === 'profesional' ? '/login' : accesoCliente())}
              aria-label={sesion.tipo === 'profesional' ? 'Ir a mi panel' : 'Iniciar sesión como cliente'}
              title={sesion.tipo === 'profesional' ? 'Ir a mi panel' : 'Iniciar sesión'}
              className="vk-presion relative w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/20 cursor-pointer"
            >
              <UserRound size={20} />
              {sesion.tipo === 'profesional' && <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-white" />}
            </button>
            <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Menú" className="md:hidden vk-presion w-11 h-11 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer">
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {menu && (
          <div className="md:hidden vk-aparecer border-t border-slate-200/70 bg-white px-4 py-3 grid gap-1">
            {enlaces.map(([h, t]) => <a key={h} href={h} onClick={() => setMenu(false)} className="px-3 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50">{t}</a>)}
            <a href="/login" className="px-3 py-2.5 rounded-xl text-sm font-bold text-blue-700 bg-blue-50">Portal de barberos y barberías</a>
          </div>
        )}
      </header>

      <main className="pt-16">
        {/* Portada */}
        <section id="domicilio" className="bg-vk-intenso text-white relative overflow-hidden rounded-b-[2.5rem] sm:rounded-b-[3.5rem] scroll-mt-16">
          <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -left-24 bottom-0 w-80 h-80 rounded-full bg-cyan-300/15 pointer-events-none" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-16 sm:pt-14 sm:pb-20 grid lg:grid-cols-[1.05fr_1fr] gap-8 items-center">
            <div className="vk-aparecer">
              <span className="inline-flex items-center gap-2 bg-white/15 ring-1 ring-white/25 px-3 py-1.5 rounded-full text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" /> Barbería profesional a domicilio en Bogotá
              </span>
              <h1 className="text-[2.1rem] leading-[1.1] sm:text-5xl font-black mt-4 tracking-tight">
                Tu barbero llega a tu puerta, <span className="text-cyan-200">hoy o cuando quieras.</span>
              </h1>
              <p className="text-sky-100 mt-3 text-base sm:text-lg max-w-lg">
                Crea tu cuenta de cliente, guarda tu dirección y pide desde tu panel: al instante o con cita. Sigue la llegada en vivo y califica al terminar.
              </p>
              <div className="flex flex-wrap gap-2.5 mt-5">
                <button type="button" onClick={() => ir(accesoCliente('inmediato'))} className="vk-presion vk-destello bg-white text-blue-800 font-extrabold text-sm px-5 py-3.5 rounded-full shadow-xl shadow-blue-950/30 inline-flex items-center gap-2 cursor-pointer">
                  <Zap size={17} className="text-emerald-500" /> Solicitar servicio ya
                </button>
                <button type="button" onClick={() => ir('/cliente?acceso=registro')} className="vk-presion bg-white/15 ring-1 ring-white/30 text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center gap-2 cursor-pointer">
                  Crear mi cuenta <ChevronRight size={16} />
                </button>
              </div>
            </div>
            <CarruselBanners onIr={ir} />
          </div>
        </section>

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
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">Pide tu barbero sin salir de casa</h2>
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

          {/* Profesionales */}
          <section>
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">Profesionales VISARKA</h2>
                <p className="text-sm text-slate-500">Entra a tu cuenta para pedir con cualquiera de ellos.</p>
              </div>
            </div>
            <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-4 pb-2 snap-x">
              {destacados === null
                ? [0, 1, 2, 3, 4].map((n) => <div key={n} className="vk-esqueleto shrink-0 w-36 h-48 rounded-3xl" />)
                : destacados.length === 0
                  ? <p className="text-sm text-slate-500 py-6">Pronto verás aquí a nuestros profesionales.</p>
                  : destacados.map((p, n) => (
                    <button key={p.id} type="button" onClick={() => ir(accesoCliente('anticipacion'))} style={{ animationDelay: `${n * 40}ms` }}
                      className="vk-aparecer vk-presion snap-start shrink-0 w-36 sm:w-40 bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden text-left shadow-sm cursor-pointer">
                      <span className="block h-32 bg-vk-intenso relative">
                        {p.foto
                          ? <img src={p.foto} alt={p.nombre} loading="lazy" className="w-full h-full object-cover" />
                          : <span className="w-full h-full flex items-center justify-center text-3xl font-black text-white">{iniciales(p.nombre)}</span>}
                      </span>
                      <span className="block p-3">
                        <span className="block text-sm font-extrabold text-slate-900 truncate">{p.nombre}</span>
                        <span className="block text-[11px] text-slate-500 truncate">{p.especialidad || p.ciudad || 'Barbero'}</span>
                      </span>
                    </button>
                  ))}
            </div>
          </section>

          {/* Marketplace */}
          <section id="marketplace" className="scroll-mt-20">
            <div className="flex items-end justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full"><ShoppingBag size={12} /> Marketplace</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">Productos de nuestras barberías</h2>
                <p className="text-sm text-slate-500">Ceras, aceites para barba, cuidado de la piel y más, directo de las barberías VISARKA.</p>
              </div>
            </div>
            <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-3 overflow-x-auto sm:overflow-visible scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-4 pb-2 snap-x">
              {productos === null
                ? [0, 1, 2, 3, 4].map((n) => <div key={n} className="vk-esqueleto shrink-0 w-44 sm:w-auto h-64 rounded-3xl" />)
                : productos.length === 0
                  ? (
                    <div className="w-full sm:col-span-3 lg:col-span-5 bg-white ring-1 ring-dashed ring-slate-300 rounded-3xl p-6 text-center">
                      <Package size={30} className="mx-auto text-slate-300" />
                      <p className="font-extrabold text-slate-900 mt-2">Muy pronto, productos de barberías</p>
                      <p className="text-sm text-slate-500">¿Tienes una barbería? Publica tus productos aquí desde tu panel.</p>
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
                <p className="text-xs font-extrabold tracking-widest text-cyan-300 uppercase">Para barberías</p>
                <h2 className="text-2xl sm:text-4xl font-black mt-2 leading-tight">Todo tu negocio en un solo panel</h2>
                <p className="text-white/70 mt-3">Agenda, equipo, finanzas, inventario y venta de productos. Funciona en el computador de la recepción y en tu celular.</p>
                <div className="grid grid-cols-3 gap-2 mt-5 max-w-sm">
                  {[['Agenda', CalendarDays], ['Caja', Wallet], ['Equipo', Users]].map(([t, I]) => (
                    <span key={t} className="bg-white/10 ring-1 ring-white/10 rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-bold"><I size={18} className="text-cyan-300" /> {t}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2.5 mt-6">
                  <a href="/login?register=true&tipo=establecimiento" className="vk-presion vk-destello bg-vk text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center gap-1.5 shadow-lg shadow-sky-500/30">
                    <Store size={17} /> Registrar mi barbería
                  </a>
                  <a href="/login" className="vk-presion bg-white/10 ring-1 ring-white/20 text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center gap-1.5">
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
              <p className="text-xs font-extrabold tracking-widest text-blue-700 uppercase">Para barberos</p>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">Recibe domicilios y lleva tus finanzas</h2>
              <div className="flex flex-wrap gap-2 mt-3">
                {[[CalendarDays, 'Agenda'], [Wallet, 'Quincenas'], [Navigation, 'Domicilios'], [ScanFace, 'Visagismo'], [LineChart, 'Ranking'], [Users, 'Clientes']].map(([I, t]) => (
                  <span key={t} className="bg-slate-50 ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"><I size={14} className="text-blue-600" /> {t}</span>
                ))}
              </div>
            </div>
            <a href="/login?register=true&tipo=barbero" className="vk-presion bg-slate-900 text-white font-extrabold text-sm px-5 py-3.5 rounded-full inline-flex items-center justify-center gap-1.5">Soy barbero <ChevronRight size={16} /></a>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60 py-8 px-4 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <img src={LOGO} alt="" className="h-7 w-auto object-contain" />
          <span className="text-base font-black tracking-widest text-slate-900">VISARKA</span>
        </div>
        <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto">Barbería profesional a domicilio en Bogotá y software para barberías.</p>
        <div className="flex flex-wrap justify-center gap-5 text-xs font-bold text-blue-700 mt-3">
          <a href={accesoCliente()}>Entrar como cliente</a>
          <a href="/login">Portal profesional</a>
          <a href="/login?register=true&tipo=establecimiento">Registrar barbería</a>
        </div>
        <p className="text-[11px] text-slate-400 font-semibold mt-4">VISARKA © 2026 · Bogotá, Colombia</p>
      </footer>
    </div>
  );
}
