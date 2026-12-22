// Oficina Socios: tablero del jefe de operaciones para la primera meta de VISARKA
// (1000 usuarios entre todos los países): crecimiento, ritmo y proyección.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { Activity, CandlestickChart, CalendarClock, CheckCircle2, Flag, Gift, Globe2, Loader2, Rocket, Scissors, ShieldCheck, Store, Target, TrendingUp, Users } from 'lucide-react';
import { auth, db } from '../components/firebase';
import { paisDe } from '../components/ubicacion/moneda';
import { COL_EMBAJADORES, META_USUARIOS } from './equipoVisarka';
import { PanelEmbajadoresJefe } from './GestionEmbajadores';

const DIA = 86400000;
const aFecha = (x = {}) => {
  const v = x.fechaRegistro || x.createdAt || x.creadoEn || x.fechaCreacion || x.aprobadoEn;
  if (!v) return null;
  const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fechaCorta = (d) => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
const num = (n) => Math.round(n).toLocaleString('es-CO');

const HITOS = [
  { n: 100, titulo: 'Primeros 100', texto: 'Validar el producto con barberías y profesionales fundadores.' },
  { n: 250, titulo: '250 · Tracción local', texto: 'Ciudades piloto activas y embajadores en cada una.' },
  { n: 500, titulo: '500 · Expansión', texto: 'Colombia, Venezuela, México y Estados Unidos con presencia.' },
  { n: 1000, titulo: '1000 · Meta 1', texto: 'Primera meta de VISARKA: 1000 usuarios entre todos los países.' },
];
const PLAN = [
  ['Embajadores', 'Cada embajador invita con su código corto y activa 1 año gratis a quien se registre.', Gift],
  ['Referidos', 'Profesionales y establecimientos ganan el 10 % de cada membresía que paguen sus referidos.', Users],
  ['QR en cada local', 'El QR fijo de reservas lleva a los clientes del local a crear su cuenta.', Store],
  ['1 año gratis sin solicitudes', 'Jefes y embajadores lo activan al momento a profesionales y establecimientos.', Rocket],
];

function useCol(nombre) {
  const [lista, setLista] = useState(null);
  useEffect(() => onSnapshot(collection(db, nombre), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([])), [nombre]);
  return lista;
}

const MesaOro = lazy(() => import('../admin/oro/MesaOro'));
const VisitasJefe = lazy(() => import('./VisitasJefe'));

// Pestañas: la meta de usuarios, las visitas de verificación y la Mesa de Oro.
export default function OficinaSocios() {
  const [pestana, setPestana] = useState(() => { const o = new URLSearchParams(window.location.search).get('oficina'); return ['oro', 'visitas'].includes(o) ? o : 'meta'; });
  const cambiar = (p) => {
    setPestana(p);
    const url = new URL(window.location.href);
    if (p !== 'meta') url.searchParams.set('oficina', p); else url.searchParams.delete('oficina');
    window.history.replaceState(null, '', url);
  };
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Oficina Socios" className="inline-flex max-w-full overflow-x-auto p-1 rounded-2xl bg-slate-100 ring-1 ring-slate-200/70">
        {[['meta', 'Meta 1', Target], ['visitas', 'Visitas', ShieldCheck], ['oro', 'Mesa de Oro', CandlestickChart]].map(([id, txt, Icono]) => (
          <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => cambiar(id)}
            className={`vk-presion h-9 px-3.5 rounded-xl text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${pestana === id ? (id === 'oro' ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 shadow' : 'bg-white text-slate-900 shadow') : 'text-slate-500'}`}>
            <Icono size={15} /> {txt}
          </button>
        ))}
      </div>
      <div key={pestana} className="vk-aparecer">
        {pestana === 'oro' && <Suspense fallback={<div className="vk-esqueleto h-96 rounded-3xl" />}><MesaOro /></Suspense>}
        {pestana === 'visitas' && <Suspense fallback={<div className="vk-esqueleto h-64 rounded-3xl" />}><VisitasJefe /></Suspense>}
        {pestana === 'meta' && <MetaSocios />}
      </div>
    </div>
  );
}

