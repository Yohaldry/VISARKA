import React, { useRef } from 'react';
import { X, Camera, Loader2, Save, User, Phone, Mail, Award, Scissors, Percent, FileText, Lock } from 'lucide-react';
import MapaLocalidades from './MapaLocalidades';
import { trabajaEnBogota } from '../../../components/perfilCompleto';
import SelectorUbicacion from '../../../components/ubicacion/SelectorUbicacion';
import { SelectorModalidad } from '../ModalidadTrabajo';

const claseInput = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400';

const Campo = ({ icono: Icono, etiqueta, children, ayuda }) => (
  <label className="block">
    <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><Icono size={13} className="text-blue-600" /> {etiqueta}</span>
    {children}
    {ayuda && <span className="text-[11px] text-slate-400 mt-0.5 block">{ayuda}</span>}
  </label>
);

const Seccion = ({ titulo, subtitulo, children }) => (
  <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm space-y-3">
    <div>
      <h3 className="text-base font-black text-slate-900">{titulo}</h3>
      {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
    </div>
    {children}
  </section>
);

// Edición del perfil del profesional en una hoja a pantalla completa.
export default function EditarPerfil({ abierto, valores, cambiar, onFoto, onGuardar, onCerrar, guardando }) {
  const archivo = useRef(null);
  if (!abierto) return null;
  const v = valores;
  const set = (k) => (e) => cambiar(k, e.target.value);
  const zonas = Array.isArray(v.zonasTrabajo) ? v.zonasTrabajo : [];

  return (
    <div className="vk-capa fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()} role="dialog" aria-modal="true" aria-label="Editar perfil">
      <form onSubmit={onGuardar} className="w-full max-w-2xl bg-slate-50 rounded-3xl shadow-2xl max-h-[92dvh] overflow-y-auto flex flex-col">
        {/* Portada con foto */}
        <div className="bg-vk-intenso text-white px-5 pt-4 pb-14 relative overflow-hidden shrink-0">
          <div className="absolute -right-12 -top-16 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -left-16 bottom-0 w-44 h-44 rounded-full bg-cyan-300/15 pointer-events-none" />
          <div className="relative flex items-center justify-between">
            <p className="text-xs font-extrabold tracking-widest uppercase text-sky-100">Editar perfil</p>
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          </div>
        </div>
        <div className="px-4 -mt-12 relative flex flex-col items-center text-center">
          <input type="file" ref={archivo} onChange={onFoto} accept="image/*" className="hidden" />
          <button type="button" onClick={() => archivo.current?.click()} className="vk-presion relative w-24 h-24 rounded-[1.75rem] overflow-hidden ring-4 ring-white shadow-xl bg-vk text-white flex items-center justify-center cursor-pointer" aria-label="Cambiar foto de perfil">
            {v.foto ? <img src={v.foto} alt="" className="w-full h-full object-cover" /> : <User size={34} />}
            <span className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full bg-white text-blue-700 flex items-center justify-center shadow-md"><Camera size={15} /></span>
          </button>
          <p className="text-lg font-black text-slate-900 mt-2">{v.nombre || 'Tu nombre'}</p>
          <p className="text-xs text-slate-500">{[v.especialidad, v.ciudad].filter(Boolean).join(' · ') || 'Profesional VISARKA'}</p>
        </div>

        <div className="p-4 space-y-3">
          <Seccion titulo="Tu información" subtitulo="Así te ven tus clientes.">
            <Campo icono={User} etiqueta="Nombre completo">
              <input value={v.nombre} onChange={set('nombre')} required className={claseInput} />
            </Campo>
            <div className="grid grid-cols-2 gap-2.5">
              <Campo icono={Scissors} etiqueta="Especialidad">
                <input value={v.especialidad} onChange={set('especialidad')} placeholder="Ej: Barbería" className={claseInput} />
              </Campo>
              <Campo icono={Award} etiqueta="Experiencia">
                <input value={v.experiencia} onChange={set('experiencia')} placeholder="Ej: 5 años" className={claseInput} />
              </Campo>
              <Campo icono={Percent} etiqueta="Porcentaje" >
                <input type="number" inputMode="numeric" value={v.porcentaje} onChange={set('porcentaje')} placeholder="0" className={claseInput} />
              </Campo>
            </div>
            <Campo icono={FileText} etiqueta="Sobre ti" ayuda="Cuéntales tu estilo y experiencia.">
              <textarea rows={3} value={v.descripcion} onChange={set('descripcion')} placeholder="Especialista en degradados y perfilado de barba…" className={`${claseInput} resize-none`} />
            </Campo>
          </Seccion>

          <Seccion titulo="Cómo trabajas" subtitulo="Define qué ves primero al entrar a tu panel.">
            <SelectorModalidad compacto valor={v.modalidadTrabajo} onCambiar={(m) => cambiar('modalidadTrabajo', m)} />
          </Seccion>

          <Seccion titulo="Dónde trabajas" subtitulo="Tus cuentas se llevan en la moneda de tu país.">
            <SelectorUbicacion valor={{ pais: v.pais, estado: v.estado, ciudad: v.ciudad }} onCambiar={(u) => cambiar('ubicacion', u)} />
          </Seccion>

          <Seccion titulo="Contacto">
            <div className="grid sm:grid-cols-2 gap-2.5">
              <Campo icono={Phone} etiqueta="Teléfono / WhatsApp">
                <input type="tel" inputMode="tel" value={v.telefono} onChange={set('telefono')} placeholder="300 000 0000" className={claseInput} />
              </Campo>
              <Campo icono={Mail} etiqueta="Correo">
                <div className="relative">
                  <input type="email" value={v.correoPerfil} disabled className={`${claseInput} opacity-60 pr-9`} />
                  <Lock size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                </div>
              </Campo>
            </div>
          </Seccion>

{trabajaEnBogota(v) && (
          <Seccion titulo="Zonas donde trabajas" subtitulo="Toca el mapa para elegir. Solo te llegan solicitudes de estas zonas.">
            <MapaLocalidades seleccion={zonas} onCambiar={(l) => cambiar('zonasTrabajo', l)} />
          </Seccion>
          )}
        </div>

        <div className="sticky bottom-0 mt-auto bg-white/95 backdrop-blur border-t border-slate-200/70 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex gap-2">
          <button type="button" onClick={onCerrar} className="vk-presion px-5 py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer">Cancelar</button>
          <button type="submit" disabled={guardando} className="vk-presion flex-1 bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
            {guardando ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} Guardar cambios
          </button>
        </div>
      </form>
    </div>
  );
}
