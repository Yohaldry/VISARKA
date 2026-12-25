// Ficha del cliente en cada negocio (establecimiento o profesional) para que el link de reservas
// lo reconozca por su celular y llene sus datos solo. Documento: fichasReserva/{negocioId}__{celular}.
// Se lee por id (nunca como lista). La escriben el link al reservar y el panel del negocio con sus clientes guardados.
import { collection, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import { telefonoLocal } from '../components/ubicacion/moneda';

export const COL_FICHAS = 'fichasReserva';
const digitos = (t) => String(t || '').replace(/\D/g, '');
export const telFicha = (t) => telefonoLocal(t);
export const idFicha = (negocioId, tel) => `${negocioId}__${telFicha(tel)}`;
export const esCorreo = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
// Clave segura (solo a-z, 0-9 y _) para usar un correo como id de documento.
export const claveCorreo = (email) => String(email || '').trim().toLowerCase().replace(/[^a-z0-9]/g, (c) => `_${c.charCodeAt(0).toString(16)}`).slice(0, 300);
export const idFichaCorreo = (negocioId, email) => `${negocioId}__m_${claveCorreo(email)}`;

// Celular de un cliente del negocio a partir de su correo: puntero guardado al reservar o citas anteriores.
export async function telefonoPorCorreo(db, { negocioId, campo = 'establecimientoId', email }) {
  const correo = String(email || '').trim().toLowerCase();
  if (!negocioId || !esCorreo(correo)) return '';
  const tope = (p, ms, val) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(val), ms))]);
  const pPuntero = tope(getDoc(doc(db, COL_FICHAS, idFichaCorreo(negocioId, correo))).then((s) => (s.exists() ? s.data().telefono || '' : '')).catch(() => ''), 2500, '');
  const q = (c) => getDocs(query(collection(db, 'citas'), where(campo, '==', negocioId), where(c, '==', correo), limit(10)));
  const pCitas = tope(Promise.all([q('clienteEmail'), q('email')])
    .then(([a, b]) => [...a.docs, ...b.docs].map((d) => d.data()).filter((c) => c.estado !== 'cancelada')
      .sort((x, y) => String(y.fecha || '').localeCompare(String(x.fecha || '')))
      .map((c) => telFicha(c.clienteTelefono || c.telefono)).find((t) => t.length >= 7) || '')
    .catch(() => ''), 2500, '');
  const [puntero, deCitas] = await Promise.all([pPuntero, pCitas]);
  return telFicha(puntero || deCitas || '');
}

const corto = (v, n) => String(v || '').trim().slice(0, n);
const limpiarDireccion = (d = {}) => ({
  direccion: corto(d.direccion, 160), zona: corto(d.zona, 80), torreApto: corto(d.torreApto, 80),
  referencia: corto(d.referencia, 160), parqueadero: corto(d.parqueadero, 10),
});
const claveDir = (d) => `${String(d.direccion || '').toLowerCase().replace(/\s+/g, ' ').trim()}|${String(d.torreApto || '').toLowerCase().trim()}`;

// Junta direcciones sin repetir (la más reciente primero, máximo 3).
export function unirDirecciones(nuevas = [], previas = []) {
  const out = []; const vistas = new Set();
  [...nuevas, ...previas].forEach((d) => {
    if (!d?.direccion) return;
    const k = claveDir(d); if (vistas.has(k)) return;
    vistas.add(k); out.push(limpiarDireccion(d));
  });
  return out.slice(0, 3);
}

