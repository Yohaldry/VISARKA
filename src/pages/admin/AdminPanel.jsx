import React, { useState, useEffect, useMemo, useRef } from 'react';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { db } from '../../components/firebase';

const norm = (t = '') =>
  String(t)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const parsePrecio = (val) => {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (!val) return 0;
  const digits = String(val).replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
};

const formatCOP = (num = 0) =>
  `$${Number(num || 0).toLocaleString('es-CO')} COP`;

const formatCompactCOP = (num = 0) => {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return `$${n}`;
};

const formatearServicios = (srv) => {
  if (Array.isArray(srv)) {
    return srv
      .map((item) =>
        typeof item === 'object' ? item.nombre || item.name || 'Servicio' : String(item)
      )
      .join(', ');
  }
  return srv || 'Servicio a Domicilio';
};

const extraerFechaDiaMesAnio = (rawFecha) => {
  if (!rawFecha) return null;
  if (typeof rawFecha === 'string') {
    const limpia = rawFecha.split('T')[0];
    if (limpia.includes('-')) {
      const partes = limpia.split('-');
      const a = parseInt(partes[0], 10);
      const m = parseInt(partes[1], 10) - 1;
      const d = parseInt(partes[2], 10);
      if (!Number.isNaN(a) && !Number.isNaN(m) && !Number.isNaN(d)) {
        return { dia: d, mes: m, anio: a, fechaStr: limpia };
      }
    }
  }
  const obj = typeof rawFecha?.toDate === 'function' ? rawFecha.toDate() : new Date(rawFecha);
  if (!Number.isNaN(obj.getTime())) {
    const a = obj.getFullYear();
    const m = obj.getMonth();
    const d = obj.getDate();
    return {
      dia: d,
      mes: m,
      anio: a,
      fechaStr: `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    };
  }
  return null;
};

const evaluarEstadoQuincena = (anio, mes, diaFin, totalValor, fechaRef = new Date()) => {
  const finQDate = new Date(anio, mes, diaFin, 23, 59, 59);
  const inicioQDate = new Date(anio, mes, diaFin <= 15 ? 1 : 16, 0, 0, 0);

  if (fechaRef > finQDate) {
    if (totalValor > 0) {
      return {
        estado: 'finalizada_movimiento',
        label: 'Finalizada con movimiento',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
        stroke: '#34d399',
        fillTop: 'rgba(52, 211, 153, 0.35)',
      };
    }
    return {
      estado: 'finalizada_sin_movimiento',
      label: 'Finalizada sin movimientos',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
      stroke: '#f87171',
      fillTop: 'rgba(248, 113, 113, 0.30)',
    };
  }

  if (fechaRef >= inicioQDate && fechaRef <= finQDate) {
    return {
      estado: 'en_progreso',
      label: 'En progreso',
      badgeClass: 'bg-amber-400/20 text-amber-300 border-amber-400/50',
      stroke: '#facc15',
      fillTop: 'rgba(250, 204, 21, 0.34)',
    };
  }

  return {
    estado: 'pendiente',
    label: 'Próxima',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    stroke: '#38bdf8',
    fillTop: 'rgba(56, 189, 248, 0.25)',
  };
};

function RevealSection({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out transform ${
        visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-5 scale-[0.99]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function RevealListItem({ children, index = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -10px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${Math.min(index * 40, 200)}ms` }}
      className={`transition-all duration-500 ease-out transform ${
        visible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-3'
      }`}
    >
      {children}
    </div>
  );
}

