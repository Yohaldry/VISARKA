// Facturación por barbero: un solo cálculo para el panel de barberos y el panel de admin.
// Cuenta lo facturado (no la ganancia) en los últimos 30 días hasta hoy:
//   · servicios registrados en la billetera (un «producido del día» suma sus servicios),
//   · citas finalizadas (de barbería, propias y a domicilio).
// Las citas pendientes, canceladas o en curso no cuentan.
import { useEffect, useMemo, useState } from 'react';
import { collection, getDoc, doc, onSnapshot, query, where } from 'firebase/firestore';
import { calcularNivel } from './niveles/niveles';
import { monedaDePais } from './ubicacion/moneda';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from './firebase';
import { calcularFinanzas, isoFecha } from '../barberias/utilBarberia';
import { esCorreoAdminMx } from '../mensajeria/mx';
import { paisDe, convertirMoneda } from './ubicacion/moneda';

export const DIAS_RANKING = 30;

// [desde, hasta] en formato AAAA-MM-DD: hoy y los 29 días anteriores.
export function rangoUltimosDias(dias = DIAS_RANKING, hoy = new Date()) {
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (dias - 1));
  return [isoFecha(desde), isoFecha(hoy)];
}

const norm = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const CAMPOS_ID = ['barberId', 'barberoId', 'barberoid', 'profesionalId', 'uid', 'barberEmail'];
const CAMPOS_NOMBRE = ['barberNombre', 'barberoNombre', 'nombreBarbero', 'profesionalNombre', 'barberoName'];

// Reconoce al barbero de cada registro por id, uid, correo o nombre (registros viejos traen solo el nombre).
export function unificarBarberos({ profesionales = [], citas = [], wallet = [] }) {
  const alias = new Map();
  profesionales.forEach((p) => {
    const nombreCompleto = [p.nombre, p.apellido].filter(Boolean).join(' ');
    [p.id, p.uid, p.userId, p.email, p.correo, p.nombre, p.nombreCompleto, nombreCompleto]
      .filter(Boolean).forEach((k) => { if (!alias.has(norm(k))) alias.set(norm(k), p.id); });
  });
  const resolver = (x) => {
    for (const c of [...CAMPOS_ID, ...CAMPOS_NOMBRE]) {
      const v = x[c];
      if (v && alias.has(norm(v))) return alias.get(norm(v));
    }
    const id = CAMPOS_ID.map((c) => x[c]).find(Boolean);
    if (id) return String(id);
    const nombre = CAMPOS_NOMBRE.map((c) => x[c]).find(Boolean);
    return nombre ? `nombre:${norm(nombre)}` : '';
  };
  return {
    citas: citas.map((c) => ({ ...c, barberoId: resolver(c), profesionalId: undefined, barberId: undefined })),
    registros: wallet.filter((w) => w.total !== undefined).map((w) => ({ ...w, barberId: resolver(w) })),
  };
}

// Propinas y comisiones por productos que registra el profesional: no van en el total de su quincena,
// pero sí le suman para subir en el ranking. Se leen por fechaHora (ISO) desde la fecha indicada.
export const COLECCIONES_EXTRA = ['propinas', 'comisiones'];
export const consultaExtra = (col, desde) => query(collection(db, col), where('fechaHora', '>=', desde));
export const extraDeDoc = (col) => (d) => {
  const x = d.data();
  const monto = col === 'propinas' ? Number(x.monto ?? x.valor ?? x.total) : Number(x.gananciaComision ?? x.montoComision ?? x.monto);
  return { tipo: col, barberoId: x.barberoId || x.barberId || '', fecha: String(x.fecha || x.fechaHora || '').slice(0, 10), monto: Number.isFinite(monto) ? monto : 0 };
};
// Suma por profesional (y por tipo) dentro del rango.
function extrasPorBarbero(extras = [], rango) {
  const [desde, hasta] = rango || [];
  const m = new Map();
  extras.forEach((e) => {
    if (!e?.barberoId || !(e.monto > 0)) return;
    if (desde && (e.fecha < desde || e.fecha > hasta)) return;
    const a = m.get(e.barberoId) || { propinas: 0, comisiones: 0 };
    a[e.tipo === 'propinas' ? 'propinas' : 'comisiones'] += e.monto;
    m.set(e.barberoId, a);
  });
  return m;
}

