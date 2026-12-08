import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, ScanFace, AlertTriangle, CheckCircle2, SkipForward } from 'lucide-react';
import {
  cargarDetector, conexionesMalla, poseDeMatriz, giroEstimado, medirRostro, clasificarForma, tercios,
  convexidadPerfil, clasificarPerfil, analizarCabello, analizarPiel, recorteRostro,
} from './motorFacial';

const CUADROS_FRENTE = 24;   // mediciones de frente que se promedian
const MUESTRAS_PERFIL = 14;  // mediciones del perfil girado
const ANCHO_ANALISIS = 720;

// Escáner con malla facial. modo "frente": mide la forma del rostro, el cabello y la piel.
// modo "perfil": pide girar la cabeza y mide el ángulo del perfil.
export default function EscanerFacial({ modo, onListo, onSaltar }) {
  const video = useRef(null);
  const lienzo = useRef(null);
  const contenedor = useRef(null);
  const [camara, setCamara] = useState('environment');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [guia, setGuia] = useState({ texto: 'Preparando el escáner…', tono: 'info' });
  const [progreso, setProgreso] = useState(0);
  const [giro, setGiro] = useState(0);
  const [puedeSaltar, setPuedeSaltar] = useState(false);
  const [intento, setIntento] = useState(0);
  const listo = useRef(false);
  const alTerminar = useRef(onListo);
  useEffect(() => { alTerminar.current = onListo; }, [onListo]);

  useEffect(() => {
    if (modo !== 'perfil') return undefined;
    const t = setTimeout(() => setPuedeSaltar(true), 15000);
    return () => clearTimeout(t);
  }, [modo]);

  useEffect(() => {
    let vivo = true; let flujo = null; let raf = 0; let ultimoTiempo = -1;
    const espejo = camara === 'user';
    const mediciones = []; const perfiles = []; let mejorGiro = 0;
    const mejor = document.createElement('canvas'); let mejorPuntos = null;
    let conex = null; let det = null; let cuadro = 0; let brillo = 128; let sinRostro = 0; let caja = null;
    const muestra = document.createElement('canvas'); muestra.width = 32; muestra.height = 32;
    const ctxMuestra = muestra.getContext('2d', { willReadFrequently: true });

    const fijarGuia = (texto, tono = 'info') => setGuia((g) => (g.texto === texto && g.tono === tono ? g : { texto, tono }));

    const dibujar = (puntos, ok) => {
      const c = lienzo.current; const v = video.current; const caja = contenedor.current;
      if (!c || !v || !caja) return;
      const W = caja.clientWidth; const H = caja.clientHeight; const dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (!puntos || !v.videoWidth) return;
      const esc = Math.max(W / v.videoWidth, H / v.videoHeight);
      const dx = (W - v.videoWidth * esc) / 2; const dy = (H - v.videoHeight * esc) / 2;
      const P = (i) => {
        const x = puntos[i].x * v.videoWidth * esc + dx;
        return { x: espejo ? W - x : x, y: puntos[i].y * v.videoHeight * esc + dy };
      };
      const lineas = (lista, color, ancho) => {
        if (!lista) return;
        g.strokeStyle = color; g.lineWidth = ancho; g.beginPath();
        for (const { start, end } of lista) { const a = P(start); const b = P(end); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
        g.stroke();
      };
      lineas(conex?.teselado, ok ? 'rgba(52,211,153,0.28)' : 'rgba(56,189,248,0.25)', 0.6);
      lineas(conex?.ovalo, ok ? 'rgba(52,211,153,0.95)' : 'rgba(34,211,238,0.95)', 2);
      lineas(conex?.ojos, 'rgba(255,255,255,0.7)', 1.2);
      lineas(conex?.cejas, 'rgba(255,255,255,0.7)', 1.2);
      lineas(conex?.labios, 'rgba(255,255,255,0.7)', 1.2);
      const medida = (a, b, color, texto) => {
        const A = P(a); const B = P(b);
        g.strokeStyle = color; g.lineWidth = 2; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); g.setLineDash([]);
        for (const q of [A, B]) { g.fillStyle = color; g.beginPath(); g.arc(q.x, q.y, 3.5, 0, Math.PI * 2); g.fill(); }
        if (texto) {
          const m = { x: Math.max(A.x, B.x) + 8, y: (A.y + B.y) / 2 };
          g.font = '700 11px system-ui, sans-serif';
          const ancho = g.measureText(texto).width + 10;
          g.fillStyle = 'rgba(2,6,23,0.75)'; g.fillRect(Math.min(m.x, W - ancho - 4), m.y - 9, ancho, 18);
          g.fillStyle = '#fff'; g.fillText(texto, Math.min(m.x, W - ancho - 4) + 5, m.y + 4);
        }
      };
      if (modo === 'frente') {
        medida(54, 284, '#a78bfa', 'Frente');
        medida(234, 454, '#22d3ee', 'Pómulos');
        medida(172, 397, '#f472b6', 'Mandíbula');
        medida(10, 152, '#fbbf24', null);
      } else {
        const g1 = P(9); const s = P(2); const p = P(175);
        g.strokeStyle = '#fbbf24'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(g1.x, g1.y); g.lineTo(s.x, s.y); g.lineTo(p.x, p.y); g.stroke();
        for (const q of [g1, s, p]) { g.fillStyle = '#fbbf24'; g.beginPath(); g.arc(q.x, q.y, 4.5, 0, Math.PI * 2); g.fill(); }
      }
    };

    const terminarFrente = (puntos) => {
      const v = video.current;
      const c = document.createElement('canvas');
      const esc = Math.min(1, ANCHO_ANALISIS / v.videoWidth);
      c.width = Math.round(v.videoWidth * esc); c.height = Math.round(v.videoHeight * esc);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(v, 0, 0, c.width, c.height);
      const img = g.getImageData(0, 0, c.width, c.height);
      const resultado = {
        forma: clasificarForma(mediciones),
        tercios: tercios(puntos, c.height),
        cabello: analizarCabello(img, puntos),
        piel: analizarPiel(img, puntos),
        foto: recorteRostro(v, puntos, v.videoWidth, v.videoHeight),
      };
      listo.current = true;
      alTerminar.current(resultado);
    };

    const terminarPerfil = () => {
      listo.current = true;
      alTerminar.current({
        perfil: clasificarPerfil(perfiles),
        giro: Math.round(mejorGiro),
        foto: mejorPuntos ? recorteRostro(mejor, mejorPuntos, mejor.width, mejor.height) : '',
      });
    };

    const ciclo = () => {
      if (!vivo || listo.current) return;
      raf = requestAnimationFrame(ciclo);
      const v = video.current;
      if (!det || !v || v.readyState < 2 || v.currentTime === ultimoTiempo) return;
      ultimoTiempo = v.currentTime;
      cuadro += 1;
      if (cuadro % 15 === 0) {
        // Con rostro: mide la luz sobre la cara (el fondo oscuro no cuenta); sin rostro, todo el cuadro.
        if (caja) ctxMuestra.drawImage(v, caja.x * v.videoWidth, caja.y * v.videoHeight, caja.w * v.videoWidth, caja.h * v.videoHeight, 0, 0, 32, 32);
        else ctxMuestra.drawImage(v, 0, 0, 32, 32);
        const d = ctxMuestra.getImageData(0, 0, 32, 32).data; let s = 0;
        for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
        brillo = s / (d.length / 4);
      }
      let res;
      try { res = det.detectForVideo(v, performance.now()); } catch { return; }
      const puntos = res?.faceLandmarks?.[0];
      if (!puntos) {
        caja = null;
        dibujar(null);
        if (modo === 'perfil' && perfiles.length >= 6 && mejorGiro > 40) { terminarPerfil(); return; }
        sinRostro += 1;
        fijarGuia(brillo < 55 ? 'Hay poca luz: busca un lugar iluminado'
          : sinRostro > 60 ? 'Acerca la cámara: el rostro debe llenar el óvalo' : 'Ubica el rostro del cliente frente a la cámara', 'alerta');
        return;
      }
      sinRostro = 0;
      { const x0 = Math.min(puntos[234].x, puntos[454].x), x1 = Math.max(puntos[234].x, puntos[454].x);
        caja = { x: Math.max(0, x0), y: Math.max(0, puntos[10].y), w: Math.max(0.01, Math.min(1, x1) - Math.max(0, x0)), h: Math.max(0.01, Math.min(1, puntos[152].y) - Math.max(0, puntos[10].y)) }; }
      const pose = poseDeMatriz(res.facialTransformationMatrixes?.[0]) || { yaw: giroEstimado(puntos), pitch: 0, roll: 0 };
      // Tamaño del rostro respecto a la zona visible en pantalla (el video se recorta con object-cover).
      const cont = contenedor.current;
      const aspecto = cont?.clientHeight ? cont.clientWidth / cont.clientHeight : 0.75;
      const anchoVisible = Math.min(v.videoWidth, v.videoHeight * aspecto);
      const anchoCara = Math.abs(puntos[454].x - puntos[234].x) * v.videoWidth / anchoVisible;
      const centroX = (puntos[234].x + puntos[454].x) / 2;

      if (modo === 'frente') {
        let ok = false;
        if (brillo < 45) fijarGuia('Hay poca luz: busca un lugar iluminado', 'alerta');
        else if (anchoCara < 0.3) fijarGuia('Acércate un poco más al rostro', 'alerta');
        else if (anchoCara > 0.85) fijarGuia('Aléjate un poco', 'alerta');
        else if (Math.abs(centroX - 0.5) > 0.2) fijarGuia('Centra el rostro en la pantalla', 'alerta');
        else if (Math.abs(pose.yaw) > 9) fijarGuia('Mira de frente a la cámara, sin girar la cabeza', 'alerta');
        else if (Math.abs(pose.pitch) > 18) fijarGuia('Endereza la cabeza: ni hacia arriba ni hacia abajo', 'alerta');
        else { ok = true; fijarGuia('Midiendo… no te muevas', 'ok'); }
        if (ok) mediciones.push(medirRostro(puntos, v.videoWidth, v.videoHeight));
        else if (mediciones.length > 0 && cuadro % 3 === 0) mediciones.shift();
        setProgreso(mediciones.length / CUADROS_FRENTE);
        dibujar(puntos, ok);
        if (mediciones.length >= CUADROS_FRENTE) terminarFrente(puntos);
      } else {
        const g = Math.abs(pose.yaw);
        setGiro(Math.round(g));
        if (g > mejorGiro + 2) {
          mejorGiro = g;
          mejor.width = v.videoWidth; mejor.height = v.videoHeight;
          mejor.getContext('2d').drawImage(v, 0, 0);
          mejorPuntos = puntos;
        }
        const conv = convexidadPerfil(puntos, v.videoWidth, v.videoHeight, pose.yaw);
        if (conv != null && g >= 30) { perfiles.push(conv); fijarGuia('Perfecto, mantén el perfil…', 'ok'); }
        else if (g < 12) fijarGuia('Pide al cliente que gire la cabeza despacio hacia un lado', 'info');
        else fijarGuia('Sigue girando… un poco más', 'info');
        setProgreso(perfiles.length / MUESTRAS_PERFIL);
        dibujar(puntos, conv != null && g >= 30);
        if (perfiles.length >= MUESTRAS_PERFIL) terminarPerfil();
      }
    };

    (async () => {
      try {
        setCargando(true); setError('');
        const [d, cx] = await Promise.all([cargarDetector(), conexionesMalla()]);
        det = d; conex = cx;
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: camara }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (!vivo) { flujo.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = flujo;
        await video.current.play().catch(() => {});
        setCargando(false);
        raf = requestAnimationFrame(ciclo);
      } catch (e) {
        console.error('Escáner facial:', e);
        setCargando(false);
        setError(e?.name === 'NotAllowedError' ? 'Necesitamos permiso para usar la cámara. Actívalo en el navegador y vuelve a intentarlo.' : 'No pudimos iniciar el escáner facial. Revisa la conexión y la cámara e inténtalo de nuevo.');
      }
    })();
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [camara, modo, intento]);

  const espejo = camara === 'user';
  const pct = Math.round(Math.min(1, progreso) * 100);
  const tonos = { info: 'text-white', alerta: 'text-amber-300', ok: 'text-emerald-300' };

  return (
    <div className="flex flex-col h-full">
      <div ref={contenedor} className="relative flex-1 min-h-[52vh] rounded-[1.75rem] overflow-hidden bg-black ring-1 ring-white/10">
        <video ref={video} playsInline muted className={`absolute inset-0 w-full h-full object-cover ${espejo ? '-scale-x-100' : ''}`} />
        <canvas ref={lienzo} className="absolute inset-0 w-full h-full pointer-events-none" />
        {/* Marco guía */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className={`w-[62%] max-w-xs aspect-[3/4] rounded-[50%] border-2 border-dashed transition-colors ${progreso > 0 ? 'border-emerald-300/60' : 'border-white/35'}`} />
        </div>
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 bg-black/55 backdrop-blur text-white text-[11px] font-extrabold px-3 py-1.5 rounded-full"><ScanFace size={14} className="text-cyan-300" /> {modo === 'frente' ? 'Escaneo frontal' : `Escaneo de perfil · ${giro}°`}</span>
          <button type="button" onClick={() => setCamara((c) => (c === 'user' ? 'environment' : 'user'))} aria-label="Cambiar de cámara" className="w-10 h-10 rounded-full bg-black/55 backdrop-blur text-white flex items-center justify-center cursor-pointer"><RefreshCw size={17} /></button>
        </div>
        {cargando && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 text-white">
            <Loader2 size={30} className="animate-spin text-cyan-300" />
            <p className="text-sm font-bold">Cargando la malla facial…</p>
            <p className="text-xs text-white/60">La primera vez puede tardar unos segundos.</p>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 text-white p-6 text-center">
            <AlertTriangle size={30} className="text-amber-300" />
            <p className="text-sm font-bold">{error}</p>
            <button type="button" onClick={() => setIntento((n) => n + 1)} className="vk-presion bg-white text-slate-950 text-sm font-extrabold px-5 py-2.5 rounded-xl cursor-pointer">Reintentar</button>
          </div>
        )}
      </div>
      <div className="pt-4">
        <p role="status" aria-live="polite" className={`text-center text-[15px] font-extrabold min-h-6 flex items-center justify-center gap-2 ${tonos[guia.tono]}`}>
          {guia.tono === 'ok' && <CheckCircle2 size={17} />}{guia.texto}
        </p>
        <div className="mt-3 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-200" style={{ width: `${pct}%` }} /></div>
        <p className="text-center text-[11px] text-white/50 mt-2">
          {modo === 'frente' ? 'Rostro de frente, sin gafas ni gorra, con la frente despejada.' : 'Gira la cabeza despacio hasta quedar de lado; la cámara a la altura de la cara.'}
        </p>
        {modo === 'perfil' && puedeSaltar && onSaltar && (
          <button type="button" onClick={onSaltar} className="mt-3 mx-auto flex items-center gap-1.5 text-xs font-bold text-white/70 hover:text-white cursor-pointer"><SkipForward size={14} /> No se pudo escanear: elegir el perfil a mano</button>
        )}
      </div>
    </div>
  );
}
