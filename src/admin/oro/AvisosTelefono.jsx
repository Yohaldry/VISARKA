import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Check, Copy, ExternalLink, Loader2, Send } from 'lucide-react';
import { auth } from '../../components/firebase';
import { C, MARCOS } from './formato';

async function llamar(accion, datos = {}) {
  const token = await auth.currentUser?.getIdToken(); if (!token) throw new Error('Vuelve a iniciar sesión');
  const r = await fetch('/api/oro', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ accion, ...datos }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'No se pudo conectar con el servidor'); return j;
}
const hace = (ms) => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const boton = 'h-12 px-4 rounded-2xl text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50';

const Paso = ({ n, titulo, hecho, abierto, children }) => (
  <li className="rounded-2xl bg-[#050b18] p-3"><p className="flex items-center gap-2.5 text-[13px] font-extrabold text-slate-100"><span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black text-slate-950" style={{ background: hecho ? C.verde : abierto ? C.azul : '#475569' }}>{hecho ? <Check size={14} /> : n}</span>{titulo}</p>{abierto && <div className="mt-2.5 space-y-2.5 text-[13px] text-slate-300 leading-relaxed">{children}</div>}</li>
);

// Avisos con el teléfono bloqueado: guía para conectar Telegram y el programador, y estado del vigilante.
export default function AvisosTelefono({ ajustes }) {
  const [e, setE] = useState(null); const [token, setToken] = useState(''); const [ocupado, setOcupado] = useState(''); const [msg, setMsg] = useState(null); const [copiado, setCopiado] = useState(false);
  const hacer = useCallback(async (accion, datos, bien) => {
    setOcupado(accion); setMsg(null);
    try { setE(await llamar(accion, datos)); if (bien) setMsg({ txt: bien, ok: true }); return true; } catch (x) { setMsg({ txt: x.message }); return false; } finally { setOcupado(''); }
  }, []);
  useEffect(() => { const ver = () => document.visibilityState === 'visible' && llamar('estado').then(setE).catch((x) => setE((a) => a || { fallo: x.message })); ver(); const r = setInterval(ver, 60000); return () => clearInterval(r); }, []);

  // Capital, spread, estrategias… se copian al vigilante cuando cambian aquí. La temporalidad del aviso se elige aparte.
  const { capital, riesgo, spread, activas, todoElDia, freno, objetivo } = ajustes; const texto = JSON.stringify({ capital, riesgo, spread, activas, todoElDia, freno, objetivo }); const previo = useRef(texto); const listo = Boolean(e?.bot);
  useEffect(() => { if (!listo || previo.current === texto) return undefined; const r = setTimeout(() => { llamar('ajustes', { ajustes: JSON.parse(texto) }).then(() => { previo.current = texto; }).catch(() => setMsg({ txt: 'Tus ajustes no se copiaron al vigilante. Revisa la conexión y cámbialos de nuevo.' })); }, 1200); return () => clearTimeout(r); }, [texto, listo]);

  const llama = e?.llamada && Date.now() - e.llamada < 12 * 60000; const todo = e?.conectado && llama;
  const [estTxt, estCol] = !e ? ['Consultando…', C.gris] : e.fallo ? [e.fallo, C.rojo] : !e.conectado ? ['Sin configurar', C.gris] : !e.encendida ? ['Apagado', C.gris] : !llama ? [e.llamada ? `Detenido: última llamada ${hace(e.llamada)}` : 'Falta el paso 3', C.ambar] : e.error ? [`Con problemas: ${e.error}`, C.rojo] : [`Vigilando · ${e.estado || 'esperando la primera vela'}${e.revisada ? `, ${hace(e.revisada)}` : ''}`, C.verde];
  const copiar = async () => { try { await navigator.clipboard.writeText(e.url); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch { setMsg({ txt: 'No se pudo copiar. Mantén presionada la dirección para copiarla.' }); } };
  return (
    <div>
      <h2 className="text-sm font-black text-slate-100 flex items-center gap-2"><BellRing size={16} color={C.ambar} /> Avisos con el teléfono bloqueado</h2>
      <p className="mt-1.5 text-xs flex items-start gap-1.5" role="status"><span className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ background: estCol }} /><span style={{ color: estCol }}>{estTxt}</span></p>
      {e && !e.fallo && <>
        <ol className="mt-3 space-y-2">
          <Paso n={1} titulo="Crea tu bot de Telegram" hecho={Boolean(e.bot)} abierto={!e.bot}>
            <p>Abre <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-bold text-sky-300 underline">BotFather</a>, envía <b>/newbot</b>, ponle un nombre y un usuario que termine en «bot». Te dará un token: pégalo aquí.</p>
            <input type="password" autoComplete="off" value={token} onChange={(x) => setToken(x.target.value)} placeholder="Token del bot" aria-label="Token del bot" className="w-full h-12 rounded-xl bg-[#0a1326] border border-slate-700 px-3 text-base text-white focus:outline-none focus:border-sky-400" />
            <button type="button" disabled={!token.trim() || ocupado} onClick={async () => { if (await hacer('token', { token, ajustes })) setToken(''); }} className={`${boton} w-full bg-sky-400 text-slate-950`}>{ocupado === 'token' && <Loader2 size={16} className="animate-spin" />} Guardar</button>
          </Paso>
          <Paso n={2} titulo={e.conectado ? `Conectado con @${e.bot}` : 'Conecta tu Telegram'} hecho={e.conectado} abierto={Boolean(e.bot) && !e.conectado}>
            <p>Abre tu bot y toca <b>Iniciar</b>. Después vuelve aquí y confirma.</p>
            <div className="grid grid-cols-2 gap-2"><a href={e.enlace} target="_blank" rel="noreferrer" className={`${boton} bg-sky-400 text-slate-950`}>Abrir bot <ExternalLink size={15} /></a><button type="button" disabled={Boolean(ocupado)} onClick={() => hacer('enlazar', {}, 'Listo. Te escribimos por Telegram.')} className={`${boton} bg-[#1a2947] text-white`}>{ocupado === 'enlazar' && <Loader2 size={16} className="animate-spin" />} Ya lo hice</button></div>
          </Paso>
          <Paso n={3} titulo="Ponlo a trabajar cada minuto" hecho={Boolean(todo)} abierto={Boolean(e.conectado) && !llama}>
            <p>Crea una cuenta gratis en <a href="https://console.cron-job.org/signup" target="_blank" rel="noreferrer" className="font-bold text-sky-300 underline">cron-job.org</a>, toca <b>Create cronjob</b>, pega esta dirección en <b>URL</b>, elige que se ejecute <b>cada 1 minuto</b> y guarda.</p>
            <p className="oro-mono text-[11px] break-all rounded-xl bg-[#0a1326] p-2.5 text-slate-400 select-all">{e.url}</p>
            <button type="button" onClick={copiar} className={`${boton} w-full bg-sky-400 text-slate-950`}>{copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiada' : 'Copiar dirección'}</button>
            <p className="text-[11px] text-slate-500">Es privada: no la compartas. Este paso se marca solo cuando llega la primera llamada (puede tardar un par de minutos).</p>
          </Paso>
        </ol>
        {e.conectado && <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2"><span className="text-xs font-bold text-slate-400 mr-auto">Avisar entradas de</span>{MARCOS.map(([m, t]) => <button key={m} type="button" aria-pressed={e.marco === m} disabled={Boolean(ocupado)} onClick={() => hacer('ajustes', { ajustes: { marco: m } })} className={`h-10 px-4 rounded-xl text-xs font-black cursor-pointer ${e.marco === m ? 'bg-sky-400 text-slate-950' : 'bg-[#050b18] text-slate-400'}`}>{t}</button>)}</div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={Boolean(ocupado)} onClick={() => hacer('probar', {}, 'Enviado. Bloquea el teléfono y repite la prueba para oír cómo suena.')} className={`${boton} bg-amber-400 text-slate-950`}>{ocupado === 'probar' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Enviar prueba</button>
            <button type="button" disabled={Boolean(ocupado)} onClick={() => hacer('encender', { encendida: !e.encendida })} className={`${boton} bg-[#1a2947] text-white`}>{e.encendida ? 'Pausar avisos' : 'Activar avisos'}</button>
          </div>
        </div>}
      </>}
      {msg && <p role="alert" className="mt-3 rounded-xl px-3 py-2 text-[13px] leading-snug" style={{ background: msg.ok ? 'rgba(45,212,167,.12)' : 'rgba(251,90,114,.12)', color: msg.ok ? C.verde : '#fda4af' }}>{msg.txt}</p>}
    </div>
  );
}
