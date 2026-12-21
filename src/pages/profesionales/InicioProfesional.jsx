import React from 'react';
import {
  Wallet as IconoWallet, Bike, CalendarDays, ChevronRight, Crown, Lock, Tag, Users, Trophy,
  Link2, UserRound, Sparkles, Store, Star, MapPin, TrendingUp,
} from 'lucide-react';
import { fmtDinero } from '../../components/ubicacion/moneda';
import EtiquetaJefe from '../../equipo/EtiquetaJefe';
import EtiquetaEmbajador from '../../equipo/EtiquetaEmbajador';
import RankingInicio from './RankingInicio';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

/*
  Inicio del panel del profesional: un perfil tipo red social con lo más importante
  a la vista y tres caminos claros: Finanzas, Domicilios y Agenda.
*/
const SECCIONES = {
  finanzas: {
    titulo: 'Finanzas',
    texto: 'Registra tus servicios manuales y mira lo que facturas en tu establecimiento.',
    Icono: IconoWallet,
    fondo: 'from-emerald-500 to-teal-600',
    sombra: 'shadow-emerald-500/25',
    suave: 'bg-emerald-50 text-emerald-700',
  },
  domicilios: {
    titulo: 'Domicilios',
    texto: 'Solicitudes de clientes, servicios en curso y tus horas libres a domicilio.',
    Icono: Bike,
    fondo: 'from-orange-500 to-rose-500',
    sombra: 'shadow-orange-500/25',
    suave: 'bg-orange-50 text-orange-700',
  },
  agenda: {
    titulo: 'Agenda',
    texto: 'Todo lo registrado en un calendario: citas, finanzas y domicilios.',
    Icono: CalendarDays,
    fondo: 'from-indigo-500 to-violet-600',
    sombra: 'shadow-indigo-500/25',
    suave: 'bg-indigo-50 text-indigo-700',
  },
};

const iniciales = (n) => (n || 'P').split(' ').filter(Boolean).slice(0, 2).map((t) => t[0]).join('').toUpperCase();

function Dato({ valor, etiqueta, cargando }) {
  return (
    <div className="flex-1 min-w-0 text-center px-1">
      {cargando ? <span className="vk-esqueleto block h-5 w-16 mx-auto rounded-md" /> : <p className="text-base sm:text-lg font-black text-slate-900 leading-tight truncate">{valor}</p>}
      <p className="text-[11px] font-semibold text-slate-500 mt-0.5 truncate">{etiqueta}</p>
    </div>
  );
}

