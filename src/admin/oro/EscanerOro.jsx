import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Dices, LayoutGrid, Radar } from 'lucide-react';
import GraficoOro from './GraficoOro';
import EscenaAgentes from './EscenaAgentes';
import { EQUIPO, colorRes } from './personajes';
import { MERCADO } from './mercados';
import { C, POR_ID, colorLado, hora, lado, n2, signo } from './formato';

const RITMO = 3000; // cuánto se queda el equipo en cada mercado
const ESTADO = { cargando: 'Cargando', cerrado: 'Cerrado', quieto: 'Sin precio', error: 'No disponible' };

function MiniVelas({ x, formando, pos }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; const g = cv.getContext('2d'); const W = cv.clientWidth; const H = cv.clientHeight; if (!W) return; const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.floor(W / 4.6); const vs = x.velas.slice(-n); if (formando && formando.t > vs[vs.length - 1].t) { vs.shift(); vs.push(formando); }
    let lo = Infinity; let hi = -Infinity; vs.forEach((v) => { lo = Math.min(lo, v.l); hi = Math.max(hi, v.h); }); if (pos) { lo = Math.min(lo, pos.sl, pos.tp); hi = Math.max(hi, pos.sl, pos.tp); } const Y = (v) => 3 + (H - 6) * (1 - (v - lo) / (hi - lo || 1));
    if (pos) [[pos.tp, C.verde], [pos.sl, C.rojo], [pos.entrada, '#cbd5e1']].forEach(([v, c]) => { g.strokeStyle = c; g.globalAlpha = 0.6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; });
    vs.forEach((v, i) => { const c = v.c >= v.o ? C.verde : C.rojo; const X = i * 4.6 + 2.3; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 0.9; g.beginPath(); g.moveTo(X, Y(v.h)); g.lineTo(X, Y(v.l)); g.stroke(); const y = Y(Math.max(v.o, v.c)); g.fillRect(X - 1.5, y, 3, Math.max(1, Y(Math.min(v.o, v.c)) - y)); });
    const u = vs[vs.length - 1]; const ux = (vs.length - 1) * 4.6 + 2.3; g.fillStyle = u.c >= u.o ? C.verde : C.rojo; g.globalAlpha = 0.3; g.beginPath(); g.arc(ux, Y(u.c), 5, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(ux, Y(u.c), 2, 0, 7); g.fill();
  });
  return <canvas ref={ref} className="block w-full h-[46px] sm:h-[58px]" aria-hidden="true" />;
}

