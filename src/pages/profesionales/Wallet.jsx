import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Plus, Wallet as WalletIcon, Calendar, Eye, Edit3, Trash2, Clock, User, Scissors, CheckCircle2, Percent, Layers, ChevronRight, AlertTriangle, X, Home, Edit2, EyeOff } from 'lucide-react';
import { db, auth } from '../../components/firebase'; 
import { collection, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where, setDoc } from 'firebase/firestore';

const esEstadoDomicilioFinalizado = (estado) => {
  const est = (estado || '').toLowerCase().trim();
  return est === 'finalizada' || est === 'finalizado';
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
        serviciosCount: serviciosDia.length,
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

  const getColorClases = (q) => {
    if (q.enCurso) return 'bg-amber-400/20 border-amber-300 ring-1 ring-amber-400/30';
    if (q.sinMovimiento) return 'bg-rose-500/15 border-rose-300 hover:border-rose-400';
    return 'bg-emerald-500/15 border-emerald-300 hover:border-emerald-400';
  };

  const getTextoColor = (q) => {
    if (q.enCurso) return 'text-amber-900';
    if (q.sinMovimiento) return 'text-rose-900';
    return 'text-emerald-900';
  };

  const getMontoColor = (q) => {
    if (q.enCurso) return 'text-amber-950';
    if (q.sinMovimiento) return 'text-rose-950';
    return 'text-emerald-950';
  };

  return (
    <div
      ref={itemRef}
      key={mesData.mesId}
      id={mesData.esMesActual ? 'mes-actual-carrusel' : undefined}
      dir="ltr"
      className="min-w-[calc(100%-12px)] sm:min-w-[calc(50%-6px)] flex-1 grid grid-cols-2 gap-2 snap-start"
    >
      {/* 1RA QUINCENA (IZQUIERDA) */}
      <div 
        onClick={() => setQuincenaActivaModal({
          titulo: q1.titulo,
          datos: q1.datos,
          total: q1.total,
          serv: q1.serv,
          grafico: q1.grafico,
          anioRef: mesData.anioQ,
          mesRef: mesData.mesQ,
          ingresosRef: mesData.esMesActual ? ingresosMesActual : (datosExtraMes?.ingresos || [])
        })}
        className={`p-2.5 rounded-2xl border transition-all relative overflow-hidden cursor-pointer backdrop-blur-md shadow-2xs hover:shadow-xs ${getColorClases(q1)}`}
      >
        <div className="flex justify-between items-center mb-1 relative z-10">
          <span className={`text-[10px] font-bold tracking-tight uppercase flex items-center gap-1 truncate ${getTextoColor(q1)}`}>
            <Layers size={11} className={q1.enCurso ? 'text-amber-600' : q1.sinMovimiento ? 'text-rose-600' : 'text-emerald-600'} /> {q1.titulo}
          </span>
          {q1.enCurso && <span className="inline-block w-2 h-2 bg-amber-500 rounded-full animate-ping shadow-xs shrink-0"></span>}
        </div>
        
        <div className="h-6 w-full my-1 relative z-10 flex items-center">
          <svg viewBox="0 0 120 26" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={`grad-${q1.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={q1.enCurso ? '#d97706' : q1.sinMovimiento ? '#e11d48' : '#059669'} stopOpacity="0.4" />
                <stop offset="100%" stopColor={q1.enCurso ? '#d97706' : q1.sinMovimiento ? '#e11d48' : '#059669'} stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id={`dom-line-${q1.id}`} x1="0" y1="0" x2="100%" y2="0">
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>
            </defs>
            {q1.grafico?.areaD && <path d={q1.grafico.areaD} fill={`url(#grad-${q1.id})`} />}
            {q1.grafico?.domicilioPathD && (
              <path d={q1.grafico.domicilioPathD} fill="none" stroke={`url(#dom-line-${q1.id})`} strokeWidth="1.6" strokeDasharray="2.5,2" strokeLinecap="round" strokeLinejoin="round" />
            )}
            {q1.grafico?.pathD && <path d={q1.grafico.pathD} fill="none" stroke={q1.enCurso ? '#d97706' : q1.sinMovimiento ? '#e11d48' : '#059669'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            {q1.grafico?.puntos?.map((pt, i) => (
              <circle key={i} cx={pt.x} cy={pt.y} r={pt.monto > 0 ? 3 : 1} className={pt.monto > 0 ? (q1.enCurso ? 'fill-amber-600 ring-1 ring-amber-200' : 'fill-emerald-600 ring-1 ring-emerald-200') : 'fill-slate-400/30'} />
            ))}
          </svg>
        </div>

        <div className="flex items-center justify-between relative z-10 pt-1 border-t border-slate-200/50">
          <span className="text-[9px] text-slate-500 font-semibold">{q1.serv} serv.</span>
          <div className="flex items-center gap-1">
            <span className={`text-[11px] font-black ${getMontoColor(q1)}`}>
              {verMontoQ1 ? `$${q1.total.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '••••'}
            </span>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setVerMontoQ1(!verMontoQ1);
              }}
              className={`p-0.5 rounded transition cursor-pointer ${q1.enCurso ? 'text-amber-700 hover:bg-amber-200/50' : q1.sinMovimiento ? 'text-rose-700 hover:bg-rose-200/50' : 'text-emerald-700 hover:bg-emerald-200/50'}`}
              title={verMontoQ1 ? "Ocultar monto" : "Ver monto"}
            >
              {verMontoQ1 ? <EyeOff size={12} /> : <Eye size={12} />}
            </button>
          </div>
        </div>
      </div>

      {/* 2DA QUINCENA (DERECHA) */}
      <div 
        onClick={() => setQuincenaActivaModal({
          titulo: q2.titulo,
          datos: q2.datos,
          total: q2.total,
          serv: q2.serv,
          grafico: q2.grafico,
          anioRef: mesData.anioQ,
          mesRef: mesData.mesQ,
          ingresosRef: mesData.esMesActual ? ingresosMesActual : (datosExtraMes?.ingresos || [])
        })}
        className={`p-2.5 rounded-2xl border transition-all relative overflow-hidden cursor-pointer backdrop-blur-md shadow-2xs hover:shadow-xs ${getColorClases(q2)}`}
      >
        <div className="flex justify-between items-center mb-1 relative z-10">
          <span className={`text-[10px] font-bold tracking-tight uppercase flex items-center gap-1 truncate ${getTextoColor(q2)}`}>
            <Layers size={11} className={q2.enCurso ? 'text-amber-600' : q2.sinMovimiento ? 'text-rose-600' : 'text-emerald-600'} /> {q2.titulo}
          </span>
          {q2.enCurso && <span className="inline-block w-2 h-2 bg-amber-500 rounded-full animate-ping shadow-xs shrink-0"></span>}
        </div>
        
        <div className="h-6 w-full my-1 relative z-10 flex items-center">
          <svg viewBox="0 0 120 26" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={`grad-${q2.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={q2.enCurso ? '#d97706' : q2.sinMovimiento ? '#e11d48' : '#059669'} stopOpacity="0.4" />
                <stop offset="100%" stopColor={q2.enCurso ? '#d97706' : q2.sinMovimiento ? '#e11d48' : '#059669'} stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id={`dom-line-${q2.id}`} x1="0" y1="0" x2="100%" y2="0">
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>
            </defs>
            {q2.grafico?.areaD && <path d={q2.grafico.areaD} fill={`url(#grad-${q2.id})`} />}
            {q2.grafico?.domicilioPathD && (
              <path d={q2.grafico.domicilioPathD} fill="none" stroke={`url(#dom-line-${q2.id})`} strokeWidth="1.6" strokeDasharray="2.5,2" strokeLinecap="round" strokeLinejoin="round" />
            )}
            {q2.grafico?.pathD && <path d={q2.grafico.pathD} fill="none" stroke={q2.enCurso ? '#d97706' : q2.sinMovimiento ? '#e11d48' : '#059669'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            {q2.grafico?.puntos?.map((pt, i) => (
              <circle key={i} cx={pt.x} cy={pt.y} r={pt.monto > 0 ? 3 : 1} className={pt.monto > 0 ? (q2.enCurso ? 'fill-amber-600 ring-1 ring-amber-200' : 'fill-emerald-600 ring-1 ring-emerald-200') : 'fill-slate-400/30'} />
            ))}
          </svg>
        </div>

        <div className="flex items-center justify-between relative z-10 pt-1 border-t border-slate-200/50">
          <span className="text-[9px] text-slate-500 font-semibold">{q2.serv} serv.</span>
          <div className="flex items-center gap-1">
            <span className={`text-[11px] font-black ${getMontoColor(q2)}`}>
              {verMontoQ2 ? `$${q2.total.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '••••'}
            </span>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setVerMontoQ2(!verMontoQ2);
              }}
              className={`p-0.5 rounded transition cursor-pointer ${q2.enCurso ? 'text-amber-700 hover:bg-amber-200/50' : q2.sinMovimiento ? 'text-rose-700 hover:bg-rose-200/50' : 'text-emerald-700 hover:bg-emerald-200/50'}`}
              title={verMontoQ2 ? "Ocultar monto" : "Ver monto"}
            >
              {verMontoQ2 ? <EyeOff size={12} /> : <Eye size={12} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

const Wallet = () => {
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
  const [progresoCarga, setProgresoCarga] = useState(10);
  const [modalTop4VerMasOpen, setModalTop4VerMasOpen] = useState(false);
  const [loadingCitas, setLoadingCitas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [isOpenServicios, setIsOpenServicios] = useState(false);
  const [porcentajeBarbero, setPorcentajeBarbero] = useState(35);
  const [alertaExito, setAlertaExito] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('¡Guardado con éxito!');
  const [diaSeleccionadoModal, setDiaSeleccionadoModal] = useState(null);
  const [modalAgregarOpen, setModalAgregarOpen] = useState(false);
  const [modalVerMasOpen, setModalVerMasOpen] = useState(false);
  const [servicioSeleccionado, setServicioSeleccionado] = useState(null);
  const [mostrarAlertaPerfil, setMostrarAlertaPerfil] = useState(false);
  const [modalDiaOpen, setModalDiaOpen] = useState(false);
  const [diaSeleccionadoDetalle, setDiaSeleccionadoDetalle] = useState(null);
  const [modalServicioInternoOpen, setModalServicioInternoOpen] = useState(false);
  const [nuevoServicioInterno, setNuevoServicioInterno] = useState({ nombre: '', precio: '', color: '#10b981' });
  const [modalCitaDetalleOpen, setModalCitaDetalleOpen] = useState(false);
  const [citaSeleccionadaDetalle, setCitaSeleccionadaDetalle] = useState(null);
  const [exitoModalOpen, setExitoModalOpen] = useState(false);
  const [modalEliminarOpen, setModalEliminarOpen] = useState(false);
  const [servicioAEliminar, setServicioAEliminar] = useState(null);
  const [barberData, setBarberData] = useState(null);
  const [rankingBarberos, setRankingBarberos] = useState([]);
const [abiertoAgregarProducto, setAbiertoAgregarProducto] = useState(false);
  const [modalEgresosAbierto, setModalEgresosAbierto] = useState(false);
  const [modalPropinasAbierto, setModalPropinasAbierto] = useState(false);
  const [modalComisionesAbierto, setModalComisionesAbierto] = useState(false);

  const [servicios, setServicios] = useState([]);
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

  const [nuevoServicio, setNuevoServicio] = useState({
    cliente: '',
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

  const formatearNombreInicial = (nombreCompleto) => {
    const limpio = String(nombreCompleto || 'Barbero').trim();
    if (!limpio) return 'Barbero';
    const partes = limpio.split(/\s+/);
    const nombre = partes[0];
    const inicialApellido = partes.length > 1 ? ` ${partes[1].charAt(0).toUpperCase()}.` : '';
    return `${nombre}${inicialApellido}`;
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

  const construirIngresosDesdeCitas = (listaCitas) => {
    return (listaCitas || [])
      .filter(c => {
        const est = (c.estado || '').toLowerCase().trim();
        return est !== 'cancelada' && est !== 'cancelado';
      })
      .map(c => {
        const finalizada = esEstadoDomicilioFinalizado(c.estado);
        const montoCobrado = finalizada ? parsearPrecioCita(c) : 0;
        return {
          id: c.id,
          cliente: c.clienteNombre || c.nombreCliente || 'Cliente Domicilio',
          servicio: formatearNombresServicios(c.servicio || c.servicios),
          total: montoCobrado,
          ganancias: montoCobrado,
          porcentajeValor: 100,
          fecha: c.fecha,
          hora: c.hora || '00:00',
          estado: c.estado,
          esDomicilio: true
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
      .filter(item => esBarberoActual(item, uid) && perteneceAMes(item, anioQ, mesQ));
    const citasFinalMes = citasRawMes.filter(item => esEstadoDomicilioFinalizado(item.estado));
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

    setProgresoCarga(100);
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
        setProgresoCarga(25);

        let profesionalesList = [];
        let walletDocsCache = [];
        let citasDocsCache = [];

        const cargarProfesionalesRanking = async () => {
          try {
            const profSnap = await getDocs(collection(db, 'profesionales'));
            profesionalesList = profSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                ...raw,
                nombre: raw.nombre || raw.nombreCompleto || raw.displayName || 'Barbero',
              };
            });
            recalcularTop4();
          } catch (err) {
            console.error('Error al cargar profesionales para el ranking:', err);
          }
        };

    const recalcularTop4 = () => {
          const aliasMap = new Map();
          const nombrePorId = new Map();

          profesionalesList.forEach((p) => {
            nombrePorId.set(String(p.id), p.nombre);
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
                nombre: formatearNombreInicial(nombreReal),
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
            if (est === 'cancelada' || est === 'cancelado' || !perteneceAQuincenaActual(cita)) return;
            const montoCita = parsearPrecioCita(cita);
            const idProf = resolverIdProf(cita);
            const bNombre =
              cita.barberNombre ||
              cita.barberoNombre ||
              cita.nombreBarbero ||
              cita.profesionalNombre;
            const entry = asegurarEntrada(idProf, bNombre);
            entry.domicilio += montoCita;
            entry.producido += montoCita;
          });

          const ordenados = Array.from(acumulador.values())
            .filter((b) => b.producido > 0)
            .sort((a, b) => b.producido - a.producido);

          setRankingBarberos(ordenados);
        };

        cargarProfesionalesRanking();

        unsubscribeRankingWallet = onSnapshot(collection(db, 'wallet'), (snap) => {
          walletDocsCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          walletDocsRef.current = walletDocsCache;
          recalcularTop4();
          aplicarDatosBase();
        }, (err) => {
          console.error('Error al escuchar wallet:', err);
          if (!walletDocsRef.current) walletDocsRef.current = [];
          aplicarDatosBase();
        });

        unsubscribeRankingCitas = onSnapshot(collection(db, 'citas'), (snap) => {
          citasDocsCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          citasDocsRef.current = citasDocsCache;
          recalcularTop4();
          aplicarDatosBase();
        }, (err) => {
          console.error('Error al escuchar citas:', err);
          if (!citasDocsRef.current) citasDocsRef.current = [];
          aplicarDatosBase();
        });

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
        walletDocsRef.current = null;
        citasDocsRef.current = null;
        uidDatosRef.current = null;
        setRankingBarberos([]);
        setProgresoCarga(100);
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
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const elActual = document.getElementById('mes-actual-carrusel');
      if (elActual) {
        elActual.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      }
    }, 80);

    return () => clearTimeout(t);
  }, []);

  const handleGuardarServicio = async (e) => {
    e.preventDefault();
    if (!nuevoServicio.cliente || !nuevoServicio.total) return;

    const user = auth.currentUser;
    if (!user) {
      alert("No hay una sesión activa.");
      return;
    }

    setGuardando(true);
    const totalVal = parseFloat(nuevoServicio.total);
    const porcentajeVal = parseFloat(nuevoServicio.porcentajeBarberForm) || 0;
    const gananciaVal = parseFloat(((totalVal * porcentajeVal) / 100).toFixed(2));

    const itemAEnviar = {
      barberId: user.uid, 
      barberEmail: user.email || '', 
      cliente: nuevoServicio.cliente.trim(),
      servicio: nuevoServicio.servicio.trim() || 'Servicio General',
      total: totalVal,
      ganancias: gananciaVal,
      porcentaje: true,
      porcentajeValor: porcentajeVal,
      fecha: nuevoServicio.fecha,
      hora: nuevoServicio.hora,
      createdAt: new Date().toISOString()
    };

    try {
      const docRef = await addDoc(collection(db, 'wallet'), itemAEnviar);
      const itemConId = { id: docRef.id, ...itemAEnviar };
      
      setServicios([itemConId, ...servicios]);
      setModalAgregarOpen(false);

      setNuevoServicio({ 
        cliente: '', 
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

  const rankingQuincenaActiva = useMemo(
    () => [...rankingBarberos]
      .filter((b) => Number(b.producido) > 0)
      .sort((a, b) => Number(b.producido) - Number(a.producido)),
    [rankingBarberos]
  );
  const top4Barberos = useMemo(() => rankingQuincenaActiva.slice(0, 4), [rankingQuincenaActiva]);
  const restanteCarga = Math.max(0, 100 - Math.round(progresoCarga));

  return (
    <div className="p-3 sm:p-5 bg-gradient-to-br from-slate-50 via-sky-50/25 to-indigo-100/30 text-slate-800 min-h-screen max-w-4xl mx-auto relative font-sans overflow-hidden select-none">

   {/* Efecto de carga estilo Visarka claro con logo y barra de progreso */}
      {loading && (
        <div className="fixed inset-0 z-[99990] bg-gradient-to-br from-slate-50/95 via-sky-50/95 to-indigo-100/95 backdrop-blur-md flex items-center justify-center p-4 transition-opacity duration-150">
          <div className="w-full max-w-xs bg-white/95 border border-sky-200 rounded-3xl p-6 shadow-2xl shadow-sky-500/15 text-center space-y-4">
            <div className="flex flex-col items-center justify-center">
              <img
                src="https://res.cloudinary.com/dtkirmtfq/image/upload/v1796354833/Visarka/iuyl7bhvgaqtls22mm2s.jpg"
                alt="Logo Visarka"
                className="w-16 h-16 rounded-2xl object-cover shadow-md shadow-sky-500/20 border border-sky-200"
              />
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2.5 bg-sky-100 rounded-full overflow-hidden border border-sky-200/80">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 transition-all duration-150 ease-out rounded-full"
                  style={{ width: `${progresoCarga}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold">
                <span className="text-blue-700">{Math.round(progresoCarga)}% cargado</span>
                <span className="text-slate-500">Falta {restanteCarga}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recuadro de estado de servicios a domicilio con bordes redondeados y botón deslizante */}
      <div
        role="status"
        className={`w-full px-3.5 py-1.5 rounded-full flex items-center justify-between gap-2 text-[9px] font-black uppercase tracking-wider select-none transition-colors shadow-2xs ${
          serviciosEnLinea
            ? 'bg-emerald-600 text-white'
            : 'bg-slate-200 text-slate-700'
        }`}
      >
        <span>{serviciosEnLinea ? 'recibiendo servicios' : 'Fuera de servicios a domicilio'}</span>
        <button
          type="button"
          role="switch"
          aria-checked={serviciosEnLinea}
          aria-label="Encender o apagar servicios a domicilio"
          onClick={handleToggleDomicilio}
          className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-200 flex items-center cursor-pointer shrink-0 ${
            serviciosEnLinea ? 'bg-emerald-900/40' : 'bg-slate-400/60'
          }`}
        >
          <span
            className={`w-3 h-3 rounded-full bg-white shadow-xs transform transition-transform duration-200 ease-out ${
              serviciosEnLinea ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {modalConfirmarDomicilioOpen && (
        <div className="fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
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
      
      {/* Manchas de colores degradadas y fluidas de fondo */}
      <div className="absolute top-[-5%] left-[-5%] w-[45vw] h-[45vw] bg-gradient-to-tr from-sky-400/20 to-teal-300/20 rounded-full blur-[90px] pointer-events-none animate-pulse"></div>
      <div className="absolute bottom-[-5%] right-[-5%] w-[45vw] h-[45vw] bg-gradient-to-br from-indigo-400/20 to-pink-400/15 rounded-full blur-[90px] pointer-events-none"></div>

      {alertaExito && (
        <div className="fixed top-4 right-4 z-50 animate-bounce">
          <div className="bg-white/90 backdrop-blur-md border border-sky-300 text-slate-800 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs">
            <CheckCircle2 size={18} className="text-sky-600" />
            <p className="font-bold text-sky-900 text-xs">{mensajeExito}</p>
          </div>
        </div>
      )}

      {/* Cabecera Pro corregida contra recortes */}
     <div 
  id="inicio-billetera"
  className="flex flex-row items-center justify-between gap-3 mb-4 px-1 pt-4 sm:pt-6 relative z-10"
>
  <div className="min-w-0 flex-1 ">
    <h1 className="text-base sm:text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2 truncate">
      <div className="p-2 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-md shadow-sky-500/20 shrink-0">
        <WalletIcon size={18} />
      </div>
      <span className="truncate">Billetera y Gestión</span>
    </h1>
    <p className="text-slate-500 text-[11px] sm:text-xs font-medium ml-1 truncate">Control financiero y comisiones en tiempo real.</p>
  </div>

  {vistaTab === 'manual' && (
    barberData?.establecimientoId ? (
      <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-xs backdrop-blur-xs shrink-0">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
        <span className="truncate max-w-[140px] sm:max-w-[220px]">
          Admin: <strong className="text-emerald-950">{barberData.establecimientoNombre || 'Establecimiento Socio'}</strong>
        </span>
      </div>
    ) : (
      <button
        onClick={() => {
          setNuevoServicio(prev => ({
            ...prev,
            fecha: hoyStr,
            hora: new Date().toTimeString().slice(0, 5)
          }));
          setModalAgregarOpen(true);
        }}
        className="bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 text-white font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-sky-500/25 text-xs cursor-pointer active:scale-95 shrink-0"
      >
        <Plus size={15} /> Registrar
      </button>
    )
  )}
</div>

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

          const pathD = puntos.reduce((acc, pt, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`, '');
          const areaD = `${pathD} L ${width} ${height} L 0 ${height} Z`;
          const domicilioPathD = domicilioPuntos.reduce((acc, pt, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`, '');
          
          return { puntos, pathD, areaD, domicilioPuntos, domicilioPathD, max };
        };

        return (
          <>
          {/* Sección de Carrusel de Quincenas con dirección hacia la derecha (dir="rtl") */}
<div className="relative mb-4 z-10">
  <div className="flex items-center justify-between mb-1.5 px-1">
    <span className="text-[10px] font-black tracking-wider uppercase text-slate-500 flex items-center gap-1">
      <Layers size={12} className="text-blue-600" /> Historial de Quincenas
    </span>
    
    <div className="flex items-center gap-2">
      <button
        onClick={() => {
          const elActual = document.getElementById('mes-actual-carrusel');
          if (elActual) elActual.scrollIntoView({ behavior: 'smooth', inline: 'center' });
        }}
        className="text-[9px] bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-lg border border-blue-200 transition cursor-pointer shadow-xs flex items-center gap-1"
      >
        📅 Mes actual
      </button>
      <span className="text-[9px] text-slate-400 font-medium hidden sm:inline">Desliza hacia la derecha →</span>
    </div>
  </div>

  {/* Contenedor con dir="rtl" para invertir el comportamiento y deslizar hacia la derecha */}
  <div 
    ref={carruselRef}
    dir="rtl"
    className="flex gap-3 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory scroll-smooth"
  >
    {(() => {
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

              const valorMeta = Number(
                typeof metaDiaria !== 'undefined' ? metaDiaria : 
                (typeof barberData !== 'undefined' && barberData?.metaDiaria !== undefined ? barberData.metaDiaria : 0)
              ) || 0;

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
              const modalGrafico = generarPathYCoordenadas(datosParaGrafico, 300, 100, maxMontoGrafico);
              const totalDomicilioQuincena = modoActivo === 'manual' ? 0 : totalDomicilioQ;

              return (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 animate-fadeIn">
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
                          <p className="text-xl font-extrabold text-blue-600">${montoSeleccionado.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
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

                      <div className="bg-slate-50/60 p-3 rounded-2xl border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-bold px-1">
                          <span className="flex items-center gap-1.5 text-sky-700">
                            <span className="w-3 h-0.5 bg-sky-400 inline-block rounded-full"></span>
                            {modoActivo === 'domicilios'
                              ? 'Domicilios'
                              : modoActivo === 'manual_domicilios'
                                ? 'Facturación Manual + Domicilios'
                                : 'Facturación Manual'}
                          </span>
                          <span className="flex items-center gap-1.5 text-slate-700">
                            <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-700 inline-block"></span> Domicilios: ${totalDomicilioQuincena.toLocaleString()}
                          </span>
                        </div>
                        <div className="h-28 w-full pt-2 relative">
                          {(() => {
                            const tieneMeta = valorMeta > 0;
                            const svgHeight = 100;
                            const yMeta = svgHeight - (valorMeta / maxMontoGrafico) * (svgHeight - 15) - 10;

                            return (
                              <svg viewBox="0 0 300 100" className="w-full h-full overflow-visible">
                                <defs>
                                  <linearGradient id="modalGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                                  </linearGradient>
                                  <linearGradient id="domicilioLineaGrad" x1="0" y1="0" x2="100%" y2="0">
                                    <stop offset="0%" stopColor="#0f172a" />
                                    <stop offset="100%" stopColor="#ffffff" />
                                  </linearGradient>
                                </defs>

                                {tieneMeta && (
                                  <g>
                                    <line 
                                      x1="0" 
                                      y1={yMeta} 
                                      x2="300" 
                                      y2={yMeta} 
                                      stroke="#10b981" 
                                      strokeWidth="1.5" 
                                      strokeDasharray="3,3" 
                                    />
                                    <foreignObject x="210" y={yMeta - 40} width="100" height="18" className="overflow-visible">
                                      <div className="bg-black text-white text-[8px] font-black px-1.5 py-0.5 rounded-full shadow-xs text-center border border-emerald-400 whitespace-nowrap">
                                        🎯 Meta: ${valorMeta.toLocaleString()}
                                      </div>
                                    </foreignObject>
                                  </g>
                                )}

                                <path d={modalGrafico.areaD} fill="url(#modalGrad)" />
                                <path d={modalGrafico.pathD} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                                {modoActivo === 'manual_domicilios' && (
                                  <path d={modalGrafico.domicilioPathD} fill="none" stroke="url(#domicilioLineaGrad)" strokeWidth="2.2" strokeDasharray="4,3" strokeLinecap="round" strokeLinejoin="round" />
                                )}
                                
                                {modoActivo === 'manual_domicilios' && modalGrafico.domicilioPuntos?.map((dpt, i) => dpt.monto > 0 && (
                                  <circle key={`dom-${i}`} cx={dpt.x} cy={dpt.y} r="3.5" className="fill-slate-800 ring-2 ring-slate-300" />
                                ))}

                                {modalGrafico.puntos.map((pt, i) => {
                                  const itemDia = datosParaGrafico[i];
                                  const esDiaPasado = itemDia && (
                                    anioModal < anioActualSistema || 
                                    (anioModal === anioActualSistema && mesModal < mesActualSistema) || 
                                    (anioModal === anioActualSistema && mesModal === mesActualSistema && itemDia.dia < diaActualSys)
                                  );
                                  const esDescansoPt = itemDia && itemDia.monto === 0 && esDiaPasado;
                                  const superaMeta = tieneMeta && itemDia && itemDia.monto >= valorMeta;

                                  return (
                                    <g key={i}>
                                      <circle 
                                        cx={pt.x} 
                                        cy={pt.y} 
                                        r={pt.monto > 0 ? 5 : (esDescansoPt ? 4 : 2)} 
                                        className={
                                          superaMeta 
                                            ? 'fill-emerald-500 ring-4 ring-emerald-500/20' 
                                            : pt.monto > 0 
                                              ? 'fill-cyan-400 ring-4 ring-cyan-500/20' 
                                              : esDescansoPt 
                                                ? 'fill-amber-500 ring-4 ring-amber-500/20' 
                                                : 'fill-slate-600'
                                        } 
                                      />
                                    </g>
                                  );
                                })}
                              </svg>
                            );
                          })()}
                        </div>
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
                      <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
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
        const [inputMetaValor, setInputMetaValor] = React.useState('');

        const tieneMetaDefinida = barberData?.metaDiaria !== undefined && barberData?.metaDiaria !== null && barberData?.metaDiaria !== '';
        const metaActual = tieneMetaDefinida ? Number(barberData.metaDiaria) : 150000;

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

        const porcentajeProgreso = tieneMetaDefinida ? Math.min(100, Math.max(0, (gananciaDiaActual / metaActual) * 100)) : 0;
        const diferenciaMetaDiaActual = gananciaDiaActual - metaActual;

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

        const guardarMetaDiaria = async (e) => {
          e.preventDefault();
          const parsedMeta = parseInt(inputMetaValor.replace(/[^0-9]/g, ''), 10);
          const idProf = barberData?.id || barberData?.uid;

          if (!isNaN(parsedMeta) && parsedMeta > 0 && idProf) {
            try {
              await updateDoc(doc(db, 'profesionales', idProf), { metaDiaria: parsedMeta });
              setModalMetaAbierto(false);
              alert('¡Meta diaria actualizada con éxito!');
            } catch (err) {
              console.error("Error al actualizar la meta:", err);
              alert('Error al guardar la meta en la base de datos.');
            }
          } else {
            alert('Por favor ingresa un monto válido.');
          }
        };

        const radio = 36;
        const circunferencia = 2 * Math.PI * radio;
        const desplazamientoStroke = circunferencia - (porcentajeProgreso / 100) * circunferencia;

        return (
          <>
     <div className="bg-white/90 backdrop-blur-xl border border-white/85 shadow-lg rounded-2xl p-2.5 mb-3 relative z-10 space-y-2">
  
  {/* Cabecera Principal */}
  <div className="flex justify-between items-center gap-2 pb-1.5 border-b border-slate-100">
    <span className="text-slate-500 text-[9px] font-black uppercase tracking-wider flex items-center gap-1 truncate">
      <Calendar size={12} className="text-blue-600 shrink-0" /> Ganancia Manual • <span className="text-slate-900 capitalize truncate">{obtenerTextoFechaRecuadro()}</span>
    </span>
    <button 
      type="button"
      onClick={() => {
        setInputMetaValor(tieneMetaDefinida ? metaActual.toString() : '');
        setModalMetaAbierto(true);
      }}
      className={`text-[8px] px-2 py-0.5 rounded-lg font-bold uppercase transition cursor-pointer shadow-xs flex items-center gap-1 shrink-0 ${
        tieneMetaDefinida ? 'bg-blue-100 hover:bg-blue-200 text-blue-900' : 'bg-amber-100 hover:bg-amber-200 text-amber-900 animate-pulse'
      }`}
    >
      🎯 {tieneMetaDefinida ? `Meta: $${metaActual.toLocaleString()}` : 'Configurar Meta'}
    </button>
  </div>

  {/* Contenido Ultra Compacto (Monto e Indicadores) */}
  <div className="flex items-center justify-between gap-2">
    
    {/* Izquierda: Monto y Estado */}
    <div className="space-y-0.5 flex-1 min-w-0">
      <div className="flex items-baseline gap-1">
        <h2 className="text-lg sm:text-xl font-black text-blue-950 truncate">
          ${gananciaBarbero.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
        </h2>
        <span className="text-blue-600 font-extrabold text-[9px] shrink-0">COP</span>
      </div>

      <div className="text-[8px] font-bold">
        {!tieneMetaDefinida ? (
          <span className="text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 inline-block shadow-2xs">
            ⚠️ Sin meta
          </span>
        ) : diferenciaMetaDiaActual >= 0 ? (
          <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 inline-block truncate shadow-2xs">
            🎉 +${diferenciaMetaDiaActual.toLocaleString()} sobre meta
          </span>
        ) : (
          <span className="text-blue-700 bg-sky-50 px-1.5 py-0.2 rounded border border-sky-100 inline-block truncate shadow-2xs">
            ⏳ Faltan ${Math.abs(diferenciaMetaDiaActual).toLocaleString()}
          </span>
        )}
      </div>

      <div className="text-[8px] text-slate-500 flex items-center gap-1 font-medium">
        <span>Caja:</span>
        <span className="text-slate-900 font-bold">${totalWallet.toLocaleString()} COP</span>
      </div>
    </div>

    {/* Derecha: Mini Círculos Indicadores (Meta, Egresos, Propinas, Comisiones) */}
    <div className="flex items-center gap-1 shrink-0">
      
      {/* Círculo 1: Meta */}
      <div 
        className="flex flex-col items-center cursor-pointer group bg-sky-50 hover:bg-sky-100 px-1 py-1 rounded-xl border border-sky-100 transition-all" 
        onClick={() => {
          setInputMetaValor(tieneMetaDefinida ? metaActual.toString() : '');
          setModalMetaAbierto(true);
        }} 
        title="Haz clic para cambiar tu meta diaria"
      >
        <span className={`mb-0.5 text-[6px] font-black px-1 rounded-full shadow-2xs whitespace-nowrap border text-center w-[46px] truncate ${
          !tieneMetaDefinida ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-blue-600 text-white border-sky-300'
        }`}>
          {obtenerMensajeDinamico(porcentajeProgreso, tieneMetaDefinida)}
        </span>

        <div className="relative w-9 h-9 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={radio} stroke="currentColor" strokeWidth="6" className="text-blue-200/60" fill="transparent" />
            <circle
              cx="40" cy="40" r={radio}
              stroke="url(#gradientAzul)"
              strokeWidth="6"
              strokeDasharray={circunferencia}
              strokeDashoffset={desplazamientoStroke}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out"
            />
            <defs>
              <linearGradient id="gradientAzul" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#2563eb" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[8px] font-black text-blue-950">{tieneMetaDefinida ? `${Math.round(porcentajeProgreso)}%` : '0%'}</span>
            <span className="text-[5px] font-bold text-slate-400 uppercase tracking-tighter">Meta</span>
          </div>
        </div>
      </div>

      {/* Círculo 2: Egresos */}
      <div 
        className="flex flex-col items-center cursor-pointer group bg-rose-50 hover:bg-rose-100 px-1 py-1 rounded-xl border border-rose-100 transition-all" 
        onClick={() => setModalEgresosAbierto(true)}
        title="Gestionar Egresos"
      >
        <span className="mb-0.5 text-[6px] font-black px-1 rounded-full shadow-2xs whitespace-nowrap bg-rose-600 text-white border border-rose-300 text-center w-[46px] truncate">
          💸 Egresos
        </span>

        <div className="relative w-9 h-9 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={radio} stroke="currentColor" strokeWidth="6" className="text-rose-200/60" fill="transparent" />
            <circle
              cx="40" cy="40" r={radio}
              stroke="url(#gradientRojo)"
              strokeWidth="6"
              strokeDasharray={circunferencia}
              strokeDashoffset="15"
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out group-hover:scale-105"
            />
            <defs>
              <linearGradient id="gradientRojo" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f43f5e" />
                <stop offset="100%" stopColor="#e11d48" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[7px] font-black text-rose-950">-${totalEgresosPeriodo || 0}</span>
            <span className="text-[5px] font-bold text-slate-400 uppercase tracking-tighter">Gastos</span>
          </div>
        </div>
      </div>

      {/* Círculo 3: Propinas */}
      <div 
        className="flex flex-col items-center cursor-pointer group bg-emerald-50 hover:bg-emerald-100 px-1 py-1 rounded-xl border border-emerald-100 transition-all" 
        onClick={() => setModalPropinasAbierto(true)}
        title="Gestionar Propinas"
      >
        <span className="mb-0.5 text-[6px] font-black px-1 rounded-full shadow-2xs whitespace-nowrap bg-emerald-600 text-white border border-emerald-300 text-center w-[46px] truncate">
          ✨ Propinas
        </span>

        <div className="relative w-9 h-9 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={radio} stroke="currentColor" strokeWidth="6" className="text-emerald-200/60" fill="transparent" />
            <circle
              cx="40" cy="40" r={radio}
              stroke="url(#gradientVerde)"
              strokeWidth="6"
              strokeDasharray={circunferencia}
              strokeDashoffset="15"
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out group-hover:scale-105"
            />
            <defs>
              <linearGradient id="gradientVerde" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[7px] font-black text-emerald-950">+${totalPropinasPeriodo || 0}</span>
            <span className="text-[5px] font-bold text-slate-400 uppercase tracking-tighter">Propinas</span>
          </div>
        </div>
      </div>

      {/* Círculo 4: Comisiones */}
      <div 
        className="flex flex-col items-center cursor-pointer group bg-indigo-50 hover:bg-indigo-100 px-1 py-1 rounded-xl border border-indigo-100 transition-all" 
        onClick={() => setModalComisionesAbierto(true)}
        title="Gestionar Comisiones de Productos"
      >
        <span className="mb-0.5 text-[6px] font-black px-1 rounded-full shadow-2xs whitespace-nowrap bg-indigo-600 text-white border border-indigo-300 text-center w-[46px] truncate">
          🏷️ Comis.
        </span>

        <div className="relative w-9 h-9 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={radio} stroke="currentColor" strokeWidth="6" className="text-indigo-200/60" fill="transparent" />
            <circle
              cx="40" cy="40" r={radio}
              stroke="url(#gradientIndigo)"
              strokeWidth="6"
              strokeDasharray={circunferencia}
              strokeDashoffset="15"
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out group-hover:scale-105"
            />
            <defs>
              <linearGradient id="gradientIndigo" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#818cf8" />
                <stop offset="100%" stopColor="#4f46e5" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[7px] font-black text-indigo-950">+${Math.round(totalComisionesPeriodo || 0).toLocaleString()}</span>
            <span className="text-[5px] font-bold text-slate-400 uppercase tracking-tighter">Comis.</span>
          </div>
        </div>
      </div>

    </div>
  </div>

  {/* Selector de Filtros de Tiempo Pro (Integrado) */}
  <div className="flex items-center gap-1 overflow-x-auto pt-1.5 border-t border-slate-100 scrollbar-none">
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
        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap cursor-pointer shadow-2xs ${
          filtroTiempo === tab.id
            ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-400/20'
            : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200/80'
        }`}
      >
        {tab.label}
      </button>
    ))}
  </div>

  {/* Inputs Condicionales Compactos */}
  {filtroTiempo === 'especifico' && (
    <div className="flex items-center justify-between gap-2 text-[11px] bg-sky-50/90 p-2 rounded-xl border border-sky-200 text-blue-950">
      <span className="font-semibold flex items-center gap-1">
        <Calendar size={13} className="text-blue-600" /> Día:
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
    <div className="grid grid-cols-2 gap-2 text-[11px] bg-sky-50/90 p-2 rounded-xl border border-sky-200 text-blue-950">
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
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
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
                      +${Math.round(totalComisionesPeriodo).toLocaleString()} COP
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
                        placeholder="Monto COP"
                        value={nuevoProductoMonto || ''}
                        onChange={(e) => setNuevoProductoMonto(e.target.value)}
                        className="bg-white border border-indigo-200 rounded-xl p-2.5 text-[16px] text-slate-900 outline-none font-bold text-indigo-700 shadow-inner"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] bg-white/80 border border-indigo-100 px-3 py-2 rounded-xl">
                      <span className="text-slate-600 font-bold">Tu comisión ({pctComisionNum}%):</span>
                      <span className="font-black text-indigo-700">
                        +${Math.round(gananciaComisionEnVivo).toLocaleString()} COP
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
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
                <div className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150 text-slate-800 font-sans border border-slate-100">
                  
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-black text-blue-950 uppercase flex items-center gap-2">
                      🎯 Establecer Meta Diaria
                    </h3>
                    <button onClick={() => setModalMetaAbierto(false)} className="text-slate-400 hover:text-slate-600 font-bold cursor-pointer">✕</button>
                  </div>

                  <div className="bg-sky-50 border border-sky-200 p-3.5 rounded-2xl text-xs text-blue-950 space-y-1.5 shadow-inner">
                    <p className="font-black uppercase tracking-wide text-blue-800">💡 Consejo Financiero:</p>
                    <p className="leading-relaxed text-slate-600 text-[11px]">
                      Establecer metas diarias realistas te permite mantener un flujo de caja constante y asegurar la rentabilidad de tus servicios.
                    </p>
                  </div>

                  <form onSubmit={guardarMetaDiaria} className="space-y-3 text-xs">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-500 uppercase text-[10px]">Nuevo Monto Objetivo (COP):</label>
                      <input 
                        type="text" 
                        required
                        value={inputMetaValor}
                        onChange={(e) => setInputMetaValor(e.target.value)}
                        placeholder="Ej: 200000"
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-[16px] text-slate-900 font-bold outline-none focus:border-blue-600 shadow-inner"
                      />
                    </div>

                    <div className="flex gap-2.5 pt-2">
                      <button 
                        type="button" 
                        onClick={() => setModalMetaAbierto(false)}
                        className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 rounded-2xl uppercase transition cursor-pointer text-xs"
                      >
                        Cancelar
                      </button>
                      <button 
                        type="submit"
                        className="flex-1 bg-gradient-to-r from-blue-600 to-sky-600 hover:opacity-95 text-white font-black py-3 rounded-2xl uppercase shadow-md transition cursor-pointer text-xs"
                      >
                        Guardar Meta
                      </button>
                    </div>
                  </form>

                </div>
              </div>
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
            <span className="text-sky-200 font-bold text-xs">COP</span>
          </div>

          <div className="mt-2 text-xs text-slate-300 flex items-center gap-1.5 font-medium">
            <span>Total servicios a domicilio completados:</span>
            <span className="text-white font-extrabold">{citasFiltradas.length} citas</span>
          </div>
        </div>
      )}

  {/* Top 4 Facturación */}
      <div className="mb-3 relative z-10">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
            Top 4 Facturación
          </p>
          <button
            type="button"
            onClick={() => setModalTop4VerMasOpen(true)}
            className="text-[9px] font-black uppercase tracking-wider text-blue-600 hover:text-blue-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2 py-0.5 rounded-lg transition cursor-pointer flex items-center gap-0.5 shadow-2xs"
          >
            Ver más <ChevronRight size={11} />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {top4Barberos.map((b, idx) => {
            const estilosPuesto = [
              'bg-emerald-100/90 border-emerald-400 text-emerald-950',
              'bg-green-50/90 border-green-300 text-green-900',
              'bg-sky-100/90 border-sky-300 text-sky-950',
              'bg-amber-100/90 border-amber-300 text-amber-950'
            ];
            return (
              <div
                key={b.id}
                className={`backdrop-blur-xl border rounded-xl px-2 py-1.5 shadow-2xs flex items-center gap-1 min-w-0 ${
                  estilosPuesto[idx] || 'bg-white/85 border-white text-slate-800'
                }`}
              >
                <span className="text-[11px] shrink-0">{idx === 0 ? '🏆' : '🏅'}</span>
                <span className="text-[9px] font-extrabold truncate">{b.nombre}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Ver más del Ranking Quincenal con estilos Visarka */}
      {modalTop4VerMasOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white/95 backdrop-blur-xl border border-sky-200 rounded-3xl shadow-2xl overflow-hidden text-slate-900 flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-sky-100 bg-gradient-to-r from-sky-50 via-blue-50/80 to-indigo-50/60 flex items-center justify-between">
              <div>
                <span className="text-[9px] font-black uppercase tracking-widest text-blue-600 flex items-center gap-1">
                  <Scissors size={11} /> VISARKA • QUINCENA ACTUAL
                </span>
                <h3 className="text-sm font-black text-blue-950 uppercase">
                  Facturación por Profesional
                </h3>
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
                  <div
                    key={prof.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-50/80 to-white border border-sky-200/80 shadow-2xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white text-[10px] font-black flex items-center justify-center shrink-0 shadow-xs">
                        #{idx + 1}
                      </span>
                      <span className="text-xs font-extrabold text-blue-950 truncate">
                        {prof.nombre}
                      </span>
                    </div>
                     
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-xs font-bold text-slate-400">
                  No hay profesionales con movimientos en la quincena actual.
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
        <div className="bg-white/80 backdrop-blur-xl border border-white rounded-3xl overflow-hidden shadow-xl text-slate-800 relative z-10">
          <div className="p-4 border-b border-sky-100 flex justify-between items-center bg-gradient-to-r from-sky-50/80 to-blue-50/80">
            <h3 className="text-xs font-black text-blue-950 uppercase flex items-center gap-2">
              <Calendar size={15} className="text-blue-600" /> Historial de Servicios Manuales
            </h3>
            <span className="text-[10px] bg-blue-100 text-blue-950 px-3 py-1 rounded-full font-black border border-blue-200 shadow-2xs">
              {serviciosFiltrados.length} servicios registrados
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
            {loading ? (
              <div className="py-8 text-center text-blue-500 text-xs font-bold animate-pulse">Cargando datos...</div>
            ) : serviciosFiltrados && serviciosFiltrados.length > 0 ? (
              [...serviciosFiltrados]
                .sort((a, b) => {
                  const fechaA = new Date(`${a.fecha || '1970-01-01'}T${a.hora || '00:00'}`);
                  const fechaB = new Date(`${b.fecha || '1970-01-01'}T${b.hora || '00:00'}`);
                  return fechaB - fechaA;
                })
                .map((srv, index) => {
                  const esDomicilio = Boolean(srv.esDomicilio);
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
                      className={`p-3.5 flex items-center justify-between transition-colors group ${
                        esDomicilio
                          ? 'bg-slate-800 text-white border-l-4 border-l-slate-500 hover:bg-slate-700/90'
                          : esPendiente 
                            ? 'bg-amber-50/60 border-l-4 border-l-amber-400' 
                            : esConfirmado
                              ? 'bg-emerald-50/70 border-l-4 border-l-emerald-500'
                              : esPagado
                                ? 'bg-sky-50/60 border-l-4 border-l-sky-500'
                                : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-2xl flex-shrink-0 border shadow-xs ${
                          esDomicilio
                            ? 'bg-slate-700 text-slate-100 border-slate-600'
                            : esPendiente
                              ? 'bg-amber-100 text-amber-700 border-amber-300'
                              : esConfirmado
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                : 'bg-sky-100 text-sky-700 border-sky-300'
                        }`}>
                          {esDomicilio ? <Home size={16} /> : <Calendar size={16} />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className={`text-xs font-extrabold ${esDomicilio ? 'text-white' : 'text-slate-900'}`}>
                              {srv.clienteNombre || srv.cliente || 'General'}
                            </p>
                            
                            {esDomicilio ? (
                              <span className="bg-slate-600 text-slate-100 text-[8px] font-black px-2 py-0.5 rounded-full uppercase shadow-2xs">
                                Domicilio • {estadoActual || 'activo'}
                              </span>
                            ) : esPendiente ? (
                              <span className="bg-amber-500 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase shadow-2xs">
                                Pendiente 🟡
                              </span>
                            ) : esConfirmado ? (
                              <span className="bg-emerald-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase shadow-2xs">
                                Confirmado 🟢
                              </span>
                            ) : (
                              <span className="bg-blue-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase shadow-2xs">
                                Pagado 🔵
                              </span>
                            )}
                          </div>

                          <p className={`text-[10px] font-medium mt-0.5 ${esDomicilio ? 'text-slate-300' : 'text-slate-600'}`}>
                            Servicio: <span className={`font-bold ${esDomicilio ? 'text-slate-100' : esPendiente ? 'text-amber-800' : esConfirmado ? 'text-emerald-800' : 'text-blue-800'}`}>
                              {srv.servicio || 'Servicio sin nombre'}
                            </span>
                          </p>

                          <p className={`text-[10px] font-mono mt-0.5 ${esDomicilio ? 'text-slate-400' : 'text-slate-400'}`}>
                            {srv.fecha || 'Fecha N/A'} • {srv.hora || 'Hora N/A'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right flex-shrink-0">
                          <p className={`text-xs font-black ${esDomicilio ? 'text-white' : esPendiente ? 'text-amber-600' : esConfirmado ? 'text-emerald-700' : 'text-blue-700'}`}>
                            {(esPendiente || domicilioNoFinalizado) ? '$0 COP' : `+${gananciaServicio.toLocaleString()} COP`}
                          </p>
                          <p className={`text-[10px] font-medium ${esDomicilio ? 'text-slate-300' : 'text-slate-400'}`}>
                            Cobrado: ${totalServicio.toLocaleString()}
                          </p>
                        </div>

                        {!esDomicilio && (
                          <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3">
                            <button 
                              onClick={() => abrirModalEditar(srv)}
                              title="Editar servicio"
                              className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 transition-colors border border-sky-200 cursor-pointer shadow-2xs"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button 
                              onClick={() => {
                                setServicioAEliminar(srv);
                                setModalEliminarOpen(true);
                              }}
                              title="Eliminar servicio"
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors border border-rose-200 cursor-pointer shadow-2xs"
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
              <div className="py-12 text-center text-slate-400 text-xs font-medium">
                No hay servicios manuales registrados en este período.
              </div>
            )}
          </div>

          {modalConfirmarEstadoOpen && servicioAConfirmar && (
            <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 animate-fadeIn">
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
                      Total 100%: ${grupo.totalCaja.toLocaleString()} COP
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
                            ${parsearPrecioCita(cita).toLocaleString()} COP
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
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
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
              <p className="pt-2 border-t border-sky-200"><strong className="text-blue-950">Valor Total (100%):</strong> <span className="text-blue-900 font-black text-sm">${parsearPrecioCita(citaSeleccionadaDetalle).toLocaleString()} COP</span></p>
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
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex justify-center items-center p-3 z-50">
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

      {/* Modal de Registro */}
      {modalAgregarOpen && (
       <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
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
                    <div className="absolute z-50 left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-60 overflow-y-auto p-2 space-y-1.5">
                      {Array.isArray(serviciosFirebase) && serviciosFirebase.length > 0 ? (
                        serviciosFirebase
                          .filter(serv => {
                            const duracion = serv.duracion ? String(serv.duracion).toLowerCase().trim() : '';
                            const esInterno = duracion === 'interno';
                            const idDelBarberoActual = auth.currentUser?.uid; 
                            const esDelBarbero = String(serv.barberoId || serv.barberId || serv.barberoid) === String(idDelBarberoActual);
                            return esInterno && esDelBarbero;
                          })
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
                                }}
                                style={{ backgroundColor: `${colorServicio}15`, borderColor: `${colorServicio}40` }}
                                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer active:scale-[0.98] transition-all group shadow-2xs"
                              >
                                <span className="font-bold text-slate-800 text-xs">
                                  {serv.nombre || serv.servicio}
                                </span>
                                <span className="font-extrabold text-xs px-2.5 py-1 rounded-lg text-white shadow-xs" style={{ backgroundColor: colorServicio }}>
                                  ${serv.precio || serv.total}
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
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Total (COP)</label>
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
                  value={`$${gananciaCalculadaEnVivo.toLocaleString(undefined, { maximumFractionDigits: 0 })} COP`}
                  className="w-full bg-blue-50 border border-blue-200 rounded-2xl px-3 py-2 text-[16px] text-blue-900 font-black shadow-inner cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Fecha</label>
                  <input
                    type="date"
                    value={nuevoServicio.fecha || hoyStr}
                    onChange={(e) => setNuevoServicio({ ...nuevoServicio, fecha: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Hora</label>
                  <input
                    type="time"
                    value={nuevoServicio.hora}
                    onChange={(e) => setNuevoServicio({ ...nuevoServicio, hora: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 text-[16px] text-slate-800 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                </div>
              </div>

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
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex justify-center items-center p-3 z-50">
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
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Total (COP)</label>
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
                  value={`$${gananciaEditCalculadaEnVivo.toLocaleString(undefined, { maximumFractionDigits: 0 })} COP`}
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
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[9999] flex flex-col justify-end animate-in fade-in duration-200">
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
                  <label className="block font-bold text-slate-600 mb-1 uppercase text-[10px]">Precio (COP)</label>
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
       <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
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
                  placeholder="Monto COP" 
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
       <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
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
                  placeholder="Monto COP" 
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