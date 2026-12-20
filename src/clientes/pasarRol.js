// Una sola puerta de entrada: todos entran con su cuenta de cliente y desde su panel pasan
// al panel de barbero, barbería, domiciliario o tienda con la misma sesión, si VISARKA ya
// aprobó ese rol. La cuenta (correo y contraseña) es la misma en todo VISARKA.
import { signOut, updateCurrentUser } from 'firebase/auth';
import { auth, authCliente } from '../components/firebase';
import { guardarRolPreferido } from '../mensajeria/useSesionMx';
import { olvidarCliente } from './sesionRecordada';

export const ROLES_VISARKA = [
  { id: 'barbero', nombre: 'profesional', titulo: 'Pasar a profesional', para: 'Para barberos', visible: true, texto: 'Agenda, domicilios y tus finanzas', panel: '/panelprofesionales' },
  { id: 'establecimiento', nombre: 'establecimiento', titulo: 'Pasar a establecimiento', para: 'Para barberías', visible: true, texto: 'El panel de tu barbería y tu equipo', panel: '/panelestablecimientos' },
  { id: 'domiciliario', nombre: 'domiciliario', titulo: 'Pasar a domiciliario', texto: 'Recibe pedidos de Mensajería Express', panel: '/mensajeria/panel', registro: '/mensajeria/domiciliarios' },
  { id: 'tienda', nombre: 'tienda', titulo: 'Pasar a tienda', texto: 'Envía tus pedidos con domiciliarios', panel: '/mensajeria/panel', registro: '/mensajeria/tiendas' },
];
// Por ahora, desde la cuenta de cliente solo se pasa a profesional o a establecimiento.
export const ROLES_VISIBLES = ROLES_VISARKA.filter((r) => r.visible);

export const rolPorId = (id) => ROLES_VISARKA.find((r) => r.id === id) || null;

// El único inicio de sesión de la web es el del cliente; "destino" dice a qué rol pasar.
// Profesional y establecimiento tienen su propio login (/acceso/…); sin destino se pregunta
// a qué panel entrar. Pedir un servicio o Mensajería siguen con el acceso del cliente.
const RUTA_ACCESO_ROL = { establecimiento: 'establecimiento', barbero: 'profesional' };
export const accesoCliente = (destino, registro = false) => {
  if (!destino) return `/acceso${registro ? '?modo=registro' : ''}`;
  if (RUTA_ACCESO_ROL[destino]) return `/acceso/${RUTA_ACCESO_ROL[destino]}${registro ? '?modo=registro' : ''}`;
  if (destino === 'inmediato' || destino === 'anticipacion') return `/cliente?acceso=${registro ? 'registro' : 'entrar'}&pedir=${destino}`;
  return `/cliente?acceso=${registro ? 'registro' : 'entrar'}&destino=${destino}`;
};

// Abre en los paneles la misma cuenta con la que el cliente ya entró.
export async function continuarConCuentaCliente() {
  const u = authCliente.currentUser;
  if (!u) throw Object.assign(new Error('sin-sesion-cliente'), { code: 'sin-sesion-cliente' });
  if (auth.currentUser?.uid !== u.uid) await updateCurrentUser(auth, u);
  return auth.currentUser;
}

// Pasa al panel de un rol aprobado: devuelve la ruta a la que hay que ir.
export async function entrarAlRol(id) {
  const r = rolPorId(id);
  await continuarConCuentaCliente();
  if (id === 'tienda' || id === 'domiciliario') guardarRolPreferido(id);
  return r.panel;
}

// Ruta del registro de Mensajería (tienda o domiciliario) con la sesión del cliente.
export async function irARegistroMx(id) {
  await continuarConCuentaCliente();
  return `${rolPorId(id).registro}?modo=registro&desde=cliente`;
}

// En la APK (domiciliario) no existe el panel de cliente: ahí se sigue cerrando sesión.
export const EN_APP = typeof window !== 'undefined' && !!window.VISARKA_APP;

// Vuelve al panel de cliente con la misma cuenta (sin cerrar sesión).
export async function pasarACliente() {
  const u = auth.currentUser;
  if (u && authCliente.currentUser?.uid !== u.uid) {
    try { await updateCurrentUser(authCliente, u); } catch { /* entrará por el acceso del cliente */ }
  }
  window.location.href = '/cliente';
}

// Una sola sesión: al salir de cualquier panel se cierra en todos.
export async function cerrarTodo() {
  olvidarCliente();
  await Promise.allSettled([signOut(auth), signOut(authCliente)]);
}
