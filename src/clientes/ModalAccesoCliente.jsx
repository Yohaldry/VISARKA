import React, { useState } from 'react';
import { X, Loader2, Lock, Mail, Phone, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { authCliente as auth } from '../components/firebase';
import FormularioDatosCliente, { claseInput } from './FormularioDatosCliente';
import ElegirPais from '../components/ubicacion/ElegirPais';
import { correoBienvenida } from '../components/correos';
import {
  LOGO_VISARKA, PERFIL_VACIO, camposFaltantes, camposFaltantesDe, normalizarTelefono,
  buscarClientePorTelefono, iniciarSesionCliente, registrarCliente, activarPanelCliente, guardarPerfilCliente, mensajeErrorAuth,
  recuperarContrasena, correoValido,
} from './cuentaCliente';

/*
  Ventana para que el cliente se identifique.
  modos: 'telefono' (ya soy cliente: lo reconocemos por su celular), 'entrar', 'registro',
  'completar' (ya tiene sesión pero le faltan datos de dirección).
*/
export default function ModalAccesoCliente(props) {
  if (!props.abierto) return null;
  return <Contenido key={props.modoInicial} {...props} />;
}

function Contenido({ onCerrar, onListo, onModo, enLinea = false, modoInicial = 'entrar', sinDireccion = false, perfilActual = null, titulo, telefonoInicial = '', encontradoInicial = null }) {
  const [modo, setModo] = useState(modoInicial);
  const [datos, setDatos] = useState(() => ({ ...PERFIL_VACIO, ...(perfilActual || {}), email: perfilActual?.email || auth.currentUser?.email || '' }));
  const [password, setPassword] = useState('');
  const [telefono, setTelefono] = useState(telefonoInicial);
  const [correoRecuperar, setCorreoRecuperar] = useState('');
  const [recuperacionEnviada, setRecuperacionEnviada] = useState(false);
  const [modoAntesRecuperar, setModoAntesRecuperar] = useState(modoInicial);
  const [encontrado, setEncontrado] = useState(encontradoInicial);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [mostrarErrores, setMostrarErrores] = useState(false);

  const ir = (m) => { setModo(m); setError(''); setMostrarErrores(false); if (m === 'entrar' || m === 'registro') onModo?.(m); };

  const abrirRecuperar = (correo = '') => {
    setModoAntesRecuperar(modo);
    setCorreoRecuperar(correo);
    setRecuperacionEnviada(false);
    ir('recuperar');
  };

  const enviarRecuperacion = (e) => {
    e.preventDefault();
    // Si llegó por su celular, el correo de la cuenta ya lo conocemos (no se muestra completo).
    const correo = modoAntesRecuperar === 'telefono' && encontrado?.acceso ? encontrado.acceso : correoRecuperar;
    if (!correoValido(correo)) return setError('Escribe el correo con el que te registraste.');
    ejecutar(async () => {
      try {
        await recuperarContrasena(correo);
      } catch (err) {
        // No revelamos si el correo existe o no.
        if (!String(err?.code || '').includes('user-not-found')) throw err;
      }
      setRecuperacionEnviada(true);
    });
  };

  const ocultarCorreo = (c = '') => {
    const [u, d] = String(c).split('@');
    if (!d) return '';
    return `${u.slice(0, 2)}${'•'.repeat(Math.max(2, Math.min(6, u.length - 2)))}@${d}`;
  };

  const ejecutar = async (fn) => {
    setCargando(true);
    setError('');
    try { await fn(); } catch (e) { console.error(e); setError(e.mensaje || mensajeErrorAuth(e)); } finally { setCargando(false); }
  };

  const buscarTelefono = (e) => {
    e.preventDefault();
    if (normalizarTelefono(telefono).length < 7) return setError('Escribe tu número de celular.');
    ejecutar(async () => {
      const c = await buscarClientePorTelefono(telefono);
      if (!c) {
        setDatos((d) => ({ ...d, telefono: normalizarTelefono(telefono) }));
        setEncontrado(false);
      } else {
        setEncontrado(c);
      }
    });
  };

  const entrarConTelefono = (e) => {
    e.preventDefault();
    if (!password) return setError('Escribe tu contraseña.');
    ejecutar(async () => {
      { const c = await iniciarSesionCliente(encontrado.acceso, password); await activarPanelCliente(c.user.uid).catch(() => {}); }
      onListo?.();
    });
  };

  const entrar = (e) => {
    e.preventDefault();
    if (!datos.email || !password) return setError('Escribe tu correo y contraseña.');
    ejecutar(async () => {
      { const c = await iniciarSesionCliente(datos.email, password); await activarPanelCliente(c.user.uid).catch(() => {}); }
      onListo?.();
    });
  };

  const registrar = (e) => {
    e.preventDefault();
    setMostrarErrores(true);
    // Quien entra para registrarse como barbero, barbería, domiciliario o tienda no necesita
    // aún la dirección del domicilio: se la pedimos cuando pida un servicio.
    const faltantes = sinDireccion && modo === 'registro' ? camposFaltantesDe(datos, ['nombre', 'apellido', 'telefono']) : camposFaltantes(datos);
    if (faltantes.length) return setError(`Completa: ${faltantes.map((c) => c.etiqueta).join(', ')}.`);
    if (modo === 'registro') {
      if (!auth.currentUser && !datos.pais) return setError('Elige tu país: lo confirmamos con el GPS de tu dispositivo.');
      if (!datos.email.trim()) return setError('Escribe tu correo.');
      if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    }
    ejecutar(async () => {
      const existente = await buscarClientePorTelefono(datos.telefono).catch(() => null);
      const uidActual = auth.currentUser?.uid;
      if (existente && existente.uid !== uidActual) {
        throw Object.assign(new Error('tel'), { mensaje: 'Ese celular ya está registrado. Entra con tu número.' });
      }
      if (modo === 'registro' && !uidActual) {
        await registrarCliente({ ...datos, password });
        correoBienvenida({ email: datos.email, nombre: datos.nombre, rol: 'cliente' });
      }
      else await guardarPerfilCliente(uidActual, datos);
      onListo?.();
    });
  };

  const titulos = {
    telefono: titulo || 'Confirma tu reserva',
    entrar: 'Inicia sesión',
    registro: 'Crea tu cuenta',
    completar: 'Completa tus datos',
    recuperar: 'Recupera tu contraseña',
  };
  const subtitulos = {
    telefono: 'Escribe tu celular y te reconocemos.',
    entrar: 'Entra con tu correo y contraseña.',
    registro: sinDireccion ? 'Es tu cuenta VISARKA: con ella entras a todos los paneles.' : 'Con estos datos tu profesional llega sin problema.',
    completar: 'Sin estos datos el profesional no puede llegar a tu domicilio.',
    recuperar: 'Te enviamos un enlace a tu correo para crear una nueva.',
  };

  const botonPrincipal = (texto) => (
    <button type="submit" disabled={cargando} className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
      {cargando && <Loader2 size={16} className="animate-spin" />} {texto}
    </button>
  );

  const tarjeta = (
      <div className={enLinea ? 'w-full bg-white rounded-3xl shadow-xl ring-1 ring-slate-200/70 overflow-hidden' : 'w-full max-w-md bg-white rounded-3xl shadow-2xl max-h-[92dvh] overflow-y-auto'}>
        <div className="bg-vk-intenso text-white px-5 pt-5 pb-6 relative overflow-hidden">
          <div className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2">
              {modo === 'recuperar' || ((modo === 'registro' || modo === 'entrar') && modoInicial === 'telefono') ? (
                <button type="button" onClick={() => ir(modo === 'recuperar' ? modoAntesRecuperar : 'telefono')} aria-label="Volver" className="vk-presion w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><ArrowLeft size={18} /></button>
              ) : (
                <span className="w-9 h-9 rounded-xl bg-white flex items-center justify-center p-1"><img src={LOGO_VISARKA} alt="" className="w-full h-full object-contain" /></span>
              )}
              <span className="text-xs font-extrabold tracking-widest">VISARKA</span>
            </div>
            {!enLinea && <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={18} /></button>}
          </div>
          <h2 className="relative text-xl font-black mt-4">{titulos[modo]}</h2>
          <p className="relative text-sm text-sky-100 mt-0.5">{subtitulos[modo]}</p>
        </div>

        <div className="p-5 space-y-4">
          {modo === 'telefono' && encontrado === null && (
            <form onSubmit={buscarTelefono} className="space-y-3">
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Phone size={13} className="text-blue-600" /> Tu celular</span>
                <input autoFocus={!enLinea} type="tel" inputMode="tel" autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="300 000 0000" className={claseInput + ' text-lg font-bold tracking-wide'} />
              </label>
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              {botonPrincipal('Continuar')}
              <div className="flex items-center justify-between text-sm pt-1">
                <button type="button" onClick={() => ir('entrar')} className="font-bold text-blue-700 cursor-pointer">Entrar con correo</button>
                <button type="button" onClick={() => ir('registro')} className="font-bold text-blue-700 cursor-pointer">Soy nuevo</button>
              </div>
            </form>
          )}

          {modo === 'telefono' && encontrado && (
            <form onSubmit={entrarConTelefono} className="space-y-3">
              <div className="vk-aparecer bg-vk-suave ring-1 ring-sky-200 rounded-2xl p-4 flex items-center gap-3">
                <span className="w-12 h-12 rounded-full bg-vk text-white text-lg font-black flex items-center justify-center shrink-0">{(encontrado.nombre || '?').charAt(0).toUpperCase()}</span>
                <div className="min-w-0">
                  <p className="font-black text-slate-900 truncate">¡Hola, {encontrado.nombre} {encontrado.inicialApellido ? `${encontrado.inicialApellido}.` : ''}!</p>
                  <p className="text-xs text-slate-600 truncate">{encontrado.direccionParcial || 'Cliente VISARKA'}</p>
                </div>
              </div>
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Lock size={13} className="text-blue-600" /> Tu contraseña para confirmar</span>
                <input autoFocus={!enLinea} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={claseInput} />
              </label>
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              {botonPrincipal('Entrar')}
              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={() => abrirRecuperar()} className="font-bold text-blue-700 cursor-pointer">¿Olvidaste tu contraseña?</button>
                <button type="button" onClick={() => { setEncontrado(null); setPassword(''); }} className="font-bold text-slate-500 cursor-pointer">No soy yo</button>
              </div>
            </form>
          )}

          {modo === 'telefono' && encontrado === false && (
            <div className="vk-aparecer space-y-3 text-center">
              <p className="text-sm text-slate-700">No encontramos una cuenta con <b>{normalizarTelefono(telefono)}</b>.</p>
              <button type="button" onClick={() => ir('registro')} className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Registrarme ahora</button>
              <button type="button" onClick={() => setEncontrado(null)} className="w-full text-sm font-bold text-slate-500 cursor-pointer">Probar otro número</button>
            </div>
          )}

          {modo === 'entrar' && (
            <form onSubmit={entrar} className="space-y-3">
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Mail size={13} className="text-blue-600" /> Correo</span>
                <input autoFocus={!enLinea} type="email" autoComplete="email" value={datos.email} onChange={(e) => setDatos({ ...datos, email: e.target.value })} className={claseInput} />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Lock size={13} className="text-blue-600" /> Contraseña</span>
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={claseInput} />
              </label>
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              {botonPrincipal('Entrar')}
              <button type="button" onClick={() => abrirRecuperar(datos.email)} className="w-full text-sm font-bold text-blue-700 cursor-pointer">¿Olvidaste tu contraseña?</button>
              <p className="text-center text-sm text-slate-600">¿No tienes cuenta? <button type="button" onClick={() => ir('registro')} className="font-bold text-blue-700 cursor-pointer">Regístrate</button></p>
            </form>
          )}

          {modo === 'recuperar' && (recuperacionEnviada ? (
            <div className="vk-aparecer text-center space-y-3 py-2">
              <span className="mx-auto w-14 h-14 rounded-full bg-emerald-50 ring-1 ring-emerald-200 text-emerald-600 flex items-center justify-center"><Mail size={24} /></span>
              <p className="font-black text-slate-900">Revisa tu correo</p>
              <p className="text-sm text-slate-600">
                Si {modoAntesRecuperar === 'telefono' && encontrado?.acceso ? <b>{ocultarCorreo(encontrado.acceso)}</b> : 'ese correo'} tiene una cuenta, te llegará un enlace para crear una contraseña nueva. Mira también en spam.
              </p>
              <button type="button" onClick={() => { setPassword(''); ir(modoAntesRecuperar); }} className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Volver a iniciar sesión</button>
            </div>
          ) : (
            <form onSubmit={enviarRecuperacion} className="space-y-3">
              {modoAntesRecuperar === 'telefono' && encontrado?.acceso ? (
                <p className="text-sm text-slate-700 bg-slate-50 ring-1 ring-slate-200 rounded-2xl p-3.5">
                  Enviaremos el enlace al correo de tu cuenta: <b>{ocultarCorreo(encontrado.acceso)}</b>
                </p>
              ) : (
                <label className="block">
                  <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Mail size={13} className="text-blue-600" /> Correo de tu cuenta</span>
                  <input autoFocus={!enLinea} type="email" autoComplete="email" value={correoRecuperar} onChange={(e) => setCorreoRecuperar(e.target.value)} placeholder="tucorreo@ejemplo.com" className={claseInput} />
                </label>
              )}
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              {botonPrincipal('Enviar enlace')}
            </form>
          ))}

          {(modo === 'registro' || modo === 'completar') && (
            <form onSubmit={registrar} className="space-y-4">
              <FormularioDatosCliente valores={datos} onCambiar={setDatos} mostrarErrores={mostrarErrores} emailBloqueado={modo === 'completar' && !!datos.email} conDireccion={!(sinDireccion && modo === 'registro')} />
              {modo === 'registro' && !auth.currentUser && (
                <ElegirPais valor={datos.pais || ''} confirmarCambio={false} titulo="¿En qué país estás?" onCambiar={(p) => { setError(''); setDatos((d) => ({ ...d, pais: p.id })); }} />
              )}
              {modo === 'registro' && !auth.currentUser && (
                <label className="block">
                  <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Lock size={13} className="text-blue-600" /> Crea una contraseña</span>
                  <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" className={claseInput} />
                </label>
              )}
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
              {botonPrincipal(modo === 'registro' ? 'Crear cuenta' : 'Guardar mis datos')}
              {modo === 'registro' && (
                <p className="text-center text-sm text-slate-600">¿Ya tienes cuenta? <button type="button" onClick={() => ir('entrar')} className="font-bold text-blue-700 cursor-pointer">Inicia sesión</button></p>
              )}
              <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1"><CheckCircle2 size={12} /> Tus datos solo los ve el profesional que te atiende.</p>
            </form>
          )}
        </div>
      </div>
  );

  if (enLinea) return tarjeta;
  return (
    <div
      className="vk-capa fixed inset-0 z-[80] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onCerrar?.()}
      role="dialog"
      aria-modal="true"
      aria-label={titulos[modo]}
    >
      {tarjeta}
    </div>
  );
}
