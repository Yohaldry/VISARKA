import React, { Suspense, lazy, useState } from 'react';
import { Bike, CalendarDays, Wallet as IconoWallet, Loader2, Crown, Lock } from 'lucide-react';

const AgendaBarberiaPro = lazy(() => import('./AgendaBarberiaPro'));

/*
  Pestaña «Finanzas y agenda» del profesional:
  - Finanzas: la Wallet de siempre.
  - Agenda › Calendario: todo en un solo calendario (barbería, clientes propios, domicilios, registros y horas libres).
  - Agenda › Domicilios: solicitudes, servicios en curso y horas para domicilio (lo pinta el panel, porque queda montado).
*/
export default function WalletConAgenda({ uid, barbero, pro = true, onPro, onVerPro, pestana, sub, onPestana, onSub, pendientes = 0, children }) {
  const [agendaVista, setAgendaVista] = useState(pestana === 'agenda' && sub === 'calendario');
  if (pestana === 'agenda' && sub === 'calendario' && !agendaVista) setAgendaVista(true);
  const opciones = [['finanzas', 'Finanzas', IconoWallet, 0], ['agenda', 'Agenda', CalendarDays, pendientes]];
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Finanzas y agenda" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70">
        {opciones.map(([id, texto, Icono, n]) => (
          <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => onPestana(id)}
            className={`vk-presion relative py-2.5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${pestana === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
            <Icono size={16} /> {texto}
            {n > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center">{n}</span>}
          </button>
        ))}
      </div>
      {pestana === 'agenda' && (
        <div role="tablist" aria-label="Agenda" className="flex gap-1.5">
          {[['calendario', 'Calendario', CalendarDays, 0], ['domicilios', 'Domicilios', Bike, pendientes]].map(([id, texto, Icono, n]) => (
            <button key={id} type="button" role="tab" aria-selected={sub === id} onClick={() => onSub(id)}
              className={`vk-presion flex-1 h-9 rounded-full text-[13px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ring-1 transition-colors ${sub === id ? (id === 'domicilios' ? 'bg-orange-500 text-white ring-orange-500' : 'bg-indigo-600 text-white ring-indigo-600') : 'bg-white text-slate-600 ring-slate-200'}`}>
              <Icono size={15} /> {texto}{id === 'domicilios' && !pro && <Lock size={12} />}
              {n > 0 && <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center ${sub === id ? 'bg-white text-orange-600' : 'bg-emerald-500 text-white'}`}>{n}</span>}
            </button>
          ))}
        </div>
      )}
      {!pro && pestana === 'finanzas' && (
        <div className="flex justify-end">
          <button type="button" onClick={onVerPro} aria-label="Estás en el plan Gratis. Ver VISARKA Pro"
            className="vk-presion inline-flex items-center gap-1.5 rounded-full bg-slate-100 ring-1 ring-slate-200 pl-1 pr-3 py-1 text-xs font-bold text-slate-600 cursor-pointer">
            <span className="rounded-full bg-white ring-1 ring-slate-200 px-2 py-0.5 text-[11px] font-black text-slate-700">Plan Gratis</span>
            <Crown size={13} className="text-amber-500" /> Pro
          </button>
        </div>
      )}
      <div hidden={pestana !== 'finanzas'}>{children}</div>
      {agendaVista && (
        <div hidden={!(pestana === 'agenda' && sub === 'calendario')}>
          <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-indigo-600" /></div>}>
            <AgendaBarberiaPro uid={uid} barbero={barbero} pro={pro} onPro={onPro} onDomicilios={() => onSub('domicilios')} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
