import { useEffect, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import {
  X, Camera, Loader2, Save, Award, Plus, Trash2, Image as ImageIcon, BadgeCheck, Briefcase, Clock, Sparkles, User, Phone, Scissors, FileText,
} from 'lucide-react';
import SelectorUbicacion from '../components/ubicacion/SelectorUbicacion';
import { monedaDePais } from '../components/ubicacion/moneda';
import {
  EXPERIENCIAS, HABILIDADES, JORNADAS, MAX_CERTIFICADOS, MAX_TRABAJOS, fotoHoja, guardarHoja, leerHoja, faltantesPostulacion,
} from './vacantes';

const claseInput = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-2.5 text-[16px] sm:text-sm text-slate-900 outline-none transition placeholder:text-slate-400';

const Seccion = ({ Icono, titulo, subtitulo, children }) => (
  <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm space-y-3">
    <div className="flex items-start gap-2.5">
      <span className="w-9 h-9 rounded-2xl bg-vk-suave text-blue-700 flex items-center justify-center shrink-0"><Icono size={17} /></span>
      <div>
        <h3 className="text-base font-black text-slate-900 leading-tight">{titulo}</h3>
        {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
      </div>
    </div>
    {children}
  </section>
);

const Chips = ({ opciones, valor = [], onCambiar, multiple = true }) => (
  <div className="flex flex-wrap gap-1.5">
    {opciones.map((o) => {
      const sel = multiple ? valor.includes(o) : valor === o;
      return (
        <button key={o} type="button" aria-pressed={sel}
          onClick={() => onCambiar(multiple ? (sel ? valor.filter((x) => x !== o) : [...valor, o]) : o)}
          className={`vk-presion px-3 py-1.5 rounded-full text-xs font-bold ring-1 cursor-pointer ${sel ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-slate-700 ring-slate-200'}`}>
          {o}
        </button>
      );
    })}
  </div>
);

// Hoja de vida del profesional: datos básicos, experiencia, habilidades, certificados y fotos de trabajos.
// Se usa desde el panel del barbero y desde la vacante al postularse (con la base de datos que corresponda).
export default function HojaDeVida({ abierto, db, uid, perfil = {}, onCerrar, onGuardado, textoBoton = 'Guardar hoja de vida' }) {
  const [v, setV] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const fotoPerfil = useRef(null);
  const certRef = useRef(null);
  const trabRef = useRef(null);

  useEffect(() => {
    if (!abierto || !uid) return;
    let vivo = true;
    setError('');
    leerHoja(db, uid).then((h) => {
      if (!vivo) return;
      setV({
        foto: perfil.foto || '', nombre: perfil.nombre === 'Profesional' ? '' : (perfil.nombre || ''), telefono: perfil.telefono || '',
        especialidad: perfil.especialidad || '', descripcion: perfil.descripcion || '',
        pais: perfil.pais || 'Colombia', estado: perfil.estado || '', ciudad: perfil.ciudad || '',
        experiencia: h.experiencia || (EXPERIENCIAS.includes(perfil.experiencia) ? perfil.experiencia : ''),
        habilidades: h.habilidades || [], jornada: h.jornada || [],
        certificados: h.certificados || [], trabajos: h.trabajos || [],
      });
    }).catch(() => vivo && setV({ certificados: [], trabajos: [], habilidades: [], jornada: [] }));
    return () => { vivo = false; };
    // Solo al abrir: los datos del perfil son el punto de partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, uid, db]);

  if (!abierto) return null;
  const set = (k, val) => setV((x) => ({ ...x, [k]: val }));

  const subir = async (e, tipo) => {
    const archivos = Array.from(e.target.files || []);
    e.target.value = '';
    for (const a of archivos) {
      try {
        const foto = await fotoHoja(a);
        setV((x) => {
          if (tipo === 'perfil') return { ...x, foto };
          if (tipo === 'cert') return x.certificados.length >= MAX_CERTIFICADOS ? x : { ...x, certificados: [...x.certificados, { foto, titulo: '', entidad: '' }] };
          return x.trabajos.length >= MAX_TRABAJOS ? x : { ...x, trabajos: [...x.trabajos, foto] };
        });
      } catch { setError('No se pudo leer una de las fotos.'); }
    }
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!v || guardando) return;
    setGuardando(true);
    setError('');
    try {
      await updateDoc(doc(db, 'profesionales', uid), {
        foto: v.foto || '', nombre: v.nombre.trim(), telefono: v.telefono.replace(/[^\d+]/g, ''), especialidad: v.especialidad.trim(),
        descripcion: v.descripcion.trim(), pais: v.pais, estado: v.estado || '', ciudad: v.ciudad || '', moneda: monedaDePais(v.pais),
        ...(v.experiencia ? { experiencia: v.experiencia } : {}),
      });
      await guardarHoja(db, uid, {
        experiencia: v.experiencia || '', habilidades: v.habilidades, jornada: v.jornada,
        certificados: v.certificados.map((c) => ({ foto: c.foto, titulo: (c.titulo || '').trim(), entidad: (c.entidad || '').trim() })),
        trabajos: v.trabajos,
      });
      onGuardado?.();
    } catch (err) {
      console.error(err);
      setError(String(err?.message || '').includes('exceeds') ? 'Las fotos pesan demasiado. Quita una e intenta de nuevo.' : 'No se pudo guardar. Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const faltan = v ? faltantesPostulacion({ ...perfil, ...v }, v) : [];

  return (
    <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Hoja de vida"
      onClick={(e) => e.target === e.currentTarget && onCerrar?.()}>
      <form onSubmit={guardar} className="w-full sm:max-w-2xl bg-slate-50 sm:rounded-3xl shadow-2xl h-dvh sm:h-auto sm:max-h-[92dvh] overflow-y-auto flex flex-col">
        <div className="bg-vk-intenso text-white px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5 relative overflow-hidden shrink-0">
          <div className="absolute -right-12 -top-16 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
          <div className="relative flex items-center justify-between">
            <p className="text-xs font-extrabold tracking-widest uppercase text-sky-100">Hoja de vida</p>
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          </div>
          <h2 className="relative text-xl font-black mt-2">Tu perfil para postularte</h2>
          <p className="relative text-sm text-sky-100">Las barberías ven esto cuando te postulas a una vacante.</p>
        </div>

        {!v ? (
          <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-blue-600" /></div>
        ) : (
          <div className="p-4 space-y-3">
            {faltan.length > 0 ? (
              <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-xs text-amber-900">
                <p className="font-extrabold">Para postularte te falta:</p>
                <p className="mt-0.5">{faltan.join(' · ')}</p>
              </div>
            ) : (
              <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-xs text-emerald-900 font-bold flex items-center gap-2">
                <BadgeCheck size={16} /> Tu hoja de vida está lista para postularte.
              </div>
            )}

            <Seccion Icono={User} titulo="Tus datos" subtitulo="Foto, nombre y cómo te contactan.">
              <input type="file" ref={fotoPerfil} accept="image/*" className="hidden" onChange={(e) => subir(e, 'perfil')} />
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => fotoPerfil.current?.click()} aria-label="Cambiar foto de perfil"
                  className="vk-presion relative w-20 h-20 rounded-3xl overflow-hidden bg-vk text-white flex items-center justify-center shrink-0 cursor-pointer ring-4 ring-white shadow">
                  {v.foto ? <img src={v.foto} alt="" className="w-full h-full object-cover" /> : <User size={30} />}
                  <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-white text-blue-700 flex items-center justify-center shadow"><Camera size={13} /></span>
                </button>
                <div className="flex-1 space-y-2">
                  <input value={v.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder="Nombre y apellido" className={claseInput} aria-label="Nombre y apellido" />
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="tel" inputMode="tel" value={v.telefono} onChange={(e) => set('telefono', e.target.value)} placeholder="Teléfono / WhatsApp" className={`${claseInput} pl-8`} aria-label="Teléfono" />
                  </div>
                </div>
              </div>
              <div className="relative">
                <Scissors size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={v.especialidad} onChange={(e) => set('especialidad', e.target.value)} placeholder="Especialidad (ej: Barbero clásico y fade)" className={`${claseInput} pl-8`} aria-label="Especialidad" />
              </div>
              <div className="relative">
                <FileText size={14} className="absolute left-3 top-3.5 text-slate-400" />
                <textarea rows={3} value={v.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="Cuéntale a la barbería sobre ti y tu estilo" className={`${claseInput} pl-8 resize-none`} aria-label="Sobre ti" />
              </div>
            </Seccion>

            <Seccion Icono={Briefcase} titulo="Dónde trabajas">
              <SelectorUbicacion valor={{ pais: v.pais, estado: v.estado, ciudad: v.ciudad }} onCambiar={(u) => setV((x) => ({ ...x, ...u }))} />
            </Seccion>

            <Seccion Icono={Clock} titulo="Experiencia y disponibilidad">
              <p className="text-xs font-bold text-slate-600">Años de experiencia</p>
              <Chips opciones={EXPERIENCIAS} valor={v.experiencia} multiple={false} onCambiar={(x) => set('experiencia', x)} />
              <p className="text-xs font-bold text-slate-600 pt-1">Disponibilidad</p>
              <Chips opciones={JORNADAS} valor={v.jornada} onCambiar={(x) => set('jornada', x)} />
            </Seccion>

            <Seccion Icono={Sparkles} titulo="Lo que dominas" subtitulo="Elige todas las que apliquen.">
              <Chips opciones={HABILIDADES} valor={v.habilidades} onCambiar={(x) => set('habilidades', x)} />
            </Seccion>

            <Seccion Icono={Award} titulo="Certificados" subtitulo={`Sube la foto de tus diplomas o cursos (hasta ${MAX_CERTIFICADOS}).`}>
              <input type="file" ref={certRef} accept="image/*" multiple className="hidden" onChange={(e) => subir(e, 'cert')} />
              <div className="space-y-2">
                {v.certificados.map((c, i) => (
                  <div key={i} className="flex gap-2.5 items-center bg-slate-50 rounded-2xl p-2 ring-1 ring-slate-200">
                    <img src={c.foto} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <input value={c.titulo} onChange={(e) => set('certificados', v.certificados.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)))} placeholder="Nombre del curso o diploma" className={`${claseInput} py-1.5!`} aria-label={`Nombre del certificado ${i + 1}`} />
                      <input value={c.entidad} onChange={(e) => set('certificados', v.certificados.map((x, j) => (j === i ? { ...x, entidad: e.target.value } : x)))} placeholder="Academia o entidad" className={`${claseInput} py-1.5!`} aria-label={`Entidad del certificado ${i + 1}`} />
                    </div>
                    <button type="button" onClick={() => set('certificados', v.certificados.filter((_, j) => j !== i))} aria-label={`Quitar certificado ${i + 1}`} className="vk-presion w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"><Trash2 size={15} /></button>
                  </div>
                ))}
                {v.certificados.length < MAX_CERTIFICADOS && (
                  <button type="button" onClick={() => certRef.current?.click()} className="vk-presion w-full py-3 rounded-2xl border-2 border-dashed border-sky-300 text-blue-700 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer bg-sky-50/50">
                    <Plus size={16} /> Agregar certificado
                  </button>
                )}
              </div>
            </Seccion>

            <Seccion Icono={ImageIcon} titulo="Fotos de tus trabajos" subtitulo={`Muestra tus mejores cortes (hasta ${MAX_TRABAJOS}).`}>
              <input type="file" ref={trabRef} accept="image/*" multiple className="hidden" onChange={(e) => subir(e, 'trab')} />
              <div className="grid grid-cols-4 gap-2">
                {v.trabajos.map((f, i) => (
                  <div key={i} className="relative aspect-square rounded-2xl overflow-hidden ring-1 ring-slate-200">
                    <img src={f} alt="" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => set('trabajos', v.trabajos.filter((_, j) => j !== i))} aria-label={`Quitar foto ${i + 1}`} className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"><X size={12} /></button>
                  </div>
                ))}
                {v.trabajos.length < MAX_TRABAJOS && (
                  <button type="button" onClick={() => trabRef.current?.click()} aria-label="Agregar foto de trabajo" className="vk-presion aspect-square rounded-2xl border-2 border-dashed border-sky-300 text-blue-700 flex items-center justify-center cursor-pointer bg-sky-50/50"><Plus size={20} /></button>
                )}
              </div>
            </Seccion>
            {error && <p className="text-sm font-bold text-rose-600 text-center">{error}</p>}
          </div>
        )}

        <div className="sticky bottom-0 mt-auto bg-white/95 backdrop-blur border-t border-slate-200/70 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex gap-2">
          <button type="button" onClick={onCerrar} className="vk-presion px-5 py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer">Cancelar</button>
          <button type="submit" disabled={guardando || !v} className="vk-presion flex-1 bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
            {guardando ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} {textoBoton}
          </button>
        </div>
      </form>
    </div>
  );
}
