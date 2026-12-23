// Mercados de la mesa. Los Step Index son índices sintéticos de Deriv: cada movimiento es un paso fijo, hacia arriba o
// hacia abajo con la misma probabilidad. Ninguna estrategia puede tener ventaja ahí; la mesa los muestra y lo dice.
const step = (n, simbolo, paso) => ({ id: `step${n}`, simbolo, nombre: `Step Index ${n}`, corto: `Step ${n}`, voz: `Step ${n}`, azar: true, paso, spread: paso });
export const MERCADOS = [
  { id: 'oro', simbolo: 'frxXAUUSD', nombre: 'Oro XAU/USD', corto: 'Oro', voz: 'oro', azar: false, spread: 0.3 },
  step(100, 'stpRNG', 0.1), step(200, 'stpRNG2', 0.2), step(300, 'stpRNG3', 0.3), step(400, 'stpRNG4', 0.4), step(500, 'stpRNG5', 0.5),
];
export const MERCADO = Object.fromEntries(MERCADOS.map((m) => [m.id, m]));
export const spreadDe = (aj, id) => (id === 'oro' ? aj.spread : aj.spreads?.[id] ?? MERCADO[id].spread);
// Opciones de simulación por mercado: los sintéticos no tienen sesiones ni noticias.
export const opcionesDe = (aj, id) => ({ spread: spreadDe(aj, id), activas: aj.activas, riesgo: aj.riesgo, capital: aj.capital, todoElDia: MERCADO[id].azar || aj.todoElDia, freno: aj.freno, objetivo: aj.objetivo, continuo: MERCADO[id].azar });
// Porcentaje de velas que cerraron al alza: en un 50/50 ronda el 50 %.
export function alzas(velas) { let s = 0; let n = 0; for (const v of velas) if (v.c !== v.o) { n++; if (v.c > v.o) s++; } return n ? (s / n) * 100 : 50; }
