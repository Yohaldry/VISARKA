// Solicitudes para pasar de cliente a barbero o barbería. VISARKA (admin) las aprueba y en
// ese momento crea el perfil del rol; los barberos y barberías que ya existían quedan
// aprobados tal como están (su documento ya existe y no se toca).
// Tiendas y domiciliarios usan su propio registro de Mensajería (estado pendiente → activo).
import { monedaDePais, paisDe } from '../components/ubicacion/moneda';
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db, dbCliente } from '../components/firebase';
import { activarAnioGratis } from '../equipo/equipoVisarka';

export const COL_SOLICITUDES = 'solicitudesRol';
export const idSolicitud = (uid, rol) => `${uid}_${rol}`;

const COLECCION_ROL = { barbero: 'profesionales', establecimiento: 'establecimientos', tienda: 'mxTiendas', domiciliario: 'mxDomiciliarios' };

// Estado de cada cuenta: 'aprobado' | 'pendiente' | 'rechazado' | 'inhabilitado' | 'ninguna'.
export async function estadoCuentas(uid) {
  const leer = async (col, id) => {
    try { const d = await getDoc(doc(dbCliente, col, id)); return d.exists() ? d.data() : null; } catch { return null; }
  };
  const res = {};
  await Promise.all(Object.entries(COLECCION_ROL).map(async ([rol, col]) => {
    const perfil = await leer(col, uid);
    if (rol === 'tienda' || rol === 'domiciliario') {
      if (!perfil) res[rol] = { estado: 'ninguna' };
      else if (perfil.estado === 'activo') res[rol] = { estado: 'aprobado' };
      else if (perfil.estado === 'pendiente') res[rol] = { estado: 'pendiente' };
      else res[rol] = { estado: 'inhabilitado', motivo: perfil.motivo || perfil.motivoInhabilitado || '' };
      return;
    }
    if (perfil) {
      // En pausa por inactividad: entra a su panel, donde la reactiva él mismo al instante.
      res[rol] = perfil.inhabilitado && !perfil.inhabilitadoPorInactividad ? { estado: 'inhabilitado', motivo: perfil.motivoInhabilitado || '' } : { estado: 'aprobado', pausa: !!perfil.inhabilitadoPorInactividad };
      return;
    }
    const sol = await leer(COL_SOLICITUDES, idSolicitud(uid, rol));
    res[rol] = sol ? { estado: sol.estado === 'rechazado' ? 'rechazado' : 'pendiente', motivo: sol.motivo || '' } : { estado: 'ninguna' };
  }));
  return res;
}

// Reduce una foto para guardarla dentro del documento (sin Storage).
export const comprimirFoto = (archivo, lado = 900, calidad = 0.7) => new Promise((ok, mal) => {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    ok(c.toDataURL('image/jpeg', calidad));
  };
  img.onerror = () => mal(new Error('foto'));
  img.src = URL.createObjectURL(archivo);
});

// Quien lo invitó (se guarda al abrir un link de referido y se usa al crear su panel).
const leerRef = () => { try { return sessionStorage.getItem('vk_ref') || localStorage.getItem('vk_ref') || ''; } catch { return ''; } };

// La envía el cliente desde su panel (sesión de cliente).
export async function enviarSolicitud(usuario, rol, datos) {
  const ref = leerRef();
  await setDoc(doc(dbCliente, COL_SOLICITUDES, idSolicitud(usuario.uid, rol)), {
    uid: usuario.uid, rol, email: usuario.email || '', estado: 'pendiente', motivo: '',
    ...datos, ...(ref ? { ref } : {}), enviadaEn: serverTimestamp(),
  });
}

// Alta inmediata: al pasar a profesional o a establecimiento se abre su panel de una vez,
// con los datos de su cuenta de cliente. Lo demás lo completa desde su propio perfil.
export async function abrirPerfilRol(usuario, perfil = {}, rol, base_db = dbCliente) {
  const col = COLECCION_ROL[rol];
  if (!usuario?.uid || !['profesionales', 'establecimientos'].includes(col)) return;
  const ref = doc(base_db, col, usuario.uid);
  if ((await getDoc(ref)).exists()) return;
  const nombre = String(perfil.nombre || '').trim() || String(usuario.email || '').split('@')[0];
  const telefono = String(perfil.telefono || '').replace(/\D/g, '');
  const referido = leerRef();
  const base = {
    uid: usuario.uid, email: usuario.email || '', pais: perfil.pais ? paisDe(perfil.pais).id : 'Colombia', moneda: monedaDePais(perfil.pais || 'Colombia'),
    ciudad: perfil.ciudad || '', createdAt: new Date().toISOString(), aprobadoEn: serverTimestamp(), altaDirecta: true,
    ...(referido ? { ref: referido } : {}),
    ...(perfil.embajador ? { embajadorCodigo: perfil.embajador.codigo, embajadorId: perfil.embajador.embajadorId, ...(perfil.embajador.descuento > 0 ? { embajadorDescuento: perfil.embajador.descuento } : {}) } : {}),
  };
  await setDoc(ref, rol === 'establecimiento'
    ? { ...base, tipo: 'establecimiento', nombre: String(perfil.nombreNegocio || '').trim(), whatsapp: telefono, telefono, direccion: '' }
    : { ...base, nombre, apellido: String(perfil.apellido || '').trim(), telefono, correo: usuario.email || '', tipoTrabajador: 'empleado', establecimiento: '', porcentaje: 0 });
  // Código de embajador: activa de una vez el año gratis (plan Total o VISARKA Pro).
  if (perfil.embajador) {
    try { await activarAnioGratis({ tipo: rol, id: usuario.uid, codigo: perfil.embajador, base: base_db }); } catch (e) { console.error('año gratis', e); }
  }
}

// ───────── Admin ─────────
// Al aprobar se crea el perfil con los mismos campos que creaba el registro anterior.
export async function aprobarSolicitud(sol, admin) {
  const ahora = new Date().toISOString();
  const moneda = sol.moneda || monedaDePais(sol.pais || 'Colombia');
  const base = { uid: sol.uid, email: sol.email, pais: sol.pais || 'Colombia', moneda, ref: sol.ref || admin?.email || '', createdAt: ahora, aprobadoEn: ahora };
  const perfil = sol.rol === 'establecimiento'
    ? { ...base, tipo: 'establecimiento', nombre: sol.nombreBarberia, foto: sol.logo, whatsapp: sol.whatsapp, telefono: sol.whatsapp, direccion: sol.direccion, ciudad: sol.ciudad, zona: sol.zona || '' }
    : { ...base, nombre: sol.nombre, telefono: sol.telefono || '', ciudad: sol.ciudad || '', tipoTrabajador: 'empleado', establecimiento: '', porcentaje: 0 };
  const col = COLECCION_ROL[sol.rol];
  const existente = await getDoc(doc(db, col, sol.uid));
  const b = writeBatch(db);
  if (!existente.exists()) b.set(doc(db, col, sol.uid), perfil);
  b.update(doc(db, COL_SOLICITUDES, sol.id), { estado: 'aprobado', motivo: '', revisadaEn: serverTimestamp() });
  await b.commit();
}

export const rechazarSolicitud = (sol, motivo) => setDoc(doc(db, COL_SOLICITUDES, sol.id), { estado: 'rechazado', motivo: motivo || '', revisadaEn: serverTimestamp() }, { merge: true });
