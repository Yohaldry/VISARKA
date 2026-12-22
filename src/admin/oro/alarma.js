// Sonido de la alerta de entrada. Usa un reproductor de audio normal (no sintetizador en vivo): en el iPhone suena
// por el canal de multimedia. El navegador exige un toque previo en la página; `audioListo` dice si ya se cumplió.
import { useSyncExternalStore } from 'react';

export const TONOS = [['sirena', 'Sirena'], ['campana', 'Campana'], ['alarma', 'Alarma']];
const HZ = 32000; const cache = new Map();

function wav(muestras) {
  const b = new DataView(new ArrayBuffer(44 + muestras.length * 2)); const txt = (p, s) => [...s].forEach((c, i) => b.setUint8(p + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); b.setUint32(4, 36 + muestras.length * 2, true); txt(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, HZ, true); b.setUint32(28, HZ * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); txt(36, 'data'); b.setUint32(40, muestras.length * 2, true);
  muestras.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true)); return new Blob([b.buffer], { type: 'audio/wav' });
}
// Entre 800 y 3.500 Hz es donde más rinde el parlante de un teléfono. Compra sube, venta baja.
export function muestrasDe(tono, dir) {
  const dura = { sirena: 2.4, campana: 2.6, alarma: 2 }[tono]; const s = new Float32Array(Math.round(HZ * dura)); let fase = 0;
  const golpe = (t0, f, largo, decae, parciales) => { const a = Math.round(t0 * HZ); const n = Math.min(s.length - a, Math.round(largo * HZ)); for (let i = 0; i < n; i++) { const t = i / HZ; const env = Math.min(1, t / 0.004) * Math.exp(-t * decae) * Math.min(1, (largo - t) / 0.02); let v = 0; for (const [m, g, d] of parciales) v += g * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-t * d); s[a + i] += v * env; } };
  if (tono === 'sirena') {
    for (let i = 0; i < HZ * 2.1; i++) { const t = i / HZ; const q = (t % 0.7) / 0.7; const x = dir > 0 ? q : 1 - q; fase += (2 * Math.PI * (950 + 1250 * x)) / HZ; const borde = Math.min(1, (t % 0.7) / 0.01, (0.7 - (t % 0.7)) / 0.03); s[i] = (Math.sin(fase) + 0.45 * Math.sin(2 * fase) + 0.3 * Math.sin(3 * fase)) * borde; }
  } else if (tono === 'campana') {
    const notas = [1047, 1319, 1568, 2093]; if (dir < 0) notas.reverse();
    [0, 1.05].forEach((d) => notas.forEach((f, i) => golpe(d + i * 0.17, f, i === 3 ? 0.62 : 0.42, 3.2, [[1, 1, 0], [2, 0.55, 2], [2.76, 0.4, 5], [4.1, 0.2, 9]])));
  } else {
    [0, 0.8].forEach((d) => [0, 1, 2, 3].forEach((i) => golpe(d + i * 0.14, (dir > 0 ? [1760, 1760, 2217, 2637] : [2637, 2217, 1760, 1760])[i], 0.1, 0, [[1, 1, 0], [2, 0.5, 0], [3, 0.35, 0]])));
  }
  let max = 0; for (const v of s) max = Math.max(max, Math.abs(v)); for (let i = 0; i < s.length; i++) s[i] = Math.tanh((s[i] / max) * 2.6) / Math.tanh(2.6) * 0.97; return s;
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

// Suena en bucle hasta que se detiene (máximo 60 s). Tras unos segundos hace una pausa para decir la entrada en voz alta.
export function alarma(dir, frase, tono, alCambiar) {
  const id = ++sonando; let viva = true; const relojes = []; const url = fuente(tono, dir); const luego = (f, ms) => relojes.push(setTimeout(() => viva && f(), ms));
  const arrancar = async () => { sesion('playback'); const ok = await tocar(url, true); if (viva) alCambiar?.(ok); return ok; };
  const vibrar = () => { try { navigator.vibrate?.([400, 120, 400, 120, 700]); } catch { /* sin vibración */ } };
  arrancar(); vibrar(); const pulso = setInterval(vibrar, 2600);
  luego(() => {
    if (!('speechSynthesis' in window) || el?.paused) return; let volvio = false; const volver = () => { if (volvio || !viva) return; volvio = true; arrancar(); };
    try { const u = new SpeechSynthesisUtterance(frase); u.lang = 'es-MX'; u.volume = 1; u.onend = volver; u.onerror = volver; el.pause(); window.speechSynthesis.speak(u); luego(volver, 7000); } catch { volver(); }
  }, 5000);
  const parar = () => { if (!viva) return; viva = false; relojes.forEach(clearTimeout); clearInterval(pulso); if (id === sonando) { el?.pause(); sonando = 0; sesion('auto'); } try { window.speechSynthesis?.cancel(); navigator.vibrate?.(0); } catch { /* nada */ } };
  luego(parar, 60000);
  return { parar, reintentar: arrancar };
}
