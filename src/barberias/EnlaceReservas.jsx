import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, ChevronRight, Copy, Check, Download, ExternalLink, Loader2, QrCode, Share2, Image as ImagenIcono,
} from 'lucide-react';
import { faltantesBarberia } from '../components/perfilCompleto';
import { asegurarEnlace, urlBarberia } from './enlaceBarberia';
import { Boton } from './ui';

// Link de reservas único de la barbería, su código QR descargable y qué le falta para publicarse.

const LOGO_VISARKA = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

// A qué sección del panel lleva cada dato que falta.
const DONDE = {
  'Al menos un servicio': 'servicios',
  'Corregir precios de servicios': 'servicios',
  'Al menos un barbero vinculado': 'equipo',
};

const cargarImagen = (src) => new Promise((ok) => {
  if (!src) return ok(null);
  const img = new Image();
  if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
  img.onload = () => ok(img);
  img.onerror = () => ok(null);
  img.src = src;
});

const redondeado = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

async function dibujarQR(url, tam) {
  const QR = (await import('qrcode')).default;
  const c = document.createElement('canvas');
  await QR.toCanvas(c, url, { width: tam, margin: 1, errorCorrectionLevel: 'H', color: { dark: '#0b1b3f', light: '#ffffff' } });
  // Logo de VISARKA en el centro (el código aguanta hasta un 30 % tapado).
  const logo = await cargarImagen(LOGO_VISARKA);
  if (logo) {
    const ctx = c.getContext('2d');
    const l = Math.round(tam * 0.22);
    const x = (c.width - l) / 2;
    ctx.fillStyle = '#ffffff';
    redondeado(ctx, x - 8, x - 8, l + 16, l + 16, 18);
    ctx.fill();
    try { ctx.drawImage(logo, x, x, l, l); } catch { /* sin logo */ }
  }
  return c;
}

const descargar = (canvas, nombre) => {
  try {
    const a = document.createElement('a');
    a.download = nombre;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    // Si el logo no deja exportar la imagen, se descarga el QR sin logo.
    return false;
  }
  return true;
};

