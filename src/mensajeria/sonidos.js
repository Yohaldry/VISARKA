// Sonidos de Mensajería Express, generados con Web Audio (no se descarga ningún archivo).
// Los navegadores solo dejan sonar audio después de un toque del usuario: por eso
// `desbloquearAudio` se llama al conectarse o al tocar "Activar sonido".

let ctx = null;
let alarma = null;

function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function desbloquearAudio() {
  const c = contexto();
  if (!c) return false;
  // Un sonido silencioso deja el audio habilitado en iOS.
  const o = c.createOscillator();
  const g = c.createGain();
  g.gain.value = 0.0001;
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + 0.02);
  return true;
}
export const audioListo = () => !!ctx && ctx.state === 'running';

function tono(c, { frec, inicio, dur, vol = 0.5, tipo = 'square', hasta }) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frec, inicio);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, inicio + dur);
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.015);
  g.gain.setValueAtTime(vol, inicio + dur - 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  o.connect(g).connect(c.destination);
  o.start(inicio);
  o.stop(inicio + dur + 0.02);
}

// Campanita para el panel de VISARKA cuando llega un pedido por aprobar.
export function sonarCampana() {
  const c = contexto();
  if (!c) return;
  const t = c.currentTime + 0.02;
  [[880, 0], [1175, 0.14], [1568, 0.28]].forEach(([f, d]) => tono(c, { frec: f, inicio: t + d, dur: 0.32, vol: 0.38, tipo: 'triangle' }));
  [[880, 0.8], [1175, 0.94], [1568, 1.08]].forEach(([f, d]) => tono(c, { frec: f, inicio: t + d, dur: 0.32, vol: 0.3, tipo: 'triangle' }));
}

// Alarma fuerte e insistente para el domiciliario: suena en ciclos hasta detenerla.
export function iniciarAlarma() {
  const c = contexto();
  if (!c || alarma) return;
  const ciclo = () => {
    const t = c.currentTime + 0.02;
    for (let i = 0; i < 4; i += 1) {
      tono(c, { frec: 960, inicio: t + i * 0.26, dur: 0.18, vol: 0.85, tipo: 'square', hasta: 1320 });
    }
    tono(c, { frec: 1480, inicio: t + 1.1, dur: 0.42, vol: 0.8, tipo: 'sawtooth', hasta: 1900 });
    try { navigator.vibrate?.([400, 120, 400, 120, 700]); } catch { /* sin vibración */ }
  };
  ciclo();
  alarma = setInterval(ciclo, 2000);
}
export function detenerAlarma() {
  if (alarma) clearInterval(alarma);
  alarma = null;
  try { navigator.vibrate?.(0); } catch { /* sin vibración */ }
}
export const alarmaSonando = () => !!alarma;

// Confirmación corta (pedido aceptado, entregado).
export function sonarExito() {
  const c = contexto();
  if (!c) return;
  const t = c.currentTime + 0.02;
  tono(c, { frec: 660, inicio: t, dur: 0.14, vol: 0.3, tipo: 'sine' });
  tono(c, { frec: 990, inicio: t + 0.12, dur: 0.24, vol: 0.3, tipo: 'sine' });
}

// Título de la pestaña que parpadea para llamar la atención cuando está en segundo plano.
let parpadeo = null;
export function parpadearTitulo(texto) {
  if (parpadeo) return;
  const original = document.title;
  let on = false;
  parpadeo = { original, id: setInterval(() => { on = !on; document.title = on ? texto : original; }, 900) };
}
export function detenerTitulo() {
  if (!parpadeo) return;
  clearInterval(parpadeo.id);
  document.title = parpadeo.original;
  parpadeo = null;
}
