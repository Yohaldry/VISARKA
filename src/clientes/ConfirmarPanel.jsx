import { ArrowRight, BarChart3, CalendarCheck, Check, Link2, Loader2, Scissors, Store, Unlink, Users, Wallet } from 'lucide-react';

const INFO = {
  barbero: {
    Icono: Scissors, color: 'from-sky-500 to-blue-600', titulo: '¿Iniciar tu panel de profesional?',
    texto: 'Tendrás tu propio panel de barbero con tu misma cuenta.',
    puntos: [[Wallet, 'Tus finanzas, quincenas y producido'], [CalendarCheck, 'Tu agenda y tu link de reservas'], [Scissors, 'Tus servicios y domicilios']],
    boton: 'Sí, iniciar mi panel de profesional',
  },
  establecimiento: {
    Icono: Store, color: 'from-violet-500 to-fuchsia-600', titulo: '¿Iniciar tu panel de administrador de establecimiento?',
    texto: 'Tendrás el panel para administrar tu barbería con tu misma cuenta.',
    puntos: [[CalendarCheck, 'Agenda de todo tu equipo y link con QR'], [Users, 'Barberos, clientes y vacantes'], [BarChart3, 'Finanzas, inventario y Marketplace']],
    boton: 'Sí, iniciar mi panel de establecimiento',
  },
};

// Confirmación antes de crear un panel y, si ya tenía el otro, la transición que los enlaza.
export default function ConfirmarPanel({ rol, enlazar, fase, cargando, onConfirmar, onEntrar, onCerrar }) {
  const info = INFO[rol];
  if (fase) return <Enlace listo={fase === 'listo'} cargando={cargando} onEntrar={onEntrar} />;
  const { Icono } = info;
  return (
    <div className="fixed inset-0 z-[96] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onPointerDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.dataset.fondo = '1'; }}
      onClick={(e) => { if (e.target === e.currentTarget && e.currentTarget.dataset.fondo) onCerrar(); e.currentTarget.dataset.fondo = ''; }}>
      <div className="vk-aparecer w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className={`relative bg-gradient-to-br ${info.color} px-5 pt-6 pb-5 text-white text-center overflow-hidden`}>
          <span className="absolute -right-10 -top-12 w-36 h-36 rounded-full bg-white/15" />
          <span className="vk-flotar relative mx-auto w-14 h-14 rounded-2xl bg-white/20 ring-1 ring-white/40 flex items-center justify-center"><Icono size={26} /></span>
          <h3 className="relative mt-3 text-lg font-black leading-tight">{info.titulo}</h3>
          <p className="relative mt-1 text-sm text-white/85">{info.texto}</p>
        </div>
        <div className="p-5 space-y-3">
          <ul className="space-y-2">
            {info.puntos.map(([I, t]) => (
              <li key={t} className="flex items-center gap-2.5 text-sm text-slate-700">
                <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><I size={16} /></span>{t}
              </li>
            ))}
          </ul>
          {enlazar && (
            <div className="rounded-2xl bg-gradient-to-r from-sky-50 to-violet-50 ring-1 ring-blue-100 p-3 flex gap-2.5">
              <Link2 size={18} className="text-blue-600 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-700">
                Ya tienes tu panel de {rol === 'barbero' ? 'establecimiento' : 'profesional'}. Los dos se <b>enlazarán en una sola vista</b>: administras tu barbería y tu trabajo como barbero desde el mismo lugar.
              </p>
            </div>
          )}
          <button type="button" onClick={onConfirmar} disabled={cargando}
            className="vk-presion w-full bg-vk text-white font-extrabold rounded-2xl py-3.5 flex items-center justify-center gap-2 disabled:opacity-60">
            {cargando ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />} {info.boton}
          </button>
          <button type="button" onClick={onCerrar} className="vk-presion w-full bg-slate-100 text-slate-700 font-bold rounded-2xl py-3">Ahora no</button>
        </div>
      </div>
    </div>
  );
}

