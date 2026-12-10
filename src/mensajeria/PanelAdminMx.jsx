import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, Inbox, Truck, Users, Bell, BellOff, Check, X, Store, Bike, PackageCheck, Wallet, Radar, Clock3,
  Layers, Search, ShieldCheck, ShieldOff, UserCheck, MapPin, Phone, Mail, IdCard, Loader2, Undo2, Ban, Send, Star, CircleDot, ChevronRight, UserPlus, MessageCircle, Copy,
} from 'lucide-react';
import MarcoPanel from './MarcoPanel';
import MapaMx from './MapaMx';
import PedidoDetalle from './PedidoDetalle';
import FinanzasMx from './FinanzasMx';

const MapaVectorial = lazy(() => import('./MapaVectorial'));
import { InsigniaEstado, Kpi, Vacio, BotonMx, Hoja, Aviso, Avatar, Campo, claseCampo } from './ui';
import {
  ACTIVOS, EN_RUTA, TAMANOS, VEHICULOS, TIPOS_DOC, cop, hace, linkWhatsApp, esHoy, ms, distanciaKm, radioOferta, compatiblesEnRuta, fechaCorta, horaCorta, tramosTarifa, TARIFAS_BASE,
} from './mx';
import {
  COL, useConsulta, useTarifas, qPedidosAdmin, qTiendas, qDomis, aprobarPedido, fijarLote, rechazarPedido, cancelarPedidoAdmin,
  asignarDirecto, liberarPedido, cambiarEstadoCuenta, guardarTarifas, leerDocumentos, recalcularReputaciones, qAltas, crearAltaDomi,
} from './datosMx';
import { desbloquearAudio, sonarCampana, audioListo, parpadearTitulo, detenerTitulo } from './sonidos';

