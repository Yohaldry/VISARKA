import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Zap, CalendarDays, ChevronRight, Scissors, MapPin, Star, ShieldCheck, Navigation, BadgeCheck,
  Wallet, Users, LineChart, UserRound,
} from 'lucide-react';

import BannersMx from '../../mensajeria/BannersMx.jsx';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

const CATEGORIAS = [
  { nombre: 'Degradados', icono: '⚡' }, { nombre: 'Clásicos', icono: '✂️' },
  { nombre: 'Barbas', icono: '🧔' }, { nombre: 'Color', icono: '🎨' },
  { nombre: 'Alisado', icono: '✨' }, { nombre: 'Ondulados', icono: '🌀' },
  { nombre: 'Freestyle', icono: '🔥' }, { nombre: 'Facial', icono: '🌿' },
];

const PASOS = [
  { Icono: Scissors, titulo: 'Elige tu servicio', texto: 'Corte, barba, color, paquetes… con precio claro desde el inicio.' },
  { Icono: CalendarDays, titulo: 'Ya o con agenda', texto: 'Pide que llegue hoy mismo o reserva el día y la hora que prefieras.' },
  { Icono: Navigation, titulo: 'Síguelo en vivo', texto: 'Ves cuándo acepta, cuándo va en camino y cuándo llega a tu puerta.' },
  { Icono: Star, titulo: 'Califica', texto: 'Al terminar calificas con estrellas y ayudas a otros clientes.' },
];

const BENEFICIOS = [
  { Icono: BadgeCheck, titulo: 'Profesionales verificados', color: 'bg-blue-50 text-blue-600' },
  { Icono: ShieldCheck, titulo: 'Tus datos protegidos', color: 'bg-emerald-50 text-emerald-600' },
  { Icono: Star, titulo: 'Calificaciones reales', color: 'bg-amber-50 text-amber-600' },
  { Icono: MapPin, titulo: 'En tu casa u oficina', color: 'bg-indigo-50 text-indigo-600' },
];

const iniciales = (t = '') => t.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'V';

// Profesionales reales para mostrar en el inicio (Firebase se descarga cuando el navegador está libre).
function useProfesionalesDestacados() {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    let cerrar = () => {};
    let vivo = true;
    const cargar = async () => {
      const [{ db }, fs] = await Promise.all([import('../../components/firebase'), import('firebase/firestore')]);
      if (!vivo) return;
      cerrar = fs.onSnapshot(fs.query(fs.collection(db, 'profesionales'), fs.limit(12)), (s) => {
        setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.nombre).sort((a, b) => Number(!!b.foto) - Number(!!a.foto)).slice(0, 10));
      }, () => setLista([]));
    };
    const programar = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    const id = programar(cargar, { timeout: 1200 });
    return () => { vivo = false; cerrar(); (window.cancelIdleCallback || clearTimeout)(id); };
  }, []);
  return lista;
}

// Saber si hay un cliente con sesión, sin bloquear el primer pintado.
function useSesionCliente() {
  const [sesion, setSesion] = useState(null);
  useEffect(() => {
    let cerrar = () => {};
    let vivo = true;
    Promise.all([import('../../components/firebase'), import('firebase/auth')]).then(([{ auth }, a]) => {
      if (vivo) cerrar = a.onAuthStateChanged(auth, (u) => setSesion(u ? { email: u.email } : null));
    });
    return () => { vivo = false; cerrar(); };
  }, []);
  return sesion;
}

