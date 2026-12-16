import React, { useState } from 'react';
import { ShieldOff, LogOut, RefreshCw, Loader2, Moon } from 'lucide-react';
import { cerrarTodo } from '../clientes/pasarRol';
import { db } from './firebase';
import { reactivarCuenta, DIAS_DEPURACION } from './actividad';

// Pantalla que ve un profesional o un establecimiento con la cuenta inhabilitada.
// Si fue por inactividad (depuración de 60 días), puede reactivarla él mismo al instante.
export default function CuentaInhabilitada({ tipo = 'cuenta', motivo = '', coleccion, id, porInactividad = false }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const salir = async () => {
    try { await cerrarTodo(); } finally { window.location.href = '/'; }
  };
  const reactivar = async () => {
    setEnviando(true); setError('');
    try { await reactivarCuenta(db, coleccion, id); } catch (e) { console.error(e); setError('No se pudo reactivar. Revisa tu conexión e inténtalo de nuevo.'); setEnviando(false); }
  };
  const inactiva = porInactividad && coleccion && id;
  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-6 text-center">
      <div className="max-w-sm">
        <span className={`w-16 h-16 mx-auto rounded-3xl ring-1 flex items-center justify-center ${inactiva ? 'bg-amber-50 text-amber-600 ring-amber-100' : 'bg-rose-50 text-rose-600 ring-rose-100'}`}>{inactiva ? <Moon size={28} /> : <ShieldOff size={28} />}</span>
        <h1 className="text-xl font-black text-slate-900 mt-4">{inactiva ? `Tu ${tipo} está en pausa` : `Tu ${tipo} está inhabilitada`}</h1>
        {inactiva ? (
          <p className="text-sm text-slate-500 mt-1.5">Como no hubo movimiento en los últimos {DIAS_DEPURACION} días, VISARKA pausó esta cuenta. Solicita la reactivación y vuelves a tu panel de inmediato, con todos tus datos.</p>
        ) : (
          <p className="text-sm text-slate-500 mt-1.5">El equipo de VISARKA suspendió temporalmente el acceso a este panel. Comunícate con VISARKA para revisar tu caso.</p>
        )}
        {motivo && !inactiva && <p className="text-sm text-rose-700 bg-rose-50 rounded-2xl px-3 py-2 mt-3"><b>Motivo:</b> {motivo}</p>}
        {error && <p role="alert" className="text-sm text-rose-700 bg-rose-50 rounded-2xl px-3 py-2 mt-3">{error}</p>}
        {inactiva && (
          <button type="button" onClick={reactivar} disabled={enviando} className="vk-presion mt-5 w-full inline-flex items-center justify-center gap-2 bg-vk text-white font-extrabold text-sm px-5 py-3.5 rounded-full cursor-pointer disabled:opacity-60 shadow-lg shadow-sky-500/25">
            {enviando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Solicitar reactivación
          </button>
        )}
        <button type="button" onClick={salir} className={`vk-presion mt-3 inline-flex items-center gap-2 font-extrabold text-sm px-5 py-3 rounded-full cursor-pointer ${inactiva ? 'text-slate-600' : 'bg-slate-900 text-white mt-5'}`}><LogOut size={16} /> Cerrar sesión</button>
      </div>
    </div>
  );
}