const ESTADO_CUENTA = {
  pendiente: { txt: 'Por verificar', cls: 'bg-amber-100 text-amber-800 ring-amber-200' },
  activo: { txt: 'Habilitada', cls: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
  inhabilitado: { txt: 'Inhabilitada', cls: 'bg-rose-100 text-rose-800 ring-rose-200' },
};
const Chip = ({ estado }) => { const e = ESTADO_CUENTA[estado] || ESTADO_CUENTA.pendiente; return <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ring-1 ${e.cls}`}>{e.txt}</span>; };
const enLineaReal = (d) => d.enLinea && d.estado === 'activo';

// Busca una ruta en la que quepa el pedido (pequeño o mediano, misma zona de recogida y entrega).
function buscarRuta(p, buscando, t) {
  if (p.tamano === 'grande') return null;
  const grupos = new Map();
  buscando.filter((x) => !x.domiciliarioId && x.id !== p.id).forEach((x) => {
    const k = x.loteId || x.id;
    grupos.set(k, [...(grupos.get(k) || []), x]);
  });
  for (const [k, g] of grupos) {
    if (g.length < (t.maxLote || 3) && g.every((x) => compatiblesEnRuta(x, p, t))) return { loteId: k, miembros: g };
  }
  return null;
}

function TarjetaAprobar({ p, onAbrir, onAprobar, onRechazar, cargando }) {
  return (
    <article className="bg-white rounded-3xl ring-1 ring-amber-200 shadow-sm overflow-hidden mx-entrar">
      <div className="h-1 bg-amber-100"><div className="h-full bg-amber-400 mx-barra" style={{ animationDuration: '120s' }} /></div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <button type="button" onClick={onAbrir} className="text-left min-w-0 cursor-pointer">
            <p className="text-[11px] font-bold text-slate-400">{p.guia} · {hace(p.creadoEn)}</p>
            <p className="font-black truncate">{p.tiendaNombre}</p>
            <p className="text-xs text-slate-500 truncate">{p.tiendaZona} → {p.destinoBarrio ? `${p.destinoBarrio}, ` : ''}{p.destinoZona}</p>
          </button>
          <div className="text-right shrink-0"><p className="font-black">{cop(p.tarifa)}</p><p className="text-[11px] text-slate-500">{(p.distanciaKm || 0).toFixed(1)} km</p></div>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-1 rounded-lg">{TAMANOS[p.tamano]?.icono} {TAMANOS[p.tamano]?.txt}</span>
          {(p.totalCliente ?? p.recaudo) > 0 && <span className="text-[11px] font-bold bg-sky-50 text-sky-700 px-2 py-1 rounded-lg">Cliente paga {cop(p.totalCliente ?? p.recaudo)}</span>}
          {p.valorDeclarado > 0 && <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-1 rounded-lg">Declarado {cop(p.valorDeclarado)}</span>}
          {!p.destinoExacto && <span className="text-[11px] font-bold bg-amber-50 text-amber-700 px-2 py-1 rounded-lg">Ubicación aproximada</span>}
        </div>
        {p.descripcion && <p className="text-xs text-slate-600 mt-2">“{p.descripcion}”</p>}
        <div className="grid grid-cols-[auto_1fr] gap-2 mt-3">
          <BotonMx variante="claro" onClick={onRechazar} className="text-rose-600"><X size={16} /> Rechazar</BotonMx>
          <BotonMx variante="exito" cargando={cargando} onClick={onAprobar}><Check size={16} /> Aprobar y despachar</BotonMx>
        </div>
      </div>
    </article>
  );
}

function FichaCuenta({ tipo, c, abierta, onCerrar, onEstado, pedidos }) {
  const [docs, setDocs] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    if (!abierta || !c) return;
    setDocs(null);
    setMotivo(c.motivoEstado || '');
    leerDocumentos(c.id, tipo).then((d) => setDocs(d || {})).catch(() => setDocs({}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta, c?.id, tipo]);
  if (!c) return null;
  const esTienda = tipo === 'tienda';
  const propios = pedidos.filter((p) => (esTienda ? p.tiendaId : p.domiciliarioId) === c.id);
  const entregados = propios.filter((p) => p.estado === 'entregado');
  const calif = entregados.filter((p) => p.calificacion);
  const filas = esTienda
    ? [[Store, 'Categoría', `${c.categoria}${c.nit ? ` · NIT ${c.nit}` : ''}`], [MapPin, 'Recogida', `${c.direccion} · ${c.zona}, ${c.ciudad}${c.coordsExactas ? ' (GPS)' : ' (aprox.)'}`], [Phone, 'Teléfono', c.telefono], [Mail, 'Correo', c.email], [IdCard, 'Representante', `${c.representante?.nombre} · ${c.representante?.tipoDoc} ${c.representante?.documento}`]]
    : [[Phone, 'Celular', c.telefono], [Mail, 'Correo', c.email], [IdCard, 'Documento', `${TIPOS_DOC[c.tipoDoc] || c.tipoDoc} ${c.documento}`], [MapPin, 'Zona base', `${c.zona}, ${c.ciudad}`], [Bike, 'Vehículo', `${VEHICULOS[c.vehiculo] || ''} ${c.marca || ''}${c.color ? ` ${c.color}` : ''} · ${c.placa || 'sin placa'}${c.vehiculo === 'carro' ? ` · SOAT ${c.soatVence || '—'} · Lic. ${c.licencia || '—'}` : ''}`]];
  const cambiar = async (estado) => {
    setCargando(true);
    try { await onEstado(c.id, estado, estado === 'inhabilitado' ? motivo : ''); onCerrar(); } finally { setCargando(false); }
  };
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo={esTienda ? c.nombreComercial : c.nombre} subtitulo={`Registrada ${fechaCorta(c.creadoEn)}`} ancho="max-w-2xl"
      pie={(
        <div className="space-y-2">
          {c.estado !== 'inhabilitado' && <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo si la inhabilitas (lo verá el usuario)" aria-label="Motivo" className={`${claseCampo} py-2.5`} />}
          <div className="grid grid-cols-2 gap-2">
            {c.estado !== 'inhabilitado' ? <BotonMx variante="claro" className="text-rose-600" cargando={cargando} onClick={() => cambiar('inhabilitado')}><ShieldOff size={16} /> Inhabilitar</BotonMx> : <span />}
            {c.estado !== 'activo' && <BotonMx variante="exito" cargando={cargando} onClick={() => cambiar('activo')}><ShieldCheck size={16} /> {c.estado === 'pendiente' ? 'Verificar y habilitar' : 'Habilitar de nuevo'}</BotonMx>}
          </div>
        </div>
      )}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar foto={c.foto} nombre={esTienda ? c.nombreComercial : c.nombre} className="w-16 h-16" redondo="rounded-2xl" />
          <div><Chip estado={c.estado} />{!esTienda && <p className="text-xs mt-1 font-bold">{enLineaReal(c) ? <span className="text-emerald-600">● Conectado</span> : <span className="text-slate-400">● Desconectado</span>}</p>}
            <p className="text-xs text-slate-500 mt-1">{entregados.length} entregas · {calif.length ? `${(calif.reduce((a, p) => a + p.calificacion, 0) / calif.length).toFixed(1)}★` : 'sin calificaciones'}</p></div>
        </div>
        <ul className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100 text-sm">
          {filas.map(([I, k, v]) => <li key={k} className="flex items-start gap-3 px-3.5 py-2.5"><I size={15} className="text-orange-600 mt-0.5 shrink-0" /><div className="min-w-0"><p className="text-[11px] font-bold text-slate-500">{k}</p><p className="font-semibold break-words">{v}</p></div></li>)}
        </ul>
        <div>
          <p className="text-xs font-black text-slate-500 mb-2">Documento de identidad</p>
          {docs === null ? <div className="grid grid-cols-2 gap-2"><div className="vk-esqueleto aspect-[1.586]" /><div className="vk-esqueleto aspect-[1.586]" /></div> : (
            <div className="grid grid-cols-2 gap-2">
              {['frente', 'reverso'].map((l) => docs[l]
                ? <a key={l} href={docs[l]} target="_blank" rel="noreferrer" className="block rounded-xl overflow-hidden ring-1 ring-slate-200"><img src={docs[l]} alt={`Documento ${l}`} className="w-full aspect-[1.586] object-cover" /></a>
                : <div key={l} className="rounded-xl bg-slate-50 ring-1 ring-slate-200 aspect-[1.586] flex items-center justify-center text-xs text-slate-400">Sin {l}</div>)}
            </div>
          )}
        </div>
        {!esTienda && c.vehiculo === 'moto' && docs && (
          <div>
            <p className="text-xs font-black text-slate-500 mb-2">Tarjeta de propiedad</p>
            <div className="grid grid-cols-2 gap-2">
              {[['tarjetaFrente', 'frente'], ['tarjetaReverso', 'reverso']].map(([k, l]) => docs[k]
                ? <img key={k} src={docs[k]} alt={`Tarjeta de propiedad, ${l}`} className="w-full aspect-[1.586] object-cover rounded-xl ring-1 ring-slate-200" />
                : <div key={k} className="rounded-xl bg-slate-50 ring-1 ring-slate-200 aspect-[1.586] flex items-center justify-center text-xs text-slate-400">Sin {l}</div>)}
            </div>
          </div>
        )}
        {c.motivoEstado && <p className="text-xs text-rose-700 bg-rose-50 rounded-xl px-3 py-2">Motivo actual: {c.motivoEstado}</p>}
      </div>
    </Hoja>
  );
}

// VISARKA crea la cuenta de un domiciliario: nombre, correo y celular. La contraseña es su
// celular; al iniciar sesión él completa el resto del registro.
function CrearDomiciliario({ abierta, onCerrar, onAviso }) {
  const [f, setF] = useState({ nombre: '', apellido: '', email: '', telefono: '' });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [creada, setCreada] = useState(null);
  useEffect(() => { if (abierta) { setF({ nombre: '', apellido: '', email: '', telefono: '' }); setError(''); setCreada(null); } }, [abierta]);
  const tel = f.telefono.replace(/\D/g, '').replace(/^57(?=\d{10}$)/, '');
  const crear = async () => {
    setError('');
    const nombre = `${f.nombre.trim()} ${f.apellido.trim()}`.trim();
    const email = f.email.trim().toLowerCase();
    if (f.nombre.trim().length < 2 || f.apellido.trim().length < 2) return setError('Escribe el nombre y el apellido.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Escribe un correo válido.');
    if (tel.length !== 10) return setError('Escribe el celular de 10 dígitos.');
    setCargando(true);
    try {
      await crearAltaDomi({ nombre, telefono: tel, email });
      setCreada({ nombre, email, clave: tel });
      onAviso({ texto: `Cuenta creada para ${nombre}`, tipo: 'ok' });
    } catch (e) {
      const c = e?.code || '';
      setError(c === 'auth/email-already-in-use' ? 'Ese correo ya tiene una cuenta en VISARKA.' : c === 'auth/invalid-email' ? 'El correo no es válido.' : 'No pudimos crear la cuenta. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };
  const mensaje = creada ? `Hola ${creada.nombre.split(' ')[0]}, ya tienes tu cuenta de domiciliario en VISARKA.\n\n1. Descarga la app: https://github.com/Yohaldry/VISARKA/releases/download/domiciliarios-apk/VISARKA-Domiciliarios.apk\n2. Ingresa con:\nCorreo: ${creada.email}\nContraseña: ${creada.clave}\n3. Completa tus datos (foto, documento y vehículo).` : '';
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo={creada ? 'Cuenta creada' : 'Crear domiciliario'} subtitulo={creada ? creada.nombre : 'Él completa el resto al iniciar sesión'}
      pie={creada ? <BotonMx variante="claro" className="w-full" onClick={onCerrar}>Listo</BotonMx> : <BotonMx className="w-full py-3.5" cargando={cargando} onClick={crear}><UserPlus size={16} /> Crear cuenta</BotonMx>}>
      {creada ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4 text-sm space-y-1">
            <p><b>Correo:</b> {creada.email}</p>
            <p><b>Contraseña:</b> {creada.clave} <span className="text-slate-500">(su celular)</span></p>
          </div>
          <p className="text-xs text-slate-500">Al iniciar sesión verá el registro con su nombre y celular ya puestos; solo agrega su foto, documento y vehículo. Después aparece aquí en «Por verificar» para habilitarlo.</p>
          <a href={linkWhatsApp(creada.clave, mensaje)} target="_blank" rel="noreferrer" className="vk-presion w-full bg-emerald-600 text-white font-extrabold text-sm py-3 rounded-xl flex items-center justify-center gap-2"><MessageCircle size={16} /> Enviarle los datos por WhatsApp</a>
          <button type="button" onClick={() => navigator.clipboard?.writeText(mensaje).then(() => onAviso({ texto: 'Mensaje copiado', tipo: 'ok' })).catch(() => {})} className="vk-presion w-full bg-slate-100 text-slate-800 font-extrabold text-sm py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer"><Copy size={16} /> Copiar mensaje</button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={claseCampo} autoComplete="off" /></Campo>
            <Campo etiqueta="Apellido"><input value={f.apellido} onChange={(e) => setF({ ...f, apellido: e.target.value })} className={claseCampo} autoComplete="off" /></Campo>
          </div>
          <Campo etiqueta="Correo electrónico"><input type="email" inputMode="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={claseCampo} autoComplete="off" /></Campo>
          <Campo etiqueta="Celular" ayuda="También será su contraseña para entrar."><input inputMode="tel" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} placeholder="3001234567" className={claseCampo} autoComplete="off" /></Campo>
          {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        </div>
      )}
    </Hoja>
  );
}

