import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { PackageSearch, Bike, Timer, Store } from 'lucide-react';
import { db } from '../components/firebase';
import { LogoMx, InsigniaEstado, Avatar } from './ui';
import MapaMx from './MapaMx';
import { LineaTiempo } from './PedidoDetalle';
import { ESTADOS, ms, minutosEstimados, distanciaKm, horaCorta } from './mx';
import { montosPedido, useCanalesPago } from './pagos';
import { TarjetaPagoCliente } from './PagoVisarka';

// Seguimiento público del envío (el cliente final lo abre desde WhatsApp).
export default function Seguimiento() {
  const { id } = useParams();
  const [p, setP] = useState(undefined);
  const canales = useCanalesPago();

  useEffect(() => onSnapshot(doc(db, 'mxPedidos', id), (d) => setP(d.exists() ? { id: d.id, ...d.data() } : null), () => setP(null)), [id]);

  const enCamino = p && ['asignado', 'en_tienda', 'recogido'].includes(p.estado);
  let eta = null;
  if (p?.estado === 'recogido') {
    const km = distanciaKm(p.posDomi || p.origen, p.destino) ?? p.distanciaKm;
    eta = minutosEstimados((km || 1) * 1.3) - 6;
  }

  return (
    <div className="min-h-dvh bg-[#f5f6fa]">
      <header className="bg-mx-noche text-white px-4 pt-5 pb-20 relative overflow-hidden">
        <div className="absolute inset-0 mx-rejilla opacity-50" />
        <div className="relative max-w-2xl mx-auto">
          <Link to="/mensajeria"><LogoMx claro /></Link>
          {p && (
            <div className="mt-6 mx-entrar">
              <p className="text-xs font-bold text-white/60">Pedido {p.guia} · {p.tiendaNombre}</p>
              <h1 className="text-2xl sm:text-3xl font-black mt-1">{ESTADOS[p.estado]?.txt}</h1>
              {eta != null && <p className="text-orange-300 font-extrabold mt-1 flex items-center gap-1.5"><Timer size={17} /> Llega en unos {Math.max(3, eta)} min</p>}
              {p.estado === 'entregado' && <p className="text-emerald-300 font-bold mt-1">Entregado a las {horaCorta(p.entregadoEn)}</p>}
            </div>
          )}
        </div>
      </header>
      <div className="max-w-2xl mx-auto px-4 -mt-12 pb-10 relative space-y-3">
        {p === undefined && <div className="vk-esqueleto h-72 rounded-3xl" />}
        {p === null && (
          <div className="bg-white rounded-3xl p-8 text-center shadow-xl">
            <PackageSearch size={36} className="mx-auto text-orange-500" />
            <p className="font-black text-lg mt-3">No encontramos este envío</p>
            <p className="text-sm text-slate-500">Revisa el enlace que te enviaron.</p>
          </div>
        )}
        {p && (
          <>
            <div className="bg-white rounded-3xl p-3 shadow-xl">
              <MapaMx className="h-56 sm:h-72"
                puntos={[{ ...p.origen, tipo: 'tienda', id: 't' }, { ...p.destino, tipo: 'destino', id: 'd', etiqueta: 'Tu entrega' }, enCamino && p.posDomi ? { ...p.posDomi, tipo: 'moto', id: 'm', latido: true } : null].filter(Boolean)}
                ruta={p.estado === 'recogido' && p.posDomi ? [p.posDomi, p.destino] : []} />
            </div>
            {p.domiciliarioNombre && (
              <div className="bg-slate-950 text-white rounded-3xl p-4 flex items-center gap-3 mx-entrar">
                <Avatar foto={p.domiciliarioFoto} nombre={p.domiciliarioNombre} className="w-12 h-12" />
                <div className="flex-1"><p className="text-[11px] text-white/60 flex items-center gap-1"><Bike size={12} /> Tu domiciliario</p><p className="font-black">{p.domiciliarioNombre.split(' ')[0]}</p><p className="text-xs text-white/60">{p.domiciliarioPlaca}</p></div>
              </div>
            )}
            {!['cancelado', 'rechazado'].includes(p.estado) && (() => { const m = montosPedido(p); return <TarjetaPagoCliente total={m.totalCliente} canales={canales?.canales || []} nota={canales?.nota} estado={m.pagoCliente} />; })()}
            <div className="bg-white rounded-3xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4"><p className="font-black">Estado del envío</p><InsigniaEstado estado={p.estado} /></div>
              <LineaTiempo pedido={p} />
            </div>
            <div className="bg-white rounded-3xl p-4 shadow-sm flex items-center gap-3 text-sm">
              <span className="w-10 h-10 rounded-xl bg-mx-suave text-orange-600 flex items-center justify-center"><Store size={18} /></span>
              <p className="text-slate-600">Enviado por <b className="text-slate-900">{p.tiendaNombre}</b>. Al recibir, entrega al domiciliario el <b>código de 4 dígitos</b> que te compartió la tienda.</p>
            </div>
            <p className="text-center text-[11px] text-slate-400">Actualizado en vivo · {ms(p.creadoEn) ? new Date(ms(p.creadoEn)).toLocaleDateString('es-CO') : ''}</p>
          </>
        )}
      </div>
    </div>
  );
}
