// Comparador de estrategias. Prueba muchas combinaciones, y por eso alguna saldrá bien por pura suerte.
// Para no engañarse: la historia se parte en dos por fecha. Con la parte antigua (60 %) se eligen hasta 3 finalistas
// y solo ellas se miden en la parte reciente (40 %), que no participó en la elección.
import { ESTRATEGIAS, buscarSenales, estadisticas, preparar, simular } from './motor.js';

export const PLAN = [[60, 15000], [300, 20000], [900, 20000]];
export const OBJETIVOS = [1, 2, 3];
const CORTE = 0.6; const FINALISTAS = 3; const MIN_ELEGIR = 50; const MIN_PROBAR = 30;
const Z = 2.13; // una cola al 5 % repartido entre 3 finalistas

export function resumen(ops) {
  const e = estadisticas(ops); const error = e.n > 1 ? e.margen / 1.96 : Infinity;
  let saldo = 0; let pico = 0; let caida = 0; for (const o of ops) { saldo += o.resultado; pico = Math.max(pico, saldo); caida = Math.max(caida, pico - saldo); }
  return { n: e.n, acierto: e.acierto, media: e.media, total: e.total, error, t: error > 0 && Number.isFinite(error) ? e.media / error : 0, caida };
}
export function juzgar(r) {
  if (r.n < MIN_PROBAR) return 'pocas';
  if (r.media - Z * r.error > 0) return 'pasa';
  return r.media > 0 ? 'dudosa' : 'falla';
}

// Todas las combinaciones de una temporalidad.
export function combinaciones(velas, marco, spread) {
  const x = preparar(velas); const senales = buscarSenales(x); const corte = velas[Math.floor(velas.length * CORTE)].t; const r = [];
  for (const { id } of ESTRATEGIAS) for (const todoElDia of [true, false]) for (const objetivo of OBJETIVOS) {
    const { ops } = simular(x, senales, { spread, activas: [id], todoElDia, objetivo, freno: false });
    r.push({ id, marco, todoElDia, objetivo, todo: resumen(ops), elegir: resumen(ops.filter((o) => o.tSale < corte)), probar: resumen(ops.filter((o) => o.tSenal >= corte)) });
  }
  return { lista: r, desde: velas[0].t, corte, hasta: velas[velas.length - 1].t };
}
// Finalistas: las mejores de la parte antigua, sin repetir la misma estrategia y temporalidad con otro ajuste.
export function finalistas(lista) {
  const vistas = new Set();
  return lista.filter((c) => c.elegir.n >= MIN_ELEGIR && c.elegir.media > 0).sort((a, b) => b.elegir.t - a.elegir.t)
    .filter((c) => { const k = `${c.id}${c.marco}`; if (vistas.has(k)) return false; vistas.add(k); return true; }).slice(0, FINALISTAS).map((c) => ({ ...c, juicio: juzgar(c.probar) }));
}