// Transición: los dos paneles se acercan, se conectan y se funden en uno.
function Enlace({ listo, cargando, onEntrar }) {
  return (
    <div className="fixed inset-0 z-[96] flex items-center justify-center p-4 bg-gradient-to-br from-sky-50 via-white to-violet-50 overflow-hidden">
      <div aria-hidden className="absolute inset-0">
        <div className="vk-aurora absolute -top-32 -left-24 w-[26rem] h-[26rem] rounded-full bg-sky-300/40 blur-3xl" />
        <div className="vk-aurora absolute -bottom-32 -right-24 w-[26rem] h-[26rem] rounded-full bg-violet-300/40 blur-3xl" style={{ animationDelay: '-7s' }} />
      </div>
      <div className="relative w-full max-w-sm text-center">
        <div className={`relative h-40 mx-auto max-w-[18rem] ${listo ? 'vk-enlace-listo' : ''}`}>
          <span className="vk-enlace-linea absolute left-[22%] right-[22%] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-violet-500" />
          {!listo && [0, 1, 2].map((i) => <span key={i} className="vk-enlace-chispa absolute top-1/2 w-2.5 h-2.5 -mt-[5px] rounded-full bg-white ring-2 ring-blue-400" style={{ animationDelay: `${i * 0.45}s` }} />)}
          <span className="vk-enlace-izq absolute top-1/2 left-0 w-20 h-20 -mt-10 rounded-3xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex flex-col items-center justify-center shadow-xl shadow-violet-500/30">
            <Store size={26} /><span className="text-[9px] font-extrabold uppercase tracking-wider mt-1">Barbería</span>
          </span>
          <span className="vk-enlace-der absolute top-1/2 right-0 w-20 h-20 -mt-10 rounded-3xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex flex-col items-center justify-center shadow-xl shadow-sky-500/30">
            <Scissors size={26} /><span className="text-[9px] font-extrabold uppercase tracking-wider mt-1">Profesional</span>
          </span>
          <span className="vk-enlace-centro absolute left-1/2 top-1/2 w-24 h-24 -ml-12 -mt-12 rounded-full bg-vk text-white flex items-center justify-center shadow-2xl shadow-blue-500/40 ring-8 ring-white">
            <Check size={40} strokeWidth={3} />
          </span>
        </div>
        {!listo ? (
          <div className="vk-aparecer">
            <p className="text-xl font-black text-slate-900 flex items-center justify-center gap-2"><Link2 size={20} className="text-blue-600" /> Enlazando tus paneles…</p>
            <p className="mt-1 text-sm text-slate-600">Uniendo tu establecimiento y tu perfil de profesional en una sola vista.</p>
            <div className="mt-4 h-1.5 rounded-full bg-slate-200 overflow-hidden max-w-[14rem] mx-auto"><span className="vk-enlace-barra block h-full bg-vk rounded-full" /></div>
          </div>
        ) : (
          <div className="vk-aparecer">
            <p className="text-xl font-black text-slate-900">¡Paneles enlazados!</p>
            <p className="mt-1 text-sm text-slate-600">Desde tu panel de establecimiento manejas tu barbería y ves tu trabajo como barbero: agenda, producido y servicios.</p>
            <div className="mt-3 rounded-2xl bg-white ring-1 ring-slate-200 p-3 flex gap-2.5 text-left">
              <Unlink size={17} className="text-slate-500 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600">¿Quieres separarlos más adelante? Solo tienes que <b>desvincularte de tu establecimiento</b> desde tu panel de profesional.</p>
            </div>
            <button type="button" onClick={onEntrar} disabled={cargando}
              className="vk-presion mt-4 w-full bg-vk text-white font-extrabold rounded-2xl py-3.5 flex items-center justify-center gap-2 disabled:opacity-60 shadow-lg shadow-sky-500/30">
              {cargando ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />} Entrar a mi panel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
