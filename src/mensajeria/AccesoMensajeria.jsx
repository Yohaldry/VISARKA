import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Store, Bike, LayoutDashboard, Eye, EyeOff, ArrowLeft, ArrowRight, Mail, Lock, CheckCircle2, LocateFixed,
  ShieldCheck, Camera, Loader2, Sparkles, BadgeCheck, Package, Zap, Wallet, Route as IconoRuta, Clock3,
} from 'lucide-react';
import { auth, db } from '../components/firebase';
import { LogoMx, Campo, claseCampo as claseCampoBase, BotonMx, useTemaVk } from './ui';
import IntroVisarka from '../components/IntroVisarka.jsx';
import EscanerDocumento from './EscanerDocumento';
import {
  CIUDADES, coordsZona, CATEGORIAS_TIENDA, TIPOS_DOC, VEHICULOS, MARCAS_MOTO, COLORES_VEHICULO, placaMotoValida, comprimirImagen, conLimite, esCorreoAdminMx, nombreDesdeDocumento, soloDigitos,
} from './mx';
import useSesionMx, { guardarRolPreferido, URL_ACCESO } from './useSesionMx';
import { leerAlta } from './datosMx';
import { accesoCliente } from '../clientes/pasarRol';
import { dbCliente } from '../components/firebase';

const ROLES = {
  tienda: { Icono: Store, txt: 'Tienda', titulo: 'Tú vendes, nosotros entregamos', texto: 'Crea envíos en segundos, sigue cada pedido en vivo y comparte el seguimiento con tus clientes.', puntos: ['Tarifa clara antes de enviar', 'Cobro contraentrega', 'Historial y reportes'] },
  domiciliario: { Icono: Bike, txt: 'Domiciliario', titulo: 'Conéctate y genera ingresos', texto: 'Recibe pedidos cerca de ti, arma rutas de hasta 3 entregas y ve tus ganancias del día.', puntos: ['Tú eliges tu horario', 'Pedidos cerca de ti', 'Ganancias claras por pedido'] },
  admin: { Icono: LayoutDashboard, txt: 'Panel VISARKA', titulo: 'Centro de control', texto: 'Aprueba pedidos, despacha a los domiciliarios más cercanos y gestiona tiendas y domiciliarios.', puntos: ['Pedidos en tiempo real', 'Habilitar e inhabilitar cuentas', 'Mapa de la operación'] },
};

// Cada acceso tiene su propia identidad visual: tiendas (índigo, claro, comercial),
// domiciliarios (noche índigo con la paleta VISARKA) y panel VISARKA (naranja de la marca).
const TEMAS = {
  tienda: {
    boton: 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500',
    campo: claseCampoBase.replace('focus:ring-orange-500', 'focus:ring-indigo-500'),
    barra: 'bg-indigo-600', texto: 'text-indigo-600 hover:text-indigo-700', check: 'accent-indigo-600',
    sugerir: 'bg-indigo-50 ring-indigo-200', icono: 'bg-indigo-600 text-white', aviso: 'text-indigo-900 bg-indigo-50',
  },
  domiciliario: {
    boton: 'bg-vk text-white shadow-lg shadow-sky-500/30 hover:brightness-110',
    campo: claseCampoBase.replace('focus:ring-orange-500', 'focus:ring-sky-500'),
    barra: 'bg-vk', texto: 'text-sky-600 hover:text-sky-700', check: 'accent-sky-600',
    sugerir: 'bg-sky-50 ring-sky-200', icono: 'bg-vk text-white', aviso: 'text-sky-900 bg-sky-50',
  },
  admin: {
    boton: 'bg-slate-950 text-white hover:bg-slate-800',
    campo: claseCampoBase,
    barra: 'bg-mx', texto: 'text-orange-600 hover:text-orange-700', check: 'accent-orange-600',
    sugerir: 'bg-orange-50 ring-orange-200', icono: 'bg-mx text-white', aviso: 'text-sky-800 bg-sky-50',
  },
};

const ERRORES = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'No existe una cuenta con ese correo.',
  'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Ingresa con tu contraseña y completa el registro.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/too-many-requests': 'Demasiados intentos. Espera un momento e intenta de nuevo.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet.',
};
const msgError = (e) => ERRORES[e?.code] || 'No pudimos completar la acción. Intenta de nuevo.';

const PASOS_REGISTRO = {
  tienda: ['Cuenta', 'Negocio', 'Representante', 'Confirmar'],
  domiciliario: ['Cuenta', 'Tus datos', 'Documento', 'Vehículo'],
};

const vacioTienda = { nombreComercial: '', categoria: CATEGORIAS_TIENDA[0], nit: '', telefono: '', ciudad: 'Bogotá D.C.', zona: 'Chapinero', direccion: '', indicaciones: '', coords: null, repNombre: '', repTipoDoc: 'CC', repDocumento: '', acepta: false };
const vacioDomi = { nombre: '', telefono: '', ciudad: 'Bogotá D.C.', zona: 'Chapinero', foto: '', tipoDoc: 'CC', documento: '', nacimiento: '', vehiculo: 'moto', placa: '', marca: '', color: '', soatVence: '', licencia: '', acepta: false };

// En la app Android de domiciliarios (APK) no hay landing ni acceso de tiendas a donde volver.
const EN_APP_DOMICILIARIO = typeof window !== 'undefined' && window.VISARKA_APP === 'domiciliario';

// ───────── Diseños de cada acceso ─────────
function Volver({ claro }) {
  if (EN_APP_DOMICILIARIO) return null;
  return (
    <Link to="/mensajeria" aria-label="Volver a Mensajería Express"
      className={`w-9 h-9 lg:w-auto lg:h-auto lg:px-3.5 lg:py-2 rounded-full flex items-center justify-center gap-1.5 text-sm font-bold transition ${claro ? 'bg-white/10 hover:bg-white/15 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:text-slate-900'}`}>
      <ArrowLeft size={16} /> <span className="hidden lg:inline">Volver</span>
    </Link>
  );
}

