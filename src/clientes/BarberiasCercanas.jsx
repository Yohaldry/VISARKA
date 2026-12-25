import { rutaBarberia } from '../barberias/enlaceBarberia';
import { InsigniaNivel, InsigniaVerificado } from '../components/niveles/Niveles';
import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { contarVinculados, perfilBarberiaCompleto } from '../components/perfilCompleto';
import { agendaEnLinea } from '../barberias/membresia';
import { horarioDia } from '../barberias/utilBarberia';
import { Bike, CalendarDays, ChevronRight, Clock3, LocateFixed, MapPin, Navigation, Radar, Sparkles, Store, Sunrise, X } from 'lucide-react';
import { useProfesionalesPublicos } from './profesionalesDisponibles';
import { mismaCiudad, useMiUbicacion } from '../components/ubicacion/miCiudad';
import { paisDe } from '../components/ubicacion/moneda';
import { centroCiudad, zonaProfesional } from './zonasCoordenadas';
import { authCliente } from '../components/firebase';
import { usePresenciaBusqueda } from './demanda';
import { dbCliente } from '../components/firebase';
import { distanciaKm } from '../mensajeria/mx';
import MapaBarberias from './MapaBarberias';
import FiltroCategorias from './FiltroCategorias';
import { categoriaDe, deCategoria } from '../barberias/categorias';

/*
  Barberías cerca del cliente: mapa panorámico con su ubicación, las barberías en verde (cerca)
  o amarillo (más lejos, pero activas), filtro por kilómetros o por ciudad y recomendaciones
  (la más cercana, la que abre más temprano, las abiertas ahora). Nunca salen barberías de
  otra ciudad o país lejos del cliente.
*/
const CERCA_KM = 3;
const RADIOS = [8, 15, 25, 40];
const textoKm = (km) => (km == null ? '' : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`);
const hora = (m) => { const h = Math.floor(m / 60); return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${h >= 12 ? 'p. m.' : 'a. m.'}`; };
const isoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const norm = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

