import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, BellOff, Check, Loader2, RefreshCw, X } from 'lucide-react';
import { ESTRATEGIAS, REGLAS, agentesEn, buscarSenales, consenso, estadisticas, estrategiasEn, preparar, simular, tamano } from './motor';
import { useOro } from './useOro';
import GraficoOro from './GraficoOro';
import RuedaOro, { colorAgente, textoAgente } from './RuedaOro';
import './oro.css';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';
const POR_ID = Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, e]));
const MARCOS = [[60, 'M1'], [300, 'M5'], [900, 'M15']];
const C = { verde: '#2dd4a7', rojo: '#fb5a72', ambar: '#fbbf24', gris: '#94a3b8', azul: '#38bdf8' };
const n2 = (n, d = 2) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
const signo = (n, d = 2) => `${n > 0 ? '+' : ''}${n2(n, d)}`;
const hora = (t) => new Date(t * 1000).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Bogota' });
const fecha = (t) => new Date(t * 1000).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' });
const lado = (d) => (d > 0 ? 'COMPRA' : 'VENTA');
const CLAVE = 'visarka_mesa_oro';
const INICIAL = { marco: 300, capital: 100, riesgo: 1, spread: 0.3, activas: ESTRATEGIAS.map((e) => e.id) };
function leerAjustes() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || '{}'); const a = { ...INICIAL, ...g };
    return { marco: MARCOS.some(([m]) => m === a.marco) ? a.marco : 300, capital: a.capital > 0 ? a.capital : 100, riesgo: a.riesgo > 0 && a.riesgo <= 2 ? a.riesgo : 1, spread: a.spread >= 0 ? a.spread : 0.3, activas: Array.isArray(a.activas) ? a.activas.filter((x) => POR_ID[x]) : INICIAL.activas };
  } catch { return INICIAL; }
}
const JUICIO = {
  sin: ['Sin operaciones', C.gris], pocas: ['Muy pocas operaciones para juzgar', C.gris], pierde: ['Pierde dinero en este periodo', C.rojo],
  dudosa: ['Sin ventaja demostrada', C.ambar], ventaja: ['Positiva en este periodo', C.verde],
};
const ESTADOS = { conectando: ['Conectando', C.ambar], cargando: ['Descargando historia', C.ambar], vivo: ['En vivo', C.verde], cerrado: ['Mercado cerrado', C.gris], quieto: ['Sin precio reciente', C.rojo], error: ['Sin conexión', C.rojo] };

// Qué hacer ahora mismo. Solo dice COMPRA o VENTA si el precio está vivo y la entrada sigue vigente.
function decidir({ estado, sim, ests, activas, tick, formando, marco }) {
  if (estado !== 'vivo') return { titulo: estado === 'cerrado' ? 'CERRADO' : estado === 'conectando' || estado === 'cargando' ? 'CARGANDO' : 'SIN DATOS', color: C.gris, txt: estado === 'cerrado' ? 'El mercado del oro está cerrado. Aquí ves el último análisis.' : 'Sin precio en vivo no hay entradas.' };
  const { pos } = sim;
  if (pos) {
    const p = tick.p; const f = formando && formando.t >= pos.tSenal + marco ? formando : null; const alto = Math.max(p, f?.h ?? p); const bajo = Math.min(p, f?.l ?? p);
    const e = POR_ID[pos.id].nombre;
    if (pos.dir > 0 ? bajo <= pos.sl : alto >= pos.sl) return { titulo: 'SALIR', color: C.rojo, txt: `${e}: tocó el stop.`, pos };
    if (pos.dir > 0 ? alto >= pos.tp : bajo <= pos.tp) return { titulo: 'OBJETIVO', color: C.verde, txt: `${e}: llegó al objetivo.`, pos };
    const lejos = (p - pos.entrada) * pos.dir / pos.r; const reciente = tick.t < pos.tSenal + marco * 3;
    if (reciente && Math.abs(lejos) <= 0.25) return { titulo: lado(pos.dir), color: pos.dir > 0 ? C.verde : C.rojo, txt: `${e} completa. La entrada sigue vigente.`, pos, entra: true };
    return { titulo: 'EN CURSO', color: C.azul, txt: `${lado(pos.dir)} por ${e}. La entrada ya pasó: no la persigas.`, pos };
  }
  if (sim.parado) return { titulo: 'PARAR HOY', color: C.ambar, txt: `La simulación llegó al límite del día (${REGLAS.maxDia} operaciones o ${REGLAS.perdidasSeguidas} pérdidas seguidas).` };
  if (sim.bloqueo) return { titulo: 'BLOQUEADA', color: C.gris, txt: `${lado(sim.bloqueo.dir)} por ${POR_ID[sim.bloqueo.id].nombre}, descartada: ${sim.bloqueo.motivo}.` };
  const mejor = ests.filter((e) => activas.includes(e.id)).sort((a, b) => b.hechas / b.checks.length - a.hechas / a.checks.length)[0];
  const falta = mejor?.checks.find((c) => !c.ok);
  return { titulo: 'ESPERAR', color: C.ambar, txt: mejor ? `La más cercana es ${POR_ID[mejor.id].nombre} (${lado(mejor.dir).toLowerCase()}).${falta ? ` Falta: ${falta.txt.toLowerCase()}.` : ''}` : 'Activa al menos una estrategia.' };
}