// Tiendas: claro, comercial, índigo. Formulario a la izquierda y vitrina a la derecha.
function DisenoTienda({ children }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[1fr_1.05fr] bg-[#f5f6fb]">
      <div className="flex flex-col min-h-dvh">
        <div className="lg:hidden bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 text-white px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16 relative overflow-hidden">
          <div className="absolute inset-0 opacity-25 pointer-events-none [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
          <div className="relative flex items-center justify-between"><Link to="/mensajeria"><LogoMx claro /></Link><Volver claro /></div>
          <div className="relative mt-6 mx-lado">
            <span className="inline-flex items-center gap-1.5 bg-white/15 text-[11px] font-extrabold tracking-wide uppercase px-2.5 py-1 rounded-full"><Store size={13} /> Acceso para tiendas</span>
            <h1 className="text-[1.7rem] font-black leading-tight mt-3">Tú vendes, nosotros entregamos</h1>
            <p className="text-sm text-white/75 mt-1">Crea envíos en segundos y sigue cada pedido en vivo.</p>
          </div>
        </div>
        <div className="hidden lg:flex items-center justify-between px-10 xl:px-14 pt-8">
          <Link to="/mensajeria"><LogoMx /></Link><Volver />
        </div>
        <div className="relative flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 -mt-10 lg:mt-0 pb-6 lg:py-10">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl shadow-2xl shadow-indigo-950/10 ring-1 ring-slate-200/70 p-5 sm:p-8">
            <span className="hidden lg:inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 text-[11px] font-extrabold tracking-wide uppercase px-2.5 py-1 rounded-full mb-4"><Store size={13} /> Acceso para tiendas</span>
            {children}
          </div>
        </div>
        <p className="text-center text-sm text-slate-500 pb-[max(2rem,env(safe-area-inset-bottom))]">¿Eres domiciliario? <Link to="/mensajeria/domiciliarios" className="font-extrabold text-indigo-600 hover:text-indigo-700">Ingresa aquí</Link></p>
      </div>

      <aside className="hidden lg:flex relative flex-col justify-center bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-700 text-white p-12 xl:p-16 overflow-hidden lg:rounded-l-[2.5rem]">
        <div className="absolute inset-0 opacity-20 pointer-events-none [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-violet-400/30 blur-3xl pointer-events-none" />
        <div className="relative max-w-lg mx-lado">
          <p className="text-xs font-black tracking-[0.22em] uppercase text-indigo-200">Para tiendas y emprendimientos</p>
          <h2 className="text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight mt-3">Vende más.<br />Nosotros nos encargamos de entregar.</h2>
          <p className="text-indigo-100/80 mt-4 text-lg">Tarifa clara antes de enviar, cobro contraentrega y seguimiento para compartir con tus clientes.</p>
        </div>
        {/* Vitrina: un envío de ejemplo */}
        <div className="relative mt-10 max-w-md" aria-hidden="true">
          <div className="bg-white text-slate-900 rounded-3xl p-5 shadow-2xl shadow-indigo-950/40">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2.5"><span className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center"><Package size={19} /></span>
                <span><b className="block text-sm">Envío VX-2481</b><span className="text-xs text-slate-500">Chapinero → Usaquén</span></span></span>
              <span className="text-[11px] font-extrabold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">En camino</span>
            </div>
            <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full w-2/3 rounded-full bg-indigo-600" /></div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[['Tarifa', '$8.900'], ['Llega en', '18 min'], ['Cobro', '$64.000']].map(([a, b]) => (
                <span key={a} className="bg-slate-50 rounded-xl py-2"><span className="block text-[10px] font-bold text-slate-400 uppercase">{a}</span><b className="text-sm">{b}</b></span>
              ))}
            </div>
          </div>
          <div className="absolute -right-6 -bottom-7 bg-white text-slate-900 rounded-2xl px-4 py-3 shadow-xl flex items-center gap-2.5 mx-flotar">
            <span className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center"><CheckCircle2 size={17} /></span>
            <span className="text-xs"><b className="block text-sm">Entregado</b>Pedido VX-2479</span>
          </div>
        </div>
        <ul className="relative mt-14 flex flex-wrap gap-2">
          {['Tarifa antes de enviar', 'Cobro contraentrega', 'Historial y reportes'].map((p) => <li key={p} className="bg-white/10 ring-1 ring-white/15 text-sm font-bold px-3.5 py-2 rounded-full">{p}</li>)}
        </ul>
      </aside>
    </div>
  );
}

// Domiciliarios: noche índigo con la paleta VISARKA. Pantalla completa con la vía de fondo.
function DisenoDomi({ children }) {
  return (
    <div className="min-h-dvh bg-[linear-gradient(160deg,#1e1b4b_0%,#0a1230_55%,#082f49_100%)] text-white relative overflow-hidden">
      <IntroVisarka />
      <div className="absolute -left-32 top-1/3 w-[28rem] h-[28rem] rounded-full bg-sky-500/20 blur-3xl pointer-events-none" />
      <div className="absolute right-0 -top-24 w-80 h-80 rounded-full bg-cyan-400/15 blur-3xl pointer-events-none" />
      <svg className="absolute inset-x-0 bottom-0 w-full h-[55%] pointer-events-none opacity-70" viewBox="0 0 800 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M300 0 L500 0 L800 400 L0 400 Z" fill="#0f1a3a" />
        <path d="M300 0 L0 400 M500 0 L800 400" stroke="#1e2c5c" strokeWidth="3" />
        <path className="mx-ruta" d="M400 0 L400 400" stroke="#22d3ee" strokeWidth="6" strokeOpacity=".7" />
      </svg>
      <div className="relative max-w-6xl mx-auto px-4 sm:px-8 min-h-dvh flex flex-col">
        <header className="flex items-center justify-between pt-[max(1.25rem,env(safe-area-inset-top))] lg:pt-8">
          <Link to="/mensajeria"><LogoMx claro /></Link><Volver claro />
        </header>
        <div className="flex-1 grid lg:grid-cols-[1.1fr_1fr] gap-6 lg:gap-14 items-center py-6 lg:py-10">
          <div className="mx-lado">
            <span className="inline-flex items-center gap-1.5 bg-vk text-white text-[11px] font-black tracking-wide uppercase px-2.5 py-1 rounded-full"><Bike size={13} /> Acceso para domiciliarios</span>
            <h1 className="text-[2rem] sm:text-5xl xl:text-6xl font-black leading-[1.02] tracking-tight mt-4">Conéctate, entrega <span className="text-mx">y gana.</span></h1>
            <p className="text-white/60 mt-3 text-sm sm:text-lg max-w-md">Recibe pedidos cerca de ti, arma rutas de hasta 3 entregas y mira tus ganancias del día.</p>
            <div className="hidden sm:grid grid-cols-3 gap-2.5 mt-8 max-w-lg">
              {[[Zap, 'Pedidos cerca de ti'], [IconoRuta, 'Rutas de hasta 3'], [Wallet, 'Ganancias claras']].map(([I, t]) => (
                <span key={t} className="bg-white/[0.06] ring-1 ring-white/10 rounded-2xl p-3.5 text-sm font-bold"><I size={18} className="text-cyan-300 mb-2" />{t}</span>
              ))}
            </div>
            <p className="hidden lg:flex items-center gap-2 text-white/45 text-sm mt-6"><Clock3 size={15} /> Tú eliges cuándo conectarte.</p>
          </div>
          <div className="w-full max-w-md mx-auto lg:mr-0 bg-white text-slate-900 rounded-3xl shadow-2xl shadow-black/50 border-t-4 border-sky-500 p-5 sm:p-8">
            {children}
          </div>
        </div>
        <p className={`text-center text-sm text-white/50 pb-[max(2rem,env(safe-area-inset-bottom))] ${EN_APP_DOMICILIARIO ? 'invisible' : ''}`}>¿Tienes una tienda? <Link to="/mensajeria/tiendas" className="font-extrabold text-cyan-300 hover:text-cyan-200">Ingresa aquí</Link></p>
      </div>
    </div>
  );
}

