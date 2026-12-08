import { createPortal } from 'react-dom';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ScanLine, Upload, CheckCircle2, RotateCcw, X, Loader2, IdCard, AlertTriangle } from 'lucide-react';
import { comprimirImagen, leerCodigoCedula } from './mx';
import { analizarDocumento, MARGEN, MENSAJES_DETECCION } from './deteccionDocumento';

// Escáner de documentos con la cámara: detecta el documento dentro del recuadro y lo
// captura solo cuando está bien ubicado, nítido y quieto. Si no lo detecta, no captura.
// En Chrome para Android además lee el código de barras del reverso de la cédula.
const puedeLeerCodigos = () => typeof window !== 'undefined' && 'BarcodeDetector' in window;
const CUADROS_SEGUIDOS = 5; // ~0,8 s con el documento detectado antes de capturar
const ANCHO_ANALISIS = 260;

function Camara({ lado, titulo, leerCodigo, onFoto, onDatos, onCerrar, onArchivo }) {
  const video = useRef(null);
  const marco = useRef(null);
  const ultimo = useRef(null);
  const capturado = useRef(false);
  const [error, setError] = useState('');
  const [estado, setEstado] = useState({ motivo: 'buscar', lados: [0, 0, 0, 0] });
  const [seguidos, setSeguidos] = useState(0);
  const [alerta, setAlerta] = useState(0);
  const quitarAlerta = useRef(null);
  const [capturando, setCapturando] = useState(false);
  // Las funciones del padre cambian en cada render: se guardan aparte para no reiniciar la cámara.
  const avisar = useRef({ onFoto, onDatos });
  useEffect(() => { avisar.current = { onFoto, onDatos }; }, [onFoto, onDatos]);

  // Rectángulo del recuadro guía en coordenadas del video (que se ve con object-cover).
  const zona = useCallback(() => {
    const v = video.current; const m = marco.current;
    if (!v?.videoWidth || !m) return null;
    const vr = v.getBoundingClientRect(); const mr = m.getBoundingClientRect();
    const esc = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight);
    const dx = (vr.width - v.videoWidth * esc) / 2; const dy = (vr.height - v.videoHeight * esc) / 2;
    return { x: (mr.left - vr.left - dx) / esc, y: (mr.top - vr.top - dy) / esc, w: mr.width / esc, h: mr.height / esc };
  }, []);

  const capturar = useCallback(async () => {
    const v = video.current; const z = zona();
    if (!v || !z || capturado.current) return;
    capturado.current = true;
    setCapturando(true);
    // Recorta el documento (con un pequeño margen) a buena resolución.
    const extra = 0.04;
    const sx = z.x - z.w * extra; const sy = z.y - z.h * extra; const sw = z.w * (1 + 2 * extra); const sh = z.h * (1 + 2 * extra);
    const esc = Math.min(1, 1400 / sw);
    const c = document.createElement('canvas');
    c.width = Math.round(sw * esc); c.height = Math.round(sh * esc);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    try {
      avisar.current.onFoto(await comprimirImagen(c.toDataURL('image/jpeg', 0.92), { max: 1100, calidad: 0.72, maxBytes: 190000 }));
    } catch {
      capturado.current = false;
      setCapturando(false);
    }
  }, [zona]);

  useEffect(() => {
    let flujo = null; let intervalo = null; let vivo = true; let lector = null; let racha = 0; let leyendoCodigo = false;
    const lienzo = document.createElement('canvas');
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    const analizar = async () => {
      const v = video.current; const z = zona();
      if (!vivo || !v || !z || capturado.current) return;
      const ax = z.x - z.w * MARGEN; const ay = z.y - z.h * MARGEN;
      const aw = z.w * (1 + 2 * MARGEN); const ah = z.h * (1 + 2 * MARGEN);
      lienzo.width = ANCHO_ANALISIS; lienzo.height = Math.round((ANCHO_ANALISIS * ah) / aw);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(v, ax, ay, aw, ah, 0, 0, lienzo.width, lienzo.height);
      const r = analizarDocumento(ctx.getImageData(0, 0, lienzo.width, lienzo.height));
      ultimo.current = r;
      racha = r.ok ? racha + 1 : 0;
      setEstado(r); setSeguidos(racha);
      if (racha >= CUADROS_SEGUIDOS) { capturar(); return; }
      // Reverso de la cédula: si se lee el código de barras, también se llenan los datos.
      if (lector && !leyendoCodigo) {
        leyendoCodigo = true;
        try {
          const codigos = await lector.detect(v);
          const datos = codigos.map((c) => leerCodigoCedula(c.rawValue)).find(Boolean);
          if (datos && vivo) avisar.current.onDatos?.(datos);
        } catch { /* sigue intentando */ }
        leyendoCodigo = false;
      }
    };
    (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (!vivo) { flujo.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = flujo;
        await video.current.play().catch(() => {});
        if (leerCodigo && lado === 'reverso' && puedeLeerCodigos()) {
          const formatos = await window.BarcodeDetector.getSupportedFormats?.().catch(() => []) || [];
          const quiero = ['pdf417', 'qr_code'].filter((f) => !formatos.length || formatos.includes(f));
          lector = new window.BarcodeDetector({ formats: quiero });
        }
        intervalo = setInterval(analizar, 160);
      } catch {
        setError('No pudimos abrir la cámara. Revisa el permiso de cámara del navegador y vuelve a intentarlo.');
      }
    })();
    return () => {
      vivo = false;
      if (intervalo) clearInterval(intervalo);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [lado, leerCodigo, capturar, zona]);

  // Botón manual: solo captura si el documento está detectado en este momento.
  const disparar = () => {
    if (ultimo.current?.ok) { capturar(); return; }
    setAlerta((n) => n + 1);
    clearTimeout(quitarAlerta.current);
    quitarAlerta.current = setTimeout(() => setAlerta(0), 2500);
  };
  useEffect(() => () => clearTimeout(quitarAlerta.current), []);

  const detectado = estado.ok;
  const mensaje = capturando ? 'Capturando…' : alerta && !detectado ? MENSAJES_DETECCION.buscar : MENSAJES_DETECCION[estado.ok ? 'ok' : estado.motivo];
  const progreso = Math.min(1, seguidos / CUADROS_SEGUIDOS);
  const ESQUINAS = ['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl'];

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-black flex flex-col" role="dialog" aria-modal="true" aria-label={`Escanear ${titulo}`}>
      <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 text-white">
        <div>
          <p className="font-extrabold text-sm">{titulo}</p>
          <p className="text-[11px] text-white/60">{lado === 'frente' ? 'Lado frontal' : 'Lado posterior'}</p>
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar cámara" className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={18} /></button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div ref={marco} data-marco-documento className="relative w-full max-w-md aspect-[1.586] rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]">
            {ESQUINAS.map((c, i) => (
              <span key={c} className={`absolute w-10 h-10 transition-colors duration-200 ${c} ${detectado ? 'border-emerald-400' : estado.lados?.[i] >= 0.6 ? 'border-amber-300' : 'border-white/90'}`} />
            ))}
            {!detectado && !capturando && <span className="mx-escaneo absolute left-3 right-3 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent shadow-[0_0_14px_#ff7a18]" />}
            {(detectado || capturando) && (
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="relative w-16 h-16 flex items-center justify-center">
                  <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="5" /><circle cx="32" cy="32" r="28" fill="none" stroke="#34d399" strokeWidth="5" strokeDasharray="176" strokeDashoffset={176 * (1 - (capturando ? 1 : progreso))} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 160ms linear' }} /></svg>
                  <CheckCircle2 size={30} className="text-emerald-400" />
                </span>
              </span>
            )}
          </div>
        </div>
        {error && (
          <div className="absolute inset-x-4 top-6 bg-white rounded-2xl p-4 text-center shadow-xl">
            <p className="text-sm font-bold text-slate-900">{error}</p>
            <label className="mt-3 inline-flex items-center gap-2 bg-slate-950 text-white text-sm font-extrabold px-4 py-2.5 rounded-xl cursor-pointer">
              <Upload size={15} /> Subir una foto del documento
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onArchivo(f); e.target.value = ''; }} />
            </label>
          </div>
        )}
      </div>
      <div className="px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-white">
        <p key={alerta} role="status" aria-live="polite" className={`text-sm font-bold mb-4 min-h-10 flex items-center justify-center gap-1.5 ${detectado || capturando ? 'text-emerald-300' : alerta ? 'text-amber-300 mx-entrar' : 'text-white/85'}`}>
          {!detectado && !capturando && alerta > 0 && <AlertTriangle size={16} className="shrink-0" />}{mensaje}
        </p>
        <button type="button" onClick={disparar} disabled={!!error || capturando} aria-label="Tomar foto" className="w-[72px] h-[72px] rounded-full bg-white ring-4 ring-white/30 mx-auto flex items-center justify-center cursor-pointer active:scale-95 transition disabled:opacity-40">
          {capturando ? <Loader2 size={26} className="animate-spin text-slate-900" /> : <span className={`w-14 h-14 rounded-full ${detectado ? 'bg-emerald-500' : 'bg-slate-300'}`} />}
        </button>
        <p className="text-[11px] text-white/50 mt-3">Se toma sola cuando el documento está bien ubicado.</p>
      </div>
    </div>,
    document.body,
  );
}

