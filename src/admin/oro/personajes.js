// Los seis agentes del escáner. Cada uno informa lo que de verdad calculó el motor para el mercado que visita.
const de = (l, id) => l.find((a) => a.id === id); const voz = (a) => (a.voto > 0 ? 'compra' : a.voto < 0 ? 'venta' : 'neutral');
export const EQUIPO = [
  { id: 'vigia', nombre: 'Vigía', color: '#38bdf8', mira: (l) => { const a = de(l, 'tendencia'); return { txt: `Tendencia 1 h ${a.dato}`, res: voz(a) }; } },
  { id: 'rastro', nombre: 'Rastro', color: '#a78bfa', mira: (l) => { const a = de(l, 'liquidez'); const b = de(l, 'estructura'); const q = a.voto ? a : b; return { txt: q === a ? `Liquidez: ${a.dato}` : `Estructura: ${b.dato}`, res: voz(q) }; } },
  { id: 'pulso', nombre: 'Pulso', color: '#2dd4a7', mira: (l) => { const a = de(l, 'impulso'); return { txt: `${a.dato}, medias ${de(l, 'ritmo').dato}`, res: voz(a) }; } },
  { id: 'vela', nombre: 'Vela', color: '#fbbf24', mira: (l) => { const a = de(l, 'velas'); return { txt: `Velas: ${a.dato}`, res: voz(a) }; } },
  { id: 'radar', nombre: 'Radar', color: '#fb923c', mira: (l) => { const f = ['noticias', 'horario', 'volatilidad'].map((q) => de(l, q)); const m = f.find((q) => !q.ok); return { txt: m ? `${m.nombre}: ${m.dato}` : `Volatilidad: ${f[2].dato}`, res: m ? 'bloquea' : 'permite' }; } },
  { id: 'guardia', nombre: 'Guardia', color: '#f472b6', mira: (l) => { const a = de(l, 'costo'); return { txt: `Costo: ${a.dato}`, res: a.ok ? 'permite' : 'bloquea' }; } },
];
export const colorRes = (r) => ({ compra: '#2dd4a7', permite: '#38bdf8', venta: '#fb5a72', bloquea: '#fb5a72' }[r] || '#94a3b8');

// Robotito propio de VISARKA: cuerpo redondeado, visor y un remate distinto en la cabeza.
export function dibujarAgente(g, k, x, y, r, t, giro = 0, activo = true) {
  const { color, id } = EQUIPO[k]; g.save(); g.translate(x, y); g.rotate(giro); g.globalAlpha = activo ? 1 : 0.55; g.lineCap = 'round'; g.lineWidth = r * 0.16; g.strokeStyle = color; g.fillStyle = color;
  g.beginPath();
  if (id === 'vigia') { g.moveTo(0, -r * 0.8); g.lineTo(0, -r * 1.35); g.stroke(); g.beginPath(); g.arc(0, -r * 1.42, r * 0.2, 0, 7); g.fill(); }
  else if (id === 'rastro') { [-1, 1].forEach((q) => { g.beginPath(); g.moveTo(q * r * 0.45, -r * 0.7); g.lineTo(q * r * 0.75, -r * 1.3); g.stroke(); }); }
  else if (id === 'pulso') { const w = Math.cos(t * 14) * r * 0.7; g.moveTo(-w, -r * 1.2); g.lineTo(w, -r * 1.2); g.stroke(); g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(0, -r * 1.2); g.stroke(); }
  else if (id === 'vela') { g.fillRect(-r * 0.16, -r * 1.35, r * 0.32, r * 0.55); g.beginPath(); g.moveTo(0, -r * 1.35); g.lineTo(0, -r * 1.62); g.stroke(); }
  else if (id === 'radar') { g.arc(0, -r * 0.72, r * 0.62, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(0, -r * 1.25); g.stroke(); }
  else { g.moveTo(-r * 0.55, -r * 0.75); g.lineTo(0, -r * 1.3); g.lineTo(r * 0.55, -r * 0.75); g.closePath(); g.fill(); }
  g.beginPath(); g.roundRect(-r, -r * 0.85, r * 2, r * 1.75, r * 0.72); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(-r * 0.72, -r * 0.72, r * 1.44, r * 0.28, r * 0.14); g.fill();
  g.fillStyle = '#071022'; g.beginPath(); g.roundRect(-r * 0.74, -r * 0.34, r * 1.48, r * 0.72, r * 0.34); g.fill();
  const cierra = (t * 0.33 + k * 0.17) % 1 > 0.965; g.fillStyle = '#e8fbff'; [-1, 1].forEach((q) => { g.beginPath(); g.ellipse(q * r * 0.32, r * 0.02, r * 0.13, cierra ? r * 0.03 : r * 0.17, 0, 0, 7); g.fill(); });
  g.restore();
}
