import { useEffect, useState } from 'react';
import { Award, Briefcase, ChevronRight, FileText } from 'lucide-react';
import HojaDeVida from './HojaDeVida';
import { ESTADOS_POSTULACION, escucharHoja, escucharMisPostulaciones, faltantesPostulacion, haceCuanto } from './vacantes';

// Tarjeta del perfil del barbero: su hoja de vida y en qué van sus postulaciones.
export default function HojaEnPanel({ db, uid, perfil }) {
  const [hoja, setHoja] = useState(null);
  const [postulaciones, setPostulaciones] = useState([]);
  const [abierta, setAbierta] = useState(() => new URLSearchParams(window.location.search).get('hoja') === '1');

  useEffect(() => {
    if (!uid) return undefined;
    const a = escucharHoja(db, uid, setHoja);
    const b = escucharMisPostulaciones(db, uid, setPostulaciones);
    return () => { a(); b(); };
  }, [db, uid]);

  const faltan = hoja ? faltantesPostulacion(perfil || {}, hoja) : [];
  const certs = hoja?.certificados?.length || 0;
  const trabajos = hoja?.trabajos?.length || 0;

  return (
    <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm space-y-3">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shrink-0"><FileText className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-black text-slate-900">Mi hoja de vida</h3>
          <p className="text-xs text-slate-600">{certs} {certs === 1 ? 'certificado' : 'certificados'} · {trabajos} {trabajos === 1 ? 'foto' : 'fotos'} de trabajos</p>
        </div>
        <button type="button" onClick={() => setAbierta(true)} className="vk-presion bg-vk text-white px-3.5 py-2 rounded-full font-bold text-xs cursor-pointer shrink-0">Editar</button>
      </div>
      {hoja && (
        <p className={`text-xs font-semibold rounded-2xl px-3 py-2 ${faltan.length ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'}`}>
          {faltan.length ? `Para postularte a vacantes completa: ${faltan.join(', ')}.` : '✓ Lista para postularte a las vacantes de las barberías.'}
        </p>
      )}
      {certs > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {hoja.certificados.map((c, i) => (
            <div key={i} className="shrink-0 w-28">
              <img src={c.foto} alt="" className="w-28 h-20 rounded-xl object-cover ring-1 ring-slate-200" />
              <p className="text-[11px] font-bold text-slate-700 truncate mt-1 flex items-center gap-1"><Award size={11} className="text-amber-500 shrink-0" />{c.titulo || 'Certificado'}</p>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5"><Briefcase size={14} className="text-blue-600" /> Mis postulaciones</p>
          <a href="/vacantes" className="text-xs font-bold text-blue-700 flex items-center gap-0.5">Ver vacantes <ChevronRight size={14} /></a>
        </div>
        {postulaciones.length === 0 ? (
          <p className="text-xs text-slate-500 mt-1.5">Aún no te has postulado. Mira las vacantes de las barberías en VISARKA.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {postulaciones.slice(0, 6).map((p) => {
              const [texto, clase] = ESTADOS_POSTULACION[p.estado] || ESTADOS_POSTULACION.nueva;
              return (
                <li key={p.id}>
                  <a href={`/vacantes/${p.vacanteId}`} className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-extrabold text-slate-900 truncate">{p.vacanteCargo || 'Vacante'} · {p.barberiaNombre}</span>
                      <span className="block text-[11px] text-slate-500">{haceCuanto(p.creadoEn)}</span>
                    </span>
                    <span className={`text-[10px] font-extrabold px-2 py-1 rounded-full shrink-0 ${clase}`}>{texto}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <HojaDeVida abierto={abierta} db={db} uid={uid} perfil={perfil} onCerrar={() => setAbierta(false)} onGuardado={() => setAbierta(false)} />
    </section>
  );
}
