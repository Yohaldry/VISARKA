import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { onAuthStateChanged, updateCurrentUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Phone, Store, User, AlertCircle, CheckCircle2, LogOut, Gift,
} from 'lucide-react';
import FondoAcceso from './FondoAcceso';
import { TEMAS_ACCESO } from './temasAcceso';
import { auth, authCliente, dbCliente } from '../components/firebase';
import {
  LOGO_VISARKA, activarPanelCliente, correoValido, iniciarSesionCliente, mensajeErrorAuth, normalizarTelefono, recuperarContrasena, registrarCliente,
} from '../clientes/cuentaCliente';
import { abrirPerfilRol } from '../clientes/solicitudesRol';
import { cerrarTodo, continuarConCuentaCliente } from '../clientes/pasarRol';
import ElegirPais from '../components/ubicacion/ElegirPais';
import { validarCodigoEmbajador, normalizarCodigo } from '../equipo/equipoVisarka';
import { correoBienvenida } from '../components/correos';
import './acceso.css';

const COLECCION = { establecimiento: 'establecimientos', barbero: 'profesionales' };
const VACIO = { nombreNegocio: '', nombre: '', apellido: '', telefono: '', email: '', password: '', pais: '', codigo: '' };

// Login y registro propios de cada panel: establecimiento, profesional o cliente.
export default function AccesoRol() {
  const { tipo } = useParams();
  const t = TEMAS_ACCESO[tipo];
  if (!t) return <Navigate to="/acceso" replace />;
  return <Pantalla key={tipo} t={t} />;
}

