// Ascenso en el ranking: detecta cuándo el profesional sube de puesto y lo muestra con una animación.
// El último puesto visto y el último ascenso quedan en su perfil, así se ven en cualquier dispositivo
// y el profesional puede repetir la animación cuando quiera.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, animate } from 'framer-motion';
import { doc, updateDoc } from 'firebase/firestore';
import { Crown, TrendingUp, X, Sparkles, Target } from 'lucide-react';
import { db } from '../../components/firebase';
import { filtrarRanking } from '../../components/rankingFacturacion';
import { paisDe } from '../../components/ubicacion/moneda';

const ALCANCES = ['ciudad', 'pais'];
const MAX_RIVALES = 3;

const persona = (f) => (f ? { id: f.id, nombre: f.nombre || 'Profesional', foto: f.foto || '' } : null);

// Último puesto visto en este equipo: se guarda al instante, aunque guardar en el perfil falle
// (sin conexión, cuota de la base agotada, perfil que no se refresca). Sin esto, cada vez que el
// ranking se recalcula el ascenso se vuelve a detectar y la animación sale una y otra vez.
const claveLocal = (uid) => `vk-ranking-puestos-${uid}`;
const leerLocal = (uid) => { try { return JSON.parse(localStorage.getItem(claveLocal(uid)) || 'null') || null; } catch { return null; } };
const guardarLocal = (uid, p) => { try { localStorage.setItem(claveLocal(uid), JSON.stringify(p)); } catch { /* almacenamiento lleno o bloqueado */ } };

// Compara el puesto actual con el guardado y, si subió, devuelve el ascenso para mostrarlo una sola vez.
export function useAscensoRanking({ uid, perfil, rankingTodo }) {
  const [mostrar, setMostrar] = useState(null);
  const conocidos = useRef(null); // últimos puestos conocidos (memoria + este equipo + perfil)
  const ultimoEscrito = useRef('');
  // Solo con el ranking confirmado por el servidor: la copia del teléfono puede traer pocos
  // profesionales y hacer creer que subió (por ejemplo, al #1) sin ser cierto.
  const listo = !rankingTodo?.cargando && rankingTodo?.delServidor === true && Boolean(perfil) && Boolean(uid);

  const puestos = useMemo(() => {
    if (!listo) return null;
    const r = {};
    ALCANCES.forEach((alcance) => {
      const { filas } = filtrarRanking(rankingTodo, { alcance, pais: perfil.pais, ciudad: perfil.ciudad });
      const i = filas.findIndex((f) => f.id === uid);
      r[alcance] = { filas, puesto: i >= 0 ? i + 1 : null };
    });
    return r;
  }, [listo, rankingTodo, perfil, uid]);

  useEffect(() => {
    if (!puestos) return;
    if (!conocidos.current) conocidos.current = { ...(perfil.rankingPuestos || {}), ...(leerLocal(uid) || {}) };
    const guardados = conocidos.current;
    const nuevos = { ...guardados };
    let ascenso = null;
    let cambio = false;
    ALCANCES.forEach((alcance) => {
      const { filas, puesto } = puestos[alcance];
      if (!puesto) return;
      const antes = Number(guardados[alcance]) || 0;
      if (antes === puesto) return;
      nuevos[alcance] = puesto;
      cambio = true;
      if (antes && puesto < antes && !ascenso) {
        const yo = filas[puesto - 1];
        ascenso = {
          alcance,
          lugar: alcance === 'ciudad' ? (perfil.ciudad || 'tu ciudad') : paisDe(perfil.pais).id || 'tu país',
          de: antes,
          a: puesto,
          superados: antes - puesto,
          yo: persona(yo),
          rivales: filas.slice(puesto, puesto + Math.min(MAX_RIVALES, antes - puesto)).map(persona),
          siguiente: persona(filas[puesto - 2]),
          fecha: new Date().toISOString(),
        };
      }
    });
    if (!cambio) return;
    // Se marca como visto antes de mostrarlo: no vuelve a salir aunque el perfil no se actualice.
    conocidos.current = nuevos;
    guardarLocal(uid, nuevos);
    const firma = JSON.stringify(nuevos);
    if (ultimoEscrito.current !== firma) {
      ultimoEscrito.current = firma;
      const datos = { rankingPuestos: nuevos };
      if (ascenso) datos.rankingAscenso = ascenso;
      updateDoc(doc(db, 'profesionales', uid), datos).catch((e) => console.error('Ranking: no se pudo guardar el puesto', e));
    }
    if (ascenso) setMostrar((actual) => actual || ascenso);
  }, [puestos]); // eslint-disable-line react-hooks/exhaustive-deps

  // El último ascenso solo se ofrece si sigue siendo cierto: hoy está en ese puesto o más arriba.
  const guardado = perfil?.rankingAscenso || null;
  const actual = guardado && puestos?.[guardado.alcance]?.puesto;
  const ultimo = guardado && actual && actual <= guardado.a ? guardado : null;
  const ver = useCallback((a) => setMostrar(a || ultimo), [ultimo]);
  const cerrar = useCallback(() => setMostrar(null), []);
  return { ascenso: mostrar, ultimo, ver, cerrar };
}

