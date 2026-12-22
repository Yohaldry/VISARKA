import React, { useEffect, useRef, useState } from 'react';
import { FlaskConical, Loader2 } from 'lucide-react';
import { PLAN, combinaciones, finalistas } from './comparador';
import { descargarVelas } from './historia';
import { C, MARCOS, POR_ID, fecha, n2, signo } from './formato';

const TF = Object.fromEntries(MARCOS);
const JUICIO = {
  pasa: ['Pasó la prueba', C.verde, 'Siguió ganando con datos que no se usaron para elegirla. No es una garantía: cerca de 1 de cada 20 comparaciones aprueba algo por suerte. Confírmala en demo.'],
  dudosa: ['No concluyente', C.ambar, 'Terminó positiva, pero pudo ser suerte. No alcanza para arriesgar dinero.'],
  falla: ['No pasó', C.rojo, 'Ganaba en la parte antigua y perdió en la reciente.'],
  pocas: ['Muy pocas operaciones', C.gris, 'No hay suficientes operaciones recientes para juzgarla.'],
};
const respiro = () => new Promise((r) => { setTimeout(r, 30); });

export default function ComparadorOro({ spread, onUsar }) {
  const [fase, setFase] = useState(null); const [r, setR] = useState(null); const [error, setError] = useState(''); const [tabla, setTabla] = useState(300); const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const comparar = async () => {
    setError(''); setR(null); const lista = []; const tramos = {}; const faltan = [];
    for (let k = 0; k < PLAN.length; k++) {
      const [marco, total] = PLAN[k]; const avance = (p, txt) => vivo.current && setFase({ txt: `${txt} ${TF[marco]}`, p: (k + p) / PLAN.length });
      try {
        avance(0, 'Descargando velas de'); const velas = await descargarVelas(marco, total, { espera: 60000, paginasMax: 40, parcial: 3000, onAvance: (p) => avance(p * 0.8, 'Descargando velas de') });
        if (!vivo.current) return;
        const cerradas = velas.slice(0, -1); if (cerradas.length < 1500) throw new Error('historia insuficiente');
        avance(0.85, 'Probando combinaciones de'); await respiro(); const c = combinaciones(cerradas, marco, spread); lista.push(...c.lista); tramos[marco] = { desde: c.desde, corte: c.corte, hasta: c.hasta };
      } catch (e) { console.warn('Comparador', TF[marco], e?.message); faltan.push(TF[marco]); }
      await respiro(); if (!vivo.current) return;
    }
    setFase(null); if (!lista.length) { setError('No se pudo descargar la historia de Deriv. Revisa tu conexión y vuelve a intentar.'); return; }
    setR({ lista, tramos, faltan, spread, fin: finalistas(lista), positivas: lista.filter((c) => c.elegir.media > 0).length }); setTabla(tramos[300] ? 300 : Number(Object.keys(tramos)[0]));
  };
  const pasan = r?.fin.filter((f) => f.juicio === 'pasa').length || 0;
  const titular = r && (pasan ? [`${pasan === 1 ? 'Una estrategia pasó' : `${pasan} estrategias pasaron`} la prueba`, C.verde] : r.fin.some((f) => f.juicio === 'dudosa') ? ['Ninguna demostró ventaja', C.ambar] : ['Ninguna pasó la prueba', C.rojo]);
  return (
    <div className="mt-5 pt-4 border-t border-slate-800">
      <h2 className="text-sm font-black text-slate-100 flex items-center gap-2"><FlaskConical size={16} color={C.azul} /> Comparador de estrategias</h2>
      <p className="mt-1.5 text-[13px] text-slate-300 leading-relaxed">Prueba 72 combinaciones de estrategia, temporalidad, horario y objetivo con tu spread de ${n2(spread)}. Elige con la historia antigua y comprueba con la reciente.</p>
      <button type="button" onClick={comparar} disabled={Boolean(fase)} className="mt-3 w-full h-12 rounded-2xl bg-sky-400 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">{fase ? <><Loader2 size={17} className="animate-spin" /> {fase.txt}</> : r ? 'Volver a comparar' : 'Comparar'}</button>
      {fase && <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={Math.round(fase.p * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-sky-400 transition-[width] duration-300" style={{ width: `${fase.p * 100}%` }} /></div>}
      {error && <p role="alert" className="mt-3 text-[13px] text-rose-300">{error}</p>}
      {r && <div className="oro-entra mt-4">
        <p className="rounded-2xl px-4 py-3 text-base font-black" style={{ background: `${titular[1]}1f`, color: titular[1] }}>{titular[0]}</p>
        <p className="mt-2 text-xs text-slate-400 leading-snug">{r.positivas} de {r.lista.length} combinaciones ganaban en la historia antigua. {r.fin.length ? `Las ${r.fin.length === 1 ? 'mejor llegó' : `${r.fin.length} mejores llegaron`} a la prueba final.`.replace('Las mejor', 'La mejor') : 'Ninguna tuvo suficientes operaciones ganadoras para llegar a la prueba final.'}{r.faltan.length ? ` Sin datos de ${r.faltan.join(' y ')}.` : ''}{Math.abs(r.spread - spread) > 1e-9 ? ' Cambiaste el spread: vuelve a comparar.' : ''}</p>
        <ul className="mt-3 space-y-2">{r.fin.map((f) => { const [t, c, x] = JUICIO[f.juicio]; const e = POR_ID[f.id]; return (
          <li key={`${f.id}${f.marco}`} className="rounded-2xl bg-[#050b18] p-3" style={{ borderLeft: `4px solid ${c}` }}>
            <p className="text-sm font-black" style={{ color: e.color }}>{e.nombre}</p>
            <p className="text-xs text-slate-400 mt-0.5">{TF[f.marco]} · objetivo 1:{f.objetivo} · {f.todoElDia ? 'todo el día' : '2:00 a. m. a 3:00 p. m.'}</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">{[['Historia antigua', f.elegir], ['Prueba final', f.probar]].map(([h, s]) => <div key={h} className="rounded-xl bg-[#0a1326] px-3 py-2"><p className="text-[11px] font-bold text-slate-400">{h}</p><p className="oro-mono text-base font-black" style={{ color: s.media > 0 ? C.verde : C.rojo }}>{signo(s.media)}R</p><p className="text-[11px] text-slate-500">por operación · {s.n} op · {n2(s.acierto * 100, 0)} %</p></div>)}</div>
            <p className="mt-2 text-[13px] font-extrabold" style={{ color: c }}>{t}</p><p className="text-xs text-slate-400 leading-snug">{x} Peor caída en la prueba: {n2(f.probar.caida, 1)}R.</p>
            {f.juicio === 'pasa' && <button type="button" onClick={() => onUsar(f)} className="mt-2.5 w-full h-11 rounded-xl bg-emerald-400 text-slate-950 text-sm font-black cursor-pointer">Usar en la mesa, en demo</button>}
          </li>); })}</ul>
        <h3 className="mt-5 text-xs font-black text-slate-300">Todas las combinaciones</h3>
        <div className="mt-2 flex gap-1.5">{MARCOS.filter(([m]) => r.tramos[m]).map(([m, t]) => <button key={m} type="button" aria-pressed={tabla === m} onClick={() => setTabla(m)} className={`h-9 px-4 rounded-xl text-xs font-black cursor-pointer ${tabla === m ? 'bg-sky-400 text-slate-950' : 'bg-[#050b18] text-slate-400'}`}>{t}</button>)}</div>
        <p className="mt-2 text-[11px] text-slate-500">{fecha(r.tramos[tabla].desde)} – {fecha(r.tramos[tabla].hasta)}, con prueba final desde el {fecha(r.tramos[tabla].corte)}. Ganancia media por operación, en R, de todo el periodo.</p>
        <table className="mt-2 w-full text-xs oro-mono"><thead><tr className="text-slate-500 text-[11px]"><th className="text-left font-bold py-1.5">Estrategia</th>{[1, 2, 3].map((o) => <th key={o} className="text-right font-bold">1:{o}</th>)}</tr></thead>
          <tbody>{Object.values(POR_ID).flatMap((e) => [true, false].map((d) => <tr key={`${e.id}${d}`} className="border-t border-slate-800/70"><th scope="row" className="text-left font-bold py-2" style={{ color: e.color, fontFamily: 'inherit' }}>{e.corto} <span className="text-slate-500 font-normal">{d ? '24 h' : 'Lon/NY'}</span></th>{[1, 2, 3].map((o) => { const s = r.lista.find((q) => q.marco === tabla && q.id === e.id && q.todoElDia === d && q.objetivo === o).todo; return <td key={o} className="text-right font-bold" style={{ color: s.n < 30 ? '#64748b' : s.media > 0 ? C.verde : C.rojo }}>{s.n ? signo(s.media) : '–'}<span className="block text-[10px] font-normal text-slate-500">{s.n} op</span></td>; })}</tr>))}</tbody></table>
        <p className="mt-3 text-[11px] text-slate-500 leading-snug">Un verde en la tabla no significa ventaja: con tantas combinaciones, varias ganan por azar. Por eso cuenta la prueba final. Repetir la comparación hasta que alguna pase también es una forma de suerte.</p>
      </div>}
    </div>
  );
}
