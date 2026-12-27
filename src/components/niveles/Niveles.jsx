import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import {
  Award, BadgeCheck, Bike, CalendarCheck2, CalendarClock, Check, ChevronRight, Crown, Diamond, Gem, Lock, Medal,
  Smartphone, Sparkles, Sprout, Trophy, Wallet, X, Zap,
} from 'lucide-react';
import { db } from '../firebase';
import { convertirMoneda, dineroCorto, useTasasUSD } from '../ubicacion/moneda';
import { NIVELES, NOMBRE_META, PUNTOS, calcularNivel, nivelesDe } from './niveles';

const ICONOS = { Sprout, Medal, Award, Trophy, Gem, Diamond, Crown, CalendarCheck2, Wallet, Smartphone, CalendarClock, Bike };
const nivelPorN = (n) => NIVELES[Math.max(0, Math.min(NIVELES.length - 1, Number(n) || 0))];
const num = (v) => Math.round(v || 0).toLocaleString('es-CO');

// ───────── Insignias pequeñas (presentación de la cuenta) ─────────
export function InsigniaNivel({ nivel, tam = 'sm', className = '', siempre = false }) {
  const n = (typeof nivel === 'object' ? nivel?.n : nivel) ?? (siempre ? 0 : null);
  if (n == null || (Number(n) < 1 && !siempre)) return null;
  const l = nivelPorN(n);
  const Icono = ICONOS[l.icono] || Medal;
  const grande = tam === 'md';
  return (
    <span title={`Nivel ${l.n} · ${l.nombre}`}
      className={`relative overflow-hidden inline-flex items-center gap-1 rounded-full bg-gradient-to-r ${l.degradado} text-white font-black shadow-sm ${grande ? 'text-[11px] px-2.5 py-1' : 'text-[9.5px] px-1.5 py-0.5'} ${className}`}>
      <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-[2px]" />
      <Icono size={grande ? 12 : 10} className="relative shrink-0" />
      <span className="relative whitespace-nowrap">{grande ? `Nivel ${l.n} · ${l.nombre}` : l.nombre}</span>
    </span>
  );
}

