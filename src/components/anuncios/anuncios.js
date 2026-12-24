// Anuncios internos de VISARKA: novedades que el admin publica para profesionales y establecimientos.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

export const COL_ANUNCIOS = 'anuncios';
export const PUBLICOS = [
  { id: 'todos', txt: 'Todos' },
  { id: 'profesionales', txt: 'Profesionales' },
  { id: 'establecimientos', txt: 'Establecimientos' },
];
export const EMOJIS = ['🚀', '✨', '🎁', '🔔', '📅', '💰', '✂️', '⭐', '📈', '🛠️'];

const ms = (v) => (v?.toMillis ? v.toMillis() : v?.seconds ? v.seconds * 1000 : Number(v) || 0);

// Todos los anuncios (admin).
export function useAnunciosAdmin(db) {
  const [lista, setLista] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, COL_ANUNCIOS), orderBy('creadoEn', 'desc'), limit(100)),
    (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([])), [db]);
  return lista;
}

export const crearAnuncio = (db, a) => addDoc(collection(db, COL_ANUNCIOS), {
  titulo: String(a.titulo || '').trim().slice(0, 70), texto: String(a.texto || '').trim().slice(0, 280),
  emoji: a.emoji || '🚀', para: a.para || 'todos', activo: true, creadoEn: serverTimestamp(),
});
export const editarAnuncio = (db, id, cambios) => updateDoc(doc(db, COL_ANUNCIOS, id), cambios);
export const borrarAnuncio = (db, id) => deleteDoc(doc(db, COL_ANUNCIOS, id));

// Anuncios que le faltan por ver a una cuenta de un panel ('profesionales' o 'establecimientos').
export function useAnunciosPendientes(db, uid, panel) {
  const clave = uid ? `visarka_anuncios_vistos_${uid}` : '';
  const [todos, setTodos] = useState([]);
  const [vistos, setVistos] = useState(() => new Set());
  useEffect(() => {
    if (!clave) return;
    try { setVistos(new Set(JSON.parse(localStorage.getItem(clave) || '[]'))); } catch { setVistos(new Set()); }
  }, [clave]);
  useEffect(() => {
    if (!uid || !panel) return undefined;
    return onSnapshot(query(collection(db, COL_ANUNCIOS), where('activo', '==', true), limit(30)),
      (s) => setTodos(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setTodos([]));
  }, [db, uid, panel]);
  const pendientes = useMemo(() => {
    const limite = Date.now() - 45 * 864e5; // lo de hace más de 45 días ya no se muestra
    return todos
      .filter((a) => (a.para === 'todos' || a.para === panel) && !vistos.has(a.id) && ms(a.creadoEn) > limite)
      .sort((a, b) => ms(a.creadoEn) - ms(b.creadoEn));
  }, [todos, vistos, panel]);
  const marcarVisto = useCallback((id) => {
    setVistos((v) => {
      const n = new Set(v); n.add(id);
      try { localStorage.setItem(clave, JSON.stringify([...n].slice(-200))); } catch { /* sin espacio */ }
      return n;
    });
  }, [clave]);
  return { pendientes, marcarVisto };
}

// Visualizaciones: quién vio cada anuncio (anuncios/{id}/vistas/{uid}).
export function registrarVista(db, anuncioId, { uid, panel, nombre, entendido = false }) {
  if (!uid || !anuncioId) return Promise.resolve();
  return setDoc(doc(db, COL_ANUNCIOS, anuncioId, 'vistas', uid), {
    uid, panel, nombre: String(nombre || '').slice(0, 80), vistoEn: serverTimestamp(), ...(entendido ? { entendido: true } : {}),
  }, { merge: true }).catch(() => {});
}
export function useVistasAnuncio(db, anuncioId) {
  const [vistas, setVistas] = useState(null);
  useEffect(() => (anuncioId ? onSnapshot(collection(db, COL_ANUNCIOS, anuncioId, 'vistas'),
    (s) => setVistas(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => ms(b.vistoEn) - ms(a.vistoEn))), () => setVistas([])) : undefined), [db, anuncioId]);
  return vistas;
}

// Ejemplos listos para publicar (mejoras recientes).
export const EJEMPLOS = [
  { emoji: '💰', para: 'establecimientos', titulo: 'Ya funciona Caja y finanzas', texto: 'Abre y cierra tu caja con arqueo, registra gastos y compras, y mira la rentabilidad real de cada servicio. En Servicios: marca cada uno como independiente o complementario y arma combos con % de descuento, tiempo por servicio y que cuentan como 1.' },
  { emoji: '🔔', para: 'todos', titulo: 'Tu campana ahora avisa de todo', texto: 'Reservas, confirmaciones, cancelaciones, calificaciones y cada cambio que hagas en tu panel quedan en la campana de notificaciones. Toca cualquier aviso para ver el detalle.' },
  { emoji: '🎁', para: 'todos', titulo: 'Combos con el tiempo que tú decides', texto: 'Al crear o editar un combo toca el reloj de cada servicio para ajustar cuánto tarda dentro del combo. La agenda y tu link de reservas usan ese tiempo.' },
  { emoji: '✂️', para: 'establecimientos', titulo: 'Un combo cuenta como 1 servicio', texto: 'Un cliente que toma un combo suma 1 servicio al finalizar, aunque traiga corte y barba. Si quieres que cuente más, elígelo al editar el combo.' },
];