export default function InicioProfesional({
  barbero, nombre, foto, ciudad, especialidad, pro, diasPro, calificacion, resumen,
  pendientesDomicilio = 0, modalidad = '', jefe, embajador, miId,
  onIr, onEditarPerfil, onVerPro, onCopiarLink,
}) {
  const cargando = !resumen?.listo;
  const moneda = (n) => fmtDinero(Math.round(n || 0));
  const vinculado = barbero?.establecimientoId && barbero?.estadoVinculacion === 'aceptado';
  const orden = modalidad === 'domicilio' ? ['domicilios', 'finanzas', 'agenda'] : ['finanzas', 'domicilios', 'agenda'];
  const meta = resumen?.meta;
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';

  const detalle = {
    finanzas: cargando ? null : `${moneda(resumen.quincena.ganancia)} en tu ${resumen.quincena.nombre}`,
    domicilios: !pro ? 'Disponible con VISARKA Pro'
      : pendientesDomicilio > 0 ? `${pendientesDomicilio} solicitud${pendientesDomicilio === 1 ? '' : 'es'} esperando`
        : cargando ? null : `${resumen.domicilios.servicios} servicio${resumen.domicilios.servicios === 1 ? '' : 's'} esta quincena`,
    agenda: cargando ? null : `${resumen.hoy.servicios} registro${resumen.hoy.servicios === 1 ? '' : 's'} hoy`,
  };

  return (
    <div className="space-y-4 pb-2">
      {/* Perfil */}
      <section className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-[2rem] overflow-hidden shadow-sm">
        <div className="bg-vk-intenso h-24 sm:h-28 relative overflow-hidden">
          <div className="absolute -right-10 -top-14 w-48 h-48 rounded-full bg-white/10" />
          <div className="absolute left-1/4 -bottom-20 w-44 h-44 rounded-full bg-cyan-300/20" />
          <div className="absolute right-1/3 top-3 w-16 h-16 rounded-full bg-white/5" />
          <span className="absolute left-4 top-3.5 text-white/90 text-xs font-bold">{saludo} ✨ Este es tu espacio en VISARKA</span>
          <span className="absolute right-4 top-3 flex items-center gap-1.5 bg-white/15 ring-1 ring-white/25 text-white text-[10px] font-extrabold tracking-widest px-2.5 py-1 rounded-full">
            <img src={LOGO} alt="" className="w-3.5 h-3.5 object-contain bg-white rounded" /> VISARKA
          </span>
        </div>
        <div className="px-4 sm:px-5 pb-4 -mt-12 relative">
          <div className="flex items-end justify-between gap-3">
            <button type="button" onClick={onEditarPerfil} aria-label="Ver mi perfil"
              className="vk-presion relative w-24 h-24 rounded-[1.75rem] overflow-hidden ring-4 ring-white shadow-xl bg-vk text-white text-2xl font-black flex items-center justify-center shrink-0 cursor-pointer">
              {foto ? <img src={foto} alt={nombre} className="w-full h-full object-cover" /> : iniciales(nombre)}
            </button>
            <button type="button" onClick={onVerPro}
              className={`vk-presion mb-1 px-3.5 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${pro ? 'bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-900 shadow-md shadow-amber-400/30' : 'bg-slate-900 text-white'}`}>
              <Crown size={14} /> {pro ? `Pro · ${diasPro} día${diasPro === 1 ? '' : 's'}` : 'Activar Pro'}
            </button>
          </div>
          <div className="mt-2.5">
            <h1 className="text-xl font-black text-slate-900 leading-tight flex items-center gap-1.5 flex-wrap">
              {nombre || 'Profesional'}
              {pro && <span className="w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center" title="Profesional Pro"><Sparkles size={11} /></span>}
            </h1>
            <p className="text-[13px] text-slate-500 font-semibold mt-0.5 flex items-center gap-1 flex-wrap">
              {especialidad && <span>{especialidad}</span>}
              {especialidad && ciudad && <span className="text-slate-300">·</span>}
              {ciudad && <span className="inline-flex items-center gap-0.5"><MapPin size={12} /> {ciudad}</span>}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-[11px] font-extrabold px-2.5 py-1 rounded-full">
                <Star size={12} className="fill-amber-400 text-amber-400" /> {calificacion ? `${calificacion.promedio.toFixed(1)} (${calificacion.total})` : 'Sin calificaciones'}
              </span>
              {vinculado && (
                <span className="inline-flex items-center gap-1 bg-violet-50 text-violet-700 text-[11px] font-extrabold px-2.5 py-1 rounded-full max-w-full">
                  <Store size={12} className="shrink-0" /> <span className="truncate">{barbero.establecimientoNombre || 'Establecimiento'}</span>
                </span>
              )}
              {jefe && <EtiquetaJefe />}
              {embajador && <EtiquetaEmbajador />}
            </div>
          </div>

          {/* Cifras, como en un perfil social */}
          <div className="mt-4 flex items-stretch rounded-2xl bg-slate-50 ring-1 ring-slate-100 py-3 divide-x divide-slate-200">
            <Dato cargando={cargando} valor={cargando ? '' : moneda(resumen.hoy.ganancia)} etiqueta="Ganado hoy" />
            <Dato cargando={cargando} valor={cargando ? '' : moneda(resumen.quincena.ganancia)} etiqueta="Esta quincena" />
            <Dato cargando={cargando} valor={cargando ? '' : (resumen.puesto ? `#${resumen.puesto}` : '—')} etiqueta={`Ranking ${resumen?.alcance || ''}`.trim()} />
          </div>

          {meta && (
            <button type="button" onClick={() => onIr('finanzas')} className="vk-presion w-full mt-3 text-left cursor-pointer">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-600 inline-flex items-center gap-1"><TrendingUp size={13} className="text-emerald-600" /> Meta de la quincena</span>
                <span className={meta.adelantado ? 'text-emerald-600' : 'text-amber-600'}>{Math.round(meta.progreso)}% · {moneda(meta.meta)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-emerald-500 transition-[width] duration-700" style={{ width: `${Math.max(3, meta.progreso)}%` }} />
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Ranking compacto */}
      <RankingInicio miId={miId} barbero={barbero} ciudad={ciudad} onVerTodo={() => onIr('ranking')} />

      {/* Las tres secciones principales */}
      <section aria-label="Tus secciones">
        <h2 className="text-sm font-black text-slate-900 px-1 mb-2">¿Qué quieres hacer hoy?</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {orden.map((id, i) => {
            const s = SECCIONES[id];
            const bloqueado = id === 'domicilios' && !pro;
            const aviso = id === 'domicilios' && pro && pendientesDomicilio > 0;
            return (
              <button key={id} type="button" onClick={() => onIr(id)}
                className="vk-aparecer vk-presion group relative text-left bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer flex sm:flex-col items-center sm:items-start gap-3.5 overflow-hidden"
                style={{ animationDelay: `${80 + i * 70}ms` }}>
                <span className={`relative w-14 h-14 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br ${s.fondo} text-white flex items-center justify-center shadow-lg ${s.sombra} shrink-0`}>
                  <s.Icono size={24} />
                  {aviso && <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white animate-pulse">{pendientesDomicilio}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-base font-black text-slate-900">{s.titulo}</span>
                    {bloqueado && <Lock size={13} className="text-slate-400" />}
                    {i === 0 && modalidad && <span className="text-[9px] font-extrabold uppercase tracking-wider bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded-full">Para ti</span>}
                  </span>
                  <span className="block text-xs text-slate-500 font-medium leading-snug mt-0.5">{s.texto}</span>
                  {detalle[id] === null
                    ? <span className="vk-esqueleto block h-4 w-28 mt-2 rounded-full" />
                    : <span className={`inline-block mt-2 text-[11px] font-extrabold px-2 py-0.5 rounded-full ${s.suave}`}>{detalle[id]}</span>}
                </span>
                <ChevronRight size={18} className="text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition sm:absolute sm:right-4 sm:top-5 shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Accesos rápidos */}
      <section aria-label="Accesos rápidos" className="vk-aparecer" style={{ animationDelay: '320ms' }}>
        <h2 className="text-sm font-black text-slate-900 px-1 mb-2">Accesos rápidos</h2>
        <div className="grid grid-cols-5 gap-2">
          {[
            ['servicios', 'Servicios', Tag, 'bg-sky-50 text-sky-600'],
            ['clientes', 'Clientes', Users, 'bg-blue-50 text-blue-600'],
            ['ranking', 'Ranking', Trophy, 'bg-amber-50 text-amber-600'],
            ['link', 'Mi link', Link2, 'bg-emerald-50 text-emerald-600'],
            ['perfil', 'Perfil', UserRound, 'bg-violet-50 text-violet-600'],
          ].map(([id, texto, Icono, color]) => (
            <button key={id} type="button" onClick={() => (id === 'link' ? onCopiarLink() : onIr(id))}
              className="vk-presion bg-white ring-1 ring-slate-200/80 rounded-2xl py-3 px-1 flex flex-col items-center gap-1.5 cursor-pointer hover:shadow-md transition-shadow">
              <span className={`w-10 h-10 rounded-full flex items-center justify-center ${color}`}><Icono size={18} /></span>
              <span className="text-[11px] font-bold text-slate-700 truncate max-w-full">{texto}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
