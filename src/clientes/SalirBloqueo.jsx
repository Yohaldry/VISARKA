import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import ConfirmarSalida from './ConfirmarSalida';

// Enlace discreto para cerrar sesión desde una ventana obligatoria que cubre el panel.
export default function SalirBloqueo({ className = '' }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)}
        className={`mx-auto flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer ${className}`}>
        <LogOut size={13} /> Cerrar sesión
      </button>
      <ConfirmarSalida abierto={abierto} onCancelar={() => setAbierto(false)} />
    </>
  );
}
