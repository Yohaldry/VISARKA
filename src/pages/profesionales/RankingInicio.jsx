import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useVerMontos, BotonVerMontos, MONTO_OCULTO } from '../../components/MontosRanking';
import { NivelRanking, NombreRanking } from '../../components/niveles/Niveles';
import { ChevronRight, Trophy, Crown } from 'lucide-react';
import { useRankingFacturacion, filtrarRanking, DIAS_RANKING, useEsAdmin } from '../../components/rankingFacturacion';
import FiltroAlcanceRanking from '../../components/FiltroAlcanceRanking';
import { Bandera } from '../../components/UbicacionRanking';
import { dineroCorto, paisDe, useTasasUSD } from '../../components/ubicacion/moneda';

// Colores de los tres primeros puestos (anillo del avatar y medalla).
const PODIO = [
  { anillo: 'from-amber-300 via-yellow-400 to-orange-500', medalla: 'bg-gradient-to-br from-amber-300 to-orange-500 text-white', brillo: 'shadow-amber-400/40' },
  { anillo: 'from-slate-200 via-slate-300 to-slate-500', medalla: 'bg-gradient-to-br from-slate-300 to-slate-500 text-white', brillo: 'shadow-slate-400/30' },
  { anillo: 'from-orange-200 via-amber-600 to-orange-800', medalla: 'bg-gradient-to-br from-amber-600 to-orange-800 text-white', brillo: 'shadow-orange-700/25' },
];
const iniciales = (n) => (n || 'P').split(' ').filter(Boolean).slice(0, 2).map((t) => t[0]).join('').toUpperCase();
const primerNombre = (n) => String(n || '').trim().split(/\s+/).slice(0, 2).join(' ');

