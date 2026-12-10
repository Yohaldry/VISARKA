import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Phone, MessageCircle, Copy, Store, MapPin, Package, Bike, KeyRound, Star, ExternalLink, Link2, Camera, X } from 'lucide-react';
import { Hoja, InsigniaEstado, Avatar } from './ui';
import MapaMx from './MapaMx';
import { LINEA_TIEMPO, TAMANOS, cop, horaCorta, fechaCorta, ms, linkWhatsApp, linkPuntoGoogle, promedioReputacion } from './mx';
import { leerPrivado, calificarPedido, useReputacion } from './datosMx';
import { montosPedido, useCanalesPago, mensajePagoCliente, marcarPagoCliente } from './pagos';
import { TarjetaPagoCliente } from './PagoVisarka';

export function LineaTiempo({ pedido }) {
  const final = ['rechazado', 'cancelado'].includes(pedido.estado);
  const idx = LINEA_TIEMPO.findIndex(([e]) => e === pedido.estado);
  return (
    <ol className="relative space-y-0">
      {LINEA_TIEMPO.map(([estado, txt, campo], i) => {
        const hecho = !final && (i <= idx || (estado === 'pendiente'));
        const actual = !final && i === idx && estado !== 'entregado';
        return (
          <li key={estado} className="relative flex gap-3 pb-4 last:pb-0">
            {i < LINEA_TIEMPO.length - 1 && <span className={`absolute left-[11px] top-6 bottom-0 w-0.5 ${!final && i < idx ? 'bg-orange-400' : 'bg-slate-200'}`} />}
            <span className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${hecho ? 'bg-mx text-white' : 'bg-white ring-2 ring-slate-200'} ${actual ? 'mx-latido' : ''}`}>
              {hecho && <Check size={13} strokeWidth={3} />}
            </span>
            <div className="flex-1 flex justify-between gap-2 -mt-0.5">
              <p className={`text-sm ${hecho ? 'font-extrabold text-slate-900' : 'text-slate-400 font-semibold'}`}>{txt}</p>
              <span className="text-xs text-slate-500 tabular-nums">{horaCorta(pedido[campo])}</span>
            </div>
          </li>
        );
      })}
      {final && <li className="mt-3 text-sm font-bold text-rose-700 bg-rose-50 rounded-xl px-3 py-2">{pedido.estado === 'rechazado' ? 'Rechazado' : 'Cancelado'}{pedido.motivo ? `: ${pedido.motivo}` : ''}</li>}
    </ol>
  );
}

export const linkSeguimiento = (id) => `${window.location.origin}/mensajeria/seguimiento/${id}`;

// Estrellas y servicios finalizados de un domiciliario (para que la tienda sepa quién va).
export function ReputacionDomi({ uid, claro = false }) {
  const r = useReputacion(uid);
  if (!r) return null;
  const prom = promedioReputacion(r);
  return (
    <p className={`text-xs font-bold flex items-center gap-1.5 flex-wrap ${claro ? 'text-white/80' : 'text-slate-600'}`}>
      <span className="flex items-center gap-0.5 text-amber-400"><Star size={12} className="fill-amber-400" /> {prom ? prom.toFixed(1) : 'Nuevo'}</span>
      {prom ? <span className={claro ? 'text-white/50' : 'text-slate-400'}>({r.calificaciones})</span> : null}
      <span className={claro ? 'text-white/40' : 'text-slate-300'}>·</span>
      <span>{r.finalizados || 0} servicio{r.finalizados === 1 ? '' : 's'} finalizado{r.finalizados === 1 ? '' : 's'}</span>
    </p>
  );
}

// La tienda califica al domiciliario con estrellas y un comentario.
function Calificar({ pedido }) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const hecha = !!pedido.calificacion;
  const valor = hecha ? pedido.calificacion : estrellas;
  const etiquetas = ['', 'Muy malo', 'Malo', 'Regular', 'Bueno', '¡Excelente!'];
  const enviar = async () => {
    setError('');
    setEnviando(true);
    try { await calificarPedido(pedido, estrellas, comentario); } catch (e) { console.error(e); setError('No pudimos guardar la calificación. Intenta de nuevo.'); } finally { setEnviando(false); }
  };
  return (
    <div className="rounded-2xl ring-1 ring-amber-200 bg-amber-50/50 p-4 text-center">
      <p className="text-sm font-extrabold">{hecha ? `Calificaste a ${pedido.domiciliarioNombre?.split(' ')[0] || 'el domiciliario'}` : `¿Cómo te fue con ${pedido.domiciliarioNombre?.split(' ')[0] || 'el domiciliario'}?`}</p>
      <div className="flex justify-center gap-1.5 mt-2" role="radiogroup" aria-label="Calificación">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={valor === n} disabled={hecha} onClick={() => setEstrellas(n)} aria-label={`${n} estrellas`} className="vk-presion cursor-pointer disabled:cursor-default">
            <Star size={32} className={n <= valor ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
          </button>
        ))}
      </div>
      {valor > 0 && <p className="text-xs font-bold text-amber-700 mt-1">{etiquetas[valor]}</p>}
      {hecha ? (
        pedido.comentarioCalificacion && <p className="mt-2 text-sm text-slate-600 italic">“{pedido.comentarioCalificacion}”</p>
      ) : estrellas > 0 && (
        <div className="mt-3 space-y-2 text-left">
          <textarea rows={3} maxLength={500} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Cuéntanos cómo fue el servicio (opcional)"
            aria-label="Comentario sobre el domiciliario" className="w-full rounded-xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-amber-400 outline-none px-3 py-2.5 text-[16px] sm:text-sm resize-none" />
          {error && <p role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
          <button type="button" disabled={enviando} onClick={enviar} className="vk-presion w-full bg-slate-950 text-white font-extrabold text-sm py-3 rounded-xl disabled:opacity-60 cursor-pointer">{enviando ? 'Enviando…' : 'Enviar calificación'}</button>
        </div>
      )}
    </div>
  );
}

// Detalle completo de un pedido. `vista`: 'tienda' | 'admin'.
export default function PedidoDetalle({ pedido, abierto, onCerrar, vista = 'tienda', acciones }) {
  const [evidencia, setEvidencia] = useState(null);
  const [fotoGrande, setFotoGrande] = useState(false);
  const [cliente, setCliente] = useState(null);
  const [codigo, setCodigo] = useState(null);
  const [copiado, setCopiado] = useState('');
  const canalesPago = useCanalesPago();
  const [marcando, setMarcando] = useState(false);

  useEffect(() => {
    if (!abierto || !pedido?.id) return;
    let vivo = true;
    setCliente(null);
    setCodigo(null);
    setEvidencia(null);
    if (pedido.estado === 'entregado') leerPrivado(pedido.id, 'evidencia').then((e) => vivo && setEvidencia(e)).catch(() => {});
    leerPrivado(pedido.id, 'cliente').then((c) => vivo && setCliente(c)).catch(() => {});
    leerPrivado(pedido.id, 'codigo').then((c) => vivo && setCodigo(c?.codigo || null)).catch(() => {});
    return () => { vivo = false; };
  }, [abierto, pedido?.id, pedido?.estado]);

  if (!pedido) return null;
  const copiar = async (texto, clave) => {
    try { await navigator.clipboard.writeText(texto); setCopiado(clave); setTimeout(() => setCopiado(''), 1600); } catch { /* sin portapapeles */ }
  };
  const t = TAMANOS[pedido.tamano] || TAMANOS.pequeno;
  const puntos = [
    { ...pedido.origen, tipo: 'tienda', etiqueta: pedido.tiendaNombre, id: 'o' },
    { ...pedido.destino, tipo: 'destino', etiqueta: pedido.destinoBarrio || pedido.destinoZona, id: 'd' },
    pedido.posDomi && ['asignado', 'en_tienda', 'recogido'].includes(pedido.estado) ? { ...pedido.posDomi, tipo: 'moto', etiqueta: pedido.domiciliarioNombre?.split(' ')[0], id: 'm', latido: true } : null,
  ].filter(Boolean);
  const m = montosPedido(pedido);
  const pagoTxt = mensajePagoCliente({ total: m.totalCliente, canales: canalesPago?.canales || [], nota: canalesPago?.nota });
  const mensajeCliente = `Hola${cliente?.nombre ? ` ${cliente.nombre.split(' ')[0]}` : ''}, tu pedido de ${pedido.tiendaNombre} va con VISARKA Mensajería Express.\nSíguelo aquí: ${linkSeguimiento(pedido.id)}${codigo ? `\nCódigo de entrega: ${codigo} (dáselo al domiciliario al recibir).` : ''}\n${pagoTxt}`;

  return (
    <Hoja abierta={abierto} onCerrar={onCerrar} titulo={`Pedido ${pedido.guia || ''}`} subtitulo={`${fechaCorta(pedido.creadoEn)} · ${horaCorta(pedido.creadoEn)}`} ancho="max-w-2xl" pie={acciones}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <InsigniaEstado estado={pedido.estado} />
          {pedido.loteId && <span className="text-[11px] font-extrabold bg-violet-50 text-violet-700 ring-1 ring-violet-200 px-2.5 py-1 rounded-full">Ruta agrupada</span>}
          {m.totalCliente > 0 && <span className="text-[11px] font-extrabold bg-sky-50 text-sky-700 ring-1 ring-sky-200 px-2.5 py-1 rounded-full">Cliente paga {cop(m.totalCliente)} a VISARKA</span>}
        </div>

        <MapaMx puntos={puntos} ruta={[pedido.origen, pedido.posDomi && pedido.estado === 'recogido' ? pedido.posDomi : null, pedido.destino].filter(Boolean)} className="h-52 sm:h-64" />

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-2xl ring-1 ring-slate-200 p-3.5 space-y-3">
            <div className="flex gap-2.5"><span className="w-8 h-8 rounded-lg bg-slate-950 text-white flex items-center justify-center shrink-0"><Store size={15} /></span>
              <div className="min-w-0 text-sm"><p className="text-[11px] font-bold text-slate-500">Recoger en</p><p className="font-extrabold">{pedido.tiendaNombre}</p><p className="text-slate-600 text-xs">{pedido.tiendaDireccion} · {pedido.tiendaZona}</p></div></div>
            <div className="flex gap-2.5"><span className="w-8 h-8 rounded-lg bg-mx text-white flex items-center justify-center shrink-0"><MapPin size={15} /></span>
              <div className="min-w-0 text-sm"><p className="text-[11px] font-bold text-slate-500">Entregar a</p>
                <p className="font-extrabold">{cliente?.nombre || 'Cliente'}</p>
                <p className="text-slate-600 text-xs">{cliente?.direccion ? `${cliente.direccion} · ` : ''}{pedido.destinoBarrio ? `${pedido.destinoBarrio}, ` : ''}{pedido.destinoZona}</p>
                {cliente?.indicaciones && <p className="text-xs text-slate-500 mt-0.5">“{cliente.indicaciones}”</p>}
                {cliente?.telefono && <a href={`tel:${cliente.telefono}`} className="text-xs font-bold text-orange-600">{cliente.telefono}</a>}
                <a href={linkPuntoGoogle(pedido.destino)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[11px] font-bold text-slate-500 mt-1">Ver en Google Maps <ExternalLink size={11} /></a>
              </div></div>
            <div className="flex gap-2.5"><span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"><Package size={15} /></span>
              <div className="text-sm"><p className="text-[11px] font-bold text-slate-500">Paquete</p><p className="font-extrabold">{t.icono} {t.txt}</p>{pedido.descripcion && <p className="text-xs text-slate-600">{pedido.descripcion}</p>}</div></div>
          </div>
          <div className="rounded-2xl ring-1 ring-slate-200 p-3.5"><LineaTiempo pedido={pedido} /></div>
        </div>

        {pedido.domiciliarioId && (
          <div className="rounded-2xl bg-slate-950 text-white p-3.5 flex items-center gap-3">
            <Avatar foto={pedido.domiciliarioFoto} nombre={pedido.domiciliarioNombre} className="w-12 h-12" />
            <div className="flex-1 min-w-0"><p className="text-[11px] font-bold text-white/60 flex items-center gap-1"><Bike size={12} /> Domiciliario</p><p className="font-extrabold truncate">{pedido.domiciliarioNombre}</p><ReputacionDomi uid={pedido.domiciliarioId} claro /><p className="text-xs text-white/60">{pedido.domiciliarioPlaca}</p></div>
            {pedido.domiciliarioTelefono && <>
              <a href={`tel:${pedido.domiciliarioTelefono}`} aria-label="Llamar al domiciliario" className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center"><Phone size={17} /></a>
              <a href={linkWhatsApp(pedido.domiciliarioTelefono, `Hola, te escribo por el pedido ${pedido.guia}`)} target="_blank" rel="noreferrer" aria-label="WhatsApp al domiciliario" className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center"><MessageCircle size={17} /></a>
            </>}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[['Tarifa', cop(pedido.tarifa)], ['Distancia', `${(pedido.distanciaKm || 0).toFixed(1)} km`], ['Cliente paga', m.totalCliente ? cop(m.totalCliente) : 'Nada'], vista === 'admin' ? ['Pago domiciliario', cop(pedido.ganancia)] : ['VISARKA te paga', cop(Math.max(0, m.pagoTienda))]].map(([k, v]) => (
            <div key={k} className="bg-slate-50 rounded-xl py-2.5 px-2"><p className="text-[10px] font-bold text-slate-500">{k}</p><p className="font-black text-sm">{v}</p></div>
          ))}
        </div>

        {vista === 'admin' && (
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['A la tienda', cop(m.pagoTienda), pedido.liquidadoTienda], ['Al domiciliario', cop(pedido.ganancia), pedido.liquidadoDomi], ['Ganancia VISARKA', cop(m.gananciaVisarka), null]].map(([k, v, ok]) => (
              <div key={k} className="bg-sky-50 rounded-xl py-2.5 px-2"><p className="text-[10px] font-bold text-sky-800">{k}</p><p className="font-black text-sm">{v}</p>{ok !== null && <p className={`text-[10px] font-bold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>{ok ? 'Pagado' : 'Pendiente'}</p>}</div>
            ))}
          </div>
        )}

        {!['cancelado', 'rechazado'].includes(pedido.estado) && (
          <div className="space-y-2">
            <TarjetaPagoCliente total={m.totalCliente} canales={canalesPago?.canales || []} nota={canalesPago?.nota} estado={m.pagoCliente} />
            {vista === 'admin' && m.totalCliente > 0 && (
              <button type="button" disabled={marcando} onClick={async () => { setMarcando(true); try { await marcarPagoCliente(pedido.id, m.pagoCliente !== 'recibido'); } finally { setMarcando(false); } }}
                className={`vk-presion w-full text-sm font-extrabold py-2.5 rounded-xl cursor-pointer disabled:opacity-60 ${m.pagoCliente === 'recibido' ? 'bg-slate-100 text-slate-700' : 'bg-emerald-600 text-white'}`}>
                {m.pagoCliente === 'recibido' ? 'Deshacer: pago no recibido' : 'Marcar pago del cliente recibido'}
              </button>
            )}
          </div>
        )}

        {codigo && !['entregado', 'cancelado', 'rechazado'].includes(pedido.estado) && (
          <div className="rounded-2xl bg-mx-suave ring-1 ring-orange-200 p-3.5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-mx text-white flex items-center justify-center"><KeyRound size={18} /></span>
              <div className="flex-1"><p className="text-[11px] font-bold text-orange-800">Código de entrega para tu cliente</p><p className="text-2xl font-black tracking-[0.35em] text-slate-950">{codigo}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <a href={cliente?.telefono ? linkWhatsApp(cliente.telefono, mensajeCliente) : `https://wa.me/?text=${encodeURIComponent(mensajeCliente)}`} target="_blank" rel="noreferrer" className="vk-presion bg-emerald-600 text-white text-xs font-extrabold py-2.5 rounded-xl flex items-center justify-center gap-1.5"><MessageCircle size={15} /> Enviar al cliente</a>
              <button type="button" onClick={() => copiar(linkSeguimiento(pedido.id), 'link')} className="vk-presion bg-white ring-1 ring-orange-200 text-slate-800 text-xs font-extrabold py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer">{copiado === 'link' ? <Check size={15} /> : <Link2 size={15} />} {copiado === 'link' ? 'Copiado' : 'Copiar seguimiento'}</button>
            </div>
          </div>
        )}

        {(evidencia?.foto || pedido.prueba?.foto) && (
          <div>
            <p className="text-xs font-bold text-slate-500 mb-1.5 flex items-center gap-1.5"><Camera size={13} /> Foto de soporte de la entrega</p>
            <button type="button" onClick={() => setFotoGrande(true)} className="block w-full cursor-zoom-in" aria-label="Ver foto de entrega en grande">
              <img src={evidencia?.foto || pedido.prueba.foto} alt="Lugar de entrega" className="rounded-2xl w-full max-h-64 object-cover ring-1 ring-slate-200" />
            </button>
            {evidencia?.subidoEn && <p className="text-[11px] text-slate-400 mt-1">Tomada al entregar · {fechaCorta(evidencia.subidoEn)} {horaCorta(evidencia.subidoEn)}</p>}
          </div>
        )}
        {fotoGrande && (evidencia?.foto || pedido.prueba?.foto) && createPortal(
          <div className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-3" onClick={() => setFotoGrande(false)} role="dialog" aria-label="Foto de entrega">
            <img src={evidencia?.foto || pedido.prueba.foto} alt="Lugar de entrega" className="max-w-full max-h-full rounded-xl" />
            <button type="button" onClick={() => setFotoGrande(false)} aria-label="Cerrar" className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"><X size={20} /></button>
          </div>,
          document.body,
        )}
        {pedido.estado === 'entregado' && (
          <p className="text-xs text-slate-500">Entregado {pedido.prueba?.tipo === 'foto_codigo' ? 'con foto y código de entrega' : pedido.prueba?.tipo === 'codigo' ? 'con código de entrega' : pedido.prueba?.tipo === 'foto' ? 'con foto de evidencia' : ''}{(evidencia?.recibio || pedido.prueba?.recibio) ? ` · Recibió: ${evidencia?.recibio || pedido.prueba.recibio}` : ''}</p>
        )}

        {pedido.estado === 'entregado' && pedido.domiciliarioId && (vista === 'tienda' ? <Calificar pedido={pedido} /> : pedido.calificacion ? (
          <p className="text-sm text-slate-600"><b className="text-amber-600">{pedido.calificacion}★</b>{pedido.comentarioCalificacion ? ` · “${pedido.comentarioCalificacion}”` : ''}</p>
        ) : null)}

        <button type="button" onClick={() => copiar(pedido.guia, 'guia')} className="text-xs font-bold text-slate-500 flex items-center gap-1 cursor-pointer"><Copy size={12} /> {copiado === 'guia' ? 'Guía copiada' : `Guía ${pedido.guia}`} · {ms(pedido.creadoEn) ? fechaCorta(pedido.creadoEn) : ''}</button>
      </div>
    </Hoja>
  );
}