// Insignia de verificado: roseta azul con el chulito calado (transparente), así toma el color
// del fondo que tenga detrás y se ve bien en fondos claros y oscuros.
const ROSETA = 'M23.35 12.00 L23.34 12.20 L23.30 12.39 L23.24 12.59 L23.15 12.78 L23.04 12.97 L22.91 13.15 L22.76 13.32 L22.60 13.49 L22.43 13.65 L22.24 13.81 L22.05 13.95 L21.86 14.10 L21.67 14.23 L21.48 14.36 L21.30 14.49 L21.12 14.62 L20.96 14.74 L20.82 14.86 L20.68 14.99 L20.57 15.12 L20.47 15.25 L20.39 15.39 L20.33 15.54 L20.29 15.69 L20.26 15.85 L20.26 16.03 L20.26 16.21 L20.28 16.40 L20.30 16.60 L20.34 16.81 L20.37 17.03 L20.41 17.26 L20.45 17.49 L20.49 17.73 L20.52 17.97 L20.54 18.20 L20.55 18.44 L20.54 18.68 L20.52 18.90 L20.49 19.12 L20.43 19.33 L20.36 19.53 L20.27 19.71 L20.16 19.88 L20.03 20.03 L19.88 20.16 L19.71 20.27 L19.53 20.36 L19.33 20.43 L19.12 20.49 L18.90 20.52 L18.68 20.54 L18.44 20.55 L18.20 20.54 L17.97 20.52 L17.73 20.49 L17.49 20.45 L17.26 20.41 L17.03 20.37 L16.81 20.34 L16.60 20.30 L16.40 20.28 L16.21 20.26 L16.03 20.26 L15.85 20.26 L15.69 20.29 L15.54 20.33 L15.39 20.39 L15.25 20.47 L15.12 20.57 L14.99 20.68 L14.86 20.82 L14.74 20.96 L14.62 21.12 L14.49 21.30 L14.36 21.48 L14.23 21.67 L14.10 21.86 L13.95 22.05 L13.81 22.24 L13.65 22.43 L13.49 22.60 L13.32 22.76 L13.15 22.91 L12.97 23.04 L12.78 23.15 L12.59 23.24 L12.39 23.30 L12.20 23.34 L12.00 23.35 L11.80 23.34 L11.61 23.30 L11.41 23.24 L11.22 23.15 L11.03 23.04 L10.85 22.91 L10.68 22.76 L10.51 22.60 L10.35 22.43 L10.19 22.24 L10.05 22.05 L9.90 21.86 L9.77 21.67 L9.64 21.48 L9.51 21.30 L9.38 21.12 L9.26 20.96 L9.14 20.82 L9.01 20.68 L8.88 20.57 L8.75 20.47 L8.61 20.39 L8.46 20.33 L8.31 20.29 L8.15 20.26 L7.97 20.26 L7.79 20.26 L7.60 20.28 L7.40 20.30 L7.19 20.34 L6.97 20.37 L6.74 20.41 L6.51 20.45 L6.27 20.49 L6.03 20.52 L5.80 20.54 L5.56 20.55 L5.32 20.54 L5.10 20.52 L4.88 20.49 L4.67 20.43 L4.47 20.36 L4.29 20.27 L4.12 20.16 L3.97 20.03 L3.84 19.88 L3.73 19.71 L3.64 19.53 L3.57 19.33 L3.51 19.12 L3.48 18.90 L3.46 18.68 L3.45 18.44 L3.46 18.20 L3.48 17.97 L3.51 17.73 L3.55 17.49 L3.59 17.26 L3.63 17.03 L3.66 16.81 L3.70 16.60 L3.72 16.40 L3.74 16.21 L3.74 16.03 L3.74 15.85 L3.71 15.69 L3.67 15.54 L3.61 15.39 L3.53 15.25 L3.43 15.12 L3.32 14.99 L3.18 14.86 L3.04 14.74 L2.88 14.62 L2.70 14.49 L2.52 14.36 L2.33 14.23 L2.14 14.10 L1.95 13.95 L1.76 13.81 L1.57 13.65 L1.40 13.49 L1.24 13.32 L1.09 13.15 L0.96 12.97 L0.85 12.78 L0.76 12.59 L0.70 12.39 L0.66 12.20 L0.65 12.00 L0.66 11.80 L0.70 11.61 L0.76 11.41 L0.85 11.22 L0.96 11.03 L1.09 10.85 L1.24 10.68 L1.40 10.51 L1.57 10.35 L1.76 10.19 L1.95 10.05 L2.14 9.90 L2.33 9.77 L2.52 9.64 L2.70 9.51 L2.88 9.38 L3.04 9.26 L3.18 9.14 L3.32 9.01 L3.43 8.88 L3.53 8.75 L3.61 8.61 L3.67 8.46 L3.71 8.31 L3.74 8.15 L3.74 7.97 L3.74 7.79 L3.72 7.60 L3.70 7.40 L3.66 7.19 L3.63 6.97 L3.59 6.74 L3.55 6.51 L3.51 6.27 L3.48 6.03 L3.46 5.80 L3.45 5.56 L3.46 5.32 L3.48 5.10 L3.51 4.88 L3.57 4.67 L3.64 4.47 L3.73 4.29 L3.84 4.12 L3.97 3.97 L4.12 3.84 L4.29 3.73 L4.47 3.64 L4.67 3.57 L4.88 3.51 L5.10 3.48 L5.32 3.46 L5.56 3.45 L5.80 3.46 L6.03 3.48 L6.27 3.51 L6.51 3.55 L6.74 3.59 L6.97 3.63 L7.19 3.66 L7.40 3.70 L7.60 3.72 L7.79 3.74 L7.97 3.74 L8.15 3.74 L8.31 3.71 L8.46 3.67 L8.61 3.61 L8.75 3.53 L8.88 3.43 L9.01 3.32 L9.14 3.18 L9.26 3.04 L9.38 2.88 L9.51 2.70 L9.64 2.52 L9.77 2.33 L9.90 2.14 L10.05 1.95 L10.19 1.76 L10.35 1.57 L10.51 1.40 L10.68 1.24 L10.85 1.09 L11.03 0.96 L11.22 0.85 L11.41 0.76 L11.61 0.70 L11.80 0.66 L12.00 0.65 L12.20 0.66 L12.39 0.70 L12.59 0.76 L12.78 0.85 L12.97 0.96 L13.15 1.09 L13.32 1.24 L13.49 1.40 L13.65 1.57 L13.81 1.76 L13.95 1.95 L14.10 2.14 L14.23 2.33 L14.36 2.52 L14.49 2.70 L14.62 2.88 L14.74 3.04 L14.86 3.18 L14.99 3.32 L15.12 3.43 L15.25 3.53 L15.39 3.61 L15.54 3.67 L15.69 3.71 L15.85 3.74 L16.03 3.74 L16.21 3.74 L16.40 3.72 L16.60 3.70 L16.81 3.66 L17.03 3.63 L17.26 3.59 L17.49 3.55 L17.73 3.51 L17.97 3.48 L18.20 3.46 L18.44 3.45 L18.68 3.46 L18.90 3.48 L19.12 3.51 L19.33 3.57 L19.53 3.64 L19.71 3.73 L19.88 3.84 L20.03 3.97 L20.16 4.12 L20.27 4.29 L20.36 4.47 L20.43 4.67 L20.49 4.88 L20.52 5.10 L20.54 5.32 L20.55 5.56 L20.54 5.80 L20.52 6.03 L20.49 6.27 L20.45 6.51 L20.41 6.74 L20.37 6.97 L20.34 7.19 L20.30 7.40 L20.28 7.60 L20.26 7.79 L20.26 7.97 L20.26 8.15 L20.29 8.31 L20.33 8.46 L20.39 8.61 L20.47 8.75 L20.57 8.88 L20.68 9.01 L20.82 9.14 L20.96 9.26 L21.12 9.38 L21.30 9.51 L21.48 9.64 L21.67 9.77 L21.86 9.90 L22.05 10.05 L22.24 10.19 L22.43 10.35 L22.60 10.51 L22.76 10.68 L22.91 10.85 L23.04 11.03 L23.15 11.22 L23.24 11.41 L23.30 11.61 L23.34 11.80 L23.35 12.00Z';
export function InsigniaVerificado({ tam = 14, className = '' }) {
  const lado = tam + 4;
  const id = useId().replace(/:/g, '');
  return (
    <span title="Cuenta verificada por VISARKA" aria-label="Cuenta verificada" role="img"
      className={`inline-flex shrink-0 ${className}`} style={{ width: lado, height: lado }}>
      <svg viewBox="0 0 24 24" width={lado} height={lado} aria-hidden="true" className="drop-shadow-[0_1px_1.5px_rgba(37,99,235,0.35)]">
        <defs>
          <linearGradient id={`vg${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5b9dff" />
            <stop offset="1" stopColor="#1d5fe8" />
          </linearGradient>
          <mask id={`vm${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" />
            <path d="M7.4 12.3l3.1 3.1 6.1-6.3" fill="none" stroke="#000" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </mask>
        </defs>
        <path d={ROSETA} fill={`url(#vg${id})`} mask={`url(#vm${id})`} />
      </svg>
    </span>
  );
}

// En los rankings: nombre con chulito si está verificado, y el nivel de VISARKA debajo.
export function NombreRanking({ nombre, perfil, className = '', tamCheck = 11 }) {
  return (
    <span className={`inline-flex items-center gap-1 min-w-0 max-w-full ${className}`}>
      <span className="truncate">{nombre}</span>
      {perfil?.verificado && <InsigniaVerificado tam={tamCheck} />}
    </span>
  );
}
export function NivelRanking({ perfil, className = '' }) {
  return <InsigniaNivel nivel={perfil?.nivel?.n ?? 0} siempre className={className} />;
}

// Medalla grande con aro giratorio.
function Medalla({ nivel, tam = 56 }) {
  const Icono = ICONOS[nivel.icono] || Medal;
  return (
    <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: tam, height: tam }}>
      <span aria-hidden className="vk-nivel-giro absolute inset-0 rounded-full" style={{ background: `conic-gradient(from 0deg, ${nivel.brillo}, #ffffff, ${nivel.brillo}, transparent 70%, ${nivel.brillo})` }} />
      <span className={`absolute inset-[3px] rounded-full bg-gradient-to-br ${nivel.degradado} flex items-center justify-center shadow-inner`}>
        <Icono size={tam * 0.46} className="vk-nivel-flota text-white drop-shadow" />
      </span>
      {nivel.n > 0 && <span className="absolute -bottom-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-white text-slate-900 text-[10px] font-black flex items-center justify-center ring-2 ring-white shadow">{nivel.n}</span>}
    </span>
  );
}

