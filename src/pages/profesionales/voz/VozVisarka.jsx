import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import { Mic, X, Check, Undo2, RotateCcw, User, Scissors, Wallet, CalendarDays, Clock, Percent } from 'lucide-react';
import { db, auth } from '../../../components/firebase';
import { despuesDeActivacion, entenderDictado, entenderLocal, fechaISO, leerValor, leerCliente, normalizar } from './entenderVoz';
import './voz.css';

const Reconocedor = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const vozDisponible = Boolean(Reconocedor);
const CLAVE_HEY = 'vk-hey-visarka';
const SILENCIO_MS = 1700;

const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
const hora12 = (h) => {
  if (!h) return '';
  const [a, b] = h.split(':').map(Number);
  return `${((a + 11) % 12) + 1}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`;
};
const fechaBonita = (f) => {
  const hoy = fechaISO(new Date());
  const ayer = fechaISO(new Date(Date.now() - 864e5));
  if (f === hoy) return 'Hoy';
  if (f === ayer) return 'Ayer';
  const [y, m, d] = f.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
};

// Tonos cortos de activación y de guardado (sin archivos de audio).
function tono(frecuencias, dur = 0.12) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = tono.ctx || (tono.ctx = new Ctx());
    frecuencias.forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t0 = ctx.currentTime + i * dur;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    });
  } catch { /* sin audio */ }
}
const vibrar = (p) => { try { navigator.vibrate?.(p); } catch { /* */ } };

