import { addDoc as addDocFs, deleteDoc as deleteDocFs, doc, setDoc as setDocFs, updateDoc as updateDocFs } from 'firebase/firestore';

/*
  Escrituras que funcionan sin internet: Firestore las guarda en el caché local al instante
  (las vistas se actualizan) y las sube solo cuando vuelve la conexión. Su promesa normal no
  termina hasta que el servidor responde, así que sin conexión no la esperamos.
*/
export const sinConexion = () => typeof navigator !== 'undefined' && navigator.onLine === false;

export function local(promesa) {
  if (!sinConexion()) return promesa;
  promesa.catch((e) => console.warn('Escritura pendiente rechazada', e));
  return Promise.resolve();
}

export const setDoc = (...a) => local(setDocFs(...a));
export const updateDoc = (...a) => local(updateDocFs(...a));
export const deleteDoc = (...a) => local(deleteDocFs(...a));
export const addDoc = (col, datos) => {
  if (!sinConexion()) return addDocFs(col, datos);
  const ref = doc(col);
  return local(setDocFs(ref, datos)).then(() => ref);
};
