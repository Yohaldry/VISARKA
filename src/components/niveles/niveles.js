// Niveles y logros de VISARKA para profesionales y establecimientos.
// El nivel sale de los puntos que suman las citas finalizadas, lo facturado, las reservas en línea
// y los domicilios. El primer nivel se gana con las 10 primeras citas finalizadas.
import { convertirMoneda } from '../ubicacion/moneda';

// Niveles (de menor a mayor). `min` son puntos; `citas` es el mínimo de citas finalizadas.
// Los establecimientos tienen un equipo detrás: sus metas se multiplican por ESCALA_EST.
export const NIVELES = [
  { n: 0, id: 'semilla', nombre: 'Semilla', lema: 'Tu camino en VISARKA empieza aquí', min: 0, citas: 0, icono: 'Sprout', degradado: 'from-slate-400 via-slate-500 to-slate-600', brillo: '#94a3b8', suave: 'bg-slate-100 text-slate-700' },
  { n: 1, id: 'bronce', nombre: 'Bronce', lema: 'Ya despegaste: tus primeras 10 citas', min: 100, citas: 10, icono: 'Medal', degradado: 'from-amber-600 via-orange-500 to-amber-700', brillo: '#f59e0b', suave: 'bg-orange-50 text-orange-700' },
  { n: 2, id: 'plata', nombre: 'Plata', lema: 'Clientes que vuelven y una agenda que se mueve', min: 1200, citas: 50, icono: 'Award', degradado: 'from-slate-300 via-sky-300 to-slate-500', brillo: '#7dd3fc', suave: 'bg-sky-50 text-sky-700' },
  { n: 3, id: 'oro', nombre: 'Oro', lema: 'Un referente en tu ciudad', min: 5000, citas: 150, icono: 'Trophy', degradado: 'from-yellow-300 via-amber-400 to-orange-500', brillo: '#fbbf24', suave: 'bg-amber-50 text-amber-700' },
  { n: 4, id: 'platino', nombre: 'Platino', lema: 'Élite: tu agenda no se detiene', min: 15000, citas: 400, icono: 'Gem', degradado: 'from-cyan-300 via-teal-400 to-emerald-500', brillo: '#2dd4bf', suave: 'bg-teal-50 text-teal-700' },
  { n: 5, id: 'diamante', nombre: 'Diamante', lema: 'Lo mejor de lo mejor', min: 40000, citas: 1000, icono: 'Diamond', degradado: 'from-sky-400 via-indigo-500 to-fuchsia-500', brillo: '#818cf8', suave: 'bg-indigo-50 text-indigo-700' },
  { n: 6, id: 'leyenda', nombre: 'Leyenda VISARKA', lema: 'Una marca que todos conocen', min: 100000, citas: 2500, icono: 'Crown', degradado: 'from-fuchsia-500 via-rose-500 to-amber-400', brillo: '#f472b6', suave: 'bg-fuchsia-50 text-fuchsia-700' },
];
export const ESCALA_EST = 2.5;

// Puntos por cada cosa (la facturación se mide en dólares para que todos los países compitan igual).
export const PUNTOS = { finalizadas: 10, usd: 0.5, enLinea: 15, domFin: 25, domAg: 5 };

// Logros: cada uno con 5 metas, de la más básica a la más avanzada.
export const LOGROS = [
  { id: 'finalizadas', titulo: 'Citas finalizadas', icono: 'CalendarCheck2', color: 'from-emerald-400 to-teal-500', metas: [10, 50, 150, 400, 1000] },
  { id: 'facturado', titulo: 'Facturación', icono: 'Wallet', color: 'from-sky-400 to-blue-600', metas: [500, 2000, 8000, 20000, 50000], dinero: true },
  { id: 'enLinea', titulo: 'Reservas en línea', icono: 'Smartphone', color: 'from-violet-400 to-fuchsia-500', metas: [5, 25, 80, 200, 500] },
  { id: 'domAg', titulo: 'Domicilios agendados', icono: 'CalendarClock', color: 'from-orange-400 to-rose-500', metas: [5, 20, 60, 150, 400] },
  { id: 'domFin', titulo: 'Domicilios finalizados', icono: 'Bike', color: 'from-amber-400 to-orange-500', metas: [5, 20, 60, 150, 400] },
];
export const NOMBRE_META = ['Inicial', 'Intermedio', 'Avanzado', 'Experto', 'Maestro'];

const escala = (tipo) => (tipo === 'establecimiento' ? ESCALA_EST : 1);
const redondear = (v) => (v >= 1000 ? Math.round(v / 100) * 100 : Math.round(v));
export const nivelesDe = (tipo) => NIVELES.map((l) => ({ ...l, min: redondear(l.min * escala(tipo)), citas: redondear(l.citas * escala(tipo)) }));
export const logrosDe = (tipo) => LOGROS.map((l) => ({ ...l, metas: l.metas.map((m) => redondear(m * escala(tipo))) }));