// Panel VISARKA (equipo de operaciones): la identidad naranja de Mensajería Express.
function DisenoAdmin({ children }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.05fr_1fr] bg-white">
      <div className="hidden lg:flex relative flex-col justify-between bg-mx-noche text-white p-10 xl:p-14 overflow-hidden">
        <div className="absolute inset-0 mx-rejilla pointer-events-none [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_80%)]" />
        <svg className="absolute right-[-60px] bottom-[-40px] w-[520px] opacity-80 pointer-events-none" viewBox="0 0 400 300" fill="none" aria-hidden="true">
          <path className="mx-ruta" d="M20 280 C 140 280, 100 140, 210 160 S 330 60, 390 30" stroke="url(#gA)" strokeWidth="3" strokeLinecap="round" />
          <circle r="9" fill="#ff4d2e" stroke="white" strokeWidth="3"><animateMotion dur="6s" repeatCount="indefinite" path="M20 280 C 140 280, 100 140, 210 160 S 330 60, 390 30" /></circle>
          <defs><linearGradient id="gA" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#ff8a00" /><stop offset="1" stopColor="#e11d74" /></linearGradient></defs>
        </svg>
        <Link to="/mensajeria" className="relative"><LogoMx claro /></Link>
        <div className="relative max-w-md mx-lado">
          <span className="inline-flex items-center gap-2 bg-white/10 ring-1 ring-white/15 text-xs font-bold px-3 py-1.5 rounded-full"><LayoutDashboard size={14} className="text-orange-300" /> Panel VISARKA</span>
          <h2 className="text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight mt-4">Centro de control</h2>
          <p className="text-white/65 mt-3 text-lg">Aprueba pedidos, despacha a los domiciliarios más cercanos y gestiona tiendas y domiciliarios.</p>
          <ul className="mt-6 space-y-2.5">
            {['Pedidos en tiempo real', 'Habilitar e inhabilitar cuentas', 'Mapa de la operación'].map((p) => <li key={p} className="flex items-center gap-2.5 text-white/85"><CheckCircle2 size={18} className="text-orange-400" /> {p}</li>)}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} VISARKA · Mensajería Express · Colombia</p>
      </div>

      <div className="flex flex-col min-h-dvh">
        <div className="lg:hidden bg-mx-noche text-white px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16 relative overflow-hidden">
          <div className="absolute inset-0 mx-rejilla opacity-60 pointer-events-none" />
          <div className="relative flex items-center justify-between"><Link to="/mensajeria"><LogoMx claro /></Link><Volver claro /></div>
          <div className="relative mt-6 mx-lado">
            <h1 className="text-[1.7rem] font-black leading-tight">Centro de control</h1>
            <p className="text-sm text-white/65 mt-1">Acceso exclusivo del equipo de operaciones de VISARKA.</p>
          </div>
        </div>
        <div className="flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 -mt-10 lg:mt-0 pb-10 lg:py-10 relative">
          <div className="w-full max-w-md bg-white rounded-3xl lg:rounded-none shadow-2xl shadow-slate-900/10 lg:shadow-none ring-1 ring-slate-200/70 lg:ring-0 p-5 sm:p-7 lg:p-0">
            <div className="hidden lg:block mb-8"><Volver /></div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

const DISENOS = { tienda: DisenoTienda, domiciliario: DisenoDomi, admin: DisenoAdmin };

function Progreso({ pasos, actual, barra }) {
  return (
    <div className="flex items-center gap-1.5 mb-5" aria-label={`Paso ${actual + 1} de ${pasos.length}`}>
      {pasos.map((p, i) => (
        <div key={p} className="flex-1">
          <div className={`h-1.5 rounded-full transition-all duration-500 ${i <= actual ? barra : 'bg-slate-200'}`} />
          <p className={`text-[10px] font-bold mt-1.5 truncate ${i === actual ? 'text-slate-900' : 'text-slate-400'}`}>{p}</p>
        </div>
      ))}
    </div>
  );
}

