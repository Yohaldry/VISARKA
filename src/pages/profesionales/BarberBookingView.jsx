import React, { useEffect, useMemo, useState } from 'react';
import { InsigniaNivel, InsigniaVerificado } from '../../components/niveles/Niveles';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { Star, MapPin, X, ArrowLeft } from 'lucide-react';
import { dbCliente as db } from '../../components/firebase';
import { LOGO_VISARKA, useClienteSesion, nombreCompleto } from '../../clientes/cuentaCliente';
import ModalAccesoCliente from '../../clientes/ModalAccesoCliente';
import FlujoReserva from '../../clientes/FlujoReserva';
import { iniciales } from '../../clientes/profesionalesInfo';
import { domiciliosHabilitados } from '../../barberias/membresia';

export default function BarberBookingView() {
  const { barberoId } = useParams();
  const [params] = useSearchParams();
  const desdeAgendar = params.get('desde') === 'agendar';
  const navigate = useNavigate();
  const sesion = useClienteSesion();

  const [prof, setProf] = useState(null);
  const [noExiste, setNoExiste] = useState(false);
  const [resenas, setResenas] = useState([]);
  const [verResenas, setVerResenas] = useState(false);
  const [acceso, setAcceso] = useState(null);

  useEffect(() => {
    if (!barberoId) return undefined;
    const subs = [
      onSnapshot(doc(db, 'profesionales', barberoId), (s) => {
        if (!s.exists()) { if (!s.metadata.fromCache) setNoExiste(true); return; }
        // El link de reservas (a domicilio) funciona para perfiles con el check azul.
        if (!domiciliosHabilitados(s.data())) { setNoExiste(true); return; }
        setProf({ id: s.id, ...s.data() });
      }, () => setNoExiste(true)),
      onSnapshot(query(collection(db, 'calificaciones'), where('barberoId', '==', barberoId)), (s) => {
        setResenas(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, () => setResenas([])),
    ];
    return () => subs.forEach((u) => u());
  }, [barberoId]);

  const rating = useMemo(() => {
    if (!resenas.length) return null;
    return { promedio: resenas.reduce((a, r) => a + (Number(r.estrellas) || 0), 0) / resenas.length, total: resenas.length };
  }, [resenas]);
  const comentarios = useMemo(
    () => resenas.filter((r) => r.comentario).sort((a, b) => (b.estrellas - a.estrellas) || ((b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0))),
    [resenas]
  );

  const nombreProf = prof ? ([prof.nombre, prof.apellido].filter(Boolean).join(' ') || 'Profesional') : '';
  const perfil = sesion.perfil;

  if (noExiste) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-50">
        <img src={LOGO_VISARKA} alt="VISARKA" className="w-14 h-14 object-contain" />
        <p className="font-black text-slate-900 text-lg">Este link ya no está disponible</p>
        <button type="button" onClick={() => navigate('/')} className="vk-presion bg-vk text-white font-extrabold px-5 py-2.5 rounded-full cursor-pointer">Ir a VISARKA</button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/60 text-slate-800 pb-10">
      {/* Portada del profesional */}
      <header className="bg-vk-intenso text-white relative overflow-hidden rounded-b-[2.5rem]">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-20 bottom-0 w-60 h-60 rounded-full bg-cyan-300/15 pointer-events-none" />
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-10">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => navigate(desdeAgendar ? '/profesionalesactivos?modo=anticipacion' : '/')} className="vk-presion flex items-center gap-2 bg-white/15 ring-1 ring-white/25 px-3 py-1.5 rounded-full cursor-pointer">
              {desdeAgendar && <ArrowLeft size={16} />}
              <span className="w-6 h-6 rounded-lg bg-white p-0.5"><img src={LOGO_VISARKA} alt="" className="w-full h-full object-contain" /></span>
              <span className="text-xs font-extrabold tracking-widest">VISARKA</span>
            </button>
            {sesion.usuario && perfil ? (
              <button type="button" onClick={() => navigate('/cliente')} className="vk-presion flex items-center gap-2 bg-white/15 ring-1 ring-white/25 pl-1 pr-3 py-1 rounded-full cursor-pointer">
                <span className="w-7 h-7 rounded-full bg-white text-blue-700 text-xs font-black flex items-center justify-center">{iniciales(nombreCompleto(perfil))}</span>
                <span className="text-xs font-bold">Mi cuenta</span>
              </button>
            ) : (
              <button type="button" onClick={() => setAcceso('entrar')} className="vk-presion bg-white text-blue-800 text-xs font-extrabold px-3.5 py-2 rounded-full cursor-pointer">Iniciar sesión</button>
            )}
          </div>

          <div className="flex items-center gap-4 mt-6">
            <span className="w-24 h-24 sm:w-28 sm:h-28 rounded-[1.75rem] overflow-hidden bg-white/20 ring-4 ring-white/30 shadow-xl shrink-0 flex items-center justify-center text-3xl font-black">
              {!prof ? <span className="vk-esqueleto bg-white/25! w-full h-full" /> : prof.foto ? <img src={prof.foto} alt={nombreProf} className="w-full h-full object-cover" fetchPriority="high" /> : iniciales(nombreProf)}
            </span>
            <div className="min-w-0">
              {!prof ? (
                <><span className="vk-esqueleto bg-white/25! block h-7 w-44" /><span className="vk-esqueleto bg-white/20! block h-4 w-28 mt-2" /></>
              ) : (
                <>
                  <p className="text-xs font-bold text-sky-100 uppercase tracking-wider">{prof.especialidad || 'Profesional VISARKA'}</p>
                  <h1 className="text-2xl sm:text-3xl font-black leading-tight flex items-center gap-2 flex-wrap"><span>{nombreProf}</span>{prof.verificado && <InsigniaVerificado tam={18} />}</h1>
                  {prof.nivel?.n > 0 && <InsigniaNivel nivel={prof.nivel.n} tam="md" className="mt-1.5" />}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <button type="button" onClick={() => rating && setVerResenas(true)} className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer">
                      <Star size={13} className="fill-amber-300 text-amber-300" />
                      {rating ? <>{rating.promedio.toFixed(1)} <span className="text-sky-100 font-semibold">({rating.total})</span></> : 'Nuevo'}
                    </button>
                    <span className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold"><MapPin size={13} /> {prof.ciudad || 'Bogotá D.C.'}</span>
                  </div>
                </>
              )}
            </div>
          </div>
          {prof?.descripcion && <p className="text-sm text-sky-50/90 mt-4 line-clamp-2 max-w-xl">{prof.descripcion}</p>}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-3 sm:px-6 -mt-5 relative space-y-4">
        <FlujoReserva barberoId={barberoId} prof={prof} sesion={sesion} />

        {/* Reseñas */}
        {comentarios.length > 0 && (
          <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2"><Star size={18} className="fill-amber-400 text-amber-400" /> {rating.promedio.toFixed(1)} · Lo que dicen sus clientes</h2>
              {comentarios.length > 2 && <button type="button" onClick={() => setVerResenas(true)} className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full cursor-pointer">Ver todas</button>}
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {comentarios.slice(0, 2).map((r) => (
                <div key={r.id} className="bg-slate-50 rounded-2xl p-3">
                  <div className="flex items-center gap-1">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= r.estrellas ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                  <p className="text-sm text-slate-700 mt-1 line-clamp-3">“{r.comentario}”</p>
                  <p className="text-xs font-bold text-slate-500 mt-1">{(r.clienteNombre || 'Cliente').split(' ')[0]}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Todas las reseñas */}
      {verResenas && rating && (
        <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setVerResenas(false)} role="dialog" aria-modal="true" aria-label="Reseñas">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-5 max-h-[85dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">Reseñas</h2>
              <button type="button" onClick={() => setVerResenas(false)} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={17} /></button>
            </div>
            <div className="flex items-center gap-3 mt-3 mb-4">
              <span className="text-4xl font-black text-slate-900">{rating.promedio.toFixed(1)}</span>
              <div>
                <div className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} className={n <= Math.round(rating.promedio) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                <p className="text-xs text-slate-500">{rating.total} {rating.total === 1 ? 'calificación' : 'calificaciones'}</p>
              </div>
            </div>
            <div className="space-y-2">
              {comentarios.length === 0 && <p className="text-sm text-slate-500">Aún no hay comentarios.</p>}
              {comentarios.map((r) => (
                <div key={r.id} className="bg-slate-50 rounded-2xl p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-800">{(r.clienteNombre || 'Cliente').split(' ')[0]}</p>
                    <div className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= r.estrellas ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">“{r.comentario}”</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ModalAccesoCliente
        abierto={!!acceso}
        modoInicial={acceso || 'entrar'}
        perfilActual={perfil}
        onCerrar={() => setAcceso(null)}
        onListo={() => setAcceso(null)}
      />
    </div>
  );
}