let audio = null;
function sonar(dir) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
    (dir > 0 ? [523, 659, 784] : [784, 659, 523]).forEach((f, i) => { const o = audio.createOscillator(); const g = audio.createGain(); const t = audio.currentTime + i * 0.16; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.32); });
    navigator.vibrate?.([180, 80, 180]);
  } catch { /* sin sonido */ }
}

const Titulo = ({ children, extra }) => <div className="flex items-center justify-between gap-2 mb-3"><h2 className="text-sm font-black text-slate-100">{children}</h2>{extra}</div>;
function Numero({ etiqueta, valor, onCambiar, min, max, paso, ayuda }) {
  const [txt, setTxt] = useState(String(valor));
  return (
    <label className="block"><span className="text-xs font-bold text-slate-400">{etiqueta}</span>
      <input type="number" inputMode="decimal" value={txt} min={min} max={max} step={paso} onChange={(e) => { setTxt(e.target.value); const v = Number(e.target.value); if (e.target.value !== '' && v >= min && v <= max) onCambiar(v); }} onBlur={() => setTxt(String(valor))}
        className="mt-1 w-full h-11 rounded-xl bg-[#050b18] border border-slate-700 px-3 text-base font-bold text-white focus:outline-none focus:border-sky-400" />
      {ayuda && <span className="block mt-1 text-[11px] text-slate-500 leading-snug">{ayuda}</span>}
    </label>
  );
}

