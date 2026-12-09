import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../components/firebase';

// Sesión de la barbería: solo entra quien tiene documento en "establecimientos".
export function useSesionBarberia() {
  const [estado, setEstado] = useState({ cargando: true, usuario: null, error: '' });
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) { setEstado({ cargando: false, usuario: null, error: '' }); return; }
    try {
      const snap = await getDoc(doc(db, 'establecimientos', u.uid));
      if (!snap.exists()) {
        const esBarbero = (await getDoc(doc(db, 'profesionales', u.uid))).exists();
        setEstado({ cargando: false, usuario: null, error: esBarbero ? 'barbero' : 'sin-establecimiento' });
        return;
      }
      setEstado({ cargando: false, usuario: u, error: '' });
    } catch (e) {
      console.error(e);
      setEstado({ cargando: false, usuario: null, error: 'red' });
    }
  }), []);
  return estado;
}

const juntar = (mapas) => {
  const m = new Map();
  mapas.forEach((x) => x.forEach((v, k) => m.set(k, v)));
  return [...m.values()];
};

const partir = (lista, n = 30) => {
  const r = [];
  for (let i = 0; i < lista.length; i += n) r.push(lista.slice(i, i + n));
  return r;
};

// ¿El movimiento es de la fecha de vinculación en adelante? Mismo día: decide la hora de creación.
export function despuesDeVincular(item, desde) {
  if (!desde) return true;
  const dia = desde.slice(0, 10);
  const f = String(item.fecha || item.fechaStr || item.createdAt || '').slice(0, 10);
  if (!f) return false;
  if (f !== dia) return f > dia;
  const creado = String(item.createdAt || '');
  return !creado.includes('T') || creado >= desde;
}

// Todo lo que el panel necesita en tiempo real.
export function useDatosBarberia(uid) {
  const [establecimiento, setEst] = useState(null);
  const [equipoTodo, setEquipo] = useState(null);
  const [citasMapas, setCitasMapas] = useState({});
  const [registrosMapas, setRegistrosMapas] = useState({});
  const [gastos, setGastos] = useState([]);

  useEffect(() => {
    if (!uid) return undefined;
    const subs = [
      onSnapshot(doc(db, 'establecimientos', uid), (s) => setEst(s.exists() ? { id: s.id, ...s.data() } : {}), () => setEst({})),
      onSnapshot(query(collection(db, 'profesionales'), where('establecimientoId', '==', uid)),
        (s) => setEquipo(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.estadoVinculacion !== 'rechazado')), () => setEquipo([])),
      onSnapshot(query(collection(db, 'citas'), where('establecimientoId', '==', uid)), (s) => {
        setCitasMapas((m) => ({ ...m, propias: new Map(s.docs.map((d) => [d.id, { id: d.id, ...d.data() }])) }));
      }, (e) => console.error('citas', e)),
      onSnapshot(query(collection(db, 'egresos'), where('establecimientoId', '==', uid)),
        (s) => setGastos(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => console.error('egresos', e)),
    ];
    return () => subs.forEach((u) => u());
  }, [uid]);

  const equipo = useMemo(() => equipoTodo || [], [equipoTodo]);
  const activos = useMemo(() => equipo.filter((b) => b.estadoVinculacion !== 'pendiente'), [equipo]);
  const claveEquipo = activos.map((b) => b.id).sort().join(',');

  // Citas y servicios registrados por los barberos vinculados (aunque no traigan establecimientoId).
  useEffect(() => {
    if (!claveEquipo) { setCitasMapas((m) => ({ propias: m.propias })); setRegistrosMapas({}); return undefined; }
    const ids = claveEquipo.split(',');
    const subs = [];
    partir(ids).forEach((grupo, n) => {
      subs.push(onSnapshot(query(collection(db, 'citas'), where('barberoId', 'in', grupo)), (s) => {
        setCitasMapas((m) => ({ ...m, [`equipo${n}`]: new Map(s.docs.map((d) => [d.id, { id: d.id, ...d.data() }])) }));
      }, (e) => console.error('citas equipo', e)));
      subs.push(onSnapshot(query(collection(db, 'wallet'), where('barberId', 'in', grupo)), (s) => {
        setRegistrosMapas((m) => ({ ...m, [`g${n}`]: s.docs.map((d) => ({ id: d.id, ...d.data() })) }));
      }, (e) => console.error('wallet equipo', e)));
    });
    return () => subs.forEach((u) => u());
  }, [claveEquipo]);

  // Desde cuándo cuenta cada barbero para esta barbería: lo facturado antes de vincularse no entra.
  const desdePorBarbero = useMemo(() => new Map(activos.map((b) => [b.id, String(b.vinculadoDesde || b.vinculadoEn || '')])), [activos]);
  const citas = useMemo(() => {
    return juntar(Object.values(citasMapas).filter(Boolean)).filter((c) => {
      // Las citas que agenda la propia barbería siempre son suyas.
      if (c.origen === 'barberia' && c.establecimientoId === uid) return true;
      const id = c.barberoId || c.profesionalId || c.barberId;
      if (!desdePorBarbero.has(id)) return false;
      // Citas de otra barbería en la que estuvo antes: nunca.
      if (c.establecimientoId && c.establecimientoId !== uid && c.establecimientoId !== id) return false;
      return despuesDeVincular(c, desdePorBarbero.get(id));
    });
  }, [citasMapas, desdePorBarbero, uid]);
  const registros = useMemo(() => Object.values(registrosMapas).flat()
    .filter((w) => desdePorBarbero.has(w.barberId) && despuesDeVincular(w, desdePorBarbero.get(w.barberId))), [registrosMapas, desdePorBarbero]);

  return {
    cargando: establecimiento === null || equipoTodo === null,
    establecimiento: establecimiento || {},
    equipo, activos, citas, registros, gastos,
  };
}
