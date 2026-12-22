// Sonido de la alerta de entrada: sirena fuerte que se repite hasta que se confirma, y una voz que dice la entrada.
let ctx = null; let salida = null;

// Los navegadores solo dejan sonar después de un toque; se llama en cada toque mientras el sonido esté activo.
export function prepararAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: suena aunque esté en silencio
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 12; salida = ctx.createGain(); salida.gain.value = 1; salida.connect(comp).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch { /* sin audio */ }
}
function nota(f, t, dura, tipo, vol) {
  const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = tipo; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol, t + dura * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(g).connect(salida); o.start(t); o.stop(t + dura + 0.02);
}
export function sonar(dir) {
  prepararAudio(); if (!ctx) return;
  const t = ctx.currentTime + 0.03; const tonos = dir > 0 ? [880, 1109, 1319, 1760] : [1760, 1319, 1109, 880];
  [0, 0.62].forEach((d) => tonos.forEach((f, i) => { nota(f, t + d + i * 0.13, 0.15, 'square', 0.5); nota(f / 2, t + d + i * 0.13, 0.15, 'sawtooth', 0.35); }));
  try { navigator.vibrate?.([300, 100, 300, 100, 500]); } catch { /* sin vibración */ }
}
export function alarma(dir, frase) {
  let n = 0; sonar(dir); const r = setInterval(() => { if (++n > 8) clearInterval(r); else sonar(dir); }, 2600);
  const voz = setTimeout(() => { try { const u = new SpeechSynthesisUtterance(frase); u.lang = 'es-MX'; u.volume = 1; u.rate = 0.98; window.speechSynthesis.speak(u); } catch { /* sin voz */ } }, 1350);
  return () => { clearInterval(r); clearTimeout(voz); try { window.speechSynthesis?.cancel(); navigator.vibrate?.(0); } catch { /* nada */ } };
}
