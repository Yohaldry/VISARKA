import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, BellOff, Check, Loader2, Maximize2, RefreshCw, Volume2, X } from 'lucide-react';
import { ESTRATEGIAS, REGLAS, agentesEn, buscarSenales, consenso, estadisticas, estrategiasEn, preparar, simular, tamano, zonasEn } from './motor';
import { useOro } from './useOro';
import { C, LOGO, MARCOS, POR_ID, fecha, lado, n2, signo } from './formato';
import { decidir } from './decidir';
import { MERCADO, MERCADOS, alzas, opcionesDe, spreadDe } from './mercados';
import { useEscaner } from './useEscaner';
import EscanerOro from './EscanerOro';
import { TONOS, muestra, prepararAudio, useAudioListo } from './alarma';
import Capa, { useVertical } from './Capa';
import GraficoOro from './GraficoOro';
import RuedaOro, { colorAgente, textoAgente } from './RuedaOro';
import AlertaEntrada from './AlertaEntrada';
import AvisosTelefono from './AvisosTelefono';
import ComparadorOro from './ComparadorOro';
import EntradasOro, { DetalleOp } from './EntradasOro';
import './oro.css';

const CLAVE = 'visarka_mesa_oro';
const INICIAL = { marco: 300, capital: 100, riesgo: 1, spread: 0.3, activas: ESTRATEGIAS.map((e) => e.id), todoElDia: true, freno: false, sonido: true, tono: 'suave', objetivo: 2, mercado: 'oro', spreads: {}, avisarStep: false };
function leerAjustes() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || '{}'); const a = { ...INICIAL, ...g };
    return { marco: MARCOS.some(([m]) => m === a.marco) ? a.marco : 300, capital: a.capital > 0 ? a.capital : 100, riesgo: a.riesgo > 0 && a.riesgo <= 2 ? a.riesgo : 1, spread: a.spread >= 0 ? a.spread : 0.3, activas: Array.isArray(a.activas) ? a.activas.filter((x) => POR_ID[x]) : INICIAL.activas, todoElDia: a.todoElDia !== false, freno: a.freno === true, sonido: a.sonido !== false, tono: TONOS.some(([t]) => t === a.tono) ? a.tono : 'suave', objetivo: [1, 2, 3].includes(a.objetivo) ? a.objetivo : 2, mercado: MERCADO[a.mercado] ? a.mercado : 'oro', spreads: Object.fromEntries(Object.entries(a.spreads || {}).filter(([k, q]) => MERCADO[k] && q >= 0)), avisarStep: a.avisarStep === true };
  } catch { return INICIAL; }
}
const PESTANAS = [['escaner', 'Escáner'], ['mesa', 'Mesa'], ['entradas', 'Entradas'], ['resultados', 'Resultados'], ['ajustes', 'Ajustes']];
const JUICIO = {
  sin: ['Sin operaciones', C.gris], pocas: ['Muy pocas operaciones para juzgar', C.gris], pierde: ['Pierde dinero en este periodo', C.rojo],
  dudosa: ['Sin ventaja demostrada', C.ambar], ventaja: ['Positiva en este periodo', C.verde],
};
const ESTADOS = { conectando: ['Conectando', C.ambar], cargando: ['Descargando historia', C.ambar], vivo: ['En vivo', C.verde], cerrado: ['Mercado cerrado', C.gris], quieto: ['Sin precio reciente', C.rojo], error: ['Sin conexión', C.rojo] };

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

