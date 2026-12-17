// Revisión de pagos en línea: el establecimiento ve el comprobante que subió el cliente y lo aprueba o lo rechaza.
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ReceiptText, XCircle } from 'lucide-react';
import { Modal, Vacio } from './ui';
import { MODOS_PAGO, MOTIVOS_RECHAZO, aprobarPago, leerComprobante, pagoPendiente, rechazarPago } from './pagosCita';
import { clienteDe, fechaLarga, pesos, servicioDe } from './utilBarberia';

export function RevisionPago({ cita, onListo, onAviso, compacto = false }) {
  const pago = cita.pago || {};
  const [foto, setFoto] = useState(undefined);
  const [ampliada, setAmpliada] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const pendiente = pagoPendiente(cita);

  useEffect(() => {
    let vivo = true;
    if (!pago.modo || pago.modo === 'establecimiento') return undefined;
    leerComprobante(cita.id).then((c) => vivo && setFoto(c?.foto || '')).catch(() => vivo && setFoto(''));
    return () => { vivo = false; };
  }, [cita.id, pago.modo]);

  if (!pago.modo) return null;
  if (pago.modo === 'establecimiento') {
    return <p className="text-xs font-bold text-slate-600 bg-slate-50 ring-1 ring-slate-200 rounded-2xl px-3 py-2">Paga en el establecimiento</p>;
  }

  const hacer = async (fn, aviso) => {
    setOcupado(true);
    try { await fn(); onAviso?.(aviso); onListo?.(); } catch (e) { console.error(e); onAviso?.('No se pudo guardar. Intenta de nuevo.'); } finally { setOcupado(false); }
  };
  const color = pago.estado === 'aprobado' ? 'bg-emerald-50 ring-emerald-200' : pago.estado === 'rechazado' ? 'bg-rose-50 ring-rose-200' : 'bg-amber-50 ring-amber-200';

  return (
    <div className={`rounded-2xl ring-1 p-3 space-y-2.5 ${color}`}>
      <div className="flex items-start gap-2">
        <ReceiptText size={17} className="shrink-0 mt-0.5 text-slate-700" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-slate-900">{MODOS_PAGO[pago.modo] || 'Pago'} · {pesos(pago.monto)}</p>
          <p className="text-xs text-slate-600">{pago.metodoNombre || pago.metodo || 'Pago en línea'} · {pago.estado === 'aprobado' ? 'Aprobado' : pago.estado === 'rechazado' ? `Rechazado: ${pago.motivo || ''}` : 'Pendiente por aprobar'}</p>
        </div>
      </div>
      {foto === undefined ? (
        <p className="text-xs text-slate-500 flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" /> Cargando comprobante…</p>
      ) : foto ? (
        <button type="button" onClick={() => setAmpliada(true)} className="block cursor-zoom-in">
          <img src={foto} alt="Comprobante de pago" className={`${compacto ? 'h-24' : 'h-36'} rounded-xl object-contain bg-white ring-1 ring-slate-200`} />
        </button>
      ) : (
        <p className="text-xs font-bold text-slate-500">El cliente no subió comprobante. Pídeselo por WhatsApp.</p>
      )}
      {pendiente && !rechazando && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={ocupado} onClick={() => setRechazando(true)} className="vk-presion rounded-full bg-white ring-1 ring-rose-200 text-rose-700 py-2 text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"><XCircle size={15} /> Rechazar</button>
          <button type="button" disabled={ocupado} onClick={() => hacer(() => aprobarPago(cita), 'Pago aprobado: la cita quedó confirmada')} className="vk-presion rounded-full bg-emerald-600 text-white py-2 text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">{ocupado ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Aprobar</button>
        </div>
      )}
      {pendiente && rechazando && (
        <div className="space-y-2">
          <p className="text-xs font-black text-rose-800">¿Por qué lo rechazas? La cita saldrá de la agenda.</p>
          <div className="flex flex-wrap gap-1.5">
            {MOTIVOS_RECHAZO.map((m) => (
              <button key={m} type="button" onClick={() => setMotivo(m)} className={`text-xs font-bold rounded-full px-2.5 py-1 ring-1 cursor-pointer ${motivo === m ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-rose-800 ring-rose-200'}`}>{m}</button>
            ))}
          </div>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value.slice(0, 120))} placeholder="Escribe el motivo" className="w-full bg-white ring-1 ring-rose-200 rounded-xl px-3 py-2 text-sm outline-none" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setRechazando(false); setMotivo(''); }} className="vk-presion rounded-full bg-white ring-1 ring-slate-200 py-2 text-sm font-extrabold text-slate-700 cursor-pointer">Volver</button>
            <button type="button" disabled={ocupado || !motivo.trim()} onClick={() => hacer(() => rechazarPago(cita, motivo.trim()), 'Pago rechazado: la cita salió de la agenda')} className="vk-presion rounded-full bg-rose-600 disabled:opacity-50 text-white py-2 text-sm font-extrabold cursor-pointer">Rechazar pago</button>
          </div>
        </div>
      )}
      {ampliada && foto && (
        <div className="fixed inset-0 z-[120] bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setAmpliada(false)}>
          <img src={foto} alt="Comprobante de pago ampliado" className="max-h-full max-w-full rounded-2xl" />
        </div>
      )}
    </div>
  );
}

export function ModalPagos({ citas, onCerrar, onAviso }) {
  const lista = citas.filter(pagoPendiente).sort((a, b) => `${a.fecha}`.localeCompare(`${b.fecha}`));
  return (
    <Modal titulo="Pagos por aprobar" subtitulo="Revisa cada comprobante. Al aprobarlo, la cita queda confirmada; si lo rechazas, sale de la agenda." onCerrar={onCerrar}>
      {lista.length === 0 ? (
        <Vacio Icono={CheckCircle2} titulo="Todo al día" texto="No hay pagos esperando tu revisión." />
      ) : (
        <ul className="space-y-3">
          {lista.map((c) => (
            <li key={c.id} className="space-y-1.5">
              <p className="text-sm font-black text-slate-900">{clienteDe(c)} <span className="font-semibold text-slate-500">· {fechaLarga(c.fecha)} · {c.hora}</span></p>
              <p className="text-xs text-slate-500 -mt-1">{servicioDe(c)}</p>
              <RevisionPago cita={c} onAviso={onAviso} compacto />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