function SelectorZona({ ciudad, zona, onCiudad, onZona, claseCampo }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Campo etiqueta="Ciudad">
        <select value={ciudad} onChange={(e) => { onCiudad(e.target.value); onZona(Object.keys(CIUDADES[e.target.value].zonas)[0]); }} className={claseCampo}>
          {Object.keys(CIUDADES).map((c) => <option key={c}>{c}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Localidad / zona">
        <select value={zona} onChange={(e) => onZona(e.target.value)} className={claseCampo}>
          {Object.keys(CIUDADES[ciudad]?.zonas || {}).map((z) => <option key={z}>{z}</option>)}
        </select>
      </Campo>
    </div>
  );
}

// /mensajeria/tiendas, /mensajeria/domiciliarios y /mensajeria/acceso (panel VISARKA).
// Los enlaces antiguos (/mensajeria/acceso?rol=tienda…) llevan a la URL propia de cada perfil.
export default function AccesoMensajeria({ rolFijo }) {
  const [params] = useSearchParams();
  const pedido = params.get('rol');
  if (!rolFijo && (pedido === 'tienda' || pedido === 'domiciliario')) {
    const n = new URLSearchParams(params);
    n.delete('rol');
    const q = n.toString();
    return <Navigate to={`${URL_ACCESO[pedido]}${q ? `?${q}` : ''}`} replace />;
  }
  return <Acceso key={rolFijo || 'admin'} rol={rolFijo || 'admin'} />;
}

function Acceso({ rol }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sesion = useSesionMx();
  const tema = TEMAS[rol];
  useTemaVk(rol === 'domiciliario');
  const claseCampo = tema.campo;
  const conTema = (c = '') => `${tema.boton} ${c}`;
  const [modo, setModo] = useState(params.get('modo') === 'registro' && rol !== 'admin' ? 'registro' : 'ingresar');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [paso, setPaso] = useState(0);
  const [t, setT] = useState(vacioTienda);
  const [d, setD] = useState(vacioDomi);
  const [docFotos, setDocFotos] = useState({ frente: '', reverso: '' });
  const [tarjeta, setTarjeta] = useState({ frente: '', reverso: '' });
  const [ubicando, setUbicando] = useState(false);

  const usuario = sesion.user;
  const pasos = PASOS_REGISTRO[rol] || [];
  // Con sesión iniciada, el paso "Cuenta" se salta.
  const primerPaso = usuario ? 1 : 0;

  // Los avisos se limpian al cambiar de pantalla con los botones; los que se ponen
  // junto con el cambio (cuenta sin perfil, correo ya registrado) se conservan.
  const cambiarModo = (m) => { setError(''); setInfo(''); setModo(m); };
  useEffect(() => { if (modo === 'registro') setPaso((p) => Math.max(p, primerPaso)); }, [modo, primerPaso]);

  const yaTienePerfil = useMemo(() => {
    if (!usuario) return false;
    if (rol === 'admin') return sesion.esAdmin;
    return !!sesion[rol];
  }, [usuario, rol, sesion]);

  // Cuenta creada por VISARKA: el nombre y el celular ya vienen puestos en el registro.
  useEffect(() => {
    if (rol !== 'domiciliario' || !usuario?.uid || yaTienePerfil) return;
    leerAlta(usuario.uid).then((a) => {
      if (a) setD((x) => ({ ...x, nombre: x.nombre || a.nombre || '', telefono: x.telefono || a.telefono || '' }));
    }).catch(() => {});
  }, [rol, usuario?.uid, yaTienePerfil]);

  const entrarAlPanel = (r = rol) => {
    guardarRolPreferido(r);
    navigate('/mensajeria/panel');
  };
  // En la app del domiciliario, con la sesión ya abierta se entra directo al panel.
  useEffect(() => {
    if (EN_APP_DOMICILIARIO && usuario && yaTienePerfil && modo !== 'registro') entrarAlPanel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario, yaTienePerfil, modo]);

  // En la web el único inicio de sesión es el del cliente: aquí solo se llega con la sesión
  // ya abierta desde su panel ("Pasar a tienda / domiciliario"). Sin perfil de este rol se
  // va directo al registro, con su nombre y celular de cliente ya puestos.
  const enWeb = !EN_APP_DOMICILIARIO && rol !== 'admin';
  useEffect(() => {
    if (!enWeb || !usuario || yaTienePerfil || sesion.cargando) return;
    setModo('registro');
    setPaso((p) => Math.max(p, 1));
    getDoc(doc(dbCliente, 'clientes', usuario.uid)).then((c) => {
      const x = c.data() || {};
      const nombre = [x.nombre, x.apellido].filter(Boolean).join(' ').trim();
      if (rol === 'domiciliario') setD((v) => ({ ...v, nombre: v.nombre || nombre, telefono: v.telefono || x.telefono || '' }));
      else setT((v) => ({ ...v, telefono: v.telefono || x.telefono || '', repNombre: v.repNombre || nombre }));
    }).catch(() => {});
  }, [enWeb, usuario, yaTienePerfil, sesion.cargando, rol]);

  const ingresar = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), clave);
      if (rol === 'admin') {
        if (await esCorreoAdminMx(cred.user.email)) entrarAlPanel('admin');
        else { await signOut(auth); setError('Esta cuenta no tiene acceso al panel de VISARKA.'); }
        return;
      }
      const perfil = await getDoc(doc(db, rol === 'tienda' ? 'mxTiendas' : 'mxDomiciliarios', cred.user.uid));
      if (perfil.exists()) entrarAlPanel(rol);
      else {
        setModo('registro');
        setPaso(1);
        setInfo(`Tu cuenta existe, pero aún no está registrada como ${rol === 'tienda' ? 'tienda' : 'domiciliario'}. Completa tus datos.`);
      }
    } catch (err) {
      setError(msgError(err));
    } finally {
      setCargando(false);
    }
  };

  const recuperar = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      await sendPasswordResetEmail(auth, email.trim(), { url: `${window.location.origin}/mensajeria/acceso` }).catch((err) => { if (/continue-uri|unauthorized/.test(String(err?.code))) return sendPasswordResetEmail(auth, email.trim()); throw err; });
      setInfo('Te enviamos un correo para crear una nueva contraseña. Revisa también la carpeta de spam.');
    } catch (err) {
      setError(msgError(err));
    } finally {
      setCargando(false);
    }
  };

  const usarUbicacion = () => {
    if (!navigator.geolocation) { setError('Tu navegador no permite obtener la ubicación.'); return; }
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setT((x) => ({ ...x, coords: { lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) } })); setUbicando(false); },
      () => { setError('No pudimos obtener tu ubicación. Revisa el permiso del navegador.'); setUbicando(false); },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const validarPaso = () => {
    if (paso === 0) {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Escribe un correo válido.';
      if (clave.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
      return '';
    }
    if (rol === 'tienda') {
      if (paso === 1) {
        if (t.nombreComercial.trim().length < 2) return 'Escribe el nombre de tu tienda.';
        if (soloDigitos(t.telefono).length < 7) return 'Escribe un teléfono de contacto válido.';
        if (t.direccion.trim().length < 5) return 'Escribe la dirección donde se recogen los pedidos.';
      }
      if (paso === 2) {
        if (t.repNombre.trim().length < 4) return 'Escribe el nombre completo del representante.';
        if (soloDigitos(t.repDocumento).length < 5) return 'Escribe el número de documento.';
        if (!docFotos.frente || !docFotos.reverso) return 'Agrega la foto del frente y del reverso del documento.';
      }
      if (paso === 3 && !t.acepta) return 'Debes aceptar los términos para continuar.';
    } else {
      if (paso === 1) {
        if (d.nombre.trim().length < 4) return 'Escribe tu nombre completo.';
        if (soloDigitos(d.telefono).length < 10) return 'Escribe tu celular (10 dígitos).';
        if (!d.foto) return 'Agrega una foto tuya donde se vea tu cara.';
      }
      if (paso === 2) {
        if (soloDigitos(d.documento).length < 5) return 'Escribe tu número de documento.';
        if (!docFotos.frente || !docFotos.reverso) return 'Agrega la foto del frente y del reverso del documento.';
      }
      if (paso === 3) {
        if (d.vehiculo === 'moto') {
          if (!d.marca) return 'Elige la marca de tu moto.';
          if (!placaMotoValida(d.placa)) return 'Escribe la placa de la moto como aparece en la tarjeta (ej: ABC12D).';
          if (!d.color) return 'Elige el color de tu moto.';
          if (!tarjeta.frente || !tarjeta.reverso) return 'Escanea la tarjeta de propiedad por ambos lados.';
        }
        if (d.vehiculo === 'carro' && d.placa.trim().length < 5) return 'Escribe la placa del vehículo.';
        if (!d.acepta) return 'Debes aceptar los términos para continuar.';
      }
    }
    return '';
  };

  const siguiente = async () => {
    const e = validarPaso();
    if (e) { setError(e); return; }
    setError('');
    if (paso < pasos.length - 1) { setPaso(paso + 1); return; }
    await registrar();
  };

  const registrar = async () => {
    setCargando(true);
    setError('');
    let etapa = 'cuenta';
    try {
      let u = usuario;
      if (!u) {
        const cred = await conLimite(createUserWithEmailAndPassword(auth, email.trim(), clave), 30);
        u = cred.user;
      }
      const ahora = serverTimestamp();
      // Primero los documentos: si fallan, no queda un perfil a medias.
      etapa = 'documentos';
      await conLimite(setDoc(doc(db, 'mxDocumentos', `${u.uid}_${rol}`), { uid: u.uid, rol, frente: docFotos.frente, reverso: docFotos.reverso, ...(rol === 'domiciliario' && d.vehiculo === 'moto' ? { tarjetaFrente: tarjeta.frente, tarjetaReverso: tarjeta.reverso } : {}), subidoEn: ahora }), 45);
      etapa = 'perfil';
      if (rol === 'tienda') {
        await conLimite(setDoc(doc(db, 'mxTiendas', u.uid), {
          nombreComercial: t.nombreComercial.trim(), categoria: t.categoria, nit: t.nit.trim(), telefono: soloDigitos(t.telefono),
          ciudad: t.ciudad, zona: t.zona, direccion: t.direccion.trim(), indicaciones: t.indicaciones.trim(),
          coords: t.coords || coordsZona(t.ciudad, t.zona), coordsExactas: !!t.coords,
          representante: { nombre: t.repNombre.trim(), tipoDoc: t.repTipoDoc, documento: soloDigitos(t.repDocumento) },
          email: u.email, estado: 'pendiente', creadoEn: ahora, actualizadoEn: ahora,
        }), 30);
      } else {
        await conLimite(setDoc(doc(db, 'mxDomiciliarios', u.uid), {
          nombre: d.nombre.trim(), telefono: soloDigitos(d.telefono), ciudad: d.ciudad, zona: d.zona, foto: d.foto,
          tipoDoc: d.tipoDoc, documento: soloDigitos(d.documento), nacimiento: d.nacimiento,
          vehiculo: d.vehiculo, placa: d.vehiculo === 'bicicleta' ? '' : d.placa.replace(/[\s-]/g, '').toUpperCase(), marca: d.vehiculo === 'bicicleta' ? '' : d.marca.trim(), color: d.vehiculo === 'bicicleta' ? '' : d.color,
          soatVence: d.vehiculo === 'carro' ? d.soatVence : '', licencia: d.vehiculo === 'carro' ? d.licencia.trim() : '',
          email: u.email, estado: 'pendiente', enLinea: false, pos: null, creadoEn: ahora, actualizadoEn: ahora,
        }), 30);
      }
      // En la web vuelve a su cuenta de cliente, donde ve la solicitud "Pendiente por aprobar".
      if (enWeb) navigate('/cliente?cuentas=1');
      else entrarAlPanel(rol);
    } catch (err) {
      console.error(`Registro (${etapa}):`, err);
      const c = err?.code || '';
      if (c.startsWith('auth/')) setError(msgError(err));
      else if (c === 'tiempo-agotado' || c === 'unavailable') setError('La conexión está lenta y no se completó el registro. Revisa tu internet y toca "Enviar registro" otra vez.');
      else if (c === 'permission-denied') setError('El servidor no permitió guardar tus datos. Avísale al equipo de VISARKA.');
      else if (c === 'invalid-argument' || /exceeds|bytes/i.test(err?.message || '')) setError('Las fotos pesan demasiado. Vuelve al paso anterior y tómalas de nuevo.');
      else setError(`No pudimos guardar tu registro (${etapa}). Intenta de nuevo.`);
      if (c === 'auth/email-already-in-use') setModo('ingresar');
    } finally {
      setCargando(false);
    }
  };

  const fotoPerfil = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { const img = await comprimirImagen(f, { max: 600, calidad: 0.75, maxBytes: 90000 }); setD((x) => ({ ...x, foto: img })); } catch { setError('No pudimos leer la foto.'); }
    e.target.value = '';
  };

  const datosDocumento = (dat) => {
    if (rol === 'tienda') setT((x) => ({ ...x, repDocumento: dat.numero || x.repDocumento, repNombre: nombreDesdeDocumento(dat) || x.repNombre }));
    else setD((x) => ({ ...x, documento: dat.numero || x.documento, nombre: x.nombre || nombreDesdeDocumento(dat), nacimiento: dat.nacimiento || x.nacimiento }));
  };

  const R = ROLES[rol];

  // ───────── Contenido del formulario ─────────
  const pasoRegistro = () => {
    if (paso === 0) {
      return (
        <div className="space-y-3.5">
          <Campo etiqueta="Correo electrónico">
            <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@empresa.com" className={`${claseCampo} pl-10`} /></div>
          </Campo>
          <Campo etiqueta="Crea una contraseña" ayuda="Mínimo 6 caracteres.">
            <div className="relative"><Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type={verClave ? 'text' : 'password'} autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} className={`${claseCampo} pl-10 pr-11`} />
              <button type="button" onClick={() => setVerClave(!verClave)} aria-label={verClave ? 'Ocultar contraseña' : 'Ver contraseña'} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 cursor-pointer">{verClave ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
          </Campo>
        </div>
      );
    }
    if (rol === 'tienda') {
      if (paso === 1) {
        return (
          <div className="space-y-3.5">
            <Campo etiqueta="Nombre de la tienda o emprendimiento"><input value={t.nombreComercial} onChange={(e) => setT({ ...t, nombreComercial: e.target.value })} placeholder="Ej: Moda Urbana Store" className={claseCampo} /></Campo>
            <div className="grid grid-cols-2 gap-2.5">
              <Campo etiqueta="Categoría"><select value={t.categoria} onChange={(e) => setT({ ...t, categoria: e.target.value })} className={claseCampo}>{CATEGORIAS_TIENDA.map((c) => <option key={c}>{c}</option>)}</select></Campo>
              <Campo etiqueta="NIT (opcional)"><input value={t.nit} onChange={(e) => setT({ ...t, nit: e.target.value })} inputMode="numeric" placeholder="900123456-7" className={claseCampo} /></Campo>
            </div>
            <Campo etiqueta="Teléfono / WhatsApp de la tienda"><input type="tel" inputMode="tel" value={t.telefono} onChange={(e) => setT({ ...t, telefono: e.target.value })} placeholder="300 000 0000" className={claseCampo} /></Campo>
            <SelectorZona claseCampo={claseCampo} ciudad={t.ciudad} zona={t.zona} onCiudad={(c) => setT((x) => ({ ...x, ciudad: c }))} onZona={(z) => setT((x) => ({ ...x, zona: z }))} />
            <Campo etiqueta="Dirección de recogida"><input value={t.direccion} onChange={(e) => setT({ ...t, direccion: e.target.value })} placeholder="Calle 72 # 10-34, local 2" className={claseCampo} /></Campo>
            <Campo etiqueta="Indicaciones (opcional)"><input value={t.indicaciones} onChange={(e) => setT({ ...t, indicaciones: e.target.value })} placeholder="Frente al parque, timbre azul" className={claseCampo} /></Campo>
            <button type="button" onClick={usarUbicacion} className={`vk-presion w-full flex items-center gap-3 rounded-xl px-3.5 py-3 text-left ring-1 cursor-pointer ${t.coords ? 'bg-emerald-50 ring-emerald-200' : tema.sugerir}`}>
              <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${t.coords ? 'bg-emerald-600 text-white' : tema.icono}`}>{ubicando ? <Loader2 size={17} className="animate-spin" /> : t.coords ? <CheckCircle2 size={17} /> : <LocateFixed size={17} />}</span>
              <span className="text-xs"><b className="block text-sm text-slate-900">{t.coords ? 'Ubicación exacta guardada' : 'Usar mi ubicación actual'}</b><span className="text-slate-500">{t.coords ? 'Los domiciliarios llegarán al punto exacto.' : 'Hazlo desde la tienda: así enviamos al domiciliario más cercano.'}</span></span>
            </button>
          </div>
        );
      }
      if (paso === 2) {
        return (
          <div className="space-y-3.5">
            <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 flex gap-2"><ShieldCheck size={16} className={`${tema.texto} shrink-0`} /> Verificamos la identidad del representante legal o dueño. Tus documentos solo los ve el equipo de VISARKA.</div>
            <EscanerDocumento valor={docFotos} onCambiar={setDocFotos} onDatosLeidos={datosDocumento} />
            <Campo etiqueta="Nombre completo del representante"><input value={t.repNombre} onChange={(e) => setT({ ...t, repNombre: e.target.value })} className={claseCampo} /></Campo>
            <div className="grid grid-cols-[1fr_1.3fr] gap-2.5">
              <Campo etiqueta="Tipo"><select value={t.repTipoDoc} onChange={(e) => setT({ ...t, repTipoDoc: e.target.value })} className={claseCampo}>{Object.keys(TIPOS_DOC).map((k) => <option key={k} value={k}>{k}</option>)}</select></Campo>
              <Campo etiqueta="Número"><input inputMode="numeric" value={t.repDocumento} onChange={(e) => setT({ ...t, repDocumento: e.target.value })} className={claseCampo} /></Campo>
            </div>
          </div>
        );
      }
      return (
        <div className="space-y-3">
          <div className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100 text-sm">
            {[['Tienda', t.nombreComercial], ['Categoría', t.categoria], ['Teléfono', t.telefono], ['Recogida', `${t.direccion} · ${t.zona}`], ['Representante', `${t.repNombre} · ${t.repTipoDoc} ${t.repDocumento}`], ['Documento', docFotos.frente && docFotos.reverso ? 'Frente y reverso cargados' : 'Falta']].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 px-3.5 py-2.5"><span className="text-slate-500">{k}</span><span className="font-bold text-slate-900 text-right">{v}</span></div>
            ))}
          </div>
          <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" checked={t.acepta} onChange={(e) => setT({ ...t, acepta: e.target.checked })} className={`mt-0.5 w-4 h-4 ${tema.check}`} />
            Acepto los términos del servicio y autorizo a VISARKA a verificar mis datos y documentos.
          </label>
        </div>
      );
    }
    // Domiciliario
    if (paso === 1) {
      return (
        <div className="space-y-3.5">
          <div className="flex items-center gap-3">
            <label className="relative w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 ring-1 ring-slate-200 flex items-center justify-center cursor-pointer shrink-0">
              {d.foto ? <img src={d.foto} alt="Tu foto" className="w-full h-full object-cover" /> : <Camera size={24} className="text-slate-400" />}
              <input type="file" accept="image/*" capture="user" onChange={fotoPerfil} className="hidden" />
            </label>
            <div className="text-xs text-slate-500"><b className="block text-sm text-slate-900">Tu foto de perfil</b>Así te reconocen las tiendas y los clientes. Rostro de frente y sin gafas.</div>
          </div>
          <Campo etiqueta="Nombre completo"><input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} autoComplete="name" className={claseCampo} /></Campo>
          <Campo etiqueta="Celular / WhatsApp"><input type="tel" inputMode="tel" value={d.telefono} onChange={(e) => setD({ ...d, telefono: e.target.value })} placeholder="300 000 0000" className={claseCampo} /></Campo>
          <SelectorZona claseCampo={claseCampo} ciudad={d.ciudad} zona={d.zona} onCiudad={(c) => setD((x) => ({ ...x, ciudad: c }))} onZona={(z) => setD((x) => ({ ...x, zona: z }))} />
        </div>
      );
    }
    if (paso === 2) {
      return (
        <div className="space-y-3.5">
          <EscanerDocumento valor={docFotos} onCambiar={setDocFotos} onDatosLeidos={datosDocumento} />
          <div className="grid grid-cols-[1fr_1.3fr] gap-2.5">
            <Campo etiqueta="Tipo"><select value={d.tipoDoc} onChange={(e) => setD({ ...d, tipoDoc: e.target.value })} className={claseCampo}>{Object.keys(TIPOS_DOC).map((k) => <option key={k} value={k}>{k}</option>)}</select></Campo>
            <Campo etiqueta="Número"><input inputMode="numeric" value={d.documento} onChange={(e) => setD({ ...d, documento: e.target.value })} className={claseCampo} /></Campo>
          </div>
          <Campo etiqueta="Fecha de nacimiento"><input type="date" value={d.nacimiento} onChange={(e) => setD({ ...d, nacimiento: e.target.value })} className={claseCampo} /></Campo>
        </div>
      );
    }
    return (
      <div className="space-y-3.5">
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(VEHICULOS).map(([k, v]) => (
            <button key={k} type="button" onClick={() => setD({ ...d, vehiculo: k })} className={`vk-presion rounded-xl py-3 text-sm font-extrabold ring-1 cursor-pointer transition ${d.vehiculo === k ? 'bg-slate-950 text-white ring-slate-950' : 'bg-white text-slate-700 ring-slate-200'}`}>{v}</button>
          ))}
        </div>
        {d.vehiculo === 'moto' && (
          <>
            <Campo etiqueta="Marca de la moto">
              <select value={d.marca} onChange={(e) => setD({ ...d, marca: e.target.value })} className={claseCampo}>
                <option value="">Elige la marca</option>
                {MARCAS_MOTO.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Campo>
            <div className="grid grid-cols-2 gap-2.5">
              <Campo etiqueta="Placa"><input value={d.placa} onChange={(e) => setD({ ...d, placa: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) })} placeholder="ABC12D" autoCapitalize="characters" className={`${claseCampo} uppercase tracking-widest font-bold`} /></Campo>
              <Campo etiqueta="Color">
                <select value={d.color} onChange={(e) => setD({ ...d, color: e.target.value })} className={claseCampo}>
                  <option value="">Elige</option>
                  {COLORES_VEHICULO.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Campo>
            </div>
            <EscanerDocumento titulo="Tarjeta de propiedad de la moto" leerCodigo={false} valor={tarjeta} onCambiar={setTarjeta}
              ayuda="Escanea la licencia de tránsito (tarjeta de propiedad) por ambos lados. La foto se toma sola cuando la detectamos." />
          </>
        )}
        {d.vehiculo === 'carro' && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <Campo etiqueta="Placa"><input value={d.placa} onChange={(e) => setD({ ...d, placa: e.target.value.toUpperCase() })} placeholder="ABC12D" className={`${claseCampo} uppercase`} /></Campo>
              <Campo etiqueta="Marca y modelo"><input value={d.marca} onChange={(e) => setD({ ...d, marca: e.target.value })} placeholder="Yamaha NMAX" className={claseCampo} /></Campo>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Campo etiqueta="SOAT vence"><input type="date" value={d.soatVence} onChange={(e) => setD({ ...d, soatVence: e.target.value })} className={claseCampo} /></Campo>
              <Campo etiqueta="Licencia (n.º)"><input value={d.licencia} onChange={(e) => setD({ ...d, licencia: e.target.value })} inputMode="numeric" className={claseCampo} /></Campo>
            </div>
          </>
        )}
        <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
          <input type="checkbox" checked={d.acepta} onChange={(e) => setD({ ...d, acepta: e.target.checked })} className={`mt-0.5 w-4 h-4 ${tema.check}`} />
          Acepto los términos para domiciliarios y autorizo a VISARKA a verificar mis documentos y antecedentes.
        </label>
      </div>
    );
  };

  const Diseno = DISENOS[rol];
  const TITULO_INGRESO = { tienda: ['Ingresa a tu tienda', 'Gestiona tus envíos y sigue cada pedido.'], domiciliario: ['Hola de nuevo', 'Ingresa y conéctate para recibir pedidos.'], admin: ['Panel VISARKA', 'Acceso exclusivo del equipo de operaciones.'] }[rol];
  // Web sin sesión: al inicio de sesión del cliente, que luego pasa a este rol.
  if (enWeb && !sesion.cargando && !usuario) return <Navigate to={accesoCliente(rol)} replace />;
  if (enWeb && (sesion.cargando || (usuario && !yaTienePerfil && modo !== 'registro'))) {
    return <div className="min-h-dvh flex items-center justify-center"><span className="w-8 h-8 rounded-full border-4 border-sky-200 border-t-sky-600 animate-spin" /></div>;
  }

  return (
    <Diseno>
            {usuario && yaTienePerfil && modo !== 'registro' ? (
              <div className="text-center mx-entrar">
                <span className={`w-14 h-14 rounded-2xl ${tema.icono} flex items-center justify-center mx-auto`}><BadgeCheck size={26} /></span>
                <p className="font-black text-xl mt-3">Ya iniciaste sesión</p>
                <p className="text-sm text-slate-500 mt-1">{usuario.email}</p>
                <BotonMx variante="libre" className={conTema('w-full mt-5 py-3.5')} onClick={() => entrarAlPanel(rol)}>Ir a mi panel de {R.txt.toLowerCase()} <ArrowRight size={16} /></BotonMx>
                {enWeb
                  ? <Link to="/cliente" className="block text-sm font-bold text-slate-500 mt-4 hover:text-slate-900">Volver a mi cuenta</Link>
                  : <button type="button" onClick={() => signOut(auth)} className="text-sm font-bold text-slate-500 mt-4 hover:text-slate-900 cursor-pointer">Usar otra cuenta</button>}
              </div>
            ) : modo === 'recuperar' ? (
              <form onSubmit={recuperar} className="space-y-4 mx-entrar" key="rec">
                <div><h2 className="text-2xl font-black">Recupera tu acceso</h2><p className="text-sm text-slate-500 mt-1">Te enviamos un enlace para crear una nueva contraseña.</p></div>
                <Campo etiqueta="Correo electrónico"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={claseCampo} /></Campo>
                {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
                {info && <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2.5 font-semibold">{info}</p>}
                <BotonMx type="submit" variante="libre" cargando={cargando} className={conTema('w-full py-3.5')}>Enviar enlace</BotonMx>
                <button type="button" onClick={() => cambiarModo('ingresar')} className="w-full text-sm font-bold text-slate-500 hover:text-slate-900 cursor-pointer">Volver a ingresar</button>
              </form>
            ) : modo === 'registro' && rol !== 'admin' ? (
              <div className="mx-entrar" key={`reg-${rol}`}>
                <h2 className="text-2xl font-black">{rol === 'tienda' ? 'Registra tu tienda' : 'Regístrate como domiciliario'}</h2>
                <p className="text-sm text-slate-500 mt-1 mb-5">{usuario ? `Con la cuenta ${usuario.email}` : 'Tardas menos de 3 minutos.'}</p>
                <Progreso pasos={pasos} actual={paso} barra={tema.barra} />
                {info && <p className={`text-xs ${tema.aviso} rounded-xl px-3 py-2.5 font-semibold mb-3`}>{info}</p>}
                <div key={paso} className="mx-lado">{pasoRegistro()}</div>
                {error && <p role="alert" className="text-sm text-rose-600 font-semibold mt-3">{error}</p>}
                <div className="flex gap-2 mt-5">
                  {paso > primerPaso && <BotonMx variante="claro" onClick={() => { setError(''); setPaso(paso - 1); }}><ArrowLeft size={16} /></BotonMx>}
                  <BotonMx variante="libre" className={conTema('flex-1 py-3.5')} cargando={cargando} onClick={siguiente}>
                    {paso === pasos.length - 1 ? <><Sparkles size={16} /> Enviar registro</> : <>Continuar <ArrowRight size={16} /></>}
                  </BotonMx>
                </div>
                {!usuario && <p className="text-sm text-center text-slate-500 mt-5">¿Ya tienes cuenta? <button type="button" onClick={() => cambiarModo('ingresar')} className={`font-extrabold ${tema.texto} cursor-pointer`}>Ingresa</button></p>}
              </div>
            ) : (
              <form onSubmit={ingresar} className="space-y-4 mx-entrar" key={`in-${rol}`}>
                <div>
                  <h2 className="text-2xl font-black">{TITULO_INGRESO[0]}</h2>
                  <p className="text-sm text-slate-500 mt-1">{TITULO_INGRESO[1]}</p>
                </div>

                <Campo etiqueta="Correo electrónico">
                  <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@empresa.com" className={`${claseCampo} pl-10`} /></div>
                </Campo>
                <Campo etiqueta="Contraseña">
                  <div className="relative"><Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type={verClave ? 'text' : 'password'} required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} className={`${claseCampo} pl-10 pr-11`} />
                    <button type="button" onClick={() => setVerClave(!verClave)} aria-label={verClave ? 'Ocultar contraseña' : 'Ver contraseña'} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 cursor-pointer">{verClave ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                </Campo>
                <div className="flex justify-end -mt-1"><button type="button" onClick={() => cambiarModo('recuperar')} className={`text-xs font-bold ${tema.texto} cursor-pointer`}>¿Olvidaste tu contraseña?</button></div>
                {error && <p role="alert" className="text-sm text-rose-600 font-semibold">{error}</p>}
                <BotonMx type="submit" cargando={cargando} variante="libre" className={conTema('w-full py-3.5')}>Ingresar <ArrowRight size={16} /></BotonMx>
                {rol !== 'admin' && (
                  <div className="pt-2">
                    <div className="flex items-center gap-3 text-[11px] font-bold text-slate-400"><span className="h-px flex-1 bg-slate-200" /> ¿ERES NUEVO? <span className="h-px flex-1 bg-slate-200" /></div>
                    <BotonMx variante="claro" className="w-full mt-3 py-3.5" onClick={() => { cambiarModo('registro'); setPaso(usuario ? 1 : 0); }}>
                      <R.Icono size={16} /> {rol === 'tienda' ? 'Registrar mi tienda' : 'Quiero ser domiciliario'}
                    </BotonMx>
                  </div>
                )}
              </form>
            )}
    </Diseno>
  );
}
