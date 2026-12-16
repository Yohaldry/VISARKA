import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { LOGO_VISARKA, nombreCompleto } from './cuentaCliente';
import { iniciales } from './profesionalesInfo';

// Barra superior de las vistas públicas para clientes.
export default function BarraCliente({ sesion, onEntrar, onVolver, claro = false }) {
  const navigate = useNavigate();
  const fondo = claro ? 'bg-white ring-1 ring-slate-200 text-slate-800' : 'bg-white/15 ring-1 ring-white/25 text-white';
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" onClick={onVolver || (() => navigate('/'))} className={`vk-presion flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer ${fondo}`}>
        {onVolver && <ArrowLeft size={16} />}
        <span className="w-6 h-6 rounded-lg bg-white p-0.5"><img src={LOGO_VISARKA} alt="" className="w-full h-full object-contain" /></span>
        <span className="text-xs font-extrabold tracking-widest">VISARKA</span>
      </button>
      {sesion?.usuario ? (
        <button type="button" onClick={() => navigate('/cliente')} className={`vk-presion flex items-center gap-2 pl-1 pr-3 py-1 rounded-full cursor-pointer ${fondo}`}>
          <span className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center ${claro ? 'bg-vk text-white' : 'bg-white text-blue-700'}`}>{sesion.perfil ? iniciales(nombreCompleto(sesion.perfil)) : '•'}</span>
          <span className="text-xs font-bold">Mi cuenta</span>
        </button>
      ) : sesion?.cargando ? <span /> : (
        <button type="button" onClick={onEntrar} className={`vk-presion text-xs font-extrabold px-3.5 py-2 rounded-full cursor-pointer ${claro ? 'bg-vk text-white' : 'bg-white text-blue-800'}`}>Iniciar sesión</button>
      )}
    </div>
  );
}
