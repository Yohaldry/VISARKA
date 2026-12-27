import React, { useState } from 'react';
import { Crown, Check, Lock, Clock3, Receipt, Bike, ScanFace, Tag, Wallet, X, Sparkles } from 'lucide-react';
import { Modal, Boton } from '../../barberias/ui';
import { ModalPago, Felicitacion } from '../../barberias/Membresia';
import CanjearCodigo from '../../equipo/CanjearCodigo';
import {
  PLAN_PRO, WHATSAPP_SOPORTE, estadoBarbero, usePagosBarbero, enviarPagoBarbero, useTasaDolar, aPesos, usd, fechaLarga,
} from '../../barberias/membresia';

/*
  Membresía VISARKA Pro del barbero (US$5 al mes).
  Gratis: Finanzas y servicios internos. Pro: domicilios, link de reservas, servicios externos,
  asesoría visagista y citas propias en la agenda.
*/
const pesos = (n) => (n ? `$${Math.round(n).toLocaleString('es-CO')}` : '—');
const ESTADO_PAGO = {
  pendiente: ['Pendiente por aprobación', 'bg-sky-100 text-sky-800'],
  aprobado: ['Aprobado', 'bg-emerald-100 text-emerald-800'],
  rechazado: ['Rechazado', 'bg-rose-100 text-rose-800'],
};

// Ventana cuando el barbero toca algo que es parte de Pro.
export function ModalPro({ que, onIr, onCerrar }) {
  return (
    <Modal titulo={`${que} es parte de VISARKA Pro`} onCerrar={onCerrar}
      pie={<Boton className="w-full py-3" onClick={onIr}><Crown size={16} /> Activar Pro · {usd(PLAN_PRO.usd)} al mes</Boton>}>
      <div className="text-center space-y-3">
        <span className="w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-900 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30"><Crown size={28} /></span>
        <p className="text-sm text-slate-600">Todo el panel de VISARKA es gratis. Solo la asesoría visagista con escáner facial es parte de Pro.</p>
      </div>
    </Modal>
  );
}

