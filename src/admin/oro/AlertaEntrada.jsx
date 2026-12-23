import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, Volume2 } from 'lucide-react';
import Capa from './Capa';
import { alarma } from './alarma';
import { C, MARCOS, POR_ID, colorLado, lado, n2 } from './formato';

// Alerta a pantalla completa cuando nace una entrada. `prueba` sirve para revisar sonido y diseño sin una señal real.
export default function AlertaEntrada({ pos, marco, precio, vigente, tam, sonido, tono, girada, prueba, mercado, onCerrar, onVer }) {
  const [abierta] = useState(() => Date.now()); const [ahora, setAhora] = useState(abierta); const { dir } = pos;
  useEffect(() => { const r = setInterval(() => setAhora(Date.now()), 500); return () => clearInterval(r); }, []);
  const [muda, setMuda] = useState(false); const son = useRef(null);
  useEffect(() => { if (!sonido) return undefined; const a = alarma(dir, `${prueba ? 'Prueba de alerta. ' : 'Atención. '}Entrada de ${lado(dir).toLowerCase()} en ${mercado.voz}, a ${Math.round(pos.entrada)}.`, tono, (ok) => setMuda(!ok)); son.current = a; return a.parar; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const vence = prueba ? abierta + marco * 2000 : (pos.tSenal + marco * 3) * 1000; const quedan = Math.max(0, Math.round((vence - ahora) / 1000)); const parte = Math.min(1, quedan / (marco * 2));
  const sirve = prueba || (vigente && quedan > 0); const col = sirve ? colorLado(dir) : C.gris; const Flecha = dir > 0 ? ArrowUpRight : ArrowDownRight; const e = POR_ID[pos.id];
  const filas = [['Objetivo', pos.tp, C.verde, `${n2(Math.abs(pos.tp - pos.entrada))} a favor`], ['Entrada', pos.entrada, '#f1f5f9', prueba ? 'ejemplo' : `ahora ${n2(precio)}`], ['Stop', pos.sl, C.rojo, `${n2(Math.abs(pos.sl - pos.entrada))} en contra`]]; if (dir < 0) filas.reverse();
  return (
    <Capa girada={girada} nivel={150} fondo="rgba(2,6,16,.93)" etiqueta="Alerta de entrada" onCerrar={onCerrar}>
      <div className="oro-destello" style={{ '--c': col }} aria-hidden="true" />
      <div className="relative h-full overflow-y-auto flex p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <div className={`oro-alerta m-auto w-full ${girada ? 'max-w-3xl grid grid-cols-2 gap-4 items-center' : 'max-w-md'}`} role="alert">
          <div className="text-center">
            <div className={`relative mx-auto flex items-center justify-center ${girada ? 'w-20 h-20' : 'w-28 h-28'}`}>
              {sirve && [0, 1, 2].map((k) => <span key={k} className="oro-onda" style={{ '--c': col, animationDelay: `${k * 0.6}s` }} />)}
              <span className="relative w-full h-full rounded-full flex items-center justify-center text-slate-950" style={{ background: col }}><Flecha size={girada ? 46 : 64} strokeWidth={2.8} /></span>
            </div>
            <p className={`font-black leading-none ${girada ? 'mt-3 text-4xl' : 'mt-5 text-6xl'}`} style={{ color: col }}>{lado(dir)}</p>
            <p className="mt-2 text-base font-extrabold text-white">{mercado.nombre} · {MARCOS.find(([m]) => m === marco)[1]}</p>
            <p className="text-sm font-bold" style={{ color: e.color }}>{e.nombre}</p>
            {prueba && <p className="mt-2 inline-block rounded-lg bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-1">PRUEBA: no es una entrada real</p>}
          </div>
          <div>
            <div className={`space-y-1.5 ${girada ? '' : 'mt-5'}`}>{filas.map(([t, v, c, x], k) => <div key={t} className="oro-fila flex items-center gap-3 rounded-2xl bg-[#0d1931] px-4 py-3" style={{ borderLeft: `4px solid ${c}`, animationDelay: `${0.25 + k * 0.12}s` }}><span className="text-sm font-bold text-slate-300">{t}<small className="block text-[11px] font-semibold text-slate-500">{x}</small></span><b className="ml-auto oro-mono text-2xl" style={{ color: c }}>{n2(v)}</b></div>)}</div>
            <p className="mt-3 text-[13px] text-slate-300 leading-snug">{mercado.azar ? <><b className="text-violet-300">Azar 50/50:</b> esta señal no tiene ventaja. Solo para practicar en demo.</> : tam.alcanza ? <>Tamaño para tu riesgo: <b className="text-white">{n2(tam.lotes)} lotes</b>.</> : <><b style={{ color: C.ambar }}>Ojo:</b> con 0,01 lotes arriesgas ${n2(tam.perdidaMinima)}, el {n2(tam.pctMinimo, 1)} % de tu capital.</>}</p>
            <div className="mt-3 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full transition-[width] duration-500" style={{ width: `${parte * 100}%`, background: col }} /></div>
            <p className="mt-1.5 text-xs text-slate-400">{sirve ? `Vigente ${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')} más, si el precio no se aleja` : 'La entrada ya pasó. No la persigas.'}</p>
            {muda && <button type="button" onClick={() => son.current?.reintentar()} className="mt-4 w-full h-[52px] rounded-2xl bg-amber-400 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"><Volume2 size={19} /> Sonido bloqueado: toca para oírlo</button>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={onVer} className="h-[52px] rounded-2xl bg-[#1a2947] text-white text-sm font-black cursor-pointer">Ver gráfico</button>
              <button type="button" onClick={onCerrar} autoFocus className="h-[52px] rounded-2xl text-slate-950 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer" style={{ background: col }}><Check size={18} /> Entendido</button>
            </div>
          </div>
        </div>
      </div>
    </Capa>
  );
}
