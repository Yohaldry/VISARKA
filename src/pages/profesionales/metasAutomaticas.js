// Metas automáticas y escalables por quincena.
// Toma lo que el profesional ganó en sus quincenas anteriores y le propone una meta
// entre un 20 % y un 30 % más alta para la quincena en curso.

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const fechaDe = (item) => {
  const raw = item?.fecha || item?.date || item?.createdAt || item?.created_at;
  if (!raw) return null;
  if (typeof raw === 'object' && typeof raw.toDate === 'function') return raw.toDate();
  const s = String(raw);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const indiceQuincena = (d) => d.getFullYear() * 24 + d.getMonth() * 2 + (d.getDate() <= 15 ? 0 : 1);

export const datosQuincena = (idx) => {
  const anio = Math.floor(idx / 24);
  const mes = Math.floor((idx % 24) / 2);
  const segunda = idx % 2 === 1;
  const ultimo = new Date(anio, mes + 1, 0).getDate();
  return {
    idx, anio, mes, segunda,
    desde: segunda ? 16 : 1,
    hasta: segunda ? ultimo : 15,
    dias: segunda ? ultimo - 15 : 15,
    nombre: `${segunda ? '16' : '1'}–${segunda ? ultimo : 15} ${MESES[mes]}`,
  };
};

const redondear = (v) => {
  if (v >= 100000) return Math.round(v / 5000) * 5000;
  if (v >= 10000) return Math.round(v / 1000) * 1000;
  if (v >= 100) return Math.round(v / 5) * 5;
  return Math.round(v);
};

// Base ponderada de las últimas quincenas con ingresos (la más reciente pesa más).
const PESOS = [0.5, 0.3, 0.2];

const metaPara = (idx, totales) => {
  const previas = [];
  for (let i = idx - 1; i >= idx - 12 && previas.length < 3; i--) {
    if ((totales.get(i) || 0) > 0) previas.push(totales.get(i));
  }
  if (!previas.length) return null;
  const pesos = PESOS.slice(0, previas.length);
  const suma = pesos.reduce((a, b) => a + b, 0);
  const base = previas.reduce((acc, v, i) => acc + v * pesos[i], 0) / suma;
  // Si la última quincena superó a las anteriores, el reto sube al 30 %; si bajó, al 20 %.
  let factor = 1.25;
  if (previas.length >= 2) {
    const resto = previas.slice(1).reduce((a, b) => a + b, 0) / (previas.length - 1);
    factor = previas[0] >= resto ? 1.3 : 1.2;
  }
  return { base, factor, meta: redondear(base * factor) };
};

export function analizarMetas(ingresos, porcentaje = 0, hoy = new Date()) {
  const pct = Number(porcentaje) || 0;
  const totales = new Map();
  (ingresos || []).forEach((it) => {
    const d = fechaDe(it);
    if (!d) return;
    const g = it.ganancias !== undefined && it.ganancias !== null && it.ganancias !== ''
      ? Number(it.ganancias) || 0
      : ((Number(it.total) || 0) * pct) / 100;
    const k = indiceQuincena(d);
    totales.set(k, (totales.get(k) || 0) + g);
  });

  const idxHoy = indiceQuincena(hoy);
  const actual = datosQuincena(idxHoy);
  const ganado = totales.get(idxHoy) || 0;
  const calc = metaPara(idxHoy, totales);

  const historial = [];
  for (let i = idxHoy - 1; i >= idxHoy - 6; i--) {
    const q = datosQuincena(i);
    const total = totales.get(i) || 0;
    const m = metaPara(i, totales);
    if (!total && !m) continue;
    historial.push({ ...q, total, meta: m?.meta || 0, cumplida: m ? total >= m.meta : null });
  }

  if (!calc) {
    return { listo: false, actual, ganado, historial };
  }

  const diaHoy = Math.min(actual.dias, hoy.getDate() - actual.desde + 1);
  const restantes = Math.max(1, actual.dias - diaHoy + 1);
  const esperado = (calc.meta * diaHoy) / actual.dias;
  const progreso = Math.min(100, (ganado / calc.meta) * 100);
  const proyeccion = diaHoy > 0 ? (ganado / diaHoy) * actual.dias : 0;
  const falta = Math.max(0, calc.meta - ganado);
  const ultima = historial.find((h) => h.total > 0);
  const rachas = historial.filter((h) => h.cumplida !== null);
  let racha = 0;
  for (const h of rachas) { if (h.cumplida) racha++; else break; }

  return {
    listo: true,
    actual,
    ganado,
    meta: calc.meta,
    base: calc.base,
    aumento: Math.round((calc.factor - 1) * 100),
    progreso,
    esperado,
    adelantado: ganado >= esperado,
    diferencia: ganado - esperado,
    proyeccion,
    falta,
    porDia: redondear(falta / restantes),
    metaDiaria: redondear(calc.meta / actual.dias),
    diaHoy,
    restantes,
    ultima,
    racha,
    historial,
  };
}
