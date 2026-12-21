// Etiqueta pequeña y llamativa para los embajadores de VISARKA.
import { Gem } from 'lucide-react';
import './equipo.css';

export default function EtiquetaEmbajador({ className = '' }) {
  return (
    <span className={`vk-embajador inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-white ${className}`}>
      <Gem size={10} strokeWidth={3} /> Embajador
    </span>
  );
}