/*
  «Hey VISARKA»: registro de servicios manuales por voz.
  - Botón de micrófono: toca y dicta.
  - Modo «Hey VISARKA»: mientras el panel está abierto escucha la frase de activación y luego el dictado.
  Lo que se dicta pasa por la IA (con respaldo local), se muestra cómo se asigna y se guarda en Finanzas.
*/
export default function VozVisarka({ servicios = [], porcentaje = 35, clientes = [], oculto = false }) {
  const [fase, setFase] = useState('cerrado'); // cerrado | escuchando | entendiendo | preguntando | asignando | guardando | listo | error
  // Escucha siempre por defecto; solo se apaga si el profesional lo apaga en el menú.
  const [hey, setHey] = useState(() => { try { return localStorage.getItem(CLAVE_HEY) !== '0'; } catch { return true; } });
  const [esperandoHey, setEsperandoHey] = useState(false);
  const [texto, setTexto] = useState('');
  const [datos, setDatos] = useState(null);
  const [pregunta, setPregunta] = useState('');
  const [aviso, setAviso] = useState('');
  const [progreso, setProgreso] = useState(0);
  const [guardadoId, setGuardadoId] = useState('');
  const [nivel, setNivel] = useState(0);

  const rec = useRef(null);
  const reinicios = useRef([]);
  const vivo = useRef(false); // el micrófono está escuchando de verdad
  const idioma = useRef('es-CO');
  const [oyendo, setOyendo] = useState(false);
  const modo = useRef('apagado'); // apagado | hey | dictado | respuesta
  const silencio = useRef(null);
  const dictado = useRef('');
  const pendiente = useRef(null);
  const faseRef = useRef(fase);
  faseRef.current = fase;
  const ctxRef = useRef({ servicios, porcentaje, clientes });
  ctxRef.current = { servicios, porcentaje, clientes };
  const heyRef = useRef(hey);
  heyRef.current = hey;

  const detener = useCallback(() => {
    clearTimeout(silencio.current);
    modo.current = 'apagado';
    vivo.current = false; setOyendo(false);
    try { rec.current?.abort(); } catch { /* */ }
    rec.current = null;
    setEsperandoHey(false);
  }, []);

  // ---------- Procesar lo dictado ----------
  const procesar = useCallback(async (frase) => {
    detener();
    setFase('entendiendo');
    const { servicios: sv, clientes: cl } = ctxRef.current;
    const d = await entenderDictado(frase, { servicios: sv, clientes: cl });
    if (!d.entendido) {
      setAviso('No entendí un registro. Prueba: «Registra a Pedro Gómez un corte de 30 mil a las 4 de la tarde».');
      setFase('error');
      return;
    }
    const base = { ...d, servicio: d.servicio || 'Servicio general', fecha: d.fecha || fechaISO(new Date()) };
    if (!base.cliente || !base.total) {
      pendiente.current = base;
      setDatos(base);
      setPregunta(!base.cliente ? (d.pregunta && /client/i.test(d.pregunta) ? d.pregunta : '¿A qué cliente se lo registro?') : (d.pregunta || '¿Cuánto cobraste?'));
      setFase('preguntando');
      tono([660]);
      escuchar('respuesta');
      return;
    }
    setDatos(base);
    setFase('asignando');
  }, [detener]); // eslint-disable-line react-hooks/exhaustive-deps

  const completarRespuesta = useCallback((frase) => {
    const base = { ...pendiente.current };
    if (!base.cliente) {
      base.cliente = leerCliente(`a ${frase}`) || frase.trim().replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).slice(0, 50);
    } else if (!base.total) {
      const v = leerValor(frase) || leerValor(`${frase} mil`);
      if (v) base.total = v;
    }
    detener();
    if (!base.cliente || !base.total) { pendiente.current = base; return procesar(`${Object.values(base).join(' ')} ${frase}`); }
    pendiente.current = null;
    setDatos(base);
    setFase('asignando');
    return undefined;
  }, [detener, procesar]);

  // ---------- Reconocimiento de voz ----------
  const escuchar = useCallback((nuevoModo) => {
    if (!Reconocedor) return;
    try { rec.current?.abort(); } catch { /* */ }
    const r = new Reconocedor();
    r.lang = idioma.current;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    modo.current = nuevoModo;
    dictado.current = '';
    rec.current = r;
    setEsperandoHey(nuevoModo === 'hey');

    // ¿Se pidió con un toque? Sin toque, el teléfono niega aunque el permiso esté dado.
    const conToque = Boolean(navigator.userActivation?.isActive);
    const marcarVivo = () => { if (rec.current === r) { vivo.current = true; setOyendo(true); } };
    r.onstart = marcarVivo;
    r.onaudiostart = marcarVivo;
    r.onresult = (e) => {
      marcarVivo();
      let todo = '';
      for (let i = 0; i < e.results.length; i++) todo += `${e.results[i][0].transcript} `;
      todo = todo.trim();
      setNivel((n) => (n + 1) % 1000);
      if (modo.current === 'hey') {
        const resto = despuesDeActivacion(todo);
        if (resto == null) return;
        // ¡Activado! Desde aquí se escucha el dictado.
        modo.current = 'dictado';
        dictado.current = todo;
        setEsperandoHey(false);
        setTexto(resto);
        setFase('escuchando');
        tono([523, 784]); vibrar(30);
      }
      if (modo.current === 'dictado' || modo.current === 'respuesta') {
        const frase = modo.current === 'dictado' ? (despuesDeActivacion(todo) ?? todo) : todo;
        if (frase.trim()) dictado.current = frase;
        setTexto(frase);
        clearTimeout(silencio.current);
        silencio.current = setTimeout(() => {
          const final = frase.trim();
          if (!final) return;
          if (modo.current === 'respuesta') completarRespuesta(final);
          else procesar(final);
        }, SILENCIO_MS);
      }
    };
    r.onerror = (e) => {
      if (e.error === 'language-not-supported' && idioma.current !== 'es-ES') {
        idioma.current = 'es-ES';
        const m = modo.current;
        setTimeout(() => escuchar(m), 100);
        return;
      }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        const enEspera = modo.current === 'hey';
        // El teléfono no deja abrir el micrófono sin un toque: se espera el próximo toque.
        modo.current = 'apagado';
        if (rec.current === r) rec.current = null;
        vivo.current = false; setOyendo(false);
        setEsperandoHey(false);
        // Solo si el permiso está negado de verdad se deja de insistir.
        try {
          navigator.permissions?.query({ name: 'microphone' }).then((st) => {
            if (conToque && st.state === 'denied') sessionStorage.setItem('vk-hey-sin-permiso', '1');
          }).catch(() => {});
        } catch { /* */ }
        if (!enEspera) {
          setAviso('Permite el micrófono para VISARKA en tu navegador y vuelve a intentarlo.');
          setFase('error');
        }
      }
    };
    r.onend = () => {
      // El navegador corta la escucha tras un silencio: se reanuda mientras siga activa.
      if (rec.current !== r) return;
      vivo.current = false; setOyendo(false);
      const m = modo.current;
      if (m === 'hey' || ((m === 'dictado' || m === 'respuesta') && !dictado.current && faseRef.current !== 'cerrado')) {
        const ahora = Date.now();
        reinicios.current = reinicios.current.filter((t) => ahora - t < 10000).concat(ahora);
        const espera = reinicios.current.length > 6 ? 4000 : 250;
        setTimeout(() => { if (rec.current === r && modo.current === m) { try { r.start(); } catch { /* */ } } }, espera);
      }
    };
    try { r.start(); } catch { /* ya estaba escuchando */ }
  }, [procesar, completarRespuesta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Modo «Hey VISARKA»: escucha en espera mientras no haya otra cosa en pantalla.
  useEffect(() => {
    if (!hey || oculto || !Reconocedor) { if (modo.current === 'hey') detener(); return undefined; }
    if (fase === 'cerrado' && modo.current === 'apagado') escuchar('hey');
    return undefined;
  }, [hey, fase, oculto, escuchar, detener]);
  useEffect(() => () => detener(), [detener]);
  // El teléfono solo deja abrir el micrófono tras un toque: se arranca con el primer toque en el panel.
  useEffect(() => {
    if (!hey || oculto || !Reconocedor) return undefined;
    // Cada toque reactiva la escucha si el teléfono la cortó (iPhone la corta seguido).
    const arrancar = () => {
      try { if (sessionStorage.getItem('vk-hey-sin-permiso')) return; } catch { /* */ }
      if (!heyRef.current || faseRef.current !== 'cerrado' || vivo.current) return;
      if (modo.current === 'apagado' || modo.current === 'hey') escuchar('hey');
    };
    const eventos = ['pointerdown', 'touchend', 'click', 'keydown'];
    eventos.forEach((ev) => window.addEventListener(ev, arrancar, true));
    return () => eventos.forEach((ev) => window.removeEventListener(ev, arrancar, true));
  }, [hey, oculto, escuchar]);
  // Encender o apagar desde el menú del panel.
  useEffect(() => {
    const cambio = (e) => {
      const v = Boolean(e.detail?.activo);
      setHey(v);
      try { localStorage.setItem(CLAVE_HEY, v ? '1' : '0'); sessionStorage.removeItem('vk-hey-sin-permiso'); } catch { /* */ }
      if (!v) detener(); else if (faseRef.current === 'cerrado') escuchar('hey');
    };
    window.addEventListener('vk-hey-visarka', cambio);
    return () => window.removeEventListener('vk-hey-visarka', cambio);
  }, [detener, escuchar]);
  // Al ocultar la pestaña se suelta el micrófono; al volver, se retoma.
  useEffect(() => {
    const vis = () => { if (document.hidden) detener(); else if (heyRef.current && faseRef.current === 'cerrado') escuchar('hey'); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [detener, escuchar]);

  const abrirDictado = () => {
    setTexto(''); setDatos(null); setAviso(''); setPregunta(''); setGuardadoId(''); setProgreso(0);
    setFase('escuchando');
    tono([523, 784]); vibrar(20);
    escuchar('dictado');
  };
  const cerrar = () => {
    detener();
    pendiente.current = null;
    setFase('cerrado');
  };
  const terminarYa = () => {
    const frase = texto.trim();
    if (!frase) return;
    clearTimeout(silencio.current);
    if (modo.current === 'respuesta') completarRespuesta(frase); else procesar(frase);
  };

  // ---------- Asignar (animación con porcentaje) y guardar ----------
  useEffect(() => {
    if (fase !== 'asignando') return undefined;
    setProgreso(0);
    const t0 = performance.now(); const dur = 2600;
    let id;
    const paso = (t) => {
      const p = Math.min(100, Math.round(((t - t0) / dur) * 100));
      setProgreso(p);
      if (p < 100) id = requestAnimationFrame(paso); else setFase('guardando');
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [fase]);

  useEffect(() => {
    if (fase !== 'guardando' || !datos) return;
    const user = auth.currentUser;
    if (!user) { setAviso('Tu sesión se cerró. Entra de nuevo.'); setFase('error'); return; }
    const { porcentaje: pct, servicios: sv } = ctxRef.current;
    const porc = Number(pct) > 0 ? Number(pct) : 35;
    const deCatalogo = sv.find((s) => normalizar(s.nombre) === normalizar(datos.servicio));
    const item = {
      barberId: user.uid,
      barberEmail: user.email || '',
      cliente: datos.cliente,
      clienteTelefono: '',
      clienteEmail: '',
      servicio: datos.servicio,
      total: Number(datos.total),
      ganancias: Math.round((Number(datos.total) * porc) / 100),
      porcentaje: true,
      porcentajeValor: porc,
      fecha: datos.fecha,
      hora: datos.hora || new Date().toTimeString().slice(0, 5),
      duracion: Number(deCatalogo?.duracion) || 30,
      registradoPorVoz: true,
      createdAt: new Date().toISOString(),
    };
    addDoc(collection(db, 'wallet'), item)
      .then((ref) => { setGuardadoId(ref.id); setFase('listo'); tono([659, 880, 1175], 0.1); vibrar([20, 40, 20]); })
      .catch(() => { setAviso('No se pudo guardar. Revisa tu conexión e intenta de nuevo.'); setFase('error'); });
  }, [fase, datos]);

  // Se cierra solo unos segundos después de guardar.
  useEffect(() => {
    if (fase !== 'listo') return undefined;
    const t = setTimeout(() => cerrar(), 5200);
    return () => clearTimeout(t);
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  const deshacer = async () => {
    if (!guardadoId) return;
    try { await deleteDoc(doc(db, 'wallet', guardadoId)); } catch { /* */ }
    setGuardadoId('');
    cerrar();
  };

  if (!Reconocedor || oculto) return null;

  const porc = Number(porcentaje) > 0 ? Number(porcentaje) : 35;
  const filas = datos ? [
    { Icono: User, et: 'Cliente', v: datos.cliente },
    { Icono: Scissors, et: 'Servicio', v: datos.servicio },
    { Icono: Wallet, et: 'Valor', v: pesos(datos.total) },
    { Icono: CalendarDays, et: 'Fecha', v: fechaBonita(datos.fecha) },
    { Icono: Clock, et: 'Hora', v: datos.hora ? hora12(datos.hora) : 'Ahora' },
    { Icono: Percent, et: `Tu ganancia (${porc}%)`, v: pesos((Number(datos.total) * porc) / 100) },
  ] : [];
  const escuchando = fase === 'escuchando' || fase === 'preguntando';

  return (
    <>
      {hey && fase === 'cerrado' && (
        <span aria-hidden title={oyendo ? 'Hey VISARKA te escucha' : 'Toca la pantalla para que Hey VISARKA escuche'}
          className={`vz-punto fixed z-[59] right-2 bottom-[calc(4.4rem+env(safe-area-inset-bottom))] md:bottom-3 ${oyendo ? 'vz-punto-on' : ''}`} />
      )}

      {fase !== 'cerrado' && createPortal(
        <div className="vz-capa fixed inset-0 z-[90] flex flex-col items-center justify-between text-white px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]" role="dialog" aria-label="Registro por voz">
          <div className="vz-fondo" aria-hidden />
          <div className="relative w-full max-w-md flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-black ring-1 bg-cyan-400/15 ring-cyan-300/40 text-cyan-100">
              <span className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse" /> Hey VISARKA
            </span>
            <button type="button" onClick={cerrar} aria-label="Cerrar" className="vk-presion w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/20 grid place-items-center cursor-pointer"><X size={18} /></button>
          </div>

          {/* Orbe */}
          <div className="relative flex flex-col items-center">
            <div className={`vz-orbe ${escuchando ? 'vz-orbe-oye' : ''} ${fase === 'entendiendo' ? 'vz-orbe-piensa' : ''} ${fase === 'asignando' || fase === 'guardando' ? 'vz-orbe-asigna' : ''} ${fase === 'listo' ? 'vz-orbe-listo' : ''} ${fase === 'error' ? 'vz-orbe-error' : ''}`}>
              <span className="vz-onda" /><span className="vz-onda vz-onda-2" /><span className="vz-onda vz-onda-3" />
              <span className="vz-giro" />
              <span className="vz-nucleo">
                {fase === 'listo' ? <Check size={46} strokeWidth={3} className="vz-check" /> : (
                  <span className="vz-barras" key={nivel % 2}>{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}</span>
                )}
              </span>
              {fase === 'listo' && <span className="vz-estallido" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${i * 30}deg` }} />)}</span>}
            </div>
            <p className="mt-7 text-[11px] font-black tracking-[0.35em] text-cyan-200/90">
              {fase === 'escuchando' ? 'TE ESCUCHO' : fase === 'preguntando' ? 'UN DATO MÁS' : fase === 'entendiendo' ? 'ENTENDIENDO' : fase === 'asignando' ? 'ASIGNANDO' : fase === 'guardando' ? 'GUARDANDO' : fase === 'listo' ? 'REGISTRADO' : 'UPS'}
            </p>
          </div>

          {/* Contenido según la fase */}
          <div className="relative w-full max-w-md min-h-[15rem] flex flex-col justify-end">
            {(fase === 'escuchando' || fase === 'preguntando' || fase === 'entendiendo') && (
              <div className="text-center vz-sube">
                {fase === 'preguntando' && <p className="text-lg font-black text-white mb-2">{pregunta}</p>}
                <p className={`text-xl sm:text-2xl font-bold leading-snug min-h-[4.5rem] ${texto ? 'text-white' : 'text-white/45'}`}>
                  {texto || (fase === 'preguntando' ? 'Responde en voz alta…' : 'Ej.: «Registra a Pedro Gómez un corte VIP de 77 mil a las 4 de la tarde»')}
                </p>
                {fase !== 'entendiendo' && texto && (
                  <button type="button" onClick={terminarYa} className="vk-presion mt-5 h-12 px-6 rounded-2xl bg-white text-slate-900 font-black text-sm cursor-pointer">Listo, registrar</button>
                )}
              </div>
            )}

            {(fase === 'asignando' || fase === 'guardando' || fase === 'listo') && datos && (
              <div className="vz-tarjeta vz-sube">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-black">{fase === 'listo' ? '¡Guardado en tus Finanzas!' : 'Asignando el registro…'}</p>
                  <p className="text-2xl font-black tabular-nums vz-porc">{fase === 'asignando' ? progreso : 100}%</p>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
                  <div className="h-full rounded-full vz-barra" style={{ width: `${fase === 'asignando' ? progreso : 100}%` }} />
                </div>
                <ul className="space-y-1.5">
                  {filas.map(({ Icono, et, v }, i) => {
                    const lista = fase !== 'asignando' || progreso >= ((i + 1) / filas.length) * 92;
                    return (
                      <li key={et} className={`vz-fila ${lista ? 'vz-fila-lista' : ''}`}>
                        <span className="vz-fila-icono"><Icono size={15} /></span>
                        <span className="text-[11px] font-bold text-white/60 w-28 shrink-0">{et}</span>
                        <span className="text-sm font-black truncate flex-1 text-right">{lista ? v : '···'}</span>
                        <span className={`vz-ok ${lista ? 'vz-ok-si' : ''}`}><Check size={12} strokeWidth={3.5} /></span>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {fase === 'listo' ? (
                    <>
                      <button type="button" onClick={deshacer} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Undo2 size={15} /> Deshacer</button>
                      <button type="button" onClick={abrirDictado} className="vk-presion h-11 rounded-2xl bg-white text-slate-900 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Mic size={15} /> Otro registro</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={cerrar} disabled={fase === 'guardando'} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black cursor-pointer disabled:opacity-40">Cancelar</button>
                      <button type="button" onClick={abrirDictado} disabled={fase === 'guardando'} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"><RotateCcw size={14} /> Repetir</button>
                    </>
                  )}
                </div>
              </div>
            )}

            {fase === 'error' && (
              <div className="text-center vz-sube">
                <p className="text-base font-bold text-white/90">{aviso}</p>
                <button type="button" onClick={abrirDictado} className="vk-presion mt-5 h-12 px-6 rounded-2xl bg-white text-slate-900 font-black text-sm inline-flex items-center gap-2 cursor-pointer"><Mic size={16} /> Intentar de nuevo</button>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

// Para pruebas: entender sin red.
export { entenderLocal };
