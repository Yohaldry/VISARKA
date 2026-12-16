import React, { useEffect, useState } from 'react';
import FiltroCategorias from '../../clientes/FiltroCategorias';
import { categoriaDe, deCategoria } from '../../barberias/categorias';
import { Bike, MapPin, Store } from 'lucide-react';
import { hoyISO, horarioDia, sumarDias, deISO } from '../../barberias/utilBarberia';
import { agendaEnLinea, proActivo } from '../../barberias/membresia';

/*
  Vitrina de la página principal: barberos a domicilio y barberías.
  Solo salen perfiles completos (con foto) y con horas disponibles; el orden cambia en cada visita.
*/
import { contarVinculados, perfilBarberiaCompleto, perfilBarberoCompleto } from '../../components/perfilCompleto';

const barajar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const iniciales = (t = '') => t.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'V';
const cuando = (iso, hoy) => (iso === hoy ? 'Hoy' : iso === sumarDias(hoy, 1) ? 'Mañana' : deISO(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' }).replace('.', ''));
const hora = (m) => { const h = Math.floor(m / 60); return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${h >= 12 ? 'p. m.' : 'a. m.'}`; };

// Próximo día con la barbería abierta (en las próximas 2 semanas).
function proximaApertura(e, hoy) {
  for (let i = 0; i < 14; i += 1) {
    const iso = sumarDias(hoy, i);
    const h = horarioDia(e, iso);
    if (h.abierto && h.fin > h.inicio) return { iso, ...h };
  }
  return null;
}

export function useVitrina() {
  const [datos, setDatos] = useState({ barberos: null, barberias: null });
  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      const [{ db }, fs] = await Promise.all([import('../../components/firebase'), import('firebase/firestore')]);
      const hoy = hoyISO();
      const [pros, ests, slots] = await Promise.all([
        fs.getDocs(fs.query(fs.collection(db, 'profesionales'), fs.limit(300))).catch(() => null),
        fs.getDocs(fs.query(fs.collection(db, 'establecimientos'), fs.limit(200))).catch(() => null),
        fs.getDocs(fs.query(fs.collection(db, 'calendarioprofesionales'), fs.where('fecha', '>=', hoy), fs.limit(3000))).catch(() => null),
      ]);
      if (!vivo) return;
      // Primer día con una hora libre, por barbero.
      const proximo = {};
      (slots?.docs || []).forEach((d) => {
        const s = d.data();
        if (s.ocupado || !s.barberoId || !s.fecha) return;
        if (!proximo[s.barberoId] || s.fecha < proximo[s.barberoId]) proximo[s.barberoId] = s.fecha;
      });
      const todos = (pros?.docs || []).map((d) => ({ id: d.id, ...d.data() }));
      const barberos = todos
        .filter((p) => perfilBarberoCompleto(p) && proActivo(p) && proximo[p.id])
        .map((p) => ({ ...p, proximo: proximo[p.id] }));
      const barberias = (ests?.docs || []).map((d) => ({ id: d.id, ...d.data() }))
        .filter((e) => perfilBarberiaCompleto(e, contarVinculados(todos, e.id)) && agendaEnLinea(e))
        .map((e) => ({ ...e, apertura: proximaApertura(e, hoy) }))
        .filter((e) => e.apertura);
      setDatos({ barberos: barajar(barberos), barberias: barajar(barberias) });
      // Si el visitante ya dio permiso de ubicación, solo ve las barberías de su zona (≤ 25 km).
      const permiso = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
      if (permiso?.state === 'granted' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
          if (!vivo) return;
          const yo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          const km = (u) => { if (!u || !Number.isFinite(u.lat)) return Infinity; const r = Math.PI / 180; const h = Math.sin(((u.lat - yo.lat) * r) / 2) ** 2 + Math.cos(yo.lat * r) * Math.cos(u.lat * r) * Math.sin(((u.lng - yo.lng) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
          setDatos((d) => ({ ...d, barberias: (d.barberias || []).map((e) => ({ ...e, km: km(e.ubicacion) })).filter((e) => e.km <= 25).sort((a, b) => a.km - b.km) }));
        }, () => {}, { timeout: 10000, maximumAge: 600000 });
      }
    };
    const programar = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    const id = programar(() => { cargar().catch(() => vivo && setDatos({ barberos: [], barberias: [] })); }, { timeout: 1200 });
    return () => { vivo = false; (window.cancelIdleCallback || clearTimeout)(id); };
  }, []);
  return datos;
}

const Esqueleto = ({ ancho }) => [0, 1, 2, 3].map((n) => <div key={n} className={`vk-esqueleto shrink-0 ${ancho} h-44 rounded-3xl`} />);

export function TarjetasBarberos({ lista, onElegir }) {
  const hoy = hoyISO();
  if (lista === null) return <div className="flex gap-2.5 overflow-hidden mt-4"><Esqueleto ancho="w-[7.5rem]" /></div>;
  if (!lista.length) return <Proximamente emoji="🛵" color="from-sky-500 to-blue-600" titulo="Próximamente tendremos profesionales disponibles" texto="Muy pronto verás aquí a los profesionales que van hasta tu casa. ¡Vuelve pronto!" />;
  return (
    <div className="flex gap-2.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-4 pb-3 snap-x">
      {lista.map((p, n) => {
        const dia = cuando(p.proximo, hoy);
        return (
          <button key={p.id} type="button" onClick={() => onElegir(p)} style={{ animationDelay: `${n * 45}ms` }}
            className="vk-aparecer vk-presion group snap-start shrink-0 w-[7.5rem] rounded-3xl bg-white ring-1 ring-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all p-2.5 pt-3 flex flex-col items-center text-center cursor-pointer">
            <span className="relative w-[4.5rem] h-[4.5rem] rounded-full p-[3px] bg-[conic-gradient(from_180deg,#2563eb,#22d3ee,#10b981,#6366f1,#2563eb)] shadow-md shadow-sky-500/20">
              <img src={p.foto} alt={p.nombre} loading="lazy" className="w-full h-full rounded-full object-cover ring-2 ring-white bg-slate-100" />
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center ring-2 ring-white" title="A domicilio"><Bike size={12} /></span>
            </span>
            <span className="mt-2 w-full text-[13px] font-extrabold text-slate-900 truncate">{p.nombre.split(' ').slice(0, 2).join(' ')}</span>
            <span className="w-full text-[10.5px] text-slate-500 truncate">{p.especialidad}</span>
            <span className={`mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black ${dia === 'Hoy' ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-700'}`}>
              {dia === 'Hoy' && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}{dia === 'Hoy' ? 'Libre hoy' : `Desde ${dia === 'Mañana' ? 'mañana' : dia}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TarjetasBarberias({ lista: todas, onElegir }) {
  const hoy = hoyISO();
  const [categoria, setCategoria] = useState('todas');
  const lista = todas && todas.filter((e) => deCategoria(e, categoria));
  if (todas === null) return <div className="flex gap-2.5 overflow-hidden mt-4"><Esqueleto ancho="w-[9.5rem]" /></div>;
  if (!todas.length) return <Proximamente emoji="💈" color="from-violet-500 to-fuchsia-600" titulo="Próximamente podrás ver los establecimientos de belleza cerca de tu zona" texto="Estamos sumando establecimientos de belleza cerca de ti. ¡Vuelve pronto!" />;
  return (
    <>
    <FiltroCategorias lista={todas} valor={categoria} onCambiar={setCategoria} className="mt-4" />
    {!lista.length && <p className="mt-3 text-sm text-slate-500">Aún no hay {categoriaDe({ categoria }).plural.toLowerCase()} cerca de ti. Mira las demás categorías.</p>}
    <div className="flex gap-2.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-3 pb-3 snap-x">
      {lista.map((e, n) => {
        const a = e.apertura;
        const hoyAbre = a.iso === hoy;
        return (
          <button key={e.id} type="button" onClick={() => onElegir(e)} style={{ animationDelay: `${n * 45}ms` }}
            className="vk-aparecer vk-presion group snap-start shrink-0 w-[13.5rem] rounded-[1.6rem] bg-white ring-1 ring-slate-200/80 shadow-sm hover:shadow-xl hover:shadow-violet-500/10 hover:-translate-y-0.5 transition-all overflow-hidden text-left cursor-pointer">
            <span className="relative block h-28 bg-gradient-to-br from-slate-900 to-violet-950 overflow-hidden">
              {e.foto
                ? <img src={e.foto} alt={e.nombre} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                : <span className="w-full h-full flex items-center justify-center text-3xl font-black text-white/90">{iniciales(e.nombre)}</span>}
              <span className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/45 to-transparent" />
              <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur px-2 py-0.5 text-[10px] font-black text-violet-700 shadow-sm"><Store size={11} /> {categoriaDe(e).nombre}</span>
            </span>
            <span className="block px-3 pt-2.5 pb-3">
              <span className="block text-[15px] leading-tight font-black text-slate-900 truncate">{e.nombre}</span>
              <span className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate-500 min-w-0"><MapPin size={12} className="shrink-0 text-violet-500" /> <span className="truncate">{[e.km != null && Number.isFinite(e.km) ? `${e.km < 1 ? `${Math.round(e.km * 1000)} m` : `${e.km.toFixed(1)} km`}` : '', e.barrio, e.ciudad].filter(Boolean).join(' · ')}</span></span>
              <span className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap ${hoyAbre ? 'text-emerald-600' : 'text-amber-600'}`}>
                  <span className={`w-2 h-2 rounded-full ${hoyAbre ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
                  {hoyAbre ? `Abierto · hasta ${hora(a.fin)}` : `Abre ${cuando(a.iso, hoy).toLowerCase()} ${hora(a.inicio)}`}
                </span>
                <span className="shrink-0 text-[11px] font-black text-violet-700">Agendar ›</span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
    </>
  );
}

// Aviso con estilo VISARKA cuando todavía no hay nada para mostrar.
function Proximamente({ emoji, color, titulo, texto }) {
  return (
    <div className="vk-aparecer relative overflow-hidden mt-3 rounded-3xl bg-gradient-to-br from-sky-50 via-white to-indigo-50 ring-1 ring-blue-100 p-4 sm:p-5 flex items-center gap-3.5 shadow-sm">
      <span aria-hidden className={`absolute -right-10 -top-10 w-36 h-36 rounded-full bg-gradient-to-br ${color} opacity-15 blur-2xl`} />
      <span className={`vk-flotar relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center text-2xl shadow-lg shrink-0`}>{emoji}</span>
      <div className="relative min-w-0">
        <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest text-blue-700 bg-white ring-1 ring-blue-100 rounded-full px-2 py-0.5">Próximamente</span>
        <p className="mt-1 font-black text-slate-900 text-sm sm:text-base leading-tight">{titulo}</p>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{texto}</p>
      </div>
    </div>
  );
}