// Chip para repetir el último ascenso.
export function ChipUltimoAscenso({ ascenso, onVer }) {
  if (!ascenso) return null;
  return (
    <button type="button" onClick={onVer}
      className="vk-presion asc-chip relative overflow-hidden inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-[11px] font-black pl-2 pr-2.5 py-1 shadow-md shadow-emerald-500/30 cursor-pointer shrink-0">
      <TrendingUp size={12} strokeWidth={3} /> Subiste al #{ascenso.a}
    </button>
  );
}

const iniciales = (n = '') => n.split(' ').filter(Boolean).slice(0, 2).map((t) => t[0]).join('').toUpperCase() || 'P';

function Avatar({ p, grande }) {
  const t = grande ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm';
  return (
    <span className={`${t} rounded-2xl overflow-hidden shrink-0 grid place-items-center font-black ${grande ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-white ring-2 ring-white' : 'bg-slate-700 text-slate-200'}`}>
      {p?.foto ? <img src={p.foto} alt="" className="w-full h-full object-cover" /> : iniciales(p?.nombre)}
    </span>
  );
}

// Número que cuenta hacia el puesto nuevo.
function PuestoAnimado({ de, a, iniciar }) {
  const [n, setN] = useState(de);
  useEffect(() => {
    if (!iniciar) { setN(de); return undefined; }
    const c = animate(de, a, { duration: 1.4, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [iniciar, de, a]);
  return <>#{n}</>;
}

// Azar fijo por pieza (la misma lluvia en cada render).
const azar = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

const COLORES = ['#38bdf8', '#6366f1', '#22d3ee', '#fbbf24', '#34d399', '#f472b6', '#ffffff'];

function Confeti() {
  const piezas = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    i,
    x: azar(i, 1) * 100,
    d: 1.6 + azar(i, 2) * 1.6,
    r: azar(i, 3) * 720 - 360,
    w: 5 + azar(i, 4) * 6,
    c: COLORES[i % COLORES.length],
    delay: azar(i, 5) * 0.35,
    deriva: (azar(i, 6) - 0.5) * 120,
  })), []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {piezas.map((p) => (
        <motion.span key={p.i} className="absolute top-0 rounded-[2px]"
          style={{ left: `${p.x}%`, width: p.w, height: p.w * 1.6, background: p.c }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '105vh', x: p.deriva, rotate: p.r, opacity: [1, 1, 0.9, 0] }}
          transition={{ duration: p.d, delay: p.delay, ease: 'easeIn' }} />
      ))}
    </div>
  );
}

const ALTO = 64; // alto de cada fila del podio animado
const ESPACIO = 10;

