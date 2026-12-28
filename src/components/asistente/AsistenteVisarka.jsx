import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Send, Sparkles, X, RotateCcw, Mic } from 'lucide-react';
import { irA } from './irA.js';
import './asistente.css';

// "Ark": asistente con IA disponible en todas las vistas de VISARKA.
const OCULTO_EN = [/^\/calificar\//, /^\/admin/, /^\/mensajeria\/panel/];
const LLAVE_CHAT = 'vk-ark-chat';

const ROL_POR_RUTA = [
  [/^\/panelprofesionales/, 'profesional'],
  [/^\/panelestablecimientos/, 'establecimiento'],
  [/^\/cliente/, 'cliente'],
  [/^\/(barberia|reservar|agendaestablecimiento|profesionalesactivos)/, 'cliente reservando'],
  [/^\/mensajeria/, 'mensajería'],
];

const INICIALES = {
  profesional: ['¿Cómo registro un servicio?', '¿Qué incluye VISARKA Pro?', '¿Cómo ofrezco domicilios?'],
  establecimiento: ['¿Dónde está mi código QR?', '¿Cómo vinculo a un profesional?', '¿Qué planes hay?'],
  cliente: ['Quiero un barbero a domicilio', '¿Dónde veo mis citas?', 'Buscar establecimientos cerca'],
  'cliente reservando': ['¿Cómo elijo la hora?', '¿Puedo pagar al llegar?', 'Quiero un servicio a domicilio'],
  visitante: ['Quiero un barbero a domicilio', 'Tengo una barbería, ¿qué ofrecen?', '¿Cómo creo mi cuenta?'],
};

const leerChat = () => { try { return JSON.parse(sessionStorage.getItem(LLAVE_CHAT) || '[]'); } catch { return []; } };

export default function AsistenteVisarka() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [chat, setChat] = useState(leerChat);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const finRef = useRef(null);
  const entradaRef = useRef(null);

  // En el panel del profesional el botón + de la agenda va a la derecha: Ark se corre a la izquierda.
  const aLaIzquierda = /^\/panelprofesionales/.test(pathname);
  const rol = (ROL_POR_RUTA.find(([re]) => re.test(pathname)) || [null, 'visitante'])[1];
  const seccion = new URLSearchParams(search).get('seccion') || new URLSearchParams(search).get('s') || '';

  useEffect(() => { sessionStorage.setItem(LLAVE_CHAT, JSON.stringify(chat.slice(-30))); }, [chat]);
  useEffect(() => { finRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [chat, pensando, abierto]);
  useEffect(() => { if (abierto) setTimeout(() => entradaRef.current?.focus({ preventScroll: true }), 250); }, [abierto]);
  useEffect(() => {
    const cerrar = (e) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, []);

  if (OCULTO_EN.some((re) => re.test(pathname))) return null;

  const preguntar = async (pregunta) => {
    const q = String(pregunta || '').trim();
    if (!q || pensando) return;
    setTexto('');
    const nuevo = [...chat, { role: 'user', content: q }];
    setChat(nuevo);
    setPensando(true);
    try {
      const r = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensajes: nuevo.filter((m) => !m.error).map(({ role, content }) => ({ role, content })),
          contexto: { ruta: pathname, seccion, rol },
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'No pude responder ahora. Intenta de nuevo.');
      setChat((c) => [...c, { role: 'assistant', content: d.respuesta, ir: d.ir, sugerencias: d.sugerencias }]);
    } catch (e) {
      setChat((c) => [...c, { role: 'assistant', content: e.message || 'Sin conexión. Intenta de nuevo.', error: true }]);
    } finally {
      setPensando(false);
    }
  };

  const ir = (destino) => { if (irA(navigate, destino) && window.innerWidth < 768) setAbierto(false); };
  const ultima = chat[chat.length - 1];
  const sugerencias = !chat.length ? INICIALES[rol] : (!pensando && ultima?.role === 'assistant' ? ultima.sugerencias || [] : []);

  return (
    <>
      {/* Panel del chat */}
      <div
        className={`ark-panel fixed z-[60] right-3 left-3 ${aLaIzquierda ? 'ark-izq sm:right-auto sm:left-5' : 'sm:left-auto sm:right-5'} sm:w-[380px] bottom-[calc(9rem+env(safe-area-inset-bottom))] md:bottom-24 ${abierto ? 'ark-abierto' : 'pointer-events-none'}`}
        role="dialog" aria-label="Asistente VISARKA" aria-hidden={!abierto}
      >
        <div className="ark-marco rounded-[28px] p-[1.5px] shadow-[0_30px_80px_-20px_rgba(2,6,23,0.55)]">
          <div className="relative rounded-[27px] overflow-hidden bg-[#060c22] text-white flex flex-col h-[min(560px,calc(100dvh-11.5rem))] md:h-[min(560px,calc(100dvh-8.5rem))]">
            <div className="ark-rejilla absolute inset-0 pointer-events-none" />
            <div className="ark-barrido absolute inset-x-0 top-0 h-24 pointer-events-none" />

            {/* Encabezado */}
            <div className="relative flex items-center gap-3 px-4 pt-4 pb-3 border-b border-white/10">
              <div className="ark-nucleo w-10 h-10 shrink-0"><span /></div>
              <div className="min-w-0 flex-1">
                <p className="font-black leading-tight tracking-tight">Ark <span className="text-[10px] font-extrabold align-middle ml-1 px-1.5 py-0.5 rounded-full bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/30">IA</span></p>
                <p className="text-[11px] text-white/55 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ark-latido" />Asistente de VISARKA</p>
              </div>
              {chat.length > 0 && (
                <button type="button" onClick={() => setChat([])} className="w-9 h-9 rounded-full grid place-items-center text-white/60 hover:text-white hover:bg-white/10 transition" aria-label="Nueva conversación" title="Nueva conversación">
                  <RotateCcw size={16} />
                </button>
              )}
              <button type="button" onClick={() => setAbierto(false)} className="w-9 h-9 rounded-full grid place-items-center text-white/70 hover:text-white hover:bg-white/10 transition" aria-label="Cerrar asistente">
                <X size={18} />
              </button>
            </div>

            {/* Mensajes */}
            <div className="relative flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-3 ark-scroll">
              {!chat.length && (
                <div className="ark-entrada text-center pt-4 pb-2">
                  <div className="ark-nucleo ark-nucleo-grande w-16 h-16 mx-auto mb-4"><span /></div>
                  <p className="font-black text-lg leading-tight">Hola, soy Ark</p>
                  <p className="text-sm text-white/60 mt-1 px-4">Pregúntame lo que quieras de VISARKA y te llevo a donde necesites.</p>
                </div>
              )}
              {chat.map((m, i) => (
                <div key={i} className={`ark-entrada flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] ${m.role === 'user' ? '' : 'space-y-2'}`}>
                    <div className={m.role === 'user'
                      ? 'rounded-2xl rounded-br-md px-3.5 py-2.5 text-sm font-semibold bg-gradient-to-br from-cyan-400 to-blue-500 text-slate-950 shadow-[0_8px_24px_-8px_rgba(34,211,238,0.6)]'
                      : `rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ring-1 ${m.error ? 'bg-rose-500/10 ring-rose-400/30 text-rose-100' : 'bg-white/[0.06] ring-white/10 text-white/90'}`}
                    >{m.content}</div>
                    {m.ir && (
                      <button type="button" onClick={() => ir(m.ir)} className="ark-ir group inline-flex items-center gap-1.5 text-xs font-extrabold pl-3 pr-2.5 py-2 rounded-full text-slate-950">
                        {m.ir.etiqueta || 'Ir ahora'} <ArrowUpRight size={14} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {pensando && (
                <div className="ark-entrada flex items-center gap-2 text-xs text-cyan-200/80">
                  <span className="ark-puntos"><i /><i /><i /></span> Ark está pensando…
                </div>
              )}
              <div ref={finRef} />
            </div>

            {/* Sugerencias */}
            {sugerencias.length > 0 && (
              <div className="relative px-3 pb-2 flex gap-2 overflow-x-auto ark-scroll">
                {sugerencias.map((s) => (
                  <button key={s} type="button" onClick={() => preguntar(s)} className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-full bg-white/[0.06] ring-1 ring-cyan-300/25 text-cyan-100 hover:bg-cyan-400/15 transition">
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Entrada */}
            <form onSubmit={(e) => { e.preventDefault(); preguntar(texto); }} className="relative p-3 pt-2 border-t border-white/10">
              <div className="flex items-end gap-2 rounded-2xl bg-white/[0.06] ring-1 ring-white/10 focus-within:ring-cyan-300/50 transition px-3 py-2">
                <textarea
                  ref={entradaRef}
                  rows={1}
                  value={texto}
                  maxLength={800}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); preguntar(texto); } }}
                  placeholder="Escribe tu pregunta…"
                  className="flex-1 resize-none bg-transparent outline-none text-base sm:text-sm text-white placeholder:text-white/40 max-h-28 py-1"
                />
                <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar" className="w-9 h-9 shrink-0 rounded-xl grid place-items-center bg-gradient-to-br from-cyan-400 to-violet-500 text-slate-950 disabled:opacity-30 transition active:scale-95">
                  <Send size={16} />
                </button>
              </div>
              <p className="text-[10px] text-white/35 text-center mt-1.5">Ark usa IA y puede equivocarse. No compartas contraseñas.</p>
            </form>
          </div>
        </div>
      </div>

      {/* Botón flotante */}
      <button
        type="button"
        onClick={() => {
          // En el panel profesional el botón abre la voz de Visa para registrar, editar o eliminar.
          if (aLaIzquierda && !abierto && window.__vozVisaLista) { window.dispatchEvent(new Event('vk-abrir-voz')); return; }
          setAbierto((a) => !a);
        }}
        aria-label={abierto ? 'Cerrar asistente' : (aLaIzquierda ? 'Hablar con Visa: registrar, editar o eliminar' : 'Abrir asistente VISARKA')}
        className={`ark-orbe fixed z-[61] ${aLaIzquierda ? 'left-4 sm:left-5' : 'right-4 sm:right-5'} bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 w-14 h-14 rounded-full ${abierto ? 'ark-orbe-activo' : ''}`}
      >
        <span className="ark-orbe-anillo" />
        <span className="ark-orbe-centro">
          {abierto ? <X size={22} /> : (aLaIzquierda ? <Mic size={22} /> : <Sparkles size={22} />)}
        </span>
      </button>
    </>
  );
}