// Busca al cliente en la ficha del negocio y, si no hay ficha, en sus citas anteriores con ese negocio.
export async function buscarFichaCliente(db, { negocioId, campo = 'establecimientoId', telefono }) {
  const tel = telFicha(telefono);
  if (!negocioId || tel.length < 7) return null;
  // Ficha y citas anteriores en paralelo, cada una con tope de tiempo para no dejar al usuario esperando.
  const tope = (p, ms, val) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(val), ms))]);
  const pFicha = tope(getDoc(doc(db, COL_FICHAS, idFicha(negocioId, tel)))
    .then((s) => (s.exists() ? s.data() : null))
    .catch((e) => { console.warn('ficha cliente', e); return null; }), 2500, null);
  // Citas anteriores (las citas son públicas): completan nombre y direcciones si faltan.
  const q = (c) => getDocs(query(collection(db, 'citas'), where(campo, '==', negocioId), where(c, '==', tel), limit(20)));
  const pCitas = tope(Promise.all([q('clienteTelefono'), q('telefono')])
    .then(([a, b]) => {
      const vistos = new Set();
      return [...a.docs, ...b.docs].filter((d) => !vistos.has(d.id) && vistos.add(d.id)).map((d) => d.data())
        .filter((c) => c.estado !== 'cancelada')
        .sort((x, y) => String(y.fecha || '').localeCompare(String(x.fecha || '')));
    })
    .catch((e) => { console.warn('citas del cliente', e); return []; }), 2500, []);
  const [ficha, previas] = await Promise.all([pFicha, pCitas]);
  if (!ficha && !previas.length) return null;
  const ultima = previas.find((c) => c.clienteNombre || c.nombreCliente) || {};
  const [n1, ...resto] = String(ultima.clienteNombre || ultima.nombreCliente || '').trim().split(/\s+/);
  return {
    telefono: tel,
    nombre: ficha?.nombre || n1 || '',
    apellido: ficha?.apellido || resto.join(' '),
    email: ficha?.email || ultima.clienteEmail || ultima.email || ultima.correo || '',
    direcciones: unirDirecciones(ficha?.direcciones || [], previas.filter((c) => c.direccion && !c.direccionRegistrada)),
  };
}

// Guarda o actualiza la ficha (desde el link al reservar o desde el panel del negocio).
export function guardarFichaCliente(db, { negocioId, tipo = 'establecimiento', telefono, nombre, apellido, email, direccion, direccionesPrevias = [] }) {
  const tel = telFicha(telefono);
  if (!negocioId || tel.length < 7) return Promise.resolve();
  const datos = {
    negocioId, tipo, telefono: tel,
    nombre: corto(nombre, 60), apellido: corto(apellido, 60), email: corto(email, 120).toLowerCase(),
    actualizadoEn: new Date().toISOString(),
  };
  if (direccion?.direccion || direccionesPrevias.length) datos.direcciones = unirDirecciones(direccion?.direccion ? [direccion] : [], direccionesPrevias);
  const correo = datos.email;
  // Puntero por correo: así el cliente también puede entrar escribiendo su correo.
  if (esCorreo(correo)) setDoc(doc(db, COL_FICHAS, idFichaCorreo(negocioId, correo)), { negocioId, tipo, telefono: tel, email: correo, actualizadoEn: datos.actualizadoEn }).catch(() => {});
  return setDoc(doc(db, COL_FICHAS, idFicha(negocioId, tel)), datos, { merge: true });
}

// El panel sube las fichas de sus clientes guardados (una vez al día por cambios, en segundo plano).
export async function sincronizarFichas(db, negocioId, tipo, clientes = []) {
  if (!negocioId || !clientes.length) return;
  const clave = `vk-fichas-${negocioId}`;
  const firma = clientes.map((c) => `${telFicha(c.telefono)}:${c.nombre || ''}:${c.apellido || ''}:${c.direccion || ''}`).join('|');
  const hoy = new Date().toLocaleDateString('en-CA');
  let firmaCorta = 0; for (let i = 0; i < firma.length; i++) firmaCorta = (firmaCorta * 31 + firma.charCodeAt(i)) | 0;
  try { const g = JSON.parse(localStorage.getItem(clave) || 'null'); if (g?.firma === firmaCorta && g?.dia === hoy) return; } catch { /* sin almacenamiento */ }
  for (const c of clientes) {
    if (telFicha(c.telefono).length < 7) continue;
    try {
      await guardarFichaCliente(db, {
        negocioId, tipo, telefono: c.telefono, nombre: c.nombre, apellido: c.apellido, email: c.email,
        direccion: c.direccion ? { direccion: c.direccion, zona: c.zona, torreApto: c.torreApto, referencia: c.referencia, parqueadero: c.parqueadero === true ? 'si' : c.parqueadero === false ? 'no' : (c.parqueadero || '') } : null,
      });
    } catch (e) { console.warn('ficha no sincronizada', e); }
  }
  try { localStorage.setItem(clave, JSON.stringify({ firma: firmaCorta, dia: hoy })); } catch { /* sin almacenamiento */ }
}

// Para mostrar sin exponer todo: «Cra 15 #1•••».
export const direccionCorta = (d) => {
  const t = String(d?.direccion || '').trim();
  return t.length > 10 ? `${t.slice(0, 10)}•••` : t;
};