function Pantalla({ t }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [modo, setModo] = useState(params.get('modo') === 'registro' ? 'registro' : 'entrar');
  const [f, setF] = useState(() => ({ ...VACIO, codigo: normalizarCodigo(params.get('codigo') || '') }));
  const [ver, setVer] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [sacudir, setSacudir] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [exito, setExito] = useState(null);
  const [previa, setPrevia] = useState(undefined); // undefined = cargando, null = sin sesión
  const [crearPanel, setCrearPanel] = useState(null); // usuario sin panel de este rol
  const esNegocio = t.rol === 'establecimiento';
  const { Icono } = t;

  useEffect(() => {
    // Solo la sesión que ya estaba abierta al llegar; las que se abren aquí siguen su flujo.
    const fuera = onAuthStateChanged(authCliente, (u) => setPrevia((p) => (p === undefined ? (u || auth.currentUser || null) : p)));
    return fuera;
  }, []);

  const poner = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); if (errores[k]) setErrores((x) => ({ ...x, [k]: '' })); setError(''); };
  const cambiarModo = (m) => { setModo(m); setErrores({}); setError(''); setInfo(''); };
  const fallar = (msg, campos = {}) => { setError(msg); setErrores(campos); setSacudir((n) => n + 1); };

  const validar = () => {
    const e = {};
    if (modo === 'registro') {
      if (esNegocio && !f.nombreNegocio.trim()) e.nombreNegocio = 'Escribe el nombre de tu establecimiento.';
      if (!f.nombre.trim()) e.nombre = 'Escribe tu nombre.';
      if (!f.apellido.trim()) e.apellido = 'Escribe tu apellido.';
      if (normalizarTelefono(f.telefono).length < 7) e.telefono = 'Escribe un celular válido.';
      if (!f.pais) e.pais = 'Selecciona el país donde te ubicas.';
    }
    if (!correoValido(f.email)) e.email = 'Escribe un correo válido.';
    if (f.password.length < 6) e.password = 'La contraseña debe tener al menos 6 caracteres.';
    return e;
  };

  // Ya con la cuenta abierta: entra al panel del rol (o pide crearlo si aún no lo tiene).
  const entrarAlPanel = async (usuario, perfil = null) => {
    if (t.rol === 'cliente') {
      await activarPanelCliente(usuario.uid);
      const volver = params.get('volver') || '';
      return terminar(perfil ? '¡Cuenta creada!' : '¡Bienvenido!', volver.startsWith('/cliente') ? volver : '/cliente');
    }
    const ref = doc(dbCliente, COLECCION[t.rol], usuario.uid);
    const snap = await getDoc(ref);
    // Administradora de un local: entra directo al panel de ese local.
    if (!snap.exists() && t.rol === 'establecimiento' && !perfil) {
      const adm = await getDoc(doc(dbCliente, 'administradorasLocal', usuario.uid)).catch(() => null);
      if (adm?.exists()) {
        if (!authCliente.currentUser && usuario) await updateCurrentUser(authCliente, usuario);
        await continuarConCuentaCliente();
        return terminar('¡Bienvenida!', t.panel);
      }
    }
    if (!snap.exists()) {
      if (!perfil) {
        const cli = await getDoc(doc(dbCliente, 'clientes', usuario.uid)).then((d) => d.data() || {}).catch(() => ({}));
        setCrearPanel({ usuario, cli });
        return null;
      }
      try {
        await abrirPerfilRol(usuario, perfil, t.rol);
      } catch (err) {
        if (String(err?.code).includes('permission')) {
          throw Object.assign(new Error('vinculado'), { mensaje: esNegocio ? 'Estás vinculado como profesional a otra barbería. Desvincúlate desde tu panel profesional para abrir tu establecimiento.' : 'No pudimos crear tu panel. Intenta de nuevo.' });
        }
        throw err;
      }
    } else {
      const d = snap.data();
      if (d.inhabilitado && !d.inhabilitadoPorInactividad) {
        throw Object.assign(new Error('inhabilitado'), { mensaje: `Tu panel está inhabilitado${d.motivoInhabilitado ? `: ${d.motivoInhabilitado}` : '.'} Escríbele a soporte VISARKA.` });
      }
    }
    if (!authCliente.currentUser && usuario) await updateCurrentUser(authCliente, usuario);
    await continuarConCuentaCliente();
    return terminar(perfil ? '¡Registro exitoso!' : '¡Bienvenido!', t.panel);
  };

  const terminar = (titulo, ruta) => {
    setExito({ titulo, texto: ruta.startsWith('/cliente') ? 'Abriendo tu cuenta…' : `Abriendo tu panel de ${t.nombre.toLowerCase()}…` });
    setTimeout(() => navigate(ruta, { replace: true }), 1500);
    return true;
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (cargando) return;
    setInfo('');
    const errs = validar();
    if (Object.values(errs).some(Boolean)) return fallar(modo === 'registro' ? 'Revisa los campos marcados en rojo.' : 'Completa tu correo y contraseña.', errs);
    setCargando(true);
    setError('');
    try {
      if (modo === 'registro') {
        // Código de embajador (opcional): se valida antes de crear la cuenta.
        let embajador = null;
        if (t.rol !== 'cliente' && f.codigo.trim()) {
          embajador = await validarCodigoEmbajador(f.codigo);
          if (!embajador) { setCargando(false); return fallar('Ese código de embajador no existe o ya no está activo.', { codigo: 'Revisa el código o déjalo vacío.' }); }
        }
        const perfil = { nombre: f.nombre.trim(), apellido: f.apellido.trim(), telefono: f.telefono, email: f.email.trim(), pais: f.pais };
        await registrarCliente({ ...perfil, password: f.password, pais: f.pais, rolOrigen: t.rol });
        const r = await entrarAlPanel(authCliente.currentUser, { ...perfil, nombreNegocio: f.nombreNegocio.trim(), embajador });
        if (r !== null) correoBienvenida({ email: perfil.email, nombre: perfil.nombre, rol: t.rol, negocio: esNegocio ? f.nombreNegocio.trim() : '' });
      } else {
        const cred = await iniciarSesionCliente(f.email, f.password);
        await entrarAlPanel(cred.user);
      }
    } catch (err) {
      console.error(err);
      const c = String(err?.code || '');
      if (c.includes('email-already-in-use')) { cambiarModo('entrar'); fallar('Ese correo ya tiene cuenta. Inicia sesión con tu contraseña.', { password: ' ' }); }
      else if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) fallar('Correo o contraseña incorrectos.', { email: ' ', password: ' ' });
      else fallar(err.mensaje || mensajeErrorAuth(err));
    } finally {
      setCargando(false);
    }
  };

  const recuperar = async () => {
    if (!correoValido(f.email)) return fallar('Escribe tu correo para enviarte el enlace.', { email: 'Escribe el correo de tu cuenta.' });
    setCargando(true);
    try { await recuperarContrasena(f.email, window.location.pathname); } catch { /* no revelamos si existe */ }
    setCargando(false);
    setError('');
    setInfo('Si el correo tiene cuenta, te enviamos un enlace para crear una nueva contraseña.');
  };

  const continuarSesion = async () => {
    setCargando(true);
    try { await entrarAlPanel(previa); } catch (err) { fallar(err.mensaje || mensajeErrorAuth(err)); } finally { setCargando(false); }
  };
  const otraCuenta = async () => { await cerrarTodo(); setPrevia(null); };

  const confirmarCrearPanel = async () => {
    if (esNegocio && !f.nombreNegocio.trim()) return fallar('Escribe el nombre de tu establecimiento.', { nombreNegocio: 'Escribe el nombre de tu establecimiento.' });
    setCargando(true);
    try {
      const { usuario, cli } = crearPanel;
      await entrarAlPanel(usuario, { nombre: cli.nombre || '', apellido: cli.apellido || '', telefono: cli.telefono || '', pais: cli.pais || '', ciudad: cli.ciudad || '', nombreNegocio: f.nombreNegocio.trim() });
      correoBienvenida({ email: usuario.email, nombre: cli.nombre, rol: t.rol, negocio: esNegocio ? f.nombreNegocio.trim() : '' });
      setCrearPanel(null);
    } catch (err) { fallar(err.mensaje || mensajeErrorAuth(err)); } finally { setCargando(false); }
  };

  const gradiente = `linear-gradient(135deg, ${t.c1}, ${t.c2})`;
  const registro = modo === 'registro';

  return (
    <div className="relative min-h-dvh overflow-x-hidden text-slate-900 ac-abre" style={{ '--c1': t.c1, '--c2': t.c2 }}>
      <FondoAcceso colores={[t.c1, t.c2, t.c3]} particulas={14} />
      <div className="relative z-10 mx-auto max-w-6xl lg:px-6 lg:py-8 min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:items-center">
        {/* Portada del panel */}
        <section className="relative overflow-hidden text-white px-5 pt-5 pb-14 rounded-b-[2.25rem] lg:rounded-[2.25rem] lg:p-10 lg:min-h-[640px] lg:flex lg:flex-col shadow-[0_30px_60px_-30px_rgba(15,23,42,.6)]" style={{ background: gradiente }}>
          <span aria-hidden className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-white/15 blur-2xl ac-blob" />
          <span aria-hidden className="absolute -left-16 bottom-0 w-60 h-60 rounded-full blur-3xl ac-blob" style={{ background: t.c3, opacity: 0.35, animationDelay: '-6s' }} />
          <span aria-hidden className="absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
          <div className="relative flex items-center justify-between">
            <button type="button" onClick={() => navigate('/acceso')} className="vk-presion inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 ring-1 ring-white/25 backdrop-blur px-3.5 py-2 text-sm font-bold cursor-pointer"><ArrowLeft size={16} /> Otros paneles</button>
            <span className="w-10 h-10 rounded-2xl bg-white grid place-items-center overflow-hidden shadow-lg"><img src={LOGO_VISARKA} alt="VISARKA" className="w-[80%] h-[80%] object-contain" /></span>
          </div>
          <div className="relative mt-6 lg:mt-auto flex items-center gap-4 lg:block ac-lado">
            <span className="relative shrink-0 inline-block">
              <span className="absolute inset-0 rounded-[1.4rem] bg-white/40 ac-anillo" />
              <span className="ac-icono ac-brillo relative w-16 h-16 lg:w-20 lg:h-20 rounded-[1.4rem] bg-white/20 ring-1 ring-white/40 backdrop-blur grid place-items-center"><Icono size={32} strokeWidth={2.1} /></span>
            </span>
            <div className="min-w-0 lg:mt-6">
              <p className="text-[10px] lg:text-xs font-black tracking-[0.28em] text-white/80">{t.etiqueta.toUpperCase()}</p>
              <h1 className="mt-1 text-[1.65rem] leading-[1.08] lg:text-5xl font-black tracking-tight">{registro ? t.tituloRegistro : t.tituloEntrar}</h1>
              <p className="hidden sm:block mt-2 text-sm lg:text-lg text-white/85 max-w-md">{t.lema}</p>
            </div>
          </div>
          <ul className="relative hidden lg:grid grid-cols-2 gap-3 mt-10">
            {t.beneficios.map(({ Icono: I, texto }, n) => (
              <li key={texto} className="ac-entra flex items-center gap-2.5 rounded-2xl bg-white/12 ring-1 ring-white/20 backdrop-blur px-3.5 py-3 text-sm font-bold" style={{ animationDelay: `${0.25 + n * 0.1}s`, background: 'rgba(255,255,255,.12)' }}>
                <span className="w-9 h-9 rounded-xl bg-white/20 grid place-items-center shrink-0"><I size={17} /></span>{texto}
              </li>
            ))}
          </ul>
        </section>

        {/* Formulario */}
        <section className="relative px-4 -mt-9 pb-10 lg:mt-0 lg:px-0 lg:pb-0">
          <div key={sacudir} className={`ac-entra [animation-delay:.15s] mx-auto max-w-md rounded-[2rem] bg-white/90 backdrop-blur-xl ring-1 ring-white shadow-[0_30px_70px_-30px_rgba(15,23,42,.45)] p-5 sm:p-7 ${sacudir ? 'ac-sacudir' : ''}`}>
            {previa === undefined ? (
              <div className="py-16 grid place-items-center"><Loader2 className="animate-spin" style={{ color: t.c1 }} /></div>
            ) : crearPanel ? (
              <div className="ac-entra text-center">
                <span className="mx-auto w-14 h-14 rounded-2xl grid place-items-center text-white" style={{ background: gradiente }}><Icono size={26} /></span>
                <h2 className="mt-4 text-xl font-black">Tu cuenta aún no tiene panel de {t.nombre.toLowerCase()}</h2>
                <p className="mt-1 text-sm text-slate-500">Lo creamos ahora mismo con tu cuenta <b className="text-slate-700">{crearPanel.usuario.email}</b>.</p>
                {esNegocio && <div className="mt-4 text-left"><Campo id="ac-negocio" etiqueta="Nombre del establecimiento" Icono={Store} valor={f.nombreNegocio} onChange={poner('nombreNegocio')} error={errores.nombreNegocio} placeholder="Ej. Barbería Lords" /></div>}
                <Mensajes error={error} info={info} />
                <BotonTema gradiente={gradiente} c1={t.c1} cargando={cargando} onClick={confirmarCrearPanel} texto={`Crear mi panel de ${t.nombre.toLowerCase()}`} />
                <button type="button" onClick={() => { setCrearPanel(null); otraCuenta(); }} className="mt-3 text-sm font-bold text-slate-500 hover:text-slate-800 cursor-pointer">Usar otra cuenta</button>
              </div>
            ) : previa ? (
              <div className="ac-entra text-center">
                <span className="mx-auto w-14 h-14 rounded-2xl grid place-items-center text-white" style={{ background: gradiente }}><CheckCircle2 size={26} /></span>
                <h2 className="mt-4 text-xl font-black">Ya tienes una sesión abierta</h2>
                <p className="mt-1 text-sm text-slate-500 break-all">{previa.email}</p>
                <Mensajes error={error} info={info} />
                <BotonTema gradiente={gradiente} c1={t.c1} cargando={cargando} onClick={continuarSesion} texto={`Entrar como ${t.nombre.toLowerCase()}`} />
                <button type="button" onClick={otraCuenta} className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 cursor-pointer"><LogOut size={15} /> Usar otra cuenta</button>
              </div>
            ) : (
              <>
                <div className="relative grid grid-cols-2 rounded-2xl bg-slate-100 p-1" role="tablist">
                  <span aria-hidden className="ac-tab absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-xl shadow-md" style={{ background: gradiente, transform: registro ? 'translateX(100%)' : 'none' }} />
                  {[['entrar', 'Iniciar sesión'], ['registro', 'Crear cuenta']].map(([id, txt]) => (
                    <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={() => cambiarModo(id)} className={`relative z-10 py-2.5 text-sm font-extrabold rounded-xl transition-colors cursor-pointer ${modo === id ? 'text-white' : 'text-slate-500'}`}>{txt}</button>
                  ))}
                </div>
                <p className="mt-4 text-sm text-slate-500">{registro ? `Registro de ${t.nombre.toLowerCase()} · ${t.para.toLowerCase()}.` : `Entra a tu panel de ${t.nombre.toLowerCase()} con tu correo y contraseña.`}</p>

                <form onSubmit={enviar} noValidate className="mt-4 space-y-3">
                  <div key={modo} className="space-y-3 ac-entra">
                    {registro && esNegocio && <Campo id="ac-negocio" etiqueta="Nombre del establecimiento" Icono={Store} valor={f.nombreNegocio} onChange={poner('nombreNegocio')} error={errores.nombreNegocio} placeholder="Ej. Barbería Lords" />}
                    {registro && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <Campo id="ac-nombre" etiqueta={esNegocio ? 'Tu nombre' : 'Nombre'} Icono={User} valor={f.nombre} onChange={poner('nombre')} error={errores.nombre} placeholder="Nombre" autoComplete="given-name" />
                        <Campo id="ac-apellido" etiqueta="Apellido" valor={f.apellido} onChange={poner('apellido')} error={errores.apellido} placeholder="Apellido" autoComplete="family-name" />
                      </div>
                    )}
                    {registro && <Campo id="ac-tel" etiqueta={esNegocio ? 'WhatsApp del negocio' : 'Celular'} Icono={Phone} tipo="tel" valor={f.telefono} onChange={poner('telefono')} error={errores.telefono} placeholder="300 123 4567" autoComplete="tel" inputMode="tel" />}
                    <Campo id="ac-email" etiqueta="Correo" Icono={Mail} tipo="email" valor={f.email} onChange={poner('email')} error={errores.email} placeholder="tucorreo@ejemplo.com" autoComplete="email" />
                    <Campo id="ac-pass" etiqueta="Contraseña" Icono={Lock} tipo={ver ? 'text' : 'password'} valor={f.password} onChange={poner('password')} error={errores.password} placeholder={registro ? 'Mínimo 6 caracteres' : 'Tu contraseña'} autoComplete={registro ? 'new-password' : 'current-password'}
                      extra={<button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">{ver ? <EyeOff size={17} /> : <Eye size={17} />}</button>} />
                    {registro && (
                      <div className={`rounded-2xl p-1 ${errores.pais ? 'ring-2 ring-rose-400 bg-rose-50' : ''}`}>
                        <ElegirPais valor={f.pais} onCambiar={(p) => { setF((x) => ({ ...x, pais: p })); setErrores((x) => ({ ...x, pais: '' })); setError(''); }} confirmarCambio={false} titulo="País donde te ubicas" compacto />
                        {errores.pais && <p className="mt-1 px-1 text-[12px] font-bold text-rose-600">{errores.pais}</p>}
                      </div>
                    )}
                    {registro && t.rol !== 'cliente' && (
                      <Campo id="ac-codigo" etiqueta="Código de embajador · 1 año gratis (opcional)" Icono={Gift} valor={f.codigo} onChange={(e) => { setF((x) => ({ ...x, codigo: normalizarCodigo(e.target.value) })); setErrores((x) => ({ ...x, codigo: '' })); }} error={errores.codigo} placeholder="Ej. AN7K4" autoComplete="off" />
                    )}
                  </div>
                  {!registro && <button type="button" onClick={recuperar} className="text-[13px] font-bold cursor-pointer" style={{ color: t.c2 }}>¿Olvidaste tu contraseña?</button>}
                  <Mensajes error={error} info={info} />
                  <BotonTema gradiente={gradiente} c1={t.c1} cargando={cargando} tipo="submit" texto={registro ? 'Crear mi cuenta' : 'Entrar'} />
                </form>
                <p className="mt-4 text-center text-sm text-slate-500">
                  {registro ? '¿Ya tienes cuenta? ' : '¿Eres nuevo en VISARKA? '}
                  <button type="button" onClick={() => cambiarModo(registro ? 'entrar' : 'registro')} className="font-extrabold cursor-pointer" style={{ color: t.c2 }}>{registro ? 'Inicia sesión' : 'Crea tu cuenta'}</button>
                </p>
              </>
            )}
          </div>
          <p className="mt-4 text-center text-[11px] text-slate-400">Una sola cuenta VISARKA para todos tus paneles.</p>
        </section>
      </div>

      {exito && <Exito t={t} {...exito} />}
    </div>
  );
}