// Filas por barbero ordenadas de mayor a menor facturación.
// El nivel guardado solo se actualiza cuando el profesional abre su panel. Para que el ranking
// nunca muestre un nivel por debajo de lo que él mismo ve (servicios y facturación del periodo),
// toma el mayor entre el guardado y el que alcanzan esos números.
function conNivelMinimo(perfil, servicios, facturado) {
  if (!perfil || String(perfil.id || '').startsWith('nombre:')) return perfil;
  const moneda = perfil.moneda || monedaDePais(perfil.pais) || 'COP';
  const calc = calcularNivel({ finalizadas: servicios, facturado }, 'profesional', moneda);
  if ((perfil.nivel?.n ?? -1) >= calc.nivel.n) return perfil;
  return { ...perfil, nivel: { n: calc.nivel.n, id: calc.nivel.id, nombre: calc.nivel.nombre, puntos: calc.puntos } };
}

export function calcularRanking({ profesionales = [], citas = [], wallet = [], extras = [] }, rango = rangoUltimosDias()) {
  const u = unificarBarberos({ profesionales, citas, wallet });
  const r = calcularFinanzas({ citas: u.citas, registros: u.registros, gastos: [], equipo: profesionales, rango });
  const ext = extrasPorBarbero(extras, rango);
  const idsConFila = new Set(r.barberos.map((b) => b.barbero.id));
  // Quien solo tiene propinas o comisiones en el periodo también entra.
  profesionales.forEach((p) => { if (ext.has(p.id) && !idsConFila.has(p.id)) r.barberos.push({ barbero: p, servicios: 0, bruto: 0, comision: 0, propinas: 0 }); });
  // Las cuentas inhabilitadas (por el admin o en pausa por inactividad) no entran al ranking.
  const filas = r.barberos
    .map((b) => {
      const e = ext.get(b.barbero.id) || { propinas: 0, comisiones: 0 };
      // Propinas: las registradas por el profesional y las de citas finalizadas por el establecimiento.
      const propinas = e.propinas + (Number(b.propinas) || 0);
      return { ...b, propinasTotal: propinas, comisionesProductos: e.comisiones, totalRanking: b.bruto + propinas + e.comisiones };
    })
    .filter((b) => b.totalRanking > 0 && !b.barbero.inhabilitado)
    .map((b) => ({
      id: b.barbero.id,
      perfil: b.barbero,
      nombre: String(b.barbero.id).startsWith('nombre:') ? String(b.barbero.id).slice(7).replace(/\b\w/g, (l) => l.toUpperCase())
        : [b.barbero.nombre, b.barbero.apellido].filter(Boolean).join(' ') || 'Barbero',
      foto: b.barbero.foto || b.barbero.fotoPerfil || '',
      // Lo que cuenta para el puesto: servicios + propinas + comisiones por productos.
      facturado: b.totalRanking,
      bruto: b.bruto,
      propinas: b.propinasTotal,
      comisiones: b.comisionesProductos,
      servicios: b.servicios,
      ganancia: b.comision,
      ticket: b.servicios ? Math.round(b.bruto / b.servicios) : 0,
    }))
    .map((f) => ({ ...f, perfil: conNivelMinimo(f.perfil, f.servicios, f.bruto) }))
    .sort((a, b) => b.facturado - a.facturado || b.servicios - a.servicios);
  const total = filas.reduce((a, f) => a + f.facturado, 0);
  filas.forEach((f) => { f.participacion = total ? Math.round((f.facturado / total) * 1000) / 10 : 0; });
  return { filas, total, servicios: filas.reduce((a, f) => a + f.servicios, 0), rango };
}

