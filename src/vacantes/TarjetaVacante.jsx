import { Briefcase, Clock, MapPin, Users, Wallet } from 'lucide-react';
import { haceCuanto } from './vacantes';

const COLOR_CARGO = {
  Barbero: 'from-blue-600 to-cyan-500', Estilista: 'from-fuchsia-600 to-pink-500', Manicurista: 'from-rose-500 to-orange-400',
  Colorista: 'from-violet-600 to-indigo-500', Recepcionista: 'from-emerald-600 to-teal-500', Aprendiz: 'from-amber-500 to-yellow-400',
};

// Tarjeta de un clasificado de vacante (página principal y lista de vacantes).
export default function TarjetaVacante({ v, compacta = false }) {
  const grad = COLOR_CARGO[v.cargo] || 'from-slate-700 to-slate-500';
  return (
    <a href={`/vacantes/${v.id}`} className="vk-presion group block bg-white rounded-3xl ring-1 ring-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition overflow-hidden">
      <div className={`bg-gradient-to-r ${grad} px-4 py-3 flex items-center gap-3 text-white relative overflow-hidden`}>
        <span className="absolute -right-6 -top-8 w-24 h-24 rounded-full bg-white/15" />
        {v.barberiaFoto
          ? <img src={v.barberiaFoto} alt="" className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white/70 bg-white shrink-0" />
          : <span className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0"><Briefcase size={18} /></span>}
        <div className="min-w-0 relative">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-white/80">Se busca</p>
          <p className="text-lg font-black leading-tight truncate">{v.cargo}</p>
        </div>
        {v.cupos > 1 && <span className="ml-auto relative text-[10px] font-extrabold bg-white/25 rounded-full px-2 py-1 shrink-0">{v.cupos} cupos</span>}
      </div>
      <div className="p-4 space-y-2">
        <p className="text-sm font-extrabold text-slate-900 truncate">{v.barberiaNombre}</p>
        <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate"><MapPin size={13} className="text-blue-600 shrink-0" />{[v.barberiaBarrio, v.ciudad].filter(Boolean).join(', ') || v.pais}</p>
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-emerald-800 px-2 py-1 rounded-full"><Wallet size={12} />{v.pago || v.modalidad}</span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-1 rounded-full"><Clock size={12} />{v.jornada}</span>
        </div>
        {!compacta && v.descripcion && <p className="text-xs text-slate-600 line-clamp-2">{v.descripcion}</p>}
        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400 font-semibold">
          <span>{haceCuanto(v.creadoEn)}</span>
          <span className="flex items-center gap-1"><Users size={12} />{v.postulados || 0} {v.postulados === 1 ? 'postulado' : 'postulados'}</span>
        </div>
      </div>
    </a>
  );
}
