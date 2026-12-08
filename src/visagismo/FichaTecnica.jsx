import React from 'react';
import {
  Scissors, ScanFace, Sparkles, Droplets, Ruler, CheckCircle2, XCircle, Clock3, User, Star, Briefcase, Waves, ShieldCheck,
} from 'lucide-react';
import { FORMAS, PERFILES, TIPOS_CABELLO, PIEL, HALLAZGOS_PIEL, OCUPACIONES, ESTILOS, CAMPOS_ESPECIFICACION, DENSIDADES, GROSORES } from './conocimiento';

export const fechaFicha = (f) => {
  const d = f?.toDate ? f.toDate() : f ? new Date(f) : null;
  return d ? d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
};

export function AvatarProfesional({ a, clase = 'w-11 h-11' }) {
  return a.profesionalFoto
    ? <img src={a.profesionalFoto} alt={`${a.profesionalNombre} ${a.profesionalApellido}`} className={`${clase} rounded-2xl object-cover ring-2 ring-white/20 shrink-0`} />
    : <span className={`${clase} rounded-2xl bg-slate-700 text-white flex items-center justify-center shrink-0`}><User size={18} /></span>;
}

function Seccion({ icono: Icono, titulo, children, tono = 'text-sky-600' }) {
  return (
    <section className="bg-white rounded-3xl ring-1 ring-slate-200/80 p-4 sm:p-5">
      <h3 className="flex items-center gap-2 text-[13px] font-black uppercase tracking-wider text-slate-900"><Icono size={16} className={tono} /> {titulo}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Dato({ etiqueta, valor, extra }) {
  return (
    <div className="bg-slate-50 rounded-2xl px-3.5 py-3 ring-1 ring-slate-100">
      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{etiqueta}</p>
      <p className="text-[15px] font-black text-slate-900 mt-0.5 leading-tight">{valor || '—'}</p>
      {extra && <p className="text-[11px] text-slate-500 mt-0.5">{extra}</p>}
    </div>
  );
}

// Ficha técnica completa de una asesoría (la ven el profesional y el cliente).
export default function FichaTecnica({ a, pie }) {
  const an = a.analisis || {};
  const rec = a.recomendacion || {};
  const F = FORMAS[an.rostro?.forma];
  const P = PERFILES[an.perfil?.tipo];
  const C = TIPOS_CABELLO[an.cabello?.tipo];
  const O = OCUPACIONES[a.cliente?.ocupacionTipo];
  const esp = a.especificaciones || {};
  const hallazgos = an.piel?.hallazgos || [];
  return (
    <div className="space-y-3">
      {/* Encabezado */}
      <section className="relative overflow-hidden rounded-[2rem] bg-[#0a1124] text-white p-5 sm:p-6">
        <div className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-vk opacity-30 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 opacity-[0.07] pointer-events-none [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="relative">
          <p className="text-[10px] font-black tracking-[0.25em] uppercase text-cyan-300">Ficha técnica visagista · VISARKA</p>
          <h2 className="text-2xl sm:text-3xl font-black mt-1.5 leading-tight">{a.cliente?.nombre} {a.cliente?.apellido}</h2>
          <p className="text-sm text-white/60 mt-0.5">{[a.cliente?.edad && `${a.cliente.edad} años`, a.cliente?.ocupacion].filter(Boolean).join(' · ')}{a.creadoEn ? ` · ${fechaFicha(a.creadoEn)}` : ''}</p>
          <div className="mt-4 flex items-center gap-3 bg-white/[0.07] ring-1 ring-white/10 rounded-2xl p-2.5 pr-4 w-fit max-w-full">
            <AvatarProfesional a={a} />
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">Asesoría realizada por</span>
              <span className="block font-black truncate">{a.profesionalNombre} {a.profesionalApellido}</span>
              {a.profesionalEspecialidad && <span className="block text-[11px] text-white/60 truncate">{a.profesionalEspecialidad}</span>}
            </span>
          </div>
        </div>
        {(a.fotos?.frente || a.fotos?.perfil) && (
          <div className="relative grid grid-cols-2 gap-2 mt-4">
            {[['frente', 'Frente'], ['perfil', 'Perfil']].map(([k, t]) => a.fotos?.[k] ? (
              <figure key={k} className="relative rounded-2xl overflow-hidden ring-1 ring-white/15 aspect-[5/6] bg-black">
                <img src={a.fotos[k]} alt={`${t} del cliente`} className="w-full h-full object-cover" />
                <figcaption className="absolute bottom-2 left-2 text-[10px] font-black uppercase tracking-wider bg-black/60 px-2 py-1 rounded-full">{t}</figcaption>
              </figure>
            ) : <div key={k} className="rounded-2xl ring-1 ring-white/10 aspect-[5/6] flex items-center justify-center text-xs text-white/40">Sin foto de {t.toLowerCase()}</div>)}
          </div>
        )}
      </section>

      {/* Diagnóstico */}
      <Seccion icono={ScanFace} titulo="Diagnóstico visagista">
        <div className="grid grid-cols-2 gap-2">
          <Dato etiqueta="Rostro" valor={F?.nombre} extra={an.rostro?.confianza ? `Coincidencia ${an.rostro.confianza}%${an.rostro.ajustado ? ' · confirmado por el profesional' : ''}` : null} />
          <Dato etiqueta="Perfil" valor={P?.nombre} extra={an.perfil?.convexidad != null ? `Convexidad ${an.perfil.convexidad}°` : an.perfil?.manual ? 'Indicado por el profesional' : null} />
          <Dato etiqueta="Cabello" valor={C?.nombre} extra={[an.cabello?.color, an.cabello?.densidad && `densidad ${DENSIDADES[an.cabello.densidad]?.toLowerCase()}`, an.cabello?.grosor && `${GROSORES[an.cabello.grosor]?.toLowerCase()}`].filter(Boolean).join(' · ')} />
          <Dato etiqueta="Piel" valor={PIEL[an.piel?.tipo]} extra={hallazgos.length ? `${hallazgos.length} punto${hallazgos.length > 1 ? 's' : ''} a mejorar` : 'Sin hallazgos importantes'} />
        </div>
        {F && <p className="text-sm text-slate-600 mt-3"><b className="text-slate-900">{F.nombre}:</b> {F.resumen}</p>}
        {P && <p className="text-sm text-slate-600 mt-1.5"><b className="text-slate-900">Perfil {P.nombre.toLowerCase()}:</b> {P.resumen}</p>}
        {an.tercios && <p className="text-xs text-slate-500 mt-2">Tercios faciales (frente · nariz · mentón): {an.tercios.join('% · ')}%</p>}
      </Seccion>

      {/* Corte ideal */}
      {rec.corte && (
        <section className="relative overflow-hidden rounded-[2rem] bg-vk-intenso text-white p-5 sm:p-6">
          <div className="absolute -right-10 -bottom-14 w-52 h-52 rounded-full bg-white/10 pointer-events-none" />
          <p className="relative text-[10px] font-black tracking-[0.25em] uppercase text-cyan-200 flex items-center gap-1.5"><Sparkles size={13} /> Corte ideal</p>
          <h3 className="relative text-2xl sm:text-3xl font-black mt-1.5 leading-tight">{rec.corte.nombre}</h3>
          <p className="relative text-sm text-white/80 mt-2">{rec.corte.descripcion}</p>
          {rec.corte.razones?.length > 0 && (
            <ul className="relative mt-3 space-y-1.5">
              {rec.corte.razones.map((r) => <li key={r} className="flex gap-2 text-[13px] text-white/90"><CheckCircle2 size={16} className="text-emerald-300 shrink-0 mt-px" /> {r}</li>)}
            </ul>
          )}
        </section>
      )}

      {/* Especificaciones técnicas */}
      <Seccion icono={Ruler} titulo="Especificaciones técnicas del corte" tono="text-fuchsia-600">
        <p className="text-xs text-slate-500 -mt-1 mb-3">Muéstrale esta parte a tu barbero: así sabe exactamente cómo hacer tu corte.</p>
        <dl className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100 overflow-hidden">
          {CAMPOS_ESPECIFICACION.filter(([k]) => esp[k]).map(([k, t]) => (
            <div key={k} className="grid grid-cols-[minmax(7.5rem,38%)_1fr] gap-3 px-3.5 py-2.5 text-sm">
              <dt className="text-slate-500 font-semibold">{t}</dt>
              <dd className="font-bold text-slate-900">{esp[k]}</dd>
            </div>
          ))}
        </dl>
      </Seccion>

      <div className="grid sm:grid-cols-2 gap-3">
        <Seccion icono={Scissors} titulo="Barba">
          <p className="text-sm text-slate-700">{rec.barba}</p>
        </Seccion>
        <Seccion icono={Waves} titulo="Productos y mantenimiento">
          <p className="text-sm text-slate-700">{rec.productos}</p>
          <p className="text-sm text-slate-700 mt-2 flex items-start gap-1.5"><Clock3 size={15} className="text-sky-600 shrink-0 mt-0.5" /> {rec.mantenimiento}</p>
        </Seccion>
      </div>

      {(F || P || O || C) && (
        <Seccion icono={Briefcase} titulo="Recomendaciones del visagista">
          <ul className="space-y-2 text-sm text-slate-700">
            {F && <li><b className="text-slate-900">Rostro:</b> {F.objetivo}</li>}
            {F && <li className="pl-3 text-slate-600">{F.claves.join(' · ')}</li>}
            {P && <li><b className="text-slate-900">Perfil:</b> {P.consejo}</li>}
            {C && <li><b className="text-slate-900">Cabello:</b> {C.consejo}</li>}
            {O && <li><b className="text-slate-900">Trabajo ({O.nombre.toLowerCase()}):</b> {O.consejo}</li>}
            {a.cliente?.estilos?.length > 0 && <li><b className="text-slate-900">Cómo se quiere ver:</b> {a.cliente.estilos.map((e) => ESTILOS[e]?.nombre).filter(Boolean).join(', ')}{a.cliente.estiloNota ? ` — "${a.cliente.estiloNota}"` : ''}</li>}
          </ul>
          {(rec.alternativas?.length > 0 || rec.evitar?.length > 0) && (
            <div className="grid sm:grid-cols-2 gap-2 mt-3">
              {rec.alternativas?.length > 0 && (
                <div className="bg-emerald-50 rounded-2xl p-3 ring-1 ring-emerald-100">
                  <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700">También le quedan</p>
                  <ul className="mt-1.5 space-y-1">{rec.alternativas.map((x) => <li key={x.id} className="text-sm text-emerald-900 font-bold flex gap-1.5"><CheckCircle2 size={15} className="shrink-0 mt-0.5" /> {x.nombre}</li>)}</ul>
                </div>
              )}
              {rec.evitar?.length > 0 && (
                <div className="bg-rose-50 rounded-2xl p-3 ring-1 ring-rose-100">
                  <p className="text-[11px] font-black uppercase tracking-wider text-rose-700">Mejor evitar</p>
                  <ul className="mt-1.5 space-y-1">{rec.evitar.map((x) => <li key={x} className="text-sm text-rose-900 flex gap-1.5"><XCircle size={15} className="shrink-0 mt-0.5" /> {x}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </Seccion>
      )}

      <Seccion icono={Droplets} titulo="Cuidado de la piel" tono="text-emerald-600">
        {hallazgos.length ? (
          <ul className="space-y-2.5">
            {hallazgos.map((h) => HALLAZGOS_PIEL[h] && (
              <li key={h} className="text-sm"><b className="text-slate-900 block">{HALLAZGOS_PIEL[h].nombre}</b><span className="text-slate-600">{HALLAZGOS_PIEL[h].tratamiento}</span></li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-600">La piel se ve equilibrada. Mantener limpieza diaria, hidratante y protector solar.</p>}
        <p className="text-[11px] text-slate-400 mt-3 flex items-start gap-1.5"><ShieldCheck size={13} className="shrink-0 mt-px" /> Orientación estética, no es un diagnóstico médico. Ante irritación o lesiones, consulta a un dermatólogo.</p>
      </Seccion>

      {a.calificacion && (
        <Seccion icono={Star} titulo="Calificación del cliente" tono="text-amber-500">
          <p className="flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={20} className={n <= a.calificacion.estrellas ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</p>
          {a.calificacion.comentario && <p className="text-sm text-slate-600 mt-2">"{a.calificacion.comentario}"</p>}
        </Seccion>
      )}
      {pie}
    </div>
  );
}