function enlaceMapa(e) {
  if (e.ubicacion?.lat != null) return `https://www.google.com/maps/dir/?api=1&destination=${e.ubicacion.lat},${e.ubicacion.lng}`;
  const q = [e.direccion, e.ciudad].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

// Estado de hoy: abierta ahora, abre más tarde o cerrada (y cuándo abre mañana).
function estadoHoy(e, ahora = new Date()) {
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  const h = horarioDia(e, isoDe(ahora));
  if (h.abierto && min >= h.inicio && min < h.fin) return { tipo: 'abierta', texto: `Abierta · hasta ${hora(h.fin)}`, inicio: h.inicio, fin: h.fin };
  if (h.abierto && min < h.inicio) return { tipo: 'luego', texto: `Abre hoy ${hora(h.inicio)}`, inicio: h.inicio };
  const m = new Date(ahora); m.setDate(m.getDate() + 1);
  const hm = horarioDia(e, isoDe(m));
  return { tipo: 'cerrada', texto: hm.abierto ? `Abre mañana ${hora(hm.inicio)}` : 'Cerrada hoy', inicio: hm.abierto ? hm.inicio + 1440 : 99999 };
}

export default function BarberiasCercanas({ ciudadCliente = '', onPedirDomicilio }) {
  const [barberias, setBarberias] = useState(null);
  const [yo, setYo] = useState(null);
  // Mientras el cliente tenga esta vista abierta, su zona cuenta como demanda; al salir se borra.
  usePresenciaBusqueda(dbCliente, authCliente.currentUser?.uid, yo);
  const [estadoGps, setEstadoGps] = useState('inicial'); // inicial | buscando | listo | negado
  const [radio, setRadio] = useState(() => Math.max(8, Number(localStorage.getItem('vk_radio_barberias')) || 8));
  const [ciudad, setCiudad] = useState(() => localStorage.getItem('vk_ciudad_cliente') || '');
  const { ubicacion: gps } = useMiUbicacion();
  const { activos } = useProfesionalesPublicos();
  const [escaneando, setEscaneando] = useState(true);
  useEffect(() => { const t = setTimeout(() => setEscaneando(false), 2600); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!ciudad && ciudadCliente) setCiudad(ciudadCliente); }, [ciudadCliente]); // eslint-disable-line react-hooks/exhaustive-deps
  const [elegida, setElegida] = useState(null);
  const [categoria, setCategoria] = useState('todas');

  useEffect(() => {
    let vivo = true;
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
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
        setYo(pos); setEstadoGps('listo');
      },
      () => setEstadoGps('negado'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );
  };
  useEffect(() => {
    // Apenas entra, el mapa empieza a buscar: pide la ubicación salvo que la haya negado.
    if (!navigator.permissions?.query) { ubicar(); return; }
    navigator.permissions.query({ name: 'geolocation' }).then((r) => { if (r.state !== 'denied') ubicar(); else setEstadoGps('negado'); }).catch(() => ubicar());
  }, []);

  const cambiarRadio = (r) => { setRadio(r); setElegida(null); try { localStorage.setItem('vk_radio_barberias', String(r)); } catch { /* sin almacenamiento */ } };
  const cambiarCiudad = (c) => { setCiudad(c); setElegida(null); try { localStorage.setItem('vk_ciudad_cliente', c); } catch { /* sin almacenamiento */ } };

  // Solo las del país donde está el cliente (por GPS o, sin GPS, por su conexión).
  const delPais = (e) => !gps?.iso || !e.pais || paisDe(e.pais).iso === gps.iso;
  const ciudades = useMemo(() => [...new Set((barberias || []).filter(delPais).map((e) => String(e.ciudad || '').trim()).filter(Boolean))].sort(), [barberias, gps?.iso]); // eslint-disable-line react-hooks/exhaustive-deps
  // Sin ciudad elegida, toma la de su ubicación.
  useEffect(() => { if (!ciudad && gps?.ciudad) { const c = ciudades.find((x) => mismaCiudad(x, gps.ciudad)); if (c) setCiudad(c); } }, [gps?.ciudad, ciudades]); // eslint-disable-line react-hooks/exhaustive-deps

  // Con GPS: solo las que están dentro del radio. Sin GPS: solo las de la ciudad elegida.
  const enZona = useMemo(() => {
    if (!barberias) return [];
    const ahora = new Date();
    const base = barberias.filter(delPais).map((e) => {
      const km = distanciaKm(yo, e.ubicacion);
      return { ...e, km, cerca: km != null ? km <= Math.min(CERCA_KM, radio) : true, hoy: estadoHoy(e, ahora) };
    });
    // Con GPS: las del radio, y las de la misma ciudad que aún no tienen ubicación en el mapa.
    if (yo) return base.filter((e) => (e.km != null ? e.km <= radio : mismaCiudad(e.ciudad, gps?.ciudad || ciudadCliente))).sort((a, b) => (a.km ?? 999) - (b.km ?? 999));
    if (!ciudad) return [];
    return base.filter((e) => norm(e.ciudad) === norm(ciudad)).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
  }, [barberias, yo, radio, ciudad, gps?.iso]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => enZona.filter((e) => deCategoria(e, categoria)), [enZona, categoria]);

  // Profesionales a domicilio disponibles, agrupados por zona (nunca su punto real).
  const zonasPro = useMemo(() => {
    const ref = yo || centroCiudad(ciudad);
    if (!ref) return [];
    const grupos = new Map();
    (activos || []).forEach((p) => {
      const z = zonaProfesional(p);
      if (!z) return;
      const km = distanciaKm(ref, z);
      if (km == null || km > (yo ? radio : 30)) return;
      const k = String(z.zona || 'Zona').toLowerCase();
      const g = grupos.get(k) || { id: `zona-${k}`, zona: z.zona || 'Tu zona', lat: z.lat, lng: z.lng, cantidad: 0, km, fotos: [] };
      g.cantidad += 1; g.km = Math.min(g.km, km);
      if (p.foto && g.fotos.length < 3) g.fotos.push(p.foto);
      grupos.set(k, g);
    });
    return [...grupos.values()].map((g) => ({ ...g, cerca: yo ? g.km <= Math.min(CERCA_KM, radio) : true })).sort((a, b) => a.km - b.km);
  }, [activos, yo, radio, ciudad]);
  const totalPro = zonasPro.reduce((n, g) => n + g.cantidad, 0);
  const buscando = escaneando || estadoGps === 'buscando' || barberias === null;

  // Recomendaciones según cercanía y horario.
  const sugerencias = useMemo(() => {
    if (lista.length < 1) return [];
    const s = [];
    const masCerca = yo ? lista[0] : null;
    if (masCerca) s.push({ id: 'cerca', Icono: MapPin, color: 'from-emerald-500 to-teal-500', titulo: `${masCerca.nombre} es la más cercana`, texto: `A ${textoKm(masCerca.km)} de ti · ${masCerca.hoy.texto}`, e: masCerca });
    const porAbrir = lista.filter((e) => e.hoy.tipo !== 'abierta');
    if (porAbrir.length && porAbrir.length === lista.length) {
      const temprano = [...porAbrir].sort((a, b) => a.hoy.inicio - b.hoy.inicio || (a.km ?? 0) - (b.km ?? 0))[0];
      const otra = porAbrir.find((e) => e.id !== temprano.id && e.hoy.inicio > temprano.hoy.inicio);
      s.push({ id: 'temprano', Icono: Sunrise, color: 'from-amber-400 to-orange-500', titulo: `${temprano.nombre} abre más temprano`, texto: `${temprano.hoy.texto}${otra ? ` · ${Math.round((otra.hoy.inicio - temprano.hoy.inicio) / 60 * 10) / 10} h antes que ${otra.nombre}` : ''}${temprano.km != null ? ` · a ${textoKm(temprano.km)}` : ''}`, e: temprano });
    } else {
      const abiertas = lista.filter((e) => e.hoy.tipo === 'abierta');
      if (abiertas.length) {
        const tarde = [...abiertas].sort((a, b) => b.hoy.fin - a.hoy.fin)[0];
        const unica = abiertas.filter((e) => e.hoy.fin === tarde.hoy.fin).length === 1 && abiertas.length > 1;
        s.push({ id: 'abiertas', Icono: Clock3, color: 'from-sky-500 to-blue-600', titulo: `${abiertas.length} ${abiertas.length === 1 ? 'abierta' : 'abiertas'} ahora cerca de ti`, texto: unica ? `${tarde.nombre} atiende hasta más tarde (${hora(tarde.hoy.fin)})` : `Atienden hasta las ${hora(tarde.hoy.fin)}`, e: tarde });
      }
      // La que abre más temprano (hoy si aún no abre; si no, mañana).
      const proxima = (e) => e.hoy.tipo === 'luego' ? e.hoy.inicio : (e.hoy.tipo === 'cerrada' ? e.hoy.inicio : horarioDia(e, isoDe(new Date(Date.now() + 864e5))).inicio + 1440);
      const orden = lista.map((e) => ({ e, ini: proxima(e) })).filter((x) => Number.isFinite(x.ini) && x.ini < 99999).sort((a, b) => a.ini - b.ini || (a.e.km ?? 0) - (b.e.km ?? 0));
      const pri = orden[0];
      const otra = pri && orden.find((x) => x.ini > pri.ini);
      if (pri && otra) {
        const dif = Math.round((otra.ini - pri.ini) / 60 * 10) / 10;
        const cuando = pri.ini >= 1440 ? `mañana ${hora(pri.ini - 1440)}` : `hoy ${hora(pri.ini)}`;
        s.push({ id: 'temprano', Icono: Sunrise, color: 'from-amber-400 to-orange-500', titulo: `${pri.e.nombre} abre más temprano`, texto: `Abre ${cuando} · ${dif} h antes que ${otra.e.nombre}${pri.e.km != null ? ` · a ${textoKm(pri.e.km)}` : ''}`, e: pri.e });
      }
    }
    return s.slice(0, 3);
  }, [lista, yo]);

  return (
    <section aria-labelledby="titulo-cercanas" className="space-y-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <h2 id="titulo-cercanas" className="text-base font-black text-slate-900">Cerca de ti</h2>
          <p className="text-[11px] text-slate-500">{yo || ciudad ? 'Establecimientos y profesionales a domicilio' : 'Activa tu ubicación o elige tu ciudad'}</p>
        </div>
        {estadoGps !== 'listo' ? (
          <button type="button" onClick={ubicar} disabled={estadoGps === 'buscando'} className="vk-presion text-xs font-bold text-white bg-vk px-3 py-2 rounded-full flex items-center gap-1 cursor-pointer disabled:opacity-60 shadow-md shadow-sky-500/25">
            <LocateFixed size={14} /> {estadoGps === 'buscando' ? 'Ubicando…' : 'Usar mi ubicación'}
          </button>
        ) : (
          <span className="text-[11px] font-extrabold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full flex items-center gap-1"><Navigation size={12} /> Ubicado</span>
        )}
      </div>

      {/* Filtros */}
      <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
        {yo ? RADIOS.map((r) => (
          <button key={r} type="button" onClick={() => cambiarRadio(r)} className={`vk-presion shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition ${radio === r ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>{r} km</button>
        )) : (
          <select value={ciudad} onChange={(e) => cambiarCiudad(e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-sm font-bold text-slate-700 outline-none">
            <option value="">Elige tu ciudad</option>
            {ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>
      {(yo || ciudad) && enZona.length > 0 && <FiltroCategorias lista={enZona} valor={categoria} onCambiar={(c) => { setCategoria(c); setElegida(null); }} />}
      {estadoGps === 'negado' && <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2">No pudimos obtener tu ubicación. Activa el permiso o elige tu ciudad.</p>}

      <div className="relative">
        <MapaBarberias yo={yo} radioKm={yo ? radio : null} barberias={lista} profesionales={buscando ? [] : zonasPro} elegida={elegida} onElegir={(e) => setElegida((x) => (x?.id === e.id ? null : e))} />
        {buscando ? (
          <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
            <div className="vk-radar-barrido" />
            <span className="absolute left-1/2 top-3 -translate-x-1/2 bg-slate-900/85 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5 whitespace-nowrap shadow-lg">
              <Radar size={13} className="animate-spin" /> {estadoGps === 'buscando' ? 'Ubicándote…' : 'Buscando establecimientos y profesionales…'}
            </span>
          </div>
        ) : (yo || ciudad) && (
          <span className="vk-aparecer absolute left-1/2 top-3 -translate-x-1/2 bg-white/95 text-slate-800 text-[11px] font-extrabold px-3 py-1.5 rounded-full shadow-lg ring-1 ring-slate-200 whitespace-nowrap pointer-events-none">
            {lista.length} {lista.length === 1 ? 'establecimiento' : 'establecimientos'} · {totalPro} a domicilio
          </span>
        )}
      </div>

      {!buscando && totalPro > 0 && (
        <button type="button" onClick={() => onPedirDomicilio?.('inmediato')} className="vk-aparecer vk-presion w-full rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-3 flex items-center gap-3 text-left cursor-pointer shadow-lg shadow-violet-500/25">
          <span className="flex -space-x-2 shrink-0">
            {zonasPro.flatMap((g) => g.fotos).slice(0, 3).map((f, i) => <img key={i} src={f} alt="" className="w-8 h-8 rounded-full object-cover ring-2 ring-white" />)}
            {!zonasPro.some((g) => g.fotos.length) && <span className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center"><Bike size={17} /></span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black">{totalPro} {totalPro === 1 ? 'profesional disponible' : 'profesionales disponibles'} a domicilio</span>
            <span className="block text-[11px] text-white/80 truncate">En {zonasPro.slice(0, 3).map((g) => g.zona).join(', ')}{zonasPro[0] && yo ? ` · el más cerca a ${textoKm(zonasPro[0].km)}` : ''}</span>
          </span>
          <ChevronRight size={18} className="shrink-0" />
        </button>
      )}

      {barberias === null ? null : (
        <>

          {elegida && (
            <article className="vk-aparecer -mt-14 mx-2 relative z-10 bg-white rounded-3xl shadow-xl ring-1 ring-slate-200 p-3.5">
              <button type="button" onClick={() => setElegida(null)} aria-label="Cerrar" className="absolute right-2.5 top-2.5 w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"><X size={15} /></button>
              <Fila e={elegida} grande />
            </article>
          )}

          {sugerencias.length > 0 && (
            <div className="grid gap-2">
              {sugerencias.map((s, n) => (
                <button key={s.id} type="button" onClick={() => setElegida(s.e)} style={{ animationDelay: `${n * 80}ms` }}
                  className="vk-aparecer vk-presion w-full text-left rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm p-3 flex items-center gap-3 cursor-pointer">
                  <span className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${s.color} text-white flex items-center justify-center shrink-0`}><s.Icono size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-slate-400"><Sparkles size={11} /> Te recomendamos</span>
                    <span className="block text-sm font-extrabold text-slate-900 truncate">{s.titulo}</span>
                    <span className="block text-xs text-slate-500 truncate">{s.texto}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {lista.length === 0 ? (
            <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-6 text-center">
              <Store size={26} className="mx-auto text-slate-300" />
              <p className="font-extrabold text-slate-900 mt-1">{categoria !== 'todas' && enZona.length ? `No hay ${categoriaDe({ categoria }).plural.toLowerCase()} en esta zona` : yo ? `No hay establecimientos a ${radio} km` : ciudad ? `Aún no hay establecimientos en ${ciudad}` : 'Dinos dónde estás'}</p>
              <p className="text-sm text-slate-500">{yo ? (radio < 40 ? 'Prueba ampliando la distancia.' : 'Pronto verás aquí los establecimientos VISARKA cercanos.') : 'Activa tu ubicación o elige tu ciudad para ver lo que hay a tu alrededor.'}</p>
              {yo && radio < 40 && <button type="button" onClick={() => cambiarRadio(RADIOS[RADIOS.indexOf(radio) + 1] || 40)} className="mt-3 text-sm font-extrabold text-blue-700 cursor-pointer">Ampliar a {RADIOS[RADIOS.indexOf(radio) + 1] || 40} km</button>}
            </div>
          ) : (
            <div className="space-y-2">
              {lista.map((e, n) => (
                <article key={e.id} style={{ animationDelay: `${Math.min(n, 8) * 50}ms` }}
                  className={`vk-aparecer bg-white rounded-3xl p-3 shadow-sm ring-1 transition ${elegida?.id === e.id ? 'ring-2 ring-blue-500' : 'ring-slate-200/80'}`}>
                  <Fila e={e} onFoco={() => setElegida(e)} />
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Fila({ e, grande, onFoco }) {
  const mapa = enlaceMapa(e);
  return (
    <div>
      <button type="button" onClick={onFoco} className="w-full flex items-start gap-3 text-left cursor-pointer">
        <span className={`${grande ? 'w-14 h-14' : 'w-12 h-12'} rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 overflow-hidden ring-2 ${e.cerca ? 'ring-emerald-400' : 'ring-amber-300'}`}>
          {e.foto ? <img src={e.foto} alt="" className="w-full h-full object-cover" /> : <Store size={20} />}
        </span>
        <span className="min-w-0 flex-1 pr-8">
          <span className="flex items-center gap-1 font-black text-slate-900 min-w-0"><span className="truncate">{e.nombre}</span>{e.verificado && <InsigniaVerificado tam={11} />}{e.nivel?.n > 0 && <InsigniaNivel nivel={e.nivel.n} className="shrink-0" />}</span>
          <span className="block text-[10.5px] font-black uppercase tracking-wider text-violet-600">{categoriaDe(e).emoji} {categoriaDe(e).nombre}</span>
          <span className="block text-xs text-slate-500 truncate">{[e.direccion, e.ciudad].filter(Boolean).join(', ')}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            {e.km != null && <span className={`text-[10.5px] font-black px-2 py-0.5 rounded-full ${e.cerca ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{textoKm(e.km)} · {e.cerca ? 'Cerca' : 'Un poco más lejos'}</span>}
            <span className={`text-[10.5px] font-extrabold flex items-center gap-1 ${e.hoy.tipo === 'abierta' ? 'text-emerald-600' : 'text-slate-500'}`}><span className={`w-1.5 h-1.5 rounded-full ${e.hoy.tipo === 'abierta' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />{e.hoy.texto}</span>
          </span>
        </span>
      </button>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <a href={rutaBarberia(e)} className="vk-presion h-10 rounded-xl bg-vk text-white text-sm font-extrabold flex items-center justify-center gap-1.5"><CalendarDays size={15} /> Agendar</a>
        {mapa ? (
          <a href={mapa} target="_blank" rel="noreferrer" className="vk-presion h-10 rounded-xl bg-slate-100 text-slate-700 text-sm font-extrabold flex items-center justify-center gap-1.5"><Navigation size={15} /> Cómo llegar</a>
        ) : <span className="h-10 rounded-xl bg-slate-50 text-slate-400 text-xs font-bold flex items-center justify-center">Sin mapa</span>}
      </div>
    </div>
  );
}
