import React from 'react';
import { Link } from 'react-router-dom';
import { Store, Bike, ArrowRight, Wallet, Clock3, PackageCheck } from 'lucide-react';

// Banners publicitarios de Mensajería Express: para tiendas y para domiciliarios.
export default function BannersMx({ compacto = false }) {
  return (
    <div className="grid md:grid-cols-2 gap-3 sm:gap-4">
      <Link to="/mensajeria/acceso?rol=tienda&modo=registro" className="group relative overflow-hidden rounded-[1.75rem] bg-mx-noche text-white p-5 sm:p-7 min-h-[13rem] flex flex-col justify-between ring-1 ring-white/10 shadow-xl shadow-slate-900/20 vk-presion">
        <div className="absolute inset-0 mx-rejilla opacity-60 pointer-events-none" />
        <div className="absolute -right-10 -bottom-12 w-52 h-52 rounded-full bg-mx opacity-30 blur-2xl pointer-events-none group-hover:opacity-45 transition-opacity" />
        <svg className="absolute right-4 top-4 w-28 sm:w-36 opacity-90 mx-flotar pointer-events-none" viewBox="0 0 140 110" fill="none" aria-hidden="true">
          <rect x="18" y="34" width="70" height="56" rx="8" fill="url(#gTienda)" />
          <path d="M18 46h70" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
          <path d="M44 34v-6a9 9 0 0118 0v6" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path className="mx-ruta" d="M92 70 C 112 70, 112 40, 132 40" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" />
          <circle cx="132" cy="40" r="5" fill="#ffb020" />
          <defs><linearGradient id="gTienda" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ff8a00" /><stop offset="1" stopColor="#e11d74" /></linearGradient></defs>
        </svg>
        <div className="relative max-w-[17rem] sm:max-w-xs">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.2em] uppercase text-orange-300"><Store size={13} /> Tiendas y emprendimientos</span>
          <h3 className="text-xl sm:text-2xl font-black leading-tight mt-2">¿Tienes una tienda o emprendimiento?</h3>
          <p className="text-sm text-white/75 mt-1.5"><b className="text-white">Tú vendes, nosotros entregamos</b> tus pedidos a tus clientes, rápido y sin complicaciones.</p>
        </div>
        <div className="relative flex flex-wrap items-center gap-3 mt-4">
          <span className="inline-flex items-center gap-2 bg-mx text-white font-extrabold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-orange-600/30">Ingresa aquí <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" /></span>
          {!compacto && <span className="text-[11px] text-white/60 flex items-center gap-1"><PackageCheck size={13} /> Sigue cada envío en vivo</span>}
        </div>
      </Link>

      <Link to="/mensajeria/acceso?rol=domiciliario&modo=registro" className="group relative overflow-hidden rounded-[1.75rem] bg-mx text-white p-5 sm:p-7 min-h-[13rem] flex flex-col justify-between shadow-xl shadow-orange-600/25 vk-presion">
        <div className="absolute inset-0 mx-rejilla opacity-40 pointer-events-none" />
        <div className="absolute -left-12 -top-16 w-56 h-56 rounded-full bg-white/15 pointer-events-none" />
        <svg className="absolute right-3 bottom-3 w-32 sm:w-40 mx-flotar pointer-events-none" viewBox="0 0 160 100" fill="none" aria-hidden="true">
          <path d="M6 84h36M14 74h22M2 64h26" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
          <circle cx="48" cy="78" r="16" stroke="#fff" strokeWidth="5" />
          <circle cx="128" cy="78" r="16" stroke="#fff" strokeWidth="5" />
          <path d="M48 78l22-30h34l24 30M70 48l-6-12h-12M100 48l10-18h14" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="78" y="16" width="30" height="24" rx="4" fill="#0a1024" />
          <path d="M78 26h30" stroke="#ffb020" strokeWidth="2" />
        </svg>
        <div className="relative max-w-[17rem] sm:max-w-xs">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.2em] uppercase text-white/85"><Bike size={13} /> Domiciliarios</span>
          <h3 className="text-xl sm:text-2xl font-black leading-tight mt-2">¿Tienes moto? Entrega pedidos y genera ingresos</h3>
          <p className="text-sm text-white/85 mt-1.5">Con <b>VISARKA Mensajería Express</b> tú eliges cuándo conectarte y qué pedidos aceptar.</p>
        </div>
        <div className="relative flex flex-wrap items-center gap-3 mt-4">
          <span className="inline-flex items-center gap-2 bg-slate-950 text-white font-extrabold text-sm px-4 py-2.5 rounded-xl shadow-lg">Ingresa aquí <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" /></span>
          {!compacto && <span className="text-[11px] text-white/85 flex items-center gap-1"><Wallet size={13} /> Ganancias diarias <Clock3 size={13} className="ml-1" /> Tu horario</span>}
        </div>
      </Link>
    </div>
  );
}
