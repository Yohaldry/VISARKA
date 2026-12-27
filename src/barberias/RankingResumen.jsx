import React, { useMemo, useState } from 'react';
import { useVerMontos, BotonVerMontos, MONTO_OCULTO } from '../components/MontosRanking';
import { NivelRanking, NombreRanking } from '../components/niveles/Niveles';
import { ChevronDown, Trophy } from 'lucide-react';
import { useRankingFacturacion, filtrarRanking, DIAS_RANKING, useEsAdmin } from '../components/rankingFacturacion';
import UbicacionRanking from '../components/UbicacionRanking';
import FiltroAlcanceRanking from '../components/FiltroAlcanceRanking';
import { dineroCorto, fmtDinero, paisDe, useTasasUSD } from '../components/ubicacion/moneda';

const MEDALLAS = ['🏆', '🥈', '🥉'];

// Vista pequeña del ranking en el Resumen: por defecto solo los profesionales del establecimiento;
// también por ciudad, país o mundial (los montos de otros países se convierten a la moneda del establecimiento).
export default function RankingResumen({ establecimiento, equipo, ocultarMontos = false }) {
  const [alcance, setAlcance] = useState('establecimiento');
  const [todos, setTodos] = useState(false);
  const base = useRankingFacturacion();
  const esAdmin = useEsAdmin();
  const [verMontos, alternarMontos] = useVerMontos();
  const tasas = useTasasUSD(alcance === 'mundo');
  const idsEquipo = useMemo(() => new Set((equipo || []).map((b) => b.id)), [equipo]);
  const r = useMemo(() => filtrarRanking(base, {
    alcance, pais: establecimiento?.pais, ciudad: establecimiento?.ciudad, equipoIds: idsEquipo, tasas,
  }), [base, alcance, establecimiento?.pais, establecimiento?.ciudad, idsEquipo, tasas]);
  const filas = todos ? r.filas : r.filas.slice(0, 5);
  const lugar = alcance === 'establecimiento' ? (establecimiento?.nombre || 'tu equipo') : alcance === 'ciudad' ? (establecimiento?.ciudad || 'tu ciudad') : alcance === 'pais' ? paisDe(establecimiento?.pais).id : 'todo VISARKA';

  return (
    <section className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-600 flex items-center gap-1.5"><Trophy size={13} /> Ranking · {DIAS_RANKING} días</p>
          <h3 className="text-base font-black text-slate-900 truncate">Top de {lugar}</h3>
        </div>
        {esAdmin && !ocultarMontos && <BotonVerMontos ver={verMontos} onAlternar={alternarMontos} className="self-start" />}
        <FiltroAlcanceRanking valor={alcance} onCambiar={(v) => { setAlcance(v); setTodos(false); }} opciones={['establecimiento', 'ciudad', 'pais', 'mundo']} className="w-full sm:w-auto sm:min-w-[19rem]" />
      </div>

      {base.cargando ? (
        <div className="mt-3 space-y-2">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-12 rounded-2xl" />)}</div>
      ) : r.filas.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">Aún no hay facturación en {lugar} en los últimos {DIAS_RANKING} días.</p>
      ) : (
        <ol key={alcance} className="mt-3 space-y-1.5">
          {filas.map((f, i) => {
            const propio = idsEquipo.has(f.id);
            return (
              <li key={f.id} style={{ animationDelay: `${i * 45}ms` }}
                className={`vk-aparecer flex items-center gap-2.5 rounded-2xl px-3 py-2 ring-1 transition ${propio && alcance !== 'establecimiento' ? 'bg-blue-50 ring-blue-200' : i === 0 ? 'bg-gradient-to-r from-amber-50 to-white ring-amber-200' : 'bg-white ring-slate-100'}`}>
                <span className="w-6 text-center text-sm font-black text-slate-400 shrink-0">{MEDALLAS[i] || `${i + 1}`}</span>
                <span className="w-9 h-9 rounded-full overflow-hidden bg-vk text-white text-[11px] font-black flex items-center justify-center shrink-0">
                  {f.foto ? <img src={f.foto} alt="" loading="lazy" className="w-full h-full object-cover" /> : f.nombre.split(' ').slice(0, 2).map((t) => t[0]).join('').toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 min-w-0 text-sm font-extrabold text-slate-900"><NombreRanking nombre={f.nombre} perfil={f.perfil} /><NivelRanking perfil={f.perfil} className="shrink-0" />{propio && alcance !== 'establecimiento' && <span className="ml-1.5 text-[9px] font-black uppercase text-blue-700 bg-blue-100 rounded-full px-1.5 py-0.5 align-middle">Tu equipo</span>}</span>
                  {(propio || esAdmin) && !ocultarMontos && <span className="block text-[11px] font-semibold text-slate-500 truncate">{f.servicios} servicio{f.servicios === 1 ? '' : 's'}</span>}
                  <UbicacionRanking perfil={f.perfil} />
                </span>
                {(propio || esAdmin) && !ocultarMontos ? (
                  <span className="text-right shrink-0">
                    <span className="block text-sm font-black text-slate-900 tabular-nums" title={propio || verMontos ? fmtDinero(f.facturado, r.moneda) : ''}>{propio || verMontos ? dineroCorto(f.facturado, r.moneda) : MONTO_OCULTO}</span>
                    <span className="block text-[9px] font-bold text-slate-400">{f.participacion}%{f.convertido ? ` · desde ${f.monedaOrigen}` : ''}</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-black text-slate-400 shrink-0">#{i + 1}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {r.filas.length > 5 && (
        <button type="button" onClick={() => setTodos((v) => !v)} className="vk-presion mt-2 mx-auto flex items-center gap-1 text-xs font-bold text-blue-700 cursor-pointer">
          {todos ? 'Ver menos' : `Ver los ${r.filas.length}`} <ChevronDown size={14} className={`transition-transform ${todos ? 'rotate-180' : ''}`} />
        </button>
      )}
      {alcance === 'mundo' && esAdmin && <p className="mt-2 text-[10px] text-slate-400 text-center">Montos convertidos a {r.moneda} con la tasa del día.</p>}
    </section>
  );
}