export default function MesaOro() {
  const [aj, setAj] = useState(leerAjustes); const [avisos, setAvisos] = useState(false);
  const cambiar = (x) => setAj((a) => ({ ...a, ...x }));
  useEffect(() => { try { localStorage.setItem(CLAVE, JSON.stringify(aj)); } catch { /* sin almacenamiento */ } }, [aj]);
  const { estado, progreso, cerradas, formando, tick, reconectar } = useOro(aj.marco);

  const base = useMemo(() => { if (cerradas.length < 300) return null; const x = preparar(cerradas); return { x, senales: buscarSenales(x) }; }, [cerradas]);
  const opc = useMemo(() => ({ spread: aj.spread, activas: aj.activas, riesgo: aj.riesgo, capital: aj.capital }), [aj]);
  const sim = useMemo(() => base && simular(base.x, base.senales, opc), [base, opc]);
  const solas = useMemo(() => base && Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, simular(base.x, base.senales, { ...opc, activas: [e.id] }).ops])), [base, opc]);
  const i = base ? base.x.velas.length - 1 : 0;
  const ests = useMemo(() => (base ? estrategiasEn(base.x, i) : []), [base, i]);
  const agentes = useMemo(() => (base ? agentesEn(base.x, i, aj.spread) : []), [base, i, aj.spread]);
  const v = base ? decidir({ estado, sim, ests, activas: aj.activas, tick, formando, marco: aj.marco }) : null;

  // Aviso sonoro una sola vez por entrada nueva.
  const avisada = useRef(null); const clave = v?.entra ? `${v.pos.id}${v.pos.tSenal}` : null; const dirEntrada = v?.pos?.dir;
  useEffect(() => { if (!clave || avisada.current === clave) return; avisada.current = clave; if (avisos) sonar(dirEntrada); }, [clave, avisos, dirEntrada]);

  const alternar = (id) => cambiar({ activas: aj.activas.includes(id) ? aj.activas.filter((q) => q !== id) : [...aj.activas, id] });
  const [estTxt, estCol] = ESTADOS[estado]; const p = tick?.p ?? cerradas[cerradas.length - 1]?.c;
  const cab = (
    <div className="oro-caja p-3.5 sm:p-4 flex flex-wrap items-center gap-x-5 gap-y-3">
      <div className="mr-auto">
        <h1 className="text-lg sm:text-xl font-black text-white leading-tight">Mesa de Oro <span style={{ color: C.ambar }}>XAU/USD</span></h1>
        <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5" role="status"><span className="w-2 h-2 rounded-full" style={{ background: estCol }} />{estTxt}{tick && estado === 'vivo' ? ` · ${new Date(tick.t * 1000).toLocaleTimeString('es-CO', { hourCycle: 'h23', timeZone: 'America/Bogota' })}` : ''}</p>
      </div>
      {p && <p className="text-2xl sm:text-3xl font-black oro-mono" style={{ color: formando && p < formando.o ? C.rojo : C.verde }}>{n2(p)}</p>}
      <div className="flex items-center gap-2 w-full sm:w-auto">
        <div role="group" aria-label="Temporalidad" className="flex gap-1 rounded-xl bg-[#050b18] p-1">
          {MARCOS.map(([m, t]) => <button key={m} type="button" aria-pressed={aj.marco === m} onClick={() => cambiar({ marco: m })} className={`h-9 px-3.5 rounded-lg text-xs font-black cursor-pointer ${aj.marco === m ? 'bg-sky-400 text-slate-950' : 'text-slate-400'}`}>{t}</button>)}
        </div>
        <button type="button" aria-pressed={avisos} onClick={() => { setAvisos(!avisos); if (!avisos) sonar(1); }} className={`h-11 px-3.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ml-auto ${avisos ? 'bg-emerald-400 text-slate-950' : 'bg-[#050b18] text-slate-300'}`}>{avisos ? <Bell size={15} /> : <BellOff size={15} />} Sonido</button>
      </div>
    </div>
  );

  if (!base) return (
    <div className="oro rounded-3xl p-2.5 sm:p-4 space-y-3">{cab}
      <div className="oro-caja min-h-72 p-6 flex flex-col items-center justify-center text-center gap-4">
        {estado === 'error' ? <AlertTriangle size={30} color={C.ambar} /> : <Loader2 size={30} className="animate-spin" color={C.azul} />}
        <p className="text-sm text-slate-300 max-w-sm">{estado === 'error' ? 'No se pudo conectar con los precios de Deriv. Puede ser tu red, un bloqueador de anuncios o el servicio. Seguimos intentando.' : 'Descargando las velas del oro para analizarlas y probar las estrategias.'}</p>
        {estado === 'cargando' && <div className="w-52 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-sky-400 transition-[width]" style={{ width: `${progreso * 100}%` }} /></div>}
        {estado === 'error' && <button type="button" onClick={reconectar} className="h-11 px-5 rounded-xl bg-sky-400 text-slate-950 text-sm font-black inline-flex items-center gap-2 cursor-pointer"><RefreshCw size={15} /> Reintentar</button>}
      </div>
    </div>
  );

  const { pos } = v; const plan = pos || null; const st = estadisticas(sim.ops); const x = base.x;
  const cerca = [...ests].filter((e) => aj.activas.includes(e.id)).sort((a, b) => b.hechas / b.checks.length - a.hechas / a.checks.length)[0];
  const foco = plan ? { id: plan.id, dir: plan.dir, checks: plan.checks } : sim.bloqueo || cerca;
  const distancia = plan ? plan.r : 1.5 * x.atr[i]; const tam = tamano({ ...aj, distancia });
  const nivel = !plan && foco?.nivel ? { p: foco.nivel, color: POR_ID[foco.id].color, nombre: POR_ID[foco.id].nombre } : null;
  const visible = nivel && Math.abs(nivel.p - p) < 8 * x.atr[i] ? nivel : null;
  const favor = foco ? Math.round(consenso(agentes, foco.dir) * 6) : 0;

  return (
    <div className="oro rounded-3xl p-2.5 sm:p-4 space-y-3">
      {cab}
      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <div className="oro-caja p-4 lg:order-2 flex flex-col">
          <div aria-live="assertive">
            <p className={`rounded-2xl py-3.5 text-center text-3xl font-black tracking-wide text-slate-950 ${v.entra ? 'oro-latido' : ''}`} style={{ background: v.color }}>{v.titulo}</p>
            <p className="mt-2.5 text-sm text-slate-300 leading-snug">{v.txt}</p>
          </div>
          {plan && <dl className="mt-3 grid grid-cols-3 gap-2 text-center">{[['Entrada', plan.entrada, '#e2e8f0'], ['Stop', plan.sl, C.rojo], ['Objetivo', plan.tp, C.verde]].map(([t, q, c]) => <div key={t} className="rounded-xl bg-[#050b18] py-2"><dt className="text-[11px] font-bold text-slate-400">{t}</dt><dd className="oro-mono text-sm font-black" style={{ color: c }}>{n2(q)}</dd></div>)}</dl>}
          {foco && <div className="mt-4">
            <p className="text-xs font-black" style={{ color: POR_ID[foco.id].color }}>{POR_ID[foco.id].nombre} · {lado(foco.dir).toLowerCase()}</p>
            <ul className="mt-2 space-y-1.5">{foco.checks.map((c) => <li key={c.txt} className={`flex items-start gap-2 text-[13px] leading-snug ${c.ok ? 'text-slate-100' : 'text-slate-500'}`}>{c.ok ? <Check size={15} className="mt-px shrink-0" color={C.verde} aria-label="Cumplida" /> : <X size={15} className="mt-px shrink-0" aria-label="Pendiente" />}{c.txt}</li>)}</ul>
            <p className="mt-3 text-xs text-slate-400">{favor} de 6 agentes de dirección están de acuerdo.</p>
          </div>}
        </div>
        <div className="oro-caja p-4 lg:order-1">
          <Titulo extra={<span className="text-[11px] text-slate-500">Toca una estrategia para apagarla</span>}>10 agentes, 4 estrategias</Titulo>
          <RuedaOro agentes={agentes} estrategias={ests} porEstrategia={solas} activas={aj.activas} onAlternar={alternar} veredicto={v} logo={LOGO} />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <div className="oro-caja p-3 sm:p-4 min-w-0">
          <Titulo extra={<span className="text-[11px] text-slate-400"><span style={{ color: '#67e8f9' }}>media 9</span> · <span style={{ color: '#818cf8' }}>media 21</span> · hora de Bogotá</span>}>Gráfico {MARCOS.find(([m]) => m === aj.marco)[1]}</Titulo>
          <GraficoOro analisis={x} formando={formando} ops={sim.ops} pos={plan} nivel={visible} granularidad={aj.marco} />
        </div>
        <div className="oro-caja p-4">
          <Titulo>Registro de la simulación</Titulo>
          <ol className="max-h-[300px] lg:max-h-[390px] overflow-y-auto space-y-2 pr-1">
            {[...sim.registro].reverse().slice(0, 40).map((r, k) => {
              const [t, c] = r.tipo === 'entrada' ? [lado(r.dir), '#60a5fa'] : r.tipo === 'gana' ? ['GANÓ', C.verde] : r.tipo === 'pierde' ? ['PERDIÓ', C.rojo] : ['BLOQUEO', C.gris];
              return <li key={`${r.t}${r.tipo}${r.id}${sim.registro.length - k}`} className={k ? '' : 'oro-entra'}><div className="flex items-center gap-2 text-xs"><span className="oro-mono text-slate-500">{hora(r.t)}</span><b className="px-1.5 rounded text-[10px] leading-[18px] text-slate-950" style={{ background: c }}>{t}</b><span className="font-bold text-slate-200 truncate">{POR_ID[r.id].nombre}</span>{r.resultado != null && <span className="ml-auto oro-mono font-black" style={{ color: c }}>{signo(r.resultado, 1)}R</span>}</div>
                <p className="text-[11px] text-slate-500 pl-[42px]">{fecha(r.t)} · {r.tipo === 'entrada' ? `entrada ${n2(r.entrada)}, stop ${n2(r.sl)}` : r.motivo}</p></li>;
            })}
            {!sim.registro.length && <li className="text-sm text-slate-500">Sin operaciones en este periodo.</li>}
          </ol>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <div className="oro-caja p-4">
          <Titulo extra={<span className="text-[11px] text-slate-400">{fecha(x.velas[0].t)} – {fecha(x.velas[i].t)}</span>}>¿Qué tan bien habría funcionado?</Titulo>
          <p className="text-sm text-slate-300 leading-relaxed">Todas las activas juntas: <b className="text-white">{st.n} operaciones</b>, {n2(st.acierto * 100, 0)} % ganadas, <b style={{ color: st.total >= 0 ? C.verde : C.rojo }}>{signo(st.total, 1)}R</b> en total. Con objetivo 1:{REGLAS.objetivoR} y el spread, hace falta ganar algo más del 33 % para no perder.</p>
          <ul className="mt-3 grid sm:grid-cols-2 gap-2">
            {ESTRATEGIAS.map((e) => { const s = estadisticas(solas[e.id]); const [t, c] = JUICIO[s.juicio]; return (
              <li key={e.id} className="rounded-2xl bg-[#050b18] p-3"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: e.color }} /><b className="text-[13px] text-slate-100">{e.nombre}</b></div>
                <p className="mt-1 text-[11px] text-slate-500 leading-snug">{e.ayuda}</p>
                <p className="mt-2 text-xs text-slate-300 oro-mono">{s.n} op · {n2(s.acierto * 100, 0)} % · {signo(s.media)}R{s.n > 1 ? ` ± ${n2(s.margen)}` : ''}</p><p className="mt-0.5 text-xs font-bold" style={{ color: c }}>{t}</p></li>); })}
          </ul>
          <p className="mt-3 text-[11px] text-slate-500 leading-snug">R es lo que arriesgas en una operación: +2R es ganar el doble del riesgo. El ± es el margen de error: si la cifra puede ser cero o negativa, la estrategia no ha demostrado ventaja. Lo pasado no garantiza lo que viene.</p>
        </div>
        <div className="oro-caja p-4">
          <Titulo>Tu riesgo</Titulo>
          <div className="grid grid-cols-2 gap-3">
            <Numero etiqueta="Capital (USD)" valor={aj.capital} min={10} max={1000000} paso={10} onCambiar={(capital) => cambiar({ capital })} />
            <Numero etiqueta="Riesgo (%)" valor={aj.riesgo} min={0.1} max={2} paso={0.1} onCambiar={(riesgo) => cambiar({ riesgo })} />
          </div>
          <div className="mt-3"><Numero etiqueta="Spread (USD por onza)" valor={aj.spread} min={0} max={10} paso={0.01} ayuda="Míralo en MetaTrader: precio de compra menos precio de venta." onCambiar={(spread) => cambiar({ spread })} /></div>
          <div className="mt-3 rounded-2xl p-3 text-[13px] leading-snug" style={{ background: tam.alcanza ? 'rgba(45,212,167,.1)' : 'rgba(251,191,36,.12)' }}>
            {tam.alcanza ? <p>Con un stop a ${n2(distancia)}: <b className="text-white">{n2(tam.lotes)} lotes</b>, para arriesgar hasta ${n2(tam.dinero)}.</p>
              : <p><b style={{ color: C.ambar }}>El lote mínimo es demasiado para tu cuenta.</b> Con un stop a ${n2(distancia)}, 0,01 lotes arriesgan ${n2(tam.perdidaMinima)}: el {n2(tam.pctMinimo, 1)} % de tu capital. Para arriesgar el {n2(aj.riesgo, 1)} % harían falta unos ${n2(tam.capitalNecesario, 0)}.</p>}
            <p className="mt-1.5 text-[11px] text-slate-400">Calculado con 100 onzas por lote. Confírmalo en la ficha del símbolo en MetaTrader.</p>
          </div>
        </div>
      </div>

      <div className="oro-caja p-4">
        <Titulo>Qué dice cada agente</Titulo>
        <ul className="grid grid-cols-2 lg:grid-cols-5 gap-2">{agentes.map((a) => <li key={a.id} className="rounded-xl bg-[#050b18] px-3 py-2.5"><p className="text-[11px] font-bold text-slate-400">{a.nombre}</p><p className="text-[13px] font-extrabold text-slate-100 leading-tight mt-0.5">{a.dato}</p><p className="text-[11px] font-bold mt-0.5" style={{ color: colorAgente(a) }}>{textoAgente(a)}</p></li>)}</ul>
      </div>
      <p className="px-2 pb-1 text-[11px] text-slate-500 leading-snug">Herramienta de análisis: no envía órdenes ni es asesoría financiera. Precio de Deriv; puede variar frente a tu MetaTrader. El agente de noticias solo evita las horas habituales de datos de EE. UU.; revisa el calendario económico. Prueba primero en demo.</p>
    </div>
  );
}
