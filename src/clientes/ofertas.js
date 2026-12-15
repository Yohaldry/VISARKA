// Ofertas a domicilio: el cliente propone cuánto pagar por un servicio; los profesionales
// y las barberías con domicilio activo la aceptan tal cual o hacen una contraoferta.
// El primero que acepta se la queda (transacción: nunca dos aceptan la misma).
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, onSnapshot, query, runTransaction, updateDoc, where } from 'firebase/firestore';
import { normalizarTexto as norm } from './profesionalesDisponibles';

export const TIPO_OFERTA = 'oferta';
export const esOferta = (s) => s?.tipoSolicitud === TIPO_OFERTA;
const partir = (l, n = 30) => { const r = []; for (let i = 0; i < l.length; i += n) r.push(l.slice(i, i + n)); return r; };
const redondear = (n, paso = 1000) => Math.round(n / paso) * paso;
const mediana = (l) => { const s = [...l].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Barberías que activaron sus servicios a domicilio.
export function useBarberiasDomicilio(db) {
  const [lista, setLista] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, 'establecimientos'), where('domicilios.activo', '==', true)),
    (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((e) => !e.inhabilitado)), () => setLista([])), [db]);
  return lista;
}

// Analiza los servicios de quienes atienden a domicilio y arma, por tipo de servicio,
// el rango de precios (mínimo, típico y máximo) para que el cliente oferte con criterio.
export function useRangosPrecios(db, ids) {
  const [docs, setDocs] = useState({});
  const clave = [...new Set(ids)].filter(Boolean).sort().join(',');
  useEffect(() => {
    if (!clave) { setDocs({}); return undefined; }
    const subs = partir(clave.split(',')).map((g, n) => onSnapshot(query(collection(db, 'servicios'), where('barberoId', 'in', g)),
      (s) => setDocs((m) => ({ ...m, [n]: s.docs.map((d) => d.data()) })), () => {}));
    return () => subs.forEach((u) => u());
  }, [db, clave]);
  return useMemo(() => {
    const grupos = new Map();
    Object.values(docs).flat().forEach((x) => {
      if (String(x.duracion || '').toLowerCase().includes('interno') || x.tipo === 'interno') return;
      const nombre = String(x.nombre || x.name || '').trim();
      const precio = Number(x.precioNum || String(x.precio || '').replace(/[^\d]/g, '')) || 0;
      if (!nombre || precio < 2000) return;
      const k = norm(nombre).replace(/\s+/g, ' ');
      const g = grupos.get(k) || { clave: k, nombres: new Map(), precios: [], quienes: new Set() };
      g.nombres.set(nombre, (g.nombres.get(nombre) || 0) + 1);
      g.precios.push(precio);
      g.quienes.add(x.barberoId);
      grupos.set(k, g);
    });
    return [...grupos.values()].map((g) => {
      const nombre = [...g.nombres.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const min = Math.min(...g.precios); const max = Math.max(...g.precios);
      return { clave: g.clave, nombre, min, max, tipico: redondear(mediana(g.precios)), cuantos: g.quienes.size };
    }).sort((a, b) => b.cuantos - a.cuantos || a.nombre.localeCompare(b.nombre));
  }, [docs]);
}

// Límites del deslizador de la oferta: un poco por debajo del mínimo hasta el máximo.
export function limitesOferta(rangos) {
  const min = rangos.reduce((a, r) => a + r.min, 0);
  const max = rangos.reduce((a, r) => a + r.max, 0);
  const tipico = rangos.reduce((a, r) => a + r.tipico, 0);
  return { piso: Math.max(2000, redondear(min * 0.8)), techo: Math.max(redondear(max * 1.1), redondear(min * 0.8) + 2000), tipico, min, max };
}

// Qué tan probable es que la acepten, según dónde quedó la oferta frente al rango.
export function probabilidad(oferta, { min, tipico, max }) {
  if (oferta >= tipico) return { texto: oferta >= max ? 'Muy alta: la tomarán rapidísimo' : 'Alta: la tomarán rápido', clase: 'text-emerald-700 bg-emerald-50 ring-emerald-200', nivel: 3 };
  if (oferta >= min) return { texto: 'Media: puede tardar un poco', clase: 'text-amber-800 bg-amber-50 ring-amber-200', nivel: 2 };
  return { texto: 'Baja: es posible que te contraoferten', clase: 'text-rose-700 bg-rose-50 ring-rose-200', nivel: 1 };
}

// El profesional (o la barbería) toma la oferta tal cual. Devuelve false si alguien llegó antes.
export async function tomarOferta(db, solId, datos) {
  return runTransaction(db, async (t) => {
    const ref = doc(db, 'serviciosenlinea', solId);
    const s = await t.get(ref);
    const d = s.data() || {};
    const estado = String(d.estado || '').toLowerCase();
    const libre = estado === 'pendiente' || (estado === 'contraoferta_aceptada' && d.aceptoContraofertaDe === datos.barberoId);
    if (!s.exists() || !libre) return false;
    t.update(ref, { estado: 'aceptada', ...datos });
    return true;
  });
}

// Contraoferta: queda guardada en la solicitud con el nombre y la foto de quien la hace.
export function contraofertar(db, solId, quien, precio, minutos) {
  return updateDoc(doc(db, 'serviciosenlinea', solId), {
    [`contraofertas.${quien.id}`]: { precio: Number(precio), minutos: Number(minutos) || 30, nombre: quien.nombre || 'Profesional', foto: quien.foto || '', tipo: quien.tipo || 'profesional', barberoId: quien.barberoId || '', en: new Date().toISOString() },
  });
}

// El cliente acepta una contraoferta: el profesional confirma solo (desde su panel abierto).
export async function aceptarContraoferta(db, solId, idQuien) {
  const s = await getDoc(doc(db, 'serviciosenlinea', solId));
  const c = s.data()?.contraofertas?.[idQuien];
  if (!c) return;
  return updateDoc(doc(db, 'serviciosenlinea', solId), {
    estado: 'contraoferta_aceptada', aceptoContraofertaDe: idQuien, precioAcordado: c.precio, minutosLlegada: c.minutos,
    contraofertaAceptadaEn: new Date().toISOString(),
  });
}

// Precio con el que se agenda la cita de una oferta.
export const precioDeOferta = (s) => Number(s?.precioAcordado || s?.ofertaCliente || 0);
