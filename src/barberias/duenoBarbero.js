// Dueños de barbería que también trabajan como barbero: su perfil de profesional queda
// vinculado a su propia barbería, así su agenda, su producido y el de la barbería se ven
// en una sola vista (el panel de la barbería).
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../components/firebase';
import { abrirPerfilRol } from '../clientes/solicitudesRol';

export async function vincularDueno(uid, est = {}, base = db) {
  if (!uid) return false;
  const ref = doc(base, 'profesionales', uid);
  const s = await getDoc(ref);
  if (!s.exists()) return false;
  const p = s.data();
  if (p.inhabilitado) return false;
  if (p.establecimientoId === uid && p.estadoVinculacion === 'aceptado') return true;
  if (p.establecimientoId && p.establecimientoId !== uid) return false; // trabaja en otra barbería
  const ahora = new Date().toISOString();
  await updateDoc(ref, {
    establecimientoId: uid, establecimientoNombre: est.nombre || '', establecimiento: est.nombre || '',
    estadoVinculacion: 'aceptado', vinculadoEn: ahora, vinculadoDesde: ahora, esDuenoBarberia: true,
  });
  return true;
}

// "También atiendo clientes": crea su perfil de profesional y lo vincula a su barbería.
export async function activarDuenoBarbero(uid, est = {}) {
  const u = auth.currentUser;
  if (!u || u.uid !== uid) throw new Error('sin-sesion');
  const [nombre, ...resto] = String(est.nombreDueno || est.contacto || '').trim().split(' ');
  await abrirPerfilRol(u, { nombre: nombre || '', apellido: resto.join(' '), telefono: est.whatsapp || est.telefono || '', ciudad: est.ciudad || '' }, 'barbero', db);
  return vincularDueno(uid, est);
}
