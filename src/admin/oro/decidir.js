import { REGLAS } from './motor';
import { C, POR_ID, lado } from './formato';

// Qué hacer ahora mismo. Solo dice COMPRA o VENTA si el precio está vivo y la entrada sigue vigente.
export function decidir({ estado, sim, ests, activas, tick, formando, marco }) {
  if (estado !== 'vivo') return { titulo: estado === 'cerrado' ? 'CERRADO' : estado === 'conectando' || estado === 'cargando' ? 'CARGANDO' : 'SIN DATOS', color: C.gris, txt: estado === 'cerrado' ? 'Este mercado está cerrado. Aquí ves el último análisis.' : 'Sin precio en vivo no hay entradas.' };
  const { pos } = sim;
  if (pos) {
    const p = tick.p; const f = formando && formando.t >= pos.tSenal + marco ? formando : null; const alto = Math.max(p, f?.h ?? p); const bajo = Math.min(p, f?.l ?? p);
    const e = POR_ID[pos.id].nombre;
    if (pos.dir > 0 ? bajo <= pos.sl : alto >= pos.sl) return { titulo: 'SALIR', color: C.rojo, txt: `${e}: tocó el stop.`, pos };
    if (pos.dir > 0 ? alto >= pos.tp : bajo <= pos.tp) return { titulo: 'OBJETIVO', color: C.verde, txt: `${e}: llegó al objetivo.`, pos };
    const lejos = (p - pos.entrada) * pos.dir / pos.r; const reciente = tick.t < pos.tSenal + marco * 3;
    if (reciente && Math.abs(lejos) <= 0.25) return { titulo: lado(pos.dir), color: pos.dir > 0 ? C.verde : C.rojo, txt: `${e} completa. La entrada sigue vigente.`, pos, entra: true };
    return { titulo: 'EN CURSO', color: C.azul, txt: `${lado(pos.dir)} por ${e}. La entrada ya pasó: no la persigas.`, pos };
  }
  if (sim.parado) return { titulo: 'PARAR HOY', color: C.ambar, txt: `Tu freno diario está activo: ya van ${REGLAS.maxDia} operaciones o ${REGLAS.perdidasSeguidas} pérdidas seguidas. Puedes apagarlo en Ajustes.` };
  if (sim.bloqueo) return { titulo: 'BLOQUEADA', color: C.gris, txt: `${lado(sim.bloqueo.dir)} por ${POR_ID[sim.bloqueo.id].nombre}, descartada: ${sim.bloqueo.motivo}.` };
  const mejor = ests.filter((e) => activas.includes(e.id)).sort((a, b) => b.hechas / b.checks.length - a.hechas / a.checks.length)[0];
  const falta = mejor?.checks.find((c) => !c.ok);
  return { titulo: 'ESPERAR', color: C.ambar, txt: mejor ? `La más cercana es ${POR_ID[mejor.id].nombre} (${lado(mejor.dir).toLowerCase()}).${falta ? ` Falta: ${falta.txt.toLowerCase()}.` : ''}` : 'Activa al menos una estrategia.' };
}