// ── Clasificar citas ──
const estado = (c) => {
  const e = String(c.estado || '').toLowerCase().trim();
  if (['finalizada', 'finalizado', 'completada', 'completado'].includes(e) || String(c.etapa || '').toLowerCase() === 'finalizada') return 'finalizada';
  if (['cancelada', 'cancelado', 'rechazada', 'expirada', 'inasistente'].includes(e)) return 'cancelada';
  return 'abierta';
};
// Reservada por el cliente mismo: por un enlace de reservas, desde la app o pedida en vivo.
export const esEnLinea = (c) => /^link_/.test(String(c.tipoReserva || '')) || ['serviciosenlinea', 'enlace', 'cliente', 'app'].includes(c.origen) || Boolean(c.reservaInvitado || c.solicitudId);
export const esDomicilio = (c, tipo) => c.esDomicilio || c.tipo === 'domicilio' || c.origen === 'serviciosenlinea' || Boolean(c.solicitudId)
  || (tipo === 'profesional' && !c.establecimientoId && c.origen !== 'barberia');
const precio = (c) => {
  for (const v of [c.precioTotal, c.precio, c.total, c.valor]) {
    if (typeof v === 'number' && v > 0) return v;
    if (typeof v === 'string') { const n = Number(v.replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')); if (n > 0) return n; }
  }
  return (c.servicios || []).reduce((a, s) => a + (Number(s.precio) || 0) * (Number(s.cantidad) || 1), 0);
};
const cantidad = (c) => {
  if (Number(c.cantidadServicios) > 0) return Number(c.cantidadServicios);
  const s = c.servicios;
  if (Array.isArray(s) && s.length) return s.reduce((a, x) => a + (Number(x.cantidad) || 1), 0);
  return Number(c.cantidadServicios) || 1;
};

// Métricas a partir de citas (y registros manuales: wallet), en la moneda de la cuenta.
export function metricasDe({ citas = [], registros = [], tipo }) {
  const m = { finalizadas: 0, facturado: 0, enLinea: 0, domFin: 0, domAg: 0 };
  citas.forEach((c) => {
    if (c.esBloqueo || c.origen === 'bloqueo') return;
    const e = estado(c);
    const dom = esDomicilio(c, tipo);
    if (e !== 'cancelada') {
      if (esEnLinea(c)) m.enLinea += 1;
      if (dom) m.domAg += 1;
    }
    if (e === 'finalizada') {
      m.finalizadas += cantidad(c);
      m.facturado += precio(c);
      if (dom) m.domFin += 1;
    }
  });
  registros.forEach((r) => {
    const e = String(r.estado || '').toLowerCase().trim();
    if (['pendiente', 'en curso', 'en_curso', 'cancelado', 'cancelada'].includes(e)) return;
    m.finalizadas += cantidad(r);
    m.facturado += Number(r.total) || 0;
  });
  return m;
}

// Nivel, puntos y progreso. `moneda` es la moneda de la cuenta (COP, USD, MXN…).
export function calcularNivel(m, tipo, moneda = 'COP', tasas) {
  const usd = convertirMoneda(m.facturado || 0, moneda, 'USD', tasas);
  const puntos = Math.round((m.finalizadas || 0) * PUNTOS.finalizadas + usd * PUNTOS.usd + (m.enLinea || 0) * PUNTOS.enLinea + (m.domFin || 0) * PUNTOS.domFin + (m.domAg || 0) * PUNTOS.domAg);
  const lista = nivelesDe(tipo);
  let actual = lista[0];
  for (const l of lista) if (puntos >= l.min && (m.finalizadas || 0) >= l.citas) actual = l;
  const siguiente = lista[actual.n + 1] || null;
  const progreso = !siguiente ? 100
    : Math.min(100, Math.round(Math.min(
      (puntos - actual.min) / Math.max(1, siguiente.min - actual.min),
      (m.finalizadas || 0) / Math.max(1, siguiente.citas),
    ) * 100));
  const valores = { ...m, facturado: usd };
  const logros = logrosDe(tipo).map((l) => {
    const v = valores[l.id] || 0;
    const hechos = l.metas.filter((x) => v >= x).length;
    const prox = l.metas[hechos];
    const ant = hechos ? l.metas[hechos - 1] : 0;
    return { ...l, valor: v, hechos, prox, avance: prox ? Math.max(0, Math.min(100, ((v - ant) / (prox - ant)) * 100)) : 100 };
  });
  return {
    nivel: actual, siguiente, puntos, progreso, logros, usd, metricas: m,
    faltan: siguiente ? { puntos: Math.max(0, siguiente.min - puntos), citas: Math.max(0, siguiente.citas - (m.finalizadas || 0)) } : null,
    totalLogros: logros.reduce((a, l) => a + l.hechos, 0),
  };
}
