import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Store, Bike, LayoutDashboard, Eye, EyeOff, ArrowLeft, ArrowRight, Mail, Lock, CheckCircle2, LocateFixed,
  ShieldCheck, Camera, Loader2, Sparkles, BadgeCheck,
} from 'lucide-react';
import { auth, db } from '../components/firebase';
import { LogoMx, Campo, claseCampo, BotonMx } from './ui';
import EscanerDocumento from './EscanerDocumento';
import {
  CIUDADES, coordsZona, CATEGORIAS_TIENDA, TIPOS_DOC, VEHICULOS, comprimirImagen, conLimite, esCorreoAdminMx, nombreDesdeDocumento, soloDigitos,
} from './mx';
import useSesionMx, { guardarRolPreferido } from './useSesionMx';

const ROLES = {
  tienda: { Icono: Store, txt: 'Tienda', titulo: 'Tú vendes, nosotros entregamos', texto: 'Crea envíos en segundos, sigue cada pedido en vivo y comparte el seguimiento con tus clientes.', puntos: ['Tarifa clara antes de enviar', 'Cobro contraentrega', 'Historial y reportes'] },
  domiciliario: { Icono: Bike, txt: 'Domiciliario', titulo: 'Conéctate y genera ingresos', texto: 'Recibe pedidos cerca de ti, arma rutas de hasta 3 entregas y ve tus ganancias del día.', puntos: ['Tú eliges tu horario', 'Pedidos cerca de ti', 'Ganancias claras por pedido'] },
  admin: { Icono: LayoutDashboard, txt: 'Panel VISARKA', titulo: 'Centro de control', texto: 'Aprueba pedidos, despacha a los domiciliarios más cercanos y gestiona tiendas y domiciliarios.', puntos: ['Pedidos en tiempo real', 'Habilitar e inhabilitar cuentas', 'Mapa de la operación'] },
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
const vacioDomi = { nombre: '', telefono: '', ciudad: 'Bogotá D.C.', zona: 'Chapinero', foto: '', tipoDoc: 'CC', documento: '', nacimiento: '', vehiculo: 'moto', placa: '', marca: '', soatVence: '', licencia: '', acepta: false };

function PanelMarca({ rol }) {
  const r = ROLES[rol];
  return (
    <div className="hidden lg:flex relative flex-col justify-between bg-mx-noche text-white p-10 xl:p-14 overflow-hidden">
      <div className="absolute inset-0 mx-rejilla pointer-events-none [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_80%)]" />
      <svg className="absolute right-[-60px] bottom-[-40px] w-[520px] opacity-80 pointer-events-none" viewBox="0 0 400 300" fill="none" aria-hidden="true">
        <path className="mx-ruta" d="M20 280 C 140 280, 100 140, 210 160 S 330 60, 390 30" stroke="url(#gA)" strokeWidth="3" strokeLinecap="round" />
        <circle r="9" fill="#ff4d2e" stroke="white" strokeWidth="3"><animateMotion dur="6s" repeatCount="indefinite" path="M20 280 C 140 280, 100 140, 210 160 S 330 60, 390 30" /></circle>
        <defs><linearGradient id="gA" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#ff8a00" /><stop offset="1" stopColor="#e11d74" /></linearGradient></defs>
      </svg>
      <Link to="/mensajeria" className="relative"><LogoMx claro /></Link>
      <div key={rol} className="relative max-w-md mx-lado">
        <span className="inline-flex items-center gap-2 bg-white/10 ring-1 ring-white/15 text-xs font-bold px-3 py-1.5 rounded-full"><r.Icono size={14} className="text-orange-300" /> {r.txt}</span>
        <h2 className="text-4xl xl:text-5xl font-black leading-[1.05] tracking-tight mt-4">{r.titulo}</h2>
        <p className="text-white/65 mt-3 text-lg">{r.texto}</p>
        <ul className="mt-6 space-y-2.5">
          {r.puntos.map((p) => <li key={p} className="flex items-center gap-2.5 text-white/85"><CheckCircle2 size={18} className="text-orange-400" /> {p}</li>)}
        </ul>
      </div>
      <p className="relative text-xs text-white/40">© {new Date().getFullYear()} VISARKA · Mensajería Express · Colombia</p>
    </div>
  );
}

function Progreso({ pasos, actual }) {
  return (
    <div className="flex items-center gap-1.5 mb-5" aria-label={`Paso ${actual + 1} de ${pasos.length}`}>
      {pasos.map((p, i) => (
        <div key={p} className="flex-1">
          <div className={`h-1.5 rounded-full transition-all duration-500 ${i <= actual ? 'bg-mx' : 'bg-slate-200'}`} />
          <p className={`text-[10px] font-bold mt-1.5 truncate ${i === actual ? 'text-slate-900' : 'text-slate-400'}`}>{p}</p>
        </div>
      ))}
    </div>
  );
}

function SelectorZona({ ciudad, zona, onCiudad, onZona }) {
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

export default function AccesoMensajeria() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const sesion = useSesionMx();
  const rol = ROLES[params.get('rol')] ? params.get('rol') : 'tienda';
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
  const [ubicando, setUbicando] = useState(false);

  const usuario = sesion.user;
  const pasos = PASOS_REGISTRO[rol] || [];
  // Con sesión iniciada, el paso "Cuenta" se salta.
  const primerPaso = usuario ? 1 : 0;

  useEffect(() => { setError(''); setInfo(''); }, [rol, modo]);
  useEffect(() => { if (modo === 'registro') setPaso((p) => Math.max(p, primerPaso)); }, [modo, primerPaso]);

  const cambiarRol = (r) => {
    const n = new URLSearchParams(params);
    n.set('rol', r);
    n.delete('modo');
    setParams(n, { replace: true });
    if (r === 'admin') setModo('ingresar');
    setPaso(0);
  };

  const yaTienePerfil = useMemo(() => {
    if (!usuario) return false;
    if (rol === 'admin') return sesion.esAdmin;
    return !!sesion[rol];
  }, [usuario, rol, sesion]);

  const entrarAlPanel = (r = rol) => {
    guardarRolPreferido(r);
    navigate('/mensajeria/panel');
  };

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
      await sendPasswordResetEmail(auth, email.trim());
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
        if (d.vehiculo !== 'bicicleta' && d.placa.trim().length < 5) return 'Escribe la placa del vehículo.';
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
      await conLimite(setDoc(doc(db, 'mxDocumentos', `${u.uid}_${rol}`), { uid: u.uid, rol, frente: docFotos.frente, reverso: docFotos.reverso, subidoEn: ahora }), 45);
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
          vehiculo: d.vehiculo, placa: d.placa.trim().toUpperCase(), marca: d.marca.trim(), soatVence: d.soatVence, licencia: d.licencia.trim(),
          email: u.email, estado: 'pendiente', enLinea: false, pos: null, creadoEn: ahora, actualizadoEn: ahora,
        }), 30);
      }
      entrarAlPanel(rol);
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
            <SelectorZona ciudad={t.ciudad} zona={t.zona} onCiudad={(c) => setT((x) => ({ ...x, ciudad: c }))} onZona={(z) => setT((x) => ({ ...x, zona: z }))} />
            <Campo etiqueta="Dirección de recogida"><input value={t.direccion} onChange={(e) => setT({ ...t, direccion: e.target.value })} placeholder="Calle 72 # 10-34, local 2" className={claseCampo} /></Campo>
            <Campo etiqueta="Indicaciones (opcional)"><input value={t.indicaciones} onChange={(e) => setT({ ...t, indicaciones: e.target.value })} placeholder="Frente al parque, timbre azul" className={claseCampo} /></Campo>
            <button type="button" onClick={usarUbicacion} className={`vk-presion w-full flex items-center gap-3 rounded-xl px-3.5 py-3 text-left ring-1 cursor-pointer ${t.coords ? 'bg-emerald-50 ring-emerald-200' : 'bg-orange-50 ring-orange-200'}`}>
              <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${t.coords ? 'bg-emerald-600' : 'bg-mx'} text-white`}>{ubicando ? <Loader2 size={17} className="animate-spin" /> : t.coords ? <CheckCircle2 size={17} /> : <LocateFixed size={17} />}</span>
              <span className="text-xs"><b className="block text-sm text-slate-900">{t.coords ? 'Ubicación exacta guardada' : 'Usar mi ubicación actual'}</b><span className="text-slate-500">{t.coords ? 'Los domiciliarios llegarán al punto exacto.' : 'Hazlo desde la tienda: así enviamos al domiciliario más cercano.'}</span></span>
            </button>
          </div>
        );
      }
      if (paso === 2) {
        return (
          <div className="space-y-3.5">
            <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 flex gap-2"><ShieldCheck size={16} className="text-orange-600 shrink-0" /> Verificamos la identidad del representante legal o dueño. Tus documentos solo los ve el equipo de VISARKA.</div>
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
            <input type="checkbox" checked={t.acepta} onChange={(e) => setT({ ...t, acepta: e.target.checked })} className="mt-0.5 w-4 h-4 accent-orange-600" />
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
          <SelectorZona ciudad={d.ciudad} zona={d.zona} onCiudad={(c) => setD((x) => ({ ...x, ciudad: c }))} onZona={(z) => setD((x) => ({ ...x, zona: z }))} />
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
        {d.vehiculo !== 'bicicleta' && (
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
          <input type="checkbox" checked={d.acepta} onChange={(e) => setD({ ...d, acepta: e.target.checked })} className="mt-0.5 w-4 h-4 accent-orange-600" />
          Acepto los términos para domiciliarios y autorizo a VISARKA a verificar mis documentos y antecedentes.
        </label>
      </div>
    );
  };

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.05fr_1fr] bg-white">
      <PanelMarca rol={rol} />

      <div className="flex flex-col min-h-dvh">
        {/* Cabecera en teléfono */}
        <div className="lg:hidden bg-mx-noche text-white px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16 relative overflow-hidden">
          <div className="absolute inset-0 mx-rejilla opacity-60 pointer-events-none" />
          <div className="relative flex items-center justify-between">
            <Link to="/mensajeria"><LogoMx claro /></Link>
            <Link to="/mensajeria" aria-label="Volver" className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><ArrowLeft size={17} /></Link>
          </div>
          <div key={rol} className="relative mt-6 mx-lado">
            <h1 className="text-[1.7rem] font-black leading-tight">{R.titulo}</h1>
            <p className="text-sm text-white/65 mt-1">{R.texto}</p>
          </div>
        </div>

        <div className="flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 -mt-10 lg:mt-0 pb-10 lg:py-10 relative">
          <div className="w-full max-w-md bg-white rounded-3xl lg:rounded-none shadow-2xl shadow-slate-900/10 lg:shadow-none ring-1 ring-slate-200/70 lg:ring-0 p-5 sm:p-7 lg:p-0">
            <Link to="/mensajeria" className="hidden lg:inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-900 mb-8"><ArrowLeft size={16} /> Volver</Link>

            {/* Selector de perfil */}
            <div role="tablist" aria-label="Tipo de cuenta" className="grid grid-cols-3 bg-slate-100 p-1 rounded-2xl mb-6 relative">
              {Object.entries(ROLES).map(([k, v]) => (
                <button key={k} type="button" role="tab" aria-selected={rol === k} onClick={() => cambiarRol(k)}
                  className={`relative z-10 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all duration-300 cursor-pointer ${rol === k ? 'bg-white text-slate-950 shadow-md' : 'text-slate-500 hover:text-slate-800'}`}>
                  <v.Icono size={16} className={rol === k ? 'text-orange-600' : ''} /> {k === 'admin' ? 'VISARKA' : v.txt}
                </button>
              ))}
            </div>

            {usuario && yaTienePerfil && modo !== 'registro' ? (
              <div className="text-center mx-entrar">
                <span className="w-14 h-14 rounded-2xl bg-mx text-white flex items-center justify-center mx-auto"><BadgeCheck size={26} /></span>
                <p className="font-black text-xl mt-3">Ya iniciaste sesión</p>
                <p className="text-sm text-slate-500 mt-1">{usuario.email}</p>
                <BotonMx className="w-full mt-5 py-3.5" onClick={() => entrarAlPanel(rol)}>Ir a mi panel de {R.txt.toLowerCase()} <ArrowRight size={16} /></BotonMx>
                <button type="button" onClick={() => signOut(auth)} className="text-sm font-bold text-slate-500 mt-4 hover:text-slate-900 cursor-pointer">Usar otra cuenta</button>
              </div>
            ) : modo === 'recuperar' ? (
              <form onSubmit={recuperar} className="space-y-4 mx-entrar" key="rec">
                <div><h2 className="text-2xl font-black">Recupera tu acceso</h2><p className="text-sm text-slate-500 mt-1">Te enviamos un enlace para crear una nueva contraseña.</p></div>
                <Campo etiqueta="Correo electrónico"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={claseCampo} /></Campo>
                {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
                {info && <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2.5 font-semibold">{info}</p>}
                <BotonMx type="submit" cargando={cargando} className="w-full py-3.5">Enviar enlace</BotonMx>
                <button type="button" onClick={() => setModo('ingresar')} className="w-full text-sm font-bold text-slate-500 hover:text-slate-900 cursor-pointer">Volver a ingresar</button>
              </form>
            ) : modo === 'registro' && rol !== 'admin' ? (
              <div className="mx-entrar" key={`reg-${rol}`}>
                <h2 className="text-2xl font-black">{rol === 'tienda' ? 'Registra tu tienda' : 'Regístrate como domiciliario'}</h2>
                <p className="text-sm text-slate-500 mt-1 mb-5">{usuario ? `Con la cuenta ${usuario.email}` : 'Tardas menos de 3 minutos.'}</p>
                <Progreso pasos={pasos} actual={paso} />
                {info && <p className="text-xs text-sky-800 bg-sky-50 rounded-xl px-3 py-2.5 font-semibold mb-3">{info}</p>}
                <div key={paso} className="mx-lado">{pasoRegistro()}</div>
                {error && <p role="alert" className="text-sm text-rose-600 font-semibold mt-3">{error}</p>}
                <div className="flex gap-2 mt-5">
                  {paso > primerPaso && <BotonMx variante="claro" onClick={() => { setError(''); setPaso(paso - 1); }}><ArrowLeft size={16} /></BotonMx>}
                  <BotonMx className="flex-1 py-3.5" cargando={cargando} onClick={siguiente}>
                    {paso === pasos.length - 1 ? <><Sparkles size={16} /> Enviar registro</> : <>Continuar <ArrowRight size={16} /></>}
                  </BotonMx>
                </div>
                {!usuario && <p className="text-sm text-center text-slate-500 mt-5">¿Ya tienes cuenta? <button type="button" onClick={() => setModo('ingresar')} className="font-extrabold text-orange-600 cursor-pointer">Ingresa</button></p>}
              </div>
            ) : (
              <form onSubmit={ingresar} className="space-y-4 mx-entrar" key={`in-${rol}`}>
                <div>
                  <h2 className="text-2xl font-black">{rol === 'admin' ? 'Panel VISARKA' : 'Bienvenido de nuevo'}</h2>
                  <p className="text-sm text-slate-500 mt-1">{rol === 'admin' ? 'Acceso exclusivo del equipo de operaciones.' : `Ingresa a tu cuenta de ${R.txt.toLowerCase()}.`}</p>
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
                <div className="flex justify-end -mt-1"><button type="button" onClick={() => setModo('recuperar')} className="text-xs font-bold text-orange-600 hover:text-orange-700 cursor-pointer">¿Olvidaste tu contraseña?</button></div>
                {error && <p role="alert" className="text-sm text-rose-600 font-semibold">{error}</p>}
                <BotonMx type="submit" cargando={cargando} variante={rol === 'admin' ? 'oscuro' : 'primario'} className="w-full py-3.5">Ingresar <ArrowRight size={16} /></BotonMx>
                {rol !== 'admin' && (
                  <div className="pt-2">
                    <div className="flex items-center gap-3 text-[11px] font-bold text-slate-400"><span className="h-px flex-1 bg-slate-200" /> ¿ERES NUEVO? <span className="h-px flex-1 bg-slate-200" /></div>
                    <BotonMx variante="claro" className="w-full mt-3 py-3.5" onClick={() => { setModo('registro'); setPaso(usuario ? 1 : 0); }}>
                      <R.Icono size={16} /> {rol === 'tienda' ? 'Registrar mi tienda' : 'Quiero ser domiciliario'}
                    </BotonMx>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
