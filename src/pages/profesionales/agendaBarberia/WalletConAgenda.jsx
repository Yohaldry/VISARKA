import React, { Suspense, lazy, useState } from 'react';
import { Bike, CalendarDays, Wallet as IconoWallet, Loader2, Lock } from 'lucide-react';

const AgendaBarberiaPro = lazy(() => import('./AgendaBarberiaPro'));

/*
  Pestaña «Finanzas y agenda» del profesional:
  - Finanzas: la Wallet de siempre.
  - Agenda › Calendario: todo en un solo calendario (barbería, clientes propios, domicilios, registros y horas libres).
  - Agenda › Domicilios: solicitudes, servicios en curso y horas para domicilio (lo pinta el panel, porque queda montado).
*/
const CABECERAS = {
  finanzas: ['Finanzas', 'Tus registros manuales y lo que facturas en tu establecimiento.', IconoWallet, 'from-emerald-500 to-teal-600'],
  calendario: ['Agenda', 'Todo lo registrado en un calendario: citas, finanzas y domicilios.', CalendarDays, 'from-indigo-500 to-violet-600'],
  domicilios: ['Domicilios', 'Solicitudes de clientes, servicios en curso y tus horas a domicilio.', Bike, 'from-orange-500 to-rose-500'],
};

export default function WalletConAgenda({ uid, barbero, pro = true, onPro, onVerPro, pestana, sub, onPestana, onSub, pendientes = 0, sinPestanas = false, children }) {
  const [agendaVista, setAgendaVista] = useState(pestana === 'agenda' && sub === 'calendario');
  if (pestana === 'agenda' && sub === 'calendario' && !agendaVista) setAgendaVista(true);
  const opciones = [['finanzas', 'Finanzas', IconoWallet, 0], ['agenda', 'Agenda', CalendarDays, pendientes]];
  const cab = CABECERAS[pestana === 'finanzas' ? 'finanzas' : sub] || CABECERAS.finanzas;
  return (
    <div className="space-y-3">
      {sinPestanas && pestana !== 'finanzas' && (
        <div key={cab[0]} className="vk-aparecer flex items-center gap-3 px-1 pt-1">
          <span className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${cab[3]} text-white flex items-center justify-center shadow-md shrink-0`}>{React.createElement(cab[2], { size: 21 })}</span>
          <div className="min-w-0">
            <h1 className="text-lg font-black text-slate-900 leading-tight flex items-center gap-1.5">{cab[0]}{cab[0] === 'Domicilios' && !pro && <Lock size={14} className="text-slate-400" />}</h1>
            <p className="text-xs text-slate-500 font-medium leading-snug">{cab[1]}</p>
          </div>
        </div>
      )}
      {!sinPestanas && <div role="tablist" aria-label="Finanzas y agenda" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70">
        {opciones.map(([id, texto, Icono, n]) => (
          <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => onPestana(id)}
            className={`vk-presion relative py-2.5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${pestana === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
            <Icono size={16} /> {texto}
            {n > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center">{n}</span>}
          </button>
        ))}
      </div>}
      {!sinPestanas && pestana === 'agenda' && (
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
      <div hidden={pestana !== 'finanzas'}>{children}</div>
      {agendaVista && (
        <div hidden={!(pestana === 'agenda' && sub === 'calendario')}>
          <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-indigo-600" /></div>}>
            <AgendaBarberiaPro uid={uid} barbero={barbero} pro={pro} onPro={onPro} onDomicilios={() => onSub('domicilios')}
              onRegistroManual={(h) => { onPestana('finanzas'); setTimeout(() => window.dispatchEvent(new CustomEvent('vk-registrar-manual', { detail: { fecha: h?.fecha || '' } })), 80); }} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
