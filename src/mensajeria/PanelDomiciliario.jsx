import { createPortal } from 'react-dom';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Radar, Wallet, UserRound, Power, MapPin, Store, Navigation, Phone, MessageCircle, PackageCheck, Camera,
  Check, X, Star, Volume2, Banknote, Layers, ExternalLink, Undo2, BellRing, ShieldCheck, List, LocateFixed, Flame, Lock, Clock3,
} from 'lucide-react';
import MarcoPanel, { BotonSoporte } from './MarcoPanel';
import { BotonMx, Hoja, Vacio, Kpi, Aviso, Avatar, claseCampo, Campo, useTemaVk } from './ui';
import {
  TAMANOS, EN_RUTA, cop, distanciaKm, radioOferta, OLAS, ordenarParadas, linkRutaGoogle, linkPuntoGoogle,
  ms, esHoy, horaCorta, fechaCorta, linkWhatsApp, comprimirImagen, minutosEstimados, VEHICULOS, coordsZona, promedioReputacion,
} from './mx';
import {
  useConsulta, qOfertas, qPedidosDomi, aceptarPedidos, avanzarPedido, entregarPedido, liberarPedido, actualizarDomi, posicionEnPedido, leerPrivado, useReputacion,
} from './datosMx';
import {
  desbloquearAudio, sonarExito, parpadearTitulo, detenerTitulo, iniciarAlertaPedido, detenerAlertaPedido, sonarCampanitas, hablar,
} from './sonidos';
import { useBarrasSistema } from './barrasSistema';
import {
  hayBurbuja, estadoBurbuja, activarBurbuja, apagarBurbuja, pedirPermisoBurbuja, pedirSinRestriccionBateria, avisarEnBurbuja, quitarAvisoBurbuja,
} from './burbuja';

// MapLibre pesa bastante: se carga aparte, solo en el panel del domiciliario.
const MapaVectorial = lazy(() => import('./MapaVectorial.jsx'));
const Mapa = (props) => (
  <Suspense fallback={<div className={`${props.className || ''} ${props.estilo === 'noche' ? 'bg-[#0e1626]' : 'bg-slate-100'}`} />}>
    <MapaVectorial {...props} />
  </Suspense>
);

// Tiempo que tiene el domiciliario para aceptar un pedido que le llega.
export const SEGUNDOS_ALERTA = 10;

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

const resumen = (g, pos) => {
  const { pedidos } = g;
  return {
    p0: pedidos[0],
    ganancia: pedidos.reduce((a, p) => a + (p.ganancia || 0), 0),
    km: pedidos.reduce((a, p) => a + (p.distanciaKm || 0), 0),
    recaudo: pedidos.reduce((a, p) => a + (p.recaudo || 0), 0),
    aTienda: distanciaKm(pos, pedidos[0].origen),
    min: minutosEstimados(pedidos.reduce((a, p) => a + (p.distanciaKm || 0), 0) / pedidos.length) + (pedidos.length - 1) * 8,
  };
};