function Campo({ id, etiqueta, Icono, tipo = 'text', valor, onChange, error, placeholder, autoComplete, inputMode, extra }) {
  return (
    <div>
      <label htmlFor={id} className="block mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{etiqueta}</label>
      <div className={`ac-campo flex items-center gap-2 rounded-2xl bg-slate-50 ring-1 ring-slate-200 px-3.5 ${error ? 'ac-error' : ''}`}>
        {Icono && <Icono size={17} className={error ? 'text-rose-500' : 'text-slate-400'} />}
        <input id={id} type={tipo} value={valor} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} aria-invalid={!!error}
          className="min-w-0 flex-1 bg-transparent py-3 text-[16px] sm:text-[15px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none" />
        {extra}
      </div>
      {error && error.trim() && <p className="mt-1 text-[12px] font-bold text-rose-600 flex items-center gap-1"><AlertCircle size={13} /> {error}</p>}
    </div>
  );
}

function Mensajes({ error, info }) {
  if (error) return <p role="alert" className="ac-entra mt-3 rounded-2xl bg-rose-50 ring-1 ring-rose-200 px-3.5 py-2.5 text-sm font-bold text-rose-700 flex items-start gap-2"><AlertCircle size={17} className="shrink-0 mt-px" /> {error}</p>;
  if (info) return <p role="status" className="ac-entra mt-3 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 px-3.5 py-2.5 text-sm font-bold text-emerald-700 flex items-start gap-2"><CheckCircle2 size={17} className="shrink-0 mt-px" /> {info}</p>;
  return null;
}

