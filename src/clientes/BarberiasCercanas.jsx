import { rutaBarberia } from '../barberias/enlaceBarberia';
import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { contarVinculados, perfilBarberiaCompleto } from '../components/perfilCompleto';
import { agendaEnLinea } from '../barberias/membresia';
import { CalendarDays, LocateFixed, MapPin, Navigation, Store } from 'lucide-react';
import { dbCliente } from '../components/firebase';
import { distanciaKm } from '../mensajeria/mx';

// Barberías (establecimientos) cerca del cliente para ir a cortarse el cabello.
// Las que guardaron su ubicación se ordenan por distancia; las demás se muestran después,
// primero las de la misma ciudad del cliente.

const textoKm = (km) => (km == null ? '' : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`);

function enlaceMapa(e) {
  if (e.ubicacion?.lat != null) return `https://www.google.com/maps/dir/?api=1&destination=${e.ubicacion.lat},${e.ubicacion.lng}`;
  const q = [e.direccion, e.ciudad].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

export default function BarberiasCercanas({ ciudad = '', limite = 6 }) {
  const [barberias, setBarberias] = useState(null);
  const [yo, setYo] = useState(null);
  const [estadoGps, setEstadoGps] = useState('inicial'); // inicial | buscando | listo | negado
  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    let vivo = true;
    // Solo las barberías completas: perfil, servicios, barberos vinculados y horario.
    Promise.all([
      getDocs(collection(dbCliente, 'establecimientos')),
      getDocs(query(collection(dbCliente, 'profesionales'), where('establecimientoId', '!=', ''))).catch(() => null),
    ])
      .then(([s, pros]) => {
        if (!vivo) return;
        const equipo = (pros?.docs || []).map((d) => ({ id: d.id, ...d.data() }));
        setBarberias(s.docs.map((d) => ({ id: d.id, ...d.data() }))
          .filter((e) => perfilBarberiaCompleto(e, contarVinculados(equipo, e.id)) && agendaEnLinea(e)));
      })
      .catch((e) => { console.error(e); if (vivo) setBarberias([]); });
    return () => { vivo = false; };
  }, []);

  const ubicar = () => {
    if (!navigator.geolocation) { setEstadoGps('negado'); return; }
    setEstadoGps('buscando');
    navigator.geolocation.getCurrentPosition(
      (p) => { setYo({ lat: p.coords.latitude, lng: p.coords.longitude }); setEstadoGps('listo'); },
      () => setEstadoGps('negado'),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  };

  // Si el permiso ya estaba concedido, se ubica sin preguntar.
  useEffect(() => {
    navigator.permissions?.query({ name: 'geolocation' }).then((r) => { if (r.state === 'granted') ubicar(); }).catch(() => {});
  }, []);

  const lista = useMemo(() => {
    if (!barberias) return [];
    const c = ciudad.trim().toLowerCase();
    return barberias
      .map((e) => ({ ...e, km: distanciaKm(yo, e.ubicacion) }))
      .sort((a, b) => {
        if (a.km != null && b.km != null) return a.km - b.km;
        if (a.km != null) return -1;
        if (b.km != null) return 1;
        const ma = String(a.ciudad || '').toLowerCase() === c ? 0 : 1;
        const mb = String(b.ciudad || '').toLowerCase() === c ? 0 : 1;
        return ma - mb || String(a.nombre).localeCompare(String(b.nombre));
      });
  }, [barberias, yo, ciudad]);

  const visibles = verTodas ? lista : lista.slice(0, limite);

  return (
    <section aria-labelledby="titulo-cercanas">
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <h2 id="titulo-cercanas" className="text-base font-black text-slate-900">Barberías cerca de ti</h2>
        {estadoGps !== 'listo' && (
          <button type="button" onClick={ubicar} disabled={estadoGps === 'buscando'} className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-full flex items-center gap-1 cursor-pointer disabled:opacity-60">
            <LocateFixed size={14} /> {estadoGps === 'buscando' ? 'Ubicando…' : 'Usar mi ubicación'}
          </button>
        )}
      </div>
      {estadoGps === 'negado' && <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2 mb-2">No pudimos obtener tu ubicación. Activa el permiso de ubicación para ordenarlas por distancia.</p>}
      {barberias === null ? (
        <div className="flex gap-3 overflow-hidden">{[0, 1].map((i) => <div key={i} className="vk-esqueleto h-36 w-64 shrink-0 rounded-3xl" />)}</div>
      ) : lista.length === 0 ? (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-6 text-center">
          <Store size={26} className="mx-auto text-slate-300" />
          <p className="font-extrabold text-slate-900 mt-1">Aún no hay barberías en tu zona</p>
          <p className="text-sm text-slate-500">Pronto verás aquí las barberías VISARKA cercanas.</p>
        </div>
      ) : (
        <>
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 snap-x sm:grid sm:grid-cols-2 sm:overflow-visible">
            {visibles.map((e) => {
              const mapa = enlaceMapa(e);
              return (
                <article key={e.id} className="snap-start shrink-0 w-[16.5rem] sm:w-auto bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm flex flex-col">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 overflow-hidden">
                      {e.foto || e.logo ? <img src={e.foto || e.logo} alt="" className="w-full h-full object-cover" /> : <Store size={20} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-slate-900 truncate">{e.nombre}</p>
                      <p className="text-xs text-slate-500 truncate flex items-center gap-1"><MapPin size={12} className="shrink-0" /> {[e.direccion, e.ciudad].filter(Boolean).join(', ') || 'Dirección por confirmar'}</p>
                    </div>
                    {e.km != null && <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">{textoKm(e.km)}</span>}
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <a href={rutaBarberia(e)} className="vk-presion h-10 rounded-xl bg-vk text-white text-sm font-extrabold flex items-center justify-center gap-1.5"><CalendarDays size={15} /> Agendar</a>
                    {mapa ? (
                      <a href={mapa} target="_blank" rel="noreferrer" className="vk-presion h-10 rounded-xl bg-slate-100 text-slate-700 text-sm font-extrabold flex items-center justify-center gap-1.5"><Navigation size={15} /> Cómo llegar</a>
                    ) : <span className="h-10 rounded-xl bg-slate-50 text-slate-400 text-xs font-bold flex items-center justify-center">Sin mapa</span>}
                  </div>
                </article>
              );
            })}
          </div>
          {lista.length > limite && (
            <button type="button" onClick={() => setVerTodas((v) => !v)} className="w-full mt-1 text-sm font-bold text-blue-700 py-2 cursor-pointer">
              {verTodas ? 'Ver menos' : `Ver las ${lista.length} barberías`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
