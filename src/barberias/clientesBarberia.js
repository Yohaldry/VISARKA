// Clientes de cada barbería (colección clientesBarberia): solo la barbería los ve y los edita.
// Las citas que agenda la barbería guardan el id del cliente y su contacto parcial (oculto),
// así el barbero ve la cita pero no el teléfono ni el correo completos.
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { deleteDoc, setDoc, updateDoc } from '../components/escrituraLocal';
import { db } from '../components/firebase';
import { telefonoLocal } from '../components/ubicacion/moneda';
import { claveTelefono } from '../clientes/claveCliente';

export const COL_CLIENTES = 'clientesBarberia';

export const soloDigitos = (t) => String(t || '').replace(/\D/g, '');
// Celular local de 10 dígitos (quita el 57 de Colombia si viene).
export const telLocal = (t) => telefonoLocal(t);
export const normTexto = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c || '').trim());

// "3001234567" → "300 ••• ••67"
export function ocultarTelefono(t) {
  const d = telLocal(t);
  if (!d) return '';
  if (d.length < 6) return '•'.repeat(d.length);
  return `${d.slice(0, 3)} ••• ••${d.slice(-2)}`;
}
// "juanperez@gmail.com" → "ju•••••@gmail.com"
export function ocultarCorreo(c) {
  const t = String(c || '').trim();
  const [u, dom] = t.split('@');
  if (!u || !dom) return '';
  return `${u.slice(0, Math.min(2, u.length))}${'•'.repeat(Math.max(3, u.length - 2))}@${dom}`;
}
export const nombreCompleto = (c) => [c?.nombre, c?.apellido].filter(Boolean).join(' ').trim() || 'Cliente';

export function useClientesBarberia(uid) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_CLIENTES), where('establecimientoId', '==', uid)),
      (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b)))),
      (e) => { console.error('clientes barbería', e); setLista([]); });
  }, [uid]);
  return lista;
}

export const buscarPorTelefono = (lista, tel) => {
  const t = telLocal(tel);
  return t.length >= 7 ? (lista || []).find((c) => telLocal(c.telefono) === t) || null : null;
};

const limpiar = (c) => ({
  nombre: String(c.nombre || '').trim(),
  apellido: String(c.apellido || '').trim(),
  email: String(c.email || '').trim().toLowerCase(),
  telefono: telLocal(c.telefono),
  notas: String(c.notas || '').trim(),
});

// El id del cliente es barbería + celular: así un barbero vinculado puede agendarlo
// sin poder leer la lista de clientes de la barbería.
export const idCliente = (establecimientoId, telefono) => `${establecimientoId}_${telLocal(telefono)}`;

export async function crearCliente(uid, datos, creadoPor = 'barberia') {
  const id = idCliente(uid, datos.telefono);
  await setDoc(doc(db, COL_CLIENTES, id), { ...limpiar(datos), establecimientoId: uid, creadoPor, creadoEn: new Date().toISOString() });
  return id;
}

// Desde el link de reserva: el cliente queda en la base de clientes del establecimiento.
// Si ya existe, las reglas no dejan sobrescribirlo y se conserva lo que guardó el establecimiento.
export function guardarClienteDesdeReserva(establecimientoId, datos) {
  const tel = telLocal(datos.telefono);
  if (!establecimientoId || tel.length < 7) return Promise.resolve();
  return setDoc(doc(db, COL_CLIENTES, idCliente(establecimientoId, tel)), {
    nombre: String(datos.nombre || '').trim().slice(0, 60), apellido: String(datos.apellido || '').trim().slice(0, 60),
    email: String(datos.email || '').trim().toLowerCase().slice(0, 120), telefono: tel, notas: '',
    establecimientoId, creadoPor: 'reserva', creadoEn: new Date().toISOString(),
  }).catch(() => {});
}

// Desde la agenda del barbero: si el cliente ya existe, las reglas no dejan sobrescribirlo
// (ni leerlo); se agenda con ese mismo id y la barbería conserva sus datos.
export async function asegurarClienteComoBarbero(establecimientoId, datos) {
  try {
    return await crearCliente(establecimientoId, datos, 'barbero');
  } catch (e) {
    if (e?.code === 'permission-denied') return idCliente(establecimientoId, datos.telefono);
    throw e;
  }
}
export const editarCliente = (id, datos) => updateDoc(doc(db, COL_CLIENTES, id), { ...limpiar(datos), actualizadoEn: new Date().toISOString() });
export const eliminarCliente = (id) => deleteDoc(doc(db, COL_CLIENTES, id));

// Lo que se guarda del cliente dentro de la cita (sin teléfono ni correo completos).
// Cita de alguien que prefirió no dar celular ni correo: no se crea ficha de cliente.
export const NOMBRE_SIN_DATOS = 'Cita sin datos';
export const citaSinDatos = (apodo = '') => {
  const a = String(apodo || '').trim();
  const nombre = a ? `${NOMBRE_SIN_DATOS} · ${a}` : NOMBRE_SIN_DATOS;
  return {
    sinDatos: true, clienteBarberiaId: '', clienteNombre: nombre, cliente: nombre, clienteApodo: a,
    clienteTelefonoOculto: '', clienteEmailOculto: '',
  };
};
export const datosClienteEnCita = (c) => ({
  clienteBarberiaId: c.id,
  clienteNombre: nombreCompleto(c),
  cliente: nombreCompleto(c),
  clienteTelefonoOculto: ocultarTelefono(c.telefono),
  clienteEmailOculto: ocultarCorreo(c.email),
  // Para que el servicio aparezca en el panel del cliente (sin mostrar su celular).
  clienteClave: claveTelefono(c.telefono),
});
