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

// Póster vertical (formato de teléfono, 9:16) listo para imprimir y poner en la vitrina o el espejo.
// Todo el texto se mide antes de dibujarlo: nada se monta sobre la foto ni sobre el QR.
const FUENTE = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
const fuente = (peso, tam) => `${peso} ${tam}px ${FUENTE}`;
// Corta el texto en máximo dos líneas que quepan en el ancho; reduce el tamaño si hace falta.
function ajustarTexto(ctx, texto, peso, tam, min, ancho) {
  let t = tam;
  for (; t >= min; t -= 4) {
    ctx.font = fuente(peso, t);
    if (ctx.measureText(texto).width <= ancho) return { lineas: [texto], tam: t };
    const palabras = texto.split(' ');
    for (let k = palabras.length - 1; k > 0; k -= 1) {
      const a = palabras.slice(0, k).join(' '); const b = palabras.slice(k).join(' ');
      if (ctx.measureText(a).width <= ancho && ctx.measureText(b).width <= ancho) return { lineas: [a, b], tam: t };
    }
  }
  ctx.font = fuente(peso, min);
  return { lineas: [texto], tam: min };
}
function espaciado(ctx, texto, x, y, sep) {
  // Texto centrado con letras separadas (etiquetas en mayúsculas).
  const anchos = [...texto].map((ch) => ctx.measureText(ch).width);
  const total = anchos.reduce((a, b) => a + b, 0) + sep * (anchos.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  [...texto].forEach((ch, n) => { ctx.fillText(ch, cx, y); cx += anchos[n] + sep; });
  ctx.textAlign = 'center';
}

async function tarjetaParaImprimir(est, url) {
  const W = 1080; const H = 1920;
  try { await document.fonts?.ready; } catch { /* sin fuentes web */ }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';

  // Fondo: azul noche VISARKA con luces suaves.
  const fondo = ctx.createLinearGradient(0, 0, W * 0.4, H);
  fondo.addColorStop(0, '#0a1124'); fondo.addColorStop(0.55, '#10245c'); fondo.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, W, H);
  const luz = (x, y, r, color) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  luz(W * 0.9, 140, 520, 'rgba(34,211,238,0.28)');
  luz(80, H * 0.55, 560, 'rgba(99,102,241,0.25)');
  luz(W * 0.7, H - 120, 600, 'rgba(14,165,233,0.30)');
  // Marco fino
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
  redondeado(ctx, 36, 36, W - 72, H - 72, 56); ctx.stroke();

  const categoria = { barberia: 'BARBERÍA', peluqueria: 'PELUQUERÍA', manicura: 'MANICURA', spa: 'CENTRO DE SPA' }[est.categoria] || 'BARBERÍA';
  let y = 104;
  ctx.font = fuente(800, 26); ctx.fillStyle = 'rgba(165,243,252,0.95)';
  espaciado(ctx, 'RESERVAS EN LÍNEA', W / 2, y, 8);
  y += 70;

  // Logo o foto del establecimiento
  const foto = await cargarImagen(est.foto);
  const t = 260;
  if (foto) {
    ctx.save();
    ctx.shadowColor = 'rgba(34,211,238,0.45)'; ctx.shadowBlur = 60;
    ctx.fillStyle = '#ffffff'; redondeado(ctx, (W - t) / 2 - 10, y - 10, t + 20, t + 20, 72); ctx.fill();
    ctx.restore();
    ctx.save();
    redondeado(ctx, (W - t) / 2, y, t, t, 62); ctx.clip();
    try {
      const r = Math.max(t / foto.width, t / foto.height);
      ctx.drawImage(foto, (W - foto.width * r) / 2, y + (t - foto.height * r) / 2, foto.width * r, foto.height * r);
    } catch { /* sin foto */ }
    ctx.restore();
    y += t + 64;
  } else y += 20;

  // Nombre (hasta dos líneas, siempre debajo de la foto)
  const nombre = String(est.nombre || 'Mi establecimiento').trim();
  const n = ajustarTexto(ctx, nombre, 900, 96, 52, W - 200);
  ctx.fillStyle = '#ffffff';
  n.lineas.forEach((l) => { ctx.font = fuente(900, n.tam); ctx.fillText(l, W / 2, y); y += n.tam * 1.08; });
  y += 18;
  ctx.font = fuente(800, 26); ctx.fillStyle = 'rgba(255,255,255,0.65)';
  espaciado(ctx, [categoria, String(est.ciudad || '').toUpperCase()].filter(Boolean).join('  ·  '), W / 2, y, 5);
  y += 82;

  // Llamado
  ctx.font = fuente(800, 58); ctx.fillStyle = '#ffffff';
  ctx.fillText('Escanea y agenda', W / 2, y); y += 68;
  ctx.font = fuente(800, 58);
  const g = ctx.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0); g.addColorStop(0, '#67e8f9'); g.addColorStop(1, '#a5b4fc');
  ctx.fillStyle = g; ctx.fillText('tu cita en segundos', W / 2, y); y += 108;

  // Tarjeta del QR
  const caja = Math.min(620, H - y - 432);
  const cx = (W - caja) / 2; const cy = y;
  ctx.save();
  ctx.shadowColor = 'rgba(2,6,23,0.55)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#ffffff'; redondeado(ctx, cx, cy, caja, caja, 64); ctx.fill();
  ctx.restore();
  const qr = await dibujarQR(url, Math.round(caja - 96));
  ctx.drawImage(qr, cx + (caja - qr.width) / 2, cy + (caja - qr.height) / 2);
  // Esquinas de escáner alrededor del QR
  ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  const m = 26; const L = 70;
  [[cx - m, cy - m, 1, 1], [cx + caja + m, cy - m, -1, 1], [cx - m, cy + caja + m, 1, -1], [cx + caja + m, cy + caja + m, -1, -1]].forEach(([x0, y0, dx, dy]) => {
    ctx.beginPath(); ctx.moveTo(x0, y0 + dy * L); ctx.lineTo(x0, y0); ctx.lineTo(x0 + dx * L, y0); ctx.stroke();
  });
  y = cy + caja + 84;

  // Pasos
  const pasos = ['Escanea', 'Elige tu servicio', 'Reserva'];
  const anchoPaso = (W - 160) / 3;
  pasos.forEach((p, k) => {
    const px = 80 + anchoPaso * k + anchoPaso / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(px, y + 26, 26, 0, Math.PI * 2); ctx.fill();
    ctx.font = fuente(900, 26); ctx.fillStyle = '#67e8f9'; ctx.fillText(String(k + 1), px, y + 12);
    ctx.font = fuente(700, 26); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText(p, px, y + 66);
  });
  y += 136;

  // Link
  const corto = url.replace(/^https?:\/\//, '');
  const lk = ajustarTexto(ctx, corto, 700, 30, 20, W - 220);
  ctx.font = fuente(700, lk.tam);
  const anchoLink = ctx.measureText(lk.lineas[0]).width + 64;
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; redondeado(ctx, (W - anchoLink) / 2, y, anchoLink, lk.tam + 32, (lk.tam + 32) / 2); ctx.fill();
  ctx.fillStyle = '#e0f2fe'; ctx.fillText(lk.lineas[0], W / 2, y + 16);

  // Pie con la marca VISARKA
  const logo = await cargarImagen(LOGO_VISARKA);
  ctx.font = fuente(800, 28);
  const pie = 'Agenda con VISARKA';
  const anchoPie = ctx.measureText(pie).width + (logo ? 58 : 0);
  let px = (W - anchoPie) / 2;
  const py = H - 118;
  if (logo) { try { ctx.drawImage(logo, px, py - 4, 44, 44); } catch { /* sin logo */ } px += 58; }
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillText(pie, px, py + 4);
  return c;
}

