import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import Capa from './Capa';
import GraficoOro from './GraficoOro';
import { C, POR_ID, colorLado, duracion, fecha, fechaLarga, hora, lado, n2, signo } from './formato';
import { ESTRATEGIAS, diaBogota } from './motor';

const FILTROS = [['todas', 'Todas'], ['ganadas', 'Ganadas'], ['perdidas', 'Perdidas'], ['bloqueadas', 'Descartadas']];

// Historial de entradas de la simulación, por día. Al tocar una se abre su detalle.
export default function EntradasOro({ sim, onOp }) {
  const [filtro, setFiltro] = useState('todas'); const [est, setEst] = useState(''); const [cuantas, setCuantas] = useState(30);
  const dias = useMemo(() => {
    const l = (filtro === 'bloqueadas' ? sim.registro.filter((r) => r.tipo === 'bloqueo') : sim.ops.filter((o) => filtro === 'todas' || (filtro === 'ganadas') === (o.resultado > 0))).filter((o) => !est || o.id === est).reverse();
    const m = []; l.slice(0, cuantas).forEach((o) => { const t = o.tSenal ?? o.t; const d = diaBogota(t); if (m[m.length - 1]?.d !== d) m.push({ d, t, filas: [] }); m[m.length - 1].filas.push(o); });
    return { m, mas: l.length > cuantas, n: l.length };
  }, [sim, filtro, est, cuantas]);
  const chip = (on) => `shrink-0 h-9 px-3.5 rounded-xl text-xs font-extrabold cursor-pointer ${on ? 'bg-sky-400 text-slate-950' : 'bg-[#050b18] text-slate-400'}`;
  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 oro-sinbarra">{FILTROS.map(([id, t]) => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => { setFiltro(id); setCuantas(30); }} className={chip(filtro === id)}>{t}</button>)}</div>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1 oro-sinbarra">{ESTRATEGIAS.map((e) => <button key={e.id} type="button" aria-pressed={est === e.id} onClick={() => setEst(est === e.id ? '' : e.id)} className="shrink-0 h-8 px-3 rounded-full text-[11px] font-extrabold cursor-pointer" style={est === e.id ? { background: e.color, color: '#04121d' } : { color: e.color, boxShadow: `inset 0 0 0 1px ${e.color}55` }}>{e.nombre}</button>)}</div>
      {dias.m.map((d) => (
        <section key={d.d} className="mt-4">
          <h3 className="flex justify-between text-xs font-bold text-slate-400 mb-2"><span className="first-letter:uppercase">{fechaLarga(d.t)}</span></h3>
          <ul className="space-y-1.5">{d.filas.map((o) => {
            const F = o.dir > 0 ? ArrowUpRight : ArrowDownRight; const nula = o.resultado == null; const c = nula ? C.gris : o.resultado > 0 ? C.verde : C.rojo;
            const cuerpo = <><span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${colorLado(o.dir)}22`, color: colorLado(o.dir) }}><F size={20} /></span>
              <span className="min-w-0 flex-1"><b className="block text-[13px] text-slate-100 truncate">{lado(o.dir)} · {POR_ID[o.id].nombre}</b><span className="block text-[11px] text-slate-500">{nula ? `${hora(o.t)} · ${o.motivo}` : `${hora(o.tEntra)} → ${hora(o.tSale)} · ${n2(o.entrada)}`}</span></span>
              {!nula && <><b className="oro-mono text-base" style={{ color: c }}>{signo(o.resultado, 1)}R</b><ChevronRight size={16} className="text-slate-600 shrink-0" /></>}</>;
            return <li key={`${o.id}${o.dir}${o.tSenal ?? o.t}`}>{nula ? <div className="flex items-center gap-3 rounded-2xl bg-[#050b18] p-2.5">{cuerpo}</div> : <button type="button" onClick={() => onOp(o)} className="w-full text-left flex items-center gap-3 rounded-2xl bg-[#050b18] p-2.5 cursor-pointer active:scale-[.985] transition-transform">{cuerpo}</button>}</li>;
          })}</ul>
        </section>
      ))}
      {!dias.n && <p className="py-10 text-center text-sm text-slate-500">No hay entradas con este filtro.</p>}
      {dias.mas && <button type="button" onClick={() => setCuantas(cuantas + 40)} className="mt-3 w-full h-11 rounded-xl bg-[#13203c] text-sm font-black text-slate-200 cursor-pointer">Ver más ({dias.n - cuantas})</button>}
    </div>
  );
}

export function DetalleOp({ op, ops, analisis, marco, mercado, girada, onCerrar, onOp }) {
  const k = ops.findIndex((o) => o.tSenal === op.tSenal && o.id === op.id); const gana = op.resultado > 0; const c = gana ? C.verde : C.rojo;
  // Las posiciones de la operación se refieren a la lista de velas vigente: se busca la versión actual.
  const o = ops[k] || op; const ir = (d) => ops[k + d] && onOp(ops[k + d]);
  const dato = (t, v, col = '#f1f5f9') => <div className="rounded-xl bg-[#0a1326] px-3 py-2.5"><dt className="text-[11px] font-bold text-slate-400">{t}</dt><dd className="oro-mono text-[15px] font-black" style={{ color: col }}>{v}</dd></div>;
  const flecha = 'w-11 h-11 rounded-xl bg-[#13203c] flex items-center justify-center cursor-pointer disabled:opacity-30';
  return (
    <Capa girada={girada} nivel={140} etiqueta="Detalle de la entrada" onCerrar={onCerrar}>
      <div className="h-full flex flex-col" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <header className="flex items-center gap-2 p-3">
          <div className="flex-1 min-w-0"><p className="text-lg font-black leading-tight"><span style={{ color: colorLado(o.dir) }}>{lado(o.dir)}</span> <span style={{ color: c }} className="oro-mono">{signo(o.resultado)}R</span></p><p className="text-xs text-slate-400 truncate">{mercado?.corto} · {POR_ID[o.id].nombre} · {fecha(o.tSenal)}, {hora(o.tEntra)}</p></div>
          <button type="button" aria-label="Entrada anterior" disabled={k <= 0} onClick={() => ir(-1)} className={flecha}><ChevronLeft size={19} /></button>
          <button type="button" aria-label="Entrada siguiente" disabled={k < 0 || k >= ops.length - 1} onClick={() => ir(1)} className={flecha}><ChevronRight size={19} /></button>
          <button type="button" aria-label="Cerrar" onClick={onCerrar} className={flecha}><X size={19} /></button>
        </header>
        <div className={`flex-1 min-h-0 ${girada ? 'grid grid-cols-[1fr_300px]' : 'overflow-y-auto lg:grid lg:grid-cols-[1fr_380px]'}`}>
          <GraficoOro analisis={analisis} ops={ops} foco={o} granularidad={marco} girado={girada} className={girada ? 'h-full' : 'h-[44dvh] lg:h-full'} />
          <div key={o.tSenal} className={`oro-entra p-3 pb-8 ${girada ? 'overflow-y-auto' : 'lg:overflow-y-auto'}`}>
            <p className="rounded-2xl px-4 py-3 text-sm font-extrabold" style={{ background: `${c}1f`, color: c }}>{gana ? 'Ganó' : 'Perdió'}: {o.motivo}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2">{dato('Entrada', n2(o.entrada))}{dato('Salida', n2(o.precioSalida), c)}{dato('Stop', n2(o.sl), C.rojo)}{dato('Objetivo', n2(o.tp), C.verde)}{dato('Duró', duracion(o.tSale - o.tEntra + marco))}{mercado?.azar ? dato('Resultado', `${signo(o.resultado)}R`, c) : dato('Con 0,01 lotes', `${o.resultado > 0 ? '+' : '−'}$${n2(Math.abs(o.resultado * o.r))}`, c)}</dl>
            <h3 className="mt-4 text-xs font-black text-slate-300">Por qué entró</h3>
            <ul className="mt-2 space-y-1.5">{o.checks.map((q) => <li key={q.txt} className="flex gap-2 text-[13px] text-slate-200 leading-snug"><Check size={15} className="mt-px shrink-0" color={C.verde} />{q.txt}</li>)}</ul>
            <p className="mt-3 text-xs text-slate-400">{Math.round(o.consenso * 6)} de 6 agentes de dirección estaban de acuerdo.</p>
            <p className="mt-3 text-[11px] text-slate-500 leading-snug">Operación simulada con velas reales y tu spread descontado. No se abrió en tu cuenta.</p>
          </div>
        </div>
      </div>
    </Capa>
  );
}