export default function HomePrincipal() {
  const navigate = useNavigate();
  const destacados = useProfesionalesDestacados();
  const sesion = useSesionCliente();
  const [categoria, setCategoria] = useState('');

  const pedir = (modo) => {
    try { sessionStorage.setItem('visarka_modo_reserva', modo); } catch { /* sin almacenamiento */ }
    navigate(`/profesionalesactivos?modo=${modo}`);
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/70 text-slate-800">
      {/* Cabecera */}
      <header className="fixed top-0 inset-x-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <a href="/" className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-1.5"><img src={LOGO} alt="VISARKA" className="w-full h-full object-contain" /></span>
            <span className="text-lg font-black tracking-widest text-slate-900">VISARKA</span>
          </a>
          <nav className="flex items-center gap-2">
            <a href="/login" className="hidden sm:inline-flex text-sm font-bold text-slate-600 hover:text-slate-900 px-3 py-2">Soy profesional</a>
            <button type="button" onClick={() => navigate('/cliente')} className="vk-presion flex items-center gap-2 bg-slate-900 text-white text-sm font-extrabold pl-2 pr-4 py-2 rounded-full cursor-pointer">
              <span className="w-7 h-7 rounded-full bg-vk flex items-center justify-center"><UserRound size={15} /></span>
              {sesion ? 'Mi cuenta' : 'Entrar'}
            </button>
          </nav>
        </div>
      </header>

      <main className="pt-16">
        {/* Portada */}
        <section className="bg-vk-intenso text-white relative overflow-hidden rounded-b-[2.5rem] sm:rounded-b-[3.5rem]">
          <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -left-24 bottom-0 w-80 h-80 rounded-full bg-cyan-300/15 pointer-events-none" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-16 grid lg:grid-cols-[1.1fr_1fr] gap-8 items-center">
            <div className="vk-aparecer">
              <span className="inline-flex items-center gap-2 bg-white/15 ring-1 ring-white/25 px-3 py-1.5 rounded-full text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" /> Barbería profesional a domicilio en Bogotá
              </span>
              <h1 className="text-[2.1rem] leading-[1.1] sm:text-5xl font-black mt-4 tracking-tight">
                Tu barbero llega a tu puerta, <span className="text-cyan-200">hoy o cuando quieras.</span>
              </h1>
              <p className="text-sky-100 mt-3 text-base sm:text-lg max-w-lg">
                VISARKA conecta clientes con barberos profesionales: pides en segundos, sigues su llegada en vivo y calificas al terminar.
              </p>
            </div>

            {/* Las dos formas de pedir */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <button type="button" onClick={() => pedir('inmediato')} className="vk-presion vk-aparecer text-left bg-white text-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl shadow-blue-950/30 cursor-pointer group" style={{ animationDelay: '80ms' }}>
                <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30"><Zap size={24} /></span>
                <span className="block text-lg sm:text-2xl font-black mt-4">Pedir ya</span>
                <span className="block text-xs sm:text-sm text-slate-500 mt-0.5">Un profesional disponible va a tu domicilio hoy.</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-emerald-600">Pedir ahora <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" /></span>
              </button>
              <button type="button" onClick={() => pedir('anticipacion')} className="vk-presion vk-aparecer text-left bg-white text-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl shadow-blue-950/30 cursor-pointer group" style={{ animationDelay: '140ms' }}>
                <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-vk text-white flex items-center justify-center shadow-lg shadow-sky-500/30"><CalendarDays size={24} /></span>
                <span className="block text-lg sm:text-2xl font-black mt-4">Agendar</span>
                <span className="block text-xs sm:text-sm text-slate-500 mt-0.5">Elige profesional, día y hora con anticipación.</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-extrabold text-blue-700">Ver agenda <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" /></span>
              </button>
            </div>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10 sm:space-y-14 py-8 sm:py-12">
          {/* Beneficios */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 -mt-14 sm:-mt-20 relative">
            {BENEFICIOS.map(({ Icono, titulo, color }) => (
              <div key={titulo} className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 shadow-lg shadow-slate-900/5">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}><Icono size={19} /></span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">{titulo}</span>
              </div>
            ))}
          </section>

          {/* Categorías */}
          <section>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">¿Qué te quieres hacer?</h2>
            <p className="text-sm text-slate-500">Nuestros profesionales son expertos en todo esto.</p>
            <div className="flex sm:grid sm:grid-cols-8 gap-2.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-4 pb-1">
              {CATEGORIAS.map((c) => (
                <button key={c.nombre} type="button" onClick={() => setCategoria(c.nombre === categoria ? '' : c.nombre)}
                  className={`vk-presion shrink-0 w-[5.5rem] sm:w-auto rounded-2xl py-3.5 flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${categoria === c.nombre ? 'bg-vk text-white shadow-md shadow-sky-500/30' : 'bg-white ring-1 ring-slate-200/80 text-slate-700'}`}>
                  <span className="text-2xl">{c.icono}</span>
                  <span className="text-xs font-bold">{c.nombre}</span>
                </button>
              ))}
            </div>
            {categoria && (
              <div className="vk-aparecer mt-3 bg-white ring-1 ring-sky-200 rounded-2xl p-3 flex items-center justify-between gap-3">
                <p className="text-sm text-slate-700"><b>{categoria}</b>: ¿lo quieres hoy o con cita?</p>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => pedir('inmediato')} className="vk-presion bg-emerald-500 text-white text-xs font-extrabold px-3 py-2 rounded-full cursor-pointer">Ya</button>
                  <button type="button" onClick={() => pedir('anticipacion')} className="vk-presion bg-vk text-white text-xs font-extrabold px-3 py-2 rounded-full cursor-pointer">Agendar</button>
                </div>
              </div>
            )}
          </section>

          {/* Profesionales reales */}
          <section>
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">Profesionales VISARKA</h2>
                <p className="text-sm text-slate-500">Toca uno para ver sus servicios y agendar con él.</p>
              </div>
              <button type="button" onClick={() => pedir('anticipacion')} className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full flex items-center gap-0.5 cursor-pointer shrink-0">Ver todos <ChevronRight size={14} /></button>
            </div>
            <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mt-4 pb-2 snap-x">
              {destacados === null
                ? [0, 1, 2, 3, 4].map((i) => <div key={i} className="vk-esqueleto shrink-0 w-36 h-48 rounded-3xl" />)
                : destacados.length === 0
                  ? <p className="text-sm text-slate-500 py-6">Pronto verás aquí a nuestros profesionales.</p>
                  : destacados.map((p, i) => (
                    <button key={p.id} type="button" onClick={() => navigate(`/reservar/${p.id}`)} style={{ animationDelay: `${i * 40}ms` }}
                      className="vk-aparecer vk-presion snap-start shrink-0 w-36 sm:w-40 bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden text-left shadow-sm cursor-pointer">
                      <span className="block h-32 bg-vk-intenso relative">
                        {p.foto
                          ? <img src={p.foto} alt={p.nombre} loading="lazy" className="w-full h-full object-cover" />
                          : <span className="w-full h-full flex items-center justify-center text-3xl font-black text-white">{iniciales(p.nombre)}</span>}
                      </span>
                      <span className="block p-3">
                        <span className="block text-sm font-extrabold text-slate-900 truncate">{p.nombre}</span>
                        <span className="block text-[11px] text-slate-500 truncate">{p.especialidad || p.ciudad || 'Barbero'}</span>
                      </span>
                    </button>
                  ))}
            </div>
          </section>

          {/* Cómo funciona */}
          <section className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] p-5 sm:p-8 shadow-sm">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">Así de fácil funciona</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
              {PASOS.map(({ Icono, titulo, texto }, i) => (
                <div key={titulo} className="flex sm:flex-col gap-3">
                  <span className="relative w-12 h-12 rounded-2xl bg-vk-suave ring-1 ring-sky-200 text-blue-700 flex items-center justify-center shrink-0">
                    <Icono size={20} />
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-vk text-white text-[10px] font-black flex items-center justify-center">{i + 1}</span>
                  </span>
                  <div>
                    <p className="font-extrabold text-slate-900">{titulo}</p>
                    <p className="text-sm text-slate-500">{texto}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid sm:grid-cols-2 gap-3 mt-6">
              <button type="button" onClick={() => pedir('inmediato')} className="vk-presion bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-emerald-500/25 cursor-pointer flex items-center justify-center gap-2"><Zap size={17} /> Pedir un profesional ya</button>
              <button type="button" onClick={() => pedir('anticipacion')} className="vk-presion bg-vk text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 cursor-pointer flex items-center justify-center gap-2"><CalendarDays size={17} /> Agendar con anticipación</button>
            </div>
          </section>

          {/* Tu cuenta de cliente */}
          <section className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] p-5 sm:p-7 shadow-sm">
              <span className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center"><UserRound size={22} /></span>
              <h2 className="text-xl font-black text-slate-900 mt-3">Tu cuenta de cliente</h2>
              <p className="text-sm text-slate-500 mt-1">Guarda tu dirección una sola vez, mira tus servicios en curso, tu historial y califica a tus profesionales.</p>
              <button type="button" onClick={() => navigate('/cliente')} className="vk-presion mt-4 bg-slate-900 text-white font-extrabold text-sm px-5 py-3 rounded-full cursor-pointer inline-flex items-center gap-1.5">
                {sesion ? 'Ir a mi cuenta' : 'Crear cuenta o entrar'} <ChevronRight size={16} />
              </button>
            </div>

            {/* Para profesionales */}
            <div className="bg-slate-900 text-white rounded-[2rem] p-5 sm:p-7 relative overflow-hidden">
              <div className="absolute -right-12 -bottom-12 w-48 h-48 rounded-full bg-vk opacity-30 blur-2xl" />
              <p className="relative text-xs font-extrabold tracking-widest text-cyan-300 uppercase">Para barberos</p>
              <h2 className="relative text-xl font-black mt-1">Haz crecer tu negocio con VISARKA</h2>
              <div className="relative grid grid-cols-3 gap-2 mt-4">
                {[[CalendarDays, 'Agenda'], [Wallet, 'Finanzas'], [Users, 'Clientes'], [Navigation, 'Domicilios'], [LineChart, 'Ranking'], [Star, 'Reseñas']].map(([I, t]) => (
                  <span key={t} className="bg-white/10 ring-1 ring-white/10 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><I size={17} className="text-cyan-300" /> {t}</span>
                ))}
              </div>
              <a href="/login" className="vk-presion relative mt-4 bg-vk text-white font-extrabold text-sm px-5 py-3 rounded-full inline-flex items-center gap-1.5">Entrar al portal profesional <ChevronRight size={16} /></a>
            </div>
          </section>

          {/* Publicidad: VISARKA Mensajería Express */}
          <section aria-labelledby="titulo-mx">
            <div className="flex items-end justify-between gap-3 mb-3">
              <div>
                <p className="text-xs font-black tracking-[0.2em] uppercase text-orange-600">Nuevo</p>
                <h2 id="titulo-mx" className="text-xl sm:text-2xl font-black text-slate-900">VISARKA Mensajería Express</h2>
              </div>
              <a href="/mensajeria" className="text-sm font-extrabold text-orange-600 whitespace-nowrap">Conocer más</a>
            </div>
            <BannersMx />
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/60 py-8 px-4 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <img src={LOGO} alt="" className="h-7 w-auto object-contain" />
          <span className="text-base font-black tracking-widest text-slate-900">VISARKA</span>
        </div>
        <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto">Barbería profesional a domicilio en Bogotá, al instante o con cita.</p>
        <div className="flex justify-center gap-5 text-xs font-bold text-blue-700 mt-3">
          <a href="/cliente">Mi cuenta</a>
          <a href="/login">Portal profesional</a>
        </div>
        <p className="text-[11px] text-slate-400 font-semibold mt-4">VISARKA © 2026 · Bogotá, Colombia</p>
      </footer>
    </div>
  );
}
