import React, { useState } from 'react';
import {
  Wallet as IconoWallet, ChevronRight, Bike, CalendarDays, Crown, Lock, Sparkles, Store, Star, MapPin, TrendingUp,
} from 'lucide-react';
import { fmtDinero } from '../../components/ubicacion/moneda';
import EtiquetaJefe from '../../equipo/EtiquetaJefe';
import EtiquetaEmbajador from '../../equipo/EtiquetaEmbajador';
import RankingInicio from './RankingInicio';
import ModalCalificaciones from './ModalCalificaciones';
import { BannerNivel, InsigniaNivel, InsigniaVerificado } from '../../components/niveles/Niveles';
import CheckAzulPro from '../../components/verificacion/CheckAzulPro';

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

function Dato({ valor, etiqueta, cargando, onClick }) {
  const Caja = onClick ? 'button' : 'div';
  return (
    <Caja {...(onClick ? { type: 'button', onClick, 'aria-label': `Ver ${etiqueta}` } : {})}
      className={`flex-1 min-w-0 text-center px-1 ${onClick ? 'vk-presion cursor-pointer rounded-xl hover:bg-amber-50 transition py-0.5' : ''}`}>
      {cargando ? <span className="vk-esqueleto block h-4 w-12 mx-auto rounded-md" /> : <p className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">{valor}</p>}
      <p className={`text-[9.5px] font-semibold mt-0.5 truncate ${onClick ? 'text-amber-600 underline decoration-dotted underline-offset-2' : 'text-slate-500'}`}>{etiqueta}</p>
    </Caja>
  );
}

export default function InicioProfesional({
  barbero, nombre, foto, ciudad, pro, domiciliosOk = true, diasPro, calificacion, resumen,
  pendientesDomicilio = 0, modalidad = '', jefe, embajador, miId, miEstablecimiento = null, estadoNivel = null, onAviso,
  onIr, onEditarPerfil, onVerPro, onVerCliente,
}) {
  const [verCalificaciones, setVerCalificaciones] = useState(false);
  const cargando = !resumen?.listo;
  const moneda = (n) => fmtDinero(Math.round(n || 0));
  const vinculado = barbero?.establecimientoId && barbero?.estadoVinculacion === 'aceptado';
  const orden = modalidad === 'domicilio' ? ['domicilios', 'finanzas', 'agenda'] : ['finanzas', 'domicilios', 'agenda'];
  const meta = resumen?.meta;
  // Servicios finalizados desde que se creó la cuenta: manuales, establecimiento y domicilios.
  const servicios = cargando ? 0 : (resumen.serviciosTotales || 0);
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';

  const detalle = {
    finanzas: cargando ? null : moneda(resumen.quincena.ganancia),
    domicilios: !domiciliosOk ? 'Con check azul'
      : pendientesDomicilio > 0 ? `${pendientesDomicilio} esperando`
        : cargando ? null : `${resumen.domicilios.servicios} en quincena`,
    agenda: cargando ? null : `${resumen.hoy.servicios} hoy`,
  };

  return (
    <div className="space-y-3 pb-2">
      {/* Perfil compacto */}
      <section className="vk-aparecer relative bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
        <div aria-hidden className="absolute inset-x-0 top-0 h-14 bg-vk-intenso overflow-hidden">
          <div className="absolute -right-8 -top-10 w-32 h-32 rounded-full bg-white/10" />
          <div className="absolute left-1/3 -bottom-14 w-28 h-28 rounded-full bg-cyan-300/20" />
        </div>
        <div className="relative px-3.5 pt-3 pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-white/90 text-[11px] font-bold truncate">{saludo} ✨</span>
            <button type="button" onClick={onVerPro}
              className={`vk-presion shrink-0 px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${pro ? 'bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-900 shadow-md shadow-amber-400/30' : 'bg-white text-slate-900'}`}>
              <Crown size={12} /> {pro ? `Pro · ${diasPro} día${diasPro === 1 ? '' : 's'}` : 'Activar Pro'}
            </button>
          </div>
          <div className="mt-1.5 flex items-start gap-3">
            <button type="button" onClick={onEditarPerfil} aria-label="Ver mi perfil"
              className="vk-presion w-16 h-16 rounded-2xl overflow-hidden ring-[3px] ring-white shadow-lg bg-vk text-white text-lg font-black flex items-center justify-center shrink-0 cursor-pointer">
              {foto ? <img src={foto} alt={nombre} className="w-full h-full object-cover" /> : iniciales(nombre)}
            </button>
            <div className="min-w-0 flex-1 self-start pt-[1.4rem]">
              <h1 className="text-[15px] font-black text-slate-900 leading-tight min-w-0 break-words line-clamp-2">
                {nombre || 'Profesional'}
                {barbero?.verificado && <InsigniaVerificado tam={12} className="ml-1 align-[-3px]" />}
              </h1>
              {estadoNivel?.calc?.nivel.n > 0 && <InsigniaNivel nivel={estadoNivel.calc.nivel.n} className="mt-0.5" />}
              <div className="mt-0.5 flex items-center gap-1 flex-wrap text-[11px] font-semibold text-slate-500">
                {ciudad && <span className="inline-flex items-center gap-0.5"><MapPin size={11} /> {ciudad}</span>}
                {vinculado && (
                  <span className="inline-flex items-center gap-0.5 bg-violet-50 text-violet-700 font-extrabold px-1.5 py-0.5 rounded-full max-w-[10rem]">
                    <Store size={10} className="shrink-0" /> <span className="truncate">{barbero.establecimientoNombre || 'Establecimiento'}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
          {(jefe || embajador) && (
            <div className="flex flex-wrap gap-1.5 mt-2 origin-left scale-90">
              {jefe && <EtiquetaJefe />}
              {embajador && <EtiquetaEmbajador />}
            </div>
          )}

          {/* Cifras */}
          <div className="mt-2.5 flex items-stretch rounded-2xl bg-slate-50 ring-1 ring-slate-100 py-2 divide-x divide-slate-200">
            <Dato onClick={() => setVerCalificaciones(true)} valor={<span className="inline-flex items-center gap-1"><Star size={13} className="fill-amber-400 text-amber-400" />{calificacion ? calificacion.promedio.toFixed(1) : '—'}</span>}
              etiqueta={calificacion ? `${calificacion.total} calificaci${calificacion.total === 1 ? 'ón' : 'ones'}` : 'Sin calificaciones'} />
            <Dato cargando={cargando} valor={cargando ? '' : servicios.toLocaleString('es-CO')} etiqueta="Servicios finalizados" />
            <Dato cargando={cargando} valor={cargando ? '' : (resumen.puesto ? `#${resumen.puesto}` : '—')} etiqueta={`Ranking ${resumen?.alcance || ''}`.trim()} />
          </div>

          {meta && (
            <button type="button" onClick={() => onIr('finanzas')} className="vk-presion w-full mt-2 text-left cursor-pointer">
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span className="text-slate-600 inline-flex items-center gap-1"><TrendingUp size={12} className="text-emerald-600" /> Meta de la quincena</span>
                <span className={meta.adelantado ? 'text-emerald-600' : 'text-amber-600'}>{Math.round(meta.progreso)}% · {moneda(meta.meta)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-emerald-500 transition-[width] duration-700" style={{ width: `${Math.max(3, meta.progreso)}%` }} />
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Check azul: requisitos para verificar la cuenta */}
      <CheckAzulPro uid={miId} perfil={barbero} verif={resumen?.verif} onIr={(x) => (x === 'facturacion' ? onIr('finanzas') : onIr(x))} onEditarPerfil={onEditarPerfil} onAviso={onAviso} />

      {/* Nivel VISARKA */}
      <BannerNivel calc={estadoNivel?.calc} tipo="profesional" moneda={resumen?.moneda || 'COP'} tasas={estadoNivel?.tasas} cargando={cargando || !estadoNivel?.calc} compacto />

      {miEstablecimiento && (
        <a href="/panelestablecimientos" className="vk-presion vk-aparecer relative overflow-hidden flex items-center gap-3 rounded-3xl bg-gradient-to-br from-blue-900 via-blue-700 to-sky-500 text-white p-3.5 shadow-lg shadow-sky-500/20">
          <span className="absolute -right-6 -top-8 w-28 h-28 rounded-full bg-white/10" aria-hidden="true" />
          <span className="w-11 h-11 rounded-2xl bg-white/15 ring-1 ring-white/25 grid place-items-center shrink-0"><Store size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-black uppercase tracking-wider text-sky-100">Tu establecimiento</span>
            <span className="block font-extrabold truncate">{miEstablecimiento.nombre}</span>
          </span>
          <span className="relative shrink-0 inline-flex items-center gap-1 bg-white text-blue-800 text-xs font-extrabold rounded-full px-3 py-1.5">Ir al panel <ChevronRight size={14} /></span>
        </a>
      )}

      {/* Ranking compacto */}
      <RankingInicio miId={miId} barbero={barbero} ciudad={ciudad} onVerTodo={() => onIr('ranking')} />

      {/* Las tres secciones principales */}
      <section aria-label="Tus secciones" className="grid grid-cols-3 gap-2">
        {orden.map((id, i) => {
          const s = SECCIONES[id];
          const bloqueado = id === 'domicilios' && !domiciliosOk;
          const aviso = id === 'domicilios' && domiciliosOk && pendientesDomicilio > 0;
          return (
            <button key={id} type="button" onClick={() => onIr(id)}
              className="vk-aparecer vk-presion relative bg-white ring-1 ring-slate-200/80 rounded-2xl px-1.5 pt-3 pb-2.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col items-center text-center min-w-0"
              style={{ animationDelay: `${80 + i * 60}ms` }}>
              {i === 0 && modalidad && <span className="absolute top-1 right-1 text-[7px] font-extrabold uppercase tracking-wide bg-sky-50 text-sky-700 px-1 py-0.5 rounded-full">Para ti</span>}
              <span className={`relative w-10 h-10 rounded-xl bg-gradient-to-br ${s.fondo} text-white flex items-center justify-center shadow-md ${s.sombra}`}>
                <s.Icono size={19} />
                {aviso && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white animate-pulse">{pendientesDomicilio}</span>}
              </span>
              <span className="mt-1.5 flex items-center gap-0.5 text-[13px] font-black text-slate-900">
                {s.titulo}{bloqueado && <Lock size={11} className="text-slate-400" />}
              </span>
              {detalle[id] === null
                ? <span className="vk-esqueleto block h-3 w-14 mt-1 rounded-full" />
                : <span className={`mt-1 max-w-full truncate text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${s.suave}`}>{detalle[id]}</span>}
            </button>
          );
        })}
      </section>
      {verCalificaciones && (
        <ModalCalificaciones uid={miId} onCerrar={() => setVerCalificaciones(false)}
          onVerCliente={(ref) => { setVerCalificaciones(false); onVerCliente?.(ref); }} />
      )}
    </div>
  );
}