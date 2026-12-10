import React, { useState } from 'react';
import { ShieldAlert, Copy, Check, Wallet } from 'lucide-react';
import { cop } from './mx';

// Canales oficiales de pago de VISARKA con botón para copiar cada número.
export function ListaCanales({ canales = [], oscuro = false }) {
  const [copiado, setCopiado] = useState('');
  if (!canales.length) return <p className={`text-xs ${oscuro ? 'text-white/60' : 'text-slate-500'}`}>VISARKA aún no ha publicado sus canales de pago. Escríbenos por soporte.</p>;
  return (
    <ul className="space-y-1.5">
      {canales.map((c, i) => (
        <li key={`${c.tipo}-${i}`} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${oscuro ? 'bg-white/10' : 'bg-white ring-1 ring-slate-200'}`}>
          <Wallet size={16} className={oscuro ? 'text-cyan-300' : 'text-sky-600'} />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold opacity-70">{c.tipo}{c.titular ? ` · ${c.titular}` : ''}</p>
            <p className="font-black tabular-nums tracking-wide truncate">{c.numero}</p>
          </div>
          <button type="button" aria-label={`Copiar ${c.tipo}`} onClick={() => navigator.clipboard?.writeText(String(c.numero)).then(() => { setCopiado(c.numero); setTimeout(() => setCopiado(''), 1500); }).catch(() => {})}
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer ${oscuro ? 'bg-white/10' : 'bg-slate-100'}`}>{copiado === c.numero ? <Check size={15} /> : <Copy size={15} />}</button>
        </li>
      ))}
    </ul>
  );
}

// Aviso: el domiciliario nunca recibe dinero; el cliente paga a VISARKA.
export function AvisoSinEfectivo({ texto = 'El domiciliario no recibe dinero. El cliente le paga a VISARKA por sus canales oficiales.', className = '' }) {
  return (
    <div className={`rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 flex items-start gap-2.5 text-sm text-amber-900 ${className}`}>
      <ShieldAlert size={18} className="text-amber-600 shrink-0 mt-0.5" />
      <p>{texto}</p>
    </div>
  );
}

// Tarjeta para el cliente / la tienda: cuánto paga el cliente y a dónde.
export function TarjetaPagoCliente({ total, canales, nota, estado, oscuro = false, soloCanales = false }) {
  if (soloCanales) {
    return (
      <div className="rounded-3xl p-4 space-y-3 bg-sky-50 ring-1 ring-sky-200">
        <ListaCanales canales={canales} />
        {nota && <p className="text-xs text-slate-600">{nota}</p>}
        <p className="text-xs font-bold flex items-center gap-1.5 text-amber-700"><ShieldAlert size={14} /> Nunca le entregues dinero al domiciliario.</p>
      </div>
    );
  }
  return (
    <div className={`rounded-3xl p-4 space-y-3 ${oscuro ? 'bg-slate-950 text-white' : 'bg-sky-50 ring-1 ring-sky-200'}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={`text-xs font-bold ${oscuro ? 'text-white/60' : 'text-sky-800'}`}>{total > 0 ? 'Pago a VISARKA' : 'Pedido pago'}</p>
          <p className="text-2xl font-black tabular-nums">{total > 0 ? cop(total) : 'Ya está pago'}</p>
        </div>
        {estado === 'recibido' && <span className="text-[11px] font-black bg-emerald-500 text-white px-2.5 py-1 rounded-full flex items-center gap-1"><Check size={12} /> Pago recibido</span>}
        {estado === 'pendiente' && total > 0 && <span className="text-[11px] font-black bg-amber-400 text-slate-950 px-2.5 py-1 rounded-full">Pendiente</span>}
      </div>
      {total > 0 && estado !== 'recibido' && (
        <>
          <p className={`text-xs ${oscuro ? 'text-white/70' : 'text-slate-600'}`}>Se paga solo a los canales oficiales de VISARKA, puede ser cuando llega el pedido:</p>
          <ListaCanales canales={canales} oscuro={oscuro} />
          {nota && <p className={`text-xs ${oscuro ? 'text-white/70' : 'text-slate-600'}`}>{nota}</p>}
        </>
      )}
      <p className={`text-xs font-bold flex items-center gap-1.5 ${oscuro ? 'text-amber-300' : 'text-amber-700'}`}><ShieldAlert size={14} /> Nunca le entregues dinero al domiciliario.</p>
    </div>
  );
}
