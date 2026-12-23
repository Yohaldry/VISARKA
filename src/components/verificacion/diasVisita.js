// Días que VISARKA habilita para las visitas de verificación (los elige el admin).
// configVisitas/dias = { dias: { 'AAAA-MM-DD': ['manana', 'tarde', 'noche'] } }
import { useEffect, useState } from 'react';
import { deleteField, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const REF_DIAS = () => doc(db, 'configVisitas', 'dias');
export const hoyISO = () => new Date().toLocaleDateString('en-CA');

// { cargando, dias: [{ fecha, franjas }] } solo de hoy en adelante, ordenados.
export function useDiasVisita({ desde = hoyISO() } = {}) {
  const [estado, setEstado] = useState({ cargando: true, dias: [] });
  useEffect(() => onSnapshot(REF_DIAS(), (s) => {
    const mapa = (s.exists() && s.data().dias) || {};
    const dias = Object.entries(mapa)
      .filter(([f, fr]) => f > desde && Array.isArray(fr) && fr.length)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, franjas]) => ({ fecha, franjas }));
    setEstado({ cargando: false, dias });
  }, () => setEstado({ cargando: false, dias: [] })), [desde]);
  return estado;
}

export const guardarDia = (fecha, franjas) => setDoc(REF_DIAS(), { dias: { [fecha]: franjas } }, { merge: true });
export const quitarDia = (fecha) => updateDoc(REF_DIAS(), { [`dias.${fecha}`]: deleteField() });

export const fechaLarga = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