function QuincenaChartCard({ titulo, subtitulo, anio, mes, diaInicio, diaFin, dias = [], onSelectDia }) {
  const totalQ = useMemo(
    () => dias.reduce((acc, d) => acc + (Number(d.monto) || 0), 0),
    [dias]
  );
  const totalDomQ = useMemo(
    () => dias.reduce((acc, d) => acc + (Number(d.domicilioMonto) || 0), 0),
    [dias]
  );
  const totalServQ = useMemo(
    () => dias.reduce((acc, d) => acc + (Number(d.serviciosCount) || 0), 0),
    [dias]
  );

  const estadoInfo = useMemo(
    () => evaluarEstadoQuincena(anio, mes, diaFin, totalQ),
    [anio, mes, diaFin, totalQ]
  );

  const width = 340;
  const height = 132;
  const padLeft = 36;
  const padRight = 12;
  const padTop = 18;
  const padBot = 20;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBot;

  const maxVal = useMemo(
    () => Math.max(...dias.map((d) => Number(d.monto) || 0), 1),
    [dias]
  );

  const coords = useMemo(() => {
    if (!dias.length) return [];
    return dias.map((d, idx) => {
      const val = Number(d.monto) || 0;
      const x =
        dias.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (dias.length - 1)) * plotW;
      const y = padTop + plotH - (val / maxVal) * plotH;
      return { ...d, x, y, val };
    });
  }, [dias, maxVal, padLeft, padTop, plotH, plotW]);

  const linePath = useMemo(
    () =>
      coords
        .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
        .join(' '),
    [coords]
  );

  const areaPath = useMemo(() => {
    if (!coords.length) return '';
    return `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
      padTop + plotH
    ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  }, [coords, linePath, padTop, plotH]);

  const gradId = `qGrad_${anio}_${mes}_${diaInicio}_${diaFin}`;

  return (
    <div className="bg-[#071126] text-slate-100 border border-slate-800 rounded-2xl p-3 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="font-black text-xs sm:text-sm text-white">{titulo}</h4>
            <span
              className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${estadoInfo.badgeClass}`}
            >
              {estadoInfo.label}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">{subtitulo}</p>
        </div>

        <div className="text-right shrink-0">
          <span className="text-[9px] text-slate-400 block">Producido</span>
          <strong className="text-xs sm:text-sm font-black text-white">
            {formatCOP(totalQ)}
          </strong>
        </div>
      </div>

      <div className="bg-[#0a1733] border border-slate-800/90 rounded-xl p-1.5 overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 min-w-[300px]">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={estadoInfo.fillTop} />
              <stop offset="100%" stopColor="rgba(10, 23, 51, 0)" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((r) => {
            const y = padTop + plotH - r * plotH;
            const labelNum = Math.round(maxVal * r);
            return (
              <g key={r}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(148, 163, 184, 0.16)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 4}
                  y={y + 3}
                  textAnchor="end"
                  fill="rgba(148, 163, 184, 0.8)"
                  fontSize="7.5"
                >
                  {formatCompactCOP(labelNum)}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={estadoInfo.stroke}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((pt) => (
            <g
              key={pt.dia}
              onClick={() => onSelectDia && onSelectDia(pt)}
              className="cursor-pointer"
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={pt.val > 0 ? 3.2 : 2}
                fill={pt.val > 0 ? estadoInfo.stroke : '#1e293b'}
                stroke={estadoInfo.stroke}
                strokeWidth="1.4"
              />
              {pt.val > 0 && (
                <text
                  x={pt.x}
                  y={Math.max(10, pt.y - 6)}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="7"
                  fontWeight="bold"
                >
                  {formatCompactCOP(pt.val)}
                </text>
              )}
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                fill="rgba(148, 163, 184, 0.85)"
                fontSize="7.5"
              >
                {pt.dia}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-300 px-1">
        <span>Servicios: {totalServQ}</span>
        <span>Domicilios: {formatCOP(totalDomQ)}</span>
        <span className="text-slate-400">Toca un punto para ver día</span>
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const hoy = useMemo(() => new Date(), []);
  const anioActual = hoy.getFullYear();
  const mesActual = hoy.getMonth();
  const diaActual = hoy.getDate();

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [anioSeleccionado, setAnioSeleccionado] = useState(anioActual);
  const [mesSeleccionado, setMesSeleccionado] = useState(mesActual);
  const [activoGraficoIdx, setActivoGraficoIdx] = useState(0);

  // Paginación de 5 en 5 para profesionales y establecimientos
  const [visibleProfCount, setVisibleProfCount] = useState(5);
  const [visibleEstCount, setVisibleEstCount] = useState(5);

  const profSentinelRef = useRef(null);
  const estSentinelRef = useRef(null);

  const [profesionales, setProfesionales] = useState([]);
  const [establecimientos, setEstablecimientos] = useState([]);
  const [walletDocs, setWalletDocs] = useState([]);
  const [citasDocs, setCitasDocs] = useState([]);

  const [loading, setLoading] = useState(true);
  const [actualizandoId, setActualizandoId] = useState(null);

  // Modal de quincenas del profesional con navegación en quincenas pasadas
  const [modalProf, setModalProf] = useState(null);
  const [modalAnio, setModalAnio] = useState(anioActual);
  const [modalMes, setModalMes] = useState(mesActual);
  const [modalQuincenaNum, setModalQuincenaNum] = useState(1);
  const [diaDetalle, setDiaDetalle] = useState(null);

  useEffect(() => {
    cargarTodo();
  }, []);

  useEffect(() => {
    setVisibleProfCount(5);
  }, [busqueda, filtroEstado, anioSeleccionado, mesSeleccionado]);

  useEffect(() => {
    setVisibleEstCount(5);
  }, [busqueda, filtroEstado]);

  const cargarTodo = async () => {
    setLoading(true);
    try {
      const [profSnap, estSnap, walletSnap, citasSnap] = await Promise.all([
        getDocs(collection(db, 'profesionales')).catch(() => ({ docs: [] })),
        getDocs(collection(db, 'establecimientos')).catch(() => ({ docs: [] })),
        getDocs(collection(db, 'wallet')).catch(() => ({ docs: [] })),
        getDocs(collection(db, 'citas')).catch(() => ({ docs: [] })),
      ]);

      const profList = profSnap.docs.map((d) => {
        const raw = d.data();
        const activo =
          typeof raw.activo === 'boolean'
            ? raw.activo
            : typeof raw.estado === 'string'
            ? norm(raw.estado) !== 'inactivo' && norm(raw.estado) !== 'suspendido'
            : true;
        return {
          id: d.id,
          ...raw,
          nombre: raw.nombre || raw.nombreCompleto || raw.displayName || 'Profesional',
          especialidad: raw.especialidad || raw.rol || 'Barbería & Visagismo',
          establecimientoId: raw.establecimientoId || raw.sedeId || '',
          establecimientoNombre: raw.establecimientoNombre || raw.sede || 'Independiente',
          porcentaje: typeof raw.porcentaje === 'number' ? raw.porcentaje : 35,
          activo,
        };
      });

      const estList = estSnap.docs.map((d) => {
        const raw = d.data();
        const activo =
          typeof raw.activo === 'boolean'
            ? raw.activo
            : typeof raw.estado === 'string'
            ? norm(raw.estado) !== 'inactivo' && norm(raw.estado) !== 'suspendido'
            : true;
        return {
          id: d.id,
          ...raw,
          nombre: raw.nombre || raw.nombreEstablecimiento || raw.razonSocial || 'Establecimiento',
          zona: raw.zona || raw.localidad || raw.direccion || 'Bogotá',
          activo,
        };
      });

      setProfesionales(profList);
      setEstablecimientos(estList);
      setWalletDocs(walletSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setCitasDocs(citasSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Error cargando datos en AdminPanel:', err);
    } finally {
      setLoading(false);
    }
  };

  // Usuarios nuevos registrados en los últimos 30 días (profesionales y establecimientos)
  const usuariosNuevos30Dias = useMemo(() => {
    const ahoraMs = Date.now();
    const limite30DiasMs = ahoraMs - 30 * 24 * 60 * 60 * 1000;

    const parseFechaRegistro = (item) => {
      const raw =
        item.fechaRegistro ||
        item.createdAt ||
        item.creadoEn ||
        item.fechaCreacion ||
        item.registro ||
        item.fecha;
      if (!raw) return null;
      const dt = typeof raw?.toDate === 'function' ? raw.toDate() : new Date(raw);
      return Number.isNaN(dt.getTime()) ? null : dt;
    };

    const items = [];

    profesionales.forEach((p) => {
      const dt = parseFechaRegistro(p);
      if (dt && dt.getTime() >= limite30DiasMs && dt.getTime() <= ahoraMs) {
        items.push({
          id: `prof_${p.id}`,
          tipo: 'Profesional',
          nombre: p.nombre,
          subtitulo: p.establecimientoNombre || p.especialidad,
          fechaDate: dt,
          fechaTexto: dt.toLocaleDateString('es-CO', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
        });
      }
    });

    establecimientos.forEach((e) => {
      const dt = parseFechaRegistro(e);
      if (dt && dt.getTime() >= limite30DiasMs && dt.getTime() <= ahoraMs) {
        items.push({
          id: `est_${e.id}`,
          tipo: 'Establecimiento',
          nombre: e.nombre,
          subtitulo: e.zona,
          fechaDate: dt,
          fechaTexto: dt.toLocaleDateString('es-CO', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
        });
      }
    });

    return items.sort((a, b) => b.fechaDate.getTime() - a.fechaDate.getTime());
  }, [profesionales, establecimientos]);

  const toggleEstadoEntidad = async (tipo, item) => {
    const nuevoEstado = !item.activo;
    setActualizandoId(item.id);
    try {
      const colName = tipo === 'profesional' ? 'profesionales' : 'establecimientos';
      await setDoc(
        doc(db, colName, item.id),
        {
          activo: nuevoEstado,
          estado: nuevoEstado ? 'activo' : 'inactivo',
          actualizadoEn: new Date().toISOString(),
        },
        { merge: true }
      );

      if (tipo === 'profesional') {
        setProfesionales((prev) =>
          prev.map((p) =>
            p.id === item.id
              ? { ...p, activo: nuevoEstado, estado: nuevoEstado ? 'activo' : 'inactivo' }
              : p
          )
        );
      } else {
        setEstablecimientos((prev) =>
          prev.map((e) =>
            e.id === item.id
              ? { ...e, activo: nuevoEstado, estado: nuevoEstado ? 'activo' : 'inactivo' }
              : e
          )
        );
      }
    } catch (err) {
      console.error('Error al actualizar estado:', err);
      alert('No se pudo actualizar el estado.');
    } finally {
      setActualizandoId(null);
    }
  };

  const { manualesNormalizados, domiciliosNormalizados } = useMemo(() => {
    const map = new Map();
    profesionales.forEach((p) => {
      [p.id, p.uid, p.userId, p.barberId, p.barberoId, p.nombre, p.nombreCompleto]
        .filter(Boolean)
        .forEach((k) => map.set(norm(k), p.id));
    });

    const resolverProf = (item) => {
      const candidatos = [
        item.barberId,
        item.barberoId,
        item.barberoid,
        item.profesionalId,
        item.uid,
        item.barberoNombre,
        item.nombreBarbero,
      ];
      for (const c of candidatos) {
        if (!c) continue;
        const found = map.get(norm(c));
        if (found) return found;
      }
      return '';
    };

    const manuales = walletDocs
      .filter((item) => item.cliente && item.total !== undefined)
      .map((item) => {
        const fInfo = extraerFechaDiaMesAnio(item.fecha || item.date || item.createdAt);
        const total = Number(item.total) || 0;
        const ganancias =
          item.ganancias !== undefined && !Number.isNaN(Number(item.ganancias))
            ? Number(item.ganancias)
            : (total * (Number(item.porcentajeValor) || 35)) / 100;

        return {
          id: item.id,
          profId: resolverProf(item),
          cliente: item.cliente || 'General',
          servicio: item.servicio || 'Servicio General',
          total,
          ganancias,
          porcentajeValor: item.porcentajeValor ?? 35,
          fecha: item.fecha || fInfo?.fechaStr || '',
          hora: item.hora || '00:00',
          esDomicilio: false,
          fInfo,
        };
      });

    const domicilios = citasDocs
      .filter((c) => {
        const est = norm(c.estado);
        return est !== 'cancelada' && est !== 'cancelado';
      })
      .map((c) => {
        const fInfo = extraerFechaDiaMesAnio(c.fecha || c.date || c.createdAt);
        const monto = parsePrecio(c.precioTotal || c.precio || c.total || c.costo || c.valor);
        return {
          id: c.id,
          profId: resolverProf(c),
          cliente: c.clienteNombre || c.nombreCliente || c.cliente || 'Cliente Domicilio',
          servicio: formatearServicios(c.servicio || c.servicios),
          total: monto,
          ganancias: monto,
          porcentajeValor: 100,
          fecha: c.fecha || fInfo?.fechaStr || '',
          hora: c.hora || '00:00',
          esDomicilio: true,
          estado: c.estado || '',
          fInfo,
        };
      });

    return {
      manualesNormalizados: manuales,
      domiciliosNormalizados: domicilios,
    };
  }, [profesionales, walletDocs, citasDocs]);

  const construirTramoPorPeriodo = useMemo(() => {
    return (anio, mes, diaInicio, diaFin, profFilterId = null) => {
      const diasSet = new Set();
      for (let d = diaInicio; d <= diaFin; d++) diasSet.add(d);

      const filtrar = (item) => {
        if (!item.fInfo) return false;
        if (item.fInfo.anio !== anio || item.fInfo.mes !== mes) return false;
        if (profFilterId && item.profId !== profFilterId) return false;
        return diasSet.has(item.fInfo.dia);
      };

      const todosQ = [
        ...manualesNormalizados.filter(filtrar),
        ...domiciliosNormalizados.filter(filtrar),
      ];

      const diasDetalle = [];
      for (let d = diaInicio; d <= diaFin; d++) {
        const itemsDia = todosQ.filter((x) => x.fInfo.dia === d);
        const montoDia = itemsDia.reduce((acc, x) => acc + (Number(x.ganancias) || 0), 0);
        const domicilioDia = itemsDia
          .filter((x) => x.esDomicilio)
          .reduce((acc, x) => acc + (Number(x.ganancias) || 0), 0);
        const manualDia = itemsDia
          .filter((x) => !x.esDomicilio)
          .reduce((acc, x) => acc + (Number(x.ganancias) || 0), 0);

        const esDiaPasado =
          anio < anioActual ||
          (anio === anioActual && mes < mesActual) ||
          (anio === anioActual && mes === mesActual && d < diaActual);

        diasDetalle.push({
          dia: d,
          monto: montoDia,
          domicilioMonto: domicilioDia,
          manualMonto: manualDia,
          serviciosCount: itemsDia.length,
          esDescanso: montoDia === 0 && esDiaPasado,
          items: itemsDia,
        });
      }

      const totalProducido = diasDetalle.reduce((acc, x) => acc + x.monto, 0);
      const totalDomicilio = diasDetalle.reduce((acc, x) => acc + x.domicilioMonto, 0);
      const totalManual = diasDetalle.reduce((acc, x) => acc + x.manualMonto, 0);
      const totalServicios = diasDetalle.reduce((acc, x) => acc + x.serviciosCount, 0);

      return {
        dias: diasDetalle,
        totalProducido,
        totalDomicilio,
        totalManual,
        totalServicios,
      };
    };
  }, [manualesNormalizados, domiciliosNormalizados, anioActual, mesActual, diaActual]);

  const datosMetricas = useMemo(() => {
    const ultimoDiaMes = new Date(anioSeleccionado, mesSeleccionado + 1, 0).getDate();
    const nombreMes = new Date(anioSeleccionado, mesSeleccionado, 1).toLocaleString('es', {
      month: 'long',
    });
    const nombreMesMayus = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);

    const porProfesional = profesionales
      .map((prof) => {
        const t1 = construirTramoPorPeriodo(anioSeleccionado, mesSeleccionado, 1, 15, prof.id);
        const t2 = construirTramoPorPeriodo(
          anioSeleccionado,
          mesSeleccionado,
          16,
          ultimoDiaMes,
          prof.id
        );
        const totalManual = t1.totalManual + t2.totalManual;
        const totalDomicilio = t1.totalDomicilio + t2.totalDomicilio;
        const totalManualesYDomicilios = totalManual + totalDomicilio;

        const serieDiaria = [...t1.dias, ...t2.dias].map((d) => ({
          dia: d.dia,
          valor: d.manualMonto + d.domicilioMonto,
          manual: d.manualMonto,
          domicilio: d.domicilioMonto,
          servicios: d.serviciosCount,
        }));

        return {
          ...prof,
          totalManual,
          totalDomicilio,
          totalManualesYDomicilios,
          serieDiaria,
        };
      })
      .sort((a, b) => b.totalManualesYDomicilios - a.totalManualesYDomicilios);

    const top3 = porProfesional.slice(0, 3);

    return {
      nombreMesMayus,
      ultimoDiaMes,
      porProfesional,
      top3,
    };
  }, [
    anioSeleccionado,
    mesSeleccionado,
    profesionales,
    construirTramoPorPeriodo,
  ]);

  useEffect(() => {
    if (activoGraficoIdx >= datosMetricas.top3.length) {
      setActivoGraficoIdx(0);
    }
  }, [datosMetricas.top3.length, activoGraficoIdx]);

  const profesionalesFiltrados = useMemo(() => {
    return datosMetricas.porProfesional.filter((p) => {
      if (filtroEstado === 'activos' && !p.activo) return false;
      if (filtroEstado === 'inactivos' && p.activo) return false;
      if (!busqueda.trim()) return true;
      const q = norm(busqueda);
      return (
        norm(p.nombre).includes(q) ||
        norm(p.especialidad).includes(q) ||
        norm(p.establecimientoNombre).includes(q)
      );
    });
  }, [datosMetricas.porProfesional, filtroEstado, busqueda]);

  const establecimientosFiltrados = useMemo(() => {
    return establecimientos.filter((e) => {
      if (filtroEstado === 'activos' && !e.activo) return false;
      if (filtroEstado === 'inactivos' && e.activo) return false;
      if (!busqueda.trim()) return true;
      const q = norm(busqueda);
      return norm(e.nombre).includes(q) || norm(e.zona).includes(q);
    });
  }, [establecimientos, filtroEstado, busqueda]);

  const profesionalesVisibles = useMemo(
    () => profesionalesFiltrados.slice(0, visibleProfCount),
    [profesionalesFiltrados, visibleProfCount]
  );

  const establecimientosVisibles = useMemo(
    () => establecimientosFiltrados.slice(0, visibleEstCount),
    [establecimientosFiltrados, visibleEstCount]
  );

  // Scroll automático de 5 en 5 al llegar al final de profesionales
  useEffect(() => {
    const el = profSentinelRef.current;
    if (!el || visibleProfCount >= profesionalesFiltrados.length) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleProfCount((prev) => Math.min(prev + 5, profesionalesFiltrados.length));
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visibleProfCount, profesionalesFiltrados.length]);

  // Scroll automático de 5 en 5 al llegar al final de establecimientos
  useEffect(() => {
    const el = estSentinelRef.current;
    if (!el || visibleEstCount >= establecimientosFiltrados.length) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleEstCount((prev) => Math.min(prev + 5, establecimientosFiltrados.length));
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visibleEstCount, establecimientosFiltrados.length]);

  // Colores exactos solicitados: 1ro verde, 2do azul, 3ro amarillo
  const topPalette = useMemo(
    () => [
      {
        stroke: '#34d399',
        fillTop: 'rgba(52, 211, 153, 0.36)',
        badge: '🥇 #1',
        barClass: 'bg-emerald-400',
        textClass: 'text-emerald-400',
      },
      {
        stroke: '#38bdf8',
        fillTop: 'rgba(56, 189, 248, 0.36)',
        badge: '🥈 #2',
        barClass: 'bg-sky-400',
        textClass: 'text-sky-400',
      },
      {
        stroke: '#facc15',
        fillTop: 'rgba(250, 204, 21, 0.36)',
        badge: '🥉 #3',
        barClass: 'bg-amber-400',
        textClass: 'text-amber-400',
      },
    ],
    []
  );

  const profDestacado = datosMetricas.top3[activoGraficoIdx] || datosMetricas.top3[0] || null;
  const maxTop3 = Math.max(
    ...(datosMetricas.top3.map((p) => p.totalManualesYDomicilios) || [1]),
    1
  );

  // Geometría SVG para el gráfico de trading del Top 3 con números impresos
  const chartGeometry = useMemo(() => {
    const width = 360;
    const height = 164;
    const padLeft = 36;
    const padRight = 14;
    const padTop = 22;
    const padBot = 22;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBot;

    const series = datosMetricas.top3.map((prof, sIdx) => {
      const palette = topPalette[sIdx] || topPalette[0];
      const puntos = prof.serieDiaria.slice(0, Math.max(diaActual, 10));
      const localMax = Math.max(...puntos.map((pt) => pt.valor), 1);

      const coords = puntos.map((pt, i) => {
        const x =
          puntos.length === 1
            ? padLeft + plotW / 2
            : padLeft + (i / (puntos.length - 1)) * plotW;
        const y = padTop + plotH - (pt.valor / localMax) * plotH;
        return { x, y, ...pt };
      });

      const linePath = coords
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
        .join(' ');

      const areaPath =
        coords.length > 0
          ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
              padTop + plotH
            ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
          : '';

      return {
        prof,
        palette,
        coords,
        linePath,
        areaPath,
        localMax,
      };
    });

    return { width, height, padLeft, padRight, padTop, padBot, plotW, plotH, series };
  }, [datosMetricas.top3, diaActual, topPalette]);

  const activeSerie = chartGeometry.series[activoGraficoIdx] || chartGeometry.series[0];

  const abrirModalQuincenasProf = (prof) => {
    const qInicial = diaActual <= 15 ? 1 : 2;
    setModalProf(prof);
    setModalAnio(anioSeleccionado);
    setModalMes(mesSeleccionado);
    setModalQuincenaNum(qInicial);
    setDiaDetalle(null);
  };

  const moverQuincena = (delta) => {
    setDiaDetalle(null);
    if (delta < 0) {
      if (modalQuincenaNum === 2) {
        setModalQuincenaNum(1);
      } else {
        const prevDate = new Date(modalAnio, modalMes - 1, 1);
        setModalAnio(prevDate.getFullYear());
        setModalMes(prevDate.getMonth());
        setModalQuincenaNum(2);
      }
    } else if (delta > 0) {
      if (modalQuincenaNum === 1) {
        setModalQuincenaNum(2);
      } else {
        const nextDate = new Date(modalAnio, modalMes + 1, 1);
        setModalAnio(nextDate.getFullYear());
        setModalMes(nextDate.getMonth());
        setModalQuincenaNum(1);
      }
    }
  };

  const modalData = useMemo(() => {
    if (!modalProf) return null;
    const ultimoDia = new Date(modalAnio, modalMes + 1, 0).getDate();
    const nombreMesModal = new Date(modalAnio, modalMes, 1).toLocaleString('es', {
      month: 'long',
    });
    const mesCapitalizado =
      nombreMesModal.charAt(0).toUpperCase() + nombreMesModal.slice(1);

    const q1 = construirTramoPorPeriodo(modalAnio, modalMes, 1, 15, modalProf.id);
    const q2 = construirTramoPorPeriodo(modalAnio, modalMes, 16, ultimoDia, modalProf.id);

    return {
      mesCapitalizado,
      ultimoDia,
      q1,
      q2,
      activa: modalQuincenaNum === 1 ? q1 : q2,
      rangoTexto:
        modalQuincenaNum === 1
          ? `1.ª Quincena (1–15 ${mesCapitalizado} ${modalAnio})`
          : `2.ª Quincena (16–${ultimoDia} ${mesCapitalizado} ${modalAnio})`,
    };
  }, [modalProf, modalAnio, modalMes, modalQuincenaNum, construirTramoPorPeriodo]);

  return (
    <div
      style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50/70 text-slate-800 p-3 sm:p-6"
    >
      <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">
        {/* Cabecera */}
        <RevealSection>
          <div className="bg-white/95 backdrop-blur-md border border-sky-200/80 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
                <img
                  src="https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png"
                  alt="Visarka"
                  className="w-6 h-6 object-contain bg-white/95 rounded-lg p-0.5"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-100 text-blue-700 border border-sky-200">
                    VISARKA ADMIN
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {datosMetricas.nombreMesMayus} {anioSeleccionado}
                  </span>
                </div>
                <h1 className="text-base sm:text-xl font-black text-slate-900 tracking-tight truncate mt-0.5">
                  Panel Administrativo
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="bg-sky-50/90 border border-sky-200 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
                <label className="text-[9px] font-black uppercase text-blue-700">Mes</label>
                <input
                  type="month"
                  value={`${anioSeleccionado}-${String(mesSeleccionado + 1).padStart(2, '0')}`}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split('-').map(Number);
                    if (y && m) {
                      setAnioSeleccionado(y);
                      setMesSeleccionado(m - 1);
                    }
                  }}
                  className="bg-transparent text-[11px] font-bold text-slate-800 outline-none cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={cargarTodo}
                className="bg-white hover:bg-sky-50 text-blue-700 border border-sky-200 px-3 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer shrink-0"
              >
                ↻ Sync
              </button>
            </div>
          </div>
        </RevealSection>

        {loading ? (
          <div className="bg-white border border-sky-200 rounded-2xl p-10 text-center text-xs font-bold text-slate-500">
            Sincronizando métricas, profesionales y establecimientos...
          </div>
        ) : (
          <>
            {/* SECCIÓN 1: TOP 3 TIPO GRÁFICO DE TRADING (1ro verde, 2do azul, 3ro amarillo) */}
            <RevealSection delay={60}>
              <section className="bg-[#060d1f] text-slate-100 border border-sky-900/80 rounded-3xl p-3.5 sm:p-5 shadow-xl shadow-slate-950/15 space-y-3.5">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-2.5">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">
                        TOP 3 · MANUALES + DOMICILIOS
                      </span>
                    </div>
                    <h2 className="text-sm sm:text-base font-black text-white mt-0.5">
                      Terminal de Rendimiento · {datosMetricas.nombreMesMayus}
                    </h2>
                  </div>

                  {profDestacado && (
                    <div className="text-right">
                      <span className="text-[9px] text-slate-400 uppercase font-bold block">
                        Total Activo
                      </span>
                      <strong
                        className={`text-xs sm:text-sm font-black ${
                          topPalette[activoGraficoIdx]?.textClass || 'text-emerald-400'
                        }`}
                      >
                        {formatCOP(profDestacado.totalManualesYDomicilios)}
                      </strong>
                    </div>
                  )}
                </div>

                {/* Selector de puestos #1 Verde, #2 Azul, #3 Amarillo */}
                <div className="grid grid-cols-3 gap-1.5">
                  {datosMetricas.top3.map((prof, idx) => {
                    const pal = topPalette[idx] || topPalette[0];
                    const selected = idx === activoGraficoIdx;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => setActivoGraficoIdx(idx)}
                        className={`text-left p-2 rounded-xl border transition-all duration-300 cursor-pointer ${
                          selected
                            ? 'bg-slate-800/95 border-white/40 text-white shadow-sm'
                            : 'bg-slate-900/75 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[9px] font-black">
                          <span className={pal.textClass}>{pal.badge}</span>
                          <span className={pal.textClass}>
                            {formatCompactCOP(prof.totalManualesYDomicilios)}
                          </span>
                        </div>
                        <p className="text-[10px] font-bold text-slate-200 truncate mt-0.5">
                          {prof.nombre}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Gráfico SVG con números visuales impresos */}
                <div className="relative bg-[#09142e] border border-sky-900/70 rounded-2xl p-2 overflow-hidden">
                  <div className="flex items-center justify-between px-1.5 pb-1 text-[9px] font-mono text-slate-400">
                    <span>
                      CHART:{' '}
                      <strong className={activeSerie?.palette.textClass || 'text-emerald-400'}>
                        {profDestacado?.nombre || 'N/A'}
                      </strong>
                    </span>
                    <span>
                      PEAK:{' '}
                      <strong className="text-white">
                        {formatCOP(activeSerie?.localMax || 0)}
                      </strong>
                    </span>
                  </div>

                  <svg
                    viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                    className="w-full h-40 sm:h-48 overflow-visible"
                  >
                    <defs>
                      <linearGradient id="tradingTopGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor={activeSerie?.palette.fillTop || 'rgba(52, 211, 153, 0.36)'}
                        />
                        <stop offset="100%" stopColor="rgba(9, 20, 46, 0.0)" />
                      </linearGradient>
                    </defs>

                    {/* Rejilla y escala numérica en eje Y */}
                    {[0, 0.5, 1].map((ratio) => {
                      const y =
                        chartGeometry.padTop +
                        chartGeometry.plotH -
                        ratio * chartGeometry.plotH;
                      const valEscala = Math.round((activeSerie?.localMax || 0) * ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1={chartGeometry.padLeft}
                            y1={y}
                            x2={chartGeometry.width - chartGeometry.padRight}
                            y2={y}
                            stroke="rgba(148, 163, 184, 0.16)"
                            strokeDasharray="3 3"
                            strokeWidth="1"
                          />
                          <text
                            x={chartGeometry.padLeft - 4}
                            y={y + 3}
                            textAnchor="end"
                            fill="rgba(226, 232, 240, 0.8)"
                            fontSize="7.5"
                          >
                            {formatCompactCOP(valEscala)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Curvas de referencia de los demás puestos */}
                    {chartGeometry.series.map((serie, sIdx) => {
                      if (sIdx === activoGraficoIdx || !serie.linePath) return null;
                      return (
                        <path
                          key={serie.prof.id}
                          d={serie.linePath}
                          fill="none"
                          stroke={serie.palette.stroke}
                          strokeOpacity="0.32"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                      );
                    })}

                    {/* Área y línea del puesto seleccionado */}
                    {activeSerie?.areaPath && (
                      <path d={activeSerie.areaPath} fill="url(#tradingTopGrad)" />
                    )}
                    {activeSerie?.linePath && (
                      <path
                        d={activeSerie.linePath}
                        fill="none"
                        stroke={activeSerie.palette.stroke}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Marcadores y números impresos encima de cada punto */}
                    {activeSerie?.coords.map((pt) => {
                      const hasVal = pt.valor > 0;
                      const strokeCol = activeSerie.palette.stroke;
                      return (
                        <g key={pt.dia}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={hasVal ? 3.2 : 2}
                            fill={hasVal ? strokeCol : '#1e293b'}
                            stroke={strokeCol}
                            strokeWidth="1.5"
                          />
                          {hasVal && (
                            <text
                              x={pt.x}
                              y={Math.max(10, pt.y - 6)}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="7"
                              fontWeight="bold"
                            >
                              {formatCompactCOP(pt.valor)}
                            </text>
                          )}
                          <text
                            x={pt.x}
                            y={chartGeometry.height - 4}
                            textAnchor="middle"
                            fill="rgba(148, 163, 184, 0.85)"
                            fontSize="7.5"
                          >
                            D{pt.dia}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Barras del Top 3 con colores: Verde (#1), Azul (#2), Amarillo (#3) */}
                <div className="space-y-2 pt-1">
                  {datosMetricas.top3.map((prof, idx) => {
                    const pal = topPalette[idx] || topPalette[0];
                    const pct = Math.max(
                      6,
                      Math.round((prof.totalManualesYDomicilios / maxTop3) * 100)
                    );
                    return (
                      <div
                        key={prof.id}
                        onClick={() => setActivoGraficoIdx(idx)}
                        className="bg-slate-900/75 hover:bg-slate-900 border border-slate-800/90 rounded-xl px-3 py-2 cursor-pointer transition"
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-bold text-slate-200 truncate pr-2">
                            <strong className={pal.textClass}>{pal.badge}</strong> {prof.nombre}
                          </span>
                          <span className={`font-mono font-bold shrink-0 ${pal.textClass}`}>
                            {formatCOP(prof.totalManualesYDomicilios)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${pal.barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </RevealSection>

            {/* SECCIÓN NUEVOS USUARIOS (ÚLTIMOS 30 DÍAS) */}
            <RevealSection delay={80}>
              <section className="bg-white border border-sky-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-sky-100">
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-wider text-blue-600 block">
                      ÚLTIMOS 30 DÍAS
                    </span>
                    <h2 className="text-sm sm:text-lg font-black text-slate-900">
                      🆕 Usuarios Nuevos ({usuariosNuevos30Dias.length})
                    </h2>
                  </div>
                </div>

                {usuariosNuevos30Dias.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No hay profesionales ni establecimientos registrados en los últimos 30 días.
                  </p>
                ) : (
                  <div className="max-h-60 overflow-y-auto pr-1 divide-y divide-sky-100/90">
                    {usuariosNuevos30Dias.map((usr) => (
                      <div
                        key={usr.id}
                        className="py-2.5 px-2 sm:px-3 flex items-center justify-between gap-2.5 hover:bg-sky-50/60 rounded-2xl transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-black text-xs sm:text-sm text-slate-900 truncate">
                              {usr.nombre}
                            </p>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-sky-100 text-blue-700 shrink-0">
                              {usr.tipo}
                            </span>
                          </div>
                          <p className="text-[10px] sm:text-xs text-slate-500 truncate">
                            {usr.subtitulo}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-bold text-slate-600 block">
                            Registro: {usr.fechaTexto}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </RevealSection>

            {/* SECCIÓN 2: PROFESIONALES (DE 5 EN 5 CON SCROLL) */}
            <RevealSection delay={100}>
              <section className="bg-white border border-sky-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-sky-100">
                  <div>
                    <h2 className="text-sm sm:text-lg font-black text-slate-900">
                      ✂️ Profesionales ({profesionalesVisibles.length} de{' '}
                      {profesionalesFiltrados.length})
                    </h2>
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={busqueda}
                      onChange={(e) => {
                        setBusqueda(e.target.value);
                        setVisibleProfCount(5);
                      }}
                      placeholder="Buscar profesional..."
                      className="w-full sm:w-48 bg-sky-50/70 border border-sky-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500 transition"
                    />
                    <select
                      value={filtroEstado}
                      onChange={(e) => {
                        setFiltroEstado(e.target.value);
                        setVisibleProfCount(5);
                      }}
                      className="bg-sky-50/70 border border-sky-200 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-700 outline-none cursor-pointer"
                    >
                      <option value="todos">Todos</option>
                      <option value="activos">Activos</option>
                      <option value="inactivos">Inactivos</option>
                    </select>
                  </div>
                </div>

                {profesionalesVisibles.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    No hay profesionales que coincidan con el filtro.
                  </p>
                ) : (
                  <div
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      const distanciaAlFondo =
                        el.scrollHeight - (el.scrollTop + el.clientHeight);
                      if (
                        distanciaAlFondo <= 40 &&
                        visibleProfCount < profesionalesFiltrados.length
                      ) {
                        setVisibleProfCount((prev) =>
                          Math.min(prev + 5, profesionalesFiltrados.length)
                        );
                      }
                    }}
                    style={{ maxHeight: '340px', overflowY: 'auto' }}
                    className="pr-1 divide-y divide-sky-100/90 overscroll-contain"
                  >
                    {profesionalesVisibles.map((prof) => (
                      <div
                        key={prof.id}
                        className="py-3 px-2 sm:px-3 flex items-center justify-between gap-2.5 hover:bg-sky-50/60 rounded-2xl transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                              prof.activo
                                ? 'bg-sky-100 text-blue-700'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {prof.nombre.charAt(0).toUpperCase()}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-black text-xs sm:text-sm text-slate-900 truncate">
                                {prof.nombre}
                              </p>
                              <span
                                className={`text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                                  prof.activo
                                    ? 'bg-sky-100 text-blue-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {prof.activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </div>
                            <p className="text-[10px] sm:text-xs text-slate-500 truncate">
                              {prof.establecimientoNombre} ·{' '}
                              <strong className="text-blue-700">
                                {formatCOP(prof.totalManualesYDomicilios)}
                              </strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => abrirModalQuincenasProf(prof)}
                            className="px-2.5 py-1.5 rounded-xl text-[10px] font-black bg-sky-50 hover:bg-sky-100 text-blue-700 border border-sky-200 transition cursor-pointer"
                          >
                            Detalle
                          </button>

                          <button
                            type="button"
                            disabled={actualizandoId === prof.id}
                            onClick={() => toggleEstadoEntidad('profesional', prof)}
                            className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black transition cursor-pointer ${
                              prof.activo
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-2xs'
                            }`}
                          >
                            {actualizandoId === prof.id
                              ? '...'
                              : prof.activo
                              ? 'Inactivar'
                              : 'Activar'}
                          </button>
                        </div>
                      </div>
                    ))}

                    {visibleProfCount < profesionalesFiltrados.length && (
                      <div className="py-2.5 text-center">
                        <span className="text-[10px] font-bold text-slate-400">
                          Desplázate hasta el fondo para ver 5 más (
                          {profesionalesFiltrados.length - visibleProfCount} restantes)
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </RevealSection>

            {/* SECCIÓN 3: ESTABLECIMIENTOS (DE 5 EN 5 CON SCROLL) */}
            <RevealSection delay={140}>
              <section className="bg-white border border-sky-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-sky-100">
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-wider text-blue-600 block">
                      CARGA DE 5 EN 5 AL DESPLAZARTE
                    </span>
                    <h2 className="text-sm sm:text-lg font-black text-slate-900">
                      🏢 Establecimientos ({establecimientosVisibles.length} de{' '}
                      {establecimientosFiltrados.length})
                    </h2>
                  </div>
                </div>

                {establecimientosVisibles.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    No hay establecimientos registrados.
                  </p>
                ) : (
                  <div className="divide-y divide-sky-100/90">
                    {establecimientosVisibles.map((est, idx) => (
                      <RevealListItem key={est.id} index={idx}>
                        <div className="py-3 px-2 sm:px-3 flex items-center justify-between gap-2.5 hover:bg-sky-50/60 rounded-2xl transition-colors">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-black text-xs sm:text-sm text-slate-900 truncate">
                                {est.nombre}
                              </p>
                              <span
                                className={`text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                                  est.activo
                                    ? 'bg-sky-100 text-blue-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {est.activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </div>
                            <p className="text-[10px] sm:text-xs text-slate-500 truncate">
                              📍 {est.zona}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={actualizandoId === est.id}
                            onClick={() => toggleEstadoEntidad('establecimiento', est)}
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-black transition cursor-pointer shrink-0 ${
                              est.activo
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-2xs'
                            }`}
                          >
                            {actualizandoId === est.id
                              ? '...'
                              : est.activo
                              ? 'Inactivar'
                              : 'Activar'}
                          </button>
                        </div>
                      </RevealListItem>
                    ))}
                  </div>
                )}

                {visibleEstCount < establecimientosFiltrados.length && (
                  <div ref={estSentinelRef} className="pt-2 flex flex-col items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">
                      Desliza para cargar 5 más...
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleEstCount((prev) =>
                          Math.min(prev + 5, establecimientosFiltrados.length)
                        )
                      }
                      className="text-[11px] font-black text-blue-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1 rounded-xl cursor-pointer"
                    >
                      Cargar 5 más
                    </button>
                  </div>
                )}
              </section>
            </RevealSection>
          </>
        )}

        {/* MODAL DE QUINCENAS EN GRÁFICO CON NAVEGACIÓN A QUINCENAS PASADAS */}
        {modalProf && modalData && (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
            <div className="bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-sky-200 max-h-[90vh] flex flex-col">
              <div className="bg-gradient-to-r from-sky-600 to-blue-700 px-4 py-3 text-white flex items-center justify-between shrink-0">
                <div className="min-w-0">
                  <span className="text-[9px] font-black uppercase tracking-wider text-sky-100 block truncate">
                    WALLET & QUINCENAS · {modalProf.nombre}
                  </span>
                  <h3 className="font-black text-xs sm:text-sm truncate">
                    {modalData.rangoTexto}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalProf(null);
                    setDiaDetalle(null);
                  }}
                  className="text-white/85 hover:text-white font-bold cursor-pointer px-2 py-0.5 text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="p-3.5 sm:p-5 overflow-y-auto space-y-3 text-xs text-slate-700">
                {/* Controles para navegar quincenas pasadas o siguientes */}
                <div className="flex items-center justify-between gap-2 bg-sky-50 border border-sky-200 rounded-2xl px-3 py-2">
                  <button
                    type="button"
                    onClick={() => moverQuincena(-1)}
                    className="px-2.5 py-1 rounded-xl bg-white hover:bg-sky-100 text-blue-700 border border-sky-200 font-black text-[11px] cursor-pointer"
                  >
                    ← Quincena anterior
                  </button>

                  <span className="font-black text-[11px] text-slate-800 text-center">
                    {modalData.mesCapitalizado} {modalAnio} · Q{modalQuincenaNum}
                  </span>

                  <button
                    type="button"
                    onClick={() => moverQuincena(1)}
                    className="px-2.5 py-1 rounded-xl bg-white hover:bg-sky-100 text-blue-700 border border-sky-200 font-black text-[11px] cursor-pointer"
                  >
                    Siguiente →
                  </button>
                </div>

                {/* Leyenda de estados: Verde = finalizada con movimiento, Amarillo = en progreso, Rojo = finalizada sin movimientos */}
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    ● Finalizada con movimiento
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                    ● En progreso
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                    ● Finalizada sin movimientos
                  </span>
                </div>

                {/* Gráfico de la quincena activa */}
                <QuincenaChartCard
                  titulo={
                    modalQuincenaNum === 1
                      ? `1.ª Quincena · ${modalData.mesCapitalizado}`
                      : `2.ª Quincena · ${modalData.mesCapitalizado}`
                  }
                  subtitulo={
                    modalQuincenaNum === 1
                      ? `Días 1 al 15 de ${modalData.mesCapitalizado} ${modalAnio}`
                      : `Días 16 al ${modalData.ultimoDia} de ${modalData.mesCapitalizado} ${modalAnio}`
                  }
                  anio={modalAnio}
                  mes={modalMes}
                  diaInicio={modalQuincenaNum === 1 ? 1 : 16}
                  diaFin={modalQuincenaNum === 1 ? 15 : modalData.ultimoDia}
                  dias={modalData.activa.dias}
                  onSelectDia={(d) => setDiaDetalle(d)}
                />

                {/* Resumen comparativo de ambas quincenas del mes seleccionado */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      num: 1,
                      label: '1.ª Quincena (1–15)',
                      data: modalData.q1,
                      diaFin: 15,
                    },
                    {
                      num: 2,
                      label: `2.ª Quincena (16–${modalData.ultimoDia})`,
                      data: modalData.q2,
                      diaFin: modalData.ultimoDia,
                    },
                  ].map((item) => {
                    const st = evaluarEstadoQuincena(
                      modalAnio,
                      modalMes,
                      item.diaFin,
                      item.data.totalProducido
                    );
                    const dotColor =
                      st.estado === 'finalizada_movimiento'
                        ? 'bg-emerald-500'
                        : st.estado === 'en_progreso'
                        ? 'bg-amber-400'
                        : st.estado === 'finalizada_sin_movimiento'
                        ? 'bg-rose-500'
                        : 'bg-sky-400';

                    return (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => {
                          setModalQuincenaNum(item.num);
                          setDiaDetalle(null);
                        }}
                        className={`text-left p-2.5 rounded-2xl border transition cursor-pointer ${
                          modalQuincenaNum === item.num
                            ? 'bg-sky-50 border-blue-500 ring-1 ring-blue-500'
                            : 'bg-slate-50 border-slate-200 hover:bg-sky-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-black text-[11px] text-slate-900">
                            {item.label}
                          </span>
                          <span className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
                        </div>
                        <strong className="text-xs font-black text-blue-700 block mt-1">
                          {formatCOP(item.data.totalProducido)}
                        </strong>
                        <span className="text-[10px] text-slate-500">{st.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Detalle de servicios al tocar un día del gráfico */}
                {diaDetalle && (
                  <div className="bg-sky-50/90 border border-sky-200 rounded-2xl p-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <h4 className="font-black text-slate-900 text-[11px]">
                        Día {diaDetalle.dia} · {formatCOP(diaDetalle.monto)} (
                        {diaDetalle.items.length} registros)
                      </h4>
                      <button
                        type="button"
                        onClick={() => setDiaDetalle(null)}
                        className="text-[10px] font-bold text-blue-700 cursor-pointer"
                      >
                        Cerrar día
                      </button>
                    </div>

                    {diaDetalle.items.length === 0 ? (
                      <p className="text-slate-400 text-[10px]">
                        Sin movimientos registrados en este día.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {diaDetalle.items.map((srv, idx) => (
                          <div
                            key={`${srv.id}_${idx}`}
                            className={`p-2 rounded-xl flex justify-between items-center border text-[10px] ${
                              srv.esDomicilio
                                ? 'bg-slate-800 text-white border-slate-700'
                                : 'bg-white text-slate-800 border-sky-100'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <p className="font-black truncate">{srv.servicio}</p>
                              <p className="text-[9px] opacity-80 truncate">
                                {srv.cliente} · {srv.hora}
                              </p>
                            </div>
                            <strong className="shrink-0">+{formatCOP(srv.ganancias)}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
