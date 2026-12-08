import { createPortal } from 'react-dom';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ScanLine, Upload, CheckCircle2, RotateCcw, X, Loader2, IdCard } from 'lucide-react';
import { comprimirImagen, leerCodigoCedula } from './mx';

// Captura del documento de identidad con la cámara. Si el navegador sabe leer códigos
// (Chrome en Android), lee el código PDF417 del reverso de la cédula y llena los datos.
const puedeLeerCodigos = () => typeof window !== 'undefined' && 'BarcodeDetector' in window;

function Camara({ lado, onFoto, onDatos, onCerrar }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [detectado, setDetectado] = useState(false);

  const capturar = useCallback(async () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    onFoto(await comprimirImagen(c.toDataURL('image/jpeg', 0.9)));
  }, [onFoto]);

  useEffect(() => {
    let flujo = null;
    let intervalo = null;
    let vivo = true;
    (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (!vivo) { flujo.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = flujo;
        await video.current.play().catch(() => {});
        if (lado === 'reverso' && puedeLeerCodigos()) {
          setLeyendo(true);
          const formatos = await window.BarcodeDetector.getSupportedFormats?.().catch(() => []) || [];
          const quiero = ['pdf417', 'qr_code'].filter((f) => !formatos.length || formatos.includes(f));
          const lector = new window.BarcodeDetector({ formats: quiero });
          intervalo = setInterval(async () => {
            if (!video.current?.videoWidth) return;
            try {
              const codigos = await lector.detect(video.current);
              const datos = codigos.map((c) => leerCodigoCedula(c.rawValue)).find(Boolean);
              if (datos && vivo) {
                clearInterval(intervalo);
                setDetectado(true);
                onDatos?.(datos);
                setTimeout(capturar, 250);
              }
            } catch { /* sigue intentando */ }
          }, 350);
        }
      } catch {
        setError('No pudimos abrir la cámara. Revisa el permiso o sube una foto.');
      }
    })();
    return () => {
      vivo = false;
      if (intervalo) clearInterval(intervalo);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [lado, onDatos, capturar]);

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-black flex flex-col" role="dialog" aria-modal="true" aria-label="Escanear documento">
      <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 text-white">
        <p className="font-extrabold text-sm">{lado === 'frente' ? 'Frente del documento' : 'Reverso del documento'}</p>
        <button type="button" onClick={onCerrar} aria-label="Cerrar cámara" className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={18} /></button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div className={`relative w-full max-w-md aspect-[1.586] rounded-2xl border-[3px] ${detectado ? 'border-emerald-400' : 'border-white/90'} shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] transition-colors`}>
            {!detectado && <span className="mx-escaneo absolute left-3 right-3 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent shadow-[0_0_14px_#ff7a18]" />}
            {detectado && <span className="absolute inset-0 flex items-center justify-center"><CheckCircle2 size={56} className="text-emerald-400" /></span>}
          </div>
        </div>
        {error && <p className="absolute inset-x-4 top-6 bg-rose-600 text-white text-sm font-bold rounded-xl px-4 py-3 text-center">{error}</p>}
      </div>
      <div className="px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-white">
        <p className="text-xs text-white/70 mb-4">
          {leyendo && !detectado ? 'Ubica el código de barras del reverso dentro del marco. Lo leemos solos.' : 'Ubica el documento dentro del marco, con buena luz y sin reflejos.'}
        </p>
        <button type="button" onClick={capturar} aria-label="Tomar foto" className="w-[72px] h-[72px] rounded-full bg-white ring-4 ring-white/30 mx-auto flex items-center justify-center cursor-pointer active:scale-95 transition">
          <span className="w-14 h-14 rounded-full bg-mx" />
        </button>
      </div>
    </div>,
    document.body,
  );
}

function Cara({ lado, foto, onAbrir, onArchivo, onQuitar }) {
  const input = useRef(null);
  return (
    <div className={`relative rounded-2xl overflow-hidden ring-1 ${foto ? 'ring-emerald-300' : 'ring-slate-200 border-2 border-dashed border-slate-200'} bg-slate-50 aspect-[1.586]`}>
      {foto ? (
        <>
          <img src={foto} alt={`Documento, ${lado}`} className="absolute inset-0 w-full h-full object-cover" />
          <span className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px] font-black px-2 py-1 rounded-full flex items-center gap-1"><CheckCircle2 size={11} /> {lado === 'frente' ? 'Frente' : 'Reverso'}</span>
          <button type="button" onClick={onQuitar} className="absolute bottom-2 right-2 bg-white/95 text-slate-800 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg shadow flex items-center gap-1 cursor-pointer"><RotateCcw size={12} /> Repetir</button>
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center">
          <IdCard size={26} className="text-slate-400" />
          <p className="text-xs font-extrabold text-slate-700">{lado === 'frente' ? 'Frente' : 'Reverso'}</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={onAbrir} className="vk-presion bg-slate-950 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
              {lado === 'reverso' ? <ScanLine size={13} /> : <Camera size={13} />} {lado === 'reverso' ? 'Escanear' : 'Cámara'}
            </button>
            <button type="button" onClick={() => input.current?.click()} aria-label={`Subir foto del ${lado}`} className="vk-presion bg-white ring-1 ring-slate-200 text-slate-700 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"><Upload size={13} /> Subir</button>
          </div>
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onArchivo(f); e.target.value = ''; }} />
        </div>
      )}
    </div>
  );
}

export default function EscanerDocumento({ valor, onCambiar, onDatosLeidos }) {
  const [camara, setCamara] = useState(null);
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

  const desdeArchivo = async (lado, archivo) => {
    setProcesando(true);
    try {
      const foto = await comprimirImagen(archivo);
      fijar(lado, foto);
      if (lado === 'reverso' && puedeLeerCodigos()) {
        const img = new Image();
        img.src = foto;
        await img.decode();
        const codigos = await new window.BarcodeDetector({ formats: ['pdf417', 'qr_code'] }).detect(img).catch(() => []);
        const datos = codigos.map((c) => leerCodigoCedula(c.rawValue)).find(Boolean);
        if (datos) { onDatosLeidos?.(datos); setAviso('Leímos los datos del documento. Revísalos.'); }
      }
    } catch {
      setAviso('No pudimos leer esa imagen. Intenta con otra.');
    } finally {
      setProcesando(false);
    }
  };

  const abrir = (lado) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setAviso('Tu navegador no permite usar la cámara aquí. Sube una foto.');
      return;
    }
    setCamara(lado);
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5">
        {['frente', 'reverso'].map((lado) => (
          <Cara key={lado} lado={lado} foto={v[lado]} onAbrir={() => abrir(lado)} onArchivo={(f) => desdeArchivo(lado, f)} onQuitar={() => fijar(lado, '')} />
        ))}
      </div>
      <p className="text-[11px] text-slate-500 mt-2 flex items-start gap-1.5">
        {procesando ? <Loader2 size={13} className="animate-spin shrink-0 mt-px" /> : <ScanLine size={13} className="shrink-0 mt-px text-orange-500" />}
        {aviso || 'Escanea el reverso de tu cédula: leemos el código de barras y llenamos tu número y nombre.'}
      </p>
      {camara && (
        <Camara lado={camara}
          onFoto={(f) => { fijar(camara, f); setCamara(null); }}
          onDatos={(d) => { onDatosLeidos?.(d); setAviso('Leímos los datos del documento. Revísalos.'); }}
          onCerrar={() => setCamara(null)} />
      )}
    </div>
  );
}
