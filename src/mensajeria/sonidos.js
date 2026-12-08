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

// ───────── Alerta de pedido nuevo: campanitas + voz ─────────
// Campanita: tono con armónicos que se apaga despacio, como una campana pequeña.
function campanita(c, frec, inicio, vol = 0.32) {
  [[1, 1], [2.76, 0.45], [5.4, 0.22]].forEach(([mult, peso]) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(frec * mult, inicio);
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(vol * peso, inicio + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + 1.1 / mult + 0.25);
    o.connect(g).connect(c.destination);
    o.start(inicio);
    o.stop(inicio + 1.5);
  });
}

export function sonarCampanitas() {
  const c = contexto();
  if (!c) return;
  const t = c.currentTime + 0.02;
  // Arpegio ascendente de campanitas, dos veces.
  [1319, 1568, 2093, 2637].forEach((f, i) => campanita(c, f, t + i * 0.13));
  [1319, 1568, 2093, 2637].forEach((f, i) => campanita(c, f, t + 0.7 + i * 0.13, 0.26));
}

// Voz: en la app Android usa el lector de voz del teléfono (el WebView no trae voces);
// en el navegador usa la síntesis de voz del propio navegador.
let ttsNativo = null;
async function hablarNativo(texto) {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return false;
  if (!ttsNativo) ttsNativo = (await import('@capacitor-community/text-to-speech')).TextToSpeech;
  await ttsNativo.speak({ text: texto, lang: 'es-CO', rate: 1.0, pitch: 1.0, volume: 1.0, category: 'playback' });
  return true;
}
function hablarNavegador(texto) {
  const s = window.speechSynthesis;
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'es-CO';
  const voz = s.getVoices().find((v) => v.lang?.toLowerCase().startsWith('es'));
  if (voz) u.voice = voz;
  u.rate = 1;
  u.volume = 1;
  s.speak(u);
}
export function hablar(texto) {
  hablarNativo(texto).then((ok) => { if (!ok) hablarNavegador(texto); }).catch(() => { try { hablarNavegador(texto); } catch { /* sin voz */ } });
}
export function callarVoz() {
  try { window.speechSynthesis?.cancel(); } catch { /* sin voz */ }
  if (ttsNativo) ttsNativo.stop().catch(() => {});
}

// Mientras la alerta está en pantalla: campanitas, la voz y vibración, repetido cada 4,5 s.
let alerta = null;
export function iniciarAlertaPedido(texto = 'Nuevo pedido recibido') {
  if (alerta) return;
  const ciclo = () => {
    sonarCampanitas();
    alerta.voz = setTimeout(() => hablar(texto), 1500);
    try { navigator.vibrate?.([300, 120, 300, 120, 500]); } catch { /* sin vibración */ }
  };
  alerta = { voz: null, id: null };
  ciclo();
  alerta.id = setInterval(ciclo, 4500);
}
export function detenerAlertaPedido() {
  if (!alerta) return;
  clearInterval(alerta.id);
  clearTimeout(alerta.voz);
  alerta = null;
  callarVoz();
  try { navigator.vibrate?.(0); } catch { /* sin vibración */ }
}
