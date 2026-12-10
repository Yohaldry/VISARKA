// Una sola puerta de entrada: todos entran con su cuenta de cliente y desde su panel
// pasan al acceso de barbero, barbería, domiciliario o tienda. La cuenta (correo y
// contraseña) es la misma en todo VISARKA; aquí se lleva la sesión del cliente a la
// sesión de los paneles profesionales para no tener que escribirla otra vez.
import { updateCurrentUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, authCliente, dbCliente } from '../components/firebase';

export const ROLES_VISARKA = [
  { id: 'barbero', nombre: 'barbero', titulo: 'Pasar a barbero', texto: 'Agenda, domicilios y tus finanzas', ruta: '/login?tipo=barbero', coleccion: 'profesionales', panel: '/panelprofesionales' },
  { id: 'establecimiento', nombre: 'barbería', titulo: 'Pasar a barbería', texto: 'El panel de tu barbería y tu equipo', ruta: '/login?tipo=establecimiento', coleccion: 'establecimientos', panel: '/panelestablecimientos' },
  { id: 'domiciliario', nombre: 'domiciliario', titulo: 'Pasar a domiciliario', texto: 'Recibe pedidos de Mensajería Express', ruta: '/mensajeria/domiciliarios', coleccion: 'mxDomiciliarios' },
  { id: 'tienda', nombre: 'tienda', titulo: 'Pasar a tienda', texto: 'Envía tus pedidos con domiciliarios', ruta: '/mensajeria/tiendas', coleccion: 'mxTiendas' },
];

export const rolPorId = (id) => ROLES_VISARKA.find((r) => r.id === id) || null;

// Ruta del acceso de un rol, marcada como "viene del panel del cliente".
export const rutaAccesoRol = (id) => {
  const r = rolPorId(id);
  if (!r) return '/cliente';
  return `${r.ruta}${r.ruta.includes('?') ? '&' : '?'}desde=cliente`;
};

// ¿Qué cuentas de VISARKA tiene ya este usuario? { barbero: true, tienda: false, ... }
export async function cuentasDelUsuario(uid) {
  const pares = await Promise.all(ROLES_VISARKA.map(async (r) => {
    try { return [r.id, (await getDoc(doc(dbCliente, r.coleccion, uid))).exists()]; } catch { return [r.id, false]; }
  }));
  return Object.fromEntries(pares);
}

// Nombre y celular del cliente para dejar puesto en los registros.
export async function datosClienteActual() {
  const u = authCliente.currentUser;
  if (!u) return null;
  try {
    const d = (await getDoc(doc(dbCliente, 'clientes', u.uid))).data() || {};
    return { nombre: [d.nombre, d.apellido].filter(Boolean).join(' ').trim(), telefono: d.telefono || '', email: u.email || '' };
  } catch {
    return { nombre: '', telefono: '', email: u.email || '' };
  }
}

// Abre en los paneles profesionales la misma cuenta con la que el cliente ya entró.
export async function continuarConCuentaCliente() {
  const u = authCliente.currentUser;
  if (!u) throw Object.assign(new Error('sin-sesion-cliente'), { code: 'sin-sesion-cliente' });
  await updateCurrentUser(auth, u);
  return auth.currentUser;
}