// ───────── Cálculo + guardado del nivel en el perfil ─────────
// Guarda el nivel en el documento (para mostrar la insignia en su presentación pública)
// solo cuando el cálculo lleva unos segundos estable, y celebra cuando sube.
export function useNivel({ tipo, id, perfil, metricas, moneda, coleccion }) {
  const tasas = useTasasUSD(Boolean(metricas));
  const calc = useMemo(() => (metricas ? calcularNivel(metricas, tipo, moneda, tasas) : null), [metricas, tipo, moneda, tasas]);
  const [celebrar, setCelebrar] = useState(null);
  const guardado = perfil?.nivel?.n;
  const n = calc?.nivel.n;
  useEffect(() => {
    if (n == null || !id || !coleccion) return undefined;
    const t = setTimeout(async () => {
      if (guardado !== n || Math.abs((perfil?.nivel?.puntos || 0) - calc.puntos) > 200) {
        try {
          await updateDoc(doc(db, coleccion, id), { nivel: { n, id: calc.nivel.id, nombre: calc.nivel.nombre, puntos: calc.puntos }, nivelEn: new Date().toISOString() });
        } catch (e) { console.warn('nivel', e?.code || e); }
      }
      const clave = `vk_nivel_visto_${tipo}_${id}`;
      let visto = -1;
      try { visto = Number(localStorage.getItem(clave) ?? -1); } catch { /* sin almacenamiento */ }
      if (n >= 1 && n > visto) {
        // Espera a que no haya otra ventana obligatoria abierta (país, foto, avisos…).
        const mostrar = () => {
          if (document.querySelector('[role="dialog"][aria-modal="true"]')) { reintento = setTimeout(mostrar, 3000); return; }
          try { localStorage.setItem(clave, String(n)); } catch { /* sin almacenamiento */ }
          setCelebrar(calc.nivel);
        };
        mostrar();
      }
    }, 3500);
    let reintento;
    return () => { clearTimeout(t); clearTimeout(reintento); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, id, coleccion, guardado]);
  return { calc, tasas, celebrar, cerrarCelebracion: () => setCelebrar(null) };
}

// ───────── Banner horizontal animado ─────────
export function BannerNivel({ calc, tipo, moneda, tasas, cargando, ocultarDinero = false, compacto = false }) {
  const [abierto, setAbierto] = useState(false);
  if (cargando || !calc) {
    return <div className={`vk-esqueleto ${compacto ? 'h-[72px] rounded-2xl' : 'h-[118px] rounded-3xl'}`} aria-label="Cargando tu nivel" />;
  }
  const { nivel, siguiente, progreso, faltan, logros, totalLogros, puntos } = calc;
  const chips = logros.flatMap((l) => l.metas.map((m, i) => ({ l, m, i, ok: i < l.hechos })));
  const fila = [...chips, ...chips];
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} aria-label={`Tu nivel: ${nivel.nombre}. Ver niveles y logros`}
        className={`vk-aparecer vk-presion group relative w-full overflow-hidden ${compacto ? 'rounded-2xl' : 'rounded-3xl'} text-left text-white shadow-lg cursor-pointer bg-gradient-to-r ${nivel.degradado} vk-nivel-aurora`}
        style={{ boxShadow: `0 10px 30px -12px ${nivel.brillo}` }}>
        <span aria-hidden className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/15 blur-sm" />
        <span aria-hidden className="absolute left-1/3 -bottom-16 w-36 h-36 rounded-full bg-fuchsia-400/20 blur-md" />
        <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        <div className={`relative flex items-center ${compacto ? 'gap-2.5 px-3 pt-2' : 'gap-3 px-3.5 pt-3'}`}>
          <Medalla nivel={nivel} tam={compacto ? 34 : 54} />
          <div className="min-w-0 flex-1">
            <p className={`${compacto ? 'text-[9px]' : 'text-[10px]'} font-black uppercase tracking-[0.18em] text-white/80`}>Tu nivel VISARKA</p>
            <p className={`${compacto ? 'text-sm' : 'text-lg'} font-black leading-tight drop-shadow-sm truncate`}>Nivel {nivel.n} · {nivel.nombre}</p>
            {!compacto && <p className="text-[11px] text-white/90 truncate">{nivel.lema}</p>}
          </div>
          <span className="shrink-0 flex flex-col items-end gap-0.5">
            <span className="text-[10px] font-black bg-white/20 backdrop-blur rounded-full px-2 py-0.5 inline-flex items-center gap-1"><Zap size={10} /> {num(puntos)} pts</span>
            <span className="text-[10px] font-bold text-white/85 inline-flex items-center">{totalLogros} {totalLogros === 1 ? 'logro' : 'logros'} <ChevronRight size={13} className="transition-transform group-hover:translate-x-0.5" /></span>
          </span>
        </div>
        <div className={`relative ${compacto ? 'px-3 mt-1.5 pb-2' : 'px-3.5 mt-2'}`}>
          <div className={`${compacto ? 'h-1.5' : 'h-2'} rounded-full bg-black/20 overflow-hidden`}>
            <div className="relative h-full rounded-full bg-white transition-[width] duration-1000 ease-out overflow-hidden" style={{ width: `${Math.max(4, progreso)}%` }}>
              <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-amber-200 to-transparent" />
            </div>
          </div>
          <p className={`mt-1 ${compacto ? 'text-[10px]' : 'text-[10.5px]'} font-bold text-white/90 truncate`}>
            {siguiente
              ? <>Te faltan {faltan.citas > 0 ? `${num(faltan.citas)} citas` : ''}{faltan.citas > 0 && faltan.puntos > 0 ? ' y ' : ''}{faltan.puntos > 0 ? `${num(faltan.puntos)} pts` : ''} para <b>{siguiente.nombre}</b></>
              : '¡Llegaste a lo más alto de VISARKA!'}
          </p>
        </div>
        {/* Cinta de logros */}
        {!compacto && <div className="relative mt-2 bg-black/15 py-1.5 overflow-hidden">
          <div className="vk-nivel-cinta flex gap-1.5 w-max">
            {fila.map(({ l, m, i, ok }, k) => {
              const Icono = ICONOS[l.icono] || Medal;
              return (
                <span key={k} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${ok ? 'bg-white text-slate-900' : 'bg-white/10 text-white/70'}`}>
                  {ok ? <Icono size={10} /> : <Lock size={9} />}
                  {l.dinero ? dineroCorto(convertirMoneda(m, 'USD', moneda, tasas), moneda) : num(m)} {l.titulo.toLowerCase()}
                </span>
              );
            })}
          </div>
        </div>}
      </button>
      {abierto && <ModalNiveles calc={calc} tipo={tipo} moneda={moneda} tasas={tasas} ocultarDinero={ocultarDinero} onCerrar={() => setAbierto(false)} />}
    </>
  );
}

// Al tocar un nivel: sus condiciones y lo que la cuenta ya hizo para lograrlo.
function BarraReq({ titulo, valor, meta, texto }) {
  const hecho = valor >= meta;
  const pct = meta ? Math.min(100, Math.round((valor / meta) * 100)) : 100;
  return (
    <div className="rounded-xl bg-white ring-1 ring-slate-200 px-3 py-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-black text-slate-800 flex items-center gap-1.5">
          <span className={`w-4 h-4 rounded-full flex items-center justify-center ${hecho ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'}`}>{hecho ? <Check size={11} strokeWidth={3} /> : <Lock size={9} />}</span>
          {titulo}
        </span>
        <span className={`font-black tabular-nums ${hecho ? 'text-emerald-600' : 'text-slate-600'}`}>{texto}</span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${hecho ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 to-fuchsia-500'}`} style={{ width: `${Math.max(3, pct)}%` }} /></div>
    </div>
  );
}

function DetalleNivel({ l, calc, ok, actual, moneda, tasas, ocultarDinero }) {
  const m = calc.metricas || {};
  const fin = m.finalizadas || 0;
  const pts = calc.puntos || 0;
  const fuentes = [
    ['✂️', 'Citas finalizadas', fin, Math.round(fin * PUNTOS.finalizadas), `${num(fin)} × ${PUNTOS.finalizadas}`],
    ['💰', 'Facturación', null, Math.round((calc.usd || 0) * PUNTOS.usd), ocultarDinero ? 'US$2 = 1 pt' : `${dineroCorto(convertirMoneda(calc.usd || 0, 'USD', moneda, tasas), moneda)}`],
    ['📱', 'Reservas en línea', m.enLinea || 0, Math.round((m.enLinea || 0) * PUNTOS.enLinea), `${num(m.enLinea)} × ${PUNTOS.enLinea}`],
    ['🛵', 'Domicilios agendados', m.domAg || 0, Math.round((m.domAg || 0) * PUNTOS.domAg), `${num(m.domAg)} × ${PUNTOS.domAg}`],
    ['🏁', 'Domicilios finalizados', m.domFin || 0, Math.round((m.domFin || 0) * PUNTOS.domFin), `${num(m.domFin)} × ${PUNTOS.domFin}`],
  ];
  const faltaCitas = Math.max(0, l.citas - fin);
  const faltaPts = Math.max(0, l.min - pts);
  return (
    <div className="vk-aparecer border-t border-slate-100 bg-gradient-to-b from-slate-50 to-white px-3 pb-3 pt-2.5 space-y-2">
      <p className={`text-[11px] font-black uppercase tracking-wider ${ok ? 'text-emerald-600' : 'text-indigo-600'}`}>
        {l.n === 0 ? 'Lo lograste al crear tu cuenta' : actual ? 'Estás en este nivel: lo que ya hiciste' : ok ? 'Nivel superado: lo que ya hiciste' : 'Condiciones para lograrlo'}
      </p>
      {l.n > 0 && (
        <>
          <BarraReq titulo="Citas finalizadas" valor={fin} meta={l.citas} texto={`${num(Math.min(fin, l.citas))} / ${num(l.citas)}`} />
          <BarraReq titulo="Puntos VISARKA" valor={pts} meta={l.min} texto={`${num(Math.min(pts, l.min))} / ${num(l.min)}`} />
          {!ok && (
            <p className="rounded-xl bg-indigo-50 ring-1 ring-indigo-100 px-3 py-2 text-[11.5px] font-bold text-indigo-800">
              Te faltan {[faltaCitas ? `${num(faltaCitas)} cita${faltaCitas === 1 ? '' : 's'} finalizada${faltaCitas === 1 ? '' : 's'}` : null, faltaPts ? `${num(faltaPts)} puntos` : null].filter(Boolean).join(' y ')}.
              {faltaPts > 0 && <span className="block font-semibold text-indigo-700/80 mt-0.5">Equivale a unos {num(Math.ceil(faltaPts / PUNTOS.domFin))} domicilios finalizados o {num(Math.ceil(faltaPts / PUNTOS.enLinea))} reservas en línea.</span>}
            </p>
          )}
          <p className="text-[10.5px] font-black uppercase tracking-wider text-slate-400 pt-1">De dónde salen tus {num(pts)} puntos</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {fuentes.map(([ic, t, , p, det]) => (
              <li key={t} className="flex items-center gap-2 rounded-xl bg-white ring-1 ring-slate-100 px-2.5 py-1.5 text-[11.5px]">
                <span aria-hidden>{ic}</span>
                <span className="flex-1 min-w-0"><span className="block font-bold text-slate-700 truncate">{t}</span><span className="block text-[10px] text-slate-400 truncate">{det}</span></span>
                <span className="font-black text-slate-900 tabular-nums">+{num(p)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ───────── Ventana: todos los niveles y logros ─────────
function ModalNiveles({ calc, tipo, moneda, tasas, onCerrar, ocultarDinero = false }) {
  const { nivel, logros, puntos, progreso, siguiente } = calc;
  const lista = nivelesDe(tipo);
  const [detalle, setDetalle] = useState(null);
  useEffect(() => {
    const t = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', t);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', t); document.body.style.overflow = prev; };
  }, [onCerrar]);
  const valor = (l, v) => (l.dinero ? dineroCorto(convertirMoneda(v, 'USD', moneda, tasas), moneda) : num(v));
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Niveles y logros">
      <button type="button" aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm cursor-default" />
      <div className="vk-aparecer relative w-full sm:max-w-2xl max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
        <div className={`relative shrink-0 bg-gradient-to-br ${nivel.degradado} vk-nivel-aurora text-white px-5 pt-5 pb-4 overflow-hidden`}>
          <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion absolute right-1 top-1 z-30 w-14 h-14 flex items-center justify-center cursor-pointer touch-manipulation"><span className="w-10 h-10 rounded-full bg-white/25 hover:bg-white/35 flex items-center justify-center"><X size={20} strokeWidth={2.5} /></span></button>
          <div className="relative flex items-center gap-4">
            <span className="vk-nivel-pop"><Medalla nivel={nivel} tam={76} /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/80">Nivel {nivel.n} de {lista.length - 1}</p>
              <p className="text-2xl font-black leading-tight">{nivel.nombre}</p>
              <p className="text-xs text-white/90">{nivel.lema}</p>
              <p className="mt-1 text-xs font-black inline-flex items-center gap-1 bg-white/20 rounded-full px-2 py-0.5"><Zap size={12} /> {num(puntos)} puntos</p>
            </div>
          </div>
          {siguiente && (
            <div className="relative mt-3">
              <div className="flex justify-between text-[10px] font-bold text-white/85"><span>{nivel.nombre}</span><span>{siguiente.nombre}</span></div>
              <div className="mt-1 h-2.5 rounded-full bg-black/20 overflow-hidden"><div className="h-full rounded-full bg-white transition-[width] duration-1000" style={{ width: `${Math.max(4, progreso)}%` }} /></div>
            </div>
          )}
        </div>

        <div className="overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
          <section>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1"><Sparkles size={12} /> Tus logros</h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {logros.map((l, k) => {
                const Icono = ICONOS[l.icono] || Medal;
                return (
                  <div key={l.id} className="vk-aparecer rounded-2xl ring-1 ring-slate-200 p-3 bg-gradient-to-br from-white to-slate-50" style={{ animationDelay: `${k * 60}ms` }}>
                    <div className="flex items-center gap-2.5">
                      <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${l.color} text-white flex items-center justify-center shadow-md shrink-0`}><Icono size={18} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black text-slate-900 truncate">{l.titulo}</p>
                        <p className="text-[11px] text-slate-500">{l.dinero && ocultarDinero ? '' : `${valor(l, l.valor)} · `}{l.hechos ? NOMBRE_META[l.hechos - 1] : 'Sin empezar'}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex gap-1">
                      {l.metas.map((m, i) => (
                        <span key={i} title={`${NOMBRE_META[i]}: ${valor(l, m)}`} className={`flex-1 h-1.5 rounded-full ${i < l.hechos ? `bg-gradient-to-r ${l.color}` : 'bg-slate-200'}`} />
                      ))}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {l.metas.map((m, i) => (
                        <span key={i} className={`text-[9.5px] font-extrabold rounded-full px-1.5 py-0.5 inline-flex items-center gap-0.5 ${i < l.hechos ? 'bg-emerald-50 text-emerald-700' : i === l.hechos ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-slate-100 text-slate-400'}`}>
                          {i < l.hechos ? <Check size={9} /> : i === l.hechos ? <Zap size={9} /> : <Lock size={8} />} {valor(l, m)}
                        </span>
                      ))}
                    </div>
                    {l.prox && <p className="mt-1 text-[10.5px] font-bold text-slate-500">Próxima meta: {valor(l, l.prox)} ({NOMBRE_META[l.hechos]})</p>}
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1"><Trophy size={12} /> Todos los niveles</h3>
            <ol className="relative space-y-2">
              {lista.map((l) => {
                const Icono = ICONOS[l.icono] || Medal;
                const ok = l.n <= nivel.n; const actual = l.n === nivel.n;
                const abierto = detalle === l.n;
                return (
                  <li key={l.id} className={`relative rounded-2xl ring-1 overflow-hidden ${actual ? 'ring-2 ring-offset-1' : ''} ${ok ? 'bg-white ring-slate-200' : 'bg-slate-50 ring-slate-100'}`} style={actual ? { '--tw-ring-color': l.brillo } : undefined}>
                  <button type="button" onClick={() => setDetalle(abierto ? null : l.n)} aria-expanded={abierto}
                    className="w-full flex items-center gap-3 p-2.5 text-left cursor-pointer">
                    <span className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${ok ? `bg-gradient-to-br ${l.degradado} text-white shadow-md` : 'bg-slate-200 text-slate-400'}`}>
                      {ok ? <Icono size={20} /> : <Lock size={16} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-black ${ok ? 'text-slate-900' : 'text-slate-500'}`}>Nivel {l.n} · {l.nombre} {actual && <span className="ml-1 text-[10px] font-black text-white rounded-full px-1.5 py-0.5 bg-gradient-to-r from-fuchsia-500 to-orange-400">Estás aquí</span>}</p>
                      <p className="text-[11px] text-slate-500">{l.lema}</p>
                      <p className="text-[10.5px] font-bold text-slate-600 mt-0.5">{l.n === 0 ? 'Al crear tu cuenta' : `${num(l.citas)} citas finalizadas · ${num(l.min)} puntos`}</p>
                    </div>
                    <InsigniaNivel nivel={l.n} />
                    {ok && !actual && <Check size={16} className="text-emerald-500 shrink-0" />}
                    <ChevronRight size={16} className={`text-slate-400 shrink-0 transition-transform ${abierto ? 'rotate-90' : ''}`} />
                  </button>
                  {abierto && <DetalleNivel l={l} calc={calc} ok={ok} actual={actual} moneda={moneda} tasas={tasas} ocultarDinero={ocultarDinero} />}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-indigo-50 via-fuchsia-50 to-amber-50 ring-1 ring-indigo-100 p-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-1"><Zap size={12} /> Cómo sumar puntos</h3>
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] font-bold text-slate-700">
              <li className="bg-white/80 rounded-xl px-2 py-1.5">✂️ Cita finalizada: <b>+{PUNTOS.finalizadas}</b></li>
              <li className="bg-white/80 rounded-xl px-2 py-1.5">💰 Cada US$2 facturados: <b>+1</b></li>
              <li className="bg-white/80 rounded-xl px-2 py-1.5">📱 Reserva en línea: <b>+{PUNTOS.enLinea}</b></li>
              <li className="bg-white/80 rounded-xl px-2 py-1.5">🛵 Domicilio agendado: <b>+{PUNTOS.domAg}</b></li>
              <li className="bg-white/80 rounded-xl px-2 py-1.5">🏁 Domicilio finalizado: <b>+{PUNTOS.domFin}</b></li>
              <li className="bg-white/80 rounded-xl px-2 py-1.5">🏅 Tu insignia sale en tu perfil</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

// Celebración + ventana de logros al subir de nivel (va en el panel, sobre cualquier pestaña).
export function CapaNivel({ estado, tipo, moneda }) {
  const [ver, setVer] = useState(false);
  if (!estado?.calc) return null;
  return (
    <>
      {estado.celebrar && <CelebracionNivel nivel={estado.celebrar} onCerrar={estado.cerrarCelebracion} onVer={() => { estado.cerrarCelebracion(); setVer(true); }} />}
      {ver && <ModalNiveles calc={estado.calc} tipo={tipo} moneda={moneda} tasas={estado.tasas} onCerrar={() => setVer(false)} />}
    </>
  );
}

// ───────── Celebración al subir de nivel ─────────
const CHISPAS = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2;
  return { dx: `${Math.cos(a) * 130}px`, dy: `${Math.sin(a) * 130}px`, c: ['#f472b6', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399'][i % 5], d: (i % 6) * 60 };
});
function CelebracionNivel({ nivel, onCerrar, onVer }) {
  const cerrado = useRef(false);
  const cerrar = () => { if (cerrado.current) return; cerrado.current = true; onCerrar?.(); };
  useEffect(() => {
    const t = (e) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', t);
    return () => window.removeEventListener('keydown', t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-5" role="dialog" aria-modal="true" aria-label={`Subiste a ${nivel.nombre}`}>
      <button type="button" aria-label="Cerrar" onClick={cerrar} className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default" />
      <div className="vk-aparecer relative w-full max-w-sm rounded-3xl bg-white overflow-hidden text-center shadow-2xl">
        <div className={`relative bg-gradient-to-br ${nivel.degradado} vk-nivel-aurora pt-8 pb-6 overflow-hidden`}>
          <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
          <div className="relative mx-auto w-fit">
            {CHISPAS.map((p, i) => (
              <span key={i} aria-hidden className="vk-nivel-chispa absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full"
                style={{ background: p.c, '--dx': p.dx, '--dy': p.dy, animationDelay: `${300 + p.d}ms` }} />
            ))}
            <span className="vk-nivel-pop inline-block"><Medalla nivel={nivel} tam={110} /></span>
          </div>
          <p className="relative mt-3 text-[11px] font-black uppercase tracking-[0.25em] text-white/85">¡Subiste de nivel!</p>
          <p className="relative text-3xl font-black text-white drop-shadow">{nivel.nombre}</p>
        </div>
        <div className="p-5">
          <p className="text-sm text-slate-600">{nivel.lema}. Tu nueva insignia ya aparece en tu perfil para que tus clientes la vean.</p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={cerrar} className="vk-presion flex-1 h-11 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer">Cerrar</button>
            <button type="button" onClick={() => { cerrado.current = true; onVer?.(); }} className={`vk-presion flex-[1.4] h-11 rounded-xl bg-gradient-to-r ${nivel.degradado} text-white text-sm font-black cursor-pointer shadow-lg`}>Ver mis logros</button>
          </div>
        </div>
      </div>
    </div>
  );
}
