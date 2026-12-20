// Cuentas de administradora: ocultan el teléfono y el correo de los clientes en el panel.
import { createContext, useContext } from 'react';

export const PrivacidadContext = createContext({ ocultarContacto: false });
export const useOcultarContacto = () => useContext(PrivacidadContext).ocultarContacto;

// Muestra el contacto solo al dueño; a la administradora le muestra puntos.
export function Contacto({ children, oculto = '•••• reservado' }) {
  return useOcultarContacto() ? <span className="italic text-slate-400">{oculto}</span> : children;
}
// Contenido que solo ve el dueño (por ejemplo, exportar clientes).
export function SoloDueno({ children, mostrar = false }) {
  return useOcultarContacto() && !mostrar ? null : children;
}
