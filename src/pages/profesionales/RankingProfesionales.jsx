import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { TrendingUp, TrendingDown, Minus, Sparkles, Crown } from 'lucide-react';
import { db } from '../../components/firebase';
import { nombreProfesional, fotoProfesional, iniciales } from '../../clientes/profesionalesInfo';
import { LOGO_VISARKA } from '../../clientes/cuentaCliente';

const pad = (n) => String(n).padStart(2, '0');
const montoCita = (c) => {
  const v = c.precioTotal ?? c.precio ?? c.total ?? 0;
  if (typeof v === 'number') return v;
  return Number(String(v).replace(/[^\d]/g, '')) || 0;
};
const gananciaWallet = (w) => {
  if (w.ganancias !== undefined && !Number.isNaN(Number(w.ganancias))) return Number(w.ganancias);
  return ((Number(w.total) || 0) * Number(w.porcentajeValor ?? 35)) / 100;
};

const norm = (t = '') => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const CANDIDATOS = ['barberId', 'barberoId', 'barberoid', 'profesionalId', 'uid', 'barberEmail', 'barberNombre', 'barberoNombre', 'nombreBarbero', 'profesionalNombre', 'barberoName'];
const NOMBRES = ['barberNombre', 'barberoNombre', 'nombreBarbero', 'profesionalNombre', 'barberoName'];

