// Etiqueta pequeña y llamativa para el jefe de operaciones de VISARKA.
import { ShieldCheck } from 'lucide-react';
import './equipo.css';

export default function EtiquetaJefe({ className = '' }) {
  return (
    <span className={`vk-jefe inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-amber-950 ${className}`}>
      <ShieldCheck size={10} strokeWidth={3} /> Jefe de operaciones
    </span>
  );
}
