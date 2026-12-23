// Firestore de VISARKA con registro de actividad.
// Vite sirve este archivo en lugar de 'firebase/firestore' (ver vite.config.js): todo lo demás
// es el mismo Firestore, pero cada vez que alguien crea, edita o elimina algo desde el panel de
// un profesional o de un establecimiento, queda una notificación en la colección «actividad».
// Así la campana muestra hasta el último movimiento sin tener que tocar cada pantalla.
import {
  addDoc as addDocOriginal,
  setDoc as setDocOriginal,
  updateDoc as updateDocOriginal,
  deleteDoc as deleteDocOriginal,
  writeBatch as writeBatchOriginal,
  getDocFromCache,
} from '@firebase/firestore';
import { anotar } from './registro';

export * from '@firebase/firestore';

// Lo que había antes del cambio (desde el caché local, sin esperar la red).
function leerAntes(ref) {
  if (!anotar.activo() || !ref?.path) return Promise.resolve(null);
  return Promise.race([
    getDocFromCache(ref).then((s) => (s.exists() ? s.data() : null)).catch(() => null),
    new Promise((r) => setTimeout(() => r(null), 250)),
  ]);
}

export function addDoc(col, datos) {
  const p = addDocOriginal(col, datos);
  p.then((ref) => anotar({ fs: ref.firestore, op: 'crear', ruta: ref.path, datos })).catch(() => {});
  return p;
}

export function setDoc(ref, datos, opciones) {
  const antes = leerAntes(ref);
  const p = setDocOriginal(ref, datos, opciones);
  p.then(async () => { const a = await antes; anotar({ fs: ref.firestore, op: a ? 'editar' : 'crear', ruta: ref.path, datos, antes: a }); }).catch(() => {});
  return p;
}

export function updateDoc(ref, ...resto) {
  const antes = leerAntes(ref);
  const p = updateDocOriginal(ref, ...resto);
  const datos = typeof resto[0] === 'object' && resto[0] && !resto[0]._methodName ? resto[0] : {};
  p.then(async () => anotar({ fs: ref.firestore, op: 'editar', ruta: ref.path, datos, antes: await antes })).catch(() => {});
  return p;
}

export function deleteDoc(ref) {
  return leerAntes(ref).then((antes) => {
    const p = deleteDocOriginal(ref);
    p.then(() => anotar({ fs: ref.firestore, op: 'eliminar', ruta: ref.path, antes })).catch(() => {});
    return p;
  });
}

// Lotes: se anotan todos juntos cuando el lote se guarda.
export function writeBatch(db) {
  const lote = writeBatchOriginal(db);
  const ops = [];
  const envolver = (nombre, op) => {
    const orig = lote[nombre].bind(lote);
    lote[nombre] = (ref, ...r) => { ops.push({ op, ruta: ref.path, datos: typeof r[0] === 'object' ? r[0] : {} }); orig(ref, ...r); return lote; };
  };
  envolver('set', 'crear'); envolver('update', 'editar'); envolver('delete', 'eliminar');
  const commit = lote.commit.bind(lote);
  lote.commit = () => {
    const p = commit();
    p.then(() => anotar.lote(db, ops)).catch(() => {});
    return p;
  };
  return lote;
}
