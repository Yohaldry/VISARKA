// Cuentas de clientes VISARKA: sesión, perfil (clientes/{uid}) e índice por teléfono.
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { authCliente as auth, dbCliente as db } from '../components/firebase';
import { paisDe, telefonoLocal } from '../components/ubicacion/moneda';

export const LOGO_VISARKA = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

// Datos que un profesional necesita para llegar al domicilio del cliente.
export const CAMPOS_OBLIGATORIOS = [
  { id: 'nombre', etiqueta: 'Nombre' },
  { id: 'apellido', etiqueta: 'Apellido' },
  { id: 'telefono', etiqueta: 'Teléfono' },
  { id: 'direccion', etiqueta: 'Dirección' },
  { id: 'zona', etiqueta: 'Barrio o localidad' },
  { id: 'torreApto', etiqueta: 'Torre / apto / casa' },
  { id: 'referencia', etiqueta: 'Punto de referencia' },
  { id: 'parqueadero', etiqueta: '¿Hay parqueadero?' },
];

// Solo los datos de la dirección del domicilio.
export const CAMPOS_DIRECCION = ['direccion', 'zona', 'torreApto', 'referencia', 'parqueadero'];

export const camposFaltantesDe = (perfil, ids) => CAMPOS_OBLIGATORIOS.filter((c) => ids.includes(c.id)).filter(({ id }) => {
  const v = perfil?.[id];
  if (id === 'telefono') return normalizarTelefono(v).length < 7;
  return !String(v ?? '').trim();
});

export const correoValido = (t = '') => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(t).trim());

