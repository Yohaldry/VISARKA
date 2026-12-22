import React, { useEffect, useState } from 'react';
import { TrendingUp, Waves, GitBranch, Droplets, Gauge, CandlestickChart, Activity, Clock, Newspaper, Coins } from 'lucide-react';
import { ESTRATEGIAS } from './motor';

const ICONOS = { tendencia: TrendingUp, ritmo: Waves, estructura: GitBranch, liquidez: Droplets, impulso: Gauge, velas: CandlestickChart, volatilidad: Activity, horario: Clock, noticias: Newspaper, costo: Coins };
export const colorAgente = (a) => (a.filtro ? (a.ok ? '#38bdf8' : '#fb5a72') : a.voto > 0 ? '#2dd4a7' : a.voto < 0 ? '#fb5a72' : '#7f8ea8');
export const textoAgente = (a) => (a.filtro ? (a.ok ? 'permite' : 'bloquea') : a.voto > 0 ? 'compra' : a.voto < 0 ? 'venta' : 'neutral');
const punto = (ang, r) => [50 + r * Math.cos(ang), 50 + r * Math.sin(ang)];
const arco = (a, b, r) => { const [x1, y1] = punto(a, r); const [x2, y2] = punto(b, r); return `M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}`; };
const MARCAS = 14;

// Rueda: dentro, los 10 agentes; fuera, las 4 estrategias con sus últimas operaciones simuladas (verde gana, roja pierde).
export default function RuedaOro({ agentes, estrategias, porEstrategia, activas, onAlternar, veredicto, logo }) {
  const [turno, setTurno] = useState(0);
  useEffect(() => { const r = setInterval(() => setTurno((t) => t + 1), 1800); return () => clearInterval(r); }, []);
  const sel = turno % agentes.length; const a = agentes[sel]; const C = colorAgente(a); const [ax, ay] = punto((sel / agentes.length) * 2 * Math.PI, 27);
  return (
    <div>
      <div className="oro-rueda">
        <div className="oro-gira">
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(99,132,200,.14)" strokeWidth="2.6" />
            {ESTRATEGIAS.map((e, i) => {
              const ultimas = (porEstrategia[e.id] || []).slice(-MARCAS); const base = (i / 4) * 2 * Math.PI - (MARCAS * 0.085) / 2;
              return ultimas.map((o, k) => <path key={k} d={arco(base + k * 0.085, base + k * 0.085 + 0.066, 40)} stroke={o.resultado > 0 ? '#2dd4a7' : '#fb5a72'} strokeWidth="2.6" fill="none" opacity={activas.includes(e.id) ? 0.95 : 0.2} />);
            })}
          </svg>
          {ESTRATEGIAS.map((e, i) => {
            const [x, y] = punto((i / 4) * 2 * Math.PI, 40); const est = estrategias.find((q) => q.id === e.id); const prendida = activas.includes(e.id);
            return (
              <div key={e.id} className="oro-nodo" style={{ left: `${x}%`, top: `${y}%` }}>
                <button type="button" onClick={() => onAlternar(e.id)} aria-pressed={prendida} aria-label={`${e.nombre}: ${prendida ? 'activa' : 'apagada'}`} className="flex flex-col items-center w-20 cursor-pointer" style={{ opacity: prendida ? 1 : 0.4 }}>
                  <span className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[13px] font-black text-slate-950 ring-4 ring-[#0a1326] ${est?.listo ? 'oro-pulso' : ''}`} style={{ background: e.color, '--c': e.color }}>{e.corto}</span>
                  <span className="mt-1 px-1.5 rounded bg-[#0a1326]/90 text-[10px] font-extrabold oro-mono" style={{ color: e.color }}>{est ? `${est.hechas}/${est.checks.length}` : '–'}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="oro-gira inversa">
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true"><line x1={ax} y1={ay} x2="50" y2="50" stroke={C} strokeWidth=".7" className="oro-rayo" /></svg>
          {agentes.map((q, i) => {
            const [x, y] = punto((i / agentes.length) * 2 * Math.PI, 27); const I = ICONOS[q.id]; const c = colorAgente(q);
            return <div key={q.id} className="oro-nodo" style={{ left: `${x}%`, top: `${y}%` }}><span title={`${q.nombre}: ${q.dato}`} className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors duration-300" style={{ color: c, background: i === sel ? `${c}38` : '#0d1931', boxShadow: `inset 0 0 0 1.5px ${c}${i === sel ? '' : '55'}` }}><I size={16} /></span></div>;
          })}
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[25%] aspect-square rounded-full bg-white flex items-center justify-center" style={{ boxShadow: `0 0 0 3px ${veredicto.color}, 0 0 42px ${veredicto.color}66` }}><img src={logo} alt="VISARKA" className="w-3/5 h-3/5 object-contain" /></div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-400" aria-live="off"><b className="text-slate-100">{a.nombre}</b> · {a.dato} · <b style={{ color: C }}>{textoAgente(a)}</b></p>
    </div>
  );
}