// Animación: el profesional parte de su puesto, ve a quién tiene arriba y lo sobrepasa.
export function AnimacionAscenso({ datos, onCerrar }) {
  const [fase, setFase] = useState(0); // 0 = punto de partida · 1 = sube · 2 = celebración
  // El cierre se guarda en una ref: si el panel se vuelve a pintar, la animación no se reinicia.
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;
  useEffect(() => {
    const t1 = setTimeout(() => setFase(1), 1700);
    const t2 = setTimeout(() => setFase(2), 3300);
    const esc = (e) => { if (e.key === 'Escape') cerrarRef.current(); };
    window.addEventListener('keydown', esc);
    return () => { clearTimeout(t1); clearTimeout(t2); window.removeEventListener('keydown', esc); };
  }, []);

  const rivales = (datos.rivales || []).filter(Boolean);
  const k = rivales.length;
  const paso = ALTO + ESPACIO;
  // El que estaba justo arriba (si saltó más de los que caben, no se nombra).
  const arriba = datos.superados <= k ? rivales[k - 1] : null;
  const esPrimero = datos.a === 1;
  const saltoOculto = datos.superados - k; // superados que no caben en la animación

  return createPortal(
    <motion.div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && fase === 2) onCerrar(); }}
      role="dialog" aria-modal="true" aria-label={`Subiste al puesto ${datos.a} del ranking`}>
      <motion.div className="relative w-full max-w-sm overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#0b1437] via-[#0f1d5c] to-[#0a2a4a] ring-1 ring-white/15 shadow-[0_40px_120px_-20px_rgba(56,189,248,.55)] text-white"
        initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 22 }}>
        {/* Luces de fondo */}
        <motion.div className="absolute -top-24 -left-20 w-64 h-64 rounded-full bg-sky-500/30 blur-3xl"
          animate={{ x: [0, 40, 0], y: [0, 20, 0] }} transition={{ duration: 6, repeat: Infinity }} />
        <motion.div className="absolute -bottom-24 -right-16 w-64 h-64 rounded-full bg-indigo-500/30 blur-3xl"
          animate={{ x: [0, -30, 0], y: [0, -25, 0] }} transition={{ duration: 7, repeat: Infinity }} />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:28px_28px]" />

        <button type="button" onClick={onCerrar} aria-label="Cerrar"
          className="absolute right-3.5 top-3.5 z-20 w-9 h-9 rounded-full bg-white/10 ring-1 ring-white/20 grid place-items-center cursor-pointer hover:bg-white/20">
          <X size={16} />
        </button>

        <div className="relative px-5 pt-6 pb-5">
          <p className="text-[10px] font-black tracking-[0.25em] text-sky-300 flex items-center gap-1.5">
            <Sparkles size={13} /> RANKING VISARKA · {String(datos.lugar || '').toUpperCase()}
          </p>
          <AnimatePresence mode="wait">
            <motion.h2 key={fase < 2 ? 'a' : 'b'} className="mt-1.5 text-[22px] font-black leading-tight"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              {fase === 0 && <>Estás en el puesto <span className="text-sky-300">#{datos.de}</span></>}
              {fase === 1 && <>¡Vas por {arriba ? arriba.nombre.split(' ')[0] : 'el siguiente'}!</>}
              {fase === 2 && (esPrimero ? <>¡Eres el <span className="bg-gradient-to-r from-amber-200 to-amber-400 bg-clip-text text-transparent">#1</span> de {datos.lugar}!</>
                : <>¡Subiste al puesto <span className="bg-gradient-to-r from-cyan-200 to-sky-400 bg-clip-text text-transparent">#{datos.a}</span>!</>)}
            </motion.h2>
          </AnimatePresence>
          <p className="text-[12px] text-sky-100/70 mt-0.5 min-h-[18px]">
            {fase === 0 && (arriba ? <>Arriba de ti está <b className="text-white">{arriba.nombre}</b></> : <>Tienes a <b className="text-white">{datos.superados} profesionales</b> por delante</>)}
            {fase === 1 && 'Subiendo…'}
            {fase === 2 && (datos.superados === 1 && arriba ? <>Superaste a <b className="text-white">{arriba.nombre}</b></> : <>Superaste a <b className="text-white">{datos.superados} profesionales</b></>)}
          </p>

          {/* Podio animado */}
          <div className="relative mt-4" style={{ height: (k + 1) * paso - ESPACIO }}>
            {rivales.map((r, i) => (
              <motion.div key={r.id || i} className="absolute inset-x-0 flex items-center gap-3 rounded-2xl bg-white/[0.07] ring-1 ring-white/10 px-3"
                style={{ height: ALTO }}
                initial={{ y: i * paso }}
                animate={{ y: fase >= 1 ? (i + 1) * paso : i * paso, opacity: fase >= 1 ? 0.55 : 1, scale: fase >= 1 ? 0.97 : 1 }}
                transition={{ type: 'spring', stiffness: 120, damping: 18, delay: fase >= 1 ? 0.25 + i * 0.08 : 0 }}>
                <span className="w-10 text-center text-[15px] font-black text-slate-300 tabular-nums">#{fase >= 1 ? datos.a + i + 1 : datos.a + i}</span>
                <Avatar p={r} />
                <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-slate-200">{r.nombre}</span>
                {fase >= 1 && <motion.span initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6 + i * 0.1 }} className="text-[11px] font-black text-rose-300">▼</motion.span>}
              </motion.div>
            ))}

            {saltoOculto > 0 && fase === 0 && (
              <motion.div className="absolute inset-x-0 text-center text-[10px] font-bold text-sky-200/60" style={{ top: k * paso - ESPACIO - 2 }}
                exit={{ opacity: 0 }}>· · · {saltoOculto} más · · ·</motion.div>
            )}

            {/* Tu tarjeta */}
            <motion.div className="absolute inset-x-0 z-10" style={{ height: ALTO }}
              initial={{ y: k * paso }}
              animate={{ y: fase >= 1 ? 0 : k * paso, scale: fase === 1 ? 1.05 : 1 }}
              transition={{ type: 'spring', stiffness: 90, damping: 14, delay: fase >= 1 ? 0.15 : 0 }}>
              {/* Estela de luz al subir */}
              <motion.div className="absolute left-6 right-6 top-full rounded-b-full bg-gradient-to-b from-cyan-300/60 to-transparent blur-md"
                initial={{ height: 0, opacity: 0 }}
                animate={fase === 1 ? { height: [0, k * paso, 0], opacity: [0, 1, 0] } : { height: 0, opacity: 0 }}
                transition={{ duration: 1.3, ease: 'easeOut' }} />
              <div className="asc-yo relative h-full flex items-center gap-3 rounded-2xl px-3 bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 ring-2 ring-cyan-300/80 shadow-[0_0_40px_rgba(34,211,238,.55)] overflow-hidden">
                <span className="w-10 text-center text-[19px] font-black tabular-nums"><PuestoAnimado de={datos.de} a={datos.a} iniciar={fase >= 1} /></span>
                <Avatar p={datos.yo} grande />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-black">{datos.yo?.nombre || 'Tú'}</span>
                  <span className="block text-[10px] font-extrabold tracking-widest text-cyan-100">TÚ</span>
                </span>
                {fase === 2 && (
                  <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}
                    className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-white text-emerald-600 text-[11px] font-black px-2 py-0.5">
                    {esPrimero ? <Crown size={12} /> : <TrendingUp size={12} strokeWidth={3} />} +{datos.superados}
                  </motion.span>
                )}
              </div>
            </motion.div>
          </div>

          {/* Cierre */}
          <AnimatePresence>
            {fase === 2 && (
              <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-5 space-y-2.5">
                {datos.siguiente && !esPrimero ? (
                  <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.07] ring-1 ring-white/10 px-3 py-2.5">
                    <span className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 grid place-items-center shrink-0"><Target size={16} /></span>
                    <span className="min-w-0 text-[12px] text-sky-100/80">Tu próximo objetivo: <b className="text-white">#{datos.a - 1} {datos.siguiente.nombre}</b></span>
                  </div>
                ) : esPrimero ? (
                  <div className="flex items-center gap-2.5 rounded-2xl bg-amber-400/15 ring-1 ring-amber-300/40 px-3 py-2.5 text-[12px] text-amber-100">
                    <Crown size={16} className="text-amber-300 shrink-0" /> Estás en lo más alto. ¡Defiende tu corona!
                  </div>
                ) : null}
                <button type="button" onClick={onCerrar}
                  className="vk-presion w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 font-black py-3 text-sm shadow-lg shadow-cyan-500/30 cursor-pointer">
                  ¡Vamos por más!
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {fase === 2 && <Confeti />}
      </motion.div>
      <style>{`
        .asc-yo::after { content: ''; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.45) 50%, transparent 70%); transform: translateX(-120%); animation: asc-brillo 2.2s ease-in-out infinite; }
        @keyframes asc-brillo { 60%, 100% { transform: translateX(120%); } }
        .asc-chip::after { content: ''; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.5) 50%, transparent 65%); transform: translateX(-120%); animation: asc-brillo 3s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .asc-yo::after, .asc-chip::after { animation: none; } }
      `}</style>
    </motion.div>,
    document.body,
  );
}