const Curva = ({ ops }) => { let s = 0; const p = [0, ...ops.map((o) => (s += o.resultado))]; const lo = Math.min(...p); const hi = Math.max(...p); const d = p.map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, p.length - 1)) * 60).toFixed(1)} ${(18 - ((v - lo) / (hi - lo || 1)) * 16).toFixed(1)}`).join(''); return <svg viewBox="0 0 60 20" className="w-16 h-5" aria-hidden="true"><path d={d} fill="none" stroke={s >= 0 ? C.verde : C.rojo} strokeWidth="1.6" strokeLinejoin="round" /></svg>; };
function Saldo({ titulo, ops }) {
  const t = ops.reduce((a, o) => a + o.resultado, 0); const g = ops.filter((o) => o.resultado > 0).length;
  return <div className="min-w-0"><p className="text-[11px] font-bold text-slate-400">{titulo}</p><div className="flex items-center gap-2"><b className="oro-mono text-xl leading-tight" style={{ color: t >= 0 ? C.verde : C.rojo }}>{signo(t, 1)}R</b><Curva ops={ops} /></div><p className="text-[11px] text-slate-500"><span style={{ color: C.verde }}>{g} ganadas</span> · <span style={{ color: C.rojo }}>{ops.length - g} perdidas</span></p></div>;
}

export default function EscanerOro({ fotos, marco, onAbrir }) {
  const [paso, setPaso] = useState(0); const [foco, setFoco] = useState(null); const [reloj, setReloj] = useState(() => Date.now()); const tarjetas = useRef({}); const puestos = useRef([]); const guion = useRef({}); const grafico = useRef(null); const medidas = useRef(null);
  useEffect(() => { const a = setInterval(() => setPaso((q) => q + 1), RITMO / 2); const b = setInterval(() => setReloj(Date.now()), 1000); return () => { clearInterval(a); clearInterval(b); }; }, []);
  const listos = fotos.filter((f) => f.listo);

  // Al nacer una entrada, el equipo se concentra en ese mercado unos segundos y luego vuelve a escanear.
  const vistas = useRef(new Set()); const nace = fotos.filter((f) => f.listo && f.v.entra).sort((a, b) => MERCADO[a.id].azar - MERCADO[b.id].azar).find((f) => !vistas.current.has(`${f.id}${f.v.pos.tSenal}`)); const naceClave = nace ? `${nace.id}${nace.v.pos.tSenal}` : null; const naceId = nace?.id;
  useEffect(() => { if (!naceClave) return; vistas.current.add(naceClave); setFoco((q) => (q && (!q.auto || (q.id === 'oro' && naceId !== 'oro')) ? q : { id: naceId, auto: true })); }, [naceClave, naceId]);
  useEffect(() => { if (!foco?.auto) return undefined; const r = setTimeout(() => setFoco(null), 14000); return () => clearTimeout(r); }, [foco]);

  const turno = Math.floor(paso / 2); const f = foco ? fotos.find((q) => q.id === foco.id) : listos.length ? listos[turno % listos.length] : null; const enFoco = foco && f?.listo;
  const activos = !f?.listo ? [] : enFoco ? (f.v.pos ? [0, 5, 2] : [(turno * 2) % 6, (turno * 2 + 1) % 6]) : [(turno * 2) % 6, (turno * 2 + 1) % 6];
  const habla = activos.length ? activos[paso % activos.length] : null; const informe = habla != null ? EQUIPO[habla].mira(f.agentes) : null;
  const color = !f?.listo ? C.azul : f.v.entra ? colorLado(f.v.pos.dir) : f.v.pos ? C.azul : MERCADO[f.id].azar ? '#a78bfa' : C.ambar;
  useEffect(() => { guion.current = { tarjeta: f?.listo ? tarjetas.current[f.id] : null, activos, medidas, grafico: enFoco ? grafico.current : null, color }; });

  const oro = useMemo(() => fotos.find((q) => q.id === 'oro' && q.listo)?.sim.ops || [], [fotos]);
  const steps = useMemo(() => fotos.filter((q) => q.listo && MERCADO[q.id].azar).flatMap((q) => q.sim.ops).sort((a, b) => a.tSale - b.tSale), [fotos]);
  const ultimas = useMemo(() => fotos.filter((q) => q.listo).flatMap((q) => q.sim.ops.slice(-8).map((o) => ({ ...o, m: q.id }))).sort((a, b) => b.tSale - a.tSale).slice(0, 10), [fotos]);
  const dias = listos.length ? Math.max(1, Math.round((listos[0].x.velas.at(-1).t - listos[0].x.velas[0].t) / 86400)) : 0; const abiertas = listos.filter((q) => q.v.pos).length;
  const cerrar = useCallback(() => setFoco(null), []); const p = enFoco ? f.v.pos : null; const abierta = p ? ((f.p - p.entrada) * p.dir) / p.r : 0;
  const titulo = !listos.length ? 'Conectando' : f?.v?.entra ? `Entrada en ${MERCADO[f.id].corto}` : enFoco ? 'Analizando' : 'Escaneando';

  return (
    <section aria-label="Escáner de mercados" className="space-y-2">
      <div className="oro-caja p-3">
        <div className="flex items-center gap-2"><Radar size={17} color={color} className="oro-radar" /><h2 className="text-sm font-black text-white mr-auto">Escáner en vivo</h2><span className="oro-mono text-xs font-bold text-slate-400">{new Date(reloj).toLocaleTimeString('es-CO', { hourCycle: 'h23', timeZone: 'America/Bogota' })}</span><b className="rounded-lg px-2 py-1 text-[11px] text-slate-950" style={{ background: color }}>{titulo}</b></div>
        <div className="mt-3 grid grid-cols-2 gap-3"><Saldo titulo={`Oro · simulado, ${dias} días`} ops={oro} /><Saldo titulo={`Step · puro azar, ${dias} días`} ops={steps} /></div>
      </div>

      <div className="relative">
        {enFoco ? (
          <div className="oro-zoom oro-caja overflow-hidden" style={{ background: `linear-gradient(180deg, ${color}1c, #0a1326 45%)` }}>
            <div className="flex items-start gap-2 p-3 pb-1">
              <div className="mr-auto min-w-0"><p className="text-xl font-black leading-tight text-white">{MERCADO[f.id].corto} {p && <span className="align-middle rounded-md px-1.5 py-0.5 text-[11px] text-slate-950" style={{ background: colorLado(p.dir) }}>{lado(p.dir)}</span>}</p><p className="oro-mono text-xs text-slate-400">{n2(f.p)} · {p ? POR_ID[p.id].nombre : f.v.titulo.toLowerCase()}</p></div>
              {p && <div className="text-right"><p className="text-[11px] font-bold text-slate-400">Ahora va</p><b className="oro-mono text-xl leading-tight" style={{ color: abierta >= 0 ? C.verde : C.rojo }}>{signo(abierta)}R</b></div>}
              <button type="button" onClick={cerrar} aria-label="Volver a todos los mercados" className="w-11 h-11 rounded-xl bg-[#16233f] flex items-center justify-center cursor-pointer shrink-0"><LayoutGrid size={18} /></button>
            </div>
            <div ref={grafico}><GraficoOro key={f.id} analisis={f.x} formando={f.formando} ops={f.sim.ops} pos={p} zonas={f.zonas} granularidad={marco} medidas={medidas} className="h-[300px] lg:h-[420px]" /></div>
            <div className="flex items-center gap-3 p-3 pt-1"><p className="flex-1 text-xs text-slate-300 leading-snug">{f.v.txt}</p><button type="button" onClick={() => onAbrir(f.id)} className="shrink-0 h-11 px-4 rounded-xl bg-sky-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">Abrir en la mesa <ArrowRight size={15} /></button></div>
          </div>
        ) : (
          <ul className="grid grid-cols-2 lg:grid-cols-3 gap-2">{fotos.map((q) => { const m = MERCADO[q.id]; const pos = q.listo && q.v.pos; return (
            <li key={q.id}><button type="button" ref={(el) => { tarjetas.current[q.id] = el; }} disabled={!q.listo} onClick={() => setFoco({ id: q.id, auto: false })} className="relative w-full flex flex-col items-stretch text-left oro-caja p-2.5 h-[136px] sm:h-[150px] cursor-pointer overflow-hidden transition-colors" style={pos ? { borderColor: `${colorLado(pos.dir)}88`, background: `linear-gradient(180deg, ${colorLado(pos.dir)}14, #0a1326)` } : f?.id === q.id ? { background: '#0e1a33' } : undefined}>
              <span className="flex items-center gap-1.5"><b className="text-[13px] text-white truncate">{m.corto}</b>{m.azar && <span className="rounded px-1 text-[10px] font-extrabold bg-violet-400/20 text-violet-300">50/50</span>}{q.listo && <span className="ml-auto text-[11px] font-bold oro-mono" style={{ color: q.cambio >= 0 ? C.verde : C.rojo }}>{signo(q.cambio)}%</span>}</span>
              {q.listo ? <><span className="block oro-mono text-xs font-bold text-slate-300">{n2(q.p)}</span><MiniVelas x={q.x} formando={q.formando} pos={pos} />
                <span className="absolute left-2.5 right-2.5 bottom-2 flex items-center justify-between text-[11px] font-extrabold">{q.estado !== 'vivo' ? <span className="text-slate-500">{ESTADO[q.estado]}</span> : pos ? <><span style={{ color: colorLado(pos.dir) }}>{q.v.entra ? `${lado(pos.dir)} ahora` : `${lado(pos.dir)} en curso`}</span><span className="oro-mono" style={{ color: (q.p - pos.entrada) * pos.dir >= 0 ? C.verde : C.rojo }}>{signo(((q.p - pos.entrada) * pos.dir) / pos.r, 1)}R</span></> : q.mejor ? <><span style={{ color: POR_ID[q.mejor.id].color }}>{POR_ID[q.mejor.id].corto} {lado(q.mejor.dir).toLowerCase()}</span><span className="flex gap-0.5" aria-label={`${q.mejor.hechas} de ${q.mejor.checks.length} condiciones`}>{q.mejor.checks.map((c) => <i key={c.txt} className="w-2 h-1.5 rounded-sm" style={{ background: c.ok ? POR_ID[q.mejor.id].color : '#1e2c4a' }} />)}</span></> : null}</span></>
                : <span className="absolute inset-0 flex items-center justify-center pt-5 text-xs font-bold text-slate-500">{q.estado === 'cargando' ? <span className="oro-espera w-3/4 h-8 rounded-lg" /> : ESTADO[q.estado] || 'Sin conexión'}</span>}
            </button></li>); })}</ul>
        )}

        <div className="oro-caja mt-2 pt-2.5 pb-2 px-1">
          <p className="px-2 h-8 text-xs leading-4 overflow-hidden" aria-live="off">{informe ? <><b style={{ color: EQUIPO[habla].color }}>{EQUIPO[habla].nombre}</b> <span className="text-slate-500">en {MERCADO[f.id].corto}:</span> <span className="text-slate-200">{informe.txt}</span> <b style={{ color: colorRes(informe.res) }}>{informe.res}</b></> : <span className="text-slate-500">El equipo espera los precios de Deriv.</span>}</p>
          <ul className="grid grid-cols-6">{EQUIPO.map((a, k) => { const r = f?.listo ? a.mira(f.agentes).res : ''; return <li key={a.id} ref={(el) => { puestos.current[k] = el; }} className="pt-[46px] text-center"><span className="block text-[11px] font-extrabold" style={{ color: a.color }}>{a.nombre}</span><span className="block text-[10px] font-bold" style={{ color: colorRes(r) }}>{r || '–'}</span></li>; })}</ul>
        </div>
        <EscenaAgentes guion={guion} puestos={puestos} />
      </div>

      <div className="oro-caja p-3">
        <p className="text-[11px] font-bold text-slate-400 mb-2">Últimas operaciones simuladas{abiertas ? ` · ${abiertas} en curso` : ''}</p>
        <ul className="flex gap-1.5 overflow-x-auto oro-sinbarra">{ultimas.map((o) => <li key={`${o.m}${o.tSenal}${o.id}`} className="shrink-0 rounded-xl bg-[#050b18] px-3 py-2 text-center"><span className="block text-[11px] font-bold text-slate-300">{MERCADO[o.m].corto}</span><b className="block oro-mono text-sm" style={{ color: o.resultado > 0 ? C.verde : C.rojo }}>{signo(o.resultado, 1)}R</b><span className="block text-[10px] text-slate-500">{hora(o.tSale)}</span></li>)}{!ultimas.length && <li className="text-xs text-slate-500">Aún no hay operaciones.</li>}</ul>
      </div>
      <p className="flex gap-2.5 rounded-2xl bg-violet-400/10 px-3 py-2.5 text-xs leading-snug text-violet-100"><Dices size={18} className="shrink-0 text-violet-300" /><span><b>Los Step Index son azar 50/50.</b> Deriv los genera así: cada paso sube o baja con la misma probabilidad. Ninguna señal puede tener ventaja ahí y el spread siempre resta. Úsalos para practicar en demo.</span></p>
    </section>
  );
}
