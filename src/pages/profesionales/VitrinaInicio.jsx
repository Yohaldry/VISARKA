import React, { useEffect, useState } from 'react';
import FiltroCategorias from '../../clientes/FiltroCategorias';
import { categoriaDe, deCategoria } from '../../barberias/categorias';
import { Bike, MapPin, Store } from 'lucide-react';
import { hoyISO, horarioDia, sumarDias, deISO } from '../../barberias/utilBarberia';
import { agendaEnLinea, domiciliosHabilitados } from '../../barberias/membresia';
import { filtrarPorCiudad, obtenerMiUbicacion } from '../../components/ubicacion/miCiudad';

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
  const [datos, setDatos] = useState({ barberos: null, barberias: null, ciudad: '', sinGps: false });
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
        .filter((p) => perfilBarberoCompleto(p) && domiciliosHabilitados(p) && proximo[p.id])
        .map((p) => ({ ...p, proximo: proximo[p.id] }));
      const barberias = (ests?.docs || []).map((d) => ({ id: d.id, ...d.data() }))
        .filter((e) => perfilBarberiaCompleto(e, contarVinculados(todos, e.id)) && agendaEnLinea(e))
        .map((e) => ({ ...e, apertura: proximaApertura(e, hoy) }))
        .filter((e) => e.apertura);
      // Solo lo de la ciudad donde está el visitante según su GPS.
      const u = await Promise.race([obtenerMiUbicacion(), new Promise((r) => setTimeout(() => r(null), 15000))]);
      if (!vivo) return;
      // Sin ubicación no se muestra nada de otros países ni ciudades: se pide activarla.
      if (!u) { setDatos({ barberos: [], barberias: [], ciudad: '', sinGps: true }); return; }
      const ciudad = u.ciudad || filtrarPorCiudad(barberias, u)[0]?.ciudad || '';
      const conCiudad = { ...u, ciudad };
      setDatos({ barberos: barajar(filtrarPorCiudad(barberos, conCiudad)), barberias: filtrarPorCiudad(barberias, conCiudad), ciudad, sinGps: false });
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
    <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0 mt-3 pt-1 pb-4 snap-x snap-mandatory">
      {lista.map((e, n) => {
        const a = e.apertura;
        const hoyAbre = a.iso === hoy;
        const lugar = [e.km != null && Number.isFinite(e.km) ? (e.km < 1 ? `${Math.round(e.km * 1000)} m` : `${e.km.toFixed(1)} km`) : '', e.barrio, e.ciudad].filter(Boolean).join(' · ');
        return (
          <button key={e.id} type="button" onClick={() => onElegir(e)} style={{ animationDelay: `${n * 45}ms` }}
            className="vk-aparecer vk-presion group snap-start shrink-0 w-[min(15rem,78vw)] rounded-2xl bg-white ring-1 ring-slate-200 shadow-[0_8px_24px_-14px_rgba(15,23,42,.35)] hover:shadow-[0_16px_36px_-16px_rgba(15,23,42,.45)] hover:-translate-y-0.5 transition-all overflow-hidden text-left cursor-pointer">
            <span className="relative block aspect-[16/9] bg-gradient-to-br from-slate-900 to-slate-700 overflow-hidden">
              {e.foto
                ? <img src={e.foto} alt={e.nombre} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                : <span className="w-full h-full flex items-center justify-center text-3xl font-black text-white/90">{iniciales(e.nombre)}</span>}
              <span className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent" />
              <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-slate-950/70 backdrop-blur px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white"><Store size={10} /> {categoriaDe(e).nombre}</span>
              <span className={`absolute left-2 bottom-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold backdrop-blur ${hoyAbre ? 'bg-emerald-500/90 text-white' : 'bg-amber-400/95 text-slate-900'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${hoyAbre ? 'bg-white animate-pulse' : 'bg-slate-900/70'}`} />
                {hoyAbre ? `Abierto · hasta ${hora(a.fin)}` : `Abre ${cuando(a.iso, hoy).toLowerCase()} ${hora(a.inicio)}`}
              </span>
            </span>
            <span className="flex items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] leading-tight font-black text-slate-900 truncate">{e.nombre}</span>
                <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 min-w-0"><MapPin size={11} className="shrink-0 text-slate-400" /> <span className="truncate">{lugar || 'Ver ubicación'}</span></span>
              </span>
              <span className="shrink-0 inline-flex items-center rounded-xl bg-slate-900 group-hover:bg-violet-700 transition-colors px-2.5 py-1.5 text-[11px] font-black text-white">Agendar</span>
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
