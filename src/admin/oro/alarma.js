// Sonido de la alerta de entrada. Usa un reproductor de audio normal (no sintetizador en vivo): en el iPhone suena
// por el canal de multimedia. El navegador exige un toque previo en la página; `audioListo` dice si ya se cumplió.
import { useSyncExternalStore } from 'react';

export const TONOS = [['suave', 'Suave'], ['cristal', 'Cristal'], ['fuerte', 'Fuerte']];
const HZ = 32000; const cache = new Map();

function wav(muestras) {
  const b = new DataView(new ArrayBuffer(44 + muestras.length * 2)); const txt = (p, s) => [...s].forEach((c, i) => b.setUint8(p + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); b.setUint32(4, 36 + muestras.length * 2, true); txt(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, HZ, true); b.setUint32(28, HZ * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); txt(36, 'data'); b.setUint32(40, muestras.length * 2, true);
  muestras.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true)); return new Blob([b.buffer], { type: 'audio/wav' });
}
// Notas con entrada gradual y cola larga; después queda silencio hasta la siguiente repetición. Compra sube, venta baja.
// `Fuerte` es para quien necesite oírla desde lejos.
export function muestrasDe(tono, dir) {
  const T = {
    suave: { dura: 4, notas: [523, 659, 784], paso: 0.24, largo: 1.5, ataque: 0.02, decae: 3, pico: 0.42, parciales: [[1, 1, 0], [2, 0.22, 3], [4, 0.06, 9]] },
    cristal: { dura: 4, notas: [1047, 1319, 1568], paso: 0.2, largo: 1.6, ataque: 0.01, decae: 3.2, pico: 0.36, parciales: [[1, 1, 0], [2, 0.18, 4], [2.76, 0.1, 8]] },
    fuerte: { dura: 3, notas: [1047, 1319, 1568, 2093], paso: 0.17, largo: 0.8, ataque: 0.005, decae: 3.2, pico: 0.9, parciales: [[1, 1, 0], [2, 0.55, 2], [2.76, 0.4, 5]] },
  }[tono];
  const s = new Float32Array(Math.round(HZ * T.dura)); const notas = dir > 0 ? T.notas : [...T.notas].reverse();
  notas.forEach((f, k) => {
    const a = Math.round(k * T.paso * HZ); const n = Math.min(s.length - a, Math.round(T.largo * HZ));
    for (let i = 0; i < n; i++) { const t = i / HZ; let v = 0; for (const [m, g, d] of T.parciales) v += g * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-t * d); s[a + i] += v * Math.min(1, t / T.ataque) * Math.exp(-t * T.decae) * Math.min(1, (T.largo - t) / 0.08); }
  });
  let max = 0; for (const v of s) max = Math.max(max, Math.abs(v)); for (let i = 0; i < s.length; i++) s[i] = (s[i] / max) * T.pico; return s;
}
const fuente = (tono, dir) => { const k = `${tono}${dir}`; if (!cache.has(k)) cache.set(k, URL.createObjectURL(tono === 'silencio' ? wav(new Float32Array(3200)) : wav(muestrasDe(tono, dir)))); return cache.get(k); };

let el = null; let listo = false; let sonando = 0; const oyentes = new Set();
const marcar = (v) => { if (listo !== v) { listo = v; oyentes.forEach((f) => f()); } };
export const useAudioListo = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => listo);
const sesion = (tipo) => { try { if (navigator.audioSession) navigator.audioSession.type = tipo; } catch { /* no disponible */ } };

async function tocar(url, loop) {
  if (!el) { el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); el.onended = () => { if (!sonando) sesion('auto'); }; }
  if (el.src !== url) el.src = url; el.loop = loop; el.volume = 1; try { el.currentTime = 0; } catch { /* aún sin cargar */ }
  try { await el.play(); marcar(true); return true; } catch (e) { if (e?.name === 'NotAllowedError') marcar(false); return e?.name === 'AbortError'; }
}
// Se llama dentro de un toque: deja el reproductor autorizado para sonar después, sin cortar la música que haya.
export function prepararAudio() { if (listo || sonando || (el && !el.paused)) return; sesion('ambient'); tocar(fuente('silencio', 0), false); }
export async function muestra(tono) { if (sonando) return; sesion('playback'); await tocar(fuente(tono, 1), false); }

// Suena en bucle hasta que se detiene (máximo 40 s). Tras unos segundos hace una pausa para decir la entrada en voz alta.
export function alarma(dir, frase, tono, alCambiar) {
  const id = ++sonando; let viva = true; const relojes = []; const url = fuente(tono, dir); const luego = (f, ms) => relojes.push(setTimeout(() => viva && f(), ms));
  const arrancar = async () => { sesion('playback'); const ok = await tocar(url, true); if (viva) alCambiar?.(ok); return ok; };
  const vibrar = () => { try { navigator.vibrate?.([200, 100, 200]); } catch { /* sin vibración */ } };
  arrancar(); vibrar(); const pulso = setInterval(vibrar, 8000);
  luego(() => {
    if (!('speechSynthesis' in window) || el?.paused) return; let volvio = false; const volver = () => { if (volvio || !viva) return; volvio = true; arrancar(); };
    try { const u = new SpeechSynthesisUtterance(frase); u.lang = 'es-MX'; u.volume = 1; u.onend = volver; u.onerror = volver; el.pause(); window.speechSynthesis.speak(u); luego(volver, 7000); } catch { volver(); }
  }, 3600);
  const parar = () => { if (!viva) return; viva = false; relojes.forEach(clearTimeout); clearInterval(pulso); if (id === sonando) { el?.pause(); sonando = 0; sesion('auto'); } try { window.speechSynthesis?.cancel(); navigator.vibrate?.(0); } catch { /* nada */ } };
  luego(parar, 40000);
  return { parar, reintentar: arrancar };
}
