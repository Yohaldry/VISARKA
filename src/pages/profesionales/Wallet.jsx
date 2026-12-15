import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRankingFacturacion, useEsAdmin, pesosRanking, DIAS_RANKING } from '../../components/rankingFacturacion';
import { analizarMetas } from './metasAutomaticas';
import { Crown, Target, TrendingUp, TrendingDown, HandCoins, Tag, Plus, Wallet as WalletIcon, Calendar, Eye, Edit3, Trash2, Clock, User, Scissors, CheckCircle2, Percent, Layers, ChevronRight, AlertTriangle, X, Home, Edit2, EyeOff } from 'lucide-react';
import { db, auth } from '../../components/firebase';
import NumeroAnimado from '../../components/NumeroAnimado';
import { collection, getDoc, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where, setDoc } from 'firebase/firestore';
import { GRUPOS_SERVICIO, grupoServicio, normalizarServicio } from '../../components/cartaPrecios';
import { choca, duracionDeSeleccion, huecosLibres, ocupadosDelDia } from './agendaBarberia/ocupacion';
import { horaCorta } from './agendaBarberia/utilAgenda';
import { minutosDe } from '../../barberias/utilBarberia';
import { moneda, fmtDinero, useTasaBs, paisDe } from '../../components/ubicacion/moneda';

const aHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;


// Citas que agenda una barbería: cuentan para el barbero solo al finalizar y por su comisión.
const esCitaBarberia = (c) => c?.origen === 'barberia';

const esEstadoDomicilioFinalizado = (estado) => {
  const est = (estado || '').toLowerCase().trim();
  return est === 'finalizada' || est === 'finalizado';
};

// Centra una tarjeta dentro del carrusel moviendo solo el carrusel. scrollIntoView
// desplazaba también los contenedores padres y en PC dejaba la vista cortada.
const centrarEnCarrusel = (contenedor, elemento, behavior = 'smooth') => {
  if (!contenedor || !elemento) return;
  const c = contenedor.getBoundingClientRect();
  const e = elemento.getBoundingClientRect();
  contenedor.scrollBy({ left: (e.left + e.width / 2) - (c.left + c.width / 2), behavior });
};

// Curva suave que pasa por todos los puntos sin pasarse por encima ni por debajo.
const curvaSuave = (pts) => {
  if (!pts.length) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const c1y = Math.min(maxY, Math.max(minY, p1.y + (p2.y - p0.y) / 6));
    const c2y = Math.min(maxY, Math.max(minY, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${c1y}, ${p2.x - (p3.x - p1.x) / 6} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
};

const TEMAS_QUINCENA = {
  curso: {
    tarjeta: 'bg-vk-intenso text-white shadow-lg shadow-blue-700/25',
    etiqueta: 'bg-white/20 text-white', chip: 'En curso',
    texto: 'text-white', sub: 'text-sky-100/90', linea: '#ffffff', area: '#ffffff', dom: '#a5f3fc',
    ojo: 'text-white/90 hover:bg-white/15',
  },
  cerrada: {
    tarjeta: 'bg-white ring-1 ring-slate-200/80 shadow-sm hover:shadow-md',
    etiqueta: 'bg-emerald-50 text-emerald-700', chip: 'Cerrada',
    texto: 'text-slate-900', sub: 'text-slate-500', linea: '#2563eb', area: '#0ea5e9', dom: '#0f172a',
    ojo: 'text-slate-500 hover:bg-slate-100',
  },
  vacia: {
    tarjeta: 'bg-white/70 ring-1 ring-slate-200/70',
    etiqueta: 'bg-slate-100 text-slate-500', chip: 'Sin mov.',
    texto: 'text-slate-500', sub: 'text-slate-400', linea: '#cbd5e1', area: '#cbd5e1', dom: '#94a3b8',
    ojo: 'text-slate-400 hover:bg-slate-100',
  },
};

const TarjetaQuincena = ({ q, titulo, rango, verMonto, onToggleMonto, onAbrir }) => {
  const tema = TEMAS_QUINCENA[q.enCurso ? 'curso' : q.sinMovimiento ? 'vacia' : 'cerrada'];
  const idGrad = `grad-${q.id}`;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onAbrir}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAbrir(); } }}
      className={`vk-presion text-left px-2.5 py-2 rounded-2xl relative overflow-hidden cursor-pointer ${tema.tarjeta}`}
    >
      <span className={`block text-[11px] font-extrabold truncate ${tema.texto}`}>{titulo}</span>
      <div className="flex items-center justify-between gap-1 mt-0.5">
        <span className={`text-[9px] font-semibold truncate ${tema.sub}`}>{rango}</span>
        <span className={`text-[8px] font-bold px-1.5 py-px rounded-full shrink-0 inline-flex items-center gap-1 whitespace-nowrap ${tema.etiqueta}`}>
          {q.enCurso && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
          {tema.chip}
        </span>
      </div>

      <svg viewBox="0 0 120 26" preserveAspectRatio="none" className="w-full h-6 mt-1 overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={idGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tema.area} stopOpacity={q.enCurso ? 0.45 : 0.35} />
            <stop offset="100%" stopColor={tema.area} stopOpacity="0" />
          </linearGradient>
        </defs>
        {q.grafico?.areaD && <path d={q.grafico.areaD} fill={`url(#${idGrad})`} />}
        {q.grafico?.domicilioPathD && q.datos.some(d => d.domicilioMonto > 0) && (
          <path d={q.grafico.domicilioPathD} fill="none" stroke={tema.dom} strokeWidth="1.4" strokeDasharray="3,2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        )}
        {q.grafico?.pathD && <path d={q.grafico.pathD} fill="none" stroke={tema.linea} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
      </svg>

      <div className="flex items-end justify-between gap-1 mt-1">
        <span className={`text-[9px] font-semibold ${tema.sub}`}>{q.serv} serv.</span>
        <span className="flex items-center gap-1 min-w-0">
          <span className={`text-xs font-black truncate ${tema.texto}`}>
            {verMonto ? <NumeroAnimado valor={q.total} /> : '••••'}
          </span>
          <span
            role="button"
            tabIndex={0}
            aria-label={verMonto ? 'Ocultar monto' : 'Ver monto'}
            onClick={(e) => { e.stopPropagation(); onToggleMonto(); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onToggleMonto(); } }}
            className={`p-1 rounded-lg transition cursor-pointer shrink-0 ${tema.ojo}`}
          >
            {verMonto ? <EyeOff size={12} /> : <Eye size={12} />}
          </span>
        </span>
      </div>
    </div>
  );
};

// Barras por día de la quincena (manual y domicilios apilados) con la meta diaria.
// Meta automática de la quincena: análisis, avance y quincenas anteriores.
const ModalMetaAutomatica = ({ m, onCerrar }) => {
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
              <p className="text-xs text-sky-50 mt-0.5">+{m.aumento}% sobre tu promedio reciente de {f(m.base)}</p>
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
            <p className="text-sm text-slate-600 leading-relaxed">Tu meta se calcula sola cuando cierres tu primera quincena con servicios registrados. Llevas {f(m.ganado)} en esta quincena.</p>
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
            💡 VISARKA analiza tus últimas quincenas y te propone una meta entre 20% y 30% más alta: si vienes creciendo el reto es del 30%, si bajaste es del 20%. La meta se ajusta sola cada quincena.
          </p>
          <button type="button" onClick={onCerrar} className="vk-presion w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Entendido</button>
        </div>
      </div>
    </div>
  );
};