// Domicilios inhabilitados: son gratis, pero solo con el check azul. Explica el porqué y qué hacer.
export function BloqueoDomicilios({ children, onIrInicio }) {
  return (
    <div className="space-y-3">
      <div className="vk-aparecer rounded-[1.75rem] bg-[#0a1124] text-white p-5 relative overflow-hidden">
        <span className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-2xl" />
        <span className="absolute -left-10 -bottom-12 w-40 h-40 rounded-full bg-gradient-to-br from-fuchsia-600/30 to-orange-400/20 blur-2xl" />
        <div className="relative flex items-start gap-3">
          <span className="relative w-12 h-12 rounded-2xl bg-white/10 text-cyan-300 flex items-center justify-center shrink-0">
            <Bike size={22} /><span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-700 ring-2 ring-[#0a1124] flex items-center justify-center"><Lock size={10} /></span>
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-black uppercase tracking-[0.18em] text-cyan-300">Domicilios inhabilitados</p>
            <p className="font-black text-lg leading-tight mt-0.5">Verifica tu perfil para recibir domicilios</p>
          </div>
        </div>
        <p className="relative text-sm text-white/75 mt-3">
          Los domicilios en VISARKA son <b className="text-white">gratis</b>, pero solo para perfiles con el <b className="text-sky-300">check azul</b>.
          Así los clientes saben que quien llega a su casa es un profesional real, con datos y experiencia comprobados.
        </p>
        <div className="relative mt-3 rounded-2xl bg-white/5 ring-1 ring-white/10 p-3">
          <p className="text-[11px] font-black uppercase tracking-wider text-white/60">Qué tienes que hacer</p>
          <ol className="mt-1.5 space-y-1 text-[13px] text-white/85">
            <li><b className="text-white">1.</b> Cumple los requisitos del check azul (abajo te mostramos cuáles te faltan).</li>
            <li><b className="text-white">2.</b> Al completarlos, tu check azul se activa solo.</li>
            <li><b className="text-white">3.</b> Tus domicilios se habilitan y apareces para los clientes cercanos.</li>
          </ol>
        </div>
      </div>
      {children}
      {onIrInicio && (
        <button type="button" onClick={onIrInicio} className="vk-presion w-full text-sm font-bold text-blue-700 bg-blue-50 ring-1 ring-blue-200 rounded-2xl px-4 py-3 cursor-pointer">
          Ver mis requisitos en Inicio
        </button>
      )}
    </div>
  );
}

// Tarjeta que reemplaza una sección de Pro cuando no está activa.
export function BloqueoPro({ Icono = Lock, titulo, texto, onIr }) {
  return (
    <div className="rounded-[1.75rem] bg-[#0a1124] text-white p-6 text-center relative overflow-hidden">
      <span className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-2xl" />
      <span className="relative w-14 h-14 rounded-2xl bg-white/10 text-cyan-300 flex items-center justify-center mx-auto"><Icono size={24} /></span>
      <p className="relative font-black text-lg mt-3">{titulo}</p>
      <p className="relative text-sm text-white/70 mt-1 max-w-sm mx-auto">{texto}</p>
      <button type="button" onClick={onIr} className="vk-presion relative mt-4 bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-black text-sm px-5 py-3 rounded-2xl inline-flex items-center gap-2 cursor-pointer"><Crown size={16} /> Activar Pro · {usd(PLAN_PRO.usd)} al mes</button>
    </div>
  );
}

// Pantalla de la membresía: estado, plan Pro, pago y pagos enviados.
export function VistaPro({ uid, barbero, onCerrar, onAviso, onIrPerfil }) {
  const estado = estadoBarbero(barbero || {});
  const pagos = usePagosBarbero(uid);
  const pendiente = pagos.find((p) => p.estado === 'pendiente');
  const { tasa } = useTasaDolar();
  const [pagar, setPagar] = useState(false);
  return (
    <div className="vk-capa fixed inset-0 z-[85] bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label="Membresía VISARKA Pro" className="w-full sm:max-w-lg bg-slate-50 rounded-t-[2rem] sm:rounded-[2rem] max-h-[92dvh] overflow-y-auto shadow-2xl">
        {estado.activa ? (
          <Felicitacion claseExtra="rounded-t-[2rem]" titulo="Eres usuario VISARKA Pro" subtitulo="Gozas de los siguientes beneficios:"
            beneficios={PLAN_PRO.incluye} vence={estado.vence} dias={estado.dias} pendiente={pendiente}
            onRenovar={() => setPagar(true)} renovarTexto="Renovar 1 mes" onCerrar={onCerrar} />
        ) : (
        <section className="relative overflow-hidden bg-[#0a1124] text-white p-6 rounded-t-[2rem] sm:rounded-t-[2rem]">
          <span className="absolute -right-20 -top-24 w-72 h-72 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-3xl" />
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          <span className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-900 flex items-center justify-center shadow-lg shadow-amber-500/30"><Crown size={26} /></span>
          <p className="relative text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300 mt-4">Membresía VISARKA</p>
          <h2 className="relative text-2xl font-black mt-0.5">{estado.activa ? 'VISARKA Pro activo' : 'Pasa a VISARKA Pro'}</h2>
          <p className="relative text-sm text-white/70 mt-1">
            {estado.activa ? `Vigente hasta el ${fechaLarga(estado.vence)} (${estado.dias} día${estado.dias === 1 ? '' : 's'}).`
              : estado.vencida ? `Tu Pro venció el ${fechaLarga(estado.vence)}. Renueva para volver a usar la asesoría visagista.`
                : 'Asesora a tus clientes con escáner facial y ficha técnica por menos de lo que cuesta un corte.'}
          </p>
          {pendiente && <p className="relative mt-4 rounded-2xl bg-white/10 ring-1 ring-white/15 p-3 text-sm flex items-center gap-2"><Clock3 size={18} className="text-cyan-300 shrink-0" /> Tu pago está en revisión. Te avisamos aquí cuando se apruebe.</p>}
        </section>
        )}

        <div className="p-4 sm:p-5 space-y-4">
          <CanjearCodigo tipo="profesional" id={uid} perfil={barbero || {}} compacto />
          {!estado.activa && (<>
          <article className="rounded-[1.75rem] bg-white ring-1 ring-slate-200 p-5">
            <div className="flex items-end gap-1.5">
              <span className="text-5xl font-black tracking-tight tabular-nums text-slate-900">{usd(PLAN_PRO.usd)}</span>
              <span className="text-sm font-bold mb-1.5 text-slate-500">/ mes</span>
            </div>
            <p className="text-xs font-bold text-blue-700 mt-1">{tasa ? `≈ ${pesos(aPesos(PLAN_PRO.usd, tasa))} COP hoy` : 'Calculando en pesos…'}</p>
            <ul className="mt-4 space-y-2.5">
              {PLAN_PRO.incluye.map((x) => (
                <li key={x} className="flex items-start gap-2.5 text-sm text-slate-700"><span className="w-5 h-5 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5"><Check size={13} strokeWidth={3} /></span>{x}</li>
              ))}
            </ul>
            <button type="button" disabled={Boolean(pendiente)} onClick={() => setPagar(true)}
              className="vk-presion mt-5 w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/30 disabled:opacity-50 disabled:cursor-not-allowed">
              <Crown size={16} /> {pendiente ? 'Pago en revisión' : estado.activa ? 'Renovar Pro' : 'Comprar membresía'}
            </button>
            <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1.5"><Sparkles size={13} className="text-amber-500" /> Tu primer pago cubre 2 meses. Después, cada pago cubre 1 mes.</p>
          </article>

          <div className="rounded-3xl bg-white ring-1 ring-slate-200 p-4">
            <p className="font-black text-slate-900 text-sm">Gratis para siempre</p>
            <ul className="mt-2 grid grid-cols-2 gap-2 text-xs font-bold text-slate-700">
              <li className="flex items-center gap-1.5"><Wallet size={14} className="text-emerald-600" /> Finanzas y agenda</li>
              <li className="flex items-center gap-1.5"><Tag size={14} className="text-emerald-600" /> Servicios y combos</li>
              <li className="flex items-center gap-1.5"><Bike size={14} className="text-emerald-600" /> Domicilios · con check azul</li>
              <li className="flex items-center gap-1.5 text-slate-400"><ScanFace size={14} /> Visagismo · Pro</li>
            </ul>
          </div>
          </>)}

          <section className="bg-white rounded-3xl ring-1 ring-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2"><Receipt size={16} className="text-blue-600" /><h3 className="font-black text-slate-900 text-sm">Tus pagos</h3></div>
            {pagos.length ? (
              <ul className="divide-y divide-slate-100">
                {pagos.map((p) => (
                  <li key={p.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-slate-900 text-sm">Pro · {p.cop ? pesos(p.cop) : usd(p.usd)}</p>
                      <p className="text-[11px] text-slate-500">{p.creadoEn?.toDate ? fechaLarga(p.creadoEn.toDate()) : 'Ahora'}{p.estado === 'aprobado' && p.meses ? ` · ${p.meses} mes${p.meses > 1 ? 'es' : ''}` : ''}{p.estado === 'rechazado' && p.motivo ? ` · ${p.motivo}` : ''}</p>
                    </div>
                    <span className={`text-[11px] font-black px-2.5 py-1 rounded-full ${ESTADO_PAGO[p.estado]?.[1]}`}>{ESTADO_PAGO[p.estado]?.[0]}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500 text-center py-6">Aún no has enviado pagos.</p>}
          </section>
          <a href={`https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent('Hola, tengo una pregunta sobre la membresía VISARKA Pro.')}`} target="_blank" rel="noreferrer" className="block text-center text-sm font-bold text-blue-700 pb-2">¿Dudas con tu pago? Escríbenos por WhatsApp</a>
        </div>
      </div>
      {pagar && (
        <ModalPago plan="pro" primero={!estado.pagos} descuento={barbero?.embajadorDescuento} enviar={(t, foto) => enviarPagoBarbero({ uid, nombre: barbero?.nombre, tasa: t, foto, descuento: !estado.pagos ? barbero?.embajadorDescuento : 0, embajadorId: barbero?.embajadorId })}
          onCerrar={() => setPagar(false)} onAviso={onAviso} />
      )}
    </div>
  );
}
