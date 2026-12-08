import { createPortal } from 'react-dom';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Radar, Route, Wallet, UserRound, Power, MapPin, Store, Navigation, Phone, MessageCircle, PackageCheck, KeyRound, Camera,
  Check, X, Bike, Star, Volume2, Clock3, Banknote, Layers, ExternalLink, Undo2, BellRing, ShieldCheck,
} from 'lucide-react';
import MarcoPanel from './MarcoPanel';
import MapaMx from './MapaMx';
import { BotonMx, Hoja, Vacio, Kpi, Aviso, Avatar, claseCampo, Campo } from './ui';
import {
  TAMANOS, EN_RUTA, cop, distanciaKm, radioOferta, compatiblesEnRuta, ordenarParadas, linkRutaGoogle, linkPuntoGoogle,
  ms, esHoy, horaCorta, fechaCorta, linkWhatsApp, comprimirImagen, minutosEstimados, VEHICULOS,
} from './mx';
import {
  useConsulta, useTarifas, qOfertas, qPedidosDomi, aceptarPedidos, avanzarPedido, liberarPedido, actualizarDomi, posicionEnPedido, leerPrivado,
} from './datosMx';
import { desbloquearAudio, iniciarAlarma, detenerAlarma, sonarExito, parpadearTitulo, detenerTitulo } from './sonidos';

const SEGUNDOS_OFERTA = 40;

// Agrupa las ofertas por ruta (loteId) para mostrarlas como una sola.
function agrupar(ofertas) {
  const g = new Map();
  for (const p of ofertas) {
    const k = p.loteId || p.id;
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(p);
  }
  return [...g.entries()].map(([id, pedidos]) => ({ id, pedidos, aprobado: Math.min(...pedidos.map((p) => ms(p.aprobadoEn) || Date.now())) }));
}