const Condiciones = ({ foco, favor }) => (
  <><ul className="mt-2 space-y-1.5">{foco.checks.map((c) => <li key={c.txt} className={`flex items-start gap-2 text-[13px] leading-snug ${c.ok ? 'text-slate-100' : 'text-slate-500'}`}>{c.ok ? <Check size={15} className="mt-px shrink-0" color={C.verde} aria-label="Cumplida" /> : <X size={15} className="mt-px shrink-0" aria-label="Pendiente" />}{c.txt}</li>)}</ul>
    <p className="mt-3 text-xs text-slate-400">{favor} de 6 agentes de dirección están de acuerdo.</p></>
);
const Interruptor = ({ titulo, texto, activo, onCambiar }) => (
  <button type="button" role="switch" aria-checked={activo} onClick={() => onCambiar(!activo)} className="w-full flex items-center gap-3 text-left rounded-2xl bg-[#050b18] p-3 cursor-pointer">
    <span className="flex-1"><b className="block text-[13px] text-slate-100">{titulo}</b><span className="block text-[11px] text-slate-500 leading-snug mt-0.5">{texto}</span></span>
    <span className={`w-12 h-7 rounded-full p-1 transition-colors ${activo ? 'bg-emerald-400' : 'bg-slate-700'}`}><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${activo ? 'translate-x-5' : ''}`} /></span>
  </button>
);

export default function MesaOro() {
  const [aj, setAj] = useState(leerAjustes); const [pestana, setPestana] = useState('escaner'); const [panorama, setPanorama] = useState(false);
  const [detalle, setDetalle] = useState(null); const [alerta, setAlerta] = useState(null); const vertical = useVertical(); const girada = panorama && vertical;
  const audioListo = useAudioListo(); const mudo = aj.sonido && !audioListo;
  const cambiar = useCallback((x) => setAj((a) => ({ ...a, ...x })), []);
  useEffect(() => { try { localStorage.setItem(CLAVE, JSON.stringify(aj)); } catch { /* sin almacenamiento */ } }, [aj]);
  const { estado, progreso, cerradas, formando, tick, reconectar } = useOro(aj.marco, MERCADO[aj.mercado].simbolo);
  const mercado = MERCADO[aj.mercado]; const spread = spreadDe(aj, aj.mercado); const D = mercado.azar ? '' : '$'; const fotos = useEscaner(aj.marco, aj);

  // Con el sonido activo: el primer toque habilita el audio y la pantalla no se apaga sola mientras la mesa esté abierta.
  useEffect(() => {
    if (!aj.sonido) return undefined; let luz = null; let vivo = true;
    const pedirLuz = async () => { try { if (document.visibilityState === 'visible') { const l = await navigator.wakeLock?.request('screen'); if (vivo) luz = l; else l?.release(); } } catch { /* no disponible */ } };
    pedirLuz(); document.addEventListener('visibilitychange', pedirLuz); document.addEventListener('click', prepararAudio);
    return () => { vivo = false; luz?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', pedirLuz); document.removeEventListener('click', prepararAudio); };
  }, [aj.sonido]);

  const base = useMemo(() => { if (cerradas.length < 300) return null; const x = preparar(cerradas); return { x, senales: buscarSenales(x) }; }, [cerradas]);
  const opc = useMemo(() => opcionesDe(aj, aj.mercado), [aj]);
  const sim = useMemo(() => base && simular(base.x, base.senales, opc), [base, opc]);
  const solas = useMemo(() => base && Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, simular(base.x, base.senales, { ...opc, activas: [e.id] }).ops])), [base, opc]);
  const i = base ? base.x.velas.length - 1 : 0;
  const ests = useMemo(() => (base ? estrategiasEn(base.x, i) : []), [base, i]);
  const agentes = useMemo(() => (base ? agentesEn(base.x, i, opc.spread, opc.todoElDia, opc.continuo) : []), [base, i, opc]);
  const v = base ? decidir({ estado, sim, ests, activas: aj.activas, tick, formando, marco: aj.marco }) : null;

  // Una alerta por cada entrada nueva, mientras siga vigente: la del mercado abierto en la mesa y las de los demás, que vigila el escáner.
  const llave = (id, pos) => `${id}${aj.marco}${pos.id}${pos.dir}${pos.tSenal}`;
  const vigentes = [...(v?.entra ? [{ id: aj.mercado, pos: v.pos }] : []), ...fotos.filter((q) => q.listo && q.id !== aj.mercado && q.v.entra).map((q) => ({ id: q.id, pos: q.v.pos }))].filter((q) => aj.avisarStep || !MERCADO[q.id].azar);
  const avisadas = useRef(new Set()); const nueva = alerta ? null : vigentes.find((q) => !avisadas.current.has(llave(q.id, q.pos))); const clave = nueva ? llave(nueva.id, nueva.pos) : null;
  useEffect(() => { if (!clave || avisadas.current.has(clave)) return; avisadas.current.add(clave); setAlerta({ pos: nueva.pos, mercado: nueva.id, clave, marco: aj.marco }); }, [clave, nueva, aj.marco]);
  const abrirMercado = useCallback((id) => { setDetalle(null); cambiar({ mercado: id }); }, [cambiar]);
  const cerrarAlerta = useCallback(() => setAlerta(null), []); const cerrarDetalle = useCallback(() => setDetalle(null), []); const cerrarPanorama = useCallback(() => setPanorama(false), []);

  const alternar = (id) => cambiar({ activas: aj.activas.includes(id) ? aj.activas.filter((q) => q !== id) : [...aj.activas, id] });
  const [estTxt, estCol] = ESTADOS[estado]; const p = tick?.p ?? cerradas[cerradas.length - 1]?.c;
  const [ult, setUlt] = useState({ p, sube: true }); if (p !== ult.p) setUlt({ p, sube: p >= (ult.p ?? p) }); const { sube } = ult;
  const precio = (tam) => p && <p key={p} className={`${tam} font-black oro-mono ${sube ? 'oro-sube' : 'oro-baja'}`} style={{ color: formando && p < formando.o ? C.rojo : C.verde }}>{n2(p)}</p>;
  const marcos = <div role="group" aria-label="Temporalidad" className="flex gap-1 rounded-xl bg-[#050b18] p-1">{MARCOS.map(([m, t]) => <button key={m} type="button" aria-pressed={aj.marco === m} onClick={() => { setDetalle(null); cambiar({ marco: m }); }} className={`h-9 px-3.5 rounded-lg text-xs font-black cursor-pointer ${aj.marco === m ? 'bg-sky-400 text-slate-950' : 'text-slate-400'}`}>{t}</button>)}</div>;
  const sonido = <button type="button" aria-pressed={aj.sonido} aria-label="Sonido de alertas" onClick={() => { if (!aj.sonido || mudo) muestra(aj.tono); if (!mudo) cambiar({ sonido: !aj.sonido }); }} className={`h-11 px-3.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${mudo ? 'bg-amber-400 text-slate-950' : aj.sonido ? 'bg-emerald-400 text-slate-950' : 'bg-[#050b18] text-slate-300'}`}>{aj.sonido ? <Bell size={16} /> : <BellOff size={16} />}<span className="hidden sm:inline">Sonido</span></button>;
  const marcoClase = 'oro -mx-3 -mt-4 -mb-28 pb-32 sm:mx-0 sm:mt-0 sm:mb-0 sm:pb-4 sm:rounded-3xl min-h-dvh sm:min-h-0 px-2 sm:p-4';
  const cab = (
    <div className="sticky top-12 lg:static z-20 -mx-2 px-3 sm:mx-0 sm:px-0 py-2.5 lg:py-0 bg-[#050b18]/95 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="mr-auto min-w-0"><h1 className="hidden lg:block text-xl font-black text-white">Mesa de Oro <span style={{ color: C.ambar }}>{mercado.azar ? mercado.nombre : 'XAU/USD'}</span></h1>{precio('text-[26px] leading-none lg:text-3xl')}
          <p className="mt-1 text-[11px] text-slate-400 flex items-center gap-1.5 whitespace-nowrap" role="status"><span className="w-2 h-2 rounded-full shrink-0" style={{ background: estCol }} />{mercado.corto} · {estTxt}{tick && estado === 'vivo' && <span className="hidden sm:inline"> · {new Date(tick.t * 1000).toLocaleTimeString('es-CO', { hourCycle: 'h23', timeZone: 'America/Bogota' })}</span>}</p></div>
        {marcos}{sonido}
      </div>
      {mudo && <button type="button" onClick={() => muestra(aj.tono)} className="mt-2.5 w-full h-12 rounded-2xl bg-amber-400 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"><Volume2 size={18} /> Toca aquí para activar el sonido</button>}
    </div>
  );

  const pestanas = <div role="tablist" aria-label="Partes de la mesa" className="lg:hidden grid grid-cols-5 gap-0.5 mb-2 rounded-2xl bg-[#0a1326] p-1">{PESTANAS.map(([id, t]) => <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => setPestana(id)} className={`h-10 rounded-xl text-[12px] font-extrabold cursor-pointer transition-colors ${pestana === id ? 'bg-[#1c2c4e] text-white' : 'text-slate-400'}`}>{t}</button>)}</div>;
  const elegir = <div role="group" aria-label="Mercado" className={`${pestana === 'escaner' ? 'hidden lg:flex' : 'flex'} gap-1.5 overflow-x-auto oro-sinbarra mb-2 lg:mt-3`}>{MERCADOS.map((m) => <button key={m.id} type="button" aria-pressed={aj.mercado === m.id} onClick={() => abrirMercado(m.id)} className={`shrink-0 h-10 px-3.5 rounded-xl text-xs font-black cursor-pointer ${aj.mercado === m.id ? 'bg-amber-400 text-slate-950' : 'bg-[#0a1326] text-slate-300'}`}>{m.corto}</button>)}</div>;
  const escaner = <div className={`${pestana === 'escaner' ? '' : 'hidden lg:block'} lg:mt-3`}><EscanerOro fotos={fotos} marco={aj.marco} onAbrir={(id) => { abrirMercado(id); setPestana('mesa'); window.scrollTo({ top: 0 }); }} /></div>;
  const fotoAlerta = alerta && alerta.mercado !== aj.mercado ? fotos.find((q) => q.id === alerta.mercado) : null;
  const avisoAlerta = alerta && <AlertaEntrada key={alerta.clave} pos={alerta.pos} marco={alerta.marco} prueba={alerta.prueba} mercado={MERCADO[alerta.mercado]} precio={fotoAlerta?.p ?? p} vigente={vigentes.some((q) => llave(q.id, q.pos) === alerta.clave)} tam={tamano({ ...aj, distancia: alerta.pos.r })} sonido={aj.sonido} tono={aj.tono} girada={girada} onCerrar={cerrarAlerta} onVer={() => { setAlerta(null); abrirMercado(alerta.mercado); setPestana('mesa'); }} />;

  if (!base) return (
    <div className={marcoClase}>{cab}{pestanas}{escaner}{elegir}<div className={pestana === 'escaner' ? 'hidden lg:block' : ''}>
      <div className="oro-caja mt-3 min-h-72 p-6 flex flex-col items-center justify-center text-center gap-4">
        {estado === 'error' ? <AlertTriangle size={30} color={C.ambar} /> : <Loader2 size={30} className="animate-spin" color={C.azul} />}
        <p className="text-sm text-slate-300 max-w-sm">{estado === 'error' ? 'No se pudo conectar con los precios de Deriv. Puede ser tu red, un bloqueador de anuncios o el servicio. Seguimos intentando.' : 'Descargando las velas de este mercado para analizarlas y probar las estrategias.'}</p>
        {estado === 'cargando' && <div className="w-52 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-sky-400 transition-[width]" style={{ width: `${progreso * 100}%` }} /></div>}
        {estado === 'error' && <button type="button" onClick={reconectar} className="h-11 px-5 rounded-xl bg-sky-400 text-slate-950 text-sm font-black inline-flex items-center gap-2 cursor-pointer"><RefreshCw size={15} /> Reintentar</button>}
      </div></div>{avisoAlerta}
    </div>
  );

  const plan = v.pos || null; const st = estadisticas(sim.ops); const x = base.x;
  const cerca = [...ests].filter((e) => aj.activas.includes(e.id)).sort((a, b) => b.hechas / b.checks.length - a.hechas / a.checks.length)[0];
  const foco = plan ? { id: plan.id, dir: plan.dir, checks: plan.checks } : sim.bloqueo || cerca;
  const distancia = plan ? plan.r : 1.5 * x.atr[i]; const tam = tamano({ ...aj, spread, distancia });
  const nivel = !plan && foco?.nivel ? { p: foco.nivel, color: POR_ID[foco.id].color, nombre: POR_ID[foco.id].nombre } : null;
  const visible = nivel && Math.abs(nivel.p - p) < 8 * x.atr[i] ? nivel : null;
  // Dónde nacería la próxima alerta. Con una operación abierta, el freno puesto o sin precio en vivo no habrá alerta, así que no se dibuja.
  const zonas = !plan && !sim.parado && estado === 'vivo' ? zonasEn(x, i, { activas: aj.activas, usadas: sim.usadas }) : null;
  const favor = foco ? Math.round(consenso(agentes, foco.dir) * 6) : 0;
  const grafico = { analisis: x, formando, ops: sim.ops, pos: plan, nivel: visible, zonas, granularidad: aj.marco, onOp: setDetalle };
  const en = (id) => (pestana === id ? '' : 'hidden lg:block');
  const probar = () => { const d = Math.max(3, 1.5 * x.atr[i]); setAlerta({ prueba: true, mercado: aj.mercado, marco: aj.marco, clave: `prueba${Date.now()}`, pos: { id: 'retest', dir: 1, entrada: p, sl: p - d, tp: p + 2 * d, r: d, tSenal: 0 } }); };
  const niveles = plan && <dl className="grid grid-cols-3 gap-2 text-center">{[['Entrada', plan.entrada, '#e2e8f0'], ['Stop', plan.sl, C.rojo], ['Objetivo', plan.tp, C.verde]].map(([t, q, c]) => <div key={t} className="rounded-xl bg-[#050b18] py-2"><dt className="text-[11px] font-bold text-slate-400">{t}</dt><dd className="oro-mono text-sm font-black" style={{ color: c }}>{n2(q)}</dd></div>)}</dl>;

  return (
    <div className={marcoClase}>
      {cab}
      {pestanas}{escaner}{elegir}

      <div className={`${en('mesa')} space-y-2 lg:space-y-3 lg:mt-3`}>
        <div className="grid gap-2 lg:gap-3 lg:grid-cols-[1fr_340px]">
          <div className="oro-caja p-3 lg:p-4 lg:order-2">
            <div aria-live="polite" className="flex items-center gap-3 lg:block">
              <p className={`shrink-0 rounded-2xl px-4 py-3 text-center text-xl lg:text-3xl font-black text-slate-950 ${v.entra ? 'oro-latido' : ''}`} style={{ background: v.color }}>{v.titulo}</p>
              <p className="lg:mt-2.5 text-[13px] lg:text-sm text-slate-300 leading-snug">{v.txt}</p>
            </div>
            {niveles && <div className="mt-3">{niveles}</div>}
            {sim.seguidas >= REGLAS.perdidasSeguidas && <p className="mt-3 flex gap-2 rounded-xl bg-amber-400/10 px-3 py-2 text-xs leading-snug text-amber-200"><AlertTriangle size={15} className="shrink-0" /> La simulación lleva {sim.seguidas} pérdidas seguidas hoy. Sigue dando entradas, pero ve con cuidado.</p>}
            {foco && <details className="mt-3 lg:hidden"><summary className="text-xs font-black cursor-pointer" style={{ color: POR_ID[foco.id].color }}>{POR_ID[foco.id].nombre}: {foco.checks.filter((c) => c.ok).length} de {foco.checks.length} condiciones</summary><Condiciones foco={foco} favor={favor} /></details>}
            {foco && <div className="hidden lg:block mt-4"><p className="text-xs font-black" style={{ color: POR_ID[foco.id].color }}>{POR_ID[foco.id].nombre} · {lado(foco.dir).toLowerCase()}</p><Condiciones foco={foco} favor={favor} /></div>}
          </div>
          <div className="oro-caja overflow-hidden min-w-0 lg:order-1">
            <div className="flex items-center gap-2 px-3 pt-2.5"><p className="text-[11px] text-slate-400 mr-auto"><span style={{ color: '#67e8f9' }}>media 9</span> · <span style={{ color: '#818cf8' }}>media 21</span> · hora de Bogotá</p>
              <button type="button" onClick={() => setPanorama(true)} className="h-9 px-3 rounded-xl bg-[#16233f] text-xs font-black text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"><Maximize2 size={14} /> Panorama</button></div>
            <GraficoOro {...grafico} className="h-[52dvh] min-h-[330px] lg:h-[470px]" />
            {zonas && <div className="px-3 pb-3 pt-1 space-y-1.5">
              {zonas.map((z) => { const col = z.dir > 0 ? C.verde : C.rojo; const falta = p > z.hi ? p - z.hi : p < z.lo ? z.lo - p : 0; return (
                <div key={z.dir} className="flex items-center gap-3 rounded-xl bg-[#050b18] px-3 py-2.5" style={{ borderLeft: `4px solid ${col}` }}>
                  <div className="flex-1 min-w-0"><p className="text-[13px] font-black" style={{ color: col }}>Posible {lado(z.dir).toLowerCase()} · <span className="oro-mono">{n2(z.lo)} – {n2(z.hi)}</span></p>
                    <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{POR_ID[z.id].nombre}, {z.hechas} de {z.de}. Falta: {z.falta.toLowerCase()}.</p></div>
                  <p className="shrink-0 text-right text-[11px] font-bold text-slate-300">{falta ? <>a <span className="oro-mono text-[13px]">{D}{n2(falta)}</span></> : 'Precio en zona'}</p>
                </div>); })}
              <p className="text-[11px] text-slate-500 leading-snug">{zonas.length ? 'Zona aproximada donde nacería la alerta. No entres por la línea: muchas no llegan a confirmarse.' : 'Ahora no hay ninguna zona de entrada cercana.'}</p>
            </div>}
          </div>
        </div>
        <div className="grid gap-2 lg:gap-3 lg:grid-cols-2">
          <div className="oro-caja p-3 lg:p-4"><Titulo>10 agentes, 4 estrategias</Titulo><RuedaOro agentes={agentes} estrategias={ests} porEstrategia={solas} activas={aj.activas} onAlternar={alternar} veredicto={v} logo={LOGO} /><p className="mt-1 text-center text-[11px] text-slate-500">Toca una estrategia para apagarla o encenderla</p></div>
          <div className="oro-caja p-3 lg:p-4"><Titulo>Qué dice cada agente</Titulo><ul className="grid grid-cols-2 gap-2">{agentes.map((a) => <li key={a.id} className="rounded-xl bg-[#050b18] px-3 py-2.5"><p className="text-[11px] font-bold text-slate-400">{a.nombre}</p><p className="text-[13px] font-extrabold text-slate-100 leading-tight mt-0.5">{a.dato}</p><p className="text-[11px] font-bold mt-0.5" style={{ color: colorAgente(a) }}>{textoAgente(a)}</p></li>)}</ul></div>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:gap-3 lg:mt-3">
        <div className={`${en('entradas')} oro-caja p-3 lg:p-4 lg:max-h-[640px] lg:overflow-y-auto`}><Titulo>Entradas anteriores</Titulo><EntradasOro sim={sim} onOp={setDetalle} /></div>
        <div className={`${en('resultados')} oro-caja p-3 lg:p-4`}>
          <Titulo extra={<span className="text-[11px] text-slate-400">{fecha(x.velas[0].t)} – {fecha(x.velas[i].t)}</span>}>¿Qué tan bien habría funcionado?</Titulo>
          <p className="text-sm text-slate-300 leading-relaxed">Todas las activas juntas: <b className="text-white">{st.n} operaciones</b>, {n2(st.acierto * 100, 0)} % ganadas, <b style={{ color: st.total >= 0 ? C.verde : C.rojo }}>{signo(st.total, 1)}R</b> en total. Con objetivo 1:{aj.objetivo} y el spread, hace falta ganar algo más del {Math.round(100 / (1 + aj.objetivo))} % para no perder.</p>
          <ul className="mt-3 grid sm:grid-cols-2 gap-2">
            {ESTRATEGIAS.map((e) => { const s = estadisticas(solas[e.id]); const [t, c] = JUICIO[s.juicio]; return (
              <li key={e.id} className="rounded-2xl bg-[#050b18] p-3"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: e.color }} /><b className="text-[13px] text-slate-100">{e.nombre}</b></div>
                <p className="mt-1 text-[11px] text-slate-500 leading-snug">{e.ayuda}</p>
                <p className="mt-2 text-xs text-slate-300 oro-mono">{s.n} op · {n2(s.acierto * 100, 0)} % · {signo(s.media)}R{s.n > 1 ? ` ± ${n2(s.margen)}` : ''}</p><p className="mt-0.5 text-xs font-bold" style={{ color: c }}>{t}</p></li>); })}
          </ul>
          <p className="mt-3 text-[11px] text-slate-500 leading-snug">R es lo que arriesgas en una operación: +2R es ganar el doble del riesgo. El ± es el margen de error: si la cifra puede ser cero o negativa, la estrategia no ha demostrado ventaja. Lo pasado no garantiza lo que viene.</p>
          {mercado.azar ? <p className="mt-4 rounded-2xl bg-violet-400/10 px-3 py-2.5 text-xs leading-snug text-violet-100"><b>{mercado.corto} es azar 50/50.</b> El {n2(alzas(x.velas), 1)} % de estas velas cerró al alza. Si alguna estrategia sale en verde aquí, es suerte: por eso no hay comparador para este índice.</p> : <ComparadorOro spread={aj.spread} onUsar={(f) => { setDetalle(null); cambiar({ marco: f.marco, activas: [f.id], todoElDia: f.todoElDia, objetivo: f.objetivo }); setPestana('mesa'); window.scrollTo({ top: 0 }); }} />}
        </div>
      </div>

      <div className={`${en('ajustes')} lg:mt-3`}><div className="grid gap-2 lg:gap-3 lg:grid-cols-3">
        <div className="oro-caja p-3 lg:p-4"><AvisosTelefono ajustes={aj} /></div>
        <div className="oro-caja p-3 lg:p-4">
          <Titulo>Tu riesgo</Titulo>
          <div className="grid grid-cols-2 gap-3">
            <Numero etiqueta="Capital (USD)" valor={aj.capital} min={10} max={1000000} paso={10} onCambiar={(capital) => cambiar({ capital })} />
            <Numero etiqueta="Riesgo (%)" valor={aj.riesgo} min={0.1} max={2} paso={0.1} onCambiar={(riesgo) => cambiar({ riesgo })} />
          </div>
          <div className="mt-3"><Numero key={mercado.id} etiqueta={mercado.azar ? `Spread de ${mercado.corto} (puntos de precio)` : 'Spread del oro (USD por onza)'} valor={spread} min={0} max={10} paso={0.01} ayuda="Míralo en MetaTrader: precio de compra menos precio de venta." onCambiar={(q) => cambiar(mercado.azar ? { spreads: { ...aj.spreads, [mercado.id]: q } } : { spread: q })} /></div>
          {mercado.azar ? <p className="mt-3 rounded-2xl bg-violet-400/10 p-3 text-[13px] leading-snug text-violet-100">Para {mercado.corto} no calculo el lote: el contrato es distinto al del oro. Mira el tamaño y el lote mínimo en la ficha del símbolo en MetaTrader.</p> : <div className="mt-3 rounded-2xl p-3 text-[13px] leading-snug" style={{ background: tam.alcanza ? 'rgba(45,212,167,.1)' : 'rgba(251,191,36,.12)' }}>
            {tam.alcanza ? <p>Con un stop a ${n2(distancia)}: <b className="text-white">{n2(tam.lotes)} lotes</b>, para arriesgar hasta ${n2(tam.dinero)}.</p>
              : <p><b style={{ color: C.ambar }}>El lote mínimo es demasiado para tu cuenta.</b> Con un stop a ${n2(distancia)}, 0,01 lotes arriesgan ${n2(tam.perdidaMinima)}: el {n2(tam.pctMinimo, 1)} % de tu capital. Para arriesgar el {n2(aj.riesgo, 1)} % harían falta unos ${n2(tam.capitalNecesario, 0)}.</p>}
            <p className="mt-1.5 text-[11px] text-slate-400">Calculado con 100 onzas por lote. Confírmalo en la ficha del símbolo en MetaTrader.</p>
          </div>}
        </div>
        <div className="oro-caja p-3 lg:p-4 space-y-2">
          <Titulo>Funcionamiento</Titulo>
          <Interruptor titulo="Buscar entradas todo el día" texto="Apagado, solo busca de 2:00 a. m. a 3:00 p. m. de Bogotá, cuando hay más movimiento." activo={aj.todoElDia} onCambiar={(todoElDia) => cambiar({ todoElDia })} />
          <Interruptor titulo="Avisar también en Step Index" texto="Son azar 50/50: sus alertas no tienen ventaja y pueden ser muchas. Apagado, solo se ven en el escáner." activo={aj.avisarStep} onCambiar={(avisarStep) => cambiar({ avisarStep })} />
          <Interruptor titulo="Freno diario" texto={`Deja de dar entradas tras ${REGLAS.perdidasSeguidas} pérdidas seguidas o ${REGLAS.maxDia} operaciones en el día.`} activo={aj.freno} onCambiar={(freno) => cambiar({ freno })} />
          <div className="flex items-center gap-2 rounded-2xl bg-[#050b18] p-3"><span className="flex-1"><b className="block text-[13px] text-slate-100">Objetivo</b><span className="block text-[11px] text-slate-500 leading-snug mt-0.5">Ganancia buscada por cada parte arriesgada.</span></span>{[1, 2, 3].map((o) => <button key={o} type="button" aria-pressed={aj.objetivo === o} onClick={() => cambiar({ objetivo: o })} className={`h-10 px-3 rounded-xl text-xs font-black cursor-pointer ${aj.objetivo === o ? 'bg-sky-400 text-slate-950' : 'bg-[#13203c] text-slate-400'}`}>1:{o}</button>)}</div>
          <div className="rounded-2xl bg-[#050b18] p-3"><b className="block text-[13px] text-slate-100">Sonido de la alerta</b><div className="mt-2 grid grid-cols-3 gap-1.5">{TONOS.map(([id, t]) => <button key={id} type="button" aria-pressed={aj.tono === id} onClick={() => { cambiar({ tono: id, sonido: true }); muestra(id); }} className={`h-11 rounded-xl text-xs font-black cursor-pointer ${aj.tono === id ? 'bg-sky-400 text-slate-950' : 'bg-[#13203c] text-slate-400'}`}>{t}</button>)}</div></div>
          <button type="button" onClick={probar} className="w-full h-12 rounded-2xl bg-amber-400 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"><Bell size={17} /> Probar la alerta</button>
          <p className="text-[11px] text-slate-500 leading-snug">Esta alerta suena solo con la página abierta y la pantalla encendida. Con el teléfono bloqueado, usa los avisos por Telegram.</p>
        </div>
      </div></div>
      <p className="px-2 pt-3 text-[11px] text-slate-500 leading-snug">Herramienta de análisis: no envía órdenes ni es asesoría financiera. Precio de Deriv; puede variar frente a tu MetaTrader. El agente de noticias solo evita las horas habituales de datos de EE. UU.; revisa el calendario económico. Prueba primero en demo.</p>

      {panorama && <Capa girada={girada} nivel={120} etiqueta="Gráfico en panorama" onCerrar={cerrarPanorama}>
        <div className="h-full flex flex-col" style={{ padding: girada ? '6px max(10px, env(safe-area-inset-bottom)) 6px max(10px, env(safe-area-inset-top))' : '6px max(10px, env(safe-area-inset-right)) 6px max(10px, env(safe-area-inset-left))' }}>
          <header className="flex items-center gap-3 pb-1.5">{precio('text-2xl')}<b className={`rounded-xl px-3 py-1.5 text-sm text-slate-950 ${v.entra ? 'oro-latido' : ''}`} style={{ background: v.color }}>{v.titulo}</b><p className="flex-1 min-w-0 text-[11px] leading-tight text-slate-400 line-clamp-2">{v.txt}</p>{marcos}{sonido}<button type="button" aria-label="Cerrar panorama" onClick={cerrarPanorama} className="w-11 h-11 shrink-0 rounded-xl bg-[#16233f] flex items-center justify-center cursor-pointer"><X size={19} /></button></header>
          <GraficoOro {...grafico} girado={girada} libre className="flex-1 min-h-0" />
        </div>
      </Capa>}
      {detalle && <DetalleOp op={detalle} ops={sim.ops} analisis={x} marco={aj.marco} mercado={mercado} girada={girada} onCerrar={cerrarDetalle} onOp={setDetalle} />}
      {avisoAlerta}
    </div>
  );
}