// Envía el correo de recuperación; el enlace vuelve al login de VISARKA. Si el dominio de regreso no está
// autorizado en Firebase, se envía igual sin enlace de regreso.
export const recuperarContrasena = async (email, volver = '/acceso') => {
  const e = String(email).trim();
  // Primero, el correo con diseño VISARKA desde el servidor; si no está configurado, el de Firebase.
  try {
    const r = await fetch('/api/recuperar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, volver }) });
    if (r.ok) return;
  } catch { /* sin servidor: sigue con Firebase */ }
  try { await sendPasswordResetEmail(auth, e, { url: `${window.location.origin}${volver}` }); }
  catch (err) {
    if (String(err?.code || '').includes('continue-uri') || String(err?.code || '').includes('unauthorized')) await sendPasswordResetEmail(auth, e);
    else throw err;
  }
};

export const PERFIL_VACIO = {
  nombre: '', apellido: '', telefono: '', email: '',
  direccion: '', zona: '', torreApto: '', referencia: '', parqueadero: '',
};

// Celular local según el país del enlace o panel activo (quita su indicativo; en Venezuela también el 0).
export const normalizarTelefono = (t = '', pais) => telefonoLocal(t, pais);

export const camposFaltantes = (perfil) =>
  CAMPOS_OBLIGATORIOS.filter(({ id }) => {
    const v = perfil?.[id];
    if (id === 'telefono') return normalizarTelefono(v).length < 7;
    return !String(v ?? '').trim();
  });

export const perfilCompleto = (perfil) => !!perfil && camposFaltantes(perfil).length === 0;

export const porcentajePerfil = (perfil) =>
  Math.round(((CAMPOS_OBLIGATORIOS.length - camposFaltantes(perfil).length) / CAMPOS_OBLIGATORIOS.length) * 100);

export const nombreCompleto = (p) => [p?.nombre, p?.apellido].filter(Boolean).join(' ').trim();

// Datos del cliente que se copian en cada cita o solicitud.
export const datosClienteParaCita = (uid, p) => ({
  clienteId: uid,
  clienteNombre: nombreCompleto(p),
  nombreCliente: nombreCompleto(p),
  clienteTelefono: normalizarTelefono(p.telefono),
  telefono: normalizarTelefono(p.telefono),
  clienteEmail: p.email || '',
  email: p.email || '',
  direccion: p.direccion || '',
  zona: p.zona || '',
  torreApto: p.torreApto || '',
  referencia: p.referencia || '',
  parqueadero: p.parqueadero || '',
  parqueaderoMoto: p.parqueadero === 'si',
});

const enmascarar = (texto = '', visibles = 3) => {
  const t = String(texto).trim();
  if (t.length <= visibles) return t;
  return t.slice(0, visibles) + '•'.repeat(Math.min(8, t.length - visibles));
};

// Índice público (solo lectura por documento) para reconocer a un cliente por su teléfono.
// Guarda únicamente datos parciales; los completos se leen después de iniciar sesión.
const guardarIndiceTelefono = async (uid, perfil) => {
  const tel = normalizarTelefono(perfil.telefono);
  if (tel.length < 7) return;
  const correoCuenta = auth.currentUser?.email || '';
  if (correoCuenta) setDoc(doc(db, 'correosClientes', claveCorreoCuenta(correoCuenta)), { uid, telefono: tel, actualizadoEn: serverTimestamp() }).catch(() => {});
  await setDoc(doc(db, 'telefonosClientes', tel), {
    uid,
    acceso: perfil.email || '',
    nombre: perfil.nombre || '',
    inicialApellido: (perfil.apellido || '').trim().charAt(0),
    direccionParcial: enmascarar(perfil.direccion, 6),
    zona: perfil.zona || '',
    tieneDireccion: CAMPOS_DIRECCION.every((k) => String(perfil[k] ?? '').trim()),
    actualizadoEn: serverTimestamp(),
  });
};

// Índice por correo: id = el correo de la cuenta en minúsculas; solo apunta a su celular.
const claveCorreoCuenta = (email) => String(email || '').trim().toLowerCase().replace(/\//g, '');
export const buscarClientePorCorreo = async (email) => {
  const e = String(email || '').trim().toLowerCase();
  if (!e.includes('@')) return null;
  const snap = await getDoc(doc(db, 'correosClientes', claveCorreoCuenta(e)));
  if (!snap.exists() || !snap.data().telefono) return null;
  return buscarClientePorTelefono(snap.data().telefono);
};

export const buscarClientePorTelefono = async (telefono) => {
  const tel = normalizarTelefono(telefono);
  if (tel.length < 7) return null;
  const snap = await getDoc(doc(db, 'telefonosClientes', tel));
  return snap.exists() ? { telefono: tel, ...snap.data() } : null;
};

export const guardarPerfilCliente = async (uid, perfil) => {
  const limpio = Object.fromEntries(
    Object.keys(PERFIL_VACIO).map((k) => [k, String(perfil[k] ?? '').trim()])
  );
  limpio.telefono = normalizarTelefono(limpio.telefono);
  const anterior = await getDoc(doc(db, 'clientes', uid)).then((d) => normalizarTelefono(d.data()?.telefono)).catch(() => '');
  if (anterior && anterior !== limpio.telefono) {
    try { await deleteDoc(doc(db, 'telefonosClientes', anterior)); } catch { /* el índice anterior no era suyo */ }
  }
  await setDoc(doc(db, 'clientes', uid), { ...limpio, tipo: 'cliente', actualizadoEn: serverTimestamp() }, { merge: true });
  try { await guardarIndiceTelefono(uid, limpio); } catch (e) { console.warn('Índice de teléfono no guardado', e); }
  return limpio;
};

// rolOrigen: el panel por el que se registró. Solo quien se registra como cliente abre el
// panel de cliente; un profesional o establecimiento nuevo no lo tiene hasta que lo active.
export const registrarCliente = async ({ password, pais = '', rolOrigen = 'cliente', ...perfil }) => {
  const cred = await createUserWithEmailAndPassword(auth, perfil.email.trim(), password);
  const datosPais = pais ? { pais: paisDe(pais).id, moneda: paisDe(pais).moneda, paisVerificadoEn: serverTimestamp() } : {};
  const marca = rolOrigen === 'cliente' ? { panelCliente: true } : { origenRol: rolOrigen };
  await setDoc(doc(db, 'clientes', cred.user.uid), { creadoEn: serverTimestamp(), ...datosPais, ...marca }, { merge: true });
  return guardarPerfilCliente(cred.user.uid, perfil);
};

export const iniciarSesionCliente = (email, password) =>
  signInWithEmailAndPassword(auth, email.trim(), password);

export const cerrarSesionCliente = () => signOut(auth);

// Marca la cuenta como cliente: solo cuando la persona entra o se registra por el acceso de clientes.
export const activarPanelCliente = (uid) => setDoc(doc(db, 'clientes', uid), { panelCliente: true }, { merge: true });

export { esCuentaCliente } from './sesionRecordada';

export const mensajeErrorAuth = (err) => {
  const c = err?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Correo o contraseña incorrectos.';
  if (c.includes('email-already-in-use')) return 'Ese correo ya tiene una cuenta. Inicia sesión.';
  if (c.includes('weak-password')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (c.includes('invalid-email')) return 'El correo no es válido.';
  if (c.includes('too-many-requests')) return 'Demasiados intentos. Espera un momento.';
  if (c.includes('network')) return 'Sin conexión. Revisa tu internet.';
  if (c.includes('missing-email')) return 'Escribe tu correo.';
  return 'No se pudo completar. Intenta de nuevo.';
};

// Sesión del cliente: usuario de Auth + su documento clientes/{uid} en tiempo real.
export function useClienteSesion() {
  const [estado, setEstado] = useState({ usuario: auth.currentUser, perfil: null, cargando: true });

  useEffect(() => {
    let cerrarPerfil = () => {};
    const cerrarAuth = onAuthStateChanged(auth, (usuario) => {
      cerrarPerfil();
      if (!usuario) {
        setEstado({ usuario: null, perfil: null, cargando: false });
        return;
      }
      setEstado((e) => ({ ...e, usuario, cargando: true }));
      cerrarPerfil = onSnapshot(
        doc(db, 'clientes', usuario.uid),
        (snap) => {
          const perfil = snap.exists() ? { ...PERFIL_VACIO, ...snap.data() } : null;
          // Cuentas anteriores: crea una vez su índice por correo para que el link de reserva las reconozca.
          const tel = normalizarTelefono(perfil?.telefono);
          const marca = `vk-correo-idx-${usuario.uid}`;
          if (usuario.email && tel.length >= 7 && localStorage.getItem(marca) !== tel) {
            setDoc(doc(db, 'correosClientes', claveCorreoCuenta(usuario.email)), { uid: usuario.uid, telefono: tel, actualizadoEn: serverTimestamp() })
              .then(() => localStorage.setItem(marca, tel)).catch(() => {});
          }
          setEstado({ usuario, perfil, cargando: false });
        },
        () => setEstado({ usuario, perfil: null, cargando: false })
      );
    });
    return () => { cerrarAuth(); cerrarPerfil(); };
  }, []);

  return estado;
}