// Tarjeta lista para imprimir: nombre, foto, QR grande y el link.
async function tarjetaParaImprimir(est, url) {
  const W = 1200; const H = 1700;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const fondo = ctx.createLinearGradient(0, 0, W, H);
  fondo.addColorStop(0, '#1e3a8a'); fondo.addColorStop(0.55, '#2563eb'); fondo.addColorStop(1, '#06b6d4');
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.arc(W - 80, 120, 260, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(60, H - 160, 300, 0, Math.PI * 2); ctx.fill();

  const foto = await cargarImagen(est.foto);
  let y = 110;
  if (foto) {
    const t = 200;
    ctx.save();
    redondeado(ctx, (W - t) / 2, y, t, t, 48); ctx.clip();
    try { ctx.drawImage(foto, (W - t) / 2, y, t, t); } catch { /* sin foto */ }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 8;
    redondeado(ctx, (W - t) / 2, y, t, t, 48); ctx.stroke();
    y += t + 70;
  } else y += 40;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  let tamNombre = 86;
  ctx.font = `900 ${tamNombre}px system-ui, -apple-system, Segoe UI, sans-serif`;
  const nombre = est.nombre || 'Mi barbería';
  while (ctx.measureText(nombre).width > W - 140 && tamNombre > 44) { tamNombre -= 4; ctx.font = `900 ${tamNombre}px system-ui, -apple-system, Segoe UI, sans-serif`; }
  ctx.fillText(nombre, W / 2, y);
  y += 66;
  ctx.font = '700 44px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('Escanea y agenda tu cita', W / 2, y);

  const caja = 760;
  const cx = (W - caja) / 2; const cy = y + 60;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(15,23,42,0.35)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
  redondeado(ctx, cx, cy, caja, caja, 64); ctx.fill();
  ctx.shadowColor = 'transparent';
  const qr = await dibujarQR(url, 640);
  ctx.drawImage(qr, cx + (caja - qr.width) / 2, cy + (caja - qr.height) / 2);

  y = cy + caja + 90;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px system-ui, -apple-system, Segoe UI, sans-serif';
  const corto = url.replace(/^https?:\/\//, '');
  let tamLink = 38;
  while (ctx.measureText(corto).width > W - 120 && tamLink > 22) { tamLink -= 2; ctx.font = `800 ${tamLink}px system-ui, -apple-system, Segoe UI, sans-serif`; }
  ctx.fillText(corto, W / 2, y);
  y += 60;
  ctx.font = '600 32px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('Elige tu barbero, el día y la hora en segundos', W / 2, y);

  ctx.font = '900 34px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Agenda con VISARKA', W / 2, H - 70);
  return c;
}

export default function EnlaceReservas({ uid, establecimiento, activos = [], ir }) {
  const est = establecimiento || {};
  const faltan = faltantesBarberia(est, activos.length);
  const completo = faltan.length === 0 && !est.inhabilitado;
  const url = urlBarberia({ ...est, id: uid });
  const [qr, setQr] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [bajando, setBajando] = useState('');

  // Reserva el nombre corto del link (visarka.com/barberia/nombre) una sola vez.
  useEffect(() => {
    if (!uid || est.enlace || !String(est.nombre || '').trim()) return;
    asegurarEnlace(uid, est).catch((e) => console.warn('Enlace de la barbería', e?.code || e));
  }, [uid, est.enlace, est.nombre]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let vivo = true;
    dibujarQR(url, 480).then((c) => {
      let datos = '';
      try { datos = c.toDataURL('image/png'); } catch { /* lienzo bloqueado */ }
      if (vivo) setQr(datos);
    }).catch(() => vivo && setQr(''));
    return () => { vivo = false; };
  }, [url]);

  const nombreArchivo = useMemo(() => (est.enlace || 'barberia').replace(/[^a-z0-9-]/gi, ''), [est.enlace]);

  const copiar = async () => {
    try { await navigator.clipboard.writeText(url); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* sin portapapeles */ }
  };
  const compartir = async () => {
    try { await navigator.share({ title: est.nombre || 'Mi barbería', text: `Agenda tu cita en ${est.nombre || 'nuestra barbería'}`, url }); } catch { copiar(); }
  };
  const bajarTarjeta = async () => {
    setBajando('tarjeta');
    try {
      let c = await tarjetaParaImprimir(est, url);
      if (!descargar(c, `QR-${nombreArchivo}-tarjeta.png`)) {
        c = await tarjetaParaImprimir({ ...est, foto: '' }, url);
        descargar(c, `QR-${nombreArchivo}-tarjeta.png`);
      }
    } finally { setBajando(''); }
  };
  const bajarQR = async () => {
    setBajando('qr');
    try { descargar(await dibujarQR(url, 1024), `QR-${nombreArchivo}.png`); } finally { setBajando(''); }
  };

  return (
    <section className="grid lg:grid-cols-5 gap-3">
      {/* Estado de publicación */}
      <div className={`lg:col-span-5 rounded-3xl p-4 sm:p-5 ring-1 ${completo ? 'bg-emerald-50 ring-emerald-200' : 'bg-amber-50 ring-amber-300'}`}>
        {completo ? (
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/30"><CheckCircle2 size={22} /></span>
            <div className="min-w-0">
              <p className="font-black text-emerald-900">¡Todo al día!</p>
              <p className="text-sm text-emerald-800">Tu barbería ya está disponible en la web de VISARKA y tus clientes pueden agendar con tu link de reserva.</p>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-2xl bg-amber-400 text-amber-950 flex items-center justify-center shrink-0"><AlertTriangle size={22} /></span>
              <div className="min-w-0">
                <p className="font-black text-amber-950">Completa tu perfil para publicar tu barbería</p>
                <p className="text-sm text-amber-900">Mientras falte algo, tu link de reserva no funciona y no sales en la web de VISARKA. Te falta:</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {faltan.map((f) => (
                <button key={f} type="button" onClick={() => ir?.(DONDE[f] || 'ajustes')}
                  className="vk-presion inline-flex items-center gap-1 bg-white ring-1 ring-amber-300 text-amber-900 text-xs font-extrabold pl-3 pr-2 py-1.5 rounded-full cursor-pointer">
                  {f} <ChevronRight size={14} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Link de reserva */}
      <div className="lg:col-span-3 bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col">
        <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Tu link de reservas</p>
        <p className="text-sm text-slate-600 mt-0.5">Es único de tu barbería. Compártelo en WhatsApp, Instagram o donde quieras.</p>
        <div className="mt-3 flex items-center gap-2 bg-slate-50 ring-1 ring-slate-200 rounded-2xl pl-3.5 pr-1.5 py-1.5">
          <span className="flex-1 min-w-0 text-sm font-extrabold text-blue-700 truncate" title={url}>{url.replace(/^https?:\/\//, '')}</span>
          <button type="button" onClick={copiar} aria-label="Copiar link" className="vk-presion shrink-0 w-10 h-10 rounded-xl bg-white ring-1 ring-slate-200 text-slate-700 flex items-center justify-center cursor-pointer">{copiado ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}</button>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Boton onClick={compartir}><Share2 size={16} /> Compartir</Boton>
          <a href={url} target="_blank" rel="noreferrer" className="vk-presion inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-slate-700 font-extrabold text-sm py-2.5"><ExternalLink size={15} /> Ver mi link</a>
        </div>
        {!completo && <p className="text-[11px] font-semibold text-amber-700 mt-2">Tu link se activa apenas completes lo que falta.</p>}
      </div>

      {/* Código QR */}
      <div className="lg:col-span-2 bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><QrCode size={14} /> Tu código QR</p>
        <div className="flex items-center gap-3 mt-2">
          <span className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl ring-1 ring-slate-200 bg-white p-1.5 shrink-0 flex items-center justify-center">
            {qr ? <img src={qr} alt="Código QR de tu link de reservas" className="w-full h-full" /> : <span className="vk-esqueleto w-full h-full rounded-xl" />}
          </span>
          <p className="text-xs text-slate-500">Quien lo escanee llega directo a tu link para agendar. Imprímelo en tarjetas, en la vitrina o en el espejo.</p>
        </div>
        <div className="grid grid-cols-1 gap-2 mt-3">
          <Boton onClick={bajarTarjeta} disabled={!!bajando}>{bajando === 'tarjeta' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Descargar tarjeta para imprimir</Boton>
          <Boton variante="borde" onClick={bajarQR} disabled={!!bajando}>{bajando === 'qr' ? <Loader2 size={16} className="animate-spin" /> : <ImagenIcono size={16} />} Descargar solo el QR</Boton>
        </div>
      </div>
    </section>
  );
}