/*
  Ranking compacto para el Inicio del profesional: tarjetitas que se deslizan
  con el top y filtros Equipo / Ciudad / País / Mundial.
  Montos y servicios solo los ve el admin o el jefe de operaciones.
*/
export default function RankingInicio({ miId, barbero, ciudad, onVerTodo }) {
  const vinculado = Boolean(barbero?.establecimientoId) && barbero?.estadoVinculacion === 'aceptado';
  const [alcance, setAlcance] = useState(vinculado ? 'establecimiento' : 'ciudad');
  useEffect(() => { if (!vinculado && alcance === 'establecimiento') setAlcance('ciudad'); }, [vinculado, alcance]);
  const base = useRankingFacturacion();
  const esAdmin = useEsAdmin();
  const [verMontos, alternarMontos] = useVerMontos();
  const tasas = useTasasUSD(alcance === 'mundo');
  const pais = barbero?.pais || '';
  const miCiudad = ciudad || barbero?.ciudad || '';
  const r = useMemo(() => filtrarRanking(base, {
    alcance, pais, ciudad: miCiudad, establecimientoId: vinculado ? barbero.establecimientoId : '', tasas,
  }), [base, alcance, pais, miCiudad, vinculado, barbero?.establecimientoId, tasas]);

  const miPuesto = r.filas.findIndex((f) => f.id === miId) + 1;
  const top = r.filas.slice(0, 10);
  // Si no estoy en el top 10, mi tarjeta va al final para que siempre me vea.
  const yo = miPuesto > 10 ? r.filas[miPuesto - 1] : null;
  const lugar = alcance === 'establecimiento' ? (barbero?.establecimientoNombre || 'tu equipo')
    : alcance === 'ciudad' ? (miCiudad || 'tu ciudad') : alcance === 'pais' ? paisDe(pais).id : 'VISARKA';

  const carril = useRef(null);
  useEffect(() => { carril.current?.scrollTo({ left: 0, behavior: 'smooth' }); }, [alcance]);

  const tarjeta = (f, puesto, i) => {
    const p = PODIO[puesto - 1];
    const soyYo = f.id === miId;
    return (
      <li key={f.id} style={{ animationDelay: `${i * 55}ms` }}
        className={`vk-aparecer snap-start shrink-0 w-[4.4rem] rounded-xl px-1 pt-2 pb-1.5 text-center relative ring-1 transition-transform hover:-translate-y-0.5
          ${soyYo ? 'bg-gradient-to-b from-blue-50 to-white ring-blue-300' : puesto === 1 ? 'bg-gradient-to-b from-amber-50 to-white ring-amber-200' : 'bg-white ring-slate-200/80'}`}>
        {puesto === 1 && <Crown size={12} className="absolute left-1/2 -translate-x-1/2 -top-1.5 text-amber-500 fill-amber-300 drop-shadow" />}
        <span className={`relative mx-auto block w-9 h-9 rounded-full p-[2px] bg-gradient-to-br ${p ? `${p.anillo} shadow-md ${p.brillo}` : soyYo ? 'from-blue-400 to-sky-500' : 'from-slate-200 to-slate-300'}`}>
          <span className="relative w-full h-full rounded-full overflow-hidden bg-vk text-white text-[10px] font-black ring-2 ring-white flex items-center justify-center">
            {iniciales(f.nombre)}
            {f.foto && <img src={f.foto} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} className="absolute inset-0 w-full h-full object-cover" />}
          </span>
          <span className={`absolute -bottom-1 -right-1 min-w-[16px] h-4 px-0.5 rounded-full text-[9px] font-black flex items-center justify-center ring-2 ring-white ${p ? p.medalla : soyYo ? 'bg-blue-600 text-white' : 'bg-slate-800 text-white'}`}>
            {puesto}
          </span>
        </span>
        <span className="flex justify-center mt-1 text-[10px] font-extrabold text-slate-900 leading-tight" title={f.nombre}><NombreRanking nombre={soyYo ? 'Tú' : primerNombre(f.nombre)} perfil={f.perfil} tamCheck={9} /></span>
        <NivelRanking perfil={f.perfil} className="mt-0.5 !text-[8px] !px-1 max-w-full" />
        <span className="mt-0.5 flex items-center justify-center gap-1 min-w-0 text-[8px] font-semibold text-slate-400">
          <Bandera pais={f.perfil?.pais} className="w-3 h-2" />
          <span className="truncate">{f.perfil?.ciudad || paisDe(f.perfil?.pais).id}</span>
        </span>
        {esAdmin && <span className="block mt-0.5 text-[9px] font-black text-emerald-700 tabular-nums truncate">{verMontos ? dineroCorto(f.facturado, r.moneda) : MONTO_OCULTO}</span>}
      </li>
    );
  };

  return (
    <section aria-label="Ranking" className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-3xl p-3 shadow-sm overflow-hidden" style={{ animationDelay: '60ms' }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-300 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-400/30 shrink-0"><Trophy size={13} /></span>
          <span className="min-w-0">
            <span className="block text-[13px] font-black text-slate-900 leading-tight truncate">{alcance === 'mundo' ? 'Top mundial' : `Top de ${lugar}`}</span>
            <span className="block text-[10px] font-bold text-slate-400">Últimos {DIAS_RANKING} días{miPuesto ? <> · <span className="text-blue-600">vas #{miPuesto}</span></> : ''}</span>
          </span>
        </div>
        {esAdmin && <BotonVerMontos ver={verMontos} onAlternar={alternarMontos} className="ml-auto" />}
        <button type="button" onClick={onVerTodo} className="vk-presion shrink-0 inline-flex items-center gap-0.5 text-[11px] font-extrabold text-blue-700 bg-blue-50 rounded-full pl-2.5 pr-1.5 py-1 cursor-pointer">
          Ver todo <ChevronRight size={13} />
        </button>
      </div>

      <FiltroAlcanceRanking valor={alcance} onCambiar={setAlcance} className="mt-2 sm:max-w-md"
        opciones={vinculado ? ['establecimiento', 'ciudad', 'pais', 'mundo'] : ['ciudad', 'pais', 'mundo']} />

      {base.cargando ? (
        <div className="mt-2 flex gap-1.5 overflow-hidden">{[0, 1, 2, 3].map((i) => <div key={i} className="vk-esqueleto shrink-0 w-[4.4rem] h-[5rem] rounded-xl" />)}</div>
      ) : top.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-4 text-center text-xs font-semibold text-slate-500">Aún nadie factura en {lugar} estos días. ¡Registra tus servicios y sé el primero! 🚀</p>
      ) : (
        <ol key={alcance} ref={carril} className="mt-2 -mx-3 px-3 pt-2 pb-0.5 flex gap-1.5 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {top.map((f, i) => tarjeta(f, i + 1, i))}
          {yo && (
            <>
              <li aria-hidden className="shrink-0 self-center text-slate-300 font-black px-0.5">···</li>
              {tarjeta(yo, miPuesto, top.length)}
            </>
          )}
        </ol>
      )}
      {alcance === 'mundo' && esAdmin && <p className="mt-1.5 text-[9px] text-slate-400 text-center">Montos convertidos a {r.moneda}.</p>}
    </section>
  );
}
