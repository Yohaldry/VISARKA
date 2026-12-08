import React, { useEffect, useState } from 'react';
import { Check, Phone, MessageCircle, Copy, Store, MapPin, Package, Bike, KeyRound, Star, ExternalLink, Link2 } from 'lucide-react';
import { Hoja, InsigniaEstado, Avatar } from './ui';
import MapaMx from './MapaMx';
import { LINEA_TIEMPO, TAMANOS, cop, horaCorta, fechaCorta, ms, linkWhatsApp, linkPuntoGoogle } from './mx';
import { leerPrivado, calificarPedido } from './datosMx';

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

// Detalle completo de un pedido. `vista`: 'tienda' | 'admin'.
export default function PedidoDetalle({ pedido, abierto, onCerrar, vista = 'tienda', acciones }) {
  const [cliente, setCliente] = useState(null);
  const [codigo, setCodigo] = useState(null);
  const [copiado, setCopiado] = useState('');

  useEffect(() => {
    if (!abierto || !pedido?.id) return;
    let vivo = true;
    setCliente(null);
    setCodigo(null);
    leerPrivado(pedido.id, 'cliente').then((c) => vivo && setCliente(c)).catch(() => {});
    leerPrivado(pedido.id, 'codigo').then((c) => vivo && setCodigo(c?.codigo || null)).catch(() => {});
    return () => { vivo = false; };
  }, [abierto, pedido?.id]);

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
  const mensajeCliente = `Hola${cliente?.nombre ? ` ${cliente.nombre.split(' ')[0]}` : ''}, tu pedido de ${pedido.tiendaNombre} va con VISARKA Mensajería Express.\nSíguelo aquí: ${linkSeguimiento(pedido.id)}${codigo ? `\nCódigo de entrega: ${codigo} (dáselo al domiciliario al recibir).` : ''}`;

  return (
    <Hoja abierta={abierto} onCerrar={onCerrar} titulo={`Pedido ${pedido.guia || ''}`} subtitulo={`${fechaCorta(pedido.creadoEn)} · ${horaCorta(pedido.creadoEn)}`} ancho="max-w-2xl" pie={acciones}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <InsigniaEstado estado={pedido.estado} />
          {pedido.loteId && <span className="text-[11px] font-extrabold bg-violet-50 text-violet-700 ring-1 ring-violet-200 px-2.5 py-1 rounded-full">Ruta agrupada</span>}
          {pedido.recaudo > 0 && <span className="text-[11px] font-extrabold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 px-2.5 py-1 rounded-full">Cobrar {cop(pedido.recaudo)}</span>}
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
            <div className="flex-1 min-w-0"><p className="text-[11px] font-bold text-white/60 flex items-center gap-1"><Bike size={12} /> Domiciliario</p><p className="font-extrabold truncate">{pedido.domiciliarioNombre}</p><p className="text-xs text-white/60">{pedido.domiciliarioPlaca}</p></div>
            {pedido.domiciliarioTelefono && <>
              <a href={`tel:${pedido.domiciliarioTelefono}`} aria-label="Llamar al domiciliario" className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center"><Phone size={17} /></a>
              <a href={linkWhatsApp(pedido.domiciliarioTelefono, `Hola, te escribo por el pedido ${pedido.guia}`)} target="_blank" rel="noreferrer" aria-label="WhatsApp al domiciliario" className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center"><MessageCircle size={17} /></a>
            </>}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[['Tarifa', cop(pedido.tarifa)], ['Distancia', `${(pedido.distanciaKm || 0).toFixed(1)} km`], ['Cobro al cliente', pedido.recaudo ? cop(pedido.recaudo) : 'No'], vista === 'admin' ? ['Pago domiciliario', cop(pedido.ganancia)] : ['Valor declarado', pedido.valorDeclarado ? cop(pedido.valorDeclarado) : '—']].map(([k, v]) => (
            <div key={k} className="bg-slate-50 rounded-xl py-2.5 px-2"><p className="text-[10px] font-bold text-slate-500">{k}</p><p className="font-black text-sm">{v}</p></div>
          ))}
        </div>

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

        {pedido.prueba?.foto && (
          <div><p className="text-xs font-bold text-slate-500 mb-1.5">Foto de entrega</p><img src={pedido.prueba.foto} alt="Prueba de entrega" className="rounded-2xl max-h-64 object-cover" /></div>
        )}
        {pedido.estado === 'entregado' && (
          <p className="text-xs text-slate-500">Entregado {pedido.prueba?.tipo === 'codigo' ? 'con código de entrega' : pedido.prueba?.tipo === 'foto' ? 'con foto de evidencia' : ''}{pedido.prueba?.recibio ? ` · Recibió: ${pedido.prueba.recibio}` : ''}</p>
        )}

        {vista === 'tienda' && pedido.estado === 'entregado' && (
          <div className="rounded-2xl ring-1 ring-slate-200 p-3.5 text-center">
            <p className="text-sm font-extrabold">{pedido.calificacion ? 'Calificaste al domiciliario' : '¿Cómo te fue con el domiciliario?'}</p>
            <div className="flex justify-center gap-1.5 mt-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" disabled={!!pedido.calificacion} onClick={() => calificarPedido(pedido.id, n)} aria-label={`${n} estrellas`} className="cursor-pointer disabled:cursor-default">
                  <Star size={28} className={n <= (pedido.calificacion || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
                </button>
              ))}
            </div>
          </div>
        )}

        <button type="button" onClick={() => copiar(pedido.guia, 'guia')} className="text-xs font-bold text-slate-500 flex items-center gap-1 cursor-pointer"><Copy size={12} /> {copiado === 'guia' ? 'Guía copiada' : `Guía ${pedido.guia}`} · {ms(pedido.creadoEn) ? fechaCorta(pedido.creadoEn) : ''}</button>
      </div>
    </Hoja>
  );
}