// Mapa en vivo del panel VISARKA: dónde están los domiciliarios conectados y los pedidos
// que nadie ha aceptado. Se elige un pedido (en la lista o en el mapa) y luego el
// domiciliario (en la lista o tocando su moto) para asignárselo.
function MapaEnVivo({ domis, buscando, pedidos, maxLote, onAsignar, onVerPedido }) {
  const [selId, setSelId] = useState(null);
  const [domiSel, setDomiSel] = useState(null);
  const [asignando, setAsignando] = useState('');
  const sel = buscando.find((p) => p.id === selId) || null;
  useEffect(() => { if (selId && !sel) { setSelId(null); setDomiSel(null); } }, [selId, sel]);
  const carga = (id) => pedidos.filter((p) => p.domiciliarioId === id && EN_RUTA.includes(p.estado)).length;
  const conectados = domis.filter((d) => enLineaReal(d) && d.pos && Number.isFinite(d.pos.lat))
    .map((d) => ({ d, carga: carga(d.id), km: sel ? distanciaKm(d.pos, sel.origen) : null }))
    .sort((a, b) => (sel ? (a.km ?? 99) - (b.km ?? 99) : a.carga - b.carga || (a.d.nombre || '').localeCompare(b.d.nombre || '')));
  const sinUbicacion = domis.filter((d) => enLineaReal(d) && !(d.pos && Number.isFinite(d.pos.lat))).length;
  const espera = [...buscando].sort((a, b) => ms(a.aprobadoEn || a.creadoEn) - ms(b.aprobadoEn || b.creadoEn));

  const puntos = [
    ...conectados.map(({ d, carga: c, km }) => ({
      ...d.pos, tipo: c ? 'ocupado' : 'moto', id: `m-${d.id}`, domi: d,
      etiqueta: `${(d.nombre || '').split(' ')[0]}${c ? ` · ${c} en ruta` : ''}${km != null ? ` · ${km.toFixed(1)} km` : ''}`,
      seleccionado: domiSel === d.id,
    })),
    ...(sel ? [
      { ...sel.origen, tipo: 'pedido', id: `t-${sel.id}`, etiqueta: sel.tiendaNombre, seleccionado: true, latido: true, pedido: sel },
      { ...sel.destino, tipo: 'destino', id: `d-${sel.id}`, etiqueta: sel.destinoBarrio || sel.destinoZona },
    ] : espera.map((p, i) => ({ ...p.origen, tipo: 'pedido', id: `t-${p.id}`, numero: i + 1, latido: true, etiqueta: p.tiendaNombre, pedido: p }))),
  ];
  const tramos = sel ? [
    ...(domiSel && conectados.find((x) => x.d.id === domiSel) ? [{ desde: conectados.find((x) => x.d.id === domiSel).d.pos, hasta: sel.origen, color: '#0ea5e9', etiqueta: `${conectados.find((x) => x.d.id === domiSel).km?.toFixed(1)} km a la tienda` }] : []),
    { desde: sel.origen, hasta: sel.destino, color: '#f97316', etiqueta: `${(sel.distanciaKm || 0).toFixed(1)} km de entrega` },
  ] : [];

  const tocar = (pt) => {
    if (pt.pedido) { setSelId(pt.pedido.id); setDomiSel(null); return; }
    if (pt.domi && sel) setDomiSel(pt.domi.id);
  };
  const asignar = async (d) => {
    if (!sel) return;
    setAsignando(d.id);
    try { await onAsignar(sel, d); setSelId(null); setDomiSel(null); } finally { setAsignando(''); }
  };
  const elegido = domiSel ? conectados.find((x) => x.d.id === domiSel) : null;

  return (
    <div className="grid lg:grid-cols-[1fr_24rem] gap-3 lg:h-[calc(100dvh-9rem)]">
      <section className="relative bg-white rounded-3xl ring-1 ring-slate-200/70 overflow-hidden h-[55dvh] lg:h-full">
        <Suspense fallback={<div className="w-full h-full flex items-center justify-center text-slate-400"><Loader2 className="animate-spin" /></div>}>
          <MapaVectorial puntos={puntos} tramos={tramos} zonas={sel ? [] : espera.map((p) => ({ ...p.origen, peso: 1 }))} onPunto={tocar} className="w-full h-full" relleno={{ top: 70, bottom: 60, left: 60, right: 60 }} />
        </Suspense>
        <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none">
          <span className="bg-white/95 shadow rounded-full px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> {conectados.filter((x) => !x.carga).length} libres</span>
          <span className="bg-white/95 shadow rounded-full px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-violet-600" /> {conectados.filter((x) => x.carga).length} en ruta</span>
          <span className="bg-white/95 shadow rounded-full px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> {buscando.length} sin aceptar</span>
        </div>
        {sel && <p className="absolute bottom-3 left-3 right-3 sm:right-auto bg-slate-950/85 text-white text-xs font-bold px-3 py-2 rounded-xl pointer-events-none">Toca una moto en el mapa o elige en la lista para asignar {sel.guia}.</p>}
      </section>

      <aside className="bg-white rounded-3xl ring-1 ring-slate-200/70 flex flex-col min-h-0 lg:h-full overflow-hidden">
        {!sel ? (
          <>
            <div className="px-4 py-3 border-b border-slate-100">
              <h2 className="font-black">Pedidos sin aceptar</h2>
              <p className="text-xs text-slate-500">Toca uno para ver quién está cerca y asignarlo.</p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {espera.length ? espera.map((p, i) => (
                <button key={p.id} type="button" onClick={() => setSelId(p.id)} className="vk-presion w-full text-left rounded-2xl ring-1 ring-slate-200 hover:ring-sky-300 p-3 flex items-center gap-3 cursor-pointer">
                  <span className="w-8 h-8 rounded-full bg-rose-500 text-white text-sm font-black flex items-center justify-center shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-sm truncate">{p.tiendaNombre} <span className="text-slate-400 font-bold">· {p.guia}</span></p>
                    <p className="text-[11px] text-slate-500 truncate">{p.tiendaZona} → {p.destinoBarrio ? `${p.destinoBarrio}, ` : ''}{p.destinoZona} · {(p.distanciaKm || 0).toFixed(1)} km</p>
                    <p className="text-[11px] font-bold text-rose-600">Esperando {hace(p.aprobadoEn || p.creadoEn)}</p>
                  </div>
                  <span className="text-sm font-black text-emerald-700">{cop(p.ganancia)}</span>
                </button>
              )) : <Vacio icono={PackageCheck} titulo="Todo asignado" texto="No hay pedidos esperando domiciliario." />}
              <h3 className="font-black text-sm pt-3 px-1">Domiciliarios conectados ({conectados.length})</h3>
              {conectados.map(({ d, carga: c }) => (
                <div key={d.id} className="flex items-center gap-3 px-1 py-1.5">
                  <div className="relative"><Avatar foto={d.foto} nombre={d.nombre} className="w-10 h-10" /><span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white ${c ? 'bg-violet-600' : 'bg-emerald-500'}`} /></div>
                  <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{d.nombre}</p><p className="text-[11px] text-slate-500">{c ? `${c} en ruta` : 'Libre'} · {VEHICULOS[d.vehiculo] || ''} · ubicación {hace(d.actualizadoEn || d.conectadoEn)}</p></div>
                  {d.telefono && <a href={`tel:${d.telefono}`} aria-label={`Llamar a ${d.nombre}`} className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center"><Phone size={15} /></a>}
                </div>
              ))}
              {!conectados.length && <p className="text-xs text-slate-500 px-1">Nadie conectado ahora.</p>}
              {sinUbicacion > 0 && <p className="text-[11px] text-amber-700 px-1">{sinUbicacion} conectado{sinUbicacion > 1 ? 's' : ''} sin ubicación (GPS apagado).</p>}
            </div>
          </>
        ) : (
          <>
            <div className="px-4 py-3 border-b border-slate-100">
              <button type="button" onClick={() => { setSelId(null); setDomiSel(null); }} className="text-xs font-extrabold text-sky-700 flex items-center gap-1 cursor-pointer mb-1.5"><Undo2 size={13} /> Todos los pedidos</button>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-black truncate">{sel.tiendaNombre} · {sel.guia}</p>
                  <p className="text-xs text-slate-500">{sel.tiendaZona} → {sel.destinoBarrio ? `${sel.destinoBarrio}, ` : ''}{sel.destinoZona} · {(sel.distanciaKm || 0).toFixed(1)} km · {TAMANOS[sel.tamano]?.txt || ''}</p>
                  <p className="text-xs font-bold text-rose-600">Esperando {hace(sel.aprobadoEn || sel.creadoEn)} · paga {cop(sel.ganancia)}</p>
                </div>
                <button type="button" onClick={() => onVerPedido(sel)} className="text-xs font-extrabold text-slate-600 bg-slate-100 rounded-lg px-2.5 py-1.5 shrink-0 cursor-pointer">Detalle</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <p className="text-xs font-bold text-slate-500 px-1">Domiciliarios conectados, del más cercano a la tienda:</p>
              {conectados.length ? conectados.map(({ d, carga: c, km }) => {
                const lleno = c >= maxLote;
                return (
                  <div key={d.id} onClick={() => setDomiSel(d.id)} className={`rounded-2xl p-3 flex items-center gap-3 cursor-pointer ring-1 transition ${domiSel === d.id ? 'ring-2 ring-sky-500 bg-sky-50' : 'ring-slate-200 hover:ring-sky-300'}`}>
                    <div className="relative"><Avatar foto={d.foto} nombre={d.nombre} className="w-11 h-11" /><span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white ${c ? 'bg-violet-600' : 'bg-emerald-500'}`} /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-sm truncate">{d.nombre}</p>
                      <p className="text-[11px] text-slate-500">{km != null ? `${km.toFixed(1)} km de la tienda` : 'Sin ubicación'} · {c ? `${c} en ruta` : 'Libre'}</p>
                    </div>
                    <BotonMx variante="oscuro" className="py-2 px-3 text-xs" disabled={lleno || !!asignando} cargando={asignando === d.id} onClick={(e) => { e.stopPropagation(); asignar(d); }}>{lleno ? 'Lleno' : <><Send size={13} /> Asignar</>}</BotonMx>
                  </div>
                );
              }) : <Vacio icono={Bike} titulo="Nadie conectado" texto="Cuando un domiciliario se conecte aparecerá aquí y en el mapa." />}
            </div>
            {elegido && (
              <div className="p-3 border-t border-slate-100">
                <BotonMx className="w-full py-3.5" disabled={elegido.carga >= maxLote || !!asignando} cargando={asignando === elegido.d.id} onClick={() => asignar(elegido.d)}>
                  <Send size={16} /> Asignar a {(elegido.d.nombre || '').split(' ')[0]}{elegido.km != null ? ` · ${elegido.km.toFixed(1)} km` : ''}
                </BotonMx>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

export default function PanelAdminMx({ usuario, selector }) {
  const [pestana, setPestana] = useState('control');
  const [subCuenta, setSubCuenta] = useState('tiendas');
  const [filtroCuenta, setFiltroCuenta] = useState('todas');
  const [buscar, setBuscar] = useState('');
  const [aviso, setAviso] = useState(null);
  const [abierto, setAbierto] = useState(null);
  const [ficha, setFicha] = useState(null);
  const [rechazo, setRechazo] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [asignar, setAsignar] = useState(null);
  const [cargandoId, setCargandoId] = useState('');
  const [sonido, setSonido] = useState(() => localStorage.getItem('visarka_mx_sonido') !== 'no');
  const [audioOk, setAudioOk] = useState(audioListo());
  const [agruparAuto, setAgruparAuto] = useState(true);
  const [ahora, setAhora] = useState(Date.now());
  const tarifas = useTarifas();
  const [ajustes, setAjustes] = useState(null);

  const [pedidosR] = useConsulta(() => qPedidosAdmin(30), []);
  const [tiendasR] = useConsulta(() => qTiendas(), []);
  const [domisR] = useConsulta(() => qDomis(), []);
  const pedidos = useMemo(() => pedidosR || [], [pedidosR]);
  const tiendas = useMemo(() => (tiendasR || []).sort((a, b) => ms(b.creadoEn) - ms(a.creadoEn)), [tiendasR]);
  const domis = useMemo(() => (domisR || []).sort((a, b) => ms(b.creadoEn) - ms(a.creadoEn)), [domisR]);
  // Cuentas creadas por VISARKA que aún no completan su registro.
  const [altasR] = useConsulta(() => qAltas(), []);
  const altasPendientes = useMemo(() => (altasR || []).filter((a) => !domis.some((d) => d.id === a.id)).sort((a, b) => ms(b.creadoEn) - ms(a.creadoEn)), [altasR, domis]);
  const [nuevaCuenta, setNuevaCuenta] = useState(null);

  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 5000); return () => clearInterval(t); }, []);

  const porAprobar = pedidos.filter((p) => p.estado === 'pendiente').sort((a, b) => ms(a.creadoEn) - ms(b.creadoEn));
  const buscando = pedidos.filter((p) => p.estado === 'buscando');
  const enRuta = pedidos.filter((p) => EN_RUTA.includes(p.estado));
  const hoy = pedidos.filter((p) => esHoy(p.creadoEn));
  const entregadosHoy = pedidos.filter((p) => p.estado === 'entregado' && esHoy(p.entregadoEn));
  const ventasHoy = entregadosHoy.reduce((a, p) => a + (p.tarifa || 0), 0);
  const comisionHoy = entregadosHoy.reduce((a, p) => a + (p.tarifa || 0) - (p.ganancia || 0), 0);
  const conectados = domis.filter(enLineaReal);
  const cuentasPendientes = tiendas.filter((t) => t.estado === 'pendiente').length + domis.filter((d) => d.estado === 'pendiente').length;
  const tiempos = entregadosHoy.filter((p) => ms(p.entregadoEn) && ms(p.creadoEn)).map((p) => (ms(p.entregadoEn) - ms(p.creadoEn)) / 60000);
  const promedioMin = tiempos.length ? Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length) : null;

  // ── Sonido: campana con cada pedido nuevo y recordatorio mientras haya pendientes ──
  const conocidos = useRef(null);
  useEffect(() => {
    if (!pedidosR) return;
    const ids = new Set(porAprobar.map((p) => p.id));
    if (conocidos.current && sonido) {
      const nuevo = [...ids].some((id) => !conocidos.current.has(id));
      if (nuevo) { sonarCampana(); setAviso({ texto: '¡Nuevo pedido por aprobar!', tipo: 'info' }); }
    }
    conocidos.current = ids;
  }, [pedidosR, porAprobar, sonido]);
  useEffect(() => {
    if (!porAprobar.length) { detenerTitulo(); return undefined; }
    parpadearTitulo(`(${porAprobar.length}) Pedidos por aprobar`);
    if (!sonido) return undefined;
    const t = setInterval(sonarCampana, 30000);
    return () => clearInterval(t);
  }, [porAprobar.length, sonido]);
  useEffect(() => () => detenerTitulo(), []);

  const activarSonido = () => {
    desbloquearAudio();
    setAudioOk(true);
    const n = !sonido || !audioOk;
    setSonido(n);
    localStorage.setItem('visarka_mx_sonido', n ? 'si' : 'no');
    if (n) sonarCampana();
  };

  const aprobar = async (p) => {
    setCargandoId(p.id);
    try {
      let loteId = null;
      if (agruparAuto) {
        const r = buscarRuta(p, buscando, tarifas);
        if (r) {
          loteId = r.loteId;
          await Promise.all(r.miembros.filter((x) => !x.loteId).map((x) => fijarLote(x.id, loteId)));
        }
      }
      await aprobarPedido(p.id, loteId);
      setAviso({ texto: loteId ? `Aprobado y agrupado en ruta (${p.guia})` : `Aprobado: buscando domiciliario (${p.guia})`, tipo: 'ok' });
    } catch (e) {
      console.error(e);
      setAviso({ texto: 'No se pudo aprobar', tipo: 'error' });
    } finally {
      setCargandoId('');
    }
  };
  const aprobarTodos = async () => { for (const p of porAprobar) await aprobar(p); };

  const confirmarRechazo = async () => {
    if (!rechazo) return;
    await (rechazo.tipo === 'rechazar' ? rechazarPedido(rechazo.p.id, motivo.trim()) : cancelarPedidoAdmin(rechazo.p.id, motivo.trim()));
    setAviso({ texto: rechazo.tipo === 'rechazar' ? 'Pedido rechazado' : 'Pedido cancelado', tipo: 'info' });
    setRechazo(null);
    setMotivo('');
    setAbierto(null);
  };

  const agruparCercanos = async () => {
    const libres = buscando.filter((p) => !p.domiciliarioId && p.tamano !== 'grande');
    let n = 0;
    const usados = new Set();
    for (const p of libres) {
      if (usados.has(p.id)) continue;
      const grupo = [p];
      for (const q of libres) {
        if (q.id === p.id || usados.has(q.id) || grupo.length >= (tarifas.maxLote || 3)) continue;
        if (grupo.every((g) => compatiblesEnRuta(g, q, tarifas))) grupo.push(q);
      }
      if (grupo.length > 1) {
        const loteId = p.loteId || p.id;
        grupo.forEach((g) => usados.add(g.id));
        await Promise.all(grupo.filter((g) => g.loteId !== loteId).map((g) => fijarLote(g.id, loteId)));
        n += 1;
      }
    }
    setAviso({ texto: n ? `Se armaron ${n} ruta${n > 1 ? 's' : ''} con pedidos cercanos` : 'No hay pedidos que se puedan agrupar ahora', tipo: n ? 'ok' : 'info' });
  };

  const sel = abierto ? pedidos.find((p) => p.id === abierto) : null;
  const pedidosMapa = [...buscando, ...enRuta];
  const puntosMapa = [
    ...conectados.filter((d) => d.pos).map((d) => ({ ...d.pos, tipo: 'moto', id: `m-${d.id}`, etiqueta: d.nombre?.split(' ')[0] })),
    ...pedidosMapa.map((p) => ({ ...p.origen, tipo: 'tienda', id: `t-${p.id}`, onClick: p.id })),
    ...pedidosMapa.map((p) => ({ ...p.destino, tipo: 'destino', id: `d-${p.id}` })),
  ];

  const pestanas = [
    { id: 'control', txt: 'Control', Icono: LayoutDashboard },
    { id: 'aprobar', txt: 'Aprobar', Icono: Inbox, insignia: porAprobar.length },
    { id: 'mapa', txt: 'Mapa', Icono: MapPin, insignia: buscando.length },
    { id: 'operacion', txt: 'En curso', Icono: Truck, insignia: buscando.length + enRuta.length },
    { id: 'cuentas', txt: 'Cuentas', Icono: Users, insignia: cuentasPendientes },
    { id: 'mas', txt: 'Finanzas', Icono: Wallet },
  ];

  const botonSonido = (
    <button type="button" onClick={activarSonido} aria-label={sonido && audioOk ? 'Silenciar' : 'Activar sonido'} title={sonido && audioOk ? 'Sonido activo' : 'Activar sonido'}
      className={`vk-presion h-10 px-3 rounded-xl flex items-center gap-1.5 text-xs font-extrabold cursor-pointer ${sonido && audioOk ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-mx text-white mx-latido'}`}>
      {sonido && audioOk ? <Bell size={16} /> : <BellOff size={16} />}<span className="hidden sm:inline">{sonido && audioOk ? 'Sonido activo' : 'Activar sonido'}</span>
    </button>
  );

  const lista = subCuenta === 'tiendas' ? tiendas : domis;
  const cuentasFiltradas = lista.filter((c) => {
    if (filtroCuenta !== 'todas' && (filtroCuenta === 'conectados' ? !enLineaReal(c) : c.estado !== filtroCuenta)) return false;
    const b = buscar.trim().toLowerCase();
    return !b || [c.nombreComercial, c.nombre, c.email, c.telefono, c.documento, c.placa, c.zona].some((x) => String(x || '').toLowerCase().includes(b));
  });

  const filaOperacion = (p) => {
    const radio = p.estado === 'buscando' ? radioOferta(ms(p.aprobadoEn) || ahora, ahora) : null;
    const cerca = p.estado === 'buscando' ? conectados.filter((d) => radio === Infinity || (distanciaKm(d.pos, p.origen) ?? 99) <= radio).length : 0;
    return (
      <div key={p.id} className="bg-white rounded-2xl ring-1 ring-slate-200/70 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
        <button type="button" onClick={() => setAbierto(p.id)} className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer">
          <span className="text-xl">{TAMANOS[p.tamano]?.icono}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap"><p className="font-extrabold text-sm truncate">{p.tiendaNombre} → {p.destinoZona}</p>{p.loteId && <span className="text-[10px] font-black bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-md flex items-center gap-0.5"><Layers size={10} /> Ruta</span>}</div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <InsigniaEstado estado={p.estado} />
              <span className="text-[11px] text-slate-500">{p.guia} · aprobado {hace(p.aprobadoEn)}</span>
              {p.estado === 'buscando' && <span className="text-[11px] font-bold text-sky-700 flex items-center gap-1"><Radar size={12} /> Radio {radio === Infinity ? 'abierto' : `${radio} km`} · {cerca} cerca</span>}
              {p.domiciliarioNombre && <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1"><Bike size={12} /> {p.domiciliarioNombre}</span>}
            </div>
          </div>
        </button>
        <div className="flex gap-2 shrink-0">
          {p.estado === 'buscando' && <BotonMx variante="oscuro" className="py-2.5 text-xs" onClick={() => setAsignar(p)}><Send size={14} /> Asignar</BotonMx>}
          {['asignado', 'en_tienda'].includes(p.estado) && <BotonMx variante="claro" className="py-2.5 text-xs" onClick={async () => { if (window.confirm('¿Quitar el pedido a este domiciliario y volver a ofrecerlo?')) { await liberarPedido(p.id); setAviso({ texto: 'Pedido liberado', tipo: 'info' }); } }}><Undo2 size={14} /> Reasignar</BotonMx>}
          <BotonMx variante="claro" className="py-2.5 text-xs text-rose-600" onClick={() => setRechazo({ p, tipo: 'cancelar' })} aria-label="Cancelar pedido"><Ban size={14} /></BotonMx>
        </div>
      </div>
    );
  };

  return (
    <MarcoPanel titulo={{ control: 'Centro de control', aprobar: 'Pedidos por aprobar', operacion: 'Operación en curso', cuentas: 'Tiendas y domiciliarios', mapa: 'Mapa en vivo', mas: 'Finanzas, historial y tarifas' }[pestana]}
      subtitulo={`${conectados.length} domiciliarios conectados · ${porAprobar.length} por aprobar`} pestanas={pestanas} actual={pestana} onPestana={setPestana}
      rolTxt="Panel VISARKA" nombre={usuario.email} acciones={<>{selector}{botonSonido}</>}>

      {pestana === 'control' && (
        <div className="space-y-4">
          {porAprobar.length > 0 && (
            <button type="button" onClick={() => setPestana('aprobar')} className="vk-presion w-full rounded-3xl bg-mx text-white p-4 flex items-center gap-3 text-left shadow-lg shadow-orange-600/25 cursor-pointer mx-entrar">
              <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mx-latido"><Bell size={22} className="mx-sacudir" /></span>
              <div className="flex-1"><p className="font-black text-lg">{porAprobar.length} pedido{porAprobar.length > 1 ? 's' : ''} esperando aprobación</p><p className="text-sm text-white/85">El más antiguo llegó {hace(porAprobar[0].creadoEn)}</p></div>
              <ChevronRight />
            </button>
          )}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi icono={Inbox} etiqueta="Por aprobar" valor={porAprobar.length} tono="ambar" />
            <Kpi icono={Radar} etiqueta="Buscando domiciliario" valor={buscando.length} tono="azul" />
            <Kpi icono={Truck} etiqueta="En ruta" valor={enRuta.length} tono="violeta" />
            <Kpi icono={PackageCheck} etiqueta="Entregados hoy" valor={entregadosHoy.length} tono="verde" detalle={`${hoy.length} pedidos creados hoy`} />
            <Kpi icono={Wallet} etiqueta="Ganancia VISARKA hoy" valor={cop(comisionHoy)} tono="verde" detalle={`${cop(ventasHoy)} en domicilios`} />
            <Kpi icono={Bike} etiqueta="Domiciliarios conectados" valor={`${conectados.length}/${domis.filter((d) => d.estado === 'activo').length}`} tono="verde" />
            <Kpi icono={Store} etiqueta="Tiendas habilitadas" valor={tiendas.filter((t) => t.estado === 'activo').length} tono="azul" detalle={`${cuentasPendientes} cuentas por verificar`} />
            <Kpi icono={Clock3} etiqueta="Tiempo promedio" valor={promedioMin != null ? `${promedioMin} min` : '—'} tono="rosa" detalle="Del pedido a la entrega" />
          </div>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-3 sm:p-4">
            <div className="flex items-center justify-between px-1 pb-3">
              <h2 className="font-black">Mapa de la operación</h2>
              <div className="flex gap-3 text-[11px] font-bold text-slate-500">
                <span className="flex items-center gap-1"><CircleDot size={12} className="text-emerald-500" /> Domiciliario</span>
                <span className="flex items-center gap-1"><CircleDot size={12} className="text-slate-900" /> Tienda</span>
                <span className="flex items-center gap-1"><CircleDot size={12} className="text-orange-500" /> Entrega</span>
              </div>
            </div>
            <MapaMx puntos={puntosMapa} className="h-72 sm:h-[26rem]" />
          </section>
        </div>
      )}

      {pestana === 'aprobar' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl ring-1 ring-slate-200/70 p-3.5">
            <label className="flex items-center gap-3 cursor-pointer">
              <span className="relative"><input type="checkbox" checked={agruparAuto} onChange={(e) => setAgruparAuto(e.target.checked)} className="peer sr-only" />
                <span className="block w-11 h-6 rounded-full bg-slate-200 peer-checked:bg-violet-600 transition" /><span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" /></span>
              <span className="text-sm"><b>Agrupar en rutas automáticamente</b><span className="block text-xs text-slate-500">Hasta {tarifas.maxLote} pedidos pequeños o medianos de la misma zona por domiciliario.</span></span>
            </label>
            {porAprobar.length > 1 && <BotonMx variante="exito" onClick={aprobarTodos}><Check size={16} /> Aprobar todos ({porAprobar.length})</BotonMx>}
          </div>
          {porAprobar.length ? (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
              {porAprobar.map((p) => <TarjetaAprobar key={p.id} p={p} cargando={cargandoId === p.id} onAbrir={() => setAbierto(p.id)} onAprobar={() => aprobar(p)} onRechazar={() => setRechazo({ p, tipo: 'rechazar' })} />)}
            </div>
          ) : <Vacio icono={Inbox} titulo="Todo al día" texto="Cuando una tienda envíe un pedido aparecerá aquí y sonará una campana." />}
        </div>
      )}

      {pestana === 'mapa' && (
        <MapaEnVivo domis={domis} buscando={buscando} pedidos={pedidos} maxLote={tarifas.maxLote || 3}
          onAsignar={async (p, d) => { await asignarDirecto(p.id, d.id, d); setAviso({ texto: `${p.guia} asignado a ${d.nombre}`, tipo: 'ok' }); }}
          onVerPedido={(p) => setAbierto(p)} />
      )}

      {pestana === 'operacion' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-500"><b className="text-slate-900">{buscando.length}</b> buscando · <b className="text-slate-900">{enRuta.length}</b> en ruta</p>
            <BotonMx variante="claro" onClick={agruparCercanos} disabled={buscando.length < 2}><Layers size={16} /> Agrupar pedidos cercanos</BotonMx>
          </div>
          {buscando.length > 0 && <section><h2 className="font-black mb-2">Buscando domiciliario</h2><div className="space-y-2">{buscando.map(filaOperacion)}</div></section>}
          {enRuta.length > 0 && <section><h2 className="font-black mb-2">En ruta</h2><div className="space-y-2">{enRuta.map(filaOperacion)}</div></section>}
          {!buscando.length && !enRuta.length && <Vacio icono={Truck} titulo="No hay pedidos en curso" texto="Los pedidos aprobados aparecen aquí hasta que se entregan." />}
        </div>
      )}

      {pestana === 'cuentas' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-2.5">
            <div className="grid grid-cols-2 bg-white ring-1 ring-slate-200 rounded-xl p-1 lg:w-80">
              {[['tiendas', `Tiendas (${tiendas.length})`, Store], ['domis', `Domiciliarios (${domis.length})`, Bike]].map(([k, v, I]) => (
                <button key={k} type="button" onClick={() => { setSubCuenta(k); setFiltroCuenta('todas'); }} className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${subCuenta === k ? 'bg-slate-950 text-white' : 'text-slate-500'}`}><I size={14} /> {v}</button>
              ))}
            </div>
            <div className="flex bg-white ring-1 ring-slate-200 rounded-xl p-1 overflow-x-auto">
              {[['todas', 'Todas'], ['pendiente', 'Por verificar'], ['activo', 'Habilitadas'], ['inhabilitado', 'Inhabilitadas'], ...(subCuenta === 'domis' ? [['conectados', 'Conectados']] : [])].map(([k, v]) => (
                <button key={k} type="button" onClick={() => setFiltroCuenta(k)} className={`px-3 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${filtroCuenta === k ? 'bg-mx text-white' : 'text-slate-500'}`}>{v}</button>
              ))}
            </div>
            <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar nombre, correo, documento, placa" aria-label="Buscar cuentas" className="w-full bg-white ring-1 ring-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-orange-500" /></div>
          </div>
          {subCuenta === 'domis' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <BotonMx onClick={() => setNuevaCuenta({})} className="sm:w-auto"><UserPlus size={16} /> Crear domiciliario</BotonMx>
              {!!altasPendientes.length && <p className="text-xs text-slate-500">Cuentas creadas sin completar: {altasPendientes.map((a) => a.nombre).join(', ')}</p>}
            </div>
          )}
          {cuentasFiltradas.length ? (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {cuentasFiltradas.map((c) => {
                const activosDomi = subCuenta === 'domis' ? pedidos.filter((p) => p.domiciliarioId === c.id && EN_RUTA.includes(p.estado)).length : 0;
                return (
                  <button key={c.id} type="button" onClick={() => setFicha({ tipo: subCuenta === 'tiendas' ? 'tienda' : 'domiciliario', c })} className="vk-presion text-left bg-white rounded-2xl ring-1 ring-slate-200/70 p-3.5 flex items-center gap-3 hover:ring-orange-300 hover:shadow-md transition cursor-pointer">
                    <div className="relative"><Avatar foto={c.foto} nombre={c.nombreComercial || c.nombre} className="w-12 h-12" />
                      {subCuenta === 'domis' && <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white ${enLineaReal(c) ? 'bg-emerald-500' : 'bg-slate-300'}`} />}</div>
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-sm truncate">{c.nombreComercial || c.nombre}</p>
                      <p className="text-[11px] text-slate-500 truncate">{subCuenta === 'tiendas' ? `${c.categoria} · ${c.zona}` : `${VEHICULOS[c.vehiculo] || ''} ${c.placa || ''} · ${c.zona}`}</p>
                      <div className="flex items-center gap-1.5 mt-1"><Chip estado={c.estado} />{activosDomi > 0 && <span className="text-[10px] font-bold text-violet-700">{activosDomi} en ruta</span>}</div>
                    </div>
                    {c.estado === 'pendiente' ? <UserCheck size={18} className="text-amber-500" /> : <ChevronRight size={17} className="text-slate-300" />}
                  </button>
                );
              })}
            </div>
          ) : <Vacio icono={Users} titulo="Sin resultados" texto="Cambia el filtro o la búsqueda." />}
        </div>
      )}

      {pestana === 'mas' && <FinanzasMx pedidos={pedidos} onAbrir={setAbierto} onAviso={setAviso} />}
      {pestana === 'mas' && (
        <div className="grid xl:grid-cols-[1.6fr_1fr] gap-4 items-start mt-4">
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between"><h2 className="font-black">Últimos 30 días</h2><span className="text-xs text-slate-500">{pedidos.length} pedidos</span></div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[40rem]">
                <thead><tr className="text-left text-[11px] text-slate-500 bg-slate-50"><th className="px-4 py-2">Guía</th><th className="px-2 py-2">Tienda → destino</th><th className="px-2 py-2">Domiciliario</th><th className="px-2 py-2">Estado</th><th className="px-4 py-2 text-right">Tarifa</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {pedidos.slice(0, 150).map((p) => (
                    <tr key={p.id} onClick={() => setAbierto(p.id)} className="hover:bg-orange-50/50 cursor-pointer">
                      <td className="px-4 py-2.5"><p className="font-bold">{p.guia}</p><p className="text-[11px] text-slate-500">{fechaCorta(p.creadoEn)} {horaCorta(p.creadoEn)}</p></td>
                      <td className="px-2 py-2.5"><p className="font-semibold truncate max-w-[14rem]">{p.tiendaNombre}</p><p className="text-[11px] text-slate-500">{p.destinoZona}</p></td>
                      <td className="px-2 py-2.5 text-xs">{p.domiciliarioNombre || '—'}{p.calificacion ? <span className="text-amber-600 font-bold"> · {p.calificacion}<Star size={10} className="inline -mt-0.5" /></span> : null}</td>
                      <td className="px-2 py-2.5"><InsigniaEstado estado={p.estado} /></td>
                      <td className="px-4 py-2.5 text-right font-black">{cop(p.tarifa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!pedidos.length && <p className="text-center text-sm text-slate-500 py-10">Aún no hay pedidos.</p>}
            </div>
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5 space-y-3">
            <h2 className="font-black">Tarifas y despacho</h2>
            <p className="text-xs text-slate-500">Se aplican a los pedidos nuevos.</p>
            {(() => {
              const v = { ...tarifas, ...(ajustes || {}) };
              const campo = (k, etq, ayuda) => (
                <Campo key={k} etiqueta={etq} ayuda={ayuda}><input inputMode="decimal" value={v[k]} onChange={(e) => setAjustes({ ...(ajustes || {}), [k]: e.target.value })} className={claseCampo} /></Campo>
              );
              return (
                <>
                  <div className="rounded-2xl ring-1 ring-slate-200 overflow-hidden">
                    <div className="grid grid-cols-4 bg-slate-50 text-[10px] font-black uppercase tracking-wide text-slate-500 px-3 py-2"><span>Distancia</span><span>Cobro tienda</span><span>Pago domiciliario</span><span className="text-right">VISARKA</span></div>
                    {tramosTarifa(v).map((t) => (
                      <div key={t.id} className="grid grid-cols-4 items-center px-3 py-2 border-t border-slate-100 text-sm">
                        <span className="font-bold text-slate-700">{t.txt}</span><span className="font-black">{cop(t.cobro)}</span><span className="font-black text-emerald-700">{cop(t.pago)}</span><span className="text-right font-black text-orange-600">{cop(t.cobro - t.pago)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {campo('tramo1Km', 'Tramo 1 hasta (km)')}{campo('tramo2Km', 'Tramo 2 hasta (km)')}
                    {campo('tramo1Cobro', 'Tramo 1 · cobro ($)')}{campo('tramo1Pago', 'Tramo 1 · pago domiciliario ($)')}
                    {campo('tramo2Cobro', 'Tramo 2 · cobro ($)')}{campo('tramo2Pago', 'Tramo 2 · pago domiciliario ($)')}
                    {campo('tramo3Cobro', 'Tramo 3 · cobro ($)')}{campo('tramo3Pago', 'Tramo 3 · pago domiciliario ($)')}
                    {campo('maxLote', 'Pedidos por ruta', 'Máximo 3 recomendado')}{campo('radioLoteTiendaKm', 'Radio recogida (km)')}{campo('radioLoteDestinoKm', 'Radio entregas (km)')}
                  </div>
                  <BotonMx className="w-full" disabled={!ajustes} onClick={async () => {
                    const limpio = Object.fromEntries(Object.entries(ajustes).filter(([k]) => k in TARIFAS_BASE).map(([k, x]) => [k, Number(String(x).replace(',', '.')) || 0]));
                    await guardarTarifas(limpio);
                    setAjustes(null);
                    setAviso({ texto: 'Tarifas guardadas', tipo: 'ok' });
                  }}>Guardar tarifas</BotonMx>
                </>
              );
            })()}
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5 space-y-2 xl:col-start-2">
            <h2 className="font-black flex items-center gap-2"><Star size={16} className="text-amber-500" /> Reputación de domiciliarios</h2>
            <p className="text-xs text-slate-500">Las calificaciones y entregas nuevas se suman solas. Usa este botón una vez para contar las entregas hechas antes de esta función.</p>
            <BotonMx variante="claro" className="w-full" cargando={cargandoId === 'reputacion'} onClick={async () => {
              setCargandoId('reputacion');
              try {
                const r = await recalcularReputaciones();
                setAviso({ texto: `Reputación recalculada: ${r.domiciliarios} domiciliarios, ${r.entregas} entregas`, tipo: 'ok' });
              } catch (e) {
                console.error(e);
                setAviso({ texto: 'No se pudo recalcular la reputación', tipo: 'error' });
              } finally {
                setCargandoId('');
              }
            }}>Recalcular reputación</BotonMx>
          </section>
        </div>
      )}

      <PedidoDetalle pedido={sel} abierto={!!sel} onCerrar={() => setAbierto(null)} vista="admin"
        acciones={sel && (
          <div className="flex flex-wrap gap-2">
            {sel.estado === 'pendiente' && <><BotonMx variante="claro" className="flex-1 text-rose-600" onClick={() => setRechazo({ p: sel, tipo: 'rechazar' })}><X size={16} /> Rechazar</BotonMx><BotonMx variante="exito" className="flex-1" cargando={cargandoId === sel.id} onClick={() => aprobar(sel)}><Check size={16} /> Aprobar</BotonMx></>}
            {sel.estado === 'buscando' && <BotonMx variante="oscuro" className="flex-1" onClick={() => setAsignar(sel)}><Send size={16} /> Asignar domiciliario</BotonMx>}
            {['buscando', 'asignado', 'en_tienda', 'recogido'].includes(sel.estado) && <BotonMx variante="claro" className="text-rose-600" onClick={() => setRechazo({ p: sel, tipo: 'cancelar' })}><Ban size={16} /> Cancelar</BotonMx>}
            {!ACTIVOS.includes(sel.estado) && <p className="text-xs text-slate-500 w-full text-center">Pedido cerrado.</p>}
          </div>
        )} />

      <Hoja abierta={!!rechazo} onCerrar={() => setRechazo(null)} titulo={rechazo?.tipo === 'rechazar' ? 'Rechazar pedido' : 'Cancelar pedido'} subtitulo={rechazo?.p.guia}
        pie={<BotonMx variante="peligro" className="w-full" disabled={motivo.trim().length < 3} onClick={confirmarRechazo}>{rechazo?.tipo === 'rechazar' ? 'Rechazar' : 'Cancelar pedido'}</BotonMx>}>
        <Campo etiqueta="Motivo (lo verá la tienda)">
          <textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej: Dirección incompleta, fuera de cobertura…" className={`${claseCampo} resize-none`} />
        </Campo>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {['Dirección incompleta', 'Fuera de cobertura', 'Paquete no permitido', 'Datos del cliente inválidos'].map((m) => <button key={m} type="button" onClick={() => setMotivo(m)} className="text-xs font-bold bg-slate-100 px-2.5 py-1.5 rounded-lg cursor-pointer">{m}</button>)}
        </div>
      </Hoja>

      <Hoja abierta={!!asignar} onCerrar={() => setAsignar(null)} titulo="Asignar domiciliario" subtitulo={asignar ? `${asignar.guia} · recoger en ${asignar.tiendaZona}` : ''}>
        {asignar && (() => {
          const candidatos = domis.filter((d) => d.estado === 'activo').map((d) => ({ d, km: distanciaKm(d.pos, asignar.origen), carga: pedidos.filter((p) => p.domiciliarioId === d.id && EN_RUTA.includes(p.estado)).length }))
            .sort((a, b) => Number(enLineaReal(b.d)) - Number(enLineaReal(a.d)) || (a.km ?? 99) - (b.km ?? 99));
          return candidatos.length ? (
            <div className="space-y-2">
              {candidatos.map(({ d, km, carga }) => (
                <button key={d.id} type="button" disabled={carga >= (tarifas.maxLote || 3)} onClick={async () => { await asignarDirecto(asignar.id, d.id, d); setAsignar(null); setAbierto(null); setAviso({ texto: `Asignado a ${d.nombre}`, tipo: 'ok' }); }}
                  className="vk-presion w-full flex items-center gap-3 p-3 rounded-2xl ring-1 ring-slate-200 hover:ring-orange-300 text-left disabled:opacity-50 cursor-pointer">
                  <div className="relative"><Avatar foto={d.foto} nombre={d.nombre} className="w-11 h-11" /><span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white ${enLineaReal(d) ? 'bg-emerald-500' : 'bg-slate-300'}`} /></div>
                  <div className="flex-1 min-w-0"><p className="font-extrabold text-sm truncate">{d.nombre}</p><p className="text-[11px] text-slate-500">{enLineaReal(d) ? 'Conectado' : 'Desconectado'} · {carga} en ruta · {VEHICULOS[d.vehiculo]}</p></div>
                  <span className="text-sm font-black">{km != null ? `${km.toFixed(1)} km` : '—'}</span>
                </button>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500 text-center py-6">No hay domiciliarios habilitados.</p>;
        })()}
      </Hoja>

      <CrearDomiciliario abierta={!!nuevaCuenta} onCerrar={() => setNuevaCuenta(null)} onAviso={setAviso} />
      <FichaCuenta tipo={ficha?.tipo} c={ficha ? (ficha.tipo === 'tienda' ? tiendas : domis).find((x) => x.id === ficha.c.id) || ficha.c : null} abierta={!!ficha} onCerrar={() => setFicha(null)} pedidos={pedidos}
        onEstado={async (id, estado, m) => { await cambiarEstadoCuenta(ficha.tipo === 'tienda' ? COL.tiendas : COL.domis, id, estado, m); setAviso({ texto: estado === 'activo' ? 'Cuenta habilitada' : 'Cuenta inhabilitada', tipo: estado === 'activo' ? 'ok' : 'info' }); }} />
      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
      {!pedidosR && <div className="fixed bottom-24 right-4 lg:bottom-6 bg-white rounded-full shadow-lg p-2"><Loader2 className="animate-spin text-orange-600" size={18} /></div>}
    </MarcoPanel>
  );
}