function Cara({ lado, foto, onAbrir, onQuitar }) {
  return (
    <div className={`relative rounded-2xl overflow-hidden ring-1 ${foto ? 'ring-emerald-300' : 'ring-slate-200 border-2 border-dashed border-slate-200'} bg-slate-50 aspect-[1.586]`}>
      {foto ? (
        <>
          <img src={foto} alt={`Documento, ${lado}`} className="absolute inset-0 w-full h-full object-cover" />
          <span className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px] font-black px-2 py-1 rounded-full flex items-center gap-1"><CheckCircle2 size={11} /> {lado === 'frente' ? 'Frente' : 'Reverso'}</span>
          <button type="button" onClick={onQuitar} className="absolute bottom-2 right-2 bg-white/95 text-slate-800 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg shadow flex items-center gap-1 cursor-pointer"><RotateCcw size={12} /> Repetir</button>
        </>
      ) : (
        <button type="button" onClick={onAbrir} className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center cursor-pointer">
          <IdCard size={26} className="text-slate-400" />
          <span className="text-xs font-extrabold text-slate-700">{lado === 'frente' ? 'Frente' : 'Reverso'}</span>
          <span className="vk-presion bg-slate-950 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-lg flex items-center gap-1">
            {lado === 'reverso' ? <ScanLine size={13} /> : <Camera size={13} />} Escanear
          </span>
        </button>
      )}
    </div>
  );
}