function TarjetaOferta({ grupo, pos, enRuta, onAceptar, onRechazar, aceptando, grande = false }) {
  const { pedidos } = grupo;
  const p0 = pedidos[0];
  const ganancia = pedidos.reduce((a, p) => a + (p.ganancia || 0), 0);
  const km = pedidos.reduce((a, p) => a + (p.distanciaKm || 0), 0);
  const aTienda = distanciaKm(pos, p0.origen);
  const recaudo = pedidos.reduce((a, p) => a + (p.recaudo || 0), 0);
  const puntos = [
    pos ? { ...pos, tipo: 'yo', id: 'yo' } : null,
    { ...p0.origen, tipo: 'tienda', id: 't' },
    ...pedidos.map((p, i) => ({ ...p.destino, tipo: 'destino', id: p.id, numero: pedidos.length > 1 ? i + 1 : null })),
  ].filter(Boolean);
  return (
    <article className={`bg-white rounded-3xl overflow-hidden ring-1 ${enRuta ? 'ring-2 ring-violet-400' : 'ring-slate-200/70'} shadow-lg mx-entrar`}>
      {grande && <MapaMx puntos={puntos} ruta={[pos, p0.origen, ...pedidos.map((p) => p.destino)].filter(Boolean)} className="h-44 rounded-none" />}
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap gap-1.5">
              {pedidos.length > 1 && <span className="text-[10px] font-black bg-violet-600 text-white px-2 py-1 rounded-full flex items-center gap-1"><Layers size={11} /> Ruta de {pedidos.length} pedidos</span>}
              {enRuta && <span className="text-[10px] font-black bg-violet-100 text-violet-700 px-2 py-1 rounded-full">En tu ruta</span>}
              {recaudo > 0 && <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full">Cobrar {cop(recaudo)}</span>}
            </div>
            <p className="text-3xl font-black mt-1.5 tabular-nums">{cop(ganancia)}</p>
            <p className="text-xs text-slate-500">Ganas por {pedidos.length > 1 ? 'esta ruta' : 'este pedido'} · {km.toFixed(1)} km · ~{minutosEstimados(km / pedidos.length) + (pedidos.length - 1) * 8} min</p>
          </div>
          <span className="text-3xl">{TAMANOS[p0.tamano]?.icono}</span>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex gap-2.5"><span className="w-7 h-7 rounded-lg bg-slate-950 text-white flex items-center justify-center shrink-0"><Store size={14} /></span>
            <div className="min-w-0"><p className="font-extrabold truncate">{p0.tiendaNombre}</p><p className="text-xs text-slate-500">{p0.tiendaZona}{aTienda != null ? ` · a ${aTienda.toFixed(1)} km de ti` : ''}</p></div></div>
          {pedidos.map((p, i) => (
            <div key={p.id} className="flex gap-2.5"><span className="w-7 h-7 rounded-lg bg-mx text-white flex items-center justify-center shrink-0 text-xs font-black">{pedidos.length > 1 ? i + 1 : <MapPin size={14} />}</span>
              <div className="min-w-0"><p className="font-extrabold truncate">{p.destinoBarrio ? `${p.destinoBarrio}, ` : ''}{p.destinoZona}</p><p className="text-xs text-slate-500">{TAMANOS[p.tamano]?.txt} · {(p.distanciaKm || 0).toFixed(1)} km</p></div></div>
          ))}
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2 pt-1">
          <BotonMx variante="claro" onClick={onRechazar} aria-label="Rechazar" className="px-4"><X size={18} /></BotonMx>
          <BotonMx variante="exito" cargando={aceptando} onClick={onAceptar} className="py-3.5 text-base"><Check size={18} /> Aceptar</BotonMx>
        </div>
      </div>
    </article>
  );
}

function ModalEntrega({ pedido, abierto, onCerrar, onEntregado }) {
  const [modo, setModo] = useState('codigo');
  const [codigo, setCodigo] = useState('');
  const [foto, setFoto] = useState('');
  const [recibio, setRecibio] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  useEffect(() => { if (abierto) { setModo('codigo'); setCodigo(''); setFoto(''); setRecibio(''); setError(''); } }, [abierto]);
  if (!pedido) return null;
  const confirmar = async () => {
    setError('');
    if (modo === 'codigo' && codigo.length !== 4) return setError('El código tiene 4 dígitos.');
    if (modo === 'foto' && (!foto || recibio.trim().length < 2)) return setError('Toma la foto y escribe quién recibió.');
    setCargando(true);
    try {
      await avanzarPedido(pedido.id, 'entregado', modo === 'codigo'
        ? { codigoIngresado: codigo, prueba: { tipo: 'codigo', recibio: recibio.trim() } }
        : { prueba: { tipo: 'foto', foto, recibio: recibio.trim() } });
      onEntregado();
    } catch (e) {
      console.error(e);
      setError(modo === 'codigo' ? 'Código incorrecto. Pídeselo de nuevo al cliente.' : 'No pudimos guardar la entrega. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };
  return (
    <Hoja abierta={abierto} onCerrar={onCerrar} titulo="Confirmar entrega" subtitulo={`Pedido ${pedido.guia}`}
      pie={<BotonMx variante="exito" className="w-full py-3.5" cargando={cargando} onClick={confirmar}><PackageCheck size={17} /> Confirmar entrega</BotonMx>}>
      <div className="space-y-4">
        {pedido.recaudo > 0 && <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 flex items-center gap-3"><Banknote className="text-emerald-600" /><p className="text-sm"><b>Cobra {cop(pedido.recaudo)}</b> al cliente antes de entregar.</p></div>}
        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
          {[['codigo', 'Con código', KeyRound], ['foto', 'Con foto', Camera]].map(([k, v, I]) => (
            <button key={k} type="button" onClick={() => setModo(k)} className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-extrabold transition cursor-pointer ${modo === k ? 'bg-white shadow text-slate-950' : 'text-slate-500'}`}><I size={15} /> {v}</button>
          ))}
        </div>
        {modo === 'codigo' ? (
          <Campo etiqueta="Código que te da el cliente" ayuda="Son 4 dígitos que la tienda le envió al cliente.">
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className={`${claseCampo} text-center text-3xl font-black tracking-[0.5em] py-4`} placeholder="••••" />
          </Campo>
        ) : (
          <label className="block rounded-2xl ring-1 ring-slate-200 bg-slate-50 aspect-video overflow-hidden relative cursor-pointer">
            {foto ? <img src={foto} alt="Evidencia" className="w-full h-full object-cover" /> : <span className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 text-sm font-bold gap-2"><Camera size={28} /> Toma la foto del paquete entregado</span>}
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFoto(await comprimirImagen(f, { max: 900, calidad: 0.65, maxBytes: 200000 })); }} />
          </label>
        )}
        <Campo etiqueta={modo === 'foto' ? '¿Quién recibió?' : '¿Quién recibió? (opcional)'}><input value={recibio} onChange={(e) => setRecibio(e.target.value)} placeholder="Nombre o portería" className={claseCampo} /></Campo>
        {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
      </div>
    </Hoja>
  );
}

function Parada({ parada, n, onAccion, cargando, onEntregar, onLiberar }) {
  const { tipo, pedido: p } = parada;
  const [cliente, setCliente] = useState(null);
  useEffect(() => { if (tipo === 'entregar') leerPrivado(p.id, 'cliente').then(setCliente).catch(() => {}); }, [tipo, p.id]);
  const recoger = tipo === 'recoger';
  return (
    <div className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${recoger ? 'bg-slate-950 text-white' : 'bg-mx text-white'}`}>{n}</span>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">{recoger ? `Recoger${parada.ids.length > 1 ? ` · ${parada.ids.length} paquetes` : ''}` : 'Entregar'}</p>
          {recoger ? (
            <>
              <p className="font-extrabold">{p.tiendaNombre}</p>
              <p className="text-sm text-slate-600">{p.tiendaDireccion} · {p.tiendaZona}</p>
              {p.tiendaIndicaciones && <p className="text-xs text-slate-500">“{p.tiendaIndicaciones}”</p>}
            </>
          ) : (
            <>
              <p className="font-extrabold">{cliente?.nombre || 'Cliente'}</p>
              <p className="text-sm text-slate-600">{cliente?.direccion || ''}{p.destinoBarrio ? ` · ${p.destinoBarrio}` : ''}, {p.destinoZona}</p>
              {cliente?.indicaciones && <p className="text-xs text-slate-500">“{cliente.indicaciones}”</p>}
              <p className="text-xs text-slate-500 mt-0.5">{TAMANOS[p.tamano]?.icono} {TAMANOS[p.tamano]?.txt}{p.descripcion ? ` · ${p.descripcion}` : ''} · Guía {p.guia}</p>
              {p.recaudo > 0 && <p className="text-xs font-black text-emerald-700 mt-1">Cobrar {cop(p.recaudo)}</p>}
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <a href={linkPuntoGoogle(recoger ? p.origen : p.destino)} target="_blank" rel="noreferrer" className="vk-presion flex-1 min-w-[7rem] bg-slate-100 text-slate-800 text-xs font-extrabold py-2.5 rounded-xl flex items-center justify-center gap-1.5"><Navigation size={14} /> Navegar</a>
        {(recoger ? p.tiendaTelefono : cliente?.telefono) && (
          <>
            <a href={`tel:${recoger ? p.tiendaTelefono : cliente.telefono}`} aria-label="Llamar" className="vk-presion w-11 bg-slate-100 text-slate-800 rounded-xl flex items-center justify-center"><Phone size={15} /></a>
            <a href={linkWhatsApp(recoger ? p.tiendaTelefono : cliente.telefono, recoger ? `Hola, soy el domiciliario de VISARKA para el pedido ${p.guia}.` : `Hola, soy tu domiciliario de VISARKA. Voy con tu pedido de ${p.tiendaNombre}.`)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="vk-presion w-11 bg-emerald-500 text-white rounded-xl flex items-center justify-center"><MessageCircle size={15} /></a>
          </>
        )}
      </div>
      <div className="mt-2.5">
        {recoger && p.estado === 'asignado' && <BotonMx className="w-full py-3.5" cargando={cargando} onClick={() => onAccion(parada.ids, 'en_tienda')}><Store size={16} /> Llegué a la tienda</BotonMx>}
        {recoger && p.estado === 'en_tienda' && <BotonMx variante="oscuro" className="w-full py-3.5" cargando={cargando} onClick={() => onAccion(parada.ids, 'recogido')}><PackageCheck size={16} /> Recogí {parada.ids.length > 1 ? `los ${parada.ids.length} paquetes` : 'el paquete'}</BotonMx>}
        {!recoger && p.estado === 'recogido' && <BotonMx variante="exito" className="w-full py-3.5" onClick={() => onEntregar(p)}><Check size={16} /> Entregar pedido</BotonMx>}
        {!recoger && p.estado !== 'recogido' && <p className="text-xs text-slate-400 text-center font-semibold py-1">Primero recoge el paquete en la tienda</p>}
        {recoger && p.estado === 'asignado' && <button type="button" onClick={() => onLiberar(parada.ids)} className="w-full mt-2 text-xs font-bold text-slate-400 hover:text-rose-600 flex items-center justify-center gap-1 cursor-pointer"><Undo2 size={13} /> No puedo llevarlo, liberar</button>}
      </div>
    </div>
  );
}

export default function PanelDomiciliario({ usuario, domi, selector }) {
  const uid = usuario.uid;
  const [pestana, setPestana] = useState('ofertas');
  const [aviso, setAviso] = useState(null);
  const [pos, setPos] = useState(domi.pos || null);
  const [errorGps, setErrorGps] = useState('');
  const [ignorados, setIgnorados] = useState({});
  const [aceptando, setAceptando] = useState('');
  const [accionando, setAccionando] = useState(false);
  const [entregar, setEntregar] = useState(null);
  const [ahora, setAhora] = useState(Date.now());
  const tarifas = useTarifas();
  const enLinea = !!domi.enLinea;

  const [mios] = useConsulta(() => qPedidosDomi(uid), [uid]);
  const [ofertasCrudas] = useConsulta(() => (enLinea ? qOfertas() : null), [enLinea]);

  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 5000); return () => clearInterval(t); }, []);

  // ── Ubicación en vivo mientras está conectado ──
  const ultimo = useRef({ t: 0, p: null });
  const activosRef = useRef([]);
  useEffect(() => {
    if (!enLinea || !navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition((g) => {
      const p = { lat: Number(g.coords.latitude.toFixed(6)), lng: Number(g.coords.longitude.toFixed(6)), t: Date.now() };
      setPos(p);
      setErrorGps('');
      const movio = !ultimo.current.p || (distanciaKm(ultimo.current.p, p) || 0) > 0.08;
      if (movio || Date.now() - ultimo.current.t > 45000) {
        ultimo.current = { t: Date.now(), p };
        actualizarDomi(uid, { pos: p }).catch(() => {});
        activosRef.current.forEach((x) => posicionEnPedido(x.id, p).catch(() => {}));
      }
    }, () => setErrorGps('Activa la ubicación para recibir pedidos cerca de ti.'), { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
    let bloqueo = null;
    navigator.wakeLock?.request('screen').then((b) => { bloqueo = b; }).catch(() => {});
    return () => { navigator.geolocation.clearWatch(id); bloqueo?.release?.().catch(() => {}); };
  }, [enLinea, uid]);

  const misPedidos = useMemo(() => mios || [], [mios]);
  const activos = useMemo(() => misPedidos.filter((p) => EN_RUTA.includes(p.estado)), [misPedidos]);
  useEffect(() => { activosRef.current = activos; }, [activos]);

  // ── Ofertas visibles para este domiciliario ──
  const ofertas = useMemo(() => {
    if (!enLinea || !ofertasCrudas) return [];
    if (activos.length >= (tarifas.maxLote || 3) || activos.some((p) => p.tamano === 'grande')) return [];
    return agrupar(ofertasCrudas.filter((p) => !p.domiciliarioId))
      .filter((g) => !ignorados[g.id])
      .map((g) => {
        const enRuta = activos.length > 0;
        if (enRuta) {
          const ok = activos.length + g.pedidos.length <= (tarifas.maxLote || 3) && g.pedidos.every((p) => activos.some((a) => compatiblesEnRuta(a, p, tarifas)));
          return ok ? { ...g, enRuta: true } : null;
        }
        const radio = radioOferta(g.aprobado, ahora);
        const d = distanciaKm(pos, g.pedidos[0].origen);
        if (radio === Infinity || (d != null && d <= radio)) return { ...g, enRuta: false, d };
        return null;
      })
      .filter(Boolean)
      .sort((a, b) => (a.d ?? 99) - (b.d ?? 99));
  }, [enLinea, ofertasCrudas, activos, ignorados, pos, ahora, tarifas]);

  // ── Alarma: suena fuerte mientras haya ofertas sin responder ──
  const vistas = useRef(new Set());
  const [sonando, setSonando] = useState(false);
  const nuevas = ofertas.filter((g) => !vistas.current.has(g.id));
  useEffect(() => {
    if (!nuevas.length) return;
    nuevas.forEach((g) => vistas.current.add(g.id));
    setSonando(true);
  }, [nuevas]);
  useEffect(() => {
    if (sonando && ofertas.length) {
      iniciarAlarma();
      parpadearTitulo('🔔 ¡NUEVO PEDIDO!');
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('VISARKA Mensajería Express', { body: '¡Tienes un pedido nuevo para aceptar!', tag: 'mx-oferta', requireInteraction: true }); } catch { /* sin notificación */ }
      }
    } else {
      detenerAlarma();
      detenerTitulo();
      if (!ofertas.length && sonando) setSonando(false);
    }
  }, [sonando, ofertas.length]);
  useEffect(() => () => { detenerAlarma(); detenerTitulo(); }, []);

  // Cada oferta espera la respuesta un tiempo; después se deja pasar.
  const [inicioOferta, setInicioOferta] = useState({});
  useEffect(() => {
    setInicioOferta((prev) => {
      const n = { ...prev };
      ofertas.forEach((g) => { if (!n[g.id]) n[g.id] = Date.now(); });
      return n;
    });
  }, [ofertas]);
  const vencidas = ofertas.filter((g) => inicioOferta[g.id] && ahora - inicioOferta[g.id] > SEGUNDOS_OFERTA * 1000);
  useEffect(() => {
    if (vencidas.length) setIgnorados((x) => ({ ...x, ...Object.fromEntries(vencidas.map((g) => [g.id, Date.now()])) }));
  }, [vencidas]);

  const conectar = async () => {
    desbloquearAudio();
    if (!enLinea) {
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      if (!navigator.geolocation) setErrorGps('Tu dispositivo no comparte ubicación.');
    }
    try {
      await actualizarDomi(uid, { enLinea: !enLinea, ...(enLinea ? {} : { conectadoEn: Date.now() }) });
      setAviso({ texto: enLinea ? 'Te desconectaste' : 'Estás conectado. Te avisaremos con sonido.', tipo: enLinea ? 'info' : 'ok' });
    } catch {
      setAviso({ texto: 'No pudimos cambiar tu estado', tipo: 'error' });
    }
  };

  const aceptar = async (g) => {
    setAceptando(g.id);
    detenerAlarma();
    try {
      await aceptarPedidos(g.pedidos.map((p) => p.id), uid, domi);
      sonarExito();
      setSonando(false);
      setAviso({ texto: g.pedidos.length > 1 ? `¡Ruta de ${g.pedidos.length} pedidos aceptada!` : '¡Pedido aceptado! Ve a la tienda.', tipo: 'ok' });
      setPestana('ruta');
    } catch {
      setAviso({ texto: 'Otro domiciliario tomó este pedido primero.', tipo: 'error' });
    } finally {
      setAceptando('');
    }
  };
  const rechazar = (g) => setIgnorados((x) => ({ ...x, [g.id]: Date.now() }));

  const accion = useCallback(async (ids, estado) => {
    setAccionando(true);
    try { await Promise.all(ids.map((id) => avanzarPedido(id, estado))); sonarExito(); } catch { setAviso({ texto: 'No pudimos actualizar el pedido', tipo: 'error' }); } finally { setAccionando(false); }
  }, []);
  const liberar = async (ids) => {
    if (!window.confirm('¿Liberar este pedido? Volverá a ofrecerse a otros domiciliarios.')) return;
    try { await Promise.all(ids.map((id) => liberarPedido(id))); setAviso({ texto: 'Pedido liberado', tipo: 'info' }); } catch { setAviso({ texto: 'No se pudo liberar', tipo: 'error' }); }
  };

  const paradas = useMemo(() => ordenarParadas(activos, pos), [activos, pos]);
  const entregados = misPedidos.filter((p) => p.estado === 'entregado');
  const hoy = entregados.filter((p) => esHoy(p.entregadoEn || p.creadoEn));
  const semana = entregados.filter((p) => Date.now() - ms(p.entregadoEn || p.creadoEn) < 7 * 86400000);
  const suma = (l, k = 'ganancia') => l.reduce((a, p) => a + (p[k] || 0), 0);
  const calif = entregados.filter((p) => p.calificacion);
  const promedio = calif.length ? (calif.reduce((a, p) => a + p.calificacion, 0) / calif.length).toFixed(1) : '—';
  const ofertaTop = sonando ? ofertas[0] : null;

  const pestanas = [
    { id: 'ofertas', txt: 'Pedidos', Icono: Radar, insignia: ofertas.length },
    { id: 'ruta', txt: 'Mi ruta', Icono: Route, insignia: activos.length },
    { id: 'ganancias', txt: 'Ganancias', Icono: Wallet },
    { id: 'perfil', txt: 'Perfil', Icono: UserRound },
  ];

  const botonConexion = (
    <button type="button" onClick={conectar} aria-pressed={enLinea} className={`vk-presion flex items-center gap-2 pl-2 pr-3.5 py-2 rounded-full text-xs font-extrabold cursor-pointer transition ${enLinea ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'bg-slate-950 text-white'}`}>
      <span className={`w-6 h-6 rounded-full flex items-center justify-center ${enLinea ? 'bg-white/25' : 'bg-white/15'}`}><Power size={13} /></span>
      {enLinea ? 'Conectado' : 'Conectarme'}
    </button>
  );

  return (
    <MarcoPanel titulo={`Hola, ${domi.nombre?.split(' ')[0] || ''}`} subtitulo={enLinea ? (pos ? 'Recibiendo pedidos cerca de ti' : 'Buscando tu ubicación…') : 'Desconectado'}
      pestanas={pestanas} actual={pestana} onPestana={setPestana} rolTxt="Domiciliario" nombre={domi.nombre} acciones={<>{selector}{botonConexion}</>}>

      {pestana === 'ofertas' && (
        <div className="space-y-4">
          <section className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 text-white ${enLinea ? 'bg-mx-noche' : 'bg-slate-800'}`}>
            <div className="absolute inset-0 mx-rejilla opacity-50" />
            <div className="relative flex items-center gap-4">
              <div className="relative w-24 h-24 shrink-0">
                {enLinea && <>
                  <span className="absolute inset-0 rounded-full bg-orange-500/25 vk-radar-onda" />
                  <span className="absolute inset-0 rounded-full bg-orange-500/20 vk-radar-onda" style={{ animationDelay: '1.3s' }} />
                  <span className="absolute inset-0 rounded-full vk-radar-barrido" style={{ background: 'conic-gradient(from 0deg, rgba(255,122,24,0.55), transparent 35%)' }} />
                </>}
                <span className={`absolute inset-6 rounded-full flex items-center justify-center ${enLinea ? 'bg-mx' : 'bg-white/10'}`}><Bike size={24} /></span>
              </div>
              <div className="flex-1">
                <p className="text-xl font-black">{enLinea ? (ofertas.length ? `${ofertas.length} pedido${ofertas.length > 1 ? 's' : ''} para ti` : 'Buscando pedidos cerca…') : 'Estás desconectado'}</p>
                <p className="text-sm text-white/65 mt-0.5">{enLinea ? (activos.length ? `Llevas ${activos.length} de ${tarifas.maxLote || 3}. Solo verás pedidos que van en tu ruta.` : 'Mantén esta pantalla abierta: sonará fuerte cuando llegue un pedido.') : 'Conéctate para empezar a recibir pedidos.'}</p>
                {!enLinea && <BotonMx onClick={conectar} className="mt-3"><Power size={16} /> Conectarme</BotonMx>}
                {enLinea && <button type="button" onClick={() => { desbloquearAudio(); sonarExito(); }} className="mt-2 text-[11px] font-bold text-white/60 hover:text-white flex items-center gap-1 cursor-pointer"><Volume2 size={13} /> Probar sonido</button>}
              </div>
            </div>
            {errorGps && <p className="relative mt-3 text-xs font-bold bg-amber-400/20 text-amber-100 rounded-xl px-3 py-2">{errorGps}</p>}
          </section>

          {enLinea && (ofertas.length ? (
            <div className="grid md:grid-cols-2 gap-3">
              {ofertas.map((g) => {
                const restante = Math.max(0, SEGUNDOS_OFERTA - Math.round((ahora - (inicioOferta[g.id] || ahora)) / 1000));
                return (
                  <div key={g.id} className="relative">
                    <div className="absolute -top-2 right-3 z-10 text-[10px] font-black bg-slate-950 text-white px-2 py-1 rounded-full flex items-center gap-1"><Clock3 size={11} /> {restante}s</div>
                    <TarjetaOferta grupo={g} pos={pos} enRuta={g.enRuta} aceptando={aceptando === g.id} onAceptar={() => aceptar(g)} onRechazar={() => rechazar(g)} grande />
                  </div>
                );
              })}
            </div>
          ) : (
            <Vacio icono={Radar} titulo="Aún no hay pedidos cerca" texto="Los pedidos aparecen primero a los domiciliarios más cercanos a la tienda. Quédate en zonas con comercio." />
          ))}
        </div>
      )}

      {pestana === 'ruta' && (
        activos.length ? (
          <div className="grid lg:grid-cols-[1.1fr_1fr] gap-4 items-start">
            <div className="lg:sticky lg:top-20 space-y-3">
              <MapaMx puntos={[pos ? { ...pos, tipo: 'yo', id: 'yo', etiqueta: 'Tú' } : null, ...paradas.map((s, i) => ({ ...s.punto, tipo: s.tipo === 'recoger' ? 'tienda' : 'destino', id: `${s.tipo}-${s.pedido.id}`, numero: i + 1 }))].filter(Boolean)}
                ruta={[pos, ...paradas.map((s) => s.punto)].filter(Boolean)} className="h-64 sm:h-80" />
              <div className="grid grid-cols-3 gap-2">
                <Kpi icono={Layers} etiqueta="Pedidos" valor={activos.length} />
                <Kpi icono={Wallet} etiqueta="Ganas" valor={cop(suma(activos))} tono="verde" />
                <Kpi icono={Banknote} etiqueta="Cobrar" valor={cop(suma(activos, 'recaudo'))} tono="azul" />
              </div>
              <a href={linkRutaGoogle(paradas, pos)} target="_blank" rel="noreferrer" className="vk-presion w-full bg-slate-950 text-white font-extrabold text-sm py-3.5 rounded-xl flex items-center justify-center gap-2"><Navigation size={16} /> Abrir ruta completa en Google Maps <ExternalLink size={14} /></a>
            </div>
            <div className="space-y-3">
              {paradas.map((s, i) => <Parada key={`${s.tipo}-${s.pedido.id}`} parada={s} n={i + 1} cargando={accionando} onAccion={accion} onEntregar={setEntregar} onLiberar={liberar} />)}
            </div>
          </div>
        ) : <Vacio icono={Route} titulo="No tienes pedidos en curso" texto="Cuando aceptes un pedido verás aquí la ruta con todas las paradas en orden."><BotonMx onClick={() => setPestana('ofertas')}><Radar size={16} /> Ver pedidos</BotonMx></Vacio>
      )}

      {pestana === 'ganancias' && (
        <div className="space-y-4">
          <section className="rounded-3xl bg-mx text-white p-5 sm:p-6 relative overflow-hidden">
            <div className="absolute inset-0 mx-rejilla opacity-40" />
            <p className="relative text-xs font-black tracking-widest uppercase text-white/80">Ganancias de hoy</p>
            <p className="relative text-4xl sm:text-5xl font-black mt-1 tabular-nums">{cop(suma(hoy))}</p>
            <p className="relative text-sm text-white/85 mt-1">{hoy.length} entrega{hoy.length === 1 ? '' : 's'} · Efectivo cobrado: {cop(suma(hoy, 'recaudo'))}</p>
          </section>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi icono={Wallet} etiqueta="Últimos 7 días" valor={cop(suma(semana))} tono="verde" detalle={`${semana.length} entregas`} />
            <Kpi icono={PackageCheck} etiqueta="Total entregas" valor={entregados.length} />
            <Kpi icono={Star} etiqueta="Calificación" valor={promedio} tono="ambar" detalle={`${calif.length} calificaciones`} />
            <Kpi icono={Banknote} etiqueta="Efectivo por entregar" valor={cop(suma(hoy, 'recaudo'))} tono="azul" detalle="A las tiendas" />
          </div>
          <section>
            <h2 className="font-black text-lg mb-2.5">Historial</h2>
            {entregados.length ? (
              <div className="bg-white rounded-3xl ring-1 ring-slate-200/70 divide-y divide-slate-100">
                {entregados.slice(0, 60).map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><PackageCheck size={16} /></span>
                    <div className="flex-1 min-w-0"><p className="text-sm font-extrabold truncate">{p.tiendaNombre} → {p.destinoZona}</p><p className="text-[11px] text-slate-500">{fechaCorta(p.entregadoEn)} · {horaCorta(p.entregadoEn)} · {p.guia}</p></div>
                    <div className="text-right"><p className="font-black text-sm text-emerald-700">+{cop(p.ganancia)}</p>{p.calificacion && <p className="text-[11px] text-amber-600 font-bold">{p.calificacion}★</p>}</div>
                  </div>
                ))}
              </div>
            ) : <Vacio icono={Wallet} titulo="Aún no tienes entregas" texto="Aquí verás lo que ganas por cada pedido." />}
          </section>
        </div>
      )}

      {pestana === 'perfil' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 overflow-hidden">
            <div className="bg-mx-noche text-white p-5 flex items-center gap-4">
              <Avatar foto={domi.foto} nombre={domi.nombre} className="w-16 h-16" redondo="rounded-2xl" />
              <div><p className="text-lg font-black">{domi.nombre}</p><p className="text-xs text-white/60 flex items-center gap-1"><ShieldCheck size={13} className="text-emerald-400" /> Domiciliario verificado</p><p className="text-xs text-amber-300 font-bold mt-0.5">{promedio}★</p></div>
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {[['Celular', domi.telefono], ['Correo', domi.email], ['Documento', `${domi.tipoDoc} ${domi.documento}`], ['Zona base', `${domi.zona}, ${domi.ciudad}`], ['Vehículo', `${VEHICULOS[domi.vehiculo] || ''} ${domi.marca || ''} ${domi.color || ''} ${domi.placa ? `· ${domi.placa}` : ''}`], ...(domi.vehiculo === 'carro' ? [['SOAT vence', domi.soatVence || '—']] : [])].map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3 px-5 py-3"><span className="text-slate-500">{k}</span><span className="font-bold text-right">{v}</span></li>
              ))}
            </ul>
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5 space-y-3">
            <h3 className="font-black flex items-center gap-2"><BellRing size={17} className="text-orange-600" /> Para no perder pedidos</h3>
            <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
              <li>Mantén esta página abierta y la pantalla encendida mientras estés conectado.</li>
              <li>Sube el volumen del teléfono: la alarma suena hasta que respondas.</li>
              <li>Permite la ubicación para recibir pedidos cerca de ti.</li>
              <li>Tienes {SEGUNDOS_OFERTA} segundos para aceptar cada pedido.</li>
              <li>Puedes llevar hasta {tarifas.maxLote || 3} pedidos pequeños o medianos en la misma ruta.</li>
            </ul>
            <BotonMx variante="claro" className="w-full" onClick={() => { desbloquearAudio(); iniciarAlarma(); setTimeout(detenerAlarma, 2500); }}><Volume2 size={16} /> Probar alarma</BotonMx>
          </section>
        </div>
      )}

      {/* Oferta a pantalla completa mientras suena */}
      {ofertaTop && pestana !== 'ofertas' && createPortal(
        <div className="vk-capa fixed inset-0 z-[85] bg-slate-950/80 backdrop-blur flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <p className="text-center text-white font-black text-lg mb-3 flex items-center justify-center gap-2"><BellRing className="mx-sacudir text-orange-400" /> ¡Nuevo pedido!</p>
            <TarjetaOferta grupo={ofertaTop} pos={pos} enRuta={ofertaTop.enRuta} aceptando={aceptando === ofertaTop.id} onAceptar={() => aceptar(ofertaTop)} onRechazar={() => rechazar(ofertaTop)} grande />
          </div>
        </div>,
        document.body,
      )}

      <ModalEntrega pedido={entregar} abierto={!!entregar} onCerrar={() => setEntregar(null)} onEntregado={() => { setEntregar(null); sonarExito(); setAviso({ texto: '¡Entrega confirmada! Buen trabajo.', tipo: 'ok' }); }} />
      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
    </MarcoPanel>
  );
}
