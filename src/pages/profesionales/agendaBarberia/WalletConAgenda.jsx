import React, { Suspense, lazy, useState } from 'react';
import { CalendarDays, Wallet as IconoWallet, Loader2 } from 'lucide-react';

const AgendaBarberiaPro = lazy(() => import('./AgendaBarberiaPro'));
const LLAVE = 'vk-wallet-pestana';

// Barbero vinculado a una barbería: la Wallet se parte en Finanzas y la Agenda de la barbería.
export default function WalletConAgenda({ uid, barbero, children }) {
  const [pestana, setPestanaEstado] = useState(() => (sessionStorage.getItem(LLAVE) === 'agenda' ? 'agenda' : 'finanzas'));
  const [agendaVista, setAgendaVista] = useState(pestana === 'agenda');
  const setPestana = (p) => { setPestanaEstado(p); sessionStorage.setItem(LLAVE, p); if (p === 'agenda') setAgendaVista(true); };
  const opciones = [['finanzas', 'Finanzas', IconoWallet], ['agenda', 'Agenda', CalendarDays]];
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Wallet" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70">
        {opciones.map(([id, texto, Icono]) => (
          <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => setPestana(id)}
            className={`vk-presion py-2.5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${pestana === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
            <Icono size={16} /> {texto}
          </button>
        ))}
      </div>
      <div hidden={pestana !== 'finanzas'}>{children}</div>
      {agendaVista && (
        <div hidden={pestana !== 'agenda'}>
          <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-indigo-600" /></div>}>
            <AgendaBarberiaPro uid={uid} barbero={barbero} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