function BotonTema({ gradiente, c1, cargando, texto, tipo = 'button', onClick }) {
  return (
    <button type={tipo} onClick={onClick} disabled={cargando} className="ac-brillo vk-presion group mt-4 w-full rounded-2xl py-3.5 text-white font-black text-[15px] inline-flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer" style={{ background: gradiente, boxShadow: `0 16px 34px -14px ${c1}` }}>
      {cargando ? <Loader2 size={18} className="animate-spin" /> : null}
      {cargando ? 'Un momento…' : texto}
      {!cargando && <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />}
    </button>
  );
}

function Exito({ t, titulo, texto }) {
  const colores = [t.c1, t.c2, t.c3, '#fbbf24', '#f472b6'];
  return (
    <div className="ac-exito-fondo fixed inset-0 z-[150] grid place-items-center bg-white/80 backdrop-blur-md" role="status" aria-live="polite">
      <div className="relative grid place-items-center">
        <span className="absolute w-28 h-28 rounded-full ac-onda" style={{ background: t.c1, opacity: 0.4 }} />
        <span className="absolute w-28 h-28 rounded-full ac-onda [animation-delay:.4s]" style={{ background: t.c2, opacity: 0.3 }} />
        {Array.from({ length: 14 }).map((_, i) => (
          <i key={i} className="ac-chispa absolute w-2.5 h-2.5 rounded-full" style={{ '--a': `${i * (360 / 14)}deg`, background: colores[i % colores.length] }} />
        ))}
        <span className="ac-exito-circulo relative w-28 h-28 rounded-full grid place-items-center shadow-2xl" style={{ background: `linear-gradient(135deg, ${t.c1}, ${t.c2})`, boxShadow: `0 20px 50px -12px ${t.c1}` }}>
          <svg viewBox="0 0 24 24" className="w-14 h-14" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="ac-trazo" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <div className="absolute top-full mt-6 text-center whitespace-nowrap ac-sube-texto">
          <p className="text-2xl font-black text-slate-900">{titulo}</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">{texto}</p>
        </div>
      </div>
    </div>
  );
}