// Producido del mes actual contra el mes anterior, por profesional (sin mostrar montos).
// Igual que el Top de Finanzas: el profesional se reconoce por id, uid, correo o nombre.
function useRankingMensual() {
  const hoy = new Date();
  const actual = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}`;
  const prev = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const anterior = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
  const [wallet, setWallet] = useState(null);
  const [citas, setCitas] = useState(null);
  const [profesionales, setProfesionales] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const desde = `${anterior}-01`;
    const fallo = (e) => { console.error('Ranking:', e); setError('No se pudieron cargar los datos del ranking. Revisa tu conexión e inténtalo de nuevo.'); };
    const u1 = onSnapshot(query(collection(db, 'wallet'), where('fecha', '>=', desde)), (s) => setWallet(s.docs.map((d) => d.data())), (e) => { fallo(e); setWallet([]); });
    const u2 = onSnapshot(query(collection(db, 'citas'), where('fecha', '>=', desde)), (s) => setCitas(s.docs.map((d) => d.data())), (e) => { fallo(e); setCitas([]); });
    const u3 = onSnapshot(collection(db, 'profesionales'), (s) => setProfesionales(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { fallo(e); setProfesionales([]); });
    return () => { u1(); u2(); u3(); };
  }, [anterior]);

  const datos = useMemo(() => {
    if (!wallet || !citas || !profesionales) return null;
    const alias = new Map();
    const perfiles = {};
    profesionales.forEach((p) => {
      perfiles[p.id] = p;
      [p.id, p.uid, p.userId, p.email, p.correo, p.nombre, nombreProfesional(p)].filter(Boolean).forEach((k) => { if (!alias.has(norm(k))) alias.set(norm(k), p.id); });
    });
    const resolver = (x) => {
      for (const c of CANDIDATOS) {
        const v = x[c];
        if (v && alias.has(norm(v))) return alias.get(norm(v));
      }
      const id = x.barberId || x.barberoId || x.barberoid || x.profesionalId;
      if (id) return String(id);
      const nombre = NOMBRES.map((c) => x[c]).find(Boolean);
      return nombre ? `nombre:${norm(nombre)}` : '';
    };
    const mapa = new Map();
    const sumar = (x, valor) => {
      const id = resolver(x);
      const mes = String(x.fecha || '').slice(0, 7);
      if (!id || !valor || (mes !== actual && mes !== anterior)) return;
      if (!mapa.has(id)) mapa.set(id, { id, actual: 0, anterior: 0, nombreRespaldo: NOMBRES.map((c) => x[c]).find(Boolean) || '' });
      const e = mapa.get(id);
      if (mes === actual) e.actual += valor; else e.anterior += valor;
    };
    wallet.forEach((w) => w.total !== undefined && sumar(w, gananciaWallet(w)));
    citas.forEach((c) => {
      const est = String(c.estado || '').toLowerCase();
      if (est.startsWith('cancelad') || est === 'rechazada') return;
      sumar(c, montoCita(c));
    });
    const lista = [...mapa.values()]
      .filter((e) => e.actual > 0 || e.anterior > 0)
      .map((e) => ({ ...e, cambio: e.anterior > 0 ? ((e.actual - e.anterior) / e.anterior) * 100 : null }))
      .sort((a, b) => b.actual - a.actual || b.anterior - a.anterior);
    // Quien no tiene perfil se muestra con el nombre que trae el registro.
    lista.forEach((e) => { if (!perfiles[e.id]) perfiles[e.id] = { nombre: e.nombreRespaldo || 'Profesional VISARKA' }; });
    return { lista, perfiles };
  }, [wallet, citas, profesionales, actual, anterior]);

  const mesTexto = hoy.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const nombreMes = mesTexto.charAt(0).toUpperCase() + mesTexto.slice(1);
  return { lista: datos?.lista ?? null, perfiles: datos?.perfiles ?? {}, nombreMes, error };
}

const Cambio = ({ e, claro = false }) => {
  if (e.cambio === null) {
    return <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full ${claro ? 'bg-white/20 text-white' : 'bg-sky-50 text-sky-700'}`}><Sparkles size={11} /> Nuevo</span>;
  }
  const v = Math.round(e.cambio);
  const [I, tono] = v > 0 ? [TrendingUp, claro ? 'bg-emerald-400/25 text-emerald-100' : 'bg-emerald-50 text-emerald-700']
    : v < 0 ? [TrendingDown, claro ? 'bg-rose-400/25 text-rose-100' : 'bg-rose-50 text-rose-700']
      : [Minus, claro ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'];
  return <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full tabular-nums ${tono}`}><I size={11} /> {v > 0 ? '+' : ''}{v}%</span>;
};

const Foto = ({ p, clase = 'w-14 h-14 text-base', anillo = 'ring-white' }) => {
  const nombre = nombreProfesional(p || {});
  const foto = fotoProfesional(p || {});
  return (
    <span className={`${clase} rounded-full overflow-hidden ring-4 ${anillo} bg-vk text-white font-black flex items-center justify-center shrink-0 shadow-lg`}>
      {foto ? <img src={foto} alt={nombre} loading="lazy" className="w-full h-full object-cover" /> : iniciales(nombre)}
    </span>
  );
};

const PUESTOS = [
  { icono: '🏆', titulo: '1.er lugar', anillo: 'ring-amber-300' },
  { icono: '🥈', titulo: '2.º lugar', anillo: 'ring-slate-200' },
  { icono: '🥉', titulo: '3.er lugar', anillo: 'ring-orange-300' },
  { icono: '🏅', titulo: '4.º lugar', anillo: 'ring-sky-200' },
];

export default function RankingProfesionales({ miId }) {
  const { lista, perfiles, nombreMes, error } = useRankingMensual();
  const ordenados = lista || [];
  const top = ordenados.slice(0, 4);
  const resto = ordenados.slice(4);
  const lider = ordenados[0]?.actual || 1;
  const miPuesto = ordenados.findIndex((e) => e.id === miId);

  return (
    <div className="space-y-4 pb-4">
      {/* Portada con el podio */}
      <section className="bg-vk-intenso text-white rounded-[2rem] p-5 pb-6 relative overflow-hidden shadow-xl shadow-blue-800/25">
        <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-16 -bottom-20 w-56 h-56 rounded-full bg-cyan-300/15 pointer-events-none" />
        <div className="relative flex flex-col items-center text-center">
          <span className="relative">
            <span className="absolute inset-0 rounded-3xl bg-white/40 blur-xl" />
            <span className="relative w-16 h-16 rounded-3xl bg-white p-2 flex items-center justify-center shadow-xl"><img src={LOGO_VISARKA} alt="VISARKA" className="w-full h-full object-contain" /></span>
          </span>
          <p className="text-[11px] font-extrabold tracking-[0.3em] mt-3 text-sky-100">VISARKA</p>
          <h1 className="text-2xl font-black">Ranking del mes</h1>
          <p className="text-sm text-sky-100">{nombreMes}</p>
          {miPuesto >= 0 && (
            <span className="mt-2 bg-white/15 ring-1 ring-white/25 text-xs font-bold px-3 py-1 rounded-full">Vas en el puesto #{miPuesto + 1}</span>
          )}
        </div>

        {error && (
          <p className="relative mt-4 bg-rose-500/25 ring-1 ring-rose-200/40 text-white text-sm font-semibold rounded-2xl p-3 text-center">{error}</p>
        )}
        {lista === null ? (
          <div className="relative mt-5 space-y-3">
            <div className="vk-esqueleto bg-white/20! h-40 rounded-3xl" />
            <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto bg-white/20! h-32 rounded-3xl" />)}</div>
          </div>
        ) : top.length === 0 ? (
          <p className="relative text-center text-sky-100 mt-6 text-sm">Aún no hay movimientos este mes. ¡Sé el primero!</p>
        ) : (
          <div className="relative mt-5 space-y-2.5">
            {/* Primer lugar */}
            <div className="vk-aparecer bg-white/15 ring-1 ring-white/30 backdrop-blur-sm rounded-3xl p-4 flex flex-col items-center text-center">
              <span className="relative">
                <Crown size={26} className="absolute -top-6 left-1/2 -translate-x-1/2 text-amber-300 fill-amber-300 drop-shadow" />
                <Foto p={perfiles[top[0].id]} clase="w-24 h-24 text-2xl" anillo="ring-amber-300" />
                <span className="absolute -bottom-1 -right-1 text-3xl drop-shadow" aria-hidden="true">🏆</span>
              </span>
              <p className="text-lg font-black mt-3 leading-tight">{nombreProfesional(perfiles[top[0].id] || {})}</p>
              <p className="text-xs text-amber-200 font-extrabold uppercase tracking-wider">1.er lugar {top[0].id === miId && '· Tú'}</p>
              <div className="mt-1.5"><Cambio e={top[0]} claro /></div>
            </div>
            {/* 2.º, 3.º y 4.º */}
            <div className="grid grid-cols-3 gap-2">
              {top.slice(1).map((e, i) => (
                <div key={e.id} className="vk-aparecer bg-white/12 ring-1 ring-white/25 rounded-3xl p-2.5 pt-3 flex flex-col items-center text-center min-w-0" style={{ animationDelay: `${(i + 1) * 70}ms` }}>
                  <span className="relative">
                    <Foto p={perfiles[e.id]} clase="w-14 h-14 text-sm" anillo={PUESTOS[i + 1].anillo} />
                    <span className="absolute -bottom-1 -right-1.5 text-xl" aria-hidden="true">{PUESTOS[i + 1].icono}</span>
                  </span>
                  <p className="text-xs font-extrabold mt-2 leading-tight line-clamp-2 break-words w-full">{nombreProfesional(perfiles[e.id] || {})}</p>
                  <p className="text-[10px] text-sky-100 font-bold">{PUESTOS[i + 1].titulo}{e.id === miId ? ' · Tú' : ''}</p>
                  <div className="mt-1"><Cambio e={e} claro /></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Todos los demás */}
      {resto.length > 0 && (
        <section>
          <div className="flex items-center justify-between px-1 mb-2">
            <h2 className="text-base font-black text-slate-900">Tabla general</h2>
            <span className="text-xs text-slate-500 font-semibold">vs. mes anterior</span>
          </div>
          <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-sm">
            {resto.map((e, i) => {
              const yo = e.id === miId;
              return (
                <div key={e.id} className={`vk-aparecer px-3.5 py-3 flex items-center gap-3 ${yo ? 'bg-vk-suave' : ''}`} style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                  <span className="w-7 text-center text-sm font-black text-slate-400 tabular-nums">{i + 5}</span>
                  <Foto p={perfiles[e.id]} clase="w-11 h-11 text-xs" anillo="ring-slate-100" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">{nombreProfesional(perfiles[e.id] || {})}{yo && <span className="ml-1.5 text-[10px] font-black text-white bg-vk px-1.5 py-0.5 rounded-full align-middle">Tú</span>}</p>
                    <div className="h-1.5 rounded-full bg-slate-100 mt-1.5 overflow-hidden">
                      <div className="h-full rounded-full bg-vk transition-[width] duration-700" style={{ width: `${Math.max(4, (e.actual / lider) * 100)}%` }} />
                    </div>
                  </div>
                  <Cambio e={e} />
                </div>
              );
            })}
          </div>
        </section>
      )}
      <p className="text-[11px] text-slate-400 text-center px-4">El ranking se calcula con lo producido en el mes. Los porcentajes comparan con el mes anterior.</p>
    </div>
  );
}
