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
const DESCANSOS_HABITUALES = 2;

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
  return { base, factor, ultima: previas[0], meta: redondear(base * factor) };
};

const dosDig = (n) => String(n).padStart(2, '0');
export const fechaQuincena = (q, dia) => `${q.anio}-${dosDig(q.mes + 1)}-${dosDig(dia)}`;
// Días de la quincena (yyyy-mm-dd) para elegir descansos.
export const diasDeQuincena = (q) => Array.from({ length: q.dias }, (_, i) => fechaQuincena(q, q.desde + i));
// Descansos válidos de una quincena (solo fechas que caen en ella).
export const descansosDe = (descansos, idx) => {
  const l = descansos?.[idx];
  if (!Array.isArray(l)) return null;
  const q = datosQuincena(idx); const validas = new Set(diasDeQuincena(q));
  return l.filter((f) => validas.has(f));
};

// descansos: { [indiceQuincena]: ['yyyy-mm-dd', ...] } — los días que el profesional no trabaja.
export function analizarMetas(ingresos, porcentaje = 0, hoy = new Date(), descansos = {}) {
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
  const calcBase = metaPara(idxHoy, totales);
  const libres = descansosDe(descansos, idxHoy) || [];
  const diasTrabajo = Math.max(1, actual.dias - libres.length);
  // La meta se ajusta a los días que de verdad se trabajan (comparado con lo que se trabajó antes).
  // Si una quincena anterior no tiene descansos marcados se asumen los habituales (2 días), para no
  // castigar al que sí los marca como si antes hubiera trabajado todos los días.
  const ratioDe = (i) => { const l = descansosDe(descansos, i); const q = datosQuincena(i); return Math.max(1, q.dias - (l ? l.length : DESCANSOS_HABITUALES)) / q.dias; };
  const previasR = []; for (let i = idxHoy - 1; i >= idxHoy - 3; i--) previasR.push(ratioDe(i));
  const ratioPrev = previasR.reduce((a, b) => a + b, 0) / previasR.length;
  // Si en esta quincena aún no marcó descansos, también se asumen los habituales.
  const definidoHoy = Array.isArray(descansos?.[idxHoy]);
  const diasAjuste = definidoHoy ? diasTrabajo : Math.max(1, actual.dias - DESCANSOS_HABITUALES);
  const ajuste = (diasAjuste / actual.dias) / (ratioPrev || 1);
  // La meta nunca queda por debajo de lo que ganó en su última quincena con ingresos.
  const calc = calcBase ? (() => {
    const ajustada = redondear(calcBase.meta * Math.min(1.25, ajuste));
    // Con muchos más descansos de lo normal, el piso también baja en proporción.
    const piso = redondear((calcBase.ultima || 0) * (ajuste < 0.85 ? ajuste : 1));
    const meta = Math.max(ajustada, piso);
    return { ...calcBase, meta, porDescanso: ajustada < calcBase.meta && meta < calcBase.meta, porPiso: piso > ajustada };
  })() : null;

  const historial = [];
  for (let i = idxHoy - 1; i >= idxHoy - 6; i--) {
    const q = datosQuincena(i);
    const total = totales.get(i) || 0;
    const m = metaPara(i, totales);
    if (!total && !m) continue;
    historial.push({ ...q, total, meta: m?.meta || 0, cumplida: m ? total >= m.meta : null });
  }

  const descanso = { dias: libres, cantidad: libres.length, diasTrabajo, definido: Array.isArray(descansos?.[idxHoy]) };
  if (!calc) {
    return { listo: false, actual, ganado, historial, descanso };
  }

  const libresSet = new Set(libres);
  const hoyNum = Math.min(actual.hasta, Math.max(actual.desde, hoy.getDate()));
  let trabajados = 0; let restantesT = 0;
  for (let d = actual.desde; d <= actual.hasta; d++) {
    if (libresSet.has(fechaQuincena(actual, d))) continue;
    if (d <= hoyNum) trabajados++;
    if (d >= hoyNum) restantesT++;
  }
  const diaHoy = Math.max(1, trabajados);
  const restantes = Math.max(1, restantesT);
  const esperado = (calc.meta * trabajados) / diasTrabajo;
  const progreso = Math.min(100, (ganado / calc.meta) * 100);
  const proyeccion = (ganado / diaHoy) * diasTrabajo;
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
    aumento: Math.round((calc.meta / Math.max(1, calc.base) - 1) * 100),
    ultimaQuincena: calc.ultima,
    ajustePorDescanso: !!calc.porDescanso,
    pisoUltima: !!calc.porPiso,
    progreso,
    esperado,
    adelantado: ganado >= esperado,
    diferencia: ganado - esperado,
    proyeccion,
    falta,
    porDia: redondear(falta / restantes),
    metaDiaria: redondear(calc.meta / diasTrabajo),
    descanso,
    diaHoy,
    restantes,
    ultima,
    racha,
    historial,
  };
}