// Pedido en la lista de "Pedidos disponibles".
function TarjetaOferta({ grupo, pos, onAceptar, onRechazar, aceptando }) {
  const { pedidos } = grupo;
  const { p0, ganancia, km, recaudo, aTienda, min } = resumen(grupo, pos);
  return (
    <article className="bg-white rounded-3xl overflow-hidden ring-1 ring-slate-200/70 shadow-sm mx-entrar">
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap gap-1.5">
              {pedidos.length > 1 && <span className="text-[10px] font-black bg-violet-600 text-white px-2 py-1 rounded-full flex items-center gap-1"><Layers size={11} /> Ruta de {pedidos.length} pedidos</span>}
              {recaudo > 0 && <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full">Cobrar {cop(recaudo)}</span>}
              {aTienda != null && <span className="text-[10px] font-black bg-slate-100 text-slate-700 px-2 py-1 rounded-full">A {aTienda.toFixed(1)} km de ti</span>}
            </div>
            <p className="text-3xl font-black mt-1.5 tabular-nums">{cop(ganancia)}</p>
            <p className="text-xs text-slate-500">{km.toFixed(1)} km de recorrido · ~{min} min</p>
          </div>
          <span className="text-3xl">{TAMANOS[p0.tamano]?.icono}</span>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex gap-2.5"><span className="w-7 h-7 rounded-lg bg-slate-950 text-white flex items-center justify-center shrink-0"><Store size={14} /></span>
            <div className="min-w-0"><p className="font-extrabold truncate">{p0.tiendaNombre}</p><p className="text-xs text-slate-500">{p0.tiendaZona}</p></div></div>
          {pedidos.map((p, i) => (
            <div key={p.id} className="flex gap-2.5"><span className="w-7 h-7 rounded-lg bg-mx text-white flex items-center justify-center shrink-0 text-xs font-black">{pedidos.length > 1 ? i + 1 : <MapPin size={14} />}</span>
              <div className="min-w-0"><p className="font-extrabold truncate">{p.destinoBarrio ? `${p.destinoBarrio}, ` : ''}{p.destinoZona}</p><p className="text-xs text-slate-500">{TAMANOS[p.tamano]?.txt} · {(p.distanciaKm || 0).toFixed(1)} km</p></div></div>
          ))}
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2 pt-1">
          <BotonMx variante="claro" onClick={onRechazar} aria-label="Descartar" className="px-4"><X size={18} /></BotonMx>
          <BotonMx variante="exito" cargando={aceptando} onClick={onAceptar} className="py-3.5 text-base"><Check size={18} /> Aceptar</BotonMx>
        </div>
      </div>
    </article>
  );
}

// Pedido entrante a pantalla completa (estilo apps de domicilios): mapa con la ruta arriba,
// la orden abajo y 10 segundos para aceptarla.
function AlertaPedido({ grupo, pos, inicio, aceptando, onAceptar, onRechazar }) {
  useBarrasSistema(false);
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 250); return () => clearInterval(t); }, []);
  const restante = Math.max(0, Math.ceil(SEGUNDOS_ALERTA - (Date.now() - inicio) / 1000));
  const { pedidos } = grupo;
  const { p0, ganancia, km, recaudo, aTienda, min } = resumen(grupo, pos);
  const puntos = [
    pos ? { ...pos, tipo: 'yo', id: 'yo' } : null,
    { ...p0.origen, tipo: 'tienda', id: 't', etiqueta: p0.tiendaNombre },
    ...pedidos.map((p, i) => ({ ...p.destino, tipo: 'destino', id: p.id, numero: pedidos.length > 1 ? i + 1 : null })),
  ].filter(Boolean);
  // Ruta animada: domiciliario → tienda (celeste) y tienda → cada entrega (índigo).
  const tramos = [
    pos ? { desde: pos, hasta: p0.origen, color: '#0ea5e9', etiqueta: aTienda != null ? `${aTienda.toFixed(1)} km a la tienda` : '' } : null,
    ...pedidos.map((p, i) => ({ desde: i ? pedidos[i - 1].destino : p0.origen, hasta: p.destino, color: '#6366f1', etiqueta: `${(p.distanciaKm || 0).toFixed(1)} km${pedidos.length > 1 ? ` · ${i + 1}` : ' de entrega'}` })),
  ].filter(Boolean);
  const R = 26;
  const largo = 2 * Math.PI * R;
  return createPortal(
    <div className="fixed inset-0 z-[85] bg-slate-100 flex flex-col" role="alertdialog" aria-modal="true" aria-label="Nuevo pedido">
      <div className="relative flex-1 min-h-[30dvh]">
        <Mapa puntos={puntos} tramos={tramos} estilo="claro" className="absolute inset-0" relleno={{ top: 130, bottom: 50, left: 60, right: 60 }} />
        <div className="absolute inset-x-0 top-0 pt-[max(0.75rem,env(safe-area-inset-top))] px-4 flex justify-center pointer-events-none">
          <div className="mt-2 flex flex-col items-center gap-2">
            <p className="bg-mx text-white font-black text-sm px-4 py-2 rounded-full shadow-xl flex items-center gap-2"><BellRing size={16} className="mx-sacudir" /> Nuevo pedido recibido</p>
            <p className="bg-white/95 text-slate-700 text-[11px] font-extrabold px-3 py-1.5 rounded-full shadow flex items-center gap-3">
              {pos && <span className="flex items-center gap-1.5"><i className="w-3 h-1.5 rounded-full bg-sky-500" /> Tú → tienda</span>}
              <span className="flex items-center gap-1.5"><i className="w-3 h-1.5 rounded-full bg-indigo-500" /> Tienda → cliente</span>
            </p>
          </div>
        </div>
      </div>
      <div className="mx-subir relative bg-white rounded-t-[2rem] -mt-6 shadow-[0_-12px_40px_rgba(0,0,0,0.35)] px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">{pedidos.length > 1 ? `Ruta de ${pedidos.length} pedidos` : 'Ganas por este pedido'}</p>
            <p className="text-4xl font-black tabular-nums text-slate-950 leading-tight">{cop(ganancia)}</p>
            <p className="text-sm text-slate-500 font-semibold">{km.toFixed(1)} km · ~{min} min{aTienda != null ? ` · tienda a ${aTienda.toFixed(1)} km` : ''}</p>
          </div>
          <div className="relative w-16 h-16 shrink-0" aria-label={`Quedan ${restante} segundos`}>
            <svg viewBox="0 0 60 60" className="w-16 h-16 -rotate-90">
              <circle cx="30" cy="30" r={R} fill="none" stroke="#e2e8f0" strokeWidth="5" />
              <circle key={grupo.id} cx="30" cy="30" r={R} fill="none" stroke={restante <= 3 ? '#e11d48' : '#10b981'} strokeWidth="5" strokeLinecap="round"
                strokeDasharray={largo} className="mx-cuenta" style={{ '--largo': `${largo}px`, animationDuration: `${SEGUNDOS_ALERTA}s`, animationDelay: `${-(Date.now() - inicio)}ms` }} />
            </svg>
            <span className={`absolute inset-0 flex items-center justify-center text-xl font-black tabular-nums ${restante <= 3 ? 'text-rose-600' : 'text-slate-900'}`}>{restante}</span>
          </div>
        </div>
        <div className="mt-4 space-y-2.5 text-sm">
          <div className="flex gap-3"><span className="w-8 h-8 rounded-xl bg-slate-950 text-white flex items-center justify-center shrink-0"><Store size={15} /></span>
            <div className="min-w-0"><p className="font-extrabold truncate">{p0.tiendaNombre}</p><p className="text-xs text-slate-500 truncate">{p0.tiendaDireccion ? `${p0.tiendaDireccion} · ` : ''}{p0.tiendaZona}</p></div></div>
          {pedidos.map((p, i) => (
            <div key={p.id} className="flex gap-3"><span className="w-8 h-8 rounded-xl bg-mx text-white flex items-center justify-center shrink-0 text-xs font-black">{pedidos.length > 1 ? i + 1 : <MapPin size={15} />}</span>
              <div className="min-w-0"><p className="font-extrabold truncate">{p.destinoBarrio ? `${p.destinoBarrio}, ` : ''}{p.destinoZona}</p><p className="text-xs text-slate-500">{TAMANOS[p.tamano]?.icono} {TAMANOS[p.tamano]?.txt} · {(p.distanciaKm || 0).toFixed(1)} km</p></div></div>
          ))}
          {recaudo > 0 && <p className="text-xs font-black text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2 flex items-center gap-2"><Banknote size={15} /> Debes cobrar {cop(recaudo)} al cliente</p>}
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2.5 mt-5">
          <button type="button" onClick={onRechazar} aria-label="Rechazar" className="vk-presion w-14 h-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"><X size={22} /></button>
          <button type="button" onClick={onAceptar} disabled={aceptando} className="vk-presion relative overflow-hidden h-14 rounded-2xl bg-emerald-600 text-white font-black text-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 shadow-lg shadow-emerald-600/30">
            <span key={grupo.id} className="absolute inset-y-0 left-0 bg-emerald-500 mx-barra" style={{ width: '100%', animationDuration: `${SEGUNDOS_ALERTA}s`, animationDelay: `${-(Date.now() - inicio)}ms` }} />
            <span className="relative flex items-center gap-2"><Check size={20} /> {aceptando ? 'Aceptando…' : 'Aceptar pedido'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ModalEntrega({ pedido, abierto, onCerrar, onEntregado }) {
  const [codigo, setCodigo] = useState('');
  const [foto, setFoto] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [recibio, setRecibio] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  useEffect(() => { if (abierto) { setCodigo(''); setFoto(''); setRecibio(''); setError(''); } }, [abierto]);
  if (!pedido) return null;
  const tomarFoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setProcesando(true);
    setError('');
    try { setFoto(await comprimirImagen(f, { max: 1100, calidad: 0.7, maxBytes: 260000 })); } catch { setError('No pudimos leer la foto. Tómala de nuevo.'); } finally { setProcesando(false); }
  };
  const confirmar = async () => {
    setError('');
    if (!foto) return setError('Primero toma la foto del lugar donde entregaste el pedido.');
    if (codigo.length !== 4) return setError('Escribe el código de 4 dígitos que te da el cliente.');
    setCargando(true);
    try {
      await entregarPedido(pedido.id, pedido.domiciliarioId, {
        foto, recibio: recibio.trim(), tiendaId: pedido.tiendaId,
        codigoIngresado: codigo, prueba: { tipo: 'foto_codigo', conFoto: true, recibio: recibio.trim() },
      });
      onEntregado();
    } catch (e) {
      console.error(e);
      setError('Código incorrecto. Pídeselo de nuevo al cliente.');
    } finally {
      setCargando(false);
    }
  };
  const paso = (n, listo, titulo, activo) => (
    <p className={`flex items-center gap-2 text-sm font-extrabold ${activo ? 'text-slate-950' : 'text-slate-400'}`}>
      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${listo ? 'bg-emerald-500 text-white' : activo ? 'bg-mx text-white' : 'bg-slate-200 text-slate-500'}`}>{listo ? <Check size={13} /> : n}</span>
      {titulo}
    </p>
  );
  return (
    <Hoja abierta={abierto} onCerrar={onCerrar} titulo="Confirmar entrega" subtitulo={`Pedido ${pedido.guia}`}
      pie={<BotonMx variante="exito" className="w-full py-3.5" cargando={cargando} disabled={!foto || codigo.length !== 4} onClick={confirmar}><PackageCheck size={17} /> Finalizar entrega</BotonMx>}>
      <div className="space-y-4">
        {pedido.recaudo > 0 && <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 flex items-center gap-3"><Banknote className="text-emerald-600" /><p className="text-sm"><b>Cobra {cop(pedido.recaudo)}</b> al cliente antes de entregar.</p></div>}

        <div className="space-y-2">
          {paso(1, !!foto, 'Foto del lugar de entrega', true)}
          <label className={`block rounded-2xl border-2 ${foto ? 'border-emerald-400' : 'border-dashed border-sky-300'} bg-slate-50 aspect-video overflow-hidden relative cursor-pointer`}>
            {foto ? (
              <>
                <img src={foto} alt="Lugar de entrega" className="w-full h-full object-cover" />
                <span className="absolute bottom-2 right-2 bg-slate-950/75 text-white text-xs font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5"><Camera size={13} /> Tomar otra</span>
              </>
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 text-sm font-bold gap-2 px-6 text-center">
                {procesando ? <><span className="w-7 h-7 border-[3px] border-sky-500 border-t-transparent rounded-full animate-spin" /> Procesando foto…</> : <><Camera size={30} className="text-sky-600" /> Toma una foto de la puerta, portería o lugar donde dejaste el pedido</>}
              </span>
            )}
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={tomarFoto} aria-label="Tomar foto del lugar de entrega" />
          </label>
          <p className="text-[11px] text-slate-500">La foto queda como soporte; solo la ven la tienda y VISARKA.</p>
        </div>

        <div className={`space-y-2 transition ${foto ? '' : 'opacity-50 pointer-events-none'}`}>
          {paso(2, codigo.length === 4, 'Código que te da el cliente', !!foto)}
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={codigo} disabled={!foto} aria-label="Código de entrega"
            onChange={(e) => { setCodigo(e.target.value.replace(/\D/g, '').slice(0, 4)); setError(''); }}
            className={`${claseCampo} text-center text-3xl font-black tracking-[0.5em] py-4`} placeholder="••••" />
          <p className="text-[11px] text-slate-500">Son 4 dígitos que la tienda le envió al cliente.</p>
        </div>

        <Campo etiqueta="¿Quién recibió? (opcional)"><input value={recibio} onChange={(e) => setRecibio(e.target.value)} placeholder="Nombre o portería" className={claseCampo} /></Campo>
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
      {recoger && p.estado === 'en_tienda' && (
        <div className="mt-3 rounded-2xl bg-indigo-50 ring-1 ring-indigo-200 p-3">
          <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5"><BellRing size={14} /> Le avisamos a {p.tiendaNombre} que llegaste.</p>
          {p.tiendaTelefono ? (
            <a href={`tel:${p.tiendaTelefono}`} className="vk-presion mt-2 w-full bg-indigo-600 text-white text-sm font-extrabold py-3 rounded-xl flex items-center justify-center gap-2"><Phone size={16} /> Llamar a la tienda · {p.tiendaTelefono}</a>
          ) : <p className="text-[11px] text-indigo-700 mt-1">La tienda no registró teléfono. Si no te atienden, escribe a soporte.</p>}
        </div>
      )}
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

// Pantalla de entrega: mientras el domiciliario tenga un pedido en curso no sale de aquí
// ni recibe pedidos nuevos, hasta entregarlo.
function PantallaEntrega({ activos, pos, accionando, onAccion, onEntregar, onLiberar }) {
  useBarrasSistema(true);
  const paradas = useMemo(() => ordenarParadas(activos, pos), [activos, pos]);
  const siguiente = paradas.find((s) => (s.tipo === 'recoger' ? ['asignado', 'en_tienda'].includes(s.pedido.estado) : s.pedido.estado !== 'entregado'));
  const ganancia = activos.reduce((a, p) => a + (p.ganancia || 0), 0);
  const recaudo = activos.reduce((a, p) => a + (p.recaudo || 0), 0);
  const fase = activos.some((p) => p.estado !== 'recogido') ? 'Ve a la tienda a recoger' : 'Lleva el pedido al cliente';
  return (
    <div className="fixed inset-0 z-[60] bg-[#f5f6fa] flex flex-col">
      <header className="shrink-0 bg-mx-noche text-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-orange-300 flex items-center gap-1"><Lock size={11} /> Entrega en curso</p>
            <p className="text-lg font-black leading-tight truncate">{fase}</p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-right">
              <p className="text-xl font-black tabular-nums text-emerald-400">{cop(ganancia)}</p>
              <p className="text-[10px] text-white/60 font-bold">{activos.length > 1 ? `${activos.length} pedidos` : `Guía ${activos[0].guia}`}</p>
            </div>
            <BotonSoporte rol="domiciliario" guia={activos.map((p) => p.guia).join(', ')} oscuro texto={false} className="w-10 !px-0" />
          </div>
        </div>
      </header>
      <div className="relative h-[38dvh] shrink-0">
        <Mapa estilo="dia" className="absolute inset-0"
          puntos={[pos ? { ...pos, tipo: 'yo', id: 'yo', etiqueta: 'Tú' } : null, ...paradas.map((s, i) => ({ ...s.punto, tipo: s.tipo === 'recoger' ? 'tienda' : 'destino', id: `${s.tipo}-${s.pedido.id}`, numero: paradas.length > 2 ? i + 1 : null, latido: s === siguiente }))].filter(Boolean)}
          ruta={[pos, ...paradas.filter((s) => s.tipo === 'entregar' || s.pedido.estado !== 'recogido').map((s) => s.punto)].filter(Boolean)} relleno={60} />
        <a href={linkRutaGoogle(paradas, pos)} target="_blank" rel="noreferrer" className="vk-presion absolute right-3 bottom-3 bg-slate-950 text-white text-xs font-extrabold px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 shadow-xl"><Navigation size={14} /> Google Maps <ExternalLink size={12} /></a>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3">
        {recaudo > 0 && <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 flex items-center gap-3 text-sm"><Banknote className="text-emerald-600 shrink-0" /> <span>Cobra <b>{cop(recaudo)}</b> en efectivo al entregar.</span></div>}
        {paradas.map((s, i) => <Parada key={`${s.tipo}-${s.pedido.id}`} parada={s} n={i + 1} cargando={accionando} onAccion={onAccion} onEntregar={onEntregar} onLiberar={onLiberar} />)}
        <p className="text-[11px] text-slate-400 text-center font-semibold flex items-center justify-center gap-1.5"><Lock size={12} /> Cuando entregues, volverás a recibir pedidos.</p>
        <BotonSoporte rol="domiciliario" guia={activos.map((p) => p.guia).join(', ')} className="w-full" />
      </div>
    </div>
  );
}

export default function PanelDomiciliario({ usuario, domi, selector }) {
  useTemaVk();
  const reputacion = useReputacion(usuario.uid);
  const uid = usuario.uid;
  const [pestana, setPestana] = useState('ofertas');
  const [aviso, setAviso] = useState(null);
  const [pos, setPos] = useState(domi.pos || null);
  const [errorGps, setErrorGps] = useState('');
  const [descartados, setDescartados] = useState({});
  const [aceptando, setAceptando] = useState('');
  const [accionando, setAccionando] = useState(false);
  const [entregar, setEntregar] = useState(null);
  const [listaAbierta, setListaAbierta] = useState(false);
  const [ahora, setAhora] = useState(Date.now());
  const enLinea = !!domi.enLinea;

  const [mios] = useConsulta(() => qPedidosDomi(uid), [uid]);
  // Los pedidos buscando domiciliario se leen siempre: pintan las zonas de demanda del mapa.
  const [buscandoCrudos] = useConsulta(() => qOfertas(), []);

  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 3000); return () => clearInterval(t); }, []);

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
  const enEntrega = activos.length > 0;

  // ── Pedidos a los que aplica: radio de 3 km desde la tienda, que se amplía a 5 y 7 km
  //    mientras nadie lo toma. Con un pedido en curso no se ofrecen más. ──
  const libres = useMemo(() => (buscandoCrudos || []).filter((p) => !p.domiciliarioId), [buscandoCrudos]);
  const ofertas = useMemo(() => {
    if (!enLinea || enEntrega || !pos) return [];
    return agrupar(libres)
      .filter((g) => !descartados[g.id])
      .map((g) => ({ ...g, d: distanciaKm(pos, g.pedidos[0].origen), radio: radioOferta(g.aprobado, ahora) }))
      .filter((g) => g.d != null && g.d <= g.radio)
      .sort((a, b) => a.d - b.d);
  }, [enLinea, enEntrega, libres, descartados, pos, ahora]);

  // ── Alerta de pedido nuevo: uno a la vez, 10 segundos para aceptarlo ──
  const alertados = useRef(new Set());
  const [alerta, setAlerta] = useState(null); // { id, inicio }
  const grupoAlerta = alerta ? ofertas.find((g) => g.id === alerta.id) : null;
  useEffect(() => {
    if (alerta || !ofertas.length) return;
    const nueva = ofertas.find((g) => !alertados.current.has(g.id));
    if (!nueva) return;
    alertados.current.add(nueva.id);
    setAlerta({ id: nueva.id, inicio: Date.now() });
  }, [alerta, ofertas]);
  // Si otro lo tomó o ya no aplica, la alerta se quita.
  useEffect(() => { if (alerta && !grupoAlerta) setAlerta(null); }, [alerta, grupoAlerta]);
  // Se acaba el tiempo: se quita la alerta y se muestra la lista de pedidos disponibles.
  useEffect(() => {
    if (!alerta) return undefined;
    const t = setTimeout(() => { setAlerta(null); setListaAbierta(true); }, Math.max(0, SEGUNDOS_ALERTA * 1000 - (Date.now() - alerta.inicio)));
    return () => clearTimeout(t);
  }, [alerta]);
  useEffect(() => {
    if (!alerta) { detenerAlertaPedido(); detenerTitulo(); return; }
    iniciarAlertaPedido('Nuevo pedido recibido');
    parpadearTitulo('🔔 ¡NUEVO PEDIDO!');
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('VISARKA Domiciliarios', { body: 'Nuevo pedido recibido', tag: 'mx-oferta', requireInteraction: true }); } catch { /* sin notificación */ }
    }
  }, [alerta]);
  useEffect(() => () => { detenerAlertaPedido(); detenerTitulo(); }, []);

  // ── Botón flotante (APK): activo mientras está conectado, desaparece al desconectarse ──
  const [permisoBurbuja, setPermisoBurbuja] = useState(null); // estado del permiso cuando falta
  useEffect(() => {
    if (!hayBurbuja()) return;
    if (!enLinea) { apagarBurbuja(); setPermisoBurbuja(null); return; }
    activarBurbuja().then((e) => {
      let preguntado = false;
      try { preguntado = !!sessionStorage.getItem('vk-burbuja-preguntado'); } catch { /* sin almacenamiento */ }
      if (e.nativo && (!e.flotante || !e.bateria) && !preguntado) setPermisoBurbuja(e);
    });
  }, [enLinea]);
  useEffect(() => () => { apagarBurbuja(); }, []);
  // Al volver de los ajustes del teléfono se revisa otra vez el permiso.
  useEffect(() => {
    if (!permisoBurbuja) return undefined;
    const revisar = () => {
      if (document.visibilityState !== 'visible') return;
      estadoBurbuja().then((e) => setPermisoBurbuja((a) => (a ? (e.flotante && e.bateria ? null : e) : a)));
    };
    document.addEventListener('visibilitychange', revisar);
    window.addEventListener('focus', revisar);
    return () => { document.removeEventListener('visibilitychange', revisar); window.removeEventListener('focus', revisar); };
  }, [permisoBurbuja]);
  const cerrarPermisoBurbuja = () => {
    try { sessionStorage.setItem('vk-burbuja-preguntado', '1'); } catch { /* sin almacenamiento */ }
    setPermisoBurbuja(null);
  };
  // Pedido nuevo con la app en segundo plano: la alerta sale encima de todo en el teléfono.
  const textoAlerta = grupoAlerta ? (() => { const { p0, ganancia, km } = resumen(grupoAlerta, pos); return `Ganas ${cop(ganancia)} · ${km.toFixed(1)} km · ${p0.tiendaNombre || 'Tienda'}`; })() : '';
  const textoAlertaRef = useRef('');
  textoAlertaRef.current = textoAlerta;
  useEffect(() => {
    if (alerta) avisarEnBurbuja('Nuevo pedido recibido', textoAlertaRef.current || 'Toca para verlo');
    else quitarAvisoBurbuja();
  }, [alerta]);
  useEffect(() => { if (enEntrega) { setListaAbierta(false); setAlerta(null); } }, [enEntrega]);
  useEffect(() => { if (listaAbierta && !ofertas.length) setListaAbierta(false); }, [listaAbierta, ofertas.length]);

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
    detenerAlertaPedido();
    try {
      await aceptarPedidos(g.pedidos.map((p) => p.id), uid, domi);
      sonarExito();
      setAlerta(null);
      setListaAbierta(false);
      setAviso({ texto: g.pedidos.length > 1 ? `¡Ruta de ${g.pedidos.length} pedidos aceptada!` : '¡Pedido aceptado! Ve a la tienda.', tipo: 'ok' });
    } catch {
      setAlerta(null);
      setAviso({ texto: 'Otro domiciliario tomó este pedido primero.', tipo: 'error' });
    } finally {
      setAceptando('');
    }
  };
  const descartar = (g) => {
    setDescartados((x) => ({ ...x, [g.id]: Date.now() }));
    if (alerta?.id === g.id) setAlerta(null);
  };

  const accion = useCallback(async (ids, estado) => {
    setAccionando(true);
    try { await Promise.all(ids.map((id) => avanzarPedido(id, estado))); sonarExito(); } catch { setAviso({ texto: 'No pudimos actualizar el pedido', tipo: 'error' }); } finally { setAccionando(false); }
  }, []);
  const liberar = async (ids) => {
    if (!window.confirm('¿Liberar este pedido? Volverá a ofrecerse a otros domiciliarios.')) return;
    try { await Promise.all(ids.map((id) => liberarPedido(id))); setAviso({ texto: 'Pedido liberado', tipo: 'info' }); } catch { setAviso({ texto: 'No se pudo liberar', tipo: 'error' }); }
  };

  const entregados = misPedidos.filter((p) => p.estado === 'entregado');
  const hoy = entregados.filter((p) => esHoy(p.entregadoEn || p.creadoEn));
  const semana = entregados.filter((p) => Date.now() - ms(p.entregadoEn || p.creadoEn) < 7 * 86400000);
  const suma = (l, k = 'ganancia') => l.reduce((a, p) => a + (p[k] || 0), 0);
  const calif = entregados.filter((p) => p.calificacion);
  const promCalif = promedioReputacion(reputacion) ?? (calif.length ? calif.reduce((a, p) => a + p.calificacion, 0) / calif.length : null);
  const promedio = promCalif ? promCalif.toFixed(1) : '—';
  const totalCalif = reputacion?.calificaciones ?? calif.length;
  const finalizados = Math.max(reputacion?.finalizados || 0, entregados.length);
  const comentarios = calif.filter((p) => p.comentarioCalificacion).sort((a, b) => ms(b.entregadoEn) - ms(a.entregadoEn));

  const modalEntrega = <ModalEntrega pedido={entregar} abierto={!!entregar} onCerrar={() => setEntregar(null)} onEntregado={() => { setEntregar(null); sonarExito(); setAviso({ texto: '¡Entrega confirmada! Ya puedes recibir pedidos.', tipo: 'ok' }); }} />;

  // ── Con un pedido aceptado: solo la pantalla de entrega ──
  if (enEntrega) {
    return (
      <>
        <PantallaEntrega activos={activos} pos={pos} accionando={accionando} onAccion={accion} onEntregar={setEntregar} onLiberar={liberar} />
        {modalEntrega}
        <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
      </>
    );
  }

  // Zonas de demanda: cada tienda con pedidos buscando domiciliario (más pedidos, más rojo).
  const zonas = libres.map((p) => ({ ...p.origen, peso: 1 }));
  const centro = pos || domi.pos || coordsZona(domi.ciudad, domi.zona);
  const pestanas = [
    { id: 'ofertas', txt: 'Pedidos', Icono: Radar, insignia: ofertas.length },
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
      pestanas={pestanas} actual={pestana} onPestana={setPestana} rolTxt="Domiciliario" nombre={domi.nombre} soporte="domiciliario" acciones={<>{selector}{botonConexion}</>} lleno={pestana === 'ofertas'}>

      {pestana === 'ofertas' && (
        <div className="absolute inset-0">
          <Mapa estilo="claro" className="absolute inset-0" centro={centro} zonas={zonas}
            puntos={[pos ? { ...pos, tipo: 'yo', id: 'yo', etiqueta: 'Tú', latido: enLinea } : null, ...ofertas.map((g) => ({ ...g.pedidos[0].origen, tipo: 'tienda', id: `t-${g.id}` }))].filter(Boolean)}
            relleno={{ top: 70, bottom: 230, left: 50, right: 50 }} />

          {/* Leyenda de demanda */}
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
            <span className="pointer-events-auto bg-slate-950/85 backdrop-blur text-white text-[11px] font-bold rounded-full pl-2 pr-3 py-1.5 flex items-center gap-1.5 shadow-lg">
              <Flame size={14} className="text-red-500" /> {libres.length ? `${libres.length} pedido${libres.length > 1 ? 's' : ''} buscando domiciliario` : 'Zonas rojas: alta demanda'}
            </span>
          </div>

          {/* Tarjeta inferior */}
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 pointer-events-none">
            <div className="max-w-md mx-auto pointer-events-auto bg-white rounded-3xl shadow-[0_10px_40px_rgba(0,0,0,0.35)] p-4 mx-entrar">
              {!enLinea ? (
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-black text-lg leading-tight">Estás desconectado</p>
                    <p className="text-xs text-slate-500 mt-0.5">Conéctate para recibir pedidos. Las zonas rojas tienen pedidos esperando.</p>
                  </div>
                  <button type="button" onClick={conectar} className="vk-presion w-[4.5rem] h-[4.5rem] rounded-full bg-mx text-white font-black text-sm flex flex-col items-center justify-center shadow-lg shadow-orange-600/40 cursor-pointer shrink-0"><Power size={20} /> Iniciar</button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <span className="relative w-11 h-11 shrink-0">
                      <span className="absolute inset-0 rounded-full bg-emerald-500/30 vk-radar-onda" />
                      <span className="absolute inset-1.5 rounded-full bg-emerald-500 text-white flex items-center justify-center"><Radar size={16} /></span>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-black leading-tight">{ofertas.length ? `${ofertas.length} pedido${ofertas.length > 1 ? 's' : ''} para ti` : 'Buscando pedidos…'}</p>
                      <p className="text-xs text-slate-500">Te llegan pedidos a {OLAS.map((o) => o.km).join(', ').replace(/, (\d+)$/, ' y $1')} km de la tienda.</p>
                    </div>
                    <button type="button" onClick={() => { desbloquearAudio(); sonarCampanitas(); setTimeout(() => hablar('Nuevo pedido recibido'), 1500); }} aria-label="Probar sonido" className="vk-presion w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"><Volume2 size={17} /></button>
                  </div>
                  {errorGps && <p className="mt-2.5 text-xs font-bold bg-amber-100 text-amber-800 rounded-xl px-3 py-2 flex items-center gap-1.5"><LocateFixed size={14} /> {errorGps}</p>}
                  <BotonMx variante={ofertas.length ? 'primario' : 'claro'} className="w-full mt-3" disabled={!ofertas.length} onClick={() => setListaAbierta(true)}>
                    <List size={16} /> Pedidos disponibles{ofertas.length ? ` (${ofertas.length})` : ''}
                  </BotonMx>
                </>
              )}
            </div>
          </div>
        </div>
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
            <Kpi icono={PackageCheck} etiqueta="Servicios finalizados" valor={finalizados} />
            <Kpi icono={Star} etiqueta="Calificación" valor={promedio} tono="ambar" detalle={`${totalCalif} calificaciones`} />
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
              <div><p className="text-lg font-black">{domi.nombre}</p><p className="text-xs text-white/60 flex items-center gap-1"><ShieldCheck size={13} className="text-emerald-400" /> Domiciliario verificado</p><p className="text-xs text-amber-300 font-bold mt-0.5">{promedio}★ · {finalizados} servicio{finalizados === 1 ? '' : 's'} finalizado{finalizados === 1 ? '' : 's'}</p></div>
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {[['Celular', domi.telefono], ['Correo', domi.email], ['Documento', `${domi.tipoDoc} ${domi.documento}`], ['Zona base', `${domi.zona}, ${domi.ciudad}`], ['Vehículo', `${VEHICULOS[domi.vehiculo] || ''} ${domi.marca || ''} ${domi.color || ''} ${domi.placa ? `· ${domi.placa}` : ''}`], ...(domi.vehiculo === 'carro' ? [['SOAT vence', domi.soatVence || '—']] : [])].map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3 px-5 py-3"><span className="text-slate-500">{k}</span><span className="font-bold text-right">{v}</span></li>
              ))}
            </ul>
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5 lg:row-span-2">
            <h3 className="font-black flex items-center gap-2"><Star size={17} className="text-amber-500 fill-amber-400" /> Mi calificación</h3>
            <div className="flex items-center gap-4 mt-3">
              <p className="text-5xl font-black tabular-nums">{promedio}</p>
              <div>
                <div className="flex gap-0.5" aria-label={`${promedio} de 5 estrellas`}>
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={20} className={promCalif && n <= Math.round(promCalif) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />)}
                </div>
                <p className="text-xs text-slate-500 mt-1">{totalCalif} calificaci{totalCalif === 1 ? 'ón' : 'ones'} · {finalizados} servicio{finalizados === 1 ? '' : 's'} finalizado{finalizados === 1 ? '' : 's'}</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Las tiendas ven tu calificación y tus servicios finalizados cuando tomas un pedido.</p>
            <h4 className="font-extrabold text-sm mt-4 mb-2">Comentarios de las tiendas</h4>
            {comentarios.length ? (
              <ul className="space-y-2.5 max-h-96 overflow-y-auto">
                {comentarios.slice(0, 50).map((p) => (
                  <li key={p.id} className="rounded-2xl bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-extrabold truncate">{p.tiendaNombre}</p>
                      <span className="flex gap-0.5 shrink-0">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= p.calificacion ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">“{p.comentarioCalificacion}”</p>
                    <p className="text-[10px] text-slate-400 mt-1">{fechaCorta(p.entregadoEn)} · Guía {p.guia}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">Aún no tienes comentarios. Aparecen aquí cuando una tienda te califica.</p>}
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5 space-y-3">
            <h3 className="font-black flex items-center gap-2"><BellRing size={17} className="text-orange-600" /> Para no perder pedidos</h3>
            <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
              <li>Mantén la app abierta y la pantalla encendida mientras estés conectado.</li>
              <li>Sube el volumen: suenan campanitas y una voz dice «Nuevo pedido recibido».</li>
              <li>Tienes {SEGUNDOS_ALERTA} segundos para aceptar. Si no alcanzas, el pedido queda en «Pedidos disponibles» mientras nadie lo tome.</li>
              <li>Los pedidos se ofrecen primero a los domiciliarios a {OLAS[0].km} km de la tienda; si nadie lo toma, a {OLAS[1].km} km y luego a {OLAS[2].km} km.</li>
              <li>Al aceptar, quedas en la pantalla de entrega hasta entregar el pedido.</li>
            </ul>
            <BotonMx variante="claro" className="w-full" onClick={() => { desbloquearAudio(); iniciarAlertaPedido(); setTimeout(detenerAlertaPedido, 3500); }}><Volume2 size={16} /> Probar alerta</BotonMx>
          </section>
        </div>
      )}

      {/* Permiso para el botón flotante encima de otras apps (APK) */}
      <Hoja abierta={!!permisoBurbuja} onCerrar={cerrarPermisoBurbuja} titulo="Recibe pedidos aunque uses otras apps" subtitulo="Activa el botón flotante de VISARKA">
        <div className="space-y-3">
          <div className="flex items-center gap-3 bg-sky-50 rounded-2xl p-3.5">
            <span className="w-12 h-12 rounded-full bg-white ring-[3px] ring-sky-500 flex items-center justify-center shrink-0 shadow"><img src="/logo-visarka.png" alt="" className="w-10 h-10" /></span>
            <p className="text-sm text-slate-700">Mientras estés conectado verás este botón encima de las demás apps. Cuando llegue un pedido te sale la alerta encima de todo; tócalo para volver a VISARKA.</p>
          </div>
          {permisoBurbuja && !permisoBurbuja.flotante && (
            <BotonMx onClick={pedirPermisoBurbuja} className="w-full">1. Permitir «Mostrar sobre otras apps»</BotonMx>
          )}
          {permisoBurbuja && !permisoBurbuja.bateria && (
            <BotonMx variante="claro" onClick={pedirSinRestriccionBateria} className="w-full">{permisoBurbuja.flotante ? '' : '2. '}Quitar la restricción de batería</BotonMx>
          )}
          <p className="text-xs text-slate-500 text-center">En los ajustes busca VISARKA Domiciliarios y activa el permiso; luego vuelve a la app.</p>
          <button type="button" onClick={cerrarPermisoBurbuja} className="w-full text-sm font-bold text-slate-500 py-2 cursor-pointer">Ahora no</button>
        </div>
      </Hoja>

      {/* Pedidos disponibles para este domiciliario según la distancia */}
      <Hoja abierta={listaAbierta && !alerta} onCerrar={() => setListaAbierta(false)} titulo="Pedidos disponibles" subtitulo="Pedidos cerca de ti que aún nadie ha tomado">
        <div className="space-y-3">
          {ofertas.map((g) => (
            <div key={g.id} className="relative">
              <span className="absolute -top-2 right-3 z-10 text-[10px] font-black bg-slate-950 text-white px-2 py-1 rounded-full flex items-center gap-1"><Clock3 size={11} /> Buscando a {g.radio} km</span>
              <TarjetaOferta grupo={g} pos={pos} aceptando={aceptando === g.id} onAceptar={() => aceptar(g)} onRechazar={() => descartar(g)} />
            </div>
          ))}
        </div>
      </Hoja>

      {grupoAlerta && <AlertaPedido grupo={grupoAlerta} pos={pos} inicio={alerta.inicio} aceptando={aceptando === grupoAlerta.id} onAceptar={() => aceptar(grupoAlerta)} onRechazar={() => descartar(grupoAlerta)} />}
      {modalEntrega}
      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
    </MarcoPanel>
  );
}