// Panel de barberos: escucha los últimos 30 días de toda la plataforma.
export function useRankingFacturacion(activo = true) {
  const rango = useMemo(() => rangoUltimosDias(), []);
  const [wallet, setWallet] = useState(null);
  const [citas, setCitas] = useState(null);
  const [profesionales, setProfesionales] = useState(null);
  const [extras, setExtras] = useState({});
  // Cuáles llegaron confirmadas por el servidor (no la copia guardada en el teléfono, que puede
  // estar incompleta) y sin error. Solo con las tres se compara el puesto para el ascenso.
  const [confirmados, setConfirmados] = useState({});
  useEffect(() => {
    if (!activo) return undefined;
    const [desde, hasta] = rango;
    const marcar = (k, ok) => setConfirmados((c) => (c[k] === ok ? c : { ...c, [k]: ok }));
    const fallo = (k, set) => (e) => { console.error('Ranking:', e); marcar(k, false); set([]); };
    const oir = (k, q, set, mapa) => onSnapshot(q, { includeMetadataChanges: true }, (s) => { set(s.docs.map(mapa)); marcar(k, !s.metadata.fromCache); }, fallo(k, set));
    const subs = [
      oir('wallet', query(collection(db, 'wallet'), where('fecha', '>=', desde), where('fecha', '<=', `${hasta}`)), setWallet, (d) => d.data()),
      oir('citas', query(collection(db, 'citas'), where('fecha', '>=', desde), where('fecha', '<=', `${hasta}`)), setCitas, (d) => d.data()),
      oir('profesionales', collection(db, 'profesionales'), setProfesionales, (d) => ({ id: d.id, ...d.data() })),
      ...COLECCIONES_EXTRA.map((col) => oir(col, consultaExtra(col, desde), (lista) => setExtras((x) => ({ ...x, [col]: lista })), extraDeDoc(col))),
    ];
    return () => subs.forEach((x) => x());
  }, [activo, rango]);
  const extrasListos = COLECCIONES_EXTRA.every((col) => extras[col]);
  const listo = wallet && citas && profesionales && extrasListos;
  const delServidor = Boolean(listo && confirmados.wallet && confirmados.citas && confirmados.profesionales && COLECCIONES_EXTRA.every((col) => confirmados[col]));
  const datos = useMemo(() => (listo ? calcularRanking({ profesionales, citas, wallet, extras: COLECCIONES_EXTRA.flatMap((col) => extras[col]) }, rango) : null), [listo, profesionales, citas, wallet, extras, rango]);
  return { cargando: !listo, delServidor, ...(datos || { filas: [], total: 0, servicios: 0, rango }) };
}

// ¿La sesión del panel es la del dueño de VISARKA?
export function useEsAdmin() {
  const [es, setEs] = useState(false);
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) { setEs(false); return; }
    try {
      if (await esCorreoAdminMx(u.email)) { setEs(true); return; }
      if ((await getDoc(doc(db, 'admins', u.uid))).exists()) { setEs(true); return; }
      // El jefe de operaciones también ve todo el ranking (montos y servicios).
      const jefe = await getDoc(doc(db, 'jefesOperacion', u.uid));
      setEs(jefe.exists() && jefe.data().activo !== false);
    } catch { setEs(false); }
  }), []);
  return es;
}

// Alcance del ranking: establecimiento, ciudad, país o mundial.
export const ALCANCES_RANKING = [
  { id: 'establecimiento', texto: 'Mi establecimiento', corto: 'Equipo' },
  { id: 'ciudad', texto: 'Mi ciudad', corto: 'Ciudad' },
  { id: 'pais', texto: 'Mi país', corto: 'País' },
  { id: 'mundo', texto: 'Mundial', corto: 'Mundial' },
];
// Filtra por alcance y lleva todos los montos a la moneda de quien mira (en mundial convierte entre monedas).
export function filtrarRanking(datos, { alcance = 'ciudad', pais = '', ciudad = '', establecimientoId = '', equipoIds = null, tasas } = {}) {
  const miPais = paisDe(pais);
  const destino = miPais.moneda;
  const miCiudad = norm(ciudad);
  const filas = (datos?.filas || []).filter((f) => {
    const p = f.perfil || {};
    if (alcance === 'establecimiento') {
      if (equipoIds) return equipoIds.has(f.id);
      return Boolean(establecimientoId) && (p.establecimientoId === establecimientoId || f.id === establecimientoId);
    }
    if (alcance === 'mundo') return true;
    if (paisDe(p.pais).id !== miPais.id) return false;
    if (alcance === 'pais') return true;
    return Boolean(miCiudad) && norm(p.ciudad) === miCiudad;
  }).map((f) => {
    const origen = paisDe(f.perfil?.pais).moneda;
    const c = (v) => convertirMoneda(v, origen, destino, tasas);
    return { ...f, monedaOrigen: origen, convertido: origen !== destino, facturado: c(f.facturado), ganancia: c(f.ganancia), ticket: c(f.ticket) };
  }).sort((a, b) => b.facturado - a.facturado || b.servicios - a.servicios);
  const total = filas.reduce((a, f) => a + f.facturado, 0);
  filas.forEach((f) => { f.participacion = total ? Math.round((f.facturado / total) * 1000) / 10 : 0; });
  return { filas, total, servicios: filas.reduce((a, f) => a + f.servicios, 0), moneda: destino, alcance };
}

export const pesosRanking = (n = 0) => `$${Math.round(n).toLocaleString('es-CO')}`;
