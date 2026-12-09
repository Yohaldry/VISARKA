import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../components/firebase';
import { COL_VINCULACIONES, dentroDeVinculacion } from './vinculaciones';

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

const cuentaEn = (periodos, item, id) => (periodos.get(id) || []).some((p) => dentroDeVinculacion(item, p.desde, p.hasta));

// Todo lo que el panel necesita en tiempo real.
export function useDatosBarberia(uid) {
  const [establecimiento, setEst] = useState(null);
  const [equipoTodo, setEquipo] = useState(null);
  const [citasMapas, setCitasMapas] = useState({});
  const [registrosMapas, setRegistrosMapas] = useState({});
  const [gastos, setGastos] = useState([]);
  const [historial, setHistorial] = useState([]);

  useEffect(() => {
    if (!uid) return undefined;
    const subs = [
      onSnapshot(doc(db, 'establecimientos', uid), (s) => setEst(s.exists() ? { id: s.id, ...s.data() } : {}), () => setEst({})),
      onSnapshot(query(collection(db, 'profesionales'), where('establecimientoId', '==', uid)),
        (s) => setEquipo(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.estadoVinculacion !== 'rechazado')), () => setEquipo([])),
      onSnapshot(query(collection(db, 'citas'), where('establecimientoId', '==', uid)), (s) => {
        setCitasMapas((m) => ({ ...m, propias: new Map(s.docs.map((d) => [d.id, { id: d.id, ...d.data() }])) }));
      }, (e) => console.error('citas', e)),
      onSnapshot(query(collection(db, COL_VINCULACIONES), where('establecimientoId', '==', uid)),
        (s) => setHistorial(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => console.error('vinculaciones', e)),
      onSnapshot(query(collection(db, 'egresos'), where('establecimientoId', '==', uid)),
        (s) => setGastos(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => console.error('egresos', e)),
    ];
    return () => subs.forEach((u) => u());
  }, [uid]);

  const equipo = useMemo(() => equipoTodo || [], [equipoTodo]);
  const activos = useMemo(() => equipo.filter((b) => b.estadoVinculacion !== 'pendiente'), [equipo]);
  // Periodos en que cada barbero contó para esta barbería: el actual y los ya cerrados.
  // Lo facturado antes de vincularse o después de desvincularse no entra; lo de dentro queda congelado.
  const periodos = useMemo(() => {
    const m = new Map();
    const sumar = (id, p) => m.set(id, [...(m.get(id) || []), p]);
    activos.forEach((b) => sumar(b.id, { desde: String(b.vinculadoDesde || b.vinculadoEn || ''), hasta: '' }));
    historial.forEach((h) => h.barberoId && sumar(h.barberoId, { desde: String(h.desde || ''), hasta: String(h.hasta || '') }));
    return m;
  }, [activos, historial]);
  // Barberos que ya no están, para mostrar sus números congelados con nombre y comisión.
  const exBarberos = useMemo(() => {
    const ids = new Set(activos.map((b) => b.id));
    const m = new Map();
    [...historial].sort((a, b) => String(a.hasta).localeCompare(String(b.hasta))).forEach((h) => {
      if (!ids.has(h.barberoId)) m.set(h.barberoId, { id: h.barberoId, nombre: h.barberoNombre || 'Barbero', foto: h.foto || '', porcentaje: h.porcentaje, exVinculado: true, desvinculadoEn: h.hasta });
    });
    return [...m.values()];
  }, [activos, historial]);
  const claveEquipo = [...periodos.keys()].sort().join(',');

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

  const citas = useMemo(() => {
    return juntar(Object.values(citasMapas).filter(Boolean)).filter((c) => {
      // Las citas que agenda la propia barbería siempre son suyas.
      if (c.origen === 'barberia' && c.establecimientoId === uid) return true;
      const id = c.barberoId || c.profesionalId || c.barberId;
      if (!periodos.has(id)) return false;
      // Citas de otra barbería en la que estuvo antes: nunca.
      if (c.establecimientoId && c.establecimientoId !== uid && c.establecimientoId !== id) return false;
      return cuentaEn(periodos, c, id);
    });
  }, [citasMapas, periodos, uid]);
  const registros = useMemo(() => Object.values(registrosMapas).flat()
    .filter((w) => cuentaEn(periodos, w, w.barberId)), [registrosMapas, periodos]);

  return {
    cargando: establecimiento === null || equipoTodo === null,
    establecimiento: establecimiento || {},
    equipo, activos, exBarberos, citas, registros, gastos,
  };
}
