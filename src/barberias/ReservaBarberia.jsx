import { numeroWhatsApp } from '../components/ubicacion/moneda';
import { InsigniaNivel, InsigniaVerificado } from '../components/niveles/Niveles';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { MapPin, Star, Clock, Navigation, MessageCircle, Users } from 'lucide-react';
import { dbCliente as db } from '../components/firebase';
import { LOGO_VISARKA, useClienteSesion, nombreCompleto } from '../clientes/cuentaCliente';
import ModalAccesoCliente from '../clientes/ModalAccesoCliente';
import { iniciales } from '../clientes/profesionalesInfo';
import { barberoVinculadoA, perfilBarberiaCompleto } from '../components/perfilCompleto';
import { agendaEnLinea } from './membresia';
import { categoriaDe } from './categorias';
import { BotonesRedes, redesConEnlace } from '../components/redesSociales';
import { horarioDia, hora12, hoyISO } from './utilBarberia';
import { resolverBarberia } from './enlaceBarberia';
import FlujoReservaBarberia from './FlujoReservaBarberia';
import TiendaLink from './existencia/TiendaLink';
import { useCalificacionEstablecimiento } from './calificacionEstablecimiento';

// Link público de reservas de una barbería: /barberia/<nombre-corto o id>.
export default function ReservaBarberia() {
  const { ref } = useParams();
  const [params] = useSearchParams();
  const refFinal = ref || params.get('id') || '';
  const navigate = useNavigate();
  const sesion = useClienteSesion();

  const [estId, setEstId] = useState('');
  const [est, setEst] = useState(null);
  const califEst = useCalificacionEstablecimiento(db, estId);
  const [equipo, setEquipo] = useState(null);
  const [noExiste, setNoExiste] = useState(false);
  const [acceso, setAcceso] = useState(null);

  useEffect(() => {
    let vivo = true;
    resolverBarberia(db, refFinal).then((id) => { if (vivo) { if (id) setEstId(id); else setNoExiste(true); } });
    return () => { vivo = false; };
  }, [refFinal]);

  useEffect(() => {
    if (!estId) return undefined;
    const subs = [
      onSnapshot(doc(db, 'establecimientos', estId), (s) => {
        if (!s.exists()) { if (!s.metadata.fromCache) setNoExiste(true); return; }
        setEst({ id: s.id, ...s.data() });
      }, () => setNoExiste(true)),
      onSnapshot(query(collection(db, 'profesionales'), where('establecimientoId', '==', estId)), (s) => {
        setEquipo(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => barberoVinculadoA(p, estId))
          .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''))));
      }, () => setEquipo([])),
    ];
    return () => subs.forEach((u) => u());
  }, [estId]);

  const disponible = est && equipo && perfilBarberiaCompleto(est, equipo.length) && agendaEnLinea(est);
  const hoy = hoyISO();
  const horarioHoy = useMemo(() => (est ? horarioDia(est, hoy) : null), [est, hoy]);
  const whatsapp = String(est?.whatsapp || est?.telefono || '').replace(/\D/g, '');
  const mapa = est?.ubicacion?.lat != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${est.ubicacion.lat},${est.ubicacion.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([est?.direccion, est?.ciudad].filter(Boolean).join(', '))}`;
  const perfil = sesion.perfil;

  if (noExiste || (est && equipo && !disponible)) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-50">
        <img src={LOGO_VISARKA} alt="VISARKA" className="w-14 h-14 object-contain" />
        <p className="font-black text-slate-900 text-lg">{est?.nombre ? `${est.nombre} aún no recibe reservas en línea` : 'Este link ya no está disponible'}</p>
        <p className="text-sm text-slate-500 max-w-xs">Vuelve pronto o escríbele directamente a la barbería.</p>
        <button type="button" onClick={() => navigate('/')} className="vk-presion bg-vk text-white font-extrabold px-5 py-2.5 rounded-full cursor-pointer">Ir a VISARKA</button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-slate-50 to-sky-50/60 text-slate-800 pb-10">
      <header className="bg-vk-intenso text-white relative overflow-hidden rounded-b-[2.5rem]">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-20 bottom-0 w-60 h-60 rounded-full bg-cyan-300/15 pointer-events-none" />
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-10">
          {sesion.usuario && perfil && (
            <div className="flex justify-end">
              <button type="button" onClick={() => navigate('/cliente')} className="vk-presion flex items-center gap-2 bg-white/15 ring-1 ring-white/25 pl-1 pr-3 py-1 rounded-full cursor-pointer">
                <span className="w-7 h-7 rounded-full bg-white text-blue-700 text-xs font-black flex items-center justify-center">{iniciales(nombreCompleto(perfil))}</span>
                <span className="text-xs font-bold">Mi cuenta</span>
              </button>
            </div>
          )}

          <div className={`flex items-center gap-4 ${sesion.usuario && perfil ? 'mt-4' : 'mt-2'}`}>
            <span className="w-24 h-24 sm:w-28 sm:h-28 rounded-[1.75rem] overflow-hidden bg-white/20 ring-4 ring-white/30 shadow-xl shrink-0 flex items-center justify-center text-3xl font-black">
              {!est ? <span className="vk-esqueleto bg-white/25! w-full h-full" /> : est.foto ? <img src={est.foto} alt={est.nombre} className="w-full h-full object-cover" fetchPriority="high" /> : iniciales(est.nombre)}
            </span>
            <div className="min-w-0">
              {!est ? (
                <><span className="vk-esqueleto bg-white/25! block h-7 w-44" /><span className="vk-esqueleto bg-white/20! block h-4 w-28 mt-2" /></>
              ) : (
                <>
                  <p className="text-xs font-bold text-sky-100 uppercase tracking-wider">{categoriaDe(est).nombre}</p>
                  <h1 className="text-2xl sm:text-3xl font-black leading-tight break-words flex items-center gap-2 flex-wrap"><span>{est.nombre}</span>{est.verificado && <InsigniaVerificado tam={18} />}</h1>
                  {est.nivel?.n > 0 && <InsigniaNivel nivel={est.nivel.n} tam="md" className="mt-1.5" />}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold"><MapPin size={13} /> {[est.barrio, est.ciudad].filter(Boolean).join(', ') || est.ciudad}</span>
                    {califEst && (
                      <span className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold"><Star size={13} className="fill-amber-300 text-amber-300" /> {califEst.promedio.toFixed(1)} ({califEst.total})</span>
                    )}
                    {horarioHoy && (
                      <span className="flex items-center gap-1 bg-white/15 ring-1 ring-white/25 px-2.5 py-1 rounded-full text-xs font-bold">
                        <Clock size={13} /> {horarioHoy.abierto ? `Hoy ${hora12(horarioHoy.inicio)} – ${hora12(horarioHoy.fin)}` : 'Hoy cerrado'}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          {est?.descripcion && <p className="text-sm text-sky-50/90 mt-4 line-clamp-2 max-w-xl">{est.descripcion}</p>}
          {est && (
            <div className="flex flex-wrap gap-2 mt-4">
              <a href={mapa} target="_blank" rel="noreferrer" className="vk-presion flex items-center gap-1.5 bg-white text-blue-800 text-xs font-extrabold px-3.5 py-2 rounded-full"><Navigation size={14} /> Cómo llegar</a>
              {whatsapp && <a href={`https://wa.me/${numeroWhatsApp(whatsapp, est?.pais)}`} target="_blank" rel="noreferrer" className="vk-presion flex items-center gap-1.5 bg-white/15 ring-1 ring-white/30 text-white text-xs font-extrabold px-3.5 py-2 rounded-full"><MessageCircle size={14} /> WhatsApp</a>}
              {equipo?.length > 0 && (
                <span className="flex items-center gap-1.5 bg-white/15 ring-1 ring-white/25 text-white text-xs font-bold pl-1.5 pr-3 py-1 rounded-full">
                  <span className="flex -space-x-2">
                    {equipo.slice(0, 4).map((b) => (
                      <span key={b.id} className="w-6 h-6 rounded-full overflow-hidden ring-2 ring-blue-700 bg-white text-blue-700 text-[9px] font-black flex items-center justify-center">
                        {b.foto || b.fotoUrl ? <img src={b.foto || b.fotoUrl} alt="" className="w-full h-full object-cover" /> : iniciales([b.nombre, b.apellido].filter(Boolean).join(' '))}
                      </span>
                    ))}
                  </span>
                  <Users size={13} /> {equipo.length} {equipo.length === 1 ? 'profesional' : 'profesionales'}
                </span>
              )}
            </div>
          )}
          {est && redesConEnlace(est.redes).length > 0 && <div className="mt-3"><BotonesRedes redes={est.redes} /></div>}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-3 sm:px-6 -mt-5 relative space-y-4">
        {!disponible ? (
          <div className="bg-white ring-1 ring-slate-200/80 rounded-[2rem] shadow-xl p-5 space-y-3">
            <div className="vk-esqueleto h-6 w-48" />
            {[0, 1, 2].map((n) => <div key={n} className="vk-esqueleto h-16 rounded-2xl" />)}
          </div>
        ) : (
          <FlujoReservaBarberia est={est} estId={estId} equipo={equipo} sesion={sesion} />
        )}
        {disponible && <TiendaLink est={est} estId={estId} sesion={sesion} />}
        {disponible && (
          <button type="button" onClick={() => navigate('/')} className="mx-auto flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 pt-2 cursor-pointer">
            <img src={LOGO_VISARKA} alt="" className="w-4 h-4 object-contain opacity-80" /> Agenda con <span className="text-blue-700 tracking-wider">VISARKA</span>
          </button>
        )}
      </main>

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
