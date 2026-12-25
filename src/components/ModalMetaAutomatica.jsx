import React from 'react';
import { Target, TrendingUp, TrendingDown, X, Coffee } from 'lucide-react';
import { fmtDinero } from './ubicacion/moneda';

// Meta automática de la quincena: análisis, avance y quincenas anteriores.
export default function ModalMetaAutomatica({ m, onCerrar, quien = 'tu', onEditarDescanso }) {
  const f = (v) => fmtDinero(v);
  const pctEsperado = m.listo ? Math.min(100, (m.esperado / m.meta) * 100) : 0;
  return (
    <div className="vk-capa fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="vk-aparecer w-full max-w-md bg-white rounded-[2rem] shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col text-slate-800">
        <div className="relative bg-gradient-to-br from-blue-700 via-sky-600 to-cyan-500 text-white px-5 pt-5 pb-6">
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-sky-100 flex items-center gap-1.5"><Target size={13} /> Meta automática · {m.actual.nombre}</p>
          {m.listo ? (
            <>
              <p className="text-3xl font-black mt-1 tabular-nums">{f(m.meta)}</p>
              <p className="text-xs text-sky-50 mt-0.5">{m.aumento >= 0 ? '+' : ''}{m.aumento}% sobre tu promedio reciente de {f(m.base)}</p>
              {m.pisoUltima ? <p className="text-[11px] text-sky-100/90 mt-0.5">Nunca menos que tu última quincena ({f(m.ultimaQuincena)})</p>
                : m.ajustePorDescanso ? <p className="text-[11px] text-sky-100/90 mt-0.5">Ajustada a tus {m.descanso?.diasTrabajo} días de trabajo</p> : null}
              <div className="mt-4 relative h-3 rounded-full bg-white/25 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-white to-emerald-200 transition-[width] duration-700" style={{ width: `${m.progreso}%` }} />
              </div>
              <div className="relative h-0">
                <span className="absolute -top-4 w-0.5 h-4 bg-amber-300" style={{ left: `${pctEsperado}%` }} title="Lo esperado a hoy" />
              </div>
              <div className="flex justify-between text-[11px] font-bold mt-1.5">
                <span>Llevas {f(m.ganado)} · {Math.round(m.progreso)}%</span>
                <span className="text-amber-100">▮ esperado hoy {f(m.esperado)}</span>
              </div>
            </>
          ) : (
            <p className="text-lg font-black mt-2 leading-snug">Estamos conociendo tu ritmo</p>
          )}
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {onEditarDescanso && (
            <button type="button" onClick={onEditarDescanso} className="vk-presion w-full flex items-center gap-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-2.5 text-left cursor-pointer">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0"><Coffee size={16} /></span>
              <span className="flex-1 min-w-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Días de descanso</span>
                <span className="block text-sm font-bold text-amber-950">{m.descanso?.definido ? `${m.descanso.cantidad} ${m.descanso.cantidad === 1 ? 'día' : 'días'} · trabajas ${m.descanso.diasTrabajo}` : 'Sin definir · la meta cuenta todos los días'}</span>
              </span>
              <span className="text-xs font-extrabold text-orange-600">Editar</span>
            </button>
          )}
          {m.listo ? (
            <>
              <div className={`rounded-2xl px-4 py-3 flex items-start gap-3 ${m.falta <= 0 ? 'bg-emerald-50 text-emerald-900' : m.adelantado ? 'bg-sky-50 text-sky-900' : 'bg-amber-50 text-amber-900'}`}>
                {m.falta <= 0 || m.adelantado ? <TrendingUp size={20} className="shrink-0 mt-0.5" /> : <TrendingDown size={20} className="shrink-0 mt-0.5" />}
                <p className="text-sm font-semibold leading-snug">
                  {m.falta <= 0
                    ? `¡Meta cumplida! Ya superaste la quincena por ${f(m.ganado - m.meta)}. La próxima meta subirá contigo.`
                    : m.adelantado
                      ? `Vas avanzando: estás ${f(m.diferencia)} por encima de lo esperado a hoy. Sigue así.`
                      : `Vas ${f(Math.abs(m.diferencia))} por debajo de lo esperado a hoy. Con ${f(m.porDia)} diarios la alcanzas.`}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  ['Te falta', f(m.falta)],
                  ['Necesitas por día', f(m.porDia)],
                  ['Proyección al cierre', f(m.proyeccion)],
                  ['Días restantes', `${m.restantes} de ${m.actual.dias}`],
                ].map(([k, v]) => (
                  <div key={k} className="bg-slate-50 rounded-2xl px-3.5 py-2.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">{k}</p>
                    <p className="text-sm font-black text-slate-900 tabular-nums">{v}</p>
                  </div>
                ))}
              </div>
              {m.racha > 0 && <p className="text-xs font-bold text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">🔥 Llevas {m.racha} quincena{m.racha > 1 ? 's' : ''} seguida{m.racha > 1 ? 's' : ''} cumpliendo tu meta</p>}
            </>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">{quien === 'establecimiento' ? 'La meta de tu establecimiento' : 'Tu meta'} se calcula sola cuando cierres tu primera quincena con servicios registrados. Llevas {f(m.ganado)} en esta quincena.</p>
          )}

          {m.historial.length > 0 && (
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 mb-2">Quincenas anteriores</p>
              <ul className="space-y-1.5">
                {m.historial.slice(0, 4).map((h) => (
                  <li key={h.idx} className="flex items-center gap-3 bg-slate-50 rounded-xl px-3 py-2">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${h.cumplida === null ? 'bg-slate-200 text-slate-500' : h.cumplida ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-600'}`}>{h.cumplida === null ? '·' : h.cumplida ? '✓' : '✗'}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-bold text-slate-800">{h.nombre} {h.anio}</span>
                      <span className="block text-[11px] text-slate-500">{h.meta ? `Meta ${f(h.meta)}` : 'Sin meta (primer registro)'}</span>
                    </span>
                    <span className="text-sm font-black tabular-nums text-slate-900">{f(h.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed bg-sky-50/60 rounded-xl px-3 py-2.5">
            💡 VISARKA analiza {quien === 'establecimiento' ? 'las últimas quincenas de tu establecimiento (lo que le queda después de comisiones)' : 'tus últimas quincenas'} y te propone una meta entre 20% y 30% más alta: si vienes creciendo el reto es del 30%, si bajaste es del 20%. La meta se ajusta sola cada quincena.
          </p>
          <button type="button" onClick={onCerrar} className="vk-presion w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Entendido</button>
        </div>
      </div>
    </div>
  );
}
