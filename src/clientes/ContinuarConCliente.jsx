import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ArrowRight, Loader2, UserRound } from 'lucide-react';
import { authCliente } from '../components/firebase';
import { continuarConCuentaCliente } from './pasarRol';

// Tarjeta para los accesos de barbero, barbería, domiciliario y tienda: si en este
// dispositivo hay una cuenta de cliente abierta, se sigue con ella sin volver a escribir
// el correo y la contraseña. Debajo queda el formulario para entrar con otra cuenta.
export default function ContinuarConCliente({ rolNombre, onContinuar, oscuro = false, claseBoton = '', sesionAbierta = '' }) {
  const [usuario, setUsuario] = useState(authCliente.currentUser);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => onAuthStateChanged(authCliente, setUsuario), []);
  // Si en este acceso ya hay otra cuenta abierta, no se mezcla con la del cliente.
  if (!usuario || (sesionAbierta && sesionAbierta !== usuario.uid)) return null;

  const continuar = async () => {
    setCargando(true);
    setError('');
    try {
      const u = await continuarConCuentaCliente();
      await onContinuar?.(u);
    } catch (e) {
      console.error(e);
      setError('No pudimos usar tu cuenta. Entra con tu correo y contraseña.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className={`rounded-2xl p-4 mb-4 ring-1 ${oscuro ? 'bg-white/5 ring-white/15' : 'bg-sky-50 ring-sky-200'}`}>
      <div className="flex items-center gap-3">
        <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${oscuro ? 'bg-white/10 text-sky-300' : 'bg-white text-blue-700 ring-1 ring-sky-200'}`}><UserRound size={18} /></span>
        <div className="min-w-0">
          <p className={`text-[11px] font-bold uppercase tracking-wider ${oscuro ? 'text-sky-300' : 'text-blue-700'}`}>Tu cuenta VISARKA</p>
          <p className={`text-sm font-extrabold truncate ${oscuro ? 'text-white' : 'text-slate-900'}`}>{usuario.email}</p>
        </div>
      </div>
      <button type="button" onClick={continuar} disabled={cargando}
        className={`vk-presion w-full mt-3 py-3 rounded-xl text-sm font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${claseBoton || 'bg-vk shadow-lg shadow-sky-500/25'}`}>
        {cargando ? <Loader2 size={16} className="animate-spin" /> : <>Continuar como {rolNombre} con esta cuenta <ArrowRight size={16} /></>}
      </button>
      {error && <p role="alert" className="text-xs font-semibold text-rose-600 mt-2">{error}</p>}
      <p className={`text-[11px] text-center mt-2.5 ${oscuro ? 'text-white/50' : 'text-slate-500'}`}>¿Es otra cuenta? Entra abajo con su correo y contraseña.</p>
    </div>
  );
}
