import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogOut } from 'lucide-react';
import { cerrarTodo } from './pasarRol';

// Al cerrar sesión desde cualquier panel se vuelve a la pantalla que pregunta a qué panel entrar.
export const RUTA_ACCESO = '/acceso';

export async function cerrarSesionYElegir() {
  await cerrarTodo();
  window.location.assign(RUTA_ACCESO);
}

// Confirmación con estilo VISARKA antes de cerrar la sesión.
export default function ConfirmarSalida({ abierto, onCancelar, texto = 'Tendrás que volver a entrar con tu correo y contraseña.', alSalir = cerrarSesionYElegir }) {
  const [saliendo, setSaliendo] = useState(false);
  useEffect(() => {
    if (!abierto) return undefined;
    const esc = (e) => { if (e.key === 'Escape' && !saliendo) onCancelar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [abierto, saliendo, onCancelar]);
  if (!abierto) return null;
  const confirmar = async () => {
    setSaliendo(true);
    try { await alSalir(); } catch { setSaliendo(false); }
  };
  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="titulo-salir">
      <button type="button" aria-label="Cancelar" onClick={saliendo ? undefined : onCancelar} className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm vk-aparecer cursor-default" />
      <div className="vk-aparecer relative w-full max-w-sm overflow-hidden rounded-[2rem] bg-white shadow-2xl ring-1 ring-slate-200 text-center p-6 pt-7">
        <span className="absolute -right-14 -top-14 w-44 h-44 rounded-full bg-gradient-to-br from-sky-300/40 to-violet-300/40 blur-2xl" aria-hidden="true" />
        <span className="relative mx-auto w-16 h-16 rounded-3xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/30"><LogOut size={26} /></span>
        <h2 id="titulo-salir" className="relative mt-4 text-xl font-black text-slate-900">¿Seguro que quieres cerrar sesión?</h2>
        <p className="relative mt-1 text-sm text-slate-500">{texto}</p>
        <div className="relative mt-6 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onCancelar} disabled={saliendo} className="vk-presion py-3.5 rounded-2xl bg-slate-100 text-slate-800 font-extrabold text-sm cursor-pointer disabled:opacity-50">Quedarme</button>
          <button type="button" onClick={confirmar} disabled={saliendo} className="vk-presion py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-extrabold text-sm shadow-lg shadow-rose-500/25 cursor-pointer disabled:opacity-70">{saliendo ? 'Cerrando…' : 'Sí, cerrar sesión'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
