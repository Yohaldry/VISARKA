import React from 'react';
import { signOut } from 'firebase/auth';
import { ShieldOff, LogOut } from 'lucide-react';
import { auth } from './firebase';

// Pantalla que ve un barbero o una barbería cuando el administrador de VISARKA
// inhabilitó su cuenta: no puede usar su panel hasta que lo habiliten de nuevo.
export default function CuentaInhabilitada({ tipo = 'cuenta', motivo = '' }) {
  const salir = async () => {
    try { await signOut(auth); } finally { window.location.href = '/login'; }
  };
  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-6 text-center">
      <div className="max-w-sm">
        <span className="w-16 h-16 mx-auto rounded-3xl bg-rose-50 text-rose-600 ring-1 ring-rose-100 flex items-center justify-center"><ShieldOff size={28} /></span>
        <h1 className="text-xl font-black text-slate-900 mt-4">Tu {tipo} está inhabilitada</h1>
        <p className="text-sm text-slate-500 mt-1.5">El equipo de VISARKA suspendió temporalmente el acceso a este panel. Comunícate con VISARKA para revisar tu caso.</p>
        {motivo && <p className="text-sm text-rose-700 bg-rose-50 rounded-2xl px-3 py-2 mt-3"><b>Motivo:</b> {motivo}</p>}
        <button type="button" onClick={salir} className="vk-presion mt-5 inline-flex items-center gap-2 bg-slate-900 text-white font-extrabold text-sm px-5 py-3 rounded-full cursor-pointer"><LogOut size={16} /> Cerrar sesión</button>
      </div>
    </div>
  );
}