export default function EscanerDocumento({ valor, onCambiar, onDatosLeidos, titulo = 'Documento de identidad', leerCodigo = true, ayuda }) {
  const [camara, setCamaraEstado] = useState(null);
  const ladoAbierto = useRef(null);
  const setCamara = (lado) => { ladoAbierto.current = lado; setCamaraEstado(lado); };
  const [procesando, setProcesando] = useState(false);
  const [aviso, setAviso] = useState('');
  const v = valor || {};
  // Siempre el valor más reciente: dos fotos seguidas no se pisan entre sí.
  const actual = useRef(v);
  useEffect(() => { actual.current = valor || {}; }, [valor]);
  const fijar = (lado, foto) => {
    actual.current = { ...actual.current, [lado]: foto };
    onCambiar(actual.current);
  };

  // Solo cuando la cámara no se puede abrir: se acepta una foto del documento.
  const desdeArchivo = async (lado, archivo) => {
    setCamara(null);
    setProcesando(true);
    try {
      fijar(lado, await comprimirImagen(archivo, { max: 1100, calidad: 0.72, maxBytes: 190000 }));
    } catch {
      setAviso('No pudimos leer esa imagen. Intenta con otra.');
    } finally {
      setProcesando(false);
    }
  };

  const abrir = (lado) => {
    setAviso('');
    setCamara(lado);
  };
  const datosLeidos = (d) => { onDatosLeidos?.(d); setAviso('Leímos los datos del documento. Revísalos.'); };
  const alCapturar = (f) => { const lado = ladoAbierto.current; if (lado) fijar(lado, f); setCamara(null); };

  return (
    <div>
      <p className="text-[12px] font-bold text-slate-700 mb-1.5">{titulo}</p>
      <div className="grid grid-cols-2 gap-2.5">
        {['frente', 'reverso'].map((lado) => (
          <Cara key={lado} lado={lado} foto={v[lado]} onAbrir={() => abrir(lado)} onQuitar={() => fijar(lado, '')} />
        ))}
      </div>
      <p className="text-[11px] text-slate-500 mt-2 flex items-start gap-1.5">
        {procesando ? <Loader2 size={13} className="animate-spin shrink-0 mt-px" /> : <ScanLine size={13} className="shrink-0 mt-px text-orange-500" />}
        <span>{aviso || ayuda || 'Ubica cada lado dentro del recuadro: la foto se toma sola cuando lo detectamos.'}</span>
      </p>
      {camara && (
        <Camara lado={camara} titulo={titulo} leerCodigo={leerCodigo}
          onFoto={alCapturar}
          onDatos={datosLeidos}
          onArchivo={(f) => desdeArchivo(camara, f)}
          onCerrar={() => setCamara(null)} />
      )}
    </div>
  );
}
