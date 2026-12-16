import { useEffect, useState } from 'react';
import {
  ArrowRight, BarChart3, Boxes, Briefcase, CalendarCheck, ChevronRight, MapPin, Navigation, Scissors, Sparkles, Star, Store,
} from 'lucide-react';
import TarjetaVacante from '../../vacantes/TarjetaVacante';

const PALABRAS = ['belleza a domicilio', 'establecimientos cerca', 'tu propio negocio'];

// Primera vista de VISARKA: en una mirada se entienden los tres pilares de la plataforma.
export default function PortadaVisarka({ ir, accesoCliente, accesoRol }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x + 1) % PALABRAS.length), 2600);
    return () => clearInterval(t);
  }, []);

  const pilares = [
    {
      Icono: Navigation, etiqueta: 'Clientes', titulo: 'Belleza a domicilio',
      texto: 'Pide un profesional verificado y llega a tu casa, oficina o evento.',
      color: 'from-sky-500 to-blue-600', accion: () => ir(accesoCliente('inmediato')), cta: 'Pedir',
    },
    {
      Icono: MapPin, etiqueta: 'Clientes', titulo: 'Establecimientos cerca',
      texto: 'Barberías, peluquerías, uñas y spa cerca de ti: mira sus servicios y reserva en segundos.',
      color: 'from-violet-500 to-fuchsia-600', accion: () => document.getElementById('barberias-cerca')?.scrollIntoView({ behavior: 'smooth' }), cta: 'Ver',
    },
    {
      Icono: BarChart3, etiqueta: 'Negocios', titulo: 'Sistema para tu negocio',
      texto: 'Agenda, finanzas, inventario, equipo y Marketplace en un solo lugar.',
      color: 'from-emerald-500 to-teal-600', accion: () => ir(accesoRol('establecimiento', true)), cta: 'Activar',
    },
  ];

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-indigo-50 text-slate-900">
      {/* Fondo: auroras y rejilla */}
      <div aria-hidden className="absolute inset-0">
        <div className="vk-aurora absolute -top-40 -left-32 w-[34rem] h-[34rem] rounded-full bg-sky-300/45 blur-3xl" />
        <div className="vk-aurora absolute top-10 -right-40 w-[30rem] h-[30rem] rounded-full bg-cyan-200/60 blur-3xl" style={{ animationDelay: '-6s' }} />
        <div className="vk-aurora absolute -bottom-40 left-1/3 w-[28rem] h-[28rem] rounded-full bg-violet-300/35 blur-3xl" style={{ animationDelay: '-11s' }} />
        <div className="absolute inset-0 opacity-[0.35] [background-image:linear-gradient(#cbd5e1_1px,transparent_1px),linear-gradient(90deg,#cbd5e1_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-16 pb-20 sm:pb-36 grid lg:grid-cols-[1.1fr_0.9fr] gap-4 sm:gap-10 items-center">
        <div className="vk-aparecer">
          <span className="inline-flex items-center gap-2 text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-[0.16em] text-blue-700 bg-white/80 ring-1 ring-blue-100 shadow-sm rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5">
            <Sparkles size={12} /> Belleza · Bienestar · Negocios
          </span>
          <h1 className="mt-2.5 sm:mt-4 text-[1.7rem] leading-[1.08] sm:text-5xl lg:text-[3.3rem] font-black tracking-tight">
            Encuentra, reserva y gestiona
            <span className="block h-[1.15em] overflow-hidden">
              <span key={n} className="vk-palabra block whitespace-nowrap bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 bg-clip-text text-transparent">
                {PALABRAS[n]}.
              </span>
            </span>
          </h1>
          <p className="mt-2 sm:mt-4 text-[13px] sm:text-lg text-slate-600 max-w-xl leading-snug">
            Pide un profesional de belleza a domicilio, encuentra establecimientos cerca de ti o maneja tu negocio con agenda, finanzas e inventario. Todo con una sola cuenta.
          </p>
          <div className="mt-3.5 sm:mt-6 flex gap-2 sm:gap-2.5">
            <button type="button" onClick={() => ir(accesoCliente('inmediato'))}
              className="vk-presion vk-destello relative overflow-hidden bg-vk text-white font-extrabold text-[13px] sm:text-base px-4 sm:px-5 py-2.5 sm:py-3.5 rounded-full inline-flex items-center gap-1.5 sm:gap-2 shadow-lg shadow-sky-500/30">
              <Scissors size={15} /> Pedir a domicilio
            </button>
            <button type="button" onClick={() => ir(accesoRol('establecimiento', true))}
              className="vk-presion bg-white ring-1 ring-slate-200 hover:ring-blue-200 shadow-sm text-slate-900 font-extrabold text-[13px] sm:text-base px-4 sm:px-5 py-2.5 sm:py-3.5 rounded-full inline-flex items-center gap-1.5 sm:gap-2">
              <Store size={15} /> Tengo un negocio
            </button>
          </div>
          <div className="mt-3 sm:mt-6 flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-1.5 text-[11px] sm:text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5"><Star size={14} className="text-amber-400 fill-amber-400" /> Profesionales calificados</span>
            <span className="inline-flex items-center gap-1.5"><CalendarCheck size={14} className="text-blue-600" /> Reserva en segundos</span>
            <a href="/vacantes" className="inline-flex items-center gap-1.5 font-bold text-emerald-800 bg-emerald-50 ring-1 ring-emerald-100 rounded-full px-2.5 py-1 hover:bg-emerald-100">
              <Briefcase size={13} /> Vacantes de empleo <ChevronRight size={13} />
            </a>
          </div>
        </div>

        {/* Ilustración animada */}
        <EscenaPortada />

        {/* Tres pilares */}
        <div className="lg:col-span-2 grid grid-cols-3 gap-2 sm:gap-3">
          {pilares.map(({ Icono, etiqueta, titulo, texto, color, accion, cta }, i) => (
            <button key={titulo} type="button" onClick={accion} style={{ animationDelay: `${120 + i * 90}ms` }}
              className="vk-aparecer vk-presion group text-left relative overflow-hidden rounded-3xl bg-white/85 ring-1 ring-slate-200/80 hover:ring-blue-200 shadow-lg shadow-slate-900/5 hover:shadow-xl backdrop-blur p-2.5 sm:p-5 transition rounded-2xl sm:rounded-3xl">
              <span className={`absolute -right-10 -top-10 w-32 h-32 rounded-full bg-gradient-to-br ${color} opacity-20 blur-2xl transition-transform duration-500 group-hover:scale-150`} />
              <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-3">
                <span className={`w-8 h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg shrink-0 text-white`}><Icono className="w-4 h-4 sm:w-5 sm:h-5" /></span>
                <div className="min-w-0">
                  <p className="hidden sm:block text-[10px] font-extrabold uppercase tracking-widest text-slate-400">{etiqueta}</p>
                  <p className="font-black text-[11.5px] sm:text-base leading-tight">{titulo}</p>
                </div>
              </div>
              <p className="hidden sm:block relative mt-2.5 text-sm text-slate-600 leading-snug">{texto}</p>
              <span className="relative mt-1.5 sm:mt-3 inline-flex items-center gap-1 text-[11px] sm:text-sm font-extrabold text-blue-700 group-hover:gap-2 transition-all">{cta} <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" /></span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// Composición animada: pedido en camino, barbería cerca y finanzas.
function EscenaPortada() {
  return (
    <div aria-hidden className="relative h-[13.6rem] sm:h-[20rem] lg:h-[25rem]">
      <div className="absolute left-1/2 top-0 w-[30rem] h-[25rem] -translate-x-1/2 origin-top scale-[0.54] sm:scale-[0.8] lg:scale-100">
      <div className="vk-flotar absolute left-0 top-4 w-72 rounded-3xl bg-white text-slate-900 p-4 shadow-2xl shadow-blue-900/15 ring-1 ring-slate-100">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">Profesional en camino</p>
          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">8 min</span>
        </div>
        <div className="mt-3 relative h-12 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50 overflow-hidden">
          <span className="absolute left-3 right-3 top-1/2 border-t-2 border-dashed border-blue-300" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-emerald-200" />
          <span className="vk-moto absolute top-1/2 -translate-y-1/2 text-xl">🛵</span>
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-vk flex items-center justify-center text-white"><Scissors size={16} /></span>
          <div className="min-w-0"><p className="text-sm font-black">Corte + barba</p><p className="text-xs text-slate-500">A domicilio · hoy 4:30 p. m.</p></div>
        </div>
      </div>

      <div className="vk-flotar absolute right-0 top-28 w-64 rounded-3xl bg-white text-slate-900 p-4 shadow-2xl shadow-violet-900/15 ring-1 ring-slate-100" style={{ animationDelay: '-2s' }}>
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center text-white"><Store size={18} /></span>
          <div className="min-w-0"><p className="text-sm font-black">Establecimiento cerca</p><p className="text-xs text-slate-500 flex items-center gap-1"><MapPin size={11} /> a 1,2 km · abierta</p></div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {['9:00', '9:30', '10:00', '11:00'].map((h, i) => (
            <span key={h} className={`text-[11px] font-bold text-center rounded-lg py-1.5 ${i === 1 ? 'bg-vk text-white' : 'bg-slate-100 text-slate-600'}`}>{h}</span>
          ))}
        </div>
      </div>

      <div className="vk-flotar absolute left-10 bottom-0 w-72 rounded-3xl bg-white ring-1 ring-slate-100 p-4 shadow-2xl shadow-emerald-900/15" style={{ animationDelay: '-4s' }}>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">Finanzas e inventario</p>
          <Boxes size={15} className="text-slate-400" />
        </div>
        <p className="mt-1 text-2xl font-black text-slate-900">+28% <span className="text-xs font-bold text-slate-400">este mes</span></p>
        <div className="mt-2 flex items-end gap-1.5 h-16">
          {[38, 52, 44, 66, 58, 80, 92].map((h, i) => (
            <span key={i} className="vk-barra flex-1 rounded-t-md bg-gradient-to-t from-emerald-500 to-cyan-300" style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}

// Clasificados de vacantes en la página principal.
export function SeccionVacantes({ vacantes }) {
  const lista = (vacantes || []).slice(0, 6);
  return (
    <section id="vacantes" className="scroll-mt-20">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full"><Briefcase size={12} /> Vacantes</span>
          <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">Establecimientos que están contratando</h2>
          <p className="text-sm text-slate-500">Postúlate con tu hoja de vida de VISARKA en un toque.</p>
        </div>
        <a href="/vacantes" className="vk-presion text-sm font-extrabold text-blue-700 bg-blue-50 rounded-full px-4 py-2 inline-flex items-center gap-1">Ver todas <ChevronRight size={15} /></a>
      </div>
      {vacantes === null ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-44 rounded-3xl" />)}
        </div>
      ) : lista.length ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {lista.map((v) => <TarjetaVacante key={v.id} v={v} compacta />)}
        </div>
      ) : (
        <div className="mt-4 rounded-3xl bg-gradient-to-br from-emerald-50 to-cyan-50 ring-1 ring-emerald-100 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <span className="w-12 h-12 rounded-2xl bg-white text-emerald-600 flex items-center justify-center shadow-sm shrink-0"><Briefcase size={22} /></span>
          <div className="flex-1">
            <p className="font-black text-slate-900">Pronto verás aquí las vacantes de las barberías</p>
            <p className="text-sm text-slate-600">¿Tienes una barbería y buscas personal? Publica tu vacante gratis desde tu panel.</p>
          </div>
          <a href="/cliente?acceso=registro&destino=establecimiento" className="vk-presion bg-vk text-white font-extrabold text-sm px-4 py-2.5 rounded-full text-center">Publicar vacante</a>
        </div>
      )}
    </section>
  );
}