const GraficoBarrasQuincena = ({ datos, maximo, meta, apilarDomicilios, diaSeleccionado, onDia, esDescanso }) => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const tope = Math.max(maximo || 0, 1);
  const pct = (v) => Math.min(100, (Number(v) || 0) / tope * 100);
  return (
    <div>
      <div className="relative h-40">
        {[0.25, 0.5, 0.75].map(f => (
          <div key={f} className="absolute left-0 right-0 border-t border-slate-100" style={{ bottom: `${f * 100}%` }} />
        ))}
        {meta > 0 && (
          <div className="absolute left-0 right-0 z-10 border-t-2 border-dashed border-emerald-400 pointer-events-none" style={{ bottom: `${pct(meta)}%` }}>
            <span className="absolute right-0 -top-6 text-[10px] font-extrabold bg-emerald-500 text-white px-2 py-0.5 rounded-full shadow-sm">
              Meta ${Number(meta).toLocaleString('es-CO')}
            </span>
          </div>
        )}
        <div className="absolute inset-0 flex items-end gap-[3px] sm:gap-1.5">
          {datos.map((d, i) => {
            const total = Number(d.monto) || 0;
            const dom = apilarDomicilios ? Number(d.domicilioMonto) || 0 : 0;
            const cumple = meta > 0 && total >= meta;
            const descanso = total === 0 && esDescanso?.(d.dia);
            const activo = diaSeleccionado === d.dia;
            const alto = total > 0 ? Math.max(pct(total), 4) : 3;
            return (
              <button
                key={d.dia}
                type="button"
                onClick={() => onDia?.(d.dia)}
                aria-label={`Día ${d.dia}: $${total.toLocaleString('es-CO')}`}
                className="flex-1 h-full flex flex-col justify-end cursor-pointer group"
              >
                <div
                  className={`w-full rounded-t-lg rounded-b-sm overflow-hidden flex flex-col justify-end transition-[height,opacity] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:opacity-90 ${activo ? 'ring-2 ring-offset-1 ring-blue-500' : ''}`}
                  style={{ height: visible ? `${alto}%` : '0%', transitionDelay: `${i * 22}ms` }}
                >
                  {total > 0 ? (
                    <>
                      <div className={`w-full flex-1 ${cumple ? 'bg-gradient-to-t from-emerald-500 to-emerald-300' : 'bg-gradient-to-t from-blue-600 via-sky-500 to-cyan-300'}`} />
                      {dom > 0 && <div className="w-full bg-indigo-900" style={{ height: `${(dom / total) * 100}%` }} />}
                    </>
                  ) : (
                    <div className={`w-full h-full ${descanso ? 'bg-amber-300' : 'bg-slate-200'}`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-[3px] sm:gap-1.5 mt-1.5">
        {datos.map(d => (
          <span key={d.dia} className={`flex-1 text-center text-[9px] font-bold tabular-nums ${diaSeleccionado === d.dia ? 'text-blue-700' : 'text-slate-400'}`}>{d.dia}</span>
        ))}
      </div>
    </div>
  );
};

const MesCarruselItem = React.memo(({
  mesData,
  setQuincenaActivaModal,
  anioActual,
  mesActual,
  diaActual,
  onMesVisible,
  generarPathYCoordenadas,
  ingresosMesActual,
  citasMesActual,
  cacheMesesQuincenas
}) => {
  const [verMontoQ1, setVerMontoQ1] = useState(false);
  const [verMontoQ2, setVerMontoQ2] = useState(false);
  const itemRef = useRef(null);

  useEffect(() => {
    if (mesData.esMesActual || !itemRef.current || !onMesVisible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            onMesVisible(mesData.anioQ, mesData.mesQ);
          }
        });
      },
      { threshold: 0.15 }
    );
    observer.observe(itemRef.current);
    return () => observer.disconnect();
  }, [mesData.esMesActual, mesData.anioQ, mesData.mesQ, onMesVisible]);

  const claveMes = `${mesData.anioQ}-${mesData.mesQ}`;
  const datosExtraMes = cacheMesesQuincenas[claveMes];

  const obtenerDatosMes = useCallback((diaInicio, diaFin) => {
    const origenIngresos = mesData.esMesActual
      ? ingresosMesActual
      : (datosExtraMes?.ingresos || []);
    const origenCitas = mesData.esMesActual
      ? citasMesActual
      : (datosExtraMes?.citas || []);

    const dias = [];
    for (let d = diaInicio; d <= diaFin; d++) {
      const serviciosDia = (origenIngresos || []).filter(s => {
        const rawFecha = s.fecha || s.date || s.createdAt || s.created_at;
        if (!rawFecha) return false;
        let dS = 0, mS = -1, aS = 0;
        if (typeof rawFecha === 'string') {
          const limpia = rawFecha.split('T')[0];
          if (limpia.includes('-')) {
            const partes = limpia.split('-');
            aS = parseInt(partes[0], 10);
            mS = parseInt(partes[1], 10) - 1;
            dS = parseInt(partes[2], 10);
          }
        }
        if (dS === 0) {
          const fechaObj = new Date(rawFecha);
          if (!isNaN(fechaObj.getTime())) {
            aS = fechaObj.getFullYear();
            mS = fechaObj.getMonth();
            dS = fechaObj.getDate();
          }
        }
        return dS === d && mS === mesData.mesQ && aS === mesData.anioQ;
      });

      const totalManualDia = serviciosDia
        .filter(curr => !curr.esDomicilio)
        .reduce((acc, curr) => {
          const val = (curr.ganancias !== undefined && !isNaN(Number(curr.ganancias)))
            ? Number(curr.ganancias)
            : (Number(curr.total) || Number(curr.precio) || Number(curr.valor) || 0);
          return acc + val;
        }, 0);

      const domicilioDia = serviciosDia
        .filter(curr => curr.esDomicilio && esEstadoDomicilioFinalizado(curr.estado))
        .reduce((acc, curr) => {
          const val = (curr.ganancias !== undefined && !isNaN(Number(curr.ganancias)))
            ? Number(curr.ganancias)
            : (Number(curr.total) || Number(curr.precio) || Number(curr.valor) || 0);
          return acc + val;
        }, 0);

      const tieneDomicilioFinalizado = (origenCitas || []).some(c => {
        if (!esEstadoDomicilioFinalizado(c.estado)) return false;
        const rawFecha = c.fecha || c.date || c.createdAt || c.created_at;
        if (!rawFecha) return false;
        let dC = 0, mC = -1, aC = 0;
        if (typeof rawFecha === 'string') {
          const limpia = rawFecha.split('T')[0];
          if (limpia.includes('-')) {
            const partes = limpia.split('-');
            aC = parseInt(partes[0], 10);
            mC = parseInt(partes[1], 10) - 1;
            dC = parseInt(partes[2], 10);
          }
        }
        if (dC === 0) {
          const fechaObj = new Date(rawFecha);
          if (!isNaN(fechaObj.getTime())) {
            aC = fechaObj.getFullYear();
            mC = fechaObj.getMonth();
            dC = fechaObj.getDate();
          }
        }
        return dC === d && mC === mesData.mesQ && aC === mesData.anioQ;
      });

      dias.push({
        dia: d,
        monto: totalManualDia,
        domicilioMonto: domicilioDia,
        serviciosCount: serviciosDia.reduce((acc, s) => acc + cantidadServiciosDe(s), 0),
        tieneDomicilioFinalizado
      });
    }
    return dias;
  }, [mesData.esMesActual, mesData.mesQ, mesData.anioQ, ingresosMesActual, citasMesActual, datosExtraMes]);

  const datosQ1Mes = useMemo(() => obtenerDatosMes(1, 15), [obtenerDatosMes]);
  const totalQ1Mes = useMemo(() => datosQ1Mes.reduce((acc, curr) => acc + curr.monto, 0), [datosQ1Mes]);
  const servQ1Mes = useMemo(() => datosQ1Mes.reduce((acc, curr) => acc + curr.serviciosCount, 0), [datosQ1Mes]);
  const esQ1EnCurso = (mesData.anioQ === anioActual && mesData.mesQ === mesActual && diaActual <= 15);

  const datosQ2Mes = useMemo(() => obtenerDatosMes(16, mesData.ultimoDia), [obtenerDatosMes, mesData.ultimoDia]);
  const totalQ2Mes = useMemo(() => datosQ2Mes.reduce((acc, curr) => acc + curr.monto, 0), [datosQ2Mes]);
  const servQ2Mes = useMemo(() => datosQ2Mes.reduce((acc, curr) => acc + curr.serviciosCount, 0), [datosQ2Mes]);
  const esQ2EnCurso = (mesData.anioQ === anioActual && mesData.mesQ === mesActual && diaActual > 15);

  const q1 = {
    id: `q1-${mesData.anioQ}-${mesData.mesQ}`,
    titulo: `1ra Q • ${mesData.nombreMesMayus}`,
    datos: datosQ1Mes,
    total: totalQ1Mes,
    serv: servQ1Mes,
    grafico: generarPathYCoordenadas(datosQ1Mes),
    enCurso: esQ1EnCurso,
    sinMovimiento: totalQ1Mes === 0 && !esQ1EnCurso
  };

  const q2 = {
    id: `q2-${mesData.anioQ}-${mesData.mesQ}`,
    titulo: `2da Q • ${mesData.nombreMesMayus}`,
    datos: datosQ2Mes,
    total: totalQ2Mes,
    serv: servQ2Mes,
    grafico: generarPathYCoordenadas(datosQ2Mes),
    enCurso: esQ2EnCurso,
    sinMovimiento: totalQ2Mes === 0 && !esQ2EnCurso
  };

  const mesCorto = mesData.nombreMesMayus.slice(0, 3).toLowerCase();
  const abrir = (q) => setQuincenaActivaModal({
    titulo: q.titulo,
    datos: q.datos,
    total: q.total,
    serv: q.serv,
    grafico: q.grafico,
    anioRef: mesData.anioQ,
    mesRef: mesData.mesQ,
    ingresosRef: mesData.esMesActual ? ingresosMesActual : (datosExtraMes?.ingresos || [])
  });

  return (
    <div
      ref={itemRef}
      key={mesData.mesId}
      id={mesData.esMesActual ? 'mes-actual-carrusel' : undefined}
      dir="ltr"
      className="min-w-[calc(100%-12px)] sm:min-w-[calc(50%-6px)] flex-1 grid grid-cols-2 gap-2.5 snap-start"
    >
      <TarjetaQuincena
        q={q1}
        titulo="1ra quincena"
        rango={`1 – 15 ${mesCorto}`}
        verMonto={verMontoQ1}
        onToggleMonto={() => setVerMontoQ1(v => !v)}
        onAbrir={() => abrir(q1)}
      />
      <TarjetaQuincena
        q={q2}
        titulo="2da quincena"
        rango={`16 – ${mesData.ultimoDia} ${mesCorto}`}
        verMonto={verMontoQ2}
        onToggleMonto={() => setVerMontoQ2(v => !v)}
        onAbrir={() => abrir(q2)}
      />
    </div>
  );
});

// Un registro de "producido del día" agrupa varios servicios; los demás cuentan 1.
const cantidadServiciosDe = (w) => (Number(w?.cantidadServicios) > 0 ? Number(w.cantidadServicios) : 1);

const ORDEN_GRUPO = Object.fromEntries(GRUPOS_SERVICIO.map((g, i) => [g.id, i]));

const Wallet = ({ pro = true, onVerPro } = {}) => {
  const vistaTab = 'manual';

  const [filtroTiempo, setFiltroTiempo] = useState('dia');
  const [modoMontoGrafico, setModoMontoGrafico] = useState('manual');
  
  const obtenerFechaLocal = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [activeTab, setActiveTab] = useState('manual');
  const hoyStr = obtenerFechaLocal();
  const [fechaEspecifica, setFechaEspecifica] = useState(hoyStr);
  const [fechaInicio, setFechaInicio] = useState(hoyStr);
  const [fechaFin, setFechaFin] = useState(hoyStr);
  const [quincenaActivaModal, setQuincenaActivaModal] = useState(null);
  const [serviciosFirebase, setServiciosFirebase] = useState([]);
  const [citasFinalizadas, setCitasFinalizadas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalTop4VerMasOpen, setModalTop4VerMasOpen] = useState(false);
  const [loadingCitas, setLoadingCitas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [isOpenServicios, setIsOpenServicios] = useState(false);
  const [porcentajeBarbero, setPorcentajeBarbero] = useState(35);
  const [alertaExito, setAlertaExito] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('¡Guardado con éxito!');
  const [diaSeleccionadoModal, setDiaSeleccionadoModal] = useState(null);
  const [modalAgregarOpen, setModalAgregarOpen] = useState(false);
  // Botón "Registrar": elegir entre un servicio suelto o el producido de todo el día.
  const [menuRegistrarOpen, setMenuRegistrarOpen] = useState(false);
  const [modalProducidoOpen, setModalProducidoOpen] = useState(false);
  const [producido, setProducido] = useState({ total: '', porcentaje: 35, cantidad: '', fecha: '' });
  const [modalVerMasOpen, setModalVerMasOpen] = useState(false);
  const [servicioSeleccionado, setServicioSeleccionado] = useState(null);
  const [mostrarAlertaPerfil, setMostrarAlertaPerfil] = useState(false);
  const [modalDiaOpen, setModalDiaOpen] = useState(false);
  const [diaSeleccionadoDetalle, setDiaSeleccionadoDetalle] = useState(null);
  const [modalServicioInternoOpen, setModalServicioInternoOpen] = useState(false);
  const [buscarServicioReg, setBuscarServicioReg] = useState('');
  const [nuevoServicioInterno, setNuevoServicioInterno] = useState({ nombre: '', precio: '', color: '#10b981' });
  const [modalCitaDetalleOpen, setModalCitaDetalleOpen] = useState(false);
  const [citaSeleccionadaDetalle, setCitaSeleccionadaDetalle] = useState(null);
  const [exitoModalOpen, setExitoModalOpen] = useState(false);
  const [modalEliminarOpen, setModalEliminarOpen] = useState(false);
  const [servicioAEliminar, setServicioAEliminar] = useState(null);
  const [barberData, setBarberData] = useState(null);
  const tasaBs = useTasaBs(Boolean(barberData) && Boolean(paisDe(barberData?.pais).conversion));
  const [rankingBarberos, setRankingBarberos] = useState([]);
  const [rankingCargado, setRankingCargado] = useState(false);
const [abiertoAgregarProducto, setAbiertoAgregarProducto] = useState(false);
  const [modalEgresosAbierto, setModalEgresosAbierto] = useState(false);
  const [modalPropinasAbierto, setModalPropinasAbierto] = useState(false);
  const [modalComisionesAbierto, setModalComisionesAbierto] = useState(false);

  const [servicios, setServicios] = useState([]);
  const [historialIngresos, setHistorialIngresos] = useState([]);
  const [citasEstablecimiento, setCitasEstablecimiento] = useState([]);
  const [listaEgresos, setListaEgresos] = useState([]);
  const [listaPropinas, setListaPropinas] = useState([]);
  const [listaComisiones, setListaComisiones] = useState([]);
  const [cacheMesesQuincenas, setCacheMesesQuincenas] = useState({});
  const mesesCargadosRef = useRef(new Set());
  const [modalConfirmarEstadoOpen, setModalConfirmarEstadoOpen] = useState(false);
  const [servicioAConfirmar, setServicioAConfirmar] = useState(null);
  const [nuevoEgresoNombre, setNuevoEgresoNombre] = useState('');
  const [nuevoEgresoMonto, setNuevoEgresoMonto] = useState('');
  const [nuevaPropinaNota, setNuevaPropinaNota] = useState('');
  const [nuevaPropinaMonto, setNuevaPropinaMonto] = useState('');
  const [porcentajeComisionProducto, setPorcentajeComisionProducto] = useState('15');
  const [nuevoProductoNombre, setNuevoProductoNombre] = useState('');
  const [nuevoProductoMonto, setNuevoProductoMonto] = useState('');
  const [editandoEgresoId, setEditandoEgresoId] = useState(null);
  const [editandoPropinaId, setEditandoPropinaId] = useState(null);
  const [editandoComisionId, setEditandoComisionId] = useState(null);
  const [modalEditarOpen, setModalEditarOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [formEdicion, setFormEdicion] = useState({
    id: '',
    cliente: '',
    servicio: '',
    total: '',
    porcentajeBarberForm: '35',
    fecha: hoyStr,
    hora: ''
  });

  const [masInfoAbierta, setMasInfoAbierta] = useState(false);
  const [nuevoServicio, setNuevoServicio] = useState({
    cliente: '',
    clienteTelefono: '',
    clienteEmail: '',
    servicio: '',
    total: '',
    porcentajeBarberForm: '',
    fecha: hoyStr,
    hora: new Date().toTimeString().slice(0, 5),
    serviciosSeleccionados: []
  });

  const [mostrarQ1, setMostrarQ1] = useState(false);
  const [mostrarQ2, setMostrarQ2] = useState(false);
  const [timerQ1, setTimerQ1] = useState(null);
  const [timerQ2, setTimerQ2] = useState(null);
  const [domicilioToggleManual, setDomicilioToggleManual] = useState(null);
  const [modalConfirmarDomicilioOpen, setModalConfirmarDomicilioOpen] = useState(false);

  const carruselRef = useRef(null);

  const hoyObj = new Date();
  const anioActual = hoyObj.getFullYear();
  const mesActual = hoyObj.getMonth();
  const diaActual = hoyObj.getDate();
  const ultimoDiaMes = new Date(anioActual, mesActual + 1, 0).getDate();

  const esBarberoActual = (item, uid) => {
    if (!uid) return true;
    const idItem = item.barberId || item.barberoId || item.barberoid;
    return !idItem || String(idItem) === String(uid);
  };

  const perteneceAMes = (item, anioObj, mesObj) => {
    const rawFecha = item.fecha || item.date || item.createdAt || item.created_at;
    if (!rawFecha) return false;
    if (typeof rawFecha === 'string') {
      const limpia = rawFecha.split('T')[0];
      if (limpia.includes('-')) {
        const partes = limpia.split('-');
        const a = parseInt(partes[0], 10);
        const m = parseInt(partes[1], 10) - 1;
        return a === anioObj && m === mesObj;
      }
    }
    const fObj = new Date(rawFecha);
    if (!isNaN(fObj.getTime())) {
      return fObj.getFullYear() === anioObj && fObj.getMonth() === mesObj;
    }
    return false;
  };

  const perteneceAQuincenaActual = (item) => {
    const rawFecha = item.fecha || item.date || item.createdAt || item.created_at;
    if (!rawFecha) return false;
    let d = 0, m = -1, a = 0;
    if (typeof rawFecha === 'string') {
      const limpia = rawFecha.split('T')[0];
      if (limpia.includes('-')) {
        const partes = limpia.split('-');
        a = parseInt(partes[0], 10);
        m = parseInt(partes[1], 10) - 1;
        d = parseInt(partes[2], 10);
      }
    }
    if (d === 0) {
      const fObj = new Date(rawFecha);
      if (!isNaN(fObj.getTime())) {
        a = fObj.getFullYear();
        m = fObj.getMonth();
        d = fObj.getDate();
      }
    }
    if (a !== anioActual || m !== mesActual || d < 1) return false;
    return diaActual <= 15 ? d <= 15 : d >= 16;
  };

  const parsearPrecioCita = (cita) => {
    const valorBruto = cita.precioTotal || cita.precio || cita.total || cita.costo || cita.valor;
    if (typeof valorBruto === 'number') return valorBruto;
    if (!valorBruto) return 0;
    const limpio = String(valorBruto).replace(/[^0-9]/g, '');
    return parseFloat(limpio) || 0;
  };

  const formatearNombresServicios = (srv) => {
    if (Array.isArray(srv)) {
      return srv.map(item => (typeof item === 'object' ? (item.nombre || item.name || 'Servicio') : String(item))).join(', ');
    }
    return srv || 'Servicio a Domicilio';
  };

  const porcentajeCitaBarberia = (c) => {
    const pct = Number(c.porcentajeBarbero ?? barberData?.porcentaje ?? barberData?.comisionBarbero ?? 50);
    return Number.isFinite(pct) ? pct : 50;
  };

  const construirIngresosDesdeCitas = (listaCitas) => {
    return (listaCitas || [])
      .filter(c => {
        const est = (c.estado || '').toLowerCase().trim();
        if (esCitaBarberia(c) || c.origen === 'profesional') return esEstadoDomicilioFinalizado(est);
        return est !== 'cancelada' && est !== 'cancelado';
      })
      .map(c => {
        if (esCitaBarberia(c)) {
          const total = parsearPrecioCita(c);
          const pct = porcentajeCitaBarberia(c);
          return {
            id: c.id,
            cliente: c.clienteNombre || c.cliente || 'Cliente',
            servicio: formatearNombresServicios(c.servicios?.length ? c.servicios : c.servicio),
            total,
            ganancias: Math.round((total * pct) / 100),
            porcentajeValor: pct,
            fecha: c.fecha,
            hora: c.hora || '00:00',
            estado: 'pagado',
            esBarberia: true,
            establecimientoNombre: c.establecimientoNombre || barberData?.establecimientoNombre || 'Barbería',
            esDomicilio: false
          };
        }
        const finalizada = esEstadoDomicilioFinalizado(c.estado);
        const montoCobrado = finalizada ? parsearPrecioCita(c) : 0;
        // Citas de la agenda propia (clientes del barbero, no a domicilio).
        const propia = c.origen === 'profesional';
        return {
          id: c.id,
          cliente: c.clienteNombre || c.nombreCliente || (propia ? 'Cliente' : 'Cliente Domicilio'),
          servicio: formatearNombresServicios(c.servicio || c.servicios),
          total: montoCobrado,
          ganancias: montoCobrado,
          porcentajeValor: 100,
          fecha: c.fecha,
          hora: c.hora || '00:00',
          estado: c.estado,
          esDomicilio: !propia,
          esAgendaPropia: propia
        };
      });
  };

  const serviciosEnLinea = domicilioToggleManual !== null
    ? domicilioToggleManual
    : Boolean(barberData?.activodomicilios);

  const actualizarEstadoDomicilioBD = async (nuevoEstado) => {
    const idProf = auth.currentUser?.uid || barberData?.id || barberData?.uid;
    if (idProf) {
      try {
        await updateDoc(doc(db, 'profesionales', idProf), {
          activodomicilios: Boolean(nuevoEstado)
        });

        const activoRef = doc(db, 'profesionalesactivos', idProf);
        if (nuevoEstado) {
          await setDoc(activoRef, {
            ...(barberData || {}),
            profesionalId: idProf,
            activo: true,
            activodomicilios: true,
            actualizadoEn: new Date().toISOString()
          });
        } else {
          await deleteDoc(activoRef);
        }
      } catch (err) {
        console.error("Error al actualizar estado de servicios a domicilio:", err);
      }
    }
  };

  const handleToggleDomicilio = async () => {
    const nuevoEstado = !serviciosEnLinea;
    if (nuevoEstado) {
      setModalConfirmarDomicilioOpen(true);
      return;
    }
    setDomicilioToggleManual(false);
    await actualizarEstadoDomicilioBD(false);
  };

  const confirmarActivacionDomicilio = async () => {
    setModalConfirmarDomicilioOpen(false);
    setDomicilioToggleManual(true);
    await actualizarEstadoDomicilioBD(true);
  };

  const handleToggleQ1 = (e) => {
    e.stopPropagation();
    if (mostrarQ1) {
      setMostrarQ1(false);
      if (timerQ1) clearTimeout(timerQ1);
    } else {
      setMostrarQ1(true);
      if (timerQ1) clearTimeout(timerQ1);
      const id = setTimeout(() => setMostrarQ1(false), 10000);
      setTimerQ1(id);
    }
  };

  const totalEgresosCalculado = (listaEgresos || []).reduce(
    (acc, item) => acc + (Number(item.monto) || 0), 
    0
  );

  const confirmarEstadoCitaFinal = async () => {
    if (!servicioAConfirmar) return;
    try {
      const docRef = doc(db, 'citas', servicioAConfirmar.id);
      await updateDoc(docRef, { estado: 'confirmado' });
      
      setMensajeExito('¡Cita confirmada con éxito!');
      setAlertaExito(true);
      setTimeout(() => setAlertaExito(false), 1500);

      setModalConfirmarEstadoOpen(false);
      setServicioAConfirmar(null);
    } catch (err) {
      console.error("Error al confirmar la cita:", err);
      alert('No se pudo confirmar el estado.');
    }
  };

  const totalPropinasCalculado = (listaPropinas || []).reduce(
    (acc, item) => acc + (Number(item.monto) || 0), 
    0
  );

  const handleToggleQ2 = (e) => {
    e.stopPropagation();
    if (mostrarQ2) {
      setMostrarQ2(false);
      if (timerQ2) clearTimeout(timerQ2);
    } else {
      setMostrarQ2(true);
      if (timerQ2) clearTimeout(timerQ2);
      const id = setTimeout(() => setMostrarQ2(false), 10000);
      setTimerQ2(id);
    }
  };

  const valorTotalNum = parseFloat(nuevoServicio.total) || 0;
  const porcentajeNum = parseFloat(nuevoServicio.porcentajeBarberForm) || 0;
  const gananciaCalculadaEnVivo = (valorTotalNum * porcentajeNum) / 100;

  const valorEditTotalNum = parseFloat(formEdicion.total) || 0;
  const porcentajeEditNum = parseFloat(formEdicion.porcentajeBarberForm) || 0;
  const gananciaEditCalculadaEnVivo = (valorEditTotalNum * porcentajeEditNum) / 100;

  // Datos base de 'wallet' y 'citas'. Los alimentan los listeners en tiempo real que
  // también usa el ranking, así cada colección se descarga una sola vez (antes se
  // descargaba completa 3 veces al entrar y 2 más por cada mes anterior visitado).
  const walletDocsRef = useRef(null);
  const citasDocsRef = useRef(null);
  const uidDatosRef = useRef(null);

  const calcularDatosMes = (uid, anioQ, mesQ) => {
    const walletMes = walletDocsRef.current
      .filter(item => esBarberoActual(item, uid) && item.cliente && item.total !== undefined && perteneceAMes(item, anioQ, mesQ));
    const citasRawMes = citasDocsRef.current
      .filter(item => !item.esBloqueo && esBarberoActual(item, uid) && perteneceAMes(item, anioQ, mesQ));
    const citasFinalMes = citasRawMes.filter(item => !esCitaBarberia(item) && esEstadoDomicilioFinalizado(item.estado));
    return { walletMes, citasRawMes, citasFinalMes };
  };

  const datosQuincenasDeMes = (uid, anioQ, mesQ) => {
    const { walletMes, citasRawMes, citasFinalMes } = calcularDatosMes(uid, anioQ, mesQ);
    return {
      ingresos: [...walletMes, ...construirIngresosDesdeCitas(citasRawMes)],
      citas: citasFinalMes
    };
  };

  // Recalcula el mes actual y los meses anteriores ya visibles con los datos más recientes.
  const aplicarDatosBase = () => {
    if (!walletDocsRef.current || !citasDocsRef.current) return;
    const uid = uidDatosRef.current;

    const actual = calcularDatosMes(uid, anioActual, mesActual);
    setServicios(actual.walletMes);
    setHistorialIngresos([
      ...walletDocsRef.current.filter(item => esBarberoActual(item, uid) && item.cliente && item.total !== undefined),
      ...construirIngresosDesdeCitas(citasDocsRef.current.filter(item => !item.esBloqueo && esBarberoActual(item, uid))),
    ]);
    setCitasEstablecimiento(actual.citasRawMes);
    setCitasFinalizadas(actual.citasFinalMes);

    if (mesesCargadosRef.current.size > 0) {
      const cacheNuevo = {};
      mesesCargadosRef.current.forEach((clave) => {
        const [anioQ, mesQ] = clave.split('-').map(Number);
        cacheNuevo[clave] = datosQuincenasDeMes(uid, anioQ, mesQ);
      });
      setCacheMesesQuincenas(prev => ({ ...prev, ...cacheNuevo }));
    }

    setLoading(false);
    setLoadingCitas(false);
  };

  const cargarQuincenasMesAnterior = useCallback((anioQ, mesQ) => {
    const clave = `${anioQ}-${mesQ}`;
    if (mesesCargadosRef.current.has(clave)) return;
    mesesCargadosRef.current.add(clave);
    // Si los datos base aún no llegan, aplicarDatosBase calculará este mes al recibirlos.
    if (!walletDocsRef.current || !citasDocsRef.current) return;
    const datosMes = datosQuincenasDeMes(uidDatosRef.current, anioQ, mesQ);
    setCacheMesesQuincenas(prev => ({ ...prev, [clave]: datosMes }));
  }, []);

useEffect(() => {
    let unsubscribeServicios = null;
    let unsubscribeProfesional = null;
    let unsubscribeEgresos = null;
    let unsubscribePropinas = null;
    let unsubscribeComisiones = null;
    let unsubscribeRankingWallet = null;
    let unsubscribeRankingCitas = null;
    let temporizadorRanking = null;
    const unsubsPropios = [];
    const cerrarPropios = () => {
      unsubsPropios.splice(0).forEach((u) => u());
      clearTimeout(temporizadorRanking);
    };

    const normClave = (t = '') =>
      String(t)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();

    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        uidDatosRef.current = user.uid;
        setLoading(true);
        setLoadingCitas(true);

        let profesionalesList = [];
        let walletDocsCache = [];
        let citasDocsCache = [];
        const nombresPedidos = new Set();

        // Nombres del ranking: solo se leen los perfiles de quienes aparecen en él
        // (antes se descargaba la colección completa de profesionales).
        const completarNombresRanking = async (ids) => {
          const faltantes = ids.filter((id) => id && !id.startsWith('nombre:') && !nombresPedidos.has(id));
          if (!faltantes.length) return;
          faltantes.forEach((id) => nombresPedidos.add(id));
          const perfiles = await Promise.all(faltantes.map(async (id) => {
            try {
              const snapProf = await getDoc(doc(db, 'profesionales', id));
              if (!snapProf.exists()) return null;
              const raw = snapProf.data();
              return { id: snapProf.id, ...raw, nombre: raw.nombre || raw.nombreCompleto || raw.displayName || 'Barbero' };
            } catch {
              return null;
            }
          }));
          const nuevos = perfiles.filter(Boolean);
          if (nuevos.length) {
            profesionalesList = [...profesionalesList, ...nuevos];
            recalcularTop4();
          }
        };

    const recalcularTop4 = () => {
          const aliasMap = new Map();
          const nombrePorId = new Map();

          const fotoPorId = new Map();
          profesionalesList.forEach((p) => {
            nombrePorId.set(String(p.id), [p.nombre, p.apellido].filter(Boolean).join(' '));
            if (p.foto) fotoPorId.set(String(p.id), p.foto);
            [p.id, p.uid, p.userId, p.barberId, p.barberoId, p.nombre, p.nombreCompleto]
              .filter(Boolean)
              .forEach((k) => aliasMap.set(normClave(k), String(p.id)));
          });

          const resolverIdProf = (item) => {
            const candidatos = [
              item.barberId,
              item.barberoId,
              item.barberoid,
              item.profesionalId,
              item.uid,
              item.barberNombre,
              item.barberoNombre,
              item.nombreBarbero,
              item.profesionalNombre,
            ];
            for (const c of candidatos) {
              if (!c) continue;
              const match = aliasMap.get(normClave(c));
              if (match) return match;
            }
            const fallbackId =
              item.barberId || item.barberoId || item.barberoid || item.profesionalId || item.uid;
            return fallbackId ? String(fallbackId) : '';
          };

          const acumulador = new Map();
          const asegurarEntrada = (idProf, nombreCandidato) => {
            const clave = idProf || `nombre:${normClave(nombreCandidato || 'barbero')}`;
            if (!acumulador.has(clave)) {
              const nombreReal =
                (idProf && nombrePorId.get(String(idProf))) ||
                nombreCandidato ||
                'Barbero';
              acumulador.set(clave, {
                id: clave,
                // Nombre y apellido completos con foto (la lista muestra a todos por igual).
                nombre: String(nombreReal).trim() || 'Barbero',
                foto: (idProf && fotoPorId.get(String(idProf))) || '',
                manual: 0,
                domicilio: 0,
                producido: 0,
              });
            }
            return acumulador.get(clave);
          };

          walletDocsCache.forEach((item) => {
            if (item.total === undefined || !perteneceAQuincenaActual(item)) return;
            const totalItem = Number(item.total) || 0;
            const pctItem = Number(item.porcentajeValor ?? item.comisionPorcentaje ?? 35);
            const gananciaItem =
              item.ganancias !== undefined && !Number.isNaN(Number(item.ganancias))
                ? Number(item.ganancias)
                : (totalItem * pctItem) / 100;

            const idProf = resolverIdProf(item);
            const bNombre =
              item.barberNombre || item.barberoNombre || item.nombreBarbero || item.profesionalNombre;
            const entry = asegurarEntrada(idProf, bNombre);
            entry.manual += gananciaItem;
            entry.producido += gananciaItem;
          });

          citasDocsCache.forEach((cita) => {
            const est = (cita.estado || '').toLowerCase().trim();
            if (cita.esBloqueo || est === 'cancelada' || est === 'cancelado' || !perteneceAQuincenaActual(cita)) return;
            if (esCitaBarberia(cita) && !esEstadoDomicilioFinalizado(est)) return;
            const precioCita = parsearPrecioCita(cita);
            const montoCita = esCitaBarberia(cita)
              ? Math.round(precioCita * Number(cita.porcentajeBarbero ?? 50) / 100)
              : precioCita;
            const idProf = resolverIdProf(cita);
            const bNombre =
              cita.barberNombre ||
              cita.barberoNombre ||
              cita.nombreBarbero ||
              cita.profesionalNombre;
            const entry = asegurarEntrada(idProf, bNombre);
            if (esCitaBarberia(cita)) entry.manual += montoCita; else entry.domicilio += montoCita;
            entry.producido += montoCita;
          });

          const ordenados = Array.from(acumulador.values())
            .filter((b) => b.producido > 0)
            .sort((a, b) => b.producido - a.producido);

          setRankingBarberos(ordenados);
          setRankingCargado(true);
          completarNombresRanking(ordenados.map((b) => b.id));
        };

        // 1) Datos propios del profesional: solo sus documentos (el id del barbero
        //    aparece con tres nombres de campo distintos según quién creó el registro).
        const CAMPOS_BARBERO = ['barberId', 'barberoId', 'barberoid'];
        const escucharPropios = (coleccion, alListo) => {
          const fuentes = {};
          CAMPOS_BARBERO.forEach((campo) => {
            const publicar = () => {
              if (Object.keys(fuentes).length < CAMPOS_BARBERO.length) return;
              const unidos = new Map();
              Object.values(fuentes).forEach((lista) => lista.forEach((d) => unidos.set(d.id, d)));
              alListo([...unidos.values()]);
            };
            unsubsPropios.push(onSnapshot(
              query(collection(db, coleccion), where(campo, '==', user.uid)),
              (snap) => {
                fuentes[campo] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                publicar();
              },
              (err) => {
                console.error(`Error al escuchar ${coleccion} (${campo}):`, err);
                fuentes[campo] = fuentes[campo] || [];
                publicar();
              }
            ));
          });
        };

        escucharPropios('wallet', (docs) => {
          walletDocsRef.current = docs;
          aplicarDatosBase();
        });
        escucharPropios('citas', (docs) => {
          citasDocsRef.current = docs;
          aplicarDatosBase();
        });

        // 2) El ranking (Top 4) lo calcula useRankingFacturacion: últimos 30 días, igual que el admin.

        const qServicios = query(
          collection(db, 'servicios'),
          where('barberoId', '==', user.uid)
        );

        unsubscribeServicios = onSnapshot(qServicios, (snapshot) => {
          const listaServicios = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          setServiciosFirebase(listaServicios);
        });

        const qEgresos = query(
          collection(db, 'egresos'),
          where('barberoId', '==', user.uid)
        );
        unsubscribeEgresos = onSnapshot(qEgresos, (snapshot) => {
          const lista = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          setListaEgresos(lista);
        });

        const qPropinas = query(
          collection(db, 'propinas'),
          where('barberoId', '==', user.uid)
        );
        unsubscribePropinas = onSnapshot(qPropinas, (snapshot) => {
          const lista = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          setListaPropinas(lista);
        });

        const qComisiones = query(
          collection(db, 'comisiones'),
          where('barberoId', '==', user.uid)
        );
        unsubscribeComisiones = onSnapshot(qComisiones, (snapshot) => {
          const lista = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          setListaComisiones(lista);
        });

        const docRef = doc(db, 'profesionales', user.uid);
        unsubscribeProfesional = onSnapshot(docRef, async (docSnap) => {
          if (docSnap.exists()) {
            const dataBarbero = docSnap.data();
            let infoBarbero = { ...dataBarbero };

            if (dataBarbero.establecimientoId) {
              try {
                const estabDocRef = doc(db, 'establecimientos', dataBarbero.establecimientoId);
                const estabSnap = await getDoc(estabDocRef);
                if (estabSnap.exists()) {
                  const estabData = estabSnap.data();
                  infoBarbero.establecimientoNombre =
                    estabData.nombre || estabData.nombreEstablecimiento || 'Establecimiento Socio';
                }
              } catch (err) {
                console.error('Error al obtener nombre del establecimiento:', err);
              }
            }
            setBarberData(infoBarbero);
            setDomicilioToggleManual(null);

            const porcentajeFirestore = dataBarbero.porcentaje;
            if (porcentajeFirestore !== undefined && porcentajeFirestore !== null) {
              setNuevoServicio((prev) => ({
                ...prev,
                porcentajeBarberForm: porcentajeFirestore,
              }));
            }

            if (dataBarbero.porcentajeComisionProducto !== undefined && dataBarbero.porcentajeComisionProducto !== null) {
              setPorcentajeComisionProducto(String(dataBarbero.porcentajeComisionProducto));
            }
          }
        });
      } else {
        if (unsubscribeServicios) unsubscribeServicios();
        if (unsubscribeProfesional) unsubscribeProfesional();
        if (unsubscribeEgresos) unsubscribeEgresos();
        if (unsubscribePropinas) unsubscribePropinas();
        if (unsubscribeComisiones) unsubscribeComisiones();
        if (unsubscribeRankingWallet) unsubscribeRankingWallet();
        if (unsubscribeRankingCitas) unsubscribeRankingCitas();
        cerrarPropios();
        walletDocsRef.current = null;
        citasDocsRef.current = null;
        uidDatosRef.current = null;
        setRankingBarberos([]);
            setLoading(false);
        setLoadingCitas(false);
      }
    });

    return () => {
      unsubscribe();
      if (unsubscribeServicios) unsubscribeServicios();
      if (unsubscribeProfesional) unsubscribeProfesional();
      if (unsubscribeEgresos) unsubscribeEgresos();
      if (unsubscribePropinas) unsubscribePropinas();
      if (unsubscribeComisiones) unsubscribeComisiones();
      if (unsubscribeRankingWallet) unsubscribeRankingWallet();
      if (unsubscribeRankingCitas) unsubscribeRankingCitas();
      cerrarPropios();
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const elActual = document.getElementById('mes-actual-carrusel');
      if (elActual) {
        centrarEnCarrusel(carruselRef.current, elActual, 'auto');
      }
    }, 80);

    return () => clearTimeout(t);
  }, [loading]);

  const abrirRegistroIndependiente = () => {
    setMenuRegistrarOpen(false);
    setNuevoServicio(prev => ({
      ...prev,
      fecha: hoyStr,
      hora: new Date().toTimeString().slice(0, 5)
    }));
    setChoqueAgenda(null);
    setModalAgregarOpen(true);
  };

  const abrirRegistroProducido = () => {
    setMenuRegistrarOpen(false);
    const pct = Number(barberData?.porcentaje);
    setProducido({ total: '', porcentaje: pct > 0 ? pct : 35, cantidad: '', fecha: hoyStr });
    setModalProducidoOpen(true);
  };

  const handleGuardarProducido = async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) {
      alert("No hay una sesión activa.");
      return;
    }
    const totalVal = Number(String(producido.total).replace(/[^0-9]/g, '')) || 0;
    const cantidad = parseInt(producido.cantidad, 10) || 0;
    const porcentajeVal = Number(producido.porcentaje) || 0;
    if (totalVal <= 0 || cantidad <= 0) return;

    setGuardando(true);
    const itemAEnviar = {
      barberId: user.uid,
      barberEmail: user.email || '',
      cliente: 'Producido del día',
      servicio: `Producido total del día · ${cantidad} ${cantidad === 1 ? 'servicio' : 'servicios'}`,
      total: totalVal,
      ganancias: Math.round((totalVal * porcentajeVal) / 100),
      porcentaje: true,
      porcentajeValor: porcentajeVal,
      cantidadServicios: cantidad,
      esProducidoDia: true,
      fecha: producido.fecha || hoyStr,
      hora: new Date().toTimeString().slice(0, 5),
      createdAt: new Date().toISOString()
    };

    try {
      const docRef = await addDoc(collection(db, 'wallet'), itemAEnviar);
      // El listener de Firestore puede haberlo agregado ya: evitar duplicarlo.
      setServicios(prev => [{ id: docRef.id, ...itemAEnviar }, ...prev.filter(x => x.id !== docRef.id)]);
      setModalProducidoOpen(false);
      setMensajeExito('¡Producido registrado!');
      setAlertaExito(true);
      setTimeout(() => setAlertaExito(false), 1000);
    } catch (error) {
      console.error("Error al guardar el producido:", error);
      alert("No se pudo guardar el producido. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  // Choque con la agenda: si la hora está ocupada, se ofrecen los huecos libres de ese día.
  const [choqueAgenda, setChoqueAgenda] = useState(null);
  const handleGuardarServicio = async (e, ajuste = null) => {
    e?.preventDefault?.();
    if (!nuevoServicio.cliente || !nuevoServicio.total) return;

    const user = auth.currentUser;
    if (!user) {
      alert("No hay una sesión activa.");
      return;
    }

    const duracionPedida = duracionDeSeleccion(nuevoServicio.serviciosSeleccionados || [], serviciosFirebase);
    const fechaReg = nuevoServicio.fecha || hoyStr;
    const horaReg = ajuste?.hora ?? nuevoServicio.hora;
    const duracionReg = ajuste?.duracion ?? duracionPedida;
    const iniReg = minutosDe(horaReg);
    if (!ajuste && iniReg != null) {
      const ocupados = ocupadosDelDia({ fecha: fechaReg, uid: user.uid, citas: citasDocsRef.current || [], registros: walletDocsRef.current || [], propios: serviciosFirebase });
      const conQuien = choca(ocupados, iniReg, duracionReg);
      if (conQuien) {
        const huecos = huecosLibres(ocupados, { cerca: iniReg }).slice(0, 8).map((h) => {
          // Lo más cerca posible de la hora pedida, dentro del hueco.
          const cabe = h.largo >= duracionReg;
          const ini = cabe ? Math.min(Math.max(iniReg, h.ini), h.fin - duracionReg) : h.ini;
          return { ...h, ini, dur: cabe ? duracionReg : h.largo, ajustado: !cabe };
        }).sort((x, y) => x.ini - y.ini);
        setChoqueAgenda({ con: conQuien, huecos, duracion: duracionReg });
        return;
      }
    }
    setChoqueAgenda(null);

    setGuardando(true);
    const totalVal = parseFloat(nuevoServicio.total);
    const porcentajeVal = parseFloat(nuevoServicio.porcentajeBarberForm) || 0;
    const gananciaVal = parseFloat(((totalVal * porcentajeVal) / 100).toFixed(2));

    const itemAEnviar = {
      barberId: user.uid, 
      barberEmail: user.email || '', 
      cliente: nuevoServicio.cliente.trim(),
      // Con teléfono o correo, el cliente queda en la sección "Clientes" de este profesional.
      clienteTelefono: String(nuevoServicio.clienteTelefono || '').replace(/\D/g, ''),
      clienteEmail: String(nuevoServicio.clienteEmail || '').trim().toLowerCase(),
      servicio: nuevoServicio.servicio.trim() || 'Servicio General',
      total: totalVal,
      ganancias: gananciaVal,
      porcentaje: true,
      porcentajeValor: porcentajeVal,
      fecha: fechaReg,
      hora: horaReg,
      duracion: duracionReg,
      ...(ajuste?.ajustado ? { duracionAjustada: true } : {}),
      createdAt: new Date().toISOString()
    };

    try {
      const docRef = await addDoc(collection(db, 'wallet'), itemAEnviar);
      const itemConId = { id: docRef.id, ...itemAEnviar };
      
      setServicios([itemConId, ...servicios]);
      setModalAgregarOpen(false);

      setMasInfoAbierta(false);
      setNuevoServicio({ 
        cliente: '', 
        clienteTelefono: '',
        clienteEmail: '',
        servicio: '', 
        total: '', 
        porcentajeBarberForm: barberData?.porcentaje || 35,
        fecha: hoyStr, 
        hora: new Date().toTimeString().slice(0, 5),
        serviciosSeleccionados: []
      });

      setMensajeExito('¡Registro Exitoso!');
      setAlertaExito(true);
      setTimeout(() => setAlertaExito(false), 1000);

    } catch (error) {
      console.error("Error al guardar:", error);
    } finally {
      setGuardando(false);
    }
  };

  const ejecutarEliminacion = async () => {
    if (!servicioAEliminar) return;
    try {
      await deleteDoc(doc(db, 'wallet', servicioAEliminar.id));
      setServicios(servicios.filter(item => item.id !== servicioAEliminar.id));
      setModalEliminarOpen(false);
      setServicioAEliminar(null);
      setModalVerMasOpen(false);

      setMensajeExito('¡Registro eliminado!');
      setAlertaExito(true);
      setTimeout(() => setAlertaExito(false), 1000);
    } catch (error) {
      console.error("Error al eliminar:", error);
    }
  };

  const abrirModalEditar = (item) => {
    setFormEdicion({
      id: item.id,
      cliente: item.cliente || '',
      servicio: item.servicio || '',
      total: item.total ? String(item.total) : '',
      porcentajeBarberForm: item.porcentajeValor ? String(item.porcentajeValor) : '35',
      fecha: item.fecha || hoyStr,
      hora: item.hora || ''
    });
    setModalVerMasOpen(false);
    setModalEditarOpen(true);
  };

  const handleActualizarServicio = async (e) => {
    e.preventDefault();
    if (!formEdicion.cliente || !formEdicion.total) return;

    setGuardando(true);
    const totalVal = parseFloat(formEdicion.total);
    const porcentajeVal = parseFloat(formEdicion.porcentajeBarberForm) || 0;
    const gananciaVal = parseFloat(((totalVal * porcentajeVal) / 100).toFixed(2));

    const datosActualizados = {
      cliente: formEdicion.cliente.trim(),
      servicio: formEdicion.servicio.trim() || 'Servicio General',
      total: totalVal,
      ganancias: gananciaVal,
      porcentajeValor: porcentajeVal,
      fecha: formEdicion.fecha,
      hora: formEdicion.hora
    };

    try {
      const docRef = doc(db, 'wallet', formEdicion.id);
      await updateDoc(docRef, datosActualizados);

      setServicios(servicios.map(s => s.id === formEdicion.id ? { ...s, ...datosActualizados } : s));
      setModalEditarOpen(false);

      setMensajeExito('¡Actualizado con éxito!');
      setAlertaExito(true);
      setTimeout(() => setAlertaExito(false), 1000);
    } catch (error) {
      console.error("Error al actualizar:", error);
    } finally {
      setGuardando(false);
    }
  };

  const esPrimeraQuincenaActiva = diaActual <= 15;

  const filtrarServiciosPorTiempo = useCallback((lista) => {
    return lista.filter(item => {
      if (!item.fecha) return false;
      const fechaItem = new Date(item.fecha + 'T00:00:00');
      
      if (filtroTiempo === 'dia') return item.fecha === hoyStr;
      if (filtroTiempo === 'especifico') return item.fecha === fechaEspecifica;
      if (filtroTiempo === 'rango') return item.fecha >= fechaInicio && item.fecha <= fechaFin;
      if (filtroTiempo === 'semana') {
        const primerDiaSemana = new Date(hoyObj);
        primerDiaSemana.setDate(hoyObj.getDate() - hoyObj.getDay());
        return fechaItem >= primerDiaSemana && fechaItem <= hoyObj;
      } 
      if (filtroTiempo === 'quincena') {
        const inicio = new Date(anioActual, mesActual, esPrimeraQuincenaActiva ? 1 : 16);
        const fin = new Date(anioActual, mesActual + 1, esPrimeraQuincenaActiva ? 16 : 0);
        return fechaItem >= inicio && fechaItem <= fin;
      } 
      if (filtroTiempo === 'mes') return fechaItem.getMonth() === mesActual && fechaItem.getFullYear() === anioActual;
      if (filtroTiempo === 'anio') return fechaItem.getFullYear() === anioActual;
      return true;
    });
  }, [filtroTiempo, hoyStr, fechaEspecifica, fechaInicio, fechaFin, hoyObj, anioActual, mesActual, esPrimeraQuincenaActiva]);

  const citasComoServicios = useMemo(() => construirIngresosDesdeCitas(citasEstablecimiento), [citasEstablecimiento]);
  const ingresosMesActual = useMemo(() => [...servicios, ...citasComoServicios], [servicios, citasComoServicios]);

  const todosLosIngresos = useMemo(() => (
    filtroTiempo === 'dia'
      ? ingresosMesActual.filter(s => String(s.fecha || '').split('T')[0] === hoyStr)
      : ingresosMesActual
  ), [filtroTiempo, ingresosMesActual, hoyStr]);

  const serviciosFiltrados = useMemo(() => filtrarServiciosPorTiempo(todosLosIngresos), [filtrarServiciosPorTiempo, todosLosIngresos]);
  const totalWallet = useMemo(() => serviciosFiltrados.reduce((acc, item) => acc + (Number(item.total) || 0), 0), [serviciosFiltrados]);
  
  const metaAuto = useMemo(() => analizarMetas(historialIngresos, porcentajeBarbero, new Date(hoyStr + 'T12:00:00')), [historialIngresos, porcentajeBarbero, hoyStr]);

  const gananciaBarbero = useMemo(() => serviciosFiltrados.reduce((acc, item) => {
    const gananciaItem = item.ganancias !== undefined ? Number(item.ganancias) : ((Number(item.total) || 0) * (Number(porcentajeBarbero) || 0) / 100);
    return acc + gananciaItem;
  }, 0), [serviciosFiltrados, porcentajeBarbero]);

  const citasFiltradas = useMemo(() => filtrarServiciosPorTiempo(citasFinalizadas), [filtrarServiciosPorTiempo, citasFinalizadas]);
  const totalDomicilios100 = useMemo(() => citasFiltradas.reduce((acc, item) => acc + parsearPrecioCita(item), 0), [citasFiltradas]);

  const diasAgrupadosDomicilios = useMemo(() => {
    const diasMap = {};
    citasFiltradas.forEach(item => {
      const fecha = item.fecha || hoyStr;
      if (!diasMap[fecha]) {
        diasMap[fecha] = { fecha, totalCaja: 0, citas: [] };
      }
      const t = parsearPrecioCita(item);
      diasMap[fecha].totalCaja += t;
      diasMap[fecha].citas.push(item);
    });

    return Object.values(diasMap).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [citasFiltradas, hoyStr]);

  const obtenerTextoFechaRecuadro = () => {
    switch (filtroTiempo) {
      case 'dia': return `Hoy (${hoyStr})`;
      case 'especifico': return `Día: ${fechaEspecifica}`;
      case 'rango': return `Del ${fechaInicio} al ${fechaFin}`;
      case 'semana': return 'Semana actual';
      case 'quincena': return esPrimeraQuincenaActiva ? '1ra Quincena (1 - 15)' : `2da Quincena (16 - ${ultimoDiaMes})`;
      case 'mes': return hoyObj.toLocaleString('es', { month: 'long', year: 'numeric' });
      case 'anio': return `Año ${anioActual}`;
      default: return hoyStr;
    }
  };

  // Ranking de facturación de los últimos 30 días (el mismo cálculo del panel de admin).
  const ranking = useRankingFacturacion();
  const esDueno = useEsAdmin();
  const rankingQuincenaActiva = ranking.filas;
  const rankingListo = !ranking.cargando;
  const top4Barberos = useMemo(() => rankingQuincenaActiva.slice(0, 4), [rankingQuincenaActiva]);

  return (
    <div className="px-1 pb-3 sm:px-2 text-slate-800 min-h-screen w-full max-w-4xl mx-auto relative font-sans overflow-x-clip select-none">

      {modalConfirmarDomicilioOpen && (
        <div className="vk-capa fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white border border-emerald-200 rounded-3xl w-full max-w-xs p-6 space-y-4 shadow-2xl text-slate-900 text-center">
            <div className="space-y-1">
              <h3 className="text-sm font-black text-emerald-700 uppercase">Activar servicios a domicilio</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                ¿Estás seguro de activarte? Desde ese momento quedarás a disposición de los clientes que necesitan servicios de inmediato.
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalConfirmarDomicilioOpen(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-2xl text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarActivacionDomicilio}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2.5 rounded-2xl text-xs shadow-md transition cursor-pointer uppercase tracking-wide"
              >
                Activar
              </button>
            </div>
          </div>
        </div>
      )}
      
      {alertaExito && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[70] vk-aparecer">
          <div className="bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-sm">
            <CheckCircle2 size={18} className="text-emerald-400" />
            <p className="font-bold">{mensajeExito}</p>
          </div>
        </div>
      )}

      {/* Cabecera */}
      <div id="inicio-billetera" className="flex items-end justify-between gap-3 mb-3 px-1 pt-1 relative z-10">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-vk">Billetera</p>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 truncate leading-tight">Finanzas</h1>
        </div>
        <div className="flex items-center gap-2 min-w-0 shrink-0 max-w-[70%] justify-end">
        {!pro && onVerPro && (
          <button type="button" onClick={onVerPro} aria-label="Estás en el plan Gratis. Ver VISARKA Pro"
            className="vk-presion inline-flex items-center gap-1 rounded-full bg-slate-100 ring-1 ring-slate-200 pl-1 pr-2.5 py-1 text-[11px] font-bold text-slate-600 cursor-pointer shrink-0">
            <span className="rounded-full bg-white ring-1 ring-slate-200 px-2 py-0.5 font-black text-slate-700">Plan Gratis</span>
            <Crown size={12} className="text-amber-500" /> Pro
          </button>
        )}
        {pro && onVerPro && (
          <button type="button" onClick={onVerPro} aria-label="Tienes VISARKA Pro. Ver tu membresía"
            className="vk-presion vk-pro-ficha relative overflow-hidden inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-slate-950 via-[#1a1405] to-slate-900 ring-1 ring-amber-300/70 pl-1 pr-3 py-1 shadow-md shadow-amber-500/25 cursor-pointer shrink-0">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 flex items-center justify-center shadow-inner"><Crown size={13} className="text-slate-900" strokeWidth={2.6} /></span>
            <span className="text-[11px] font-black tracking-[0.18em] bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent">PRO</span>
          </button>
        )}
        {vistaTab === 'manual' && (
          barberData?.establecimientoId ? (
            <div className="inline-flex items-center gap-1.5 bg-emerald-50 ring-1 ring-emerald-200 text-emerald-800 px-3 py-2 rounded-full text-xs font-bold shrink-0 max-w-[60%]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="truncate">{barberData.establecimientoNombre || 'Establecimiento socio'}</span>
            </div>
          ) : (
      <button
        onClick={() => {
          setMenuRegistrarOpen(true);
        }}
        className="vk-presion bg-vk text-white font-extrabold pl-3 pr-3.5 py-2 rounded-full flex items-center gap-1 shadow-md shadow-sky-500/30 text-xs cursor-pointer shrink-0"
      >
        <Plus size={14} strokeWidth={3} /> Registrar
      </button>
          )
        )}
        </div>
      </div>

      {/* El interruptor de domicilios vive en la pestaña Agenda. */}

      {vistaTab === 'manual' && (() => {
        const generarPathYCoordenadas = (datos, width = 120, height = 26, maxExterno = null) => {
          const max = maxExterno || Math.max(...datos.map(d => Math.max(d.monto, d.domicilioMonto || 0)), 1);
          
          const puntos = datos.map((item, idx) => {
            const x = datos.length > 1 ? (idx / (datos.length - 1)) * width : width / 2;
            const y = item.monto === 0 ? height - 4 : height - (item.monto / max) * (height - 10) - 5;
            return { x, y, ...item };
          });

          const domicilioPuntos = datos.map((item, idx) => {
            const domVal = item.domicilioMonto || 0;
            const x = datos.length > 1 ? (idx / (datos.length - 1)) * width : width / 2;
            const y = domVal === 0 ? height - 4 : height - (domVal / max) * (height - 10) - 5;
            return { x, y, monto: domVal, dia: item.dia };
          });

          const pathD = curvaSuave(puntos);
          const areaD = `${pathD} L ${width} ${height} L 0 ${height} Z`;
          const domicilioPathD = curvaSuave(domicilioPuntos);
          
          return { puntos, pathD, areaD, domicilioPuntos, domicilioPathD, max };
        };

        return (
          <>
          {/* Sección de Carrusel de Quincenas con dirección hacia la derecha (dir="rtl") */}
<div className="relative mb-3 z-10">
  <div className="flex items-center justify-between mb-1.5 px-1">
    <h2 className="text-sm font-black text-slate-900">Tus quincenas</h2>
    <button
      type="button"
      onClick={() => {
        const elActual = document.getElementById('mes-actual-carrusel');
        if (elActual) centrarEnCarrusel(carruselRef.current, elActual, 'smooth');
      }}
      className="vk-presion text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-full cursor-pointer"
    >
      Mes actual
    </button>
  </div>

  {/* Contenedor con dir="rtl" para invertir el comportamiento y deslizar hacia la derecha */}
  <div 
    ref={carruselRef}
    dir="rtl"
    className="flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory scroll-smooth"
  >
    {loading ? (
      <div dir="ltr" className="min-w-full grid grid-cols-2 gap-2.5" aria-label="Cargando quincenas">
        {[0, 1].map(i => (
          <div key={i} className="bg-white ring-1 ring-slate-200/70 rounded-2xl px-2.5 py-2 space-y-1.5">
            <div className="vk-esqueleto h-3 w-2/3" />
            <div className="vk-esqueleto h-2 w-1/3" />
            <div className="vk-esqueleto h-6 w-full" />
            <div className="vk-esqueleto h-3 w-1/2 ml-auto" />
          </div>
        ))}
      </div>
    ) : (() => {
      const listaMeses = [];
      const fechaBase = new Date();

      for (let i = 0; i < 6; i++) {
        const d = new Date(fechaBase.getFullYear(), fechaBase.getMonth() - i, 1);
        const anioQ = d.getFullYear();
        const mesQ = d.getMonth();
        const nombreMes = d.toLocaleString('es', { month: 'long' });
        const nombreMesMayus = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);
        const ultimoDia = new Date(anioQ, mesQ + 1, 0).getDate();

        listaMeses.push({
          mesId: `mes-${anioQ}-${mesQ}`,
          anioQ,
          mesQ,
          nombreMesMayus,
          ultimoDia,
          esMesActual: anioQ === anioActual && mesQ === mesActual
        });
      }

      return listaMeses.map((mesData) => (
        <MesCarruselItem
          key={mesData.mesId}
          mesData={mesData}
          setQuincenaActivaModal={(modalData) => {
            setModoMontoGrafico('manual');
            setQuincenaActivaModal(modalData);
          }}
          anioActual={anioActual}
          mesActual={mesActual}
          diaActual={diaActual}
          onMesVisible={cargarQuincenasMesAnterior}
          generarPathYCoordenadas={generarPathYCoordenadas}
          ingresosMesActual={ingresosMesActual}
          citasMesActual={citasFinalizadas}
          cacheMesesQuincenas={cacheMesesQuincenas}
        />
      ));
    })()}
  </div>
</div>

            {quincenaActivaModal && (() => {
              const hoy = new Date();
              const diaActualSys = hoy.getDate();
              const mesActualSistema = hoy.getMonth();
              const anioActualSistema = hoy.getFullYear();
              const anioModal = quincenaActivaModal.anioRef ?? anioActual;
              const mesModal = quincenaActivaModal.mesRef ?? mesActual;
              const ingresosModal = quincenaActivaModal.ingresosRef ?? ingresosMesActual;

              const valorMeta = metaAuto.listo ? metaAuto.metaDiaria : 0;

              const modoActivo =
                modoMontoGrafico === 'domicilios' || modoMontoGrafico === 'domicilio'
                  ? 'domicilios'
                  : modoMontoGrafico === 'manual_domicilios' || modoMontoGrafico === 'ambos'
                    ? 'manual_domicilios'
                    : 'manual';

              const totalProducidoQ = quincenaActivaModal.datos.reduce((acc, d) => acc + (Number(d.monto) || 0), 0);
              const totalDomicilioQ = quincenaActivaModal.datos.reduce((acc, d) => acc + (Number(d.domicilioMonto) || 0), 0);
              const totalAmbosQ = totalProducidoQ + totalDomicilioQ;

              const montoSeleccionado =
                modoActivo === 'domicilios'
                  ? totalDomicilioQ
                  : modoActivo === 'manual_domicilios'
                    ? totalAmbosQ
                    : totalProducidoQ;

              const datosParaGrafico = quincenaActivaModal.datos.map((d) => {
                const manualVal = Number(d.monto) || 0;
                const domVal = Number(d.domicilioMonto) || 0;
                return {
                  ...d,
                  monto:
                    modoActivo === 'domicilios'
                      ? domVal
                      : modoActivo === 'manual_domicilios'
                        ? manualVal + domVal
                        : manualVal,
                  domicilioMonto: modoActivo === 'manual_domicilios' ? domVal : 0
                };
              });

              const maxMontoGrafico = Math.max(
                ...datosParaGrafico.map(p => Math.max(p.monto, p.domicilioMonto || 0)),
                valorMeta,
                10000
              );
              const totalDomicilioQuincena = modoActivo === 'manual' ? 0 : totalDomicilioQ;

              return (
                <div className="vk-capa fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4">
                  <div className="bg-white/95 backdrop-blur-xl border border-sky-200 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-900 flex flex-col max-h-[90vh]">
                    <div className="flex justify-between items-center px-6 py-4 border-b border-sky-100 bg-gradient-to-r from-sky-50 to-blue-50 flex-shrink-0">
                      <div>
                        <span className="text-xs font-bold tracking-wider text-blue-600 uppercase flex items-center gap-1.5">
                          <Layers size={14} /> Análisis de Rendimiento
                        </span>
                        <h3 className="text-lg font-black text-blue-950">{quincenaActivaModal.titulo}</h3>
                      </div>
                      <button 
                        onClick={() => {
                          setQuincenaActivaModal(null);
                          setDiaSeleccionadoModal(null);
                        }}
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors font-bold text-sm cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="p-6 overflow-y-auto space-y-5 flex-grow">
                      <div className="flex justify-between items-center gap-2 bg-gradient-to-r from-sky-50 to-blue-50 p-4 rounded-2xl border border-sky-100 shadow-inner">
                        <div className="space-y-1">
                          <select
                            aria-label="Seleccionar tipo de facturación de la quincena"
                            value={modoActivo}
                            onChange={(e) => setModoMontoGrafico(e.target.value)}
                            className="bg-white border border-sky-200 text-slate-700 text-xs font-bold rounded-xl px-2.5 py-1 focus:outline-none focus:border-blue-500 cursor-pointer shadow-2xs"
                          >
                            <option value="manual">Facturación Manual</option>
                            <option value="domicilios">Domicilios</option>
                            <option value="manual_domicilios">Facturación Manual + Domicilios</option>
                          </select>
                          <p className="text-2xl font-black text-vk"><NumeroAnimado valor={montoSeleccionado} /></p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500 font-medium">Total Servicios</p>
                          <p className="text-lg font-bold text-slate-800">{quincenaActivaModal.serv} serv.</p>
                        </div>
                      </div>

                      {(() => {
                        const diasQuincena = quincenaActivaModal.datos.map(d => d.dia);
                        const egresosQuincena = (listaEgresos || []).filter(e => {
                          const rawFecha = e.fechaHora || e.fecha || e.date || e.createdAt;
                          if (!rawFecha) return false;
                          const fechaObj = new Date(rawFecha);
                          if (isNaN(fechaObj.getTime())) return false;
                          return (
                            diasQuincena.includes(fechaObj.getDate()) &&
                            fechaObj.getMonth() === mesModal &&
                            fechaObj.getFullYear() === anioModal
                          );
                        });

                        const propinasQuincena = (listaPropinas || []).filter(p => {
                          const rawFecha = p.fechaHora || p.fecha || p.date || p.createdAt;
                          if (!rawFecha) return false;
                          const fechaObj = new Date(rawFecha);
                          if (isNaN(fechaObj.getTime())) return false;
                          return (
                            diasQuincena.includes(fechaObj.getDate()) &&
                            fechaObj.getMonth() === mesModal &&
                            fechaObj.getFullYear() === anioModal
                          );
                        });

                        const totalEgresosQ = egresosQuincena.reduce((acc, curr) => acc + (Number(curr.monto || curr.valor || curr.total) || 0), 0);
                        const totalPropinasQ = propinasQuincena.reduce((acc, curr) => acc + (Number(curr.monto || curr.valor || curr.total) || 0), 0);

                        return (
                          <div className="grid grid-cols-2 gap-3">
                            <div className="bg-rose-50/80 border border-rose-200 p-3.5 rounded-2xl shadow-xs">
                              <p className="text-[10px] text-rose-600 font-bold uppercase">Total Egresos</p>
                              <p className="text-base font-black text-rose-900 mt-0.5">${totalEgresosQ.toLocaleString()}</p>
                            </div>
                            <div className="bg-emerald-50/80 border border-emerald-200 p-3.5 rounded-2xl shadow-xs">
                              <p className="text-[10px] text-emerald-600 font-bold uppercase">Total Propinas</p>
                              <p className="text-base font-black text-emerald-900 mt-0.5">${totalPropinasQ.toLocaleString()}</p>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="bg-white ring-1 ring-slate-200/80 p-4 rounded-2xl space-y-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold">
                          <span className="flex items-center gap-1.5 text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-sm bg-vk inline-block"></span>
                            {modoActivo === 'domicilios' ? 'Domicilios' : 'Manual'}
                          </span>
                          {modoActivo === 'manual_domicilios' && (
                            <span className="flex items-center gap-1.5 text-slate-700">
                              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-900 inline-block"></span> Domicilios: ${totalDomicilioQuincena.toLocaleString('es-CO')}
                            </span>
                          )}
                          {valorMeta > 0 && (
                            <span className="flex items-center gap-1.5 text-emerald-700">
                              <span className="w-3 border-t-2 border-dashed border-emerald-500 inline-block"></span> Meta diaria
                            </span>
                          )}
                        </div>
                        <GraficoBarrasQuincena
                          datos={datosParaGrafico}
                          maximo={maxMontoGrafico}
                          meta={valorMeta}
                          apilarDomicilios={modoActivo === 'manual_domicilios'}
                          diaSeleccionado={diaSeleccionadoModal}
                          onDia={setDiaSeleccionadoModal}
                          esDescanso={(dia) => (
                            anioModal < anioActualSistema ||
                            (anioModal === anioActualSistema && mesModal < mesActualSistema) ||
                            (anioModal === anioActualSistema && mesModal === mesActualSistema && dia < diaActualSys)
                          )}
                        />
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Desglose Día por Día</h4>
                          <span className="text-[10px] text-blue-600 font-medium">Haz clic en un día para ver detalles</span>
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {datosParaGrafico.map((item, idx) => {
                            const esDiaPasado = (
                              anioModal < anioActualSistema || 
                              (anioModal === anioActualSistema && mesModal < mesActualSistema) || 
                              (anioModal === anioActualSistema && mesModal === mesActualSistema && item.dia < diaActualSys)
                            );
                            const esDescanso = item.monto === 0 && esDiaPasado;
                            const cumpleMeta = valorMeta > 0 && item.monto >= valorMeta;

                            return (
                              <div 
                                key={idx} 
                                onClick={() => setDiaSeleccionadoModal(item.dia)}
                                className={`flex justify-between items-center px-3.5 py-2.5 rounded-xl text-xs cursor-pointer transition-all border ${
                                  cumpleMeta
                                    ? 'bg-emerald-50/80 border-emerald-200 hover:border-emerald-400 text-slate-900 font-medium shadow-2xs'
                                    : item.monto > 0 
                                      ? 'bg-blue-50/60 border-blue-200 hover:border-blue-400 hover:bg-blue-100/60 text-slate-900 font-medium shadow-2xs' 
                                      : esDescanso
                                        ? 'bg-amber-50/80 border-amber-200 hover:bg-amber-100/80 text-amber-900'
                                        : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  {item.tieneDomicilioFinalizado && (
                                    <span className="w-2.5 h-2.5 rounded-full bg-slate-800 inline-block shrink-0"></span>
                                  )}
                                  <span>Día {item.dia}</span>
                                  {item.domicilioMonto > 0 && (
                                    <span className="text-[9px] bg-slate-800 text-white font-bold px-1.5 py-0.5 rounded-md">
                                      Domi
                                    </span>
                                  )}
                                  {cumpleMeta && (
                                    <span className="text-[9px] bg-emerald-100 text-emerald-800 font-black px-1.5 py-0.2 rounded-md">
                                      🌟 ¡Meta cumplida!
                                    </span>
                                  )}
                                </span>
                                <div className="flex items-center gap-3">
                                  {!esDescanso && (
                                    <span className="text-[11px] text-slate-500">{item.serviciosCount} serv.</span>
                                  )}
                                  <span className={`font-bold ${
                                    cumpleMeta
                                      ? 'text-emerald-700'
                                      : item.monto > 0 
                                        ? 'text-blue-600' 
                                        : esDescanso 
                                          ? 'text-amber-600 uppercase tracking-wide text-[10px] bg-amber-100 px-2 py-0.5 rounded-md font-extrabold' 
                                          : 'text-slate-400'
                                  }`}>
                                    {esDescanso ? 'DESCANSO' : `$${item.monto.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 border-t border-sky-100 bg-sky-50/50 text-right flex-shrink-0">
                      <button 
                        onClick={() => {
                          setQuincenaActivaModal(null);
                          setDiaSeleccionadoModal(null);
                        }}
                        className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 text-white font-bold text-xs rounded-xl transition-all shadow-md cursor-pointer"
                      >
                        Cerrar Análisis
                      </button>
                    </div>
                  </div>

                  {diaSeleccionadoModal !== null && (() => {
                    const serviciosDelDia = diaSeleccionadoModal !== null ? (ingresosModal || []).filter(s => {
                      const rawFecha = s.fecha || s.date || s.createdAt || s.created_at;
                      if (!rawFecha) return false;
                      
                      let dS = 0, mS = -1, aS = 0;
                      if (typeof rawFecha === 'string') {
                        const limpia = rawFecha.split('T')[0];
                        if (limpia.includes('-')) {
                          const partes = limpia.split('-');
                          aS = parseInt(partes[0], 10);
                          mS = parseInt(partes[1], 10) - 1;
                          dS = parseInt(partes[2], 10);
                        }
                      }
                      if (dS === 0) {
                        const fechaObj = new Date(rawFecha);
                        if (!isNaN(fechaObj.getTime())) {
                          aS = fechaObj.getFullYear();
                          mS = fechaObj.getMonth();
                          dS = fechaObj.getDate();
                        }
                      }
                      return dS === diaSeleccionadoModal && mS === mesModal && aS === anioModal;
                    }) : [];

                    const totalGananciasDia = serviciosDelDia.reduce((acc, curr) => {
                      const val = (curr.ganancias !== undefined && !isNaN(Number(curr.ganancias))) 
                        ? Number(curr.ganancias) 
                        : (Number(curr.total) || Number(curr.precio) || Number(curr.valor) || 0);
                      return acc + val;
                    }, 0);

                    return (
                      <div className="vk-capa fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
                        <div className="bg-white border border-sky-300 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-900 flex flex-col max-h-[85vh]">
                          <div className="flex justify-between items-center px-6 py-4 border-b border-sky-100 bg-gradient-to-r from-blue-600 to-sky-600 text-white">
                            <div>
                              <span className="text-[10px] font-bold tracking-wider text-sky-100 uppercase">
                                Detalle de Caja
                              </span>
                              <h3 className="text-base font-black text-white">Servicios del Día {diaSeleccionadoModal}</h3>
                            </div>
                            <button 
                              onClick={() => setDiaSeleccionadoModal(null)}
                              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors font-bold text-sm cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>

                          <div className="p-6 overflow-y-auto space-y-3 flex-grow">
                            <div className="flex justify-between items-center bg-blue-50 px-4 py-3 rounded-2xl border border-blue-100 text-xs">
                              <span className="text-slate-600">Total servicios: <strong className="text-slate-900">{serviciosDelDia.length}</strong></span>
                              <span className="text-slate-600">Ganancias: <strong className="text-blue-600">${totalGananciasDia.toLocaleString()}</strong></span>
                            </div>

                            {serviciosDelDia.length === 0 ? (
                              <div className="text-center py-10 text-slate-400 text-xs">
                                No hay servicios registrados para este día.
                              </div>
                            ) : (
                              serviciosDelDia.map((srv, i) => {
                                const gananciaServicio = Number(srv.ganancias) || Number(srv.total) || 0;
                                const totalServicio = Number(srv.total) || 0;
                                const esDomicilioSrv = Boolean(srv.esDomicilio);

                                return (
                                  <div 
                                    key={i} 
                                    className={`border p-3.5 rounded-2xl space-y-2 transition-all ${
                                      esDomicilioSrv 
                                        ? 'bg-slate-800 border-slate-700 text-white hover:border-slate-500' 
                                        : 'bg-slate-50 border-slate-200 hover:border-blue-400'       
                                    }`}
                                  >
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                                          <span className={`text-xs font-bold block ${esDomicilioSrv ? 'text-white' : 'text-blue-900'}`}>
                                            {srv.servicio || 'Servicio sin nombre'}
                                          </span>
                                          
                                          {esDomicilioSrv ? (
                                            <span className="bg-slate-600 text-slate-100 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                                              Domicilio 🛵
                                            </span>
                                          ) : srv.esBarberia ? (
                                            <span className="bg-violet-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                                              💈 {srv.establecimientoNombre}
                                            </span>
                                          ) : (
                                            <span className="bg-blue-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                                              Manual ✍️
                                            </span>
                                          )}
                                        </div>
                                        <span className={`text-xs font-medium ${esDomicilioSrv ? 'text-slate-300' : 'text-slate-600'}`}>Cliente: {srv.cliente || 'General'}</span>
                                      </div>

                                      <div className="text-right">
                                        <span className={`text-xs font-extrabold block ${esDomicilioSrv ? 'text-white' : 'text-blue-600'}`}>
                                          +${gananciaServicio.toLocaleString()}
                                        </span>
                                        <span className={`text-[10px] ${esDomicilioSrv ? 'text-slate-300' : 'text-slate-400'}`}>Total: ${totalServicio.toLocaleString()}</span>
                                      </div>
                                    </div>

                                    <div className={`flex justify-between items-center text-[10px] border-t pt-2 font-mono ${esDomicilioSrv ? 'text-slate-300 border-slate-700' : 'text-slate-500 border-slate-200/60'}`}>
                                      <span>Hora: {srv.hora || 'N/A'}</span>
                                      {srv.porcentajeValor && <span>Comisión: {srv.porcentajeValor}%</span>}
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="p-4 border-t border-slate-100 bg-slate-50 text-right">
                            <button 
                              onClick={() => setDiaSeleccionadoModal(null)}
                              className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl transition-all cursor-pointer"
                            >
                              Volver al Resumen
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}
          </>
        );
      })()}


      {vistaTab === 'manual' ? (() => {
        const [modalMetaAbierto, setModalMetaAbierto] = React.useState(false);
        const tieneMetaDefinida = metaAuto.listo;
        const metaActual = metaAuto.meta || 0;

        const gananciaDiaActual = todosLosIngresos
          .filter(s => {
            const rawFecha = s.fecha || s.date || s.createdAt || s.created_at;
            if (!rawFecha) return false;
            return String(rawFecha).split('T')[0] === hoyStr;
          })
          .reduce((acc, item) => {
            const gananciaItem = item.ganancias !== undefined ? Number(item.ganancias) : ((Number(item.total) || 0) * (Number(porcentajeBarbero) || 0) / 100);
            return acc + gananciaItem;
          }, 0);

        const porcentajeProgreso = tieneMetaDefinida ? Math.max(0, metaAuto.progreso) : 0;
        void gananciaDiaActual;

        const filtrarPorTiempoActual = (lista) => {
          return (lista || []).filter(item => {
            const rawFecha = item.fechaHora || item.fecha || item.date || item.createdAt;
            if (!rawFecha) return false;
            const fechaItemStr = String(rawFecha).split('T')[0];
            const fechaItemObj = new Date(rawFecha);
            if (isNaN(fechaItemObj.getTime())) return false;

            if (filtroTiempo === 'dia') return fechaItemStr === hoyStr;
            if (filtroTiempo === 'especifico') return fechaItemStr === fechaEspecifica;
            if (filtroTiempo === 'rango') return fechaItemStr >= fechaInicio && fechaItemStr <= fechaFin;
            if (filtroTiempo === 'semana') {
              const primerDiaSemana = new Date(hoyObj);
              primerDiaSemana.setDate(hoyObj.getDate() - hoyObj.getDay());
              return fechaItemObj >= primerDiaSemana && fechaItemObj <= hoyObj;
            } 
            if (filtroTiempo === 'quincena') {
              const inicio = new Date(anioActual, mesActual, esPrimeraQuincenaActiva ? 1 : 16);
              const fin = new Date(anioActual, mesActual + 1, esPrimeraQuincenaActiva ? 16 : 0);
              return fechaItemObj >= inicio && fechaItemObj <= fin;
            } 
            if (filtroTiempo === 'mes') return fechaItemObj.getMonth() === mesActual && fechaItemObj.getFullYear() === anioActual;
            if (filtroTiempo === 'anio') return fechaItemObj.getFullYear() === anioActual;
            return true;
          });
        };

        const totalEgresosPeriodo = filtrarPorTiempoActual(listaEgresos).reduce((acc, item) => acc + (Number(item.monto) || 0), 0);
        const totalPropinasPeriodo = filtrarPorTiempoActual(listaPropinas).reduce((acc, item) => acc + (Number(item.monto) || 0), 0);
        const comisionesFiltradasPeriodo = filtrarPorTiempoActual(listaComisiones);
        const totalComisionesPeriodo = comisionesFiltradasPeriodo.reduce(
          (acc, item) => acc + (Number(item.gananciaComision ?? item.montoComision ?? item.monto) || 0),
          0
        );
        const montoProductoNum = parseFloat(nuevoProductoMonto) || 0;
        const pctComisionNum = parseFloat(porcentajeComisionProducto) || 0;
        const gananciaComisionEnVivo = (montoProductoNum * pctComisionNum) / 100;

        const obtenerMensajeDinamico = (porc, definida) => {
          if (!definida) return "⚠️ Establece tu meta";
          if (porc >= 100) return "¡Meta superada! 🚀";
          if (porc >= 75) return "¡Ya casi! 🔥";
          if (porc >= 40) return "¡A mitad de camino! 💪";
          return "¡Vas empezando! ⚡";
        };


        const radio = 36;
        const circunferencia = 2 * Math.PI * radio;
        const desplazamientoStroke = circunferencia - (porcentajeProgreso / 100) * circunferencia;

        return (
          <>
     <div className="relative z-10 mb-3 space-y-2">

  <div className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-[1.6fr_1fr] lg:gap-2">
  {/* Tarjeta principal de ganancia */}
  <div className="bg-vk-intenso rounded-2xl px-4 py-3.5 text-white shadow-lg shadow-blue-800/20 relative overflow-hidden">
    <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10 pointer-events-none" />
    <div className="absolute -left-8 -bottom-16 w-40 h-40 rounded-full bg-cyan-300/15 pointer-events-none" />

    <div className="relative flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-sky-100/90 truncate">
          {filtroTiempo === 'dia' ? 'Producido del día' : <>Tu ganancia · <span className="capitalize">{obtenerTextoFechaRecuadro()}</span></>}
        </p>
        {loading ? (
          <span className="block mt-1.5 vk-esqueleto bg-white/20! h-7 w-36" />
        ) : (
          <p className="text-[1.65rem] leading-tight font-black tracking-tight mt-0.5 truncate">
            <NumeroAnimado valor={Math.round(gananciaBarbero)} />
            <span className="text-xs font-bold text-sky-100 ml-1">{moneda()}</span>
          </p>
        )}
        {!loading && tasaBs && (
          <p className="text-[11px] font-bold text-sky-100/90 tabular-nums">≈ {fmtDinero(gananciaBarbero * tasaBs, 'VES')}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setModalMetaAbierto(true);
        }}
        className="vk-presion shrink-0 bg-white/15 hover:bg-white/25 ring-1 ring-white/25 text-white text-[11px] font-bold px-2.5 py-1 rounded-full cursor-pointer flex items-center gap-1"
      >
        <Target size={12} /> Meta quincena
      </button>
    </div>

    <div className="relative mt-2.5">
      <div className="flex justify-between items-center text-[10px] font-semibold text-sky-100 mb-1 gap-2">
        <span className="truncate">{obtenerMensajeDinamico(porcentajeProgreso, tieneMetaDefinida)}</span>
        {tieneMetaDefinida && <span className="shrink-0 tabular-nums">{Math.round(porcentajeProgreso)}% de {fmtDinero(metaActual)}</span>}
      </div>
      <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-white to-cyan-200 transition-[width] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ width: `${porcentajeProgreso}%` }}
        />
      </div>
      <p className="text-[10px] mt-1 text-sky-100/90 font-medium">
        {!tieneMetaDefinida
          ? 'Tu meta automática se activa al cerrar tu primera quincena con servicios.'
          : metaAuto.falta <= 0
            ? `¡Cumpliste la meta de la quincena! Vas ${fmtDinero(metaAuto.ganado - metaActual)} por encima`
            : metaAuto.adelantado
              ? `Vas adelantado ${fmtDinero(metaAuto.diferencia)} · necesitas ${fmtDinero(metaAuto.porDia)}/día`
              : `Vas ${fmtDinero(Math.abs(metaAuto.diferencia))} atrás · necesitas ${fmtDinero(metaAuto.porDia)}/día`}
      </p>
    </div>

    <div className="relative mt-2.5 pt-2 border-t border-white/15 flex justify-between items-center text-[11px] gap-2">
      <span className="text-sky-100/90 font-medium">Caja del período</span>
      <span className="font-extrabold text-right">{loading ? '—' : <><NumeroAnimado valor={totalWallet} /> {moneda()}</>}{!loading && tasaBs && <span className="block text-[10px] font-bold text-sky-100/80">≈ {fmtDinero(totalWallet * tasaBs, 'VES')}</span>}</span>
    </div>
  </div>

  {/* Accesos rápidos */}
  <div className="grid grid-cols-4 lg:grid-cols-2 gap-2">
    {[
      { id: 'meta', etiqueta: 'Meta', valor: tieneMetaDefinida ? `${Math.round(porcentajeProgreso)}%` : '—', Icono: Target, color: 'bg-blue-50 text-blue-600', al: () => setModalMetaAbierto(true) },
      { id: 'egresos', etiqueta: 'Egresos', valor: `-$${(totalEgresosPeriodo || 0).toLocaleString('es-CO')}`, Icono: TrendingDown, color: 'bg-rose-50 text-rose-600', al: () => setModalEgresosAbierto(true) },
      { id: 'propinas', etiqueta: 'Propinas', valor: `+$${(totalPropinasPeriodo || 0).toLocaleString('es-CO')}`, Icono: HandCoins, color: 'bg-emerald-50 text-emerald-600', al: () => setModalPropinasAbierto(true) },
      { id: 'comisiones', etiqueta: 'Comisiones', valor: `+$${Math.round(totalComisionesPeriodo || 0).toLocaleString('es-CO')}`, Icono: Tag, color: 'bg-indigo-50 text-indigo-600', al: () => setModalComisionesAbierto(true) },
    ].map(({ id, etiqueta, valor, Icono, color, al }) => (
      <button
        key={id}
        type="button"
        onClick={al}
        className="vk-presion bg-white ring-1 ring-slate-200/80 hover:ring-slate-300 rounded-xl px-1 py-1.5 flex flex-col items-center gap-0.5 cursor-pointer shadow-sm min-w-0"
      >
        <span className={`w-7 h-7 rounded-full flex items-center justify-center ${color}`}><Icono size={14} /></span>
        <span className="text-[10px] font-bold text-slate-500 truncate max-w-full leading-tight">{etiqueta}</span>
        <span className="text-[11px] font-black text-slate-900 truncate max-w-full tabular-nums leading-tight">{valor}</span>
      </button>
    ))}
  </div>

  </div>

  {/* Selector de Filtros de Tiempo Pro (Integrado) */}
  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1 py-0.5">
    {[
      { id: 'dia', label: 'Hoy' },
      { id: 'especifico', label: 'Día' },
      { id: 'rango', label: 'Rango' },
      { id: 'semana', label: 'Semana' },
      { id: 'quincena', label: 'Quincena' },
      { id: 'mes', label: 'Mes' },
      { id: 'anio', label: 'Año' },
    ].map((tab) => (
      <button
        key={tab.id}
        onClick={() => setFiltroTiempo(tab.id)}
        className={`vk-presion px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
          filtroTiempo === tab.id
            ? 'bg-slate-900 text-white shadow-md'
            : 'bg-white text-slate-600 hover:bg-slate-50 ring-1 ring-slate-200/80'
        }`}
      >
        {tab.label}
      </button>
    ))}
  </div>

  {/* Inputs Condicionales Compactos */}
  {filtroTiempo === 'especifico' && (
    <div className="vk-aparecer flex items-center justify-between gap-2 text-xs bg-white p-3 rounded-2xl ring-1 ring-slate-200/80 text-slate-800">
      <span className="font-semibold flex items-center gap-1.5">
        <Calendar size={14} className="text-blue-600" /> Día:
      </span>
      <input
        type="date"
        value={fechaEspecifica}
        onChange={(e) => setFechaEspecifica(e.target.value)}
        className="bg-white rounded-lg px-2 py-1 text-slate-800 text-[11px] focus:outline-none font-medium border border-sky-300 shadow-inner"
      />
    </div>
  )}

  {filtroTiempo === 'rango' && (
    <div className="vk-aparecer grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-2xl ring-1 ring-slate-200/80 text-slate-800">
      <div>
        <label className="block font-bold mb-0.5 text-slate-600 text-[9px]">Desde:</label>
        <input
          type="date"
          value={fechaInicio}
          onChange={(e) => setFechaInicio(e.target.value)}
          className="w-full bg-white border border-sky-300 rounded-lg px-2 py-1 text-slate-800 text-[11px] focus:outline-none font-medium shadow-inner"
        />
      </div>
      <div>
        <label className="block font-bold mb-0.5 text-slate-600 text-[9px]">Hasta:</label>
        <input
          type="date"
          value={fechaFin}
          onChange={(e) => setFechaFin(e.target.value)}
          className="w-full bg-white border border-sky-300 rounded-lg px-2 py-1 text-slate-800 text-[11px] focus:outline-none font-medium shadow-inner"
        />
      </div>
    </div>
  )}

</div>

    {/* Modal Comisiones por Venta de Productos */}
      {modalComisionesAbierto && (() => {
        const formularioVisible = abiertoAgregarProducto || Boolean(editandoComisionId);

        return (
          <div className="vk-capa fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-xs font-black text-indigo-700 uppercase flex items-center gap-2">
                    🏷️ Comisiones por Productos
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium capitalize">{obtenerTextoFechaRecuadro()}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalComisionesAbierto(false);
                    setAbiertoAgregarProducto(false);
                    setEditandoComisionId(null);
                    setNuevoProductoNombre('');
                    setNuevoProductoMonto('');
                  }}
                  className="text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Parte superior: Configuración del porcentaje de comisión y total del período */}
              <div className="bg-indigo-50/70 border border-indigo-200 p-3.5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black text-indigo-900 uppercase block">
                      Comisión Ganada ({obtenerTextoFechaRecuadro()})
                    </span>
                    <span className="text-lg font-black text-indigo-700">
                      +${Math.round(totalComisionesPeriodo).toLocaleString()} {moneda()}
                    </span>
                  </div>
                  <div className="w-28">
                    <label className="text-[9px] font-black text-indigo-900 uppercase block mb-1">
                      % Comisión Prod.
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={porcentajeComisionProducto}
                        onChange={(e) => setPorcentajeComisionProducto(e.target.value)}
                        className="w-full bg-white border border-indigo-200 rounded-xl px-2 py-1.5 text-xs font-black text-indigo-900 outline-none shadow-inner"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const pctVal = parseFloat(porcentajeComisionProducto);
                          if (isNaN(pctVal) || pctVal < 0 || pctVal > 100) {
                            alert('Ingresa un porcentaje válido entre 0 y 100.');
                            return;
                          }
                          const idProf = auth.currentUser?.uid || barberData?.id || barberData?.uid;
                          if (!idProf) {
                            alert('No hay una sesión activa.');
                            return;
                          }
                          try {
                            await updateDoc(doc(db, 'profesionales', idProf), {
                              porcentajeComisionProducto: pctVal
                            });
                            alert('¡Porcentaje de comisión guardado!');
                          } catch (err) {
                            console.error(err);
                            alert('Error al guardar el porcentaje.');
                          }
                        }}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-2 rounded-xl text-[10px] font-black cursor-pointer shadow-xs"
                        title="Guardar porcentaje por defecto"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                </div>

                {/* Cabecera con botón + para desglosar o recoger el formulario */}
                <div className="border-t border-indigo-200/70 pt-3 flex items-center justify-between">
                  <h4 className="text-[10px] font-black text-indigo-950 uppercase">
                    {editandoComisionId ? '✏️ Editar Venta de Producto' : 'Agregar Producto Vendido'}
                  </h4>
                  <button
                    type="button"
                    aria-expanded={formularioVisible}
                    aria-label={formularioVisible ? 'Recoger formulario de producto' : 'Agregar producto vendido nuevo'}
                    onClick={() => {
                      if (formularioVisible) {
                        setAbiertoAgregarProducto(false);
                        setEditandoComisionId(null);
                        setNuevoProductoNombre('');
                        setNuevoProductoMonto('');
                      } else {
                        setAbiertoAgregarProducto(true);
                      }
                    }}
                    className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-sm transition-all duration-200 cursor-pointer shadow-xs ${
                      formularioVisible
                        ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 rotate-45'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                    title={formularioVisible ? 'Cerrar formulario' : 'Agregar producto vendido'}
                  >
                    +
                  </button>
                </div>

                {/* Contenedor desplegable con transición suave */}
                <div
                  className={`grid transition-all duration-300 ease-in-out ${
                    formularioVisible ? 'grid-rows-[1fr] opacity-100 pt-1' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="Producto (Ej: Cera mate)"
                        value={nuevoProductoNombre || ''}
                        onChange={(e) => setNuevoProductoNombre(e.target.value)}
                        className="bg-white border border-indigo-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-medium shadow-inner"
                      />
                      <input
                        type="number"
                        placeholder={`Monto ${moneda()}`}
                        value={nuevoProductoMonto || ''}
                        onChange={(e) => setNuevoProductoMonto(e.target.value)}
                        className="bg-white border border-indigo-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-bold text-indigo-700 shadow-inner"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] bg-white/80 border border-indigo-100 px-3 py-2 rounded-xl">
                      <span className="text-slate-600 font-bold">Tu comisión ({pctComisionNum}%):</span>
                      <span className="font-black text-indigo-700">
                        +${Math.round(gananciaComisionEnVivo).toLocaleString()} {moneda()}
                      </span>
                    </div>
                    <div className="flex gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAbiertoAgregarProducto(false);
                          setEditandoComisionId(null);
                          setNuevoProductoNombre('');
                          setNuevoProductoMonto('');
                        }}
                        className="w-1/3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2.5 rounded-xl text-[10px] uppercase transition cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!nuevoProductoNombre.trim() || !nuevoProductoMonto || Number(nuevoProductoMonto) <= 0) {
                            alert('Ingresa el nombre del producto y un monto válido.');
                            return;
                          }
                          const montoVal = Number(nuevoProductoMonto);
                          const pctVal = Number(porcentajeComisionProducto) || 0;
                          const gananciaVal = Number(((montoVal * pctVal) / 100).toFixed(2));

                          try {
                            if (editandoComisionId) {
                              await updateDoc(doc(db, 'comisiones', editandoComisionId), {
                                producto: nuevoProductoNombre.trim(),
                                monto: montoVal,
                                porcentaje: pctVal,
                                gananciaComision: gananciaVal
                              });
                              alert('¡Comisión actualizada con éxito!');
                              setEditandoComisionId(null);
                            } else {
                              const currentUser = auth.currentUser;
                              if (!currentUser) {
                                alert('No hay una sesión activa.');
                                return;
                              }
                              await addDoc(collection(db, 'comisiones'), {
                                barberoId: currentUser.uid,
                                producto: nuevoProductoNombre.trim(),
                                monto: montoVal,
                                porcentaje: pctVal,
                                gananciaComision: gananciaVal,
                                fecha: hoyStr,
                                fechaHora: new Date().toISOString()
                              });
                              alert('¡Comisión registrada con éxito!');
                            }
                            setNuevoProductoNombre('');
                            setNuevoProductoMonto('');
                            setAbiertoAgregarProducto(false);
                          } catch (err) {
                            console.error(err);
                            alert('Error al guardar la comisión.');
                          }
                        }}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-[10px] uppercase shadow-md shadow-indigo-500/20 transition cursor-pointer"
                      >
                        {editandoComisionId ? 'Actualizar Comisión' : 'Guardar Comisión'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-[10px] font-black text-slate-700 uppercase">
                  Historial de Comisiones ({comisionesFiltradasPeriodo.length})
                </h4>
                <div className="max-h-48 overflow-y-auto border border-slate-100 rounded-2xl shadow-inner">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0 text-[10px]">
                      <tr>
                        <th className="p-2.5">Producto</th>
                        <th className="p-2.5">Venta / Comis.</th>
                        <th className="p-2.5">Fecha</th>
                        <th className="p-2.5 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {comisionesFiltradasPeriodo && comisionesFiltradasPeriodo.length > 0 ? (
                        comisionesFiltradasPeriodo.map((item) => {
                          const comGanada = Number(item.gananciaComision ?? item.montoComision ?? item.monto) || 0;
                          return (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="p-2.5 font-bold text-slate-900">
                                <div>{item.producto || item.nombre || 'Producto'}</div>
                                <div className="text-[9px] text-slate-400 font-semibold">{item.porcentaje || 0}%</div>
                              </td>
                              <td className="p-2.5">
                                <div className="text-indigo-700 font-black">+${Math.round(comGanada).toLocaleString()}</div>
                                <div className="text-[9px] text-slate-400 font-semibold">
                                  Venta: ${Number(item.monto || 0).toLocaleString()}
                                </div>
                              </td>
                              <td className="p-2.5 text-slate-400 text-[9px]">
                                {item.fecha || (item.fechaHora ? new Date(item.fechaHora).toLocaleDateString() : 'N/A')}
                              </td>
                              <td className="p-2.5 flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditandoComisionId(item.id);
                                    setAbiertoAgregarProducto(true);
                                    setNuevoProductoNombre(item.producto || item.nombre || '');
                                    setNuevoProductoMonto(item.monto || '');
                                    if (item.porcentaje !== undefined) {
                                      setPorcentajeComisionProducto(String(item.porcentaje));
                                    }
                                  }}
                                  className="bg-amber-100 hover:bg-amber-200 text-amber-900 px-2.5 py-1 rounded-xl font-bold cursor-pointer text-[10px]"
                                  title="Editar"
                                >
                                  ✏️
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (window.confirm('¿Estás seguro de eliminar esta comisión?')) {
                                      try {
                                        await deleteDoc(doc(db, 'comisiones', item.id));
                                        alert('Comisión eliminada');
                                      } catch (err) {
                                        console.error(err);
                                        alert('Error al eliminar');
                                      }
                                    }
                                  }}
                                  className="bg-rose-100 hover:bg-rose-200 text-rose-900 px-2.5 py-1 rounded-xl font-bold cursor-pointer text-[10px]"
                                  title="Eliminar"
                                >
                                  🗑️
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="4" className="p-6 text-center text-slate-400 italic text-[11px]">
                            No hay comisiones registradas en este período.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
            

            {modalMetaAbierto && (
              <ModalMetaAutomatica m={metaAuto} onCerrar={() => setModalMetaAbierto(false)} />
            )}
          </>
        );
      })() : (
        <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 border border-blue-800/60 p-5 rounded-3xl mb-4 shadow-xl text-white relative z-10">
          <div className="flex justify-between items-center gap-2 mb-2">
            <span className="text-sky-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
              <Home size={14} className="text-cyan-400" /> Ingresos Domicilios 100% (Finalizados) • <span className="text-white capitalize">{obtenerTextoFechaRecuadro()}</span>
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <h2 className="text-3xl sm:text-4xl font-black text-cyan-300">
              ${totalDomicilios100.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </h2>
            <span className="text-sky-200 font-bold text-xs">{moneda()}</span>
          </div>

          <div className="mt-2 text-xs text-slate-300 flex items-center gap-1.5 font-medium">
            <span>Total servicios a domicilio completados:</span>
            <span className="text-white font-extrabold">{citasFiltradas.length} citas</span>
          </div>
        </div>
      )}

  {/* Top 4 de los últimos 30 días */}
      <div className="mb-3 relative z-10">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <h2 className="text-sm font-black text-slate-900">Top · últimos {DIAS_RANKING} días</h2>
          <button
            type="button"
            onClick={() => setModalTop4VerMasOpen(true)}
            className="vk-presion text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-full cursor-pointer flex items-center gap-0.5"
          >
            Ver ranking <ChevronRight size={12} />
          </button>
        </div>
        {!rankingListo ? (
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map(i => <div key={i} className="vk-esqueleto h-[58px] rounded-xl" />)}
          </div>
        ) : top4Barberos.length === 0 ? (
          <div className="bg-white ring-1 ring-slate-200/80 rounded-xl p-3 text-center text-xs text-slate-500 font-medium">
            Aún no hay facturación en los últimos {DIAS_RANKING} días.
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {top4Barberos.map((b, idx) => {
              const puestos = [
                { icono: '🏆', fondo: 'vk-campeon ring-emerald-300' },
                { icono: '🥈', fondo: 'bg-white ring-slate-200/80' },
                { icono: '🥉', fondo: 'bg-white ring-slate-200/80' },
                { icono: '🏅', fondo: 'bg-white ring-slate-200/80' },
              ];
              const puesto = puestos[idx] || puestos[3];
              return (
                <div
                  key={b.id}
                  className={`vk-aparecer ring-1 rounded-xl px-1 py-1.5 flex flex-col items-center gap-0.5 min-w-0 shadow-sm ${puesto.fondo}`}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  title={`${idx + 1}.º ${b.nombre}`}
                >
                  {idx === 0 && (
                    <>
                      <span className="vk-confeti left-1 top-5" aria-hidden="true">✨</span>
                      <span className="vk-confeti right-1 top-3" style={{ animationDelay: '0.8s' }} aria-hidden="true">🎉</span>
                      <span className="vk-confeti left-1/2 top-8" style={{ animationDelay: '1.6s' }} aria-hidden="true">✨</span>
                    </>
                  )}
                  <span className="relative">
                    <span className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-xs font-black text-white bg-vk ring-2 ring-white">
                      {b.foto ? <img src={b.foto} alt={b.nombre} loading="lazy" className="w-full h-full object-cover" /> : b.nombre.split(' ').slice(0, 2).map(t => t[0]).join('').toUpperCase()}
                    </span>
                    <span className="absolute -bottom-1 -right-1.5 text-sm leading-none" aria-hidden="true">{puesto.icono}</span>
                  </span>
                  <span className={`text-[10px] font-extrabold truncate max-w-full leading-tight mt-1 ${idx === 0 ? 'text-white' : 'text-slate-900'}`}>{b.nombre.split(' ')[0]}</span>
                  <span className={`text-[9px] font-semibold truncate max-w-full leading-tight ${idx === 0 ? 'text-emerald-50' : 'text-slate-500'}`}>{b.nombre.split(' ').slice(1).join(' ') || ' '}</span>
                  {esDueno ? (
                    <span className={`text-[10px] font-black leading-tight tabular-nums ${idx === 0 ? 'text-white' : 'text-blue-700'}`}>{b.facturado >= 1e6 ? `$${(b.facturado / 1e6).toFixed(1).replace('.0', '')}M` : `$${Math.round(b.facturado / 1e3)}k`}</span>
                  ) : null}
                  <span className={`text-[9px] font-bold leading-none ${idx === 0 ? 'text-white' : 'text-slate-400'}`}>{idx + 1}.º · {b.servicios} serv.</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Ver más del Ranking Quincenal con estilos Visarka */}
      {modalTop4VerMasOpen && (
        <div className="vk-capa fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white/95 backdrop-blur-xl border border-sky-200 rounded-3xl shadow-2xl overflow-hidden text-slate-900 flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-sky-100 bg-gradient-to-r from-sky-50 via-blue-50/80 to-indigo-50/60 flex items-center justify-between">
              <div>
                <span className="text-[9px] font-black uppercase tracking-widest text-blue-600 flex items-center gap-1">
                  <Scissors size={11} /> VISARKA • ÚLTIMOS {DIAS_RANKING} DÍAS
                </span>
                <h3 className="text-sm font-black text-blue-950 uppercase">
                  Facturación por Profesional
                </h3>
                {esDueno && <p className="text-[11px] font-bold text-slate-600 mt-0.5 tabular-nums">Total {pesosRanking(ranking.total)} · {ranking.servicios} servicios</p>}
              </div>
              <button
                type="button"
                onClick={() => setModalTop4VerMasOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-sky-100 border border-sky-200 flex items-center justify-center text-slate-700 font-bold text-xs transition cursor-pointer shadow-2xs"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 flex-grow">
              {rankingQuincenaActiva.length > 0 ? (
                rankingQuincenaActiva.map((prof, idx) => (
                  <div key={prof.id} className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-50/80 to-white border border-sky-200/80 shadow-2xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white text-[10px] font-black flex items-center justify-center shrink-0 shadow-xs">#{idx + 1}</span>
                      <span className="w-8 h-8 rounded-full overflow-hidden bg-vk text-white text-[10px] font-black flex items-center justify-center shrink-0">
                        {prof.foto ? <img src={prof.foto} alt="" loading="lazy" className="w-full h-full object-cover" /> : prof.nombre.split(' ').slice(0, 2).map((t) => t[0]).join('').toUpperCase()}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs font-extrabold text-blue-950 truncate">{prof.nombre}</span>
                        <span className="block text-[11px] font-semibold text-slate-500">{prof.servicios} servicio{prof.servicios === 1 ? '' : 's'}</span>
                      </span>
                      {esDueno && <span className="text-sm font-black text-slate-900 tabular-nums shrink-0">{pesosRanking(prof.facturado)}</span>}
                    </div>
                    {esDueno && (
                      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                        <span className="rounded-xl bg-white ring-1 ring-sky-100 px-1.5 py-1"><span className="block text-[9px] font-bold uppercase text-slate-400">Ganancia</span><span className="block text-[11px] font-black text-emerald-700 tabular-nums">{pesosRanking(prof.ganancia)}</span></span>
                        <span className="rounded-xl bg-white ring-1 ring-sky-100 px-1.5 py-1"><span className="block text-[9px] font-bold uppercase text-slate-400">Ticket</span><span className="block text-[11px] font-black text-slate-800 tabular-nums">{pesosRanking(prof.ticket)}</span></span>
                        <span className="rounded-xl bg-white ring-1 ring-sky-100 px-1.5 py-1"><span className="block text-[9px] font-bold uppercase text-slate-400">Del total</span><span className="block text-[11px] font-black text-blue-700 tabular-nums">{prof.participacion}%</span></span>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-xs font-bold text-slate-400">
                  No hay profesionales con facturación en los últimos {DIAS_RANKING} días.
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-sky-100 bg-sky-50/50 text-right">
              <button
                type="button"
                onClick={() => setModalTop4VerMasOpen(false)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 text-white font-black text-[11px] uppercase shadow-md transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historial o Listados */}
      {vistaTab === 'manual' ? (
        <div className="relative z-10">
          <div className="flex justify-between items-center mb-1.5 px-1">
            <h2 className="text-sm font-black text-slate-900">Movimientos</h2>
            <span className="text-[11px] bg-white ring-1 ring-slate-200/80 text-slate-600 px-2.5 py-0.5 rounded-full font-bold">
              {loading ? '…' : `${serviciosFiltrados.reduce((acc, s) => acc + cantidadServiciosDe(s), 0)} servicios`}
            </span>
          </div>

          <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-100 text-slate-800">
            {loading ? (
              [0, 1, 2, 3].map(i => (
                <div key={i} className="px-3 py-2.5 flex items-center gap-2.5">
                  <div className="vk-esqueleto w-9 h-9 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="vk-esqueleto h-3.5 w-1/2" />
                    <div className="vk-esqueleto h-3 w-2/3" />
                  </div>
                  <div className="vk-esqueleto h-4 w-16" />
                </div>
              ))
            ) : serviciosFiltrados && serviciosFiltrados.length > 0 ? (
              [...serviciosFiltrados]
                .sort((a, b) => {
                  const fechaA = new Date(`${a.fecha || '1970-01-01'}T${a.hora || '00:00'}`);
                  const fechaB = new Date(`${b.fecha || '1970-01-01'}T${b.hora || '00:00'}`);
                  return fechaB - fechaA;
                })
                .map((srv, index) => {
                  const esDomicilio = Boolean(srv.esDomicilio);
                  const esBarberia = Boolean(srv.esBarberia);
                  const estadoActual = (srv.estado || srv.estadoPago || 'pagado').toLowerCase().trim();
                  const domicilioNoFinalizado = esDomicilio && !esEstadoDomicilioFinalizado(estadoActual);
                  const esPendiente = !esDomicilio && estadoActual === 'pendiente';
                  const esPagado = !esDomicilio && estadoActual === 'pagado';
                  const esConfirmado = !esDomicilio && estadoActual === 'confirmado';

                  const totalServicio = (esPendiente || domicilioNoFinalizado) ? 0 : (Number(srv.precioTotal) || Number(srv.total) || 0);
                  const gananciaServicio = (esPendiente || domicilioNoFinalizado) ? 0 : (Number(srv.valorComision) || Number(srv.ganancias) || (totalServicio * Number(srv.porcentajeValor || srv.comisionPorcentaje || 35)) / 100);

                  return (
                    <div
                      key={srv.id || index}
                      className="vk-aparecer px-3 py-2.5 flex items-center gap-2.5 hover:bg-slate-50/80 transition-colors"
                      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        esDomicilio
                          ? 'bg-indigo-50 text-indigo-600'
                          : esPendiente
                            ? 'bg-amber-50 text-amber-600'
                            : esConfirmado
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-blue-50 text-blue-600'
                      }`}>
                        {esDomicilio ? <Home size={15} /> : <Scissors size={15} />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-[13px] font-extrabold text-slate-900 truncate">
                            {srv.clienteNombre || srv.cliente || 'General'}
                          </p>
                          <span className={`text-[9px] font-bold px-1.5 py-px rounded-full shrink-0 ${
                            esDomicilio
                              ? (domicilioNoFinalizado ? 'bg-amber-50 text-amber-700' : 'bg-indigo-50 text-indigo-700')
                              : esPendiente
                                ? 'bg-amber-50 text-amber-700'
                                : esConfirmado
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-blue-50 text-blue-700'
                          }`}>
                            {esDomicilio ? (domicilioNoFinalizado ? 'Domicilio en curso' : 'Domicilio') : esPendiente ? 'Pendiente' : esConfirmado ? 'Confirmado' : 'Pagado'}
                          </span>
                          {esBarberia && (
                            <span title="Registrado por la barbería: solo ella puede modificarlo" className="text-[9px] font-extrabold px-1.5 py-px rounded-full shrink-0 bg-violet-100 text-violet-700 truncate max-w-[9rem]">
                              💈 {srv.establecimientoNombre}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{srv.servicio || 'Servicio sin nombre'}</p>
                        <p className="text-[10px] text-slate-400 tabular-nums">{srv.fecha || 'Sin fecha'} · {srv.hora || '--:--'}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className={`text-[13px] font-black tabular-nums ${(esPendiente || domicilioNoFinalizado) ? 'text-slate-400' : 'text-emerald-600'}`}>
                          {(esPendiente || domicilioNoFinalizado) ? '$0' : `+$${Math.round(gananciaServicio).toLocaleString('es-CO')}`}
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums">de ${totalServicio.toLocaleString('es-CO')}</p>
                        {esBarberia && <p className="text-[9px] font-bold text-violet-600 mt-1">Solo la barbería lo edita</p>}
                        {!esDomicilio && !esBarberia && (
                          <div className="flex items-center justify-end gap-1 mt-1">
                            <button
                              onClick={() => abrirModalEditar(srv)}
                              aria-label="Editar servicio"
                              className="vk-presion w-7 h-7 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 flex items-center justify-center cursor-pointer"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => {
                                setServicioAEliminar(srv);
                                setModalEliminarOpen(true);
                              }}
                              aria-label="Eliminar servicio"
                              className="vk-presion w-7 h-7 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs font-medium">
                No hay movimientos en este período.
              </div>
            )}
          </div>

          {modalConfirmarEstadoOpen && servicioAConfirmar && (
            <div className="vk-capa fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
              <div className="bg-white border border-blue-200 rounded-3xl w-full max-w-xs p-6 space-y-4 shadow-2xl text-slate-900 text-center">
                <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold shadow-inner">
                  ✓
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-blue-950 uppercase">Confirmar Cita</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    ¿Estás seguro de que la cita de <strong className="text-slate-800">{servicioAConfirmar.clienteNombre || servicioAConfirmar.cliente}</strong> está correcta para cambiar su estado a <strong className="text-emerald-700">Confirmado</strong>?
                  </p>
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button 
                    type="button" 
                    onClick={() => {
                      setModalConfirmarEstadoOpen(false);
                      setServicioAConfirmar(null);
                    }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 rounded-2xl text-xs transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="button" 
                    onClick={confirmarEstadoCitaFinal}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 rounded-2xl text-xs shadow-md transition cursor-pointer uppercase tracking-wide"
                  >
                    Sí, Confirmar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white/80 backdrop-blur-xl border border-white rounded-3xl overflow-hidden shadow-xl relative z-10">
          <div className="p-4 border-b border-sky-100 flex justify-between items-center bg-gradient-to-r from-sky-50/80 to-blue-50/80">
            <h3 className="text-xs font-black text-blue-950 uppercase flex items-center gap-2">
              <Home size={15} className="text-blue-700" /> Domicilios con Estado Finalizado
            </h3>
            <span className="text-[10px] bg-blue-100 text-blue-950 px-3 py-1 rounded-full font-black border border-blue-200 shadow-2xs">
              {diasAgrupadosDomicilios.length} días activos
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {loadingCitas ? (
              <div className="py-12 text-center text-blue-400 text-xs font-bold animate-pulse">Buscando citas en la base de datos...</div>
            ) : diasAgrupadosDomicilios.length > 0 ? (
              diasAgrupadosDomicilios.map((grupo) => (
                <div key={grupo.fecha} className="p-4 hover:bg-slate-50/60 transition-colors">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-black text-blue-950 flex items-center gap-2 bg-sky-50 px-3 py-1.5 rounded-xl border border-sky-200 shadow-2xs">
                      <Calendar size={14} className="text-blue-700" /> {grupo.fecha}
                    </span>
                    <span className="text-xs font-black text-blue-900 bg-blue-100/80 px-3 py-1.5 rounded-xl border border-blue-200 shadow-2xs">
                      Total 100%: ${grupo.totalCaja.toLocaleString()} {moneda()}
                    </span>
                  </div>

                  <div className="space-y-2.5 pl-1">
                    {grupo.citas.map((cita) => (
                      <div key={cita.id} className="bg-white border border-sky-100 p-3.5 rounded-2xl text-xs flex justify-between items-center shadow-sm hover:border-sky-300 transition-all">
                        <div>
                          <p className="font-extrabold text-blue-950 flex items-center gap-1.5 text-sm">
                            <User size={13} className="text-blue-600" /> {cita.clienteNombre || cita.cliente || 'Cliente'}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            <span className="font-bold text-blue-900">{cita.servicio || 'Servicio a Domicilio'}</span> • <span className="text-blue-700 font-semibold">{cita.hora}</span>
                          </p>
                          {cita.direccion && (
                            <p className="text-[11px] text-blue-800 font-medium mt-1">📍 {cita.direccion}</p>
                          )}
                          <div className="flex items-center gap-1.5 mt-2">
                            <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-lg">
                              <CheckCircle2 size={11} /> Finalizado
                            </span>
                          </div>
                        </div>

                        <div className="text-right flex flex-col items-end gap-1.5">
                          <p className="text-sm font-black text-blue-950">
                            ${parsearPrecioCita(cita).toLocaleString()} {moneda()}
                          </p>
                          <button
                            onClick={() => { setCitaSeleccionadaDetalle(cita); setModalCitaDetalleOpen(true); }}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md text-xs flex items-center gap-1 font-bold transition-all cursor-pointer"
                          >
                            <Eye size={13} /> Ver más
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs font-medium">
                No hay citas con estado <strong className="text-blue-900">finalizado</strong> registradas para este período.
              </div>
            )}
          </div>
        </div>
      )}

      {modalCitaDetalleOpen && citaSeleccionadaDetalle && (
        <div className="vk-capa fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
          <div className="bg-white border border-sky-200 rounded-3xl p-5 max-w-sm w-full shadow-2xl">
            <h3 className="text-sm font-bold text-blue-950 mb-3 flex items-center gap-2">
              <Home size={16} className="text-blue-700" /> Detalle Cita Domicilio (100%)
            </h3>
            <div className="space-y-2 text-xs text-slate-700 mb-4 bg-sky-50/60 p-4 rounded-2xl border border-sky-100">
              <p><strong className="text-blue-900">Cliente:</strong> {citaSeleccionadaDetalle.clienteNombre || citaSeleccionadaDetalle.cliente}</p>
              <p><strong className="text-blue-900">Servicio:</strong> {citaSeleccionadaDetalle.servicio}</p>
              <p><strong className="text-blue-900">Dirección:</strong> {citaSeleccionadaDetalle.direccion || 'No especificada'}</p>
              <p><strong className="text-blue-900">Teléfono:</strong> {citaSeleccionadaDetalle.telefono || 'No especificado'}</p>
              <p><strong className="text-blue-900">Fecha y Hora:</strong> {citaSeleccionadaDetalle.fecha} - {citaSeleccionadaDetalle.hora}</p>
              <p><strong className="text-blue-900">Estado:</strong> <span className="text-emerald-700 font-bold uppercase">{citaSeleccionadaDetalle.estado}</span></p>
              <p className="pt-2 border-t border-sky-200"><strong className="text-blue-950">Valor Total (100%):</strong> <span className="text-blue-900 font-black text-sm">${parsearPrecioCita(citaSeleccionadaDetalle).toLocaleString()} {moneda()}</span></p>
            </div>

            <button
              onClick={() => setModalCitaDetalleOpen(false)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-2xl transition-all text-xs shadow-md cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {modalEliminarOpen && servicioAEliminar && (
        <div className="vk-capa fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex justify-center items-center p-3 z-50">
          <div className="bg-white border border-rose-200 rounded-3xl p-6 max-w-xs w-full shadow-2xl text-center">
            <div className="w-14 h-14 bg-rose-100 border border-rose-200 rounded-full flex items-center justify-center mx-auto mb-3 text-rose-600 shadow-inner">
              <AlertTriangle size={26} />
            </div>
            <h3 className="text-base font-black text-slate-900 mb-1">¿Eliminar registro?</h3>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              Estás a punto de eliminar el servicio de <strong className="text-rose-600">{servicioAEliminar.cliente}</strong> por <strong className="text-rose-600">${Number(servicioAEliminar.total).toLocaleString()}</strong>.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setModalEliminarOpen(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-2xl text-xs border border-slate-200 transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={ejecutarEliminacion}
                className="bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 text-white font-bold py-2.5 rounded-2xl text-xs shadow-lg shadow-rose-500/25 transition-all cursor-pointer"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registrar: elegir tipo de registro */}
      {menuRegistrarOpen && (
        <div className="vk-capa fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50" onClick={() => setMenuRegistrarOpen(false)}>
          <div className="bg-white rounded-3xl p-4 max-w-sm w-full shadow-2xl space-y-2.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-1 pb-1">
              <h3 className="text-sm font-black text-slate-900 uppercase">¿Qué quieres registrar?</h3>
              <button type="button" aria-label="Cerrar" onClick={() => setMenuRegistrarOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
            </div>
            <button
              type="button"
              onClick={abrirRegistroIndependiente}
              className="vk-presion w-full flex items-center gap-3 p-3.5 rounded-2xl ring-1 ring-sky-200 bg-sky-50 hover:bg-sky-100 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0"><Scissors size={18} /></span>
              <span className="min-w-0">
                <span className="block text-[13px] font-black text-slate-900">Registrar servicio independiente</span>
                <span className="block text-[11px] text-slate-500">Un cliente y los servicios que se le hicieron.</span>
              </span>
            </button>
            <button
              type="button"
              onClick={abrirRegistroProducido}
              className="vk-presion w-full flex items-center gap-3 p-3.5 rounded-2xl ring-1 ring-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0"><HandCoins size={18} /></span>
              <span className="min-w-0">
                <span className="block text-[13px] font-black text-slate-900">Registrar producido total del día</span>
                <span className="block text-[11px] text-slate-500">El total del día y cuántos servicios fueron.</span>
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Registrar el producido total del día */}
      {modalProducidoOpen && (() => {
        const totalP = Number(String(producido.total).replace(/[^0-9]/g, '')) || 0;
        const pctP = Number(producido.porcentaje) || 0;
        const gananciaP = Math.round((totalP * pctP) / 100);
        const cantidadP = parseInt(producido.cantidad, 10) || 0;
        return (
          <div className="vk-capa fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
            <div className="bg-white border border-emerald-200 rounded-3xl p-5 max-w-sm w-full shadow-2xl">
              <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2">
                <h3 className="text-sm font-black text-slate-900 uppercase">Producido total del día</h3>
                <button type="button" aria-label="Cerrar" onClick={() => setModalProducidoOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
              </div>
              <form onSubmit={handleGuardarProducido} className="space-y-3 text-xs">
                <div>
                  <label htmlFor="producido-total" className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Precio total del día</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-slate-400">$</span>
                    <input
                      id="producido-total"
                      inputMode="numeric"
                      required
                      autoFocus
                      value={totalP ? totalP.toLocaleString('es-CO') : ''}
                      onChange={(e) => setProducido(p => ({ ...p, total: e.target.value.replace(/[^0-9]/g, '') }))}
                      placeholder="0"
                      className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl pl-7 pr-3 py-2.5 text-[16px] font-black tabular-nums outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="producido-cantidad" className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Cantidad de servicios</label>
                    <input
                      id="producido-cantidad"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      required
                      value={producido.cantidad}
                      onChange={(e) => setProducido(p => ({ ...p, cantidad: e.target.value }))}
                      placeholder="Ej: 12"
                      className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl px-3 py-2.5 text-[16px] font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="producido-pct" className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Tu porcentaje</label>
                    <div className="relative">
                      <input
                        id="producido-pct"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="100"
                        step="0.5"
                        required
                        value={producido.porcentaje}
                        onChange={(e) => setProducido(p => ({ ...p, porcentaje: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl pl-3 pr-7 py-2.5 text-[16px] font-bold tabular-nums outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 font-black text-slate-400">%</span>
                    </div>
                  </div>
                </div>
                <div>
                  <label htmlFor="producido-fecha" className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Día</label>
                  <input
                    id="producido-fecha"
                    type="date"
                    required
                    value={producido.fecha}
                    onChange={(e) => setProducido(p => ({ ...p, fecha: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl px-3 py-2.5 text-[16px] outline-none"
                  />
                </div>

                <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 space-y-1">
                  <div className="flex justify-between text-slate-600"><span>Total del día</span><span className="font-bold tabular-nums">${totalP.toLocaleString('es-CO')}</span></div>
                  <div className="flex justify-between text-slate-600"><span>Tu parte ({pctP}%)</span><span className="text-base font-black text-emerald-700 tabular-nums">${gananciaP.toLocaleString('es-CO')}</span></div>
                  <div className="flex justify-between text-slate-600"><span>Servicios del día</span><span className="font-bold tabular-nums">{cantidadP}</span></div>
                  <p className="text-[10px] text-slate-500 pt-1">Tu parte se suma a la quincena y los servicios al conteo de ese día.</p>
                </div>

                <button
                  type="submit"
                  disabled={guardando || totalP <= 0 || cantidadP <= 0}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black uppercase text-xs shadow-md cursor-pointer"
                >
                  {guardando ? 'Guardando…' : 'Registrar producido'}
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Modal de Registro */}
      {modalAgregarOpen && (
       <div className="vk-capa fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
          <div className="bg-white border border-sky-200 rounded-3xl p-5 max-w-sm w-full shadow-2xl">
            <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2">
              <h3 className="text-sm font-black text-slate-900 uppercase">Registrar Nuevo Servicio</h3>
              <button onClick={() => setModalAgregarOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <form onSubmit={handleGuardarServicio} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Nombre del Cliente</label>
                <input
                  type="text"
                  required
                  value={nuevoServicio.cliente}
                  onChange={(e) => setNuevoServicio({ ...nuevoServicio, cliente: e.target.value })}
                  placeholder="Ej. Carlos Pérez"
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                />
                <button
                  type="button"
                  onClick={() => setMasInfoAbierta(v => !v)}
                  aria-expanded={masInfoAbierta}
                  className="vk-presion mt-2 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full cursor-pointer"
                >
                  <Plus size={12} className={`transition-transform duration-300 ${masInfoAbierta ? 'rotate-45' : ''}`} /> Más info
                </button>
                <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${masInfoAbierta ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                  <div className="overflow-hidden">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                      <input
                        type="tel"
                        inputMode="tel"
                        name="clienteTelefono"
                        value={nuevoServicio.clienteTelefono}
                        onChange={(e) => setNuevoServicio({ ...nuevoServicio, clienteTelefono: e.target.value })}
                        placeholder="Teléfono del cliente"
                        tabIndex={masInfoAbierta ? 0 : -1}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="email"
                        name="clienteEmail"
                        value={nuevoServicio.clienteEmail}
                        onChange={(e) => setNuevoServicio({ ...nuevoServicio, clienteEmail: e.target.value })}
                        placeholder="Correo del cliente"
                        tabIndex={masInfoAbierta ? 0 : -1}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Con teléfono o correo, este cliente se guarda en tu sección Clientes.</p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Servicios Internos</label>
                <div className="relative mb-2">
                  <div className="flex items-center gap-2">
                    <div 
                      onClick={() => setIsOpenServicios(!isOpenServicios)}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-slate-800 flex items-center justify-between cursor-pointer hover:border-blue-400 shadow-inner transition-all duration-200"
                    >
                      <span className="text-xs text-slate-600 font-medium">Selecciona un servicio...</span>
                      <svg 
                        className={`w-4 h-4 text-slate-400 transition-transform duration-300 ease-out ${isOpenServicios ? 'rotate-180 text-blue-600' : ''}`} 
                        fill="none" 
                        stroke="currentColor" 
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsOpenServicios(false);
                        setModalServicioInternoOpen(true);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white w-10 h-10 rounded-2xl flex items-center justify-center text-lg font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer shrink-0 z-20"
                      title="Registrar nuevo servicio interno"
                    >
                      +
                    </button>
                  </div>

                  {isOpenServicios && (
                    <div className="absolute z-50 left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-72 overflow-y-auto p-2 space-y-1.5">
                      {/* Buscador para asignar el servicio rápido */}
                      <div className="sticky -top-2 -mx-2 -mt-2 px-2 pt-2 pb-1.5 bg-white z-10">
                        <input
                          autoFocus
                          value={buscarServicioReg}
                          onChange={(e) => setBuscarServicioReg(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          placeholder="Buscar servicio…"
                          aria-label="Buscar servicio interno"
                          className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl px-3 py-2 text-[16px] sm:text-xs outline-none"
                        />
                      </div>
                      {Array.isArray(serviciosFirebase) && serviciosFirebase.length > 0 ? (
                        serviciosFirebase
                          .filter(serv => {
                            const duracion = serv.duracion ? String(serv.duracion).toLowerCase().trim() : '';
                            const esInterno = duracion === 'interno';
                            const idDelBarberoActual = auth.currentUser?.uid;
                            const esDelBarbero = String(serv.barberoId || serv.barberId || serv.barberoid) === String(idDelBarberoActual);
                            const coincide = !buscarServicioReg.trim() || normalizarServicio(`${serv.nombre || serv.servicio} ${grupoServicio(serv.grupo)?.nombre || ''}`).includes(normalizarServicio(buscarServicioReg));
                            return esInterno && esDelBarbero && coincide;
                          })
                          .sort((a, b) => (ORDEN_GRUPO[a.grupo] ?? 99) - (ORDEN_GRUPO[b.grupo] ?? 99) || (a.orden ?? 999) - (b.orden ?? 999))
                          .map(serv => {
                            const colorServicio = serv.color || serv.colorHex || '#3b82f6';
                            return (
                              <div
                                key={serv.id}
                                onClick={() => {
                                  const servicioId = serv.id;
                                  const yaSeleccionado = (nuevoServicio.serviciosSeleccionados || []).some(s => s.id === servicioId);
                                  
                                  if (!yaSeleccionado) {
                                    const nuevosSeleccionados = [...(nuevoServicio.serviciosSeleccionados || []), serv];
                                    const nuevoTotal = nuevosSeleccionados.reduce((acc, curr) => {
                                      const precioLimpiado = parseFloat(String(curr.precio || curr.total || 0).replace(/[^0-9.-]+/g,"")) || 0;
                                      return acc + precioLimpiado;
                                    }, 0);
                                    const nombresConcatenados = nuevosSeleccionados.map(s => s.nombre || s.servicio).join(' + ');

                                    setNuevoServicio({
                                      ...nuevoServicio,
                                      serviciosSeleccionados: nuevosSeleccionados,
                                      servicio: nombresConcatenados,
                                      total: nuevoTotal
                                    });
                                  }
                                  setIsOpenServicios(false);
                                  setBuscarServicioReg('');
                                }}
                                style={{ backgroundColor: `${colorServicio}15`, borderColor: `${colorServicio}40` }}
                                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer active:scale-[0.98] transition-all group shadow-2xs"
                              >
                                <span className="font-bold text-slate-800 text-xs">
                                  {serv.nombre || serv.servicio}
                                </span>
                                <span className="font-extrabold text-xs px-2.5 py-1 rounded-lg text-white shadow-xs shrink-0" style={{ backgroundColor: colorServicio }}>
                                  ${(Number(String(serv.precio || serv.total || 0).replace(/[^0-9]/g, '')) || 0).toLocaleString('es-CO')}
                                </span>
                              </div>
                            );
                          })
                      ) : (
                        <div className="py-4 text-center text-slate-400 text-xs">
                          No hay servicios internos registrados.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {nuevoServicio.serviciosSeleccionados && nuevoServicio.serviciosSeleccionados.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {nuevoServicio.serviciosSeleccionados.map((s, index) => (
                      <span key={s.id || index} className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-800 px-2.5 py-1 rounded-xl font-bold text-[10px]">
                        {s.nombre || s.servicio} (${s.precio || s.total})
                        <button
                          type="button"
                          onClick={() => {
                            const nuevosSeleccionados = nuevoServicio.serviciosSeleccionados.filter((_, i) => i !== index);
                            const nuevoTotal = nuevosSeleccionados.reduce((acc, curr) => {
                              const precioLimpiado = parseFloat(String(curr.precio || curr.total || 0).replace(/[^0-9.-]+/g,"")) || 0;
                              return acc + precioLimpiado;
                            }, 0);
                            const nombresConcatenados = nuevosSeleccionados.map(item => item.nombre || item.servicio).join(' + ');

                            setNuevoServicio({
                              ...nuevoServicio,
                              serviciosSeleccionados: nuevosSeleccionados,
                              servicio: nombresConcatenados,
                              total: nuevoTotal
                            });
                          }}
                          className="hover:text-rose-600 font-bold ml-1 cursor-pointer"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Total ({moneda()})</label>
                  <input
                    type="number"
                    required
                    value={nuevoServicio.total}
                    onChange={(e) => setNuevoServicio({ ...nuevoServicio, total: e.target.value })}
                    placeholder="Ej. 45000"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-900 focus:outline-none focus:border-blue-500 font-black text-blue-600 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">% Profesional</label>
                  <input
                    type="text"
                    readOnly
                    value={`${nuevoServicio.porcentajeBarberForm || 0}%`}
                    onClick={() => setMostrarAlertaPerfil(true)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-600 font-black cursor-pointer select-none shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Ganancias (Calculado)</label>
                <input
                  type="text"
                  disabled
                  value={`$${gananciaCalculadaEnVivo.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${moneda()}`}
                  className="w-full bg-blue-50 border border-blue-200 rounded-2xl px-3 py-2 text-[16px] text-blue-900 font-black shadow-inner cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 [&>div]:min-w-0">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Fecha</label>
                  <input
                    type="date"
                    value={nuevoServicio.fecha || hoyStr}
                    onChange={(e) => { setChoqueAgenda(null); setNuevoServicio({ ...nuevoServicio, fecha: e.target.value }); }}
                    className="block min-w-0 max-w-full appearance-none w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Hora</label>
                  <input
                    type="time"
                    value={nuevoServicio.hora}
                    onChange={(e) => { setChoqueAgenda(null); setNuevoServicio({ ...nuevoServicio, hora: e.target.value }); }}
                    className="block min-w-0 max-w-full appearance-none w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
              </div>

              {choqueAgenda && (
                <div role="alert" className="vk-aparecer rounded-2xl bg-amber-50 ring-1 ring-amber-300 p-3 space-y-2">
                  <p className="text-[13px] font-extrabold text-amber-900">⛔ Esa hora ya está ocupada</p>
                  <p className="text-[12px] text-amber-900/80">
                    {choqueAgenda.con.tipo === 'bloqueo' ? 'Tienes un bloqueo' : `Ya está ${choqueAgenda.con.texto}`} de {horaCorta(choqueAgenda.con.ini, true)} a {horaCorta(choqueAgenda.con.fin, true)} · elige un espacio libre ({choqueAgenda.duracion} min):
                  </p>
                  {choqueAgenda.huecos.length ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {choqueAgenda.huecos.map((h) => (
                        <button key={h.ini} type="button" disabled={guardando}
                          onClick={() => { setNuevoServicio((n) => ({ ...n, hora: aHHMM(h.ini) })); handleGuardarServicio(null, { hora: aHHMM(h.ini), duracion: h.dur, ajustado: h.ajustado }); }}
                          className="vk-presion text-left rounded-xl bg-white ring-1 ring-amber-200 px-2.5 py-2 cursor-pointer disabled:opacity-50">
                          <span className="block text-[13px] font-black text-slate-900">{horaCorta(h.ini, true)}</span>
                          <span className={`block text-[11px] font-bold ${h.ajustado ? 'text-orange-600' : 'text-emerald-700'}`}>{h.ajustado ? `Se ajusta a ${h.dur} min` : `Libre hasta ${horaCorta(h.fin)}`}</span>
                        </button>
                      ))}
                    </div>
                  ) : <p className="text-[12px] font-bold text-amber-900">No quedan espacios libres ese día. Cambia la fecha.</p>}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAgregarOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-2xl transition-all border border-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 disabled:bg-blue-300 text-white font-black py-2.5 rounded-2xl transition-all shadow-md shadow-sky-500/25 flex items-center justify-center cursor-pointer"
                >
                  {guardando ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalEditarOpen && (
        <div className="vk-capa fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
          <div className="bg-white border border-sky-200 rounded-3xl p-5 max-w-sm w-full shadow-2xl">
            <h3 className="text-sm font-black text-slate-900 mb-3 uppercase">Editar Servicio</h3>
            <form onSubmit={handleActualizarServicio} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Nombre del Cliente</label>
                <input
                  type="text"
                  required
                  value={formEdicion.cliente}
                  onChange={(e) => setFormEdicion({ ...formEdicion, cliente: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Descripción del Servicio</label>
                <input
                  type="text"
                  value={formEdicion.servicio}
                  onChange={(e) => setFormEdicion({ ...formEdicion, servicio: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Total ({moneda()})</label>
                  <input
                    type="number"
                    required
                    value={formEdicion.total}
                    onChange={(e) => setFormEdicion({ ...formEdicion, total: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">% Barbero</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={formEdicion.porcentajeBarberForm}
                    onChange={(e) => setFormEdicion({ ...formEdicion, porcentajeBarberForm: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-900 font-bold focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Ganancias (Calculado)</label>
                <input
                  type="text"
                  disabled
                  value={`$${gananciaEditCalculadaEnVivo.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${moneda()}`}
                  className="w-full bg-blue-50 border border-blue-200 rounded-2xl px-3 py-2 text-[16px] text-blue-900 font-black shadow-inner cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Fecha</label>
                  <input
                    type="date"
                    value={formEdicion.fecha}
                    onChange={(e) => setFormEdicion({ ...formEdicion, fecha: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Hora</label>
                  <input
                    type="time"
                    value={formEdicion.hora}
                    onChange={(e) => setFormEdicion({ ...formEdicion, hora: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalEditarOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-2xl transition-all border border-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 disabled:bg-blue-300 text-white font-black py-2.5 rounded-2xl transition-all shadow-md shadow-sky-500/25 flex items-center justify-center cursor-pointer"
                >
                  {guardando ? 'Actualizando...' : 'Actualizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalServicioInternoOpen && (
        <div className="vk-capa fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[9999] flex flex-col justify-end">
          <div className="bg-white border-t border-sky-100 rounded-t-3xl p-6 w-full max-w-lg mx-auto shadow-2xl animate-in slide-in-from-bottom duration-300 max-h-[85vh] overflow-y-auto">
            
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mb-4"></div>

            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-black text-slate-900">✨ Nuevo Servicio Interno</h3>
              <button 
                type="button"
                onClick={() => setModalServicioInternoOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form 
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await addDoc(collection(db, "servicios"), {
                    nombre: nuevoServicioInterno.nombre.toUpperCase(),
                    precio: String(nuevoServicioInterno.precio),
                    color: nuevoServicioInterno.color,
                    duracion: "interno",
                    categoria: "servicio",
                    barberoId: auth.currentUser?.uid || ""
                  });

                  setModalServicioInternoOpen(false);
                  setNuevoServicioInterno({ nombre: '', precio: '', color: '#3a87fe' });
                } catch (error) {
                  console.error("Error al guardar el servicio interno en Firebase:", error);
                }
              }} 
              className="space-y-3.5 text-xs pb-4"
            >
              <div>
                <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Nombre del Servicio</label>
                <input
                  type="text"
                  required
                  value={nuevoServicioInterno.nombre}
                  onChange={(e) => setNuevoServicioInterno({ ...nuevoServicioInterno, nombre: e.target.value })}
                  placeholder="Ej. Corte Especial / Mantenimiento"
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none focus:border-emerald-500 text-xs font-bold shadow-inner"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Precio ({moneda()})</label>
                  <input
                    type="number"
                    required
                    value={nuevoServicioInterno.precio}
                    onChange={(e) => setNuevoServicioInterno({ ...nuevoServicioInterno, precio: e.target.value })}
                    placeholder="Ej. 20000"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none focus:border-emerald-500 font-black text-emerald-600 text-xs shadow-inner"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Color Distintivo</label>
                  <input
                    type="color"
                    value={nuevoServicioInterno.color}
                    onChange={(e) => setNuevoServicioInterno({ ...nuevoServicioInterno, color: e.target.value })}
                    className="w-full h-10 bg-slate-50 border border-slate-200 rounded-2xl px-1.5 py-1 cursor-pointer shadow-inner"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setModalServicioInternoOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 rounded-2xl transition-all border border-slate-200 cursor-pointer text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 rounded-2xl transition-all shadow-md shadow-emerald-500/25 cursor-pointer text-xs uppercase"
                >
                  Guardar Servicio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Egresos */}
      {modalEgresosAbierto && (
       <div className="vk-capa fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-xs font-black text-rose-600 uppercase flex items-center gap-2">
                💸 Gestión de Egresos
              </h3>
              <button 
                onClick={() => {
                  setModalEgresosAbierto(false);
                  setEditandoEgresoId(null);
                  setNuevoEgresoNombre('');
                  setNuevoEgresoMonto('');
                }} 
                className="text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-rose-50/70 border border-rose-200 p-3.5 rounded-2xl space-y-2.5">
              <h4 className="text-[10px] font-black text-rose-900 uppercase">
                {editandoEgresoId ? '✏️ Editar Egreso' : 'Registrar Nuevo Egreso'}
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                <input 
                  type="text" 
                  placeholder="Concepto (Ej: Insumos)" 
                  value={nuevoEgresoNombre || ''} 
                  onChange={e => setNuevoEgresoNombre(e.target.value)}
                  className="bg-white border border-rose-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-medium shadow-inner"
                />
                <input 
                  type="number" 
                  placeholder={`Monto ${moneda()}`} 
                  value={nuevoEgresoMonto || ''} 
                  onChange={e => setNuevoEgresoMonto(e.target.value)}
                  className="bg-white border border-rose-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-bold text-rose-600 shadow-inner"
                />
              </div>
              <div className="flex gap-2 pt-1">
                {editandoEgresoId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoEgresoId(null);
                      setNuevoEgresoNombre('');
                      setNuevoEgresoMonto('');
                    }}
                    className="w-1/3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2.5 rounded-xl text-[10px] uppercase transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (!nuevoEgresoNombre || !nuevoEgresoMonto) {
                      alert('Ingresa el concepto y el monto del egreso.');
                      return;
                    }
                    try {
                      if (editandoEgresoId) {
                        await updateDoc(doc(db, 'egresos', editandoEgresoId), {
                          nombre: nuevoEgresoNombre,
                          monto: Number(nuevoEgresoMonto)
                        });
                        alert('¡Egreso actualizado con éxito!');
                        setEditandoEgresoId(null);
                      } else {
                        const currentUser = auth.currentUser;
                        if (!currentUser) {
                          alert('No hay una sesión activa.');
                          return;
                        }
                        await addDoc(collection(db, 'egresos'), {
                          barberoId: currentUser.uid,
                          nombre: nuevoEgresoNombre,
                          monto: Number(nuevoEgresoMonto),
                          fechaHora: new Date().toISOString()
                        });
                        alert('¡Egreso guardado con éxito!');
                      }
                      setNuevoEgresoNombre('');
                      setNuevoEgresoMonto('');
                    } catch (err) {
                      console.error(err);
                      alert('Error al guardar el egreso.');
                    }
                  }}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl text-[10px] uppercase shadow-md shadow-rose-500/20 transition cursor-pointer"
                >
                  {editandoEgresoId ? 'Actualizar' : 'Guardar Egreso'}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[10px] font-black text-slate-700 uppercase">Historial de Egresos</h4>
              <div className="max-h-48 overflow-y-auto border border-slate-100 rounded-2xl shadow-inner">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0 text-[10px]">
                    <tr>
                      <th className="p-2.5">Concepto</th>
                      <th className="p-2.5">Monto</th>
                      <th className="p-2.5">Fecha / Hora</th>
                      <th className="p-2.5 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {listaEgresos && listaEgresos.length > 0 ? (
                      listaEgresos.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold text-slate-900">{item.nombre}</td>
                          <td className="p-2.5 text-rose-600 font-black">-${Number(item.monto || 0).toLocaleString()}</td>
                          <td className="p-2.5 text-slate-400 text-[9px]">{item.fechaHora ? new Date(item.fechaHora).toLocaleString() : 'N/A'}</td>
                          <td className="p-2.5 flex items-center justify-center gap-1.5">
                            <button 
                              type="button"
                              onClick={() => {
                                setEditandoEgresoId(item.id);
                                setNuevoEgresoNombre(item.nombre);
                                setNuevoEgresoMonto(item.monto);
                              }}
                              className="bg-amber-100 hover:bg-amber-200 text-amber-900 px-2.5 py-1 rounded-xl font-bold cursor-pointer text-[10px]"
                              title="Editar"
                            >
                              ✏️
                            </button>
                            <button 
                              type="button"
                              onClick={async () => {
                                if (window.confirm('¿Estás seguro de eliminar este egreso?')) {
                                  try {
                                    await deleteDoc(doc(db, 'egresos', item.id));
                                    alert('Egreso eliminado');
                                  } catch (err) {
                                    console.error(err);
                                    alert('Error al eliminar');
                                  }
                                }
                              }}
                              className="bg-rose-100 hover:bg-rose-200 text-rose-900 px-2.5 py-1 rounded-xl font-bold cursor-pointer text-[10px]"
                              title="Eliminar"
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="p-6 text-center text-slate-400 italic text-[11px]">No hay egresos registrados.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Propinas */}
      {modalPropinasAbierto && (
       <div className="vk-capa fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-emerald-600 uppercase flex items-center gap-2">
                ✨ Gestión de Propinas
              </h3>
              <button 
                onClick={() => {
                  setModalPropinasAbierto(false);
                  setEditandoPropinaId(null);
                  setNuevaPropinaNota('');
                  setNuevaPropinaMonto('');
                }} 
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-2xl space-y-3">
              <h4 className="text-[11px] font-black text-emerald-900 uppercase">
                {editandoPropinaId ? '✏️ Editar Propina' : 'Registrar Nueva Propina'}
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                <input 
                  type="text" 
                  placeholder="Cliente / Nota (Opcional)" 
                  value={nuevaPropinaNota || ''} 
                  onChange={e => setNuevaPropinaNota(e.target.value)}
                  className="bg-white border border-emerald-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-medium shadow-inner"
                />
                <input 
                  type="number" 
                  placeholder={`Monto ${moneda()}`} 
                  value={nuevaPropinaMonto || ''} 
                  onChange={e => setNuevaPropinaMonto(e.target.value)}
                  className="bg-white border border-emerald-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-bold text-emerald-600 shadow-inner"
                />
              </div>
              <div className="flex gap-2 pt-1">
                {editandoPropinaId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoPropinaId(null);
                      setNuevaPropinaNota('');
                      setNuevaPropinaMonto('');
                    }}
                    className="w-1/3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2.5 rounded-xl text-xs uppercase transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (!nuevaPropinaMonto) {
                      alert('Ingresa el monto de la propina.');
                      return;
                    }
                    try {
                      if (editandoPropinaId) {
                        await updateDoc(doc(db, 'propinas', editandoPropinaId), {
                          nota: nuevaPropinaNota || 'Propina general',
                          monto: Number(nuevaPropinaMonto)
                        });
                        alert('¡Propina actualizada con éxito!');
                        setEditandoPropinaId(null);
                      } else {
                        const currentUser = auth.currentUser;
                        if (!currentUser) {
                          alert('No hay una sesión activa.');
                          return;
                        }
                        await addDoc(collection(db, 'propinas'), {
                          barberoId: currentUser.uid,
                          nota: nuevaPropinaNota || 'Propina general',
                          monto: Number(nuevaPropinaMonto),
                          fechaHora: new Date().toISOString()
                        });
                        alert('¡Propina guardada con éxito!');
                      }
                      setNuevaPropinaNota('');
                      setNuevaPropinaMonto('');
                    } catch (err) {
                      console.error(err);
                      alert('Error al guardar la propina.');
                    }
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs uppercase shadow-md shadow-emerald-500/20 transition cursor-pointer"
                >
                  {editandoPropinaId ? 'Actualizar Propina' : 'Guardar Propina'}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-black text-slate-700 uppercase">Historial de Propinas</h4>
              <div className="max-h-48 overflow-y-auto border border-slate-100 rounded-2xl shadow-inner">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0">
                    <tr>
                      <th className="p-2.5">Nota / Cliente</th>
                      <th className="p-2.5">Monto</th>
                      <th className="p-2.5">Fecha / Hora</th>
                      <th className="p-2.5 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {listaPropinas && listaPropinas.length > 0 ? (
                      listaPropinas.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold text-slate-900">{item.nota}</td>
                          <td className="p-2.5 text-emerald-600 font-black">+${Number(item.monto || 0).toLocaleString()}</td>
                          <td className="p-2.5 text-slate-400 text-[10px]">{item.fechaHora ? new Date(item.fechaHora).toLocaleString() : 'N/A'}</td>
                          <td className="p-2.5 flex items-center justify-center gap-1.5">
                            <button 
                              type="button"
                              onClick={() => {
                                setEditandoPropinaId(item.id);
                                setNuevaPropinaNota(item.nota);
                                setNuevaPropinaMonto(item.monto);
                              }}
                              className="bg-amber-100 hover:bg-amber-200 text-amber-900 px-2.5 py-1 rounded-xl font-bold cursor-pointer text-xs"
                              title="Editar"
                            >
                              ✏️
                            </button>
                            <button 
                              type="button"
                              onClick={async () => {
                                if (window.confirm('¿Estás seguro de eliminar esta propina?')) {
                                  try {
                                    await deleteDoc(doc(db, 'propinas', item.id));
                                    alert('Propina eliminada');
                                  } catch (err) {
                                    console.error(err);
                                    alert('Error al eliminar');
                                  }
                                }
                              }}
                              className="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 px-2.5 py-1 rounded-xl font-bold cursor-pointer text-xs"
                              title="Eliminar"
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="p-6 text-center text-slate-400 italic">No hay propinas registradas.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alerta flotante perfil */}
      {mostrarAlertaPerfil && (
        <div className="absolute bottom-4 left-4 right-4 bg-slate-900/95 backdrop-blur-md border border-slate-700 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 z-50">
          <div className="flex items-center gap-2.5">
            <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse"></span>
            <p className="text-xs font-medium">
              Para editar el porcentaje, dirígete a la sección de <strong className="text-blue-400">Perfil</strong>.
            </p>
          </div>
          <button 
            type="button"
            onClick={() => setMostrarAlertaPerfil(false)}
            className="text-slate-400 hover:text-white font-bold text-sm cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

    </div>
  );
};

export default Wallet;