export default function EnlaceReservas({ uid, establecimiento, activos = [], ir, compacto = false }) {
  const [abierto, setAbierto] = useState(false);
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

  if (compacto && !abierto) {
    return (
      <section className={`rounded-2xl ring-1 px-3 py-2.5 flex items-center gap-2.5 ${completo ? 'bg-white ring-slate-200/80 shadow-sm' : 'bg-amber-50 ring-amber-300'}`}>
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${completo ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-amber-950'}`}>{completo ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{completo ? 'Link de reservas activo' : `Te falta: ${faltan.slice(0, 2).join(', ')}${faltan.length > 2 ? '…' : ''}`}</span>
          <span className="block text-sm font-extrabold text-blue-700 truncate" title={url}>{url.replace(/^https?:\/\//, '')}</span>
        </span>
        <button type="button" onClick={copiar} aria-label="Copiar link" className="vk-presion shrink-0 w-9 h-9 rounded-xl bg-slate-50 ring-1 ring-slate-200 text-slate-700 flex items-center justify-center cursor-pointer">{copiado ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}</button>
        <button type="button" onClick={() => setAbierto(true)} aria-label="Ver QR y opciones del link" className="vk-presion shrink-0 h-9 px-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"><QrCode size={14} /> QR</button>
      </section>
    );
  }

  return (
    <section className="grid lg:grid-cols-5 gap-3">
      {compacto && (
        <div className="lg:col-span-5 flex justify-end -mb-1">
          <button type="button" onClick={() => setAbierto(false)} className="text-xs font-bold text-slate-500 cursor-pointer">Ocultar ▲</button>
        </div>
      )}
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