function MetaSocios() {
  const profesionales = useCol('profesionales');
  const establecimientos = useCol('establecimientos');
  const clientes = useCol('clientes');
  const embajadores = useCol(COL_EMBAJADORES);
  const [rango, setRango] = useState('30');
  const [aviso, setAviso] = useState('');
  const avisoT = useRef(null);
  const mostrarAviso = (t) => { clearTimeout(avisoT.current); setAviso(t); avisoT.current = setTimeout(() => setAviso(''), 2600); };

  const datos = useMemo(() => {
    if (!profesionales || !establecimientos || !clientes) return null;
    // Un usuario = una cuenta (uid), aunque tenga varios paneles.
    const usuarios = new Map();
    const sumar = (lista, tipo) => lista.forEach((x) => {
      const id = x.uid || x.id;
      const f = aFecha(x);
      const u = usuarios.get(id) || { id, fecha: f, pais: '', tipos: new Set() };
      if (f && (!u.fecha || f < u.fecha)) u.fecha = f;
      if (!u.pais && x.pais) u.pais = x.pais;
      u.tipos.add(tipo);
      usuarios.set(id, u);
    });
    sumar(establecimientos.filter((e) => !e.duenoId || e.duenoId === e.id), 'establecimiento');
    sumar(profesionales, 'profesional');
    sumar(clientes, 'cliente');
    const todos = [...usuarios.values()];
    const total = todos.length;

    // Serie diaria desde el primer registro.
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const conFecha = todos.filter((u) => u.fecha);
    const primero = conFecha.reduce((m, u) => (u.fecha < m ? u.fecha : m), hoy);
    const inicio = new Date(primero); inicio.setHours(0, 0, 0, 0);
    const sinFecha = total - conFecha.length;
    const porDia = {};
    conFecha.forEach((u) => { const k = iso(u.fecha); porDia[k] = (porDia[k] || 0) + 1; });
    const serie = [];
    let acum = sinFecha;
    for (let t = inicio.getTime(); t <= hoy.getTime(); t += DIA) {
      const d = new Date(t); const k = iso(d);
      const nuevos = porDia[k] || 0; acum += nuevos;
      serie.push({ d, k, nuevos, acum });
    }

    // Ritmo: promedio diario de los últimos 30 días (o desde el inicio si es menos).
    const ventana = serie.slice(-30);
    const ritmo = ventana.reduce((t, x) => t + x.nuevos, 0) / Math.max(ventana.length, 1);
    const ant = serie.slice(-60, -30);
    const ritmoAnt = ant.length ? ant.reduce((t, x) => t + x.nuevos, 0) / ant.length : 0;
    const faltan = Math.max(META_USUARIOS - total, 0);
    const diasMeta = faltan === 0 ? 0 : ritmo > 0 ? Math.ceil(faltan / ritmo) : null;
    const fechaMeta = diasMeta != null ? new Date(hoy.getTime() + diasMeta * DIA) : null;
    const semana = serie.slice(-7).reduce((t, x) => t + x.nuevos, 0);
    const hoyN = serie.at(-1)?.nuevos || 0;

    const tipos = {
      profesional: todos.filter((u) => u.tipos.has('profesional')).length,
      establecimiento: todos.filter((u) => u.tipos.has('establecimiento')).length,
      cliente: todos.filter((u) => u.tipos.has('cliente') && u.tipos.size === 1).length,
    };
    const paises = {};
    todos.forEach((u) => { const p = u.pais ? paisDe(u.pais).id : 'Sin país'; paises[p] = (paises[p] || 0) + 1; });
    const listaPaises = Object.entries(paises).sort((a, b) => b[1] - a[1]);

    // Registros por embajador.
    const porEmb = {};
    [...profesionales, ...establecimientos].forEach((x) => { if (x.embajadorId) porEmb[x.embajadorId] = (porEmb[x.embajadorId] || 0) + 1; });

    return { total, serie, ritmo, ritmoAnt, faltan, diasMeta, fechaMeta, semana, hoyN, tipos, listaPaises, porEmb };
  }, [profesionales, establecimientos, clientes]);

  if (!datos) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-blue-600" /></div>;

  const pct = Math.min(100, (datos.total / META_USUARIOS) * 100);
  const cambioRitmo = datos.ritmoAnt > 0 ? Math.round(((datos.ritmo - datos.ritmoAnt) / datos.ritmoAnt) * 100) : null;
  const vista = rango === 'todo' ? datos.serie : datos.serie.slice(-Number(rango));
  const rankingEmb = (embajadores || []).map((e) => ({ ...e, n: datos.porEmb[e.id] || 0 })).sort((a, b) => b.n - a.n).slice(0, 5);

  return (
    <div className="space-y-4 max-w-5xl">
      {/* Cabecera */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1430] via-[#102a6b] to-[#0e7490] text-white p-5 shadow-xl shadow-blue-900/25">
        <span className="absolute -right-16 -top-16 w-60 h-60 rounded-full bg-cyan-400/20 blur-2xl pointer-events-none" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[0.25em] text-cyan-200 flex items-center gap-1.5"><ShieldCheck size={12} /> OFICINA SOCIOS · META 1</p>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-1">Rumbo a {num(META_USUARIOS)} usuarios</h1>
            <p className="text-sm text-white/75 mt-0.5">Todos los países · profesionales, establecimientos y clientes</p>
          </div>
          <div className="text-right">
            <p className="text-4xl sm:text-5xl font-black tabular-nums leading-none">{num(datos.total)}</p>
            <p className="text-[11px] font-bold text-cyan-200 mt-1">{pct.toFixed(1)}% de la meta</p>
          </div>
        </div>
        <div className="relative mt-4">
          <div className="h-3 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-emerald-300 to-lime-300 transition-[width] duration-1000" style={{ width: `${pct}%` }} />
          </div>
          <div className="relative h-5 mt-1">
            {HITOS.map((h) => (
              <span key={h.n} className={`absolute -translate-x-1/2 text-[10px] font-black tabular-nums ${datos.total >= h.n ? 'text-lime-300' : 'text-white/50'}`} style={{ left: `${Math.min(97, Math.max(3, (h.n / META_USUARIOS) * 100))}%` }}>
                {h.n}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Indicadores */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Indicador Icono={Activity} titulo="Ritmo actual" valor={`${datos.ritmo.toFixed(1)} / día`} detalle={cambioRitmo === null ? 'Promedio 30 días' : `${cambioRitmo >= 0 ? '▲' : '▼'} ${Math.abs(cambioRitmo)}% vs 30 días antes`} tono={cambioRitmo === null || cambioRitmo >= 0 ? 'text-emerald-600' : 'text-rose-600'} />
        <Indicador Icono={CalendarClock} titulo="Llegamos a la meta" valor={datos.faltan === 0 ? '¡Lograda!' : datos.fechaMeta ? fechaCorta(datos.fechaMeta) : 'Sin ritmo aún'} detalle={datos.faltan === 0 ? 'Meta 1 cumplida' : datos.diasMeta != null ? `En ${num(datos.diasMeta)} días a este ritmo` : 'Hacen falta registros recientes'} />
        <Indicador Icono={Target} titulo="Faltan" valor={num(datos.faltan)} detalle={datos.faltan ? `${(datos.faltan / 30).toFixed(1)}/día para lograrlo en 30 días` : 'Vamos por la meta 2'} />
        <Indicador Icono={TrendingUp} titulo="Últimos 7 días" valor={`+${num(datos.semana)}`} detalle={`Hoy +${datos.hoyN}`} />
      </div>

      {/* Gráfico tipo trading */}
      <section className="rounded-3xl bg-[#0a1124] text-white p-4 shadow-lg ring-1 ring-white/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-black tracking-[0.2em] text-slate-400">VSK · USUARIOS</p>
            <p className="text-lg font-black tabular-nums">{num(datos.total)} <span className="text-xs font-bold text-emerald-400">+{num(vista.reduce((t, x) => t + x.nuevos, 0))} en el período</span></p>
          </div>
          <div className="flex bg-white/5 ring-1 ring-white/10 rounded-xl p-0.5">
            {[['7', '7D'], ['30', '30D'], ['90', '90D'], ['todo', 'Todo']].map(([id, t]) => (
              <button key={id} type="button" onClick={() => setRango(id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${rango === id ? 'bg-emerald-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}>{t}</button>
            ))}
          </div>
        </div>
        <GraficoTrading serie={vista} ritmo={datos.ritmo} />
      </section>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Composición */}
        <section className="rounded-3xl bg-white ring-1 ring-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Users size={15} className="text-blue-600" /> Quiénes son</h2>
          <div className="mt-3 space-y-2.5">
            {[['Profesionales', datos.tipos.profesional, Scissors], ['Establecimientos', datos.tipos.establecimiento, Store], ['Solo clientes', datos.tipos.cliente, Users]].map(([t, v, I]) => (
              <Barra key={t} Icono={I} texto={t} valor={v} total={Math.max(datos.total, 1)} />
            ))}
          </div>
        </section>
        {/* Países */}
        <section className="rounded-3xl bg-white ring-1 ring-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Globe2 size={15} className="text-blue-600" /> Por país</h2>
          <div className="mt-3 space-y-2.5">
            {datos.listaPaises.map(([p, v]) => (
              <Barra key={p} bandera={p === 'Sin país' ? '🌐' : paisDe(p).bandera} texto={p} valor={v} total={Math.max(datos.total, 1)} />
            ))}
          </div>
        </section>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Hitos del plan */}
        <section className="rounded-3xl bg-white ring-1 ring-slate-200 p-4 shadow-sm">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Flag size={15} className="text-blue-600" /> Hoja de ruta de la meta 1</h2>
          <ol className="mt-3 relative border-l-2 border-slate-100 ml-2 space-y-3">
            {HITOS.map((h) => {
              const listo = datos.total >= h.n;
              const falta = h.n - datos.total;
              const dias = !listo && datos.ritmo > 0 ? Math.ceil(falta / datos.ritmo) : null;
              return (
                <li key={h.n} className="pl-4 relative">
                  <span className={`absolute -left-[9px] top-0.5 w-4 h-4 rounded-full ring-4 ring-white ${listo ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  <p className="text-sm font-black text-slate-900 flex items-center gap-1.5">{h.titulo} {listo && <CheckCircle2 size={14} className="text-emerald-600" />}</p>
                  <p className="text-[12px] text-slate-500">{h.texto}</p>
                  {!listo && <p className="text-[11px] font-bold text-blue-700 mt-0.5">Faltan {num(falta)}{dias ? ` · ~${num(dias)} días (${fechaCorta(new Date(Date.now() + dias * DIA))})` : ''}</p>}
                </li>
              );
            })}
          </ol>
        </section>
        {/* Estrategia y embajadores */}
        <section className="rounded-3xl bg-white ring-1 ring-slate-200 p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Rocket size={15} className="text-blue-600" /> Cómo lo logramos</h2>
          <ul className="space-y-2">
            {PLAN.map(([t, d, I]) => (
              <li key={t} className="flex gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><I size={15} /></span>
                <span className="min-w-0"><span className="block text-[13px] font-extrabold text-slate-900">{t}</span><span className="block text-[12px] text-slate-500">{d}</span></span>
              </li>
            ))}
          </ul>
          <div className="pt-2 border-t border-slate-100">
            <p className="text-[11px] font-black tracking-wider text-slate-400 uppercase">Top embajadores</p>
            {rankingEmb.length === 0 ? <p className="text-[12px] text-slate-500 mt-1">Aún no hay embajadores nombrados.</p> : (
              <ul className="mt-1.5 space-y-1">
                {rankingEmb.map((e, i) => (
                  <li key={e.id} className="flex items-center gap-2 text-[13px]">
                    <span className="w-5 text-center font-black text-slate-400">{i + 1}</span>
                    <span className="flex-1 font-bold text-slate-800 truncate">{e.nombre}</span>
                    <span className="font-mono text-[11px] text-slate-400">{e.codigo}</span>
                    <span className="font-black text-slate-900 tabular-nums w-8 text-right">{e.n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
      <PanelEmbajadoresJefe uid={auth.currentUser?.uid || ''} onAviso={mostrarAviso} />
      {aviso && <div className="fixed left-1/2 -translate-x-1/2 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[95] rounded-2xl bg-slate-900 text-white text-sm font-bold px-4 py-2.5 shadow-2xl">{aviso}</div>}
      <p className="text-[11px] text-slate-400 text-center">Se cuenta cada cuenta una sola vez aunque tenga varios paneles. Las sucursales no suman como usuarios nuevos.</p>
    </div>
  );
}

function Indicador({ Icono, titulo, valor, detalle, tono = 'text-slate-500' }) {
  return (
    <div className="rounded-2xl bg-white ring-1 ring-slate-200 p-3 shadow-sm">
      <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><Icono size={13} className="text-blue-600" /> {titulo}</p>
      <p className="text-xl font-black text-slate-900 tabular-nums mt-0.5 truncate">{valor}</p>
      <p className={`text-[11px] font-semibold truncate ${tono}`}>{detalle}</p>
    </div>
  );
}

function Barra({ Icono, bandera, texto, valor, total }) {
  const p = (valor / total) * 100;
  return (
    <div>
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-bold text-slate-700 flex items-center gap-1.5">{bandera ? <span>{bandera}</span> : <Icono size={14} className="text-slate-400" />} {texto}</span>
        <span className="font-black text-slate-900 tabular-nums">{num(valor)} <span className="text-[11px] font-bold text-slate-400">{p.toFixed(0)}%</span></span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 mt-1 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" style={{ width: `${p}%` }} /></div>
    </div>
  );
}

// Línea del acumulado con área, proyección punteada al ritmo actual y volumen diario debajo.
function GraficoTrading({ serie, ritmo }) {
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const W = 720; const H = 220; const HV = 56; const PAD = { l: 8, r: 52, t: 12, b: 4 };
  if (!serie.length) return <p className="text-sm text-slate-400 py-10 text-center">Sin registros aún.</p>;
  const proy = Math.max(3, Math.round(serie.length * 0.25));
  const ultimo = serie.at(-1).acum;
  const n = serie.length + proy;
  const maxY = Math.max(ultimo + ritmo * proy, ...serie.map((s) => s.acum), 1) * 1.08;
  const minY = Math.max(0, Math.min(...serie.map((s) => s.acum)) * 0.9);
  const x = (i) => PAD.l + (i / Math.max(n - 1, 1)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - (v - minY) / Math.max(maxY - minY, 1)) * (H - PAD.t - PAD.b);
  const linea = serie.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s.acum).toFixed(1)}`).join(' ');
  const area = `${linea} L${x(serie.length - 1).toFixed(1)},${H} L${x(0).toFixed(1)},${H} Z`;
  const xp = x(n - 1); const yp = y(ultimo + ritmo * proy);
  const maxV = Math.max(...serie.map((s) => s.nuevos), 1);
  const ancho = Math.max(1.5, ((W - PAD.l - PAD.r) / n) - 2);
  const lineasY = [0, 0.25, 0.5, 0.75, 1].map((f) => minY + f * (maxY - minY));

  const mover = (ev) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (n - 1));
    setHover(i >= 0 && i < serie.length ? i : null);
  };
  const h = hover != null ? serie[hover] : null;

  return (
    <div className="mt-3 relative select-none">
      <svg ref={ref} viewBox={`0 0 ${W} ${H + HV + 8}`} className="w-full h-auto" onPointerMove={mover} onPointerLeave={() => setHover(null)} role="img" aria-label={`Usuarios acumulados: ${ultimo}`}>
        <defs>
          <linearGradient id="vk-trading-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#34d399" stopOpacity="0.35" /><stop offset="100%" stopColor="#34d399" stopOpacity="0" /></linearGradient>
        </defs>
        {lineasY.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="#ffffff" strokeOpacity="0.06" />
            <text x={W - PAD.r + 6} y={y(v) + 3} fontSize="10" fill="#64748b" className="tabular-nums">{Math.round(v)}</text>
          </g>
        ))}
        <path d={area} fill="url(#vk-trading-area)" />
        <path d={linea} fill="none" stroke="#34d399" strokeWidth="2" strokeLinejoin="round" />
        <line x1={x(serie.length - 1)} y1={y(ultimo)} x2={xp} y2={yp} stroke="#22d3ee" strokeWidth="2" strokeDasharray="5 5" />
        <circle cx={x(serie.length - 1)} cy={y(ultimo)} r="4" fill="#34d399" stroke="#0a1124" strokeWidth="2" />
        {/* etiqueta del último valor en el eje */}
        <rect x={W - PAD.r + 2} y={y(ultimo) - 9} width={PAD.r - 4} height="18" rx="4" fill="#34d399" />
        <text x={W - PAD.r / 2} y={y(ultimo) + 4} fontSize="11" fontWeight="800" fill="#052e16" textAnchor="middle">{ultimo}</text>
        {/* volumen diario */}
        {serie.map((s, i) => (
          <rect key={s.k} x={x(i) - ancho / 2} y={H + 8 + HV - (s.nuevos / maxV) * HV} width={ancho} height={Math.max((s.nuevos / maxV) * HV, s.nuevos ? 2 : 0)} rx="2"
            fill={hover === i ? '#a7f3d0' : '#10b981'} fillOpacity={hover === i ? 1 : 0.55} />
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={H + 8 + HV} y2={H + 8 + HV} stroke="#ffffff" strokeOpacity="0.1" />
        {h && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H + 8 + HV} stroke="#ffffff" strokeOpacity="0.35" strokeDasharray="3 3" />}
        {h && <circle cx={x(hover)} cy={y(h.acum)} r="4" fill="#fff" />}
      </svg>
      <div className="flex justify-between text-[10px] font-bold text-slate-500 mt-1 pr-12">
        <span>{fechaCorta(serie[0].d)}</span>
        <span className="text-cyan-400">┄ proyección al ritmo actual</span>
        <span>{fechaCorta(serie.at(-1).d)}</span>
      </div>
      {h && (
        <div className="absolute top-2 left-2 bg-slate-900/95 ring-1 ring-white/10 rounded-xl px-3 py-2 text-[12px] pointer-events-none">
          <p className="font-black text-white">{h.d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
          <p className="text-slate-300">Total <b className="text-white tabular-nums">{num(h.acum)}</b></p>
          <p className="text-slate-300">Nuevos <b className="text-emerald-400 tabular-nums">+{h.nuevos}</b></p>
        </div>
      )}
    </div>
  );
}
