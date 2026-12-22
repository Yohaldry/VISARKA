import React, { useEffect, useMemo, useState } from 'react';
import { InsigniaNivel, InsigniaVerificado } from '../../../components/niveles/Niveles';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Star, MapPin, CalendarDays, ChevronRight, SlidersHorizontal, Search, X } from 'lucide-react';
import { dbCliente as db } from '../../../components/firebase';
import { useClienteSesion } from '../../../clientes/cuentaCliente';
import ModalAccesoCliente from '../../../clientes/ModalAccesoCliente';
import BarraCliente from '../../../clientes/BarraCliente';
import { fmtCOP, leerServicios } from '../../../clientes/servicios';
import { iniciales, nombreProfesional, fotoProfesional } from '../../../clientes/profesionalesInfo';
import { useProfesionalesPublicos, useCalificacionesProfesionales, atiendeEnZona, zonasDe, normalizarTexto } from '../../../clientes/profesionalesDisponibles';
import { horaAMinutos } from '../agenda/agendaUtils';

const aFecha = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoyLocal = () => aFecha(new Date());
const minutosAhora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fechaCorta = (f) => {
  const [y, m, d] = f.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ');
};
const RANGOS = [
  ['todos', 'Todos los precios', () => true],
  ['bajo', 'Hasta $30.000', (p) => p <= 30000],
  ['medio', '$30.000 – $60.000', (p) => p > 30000 && p <= 60000],
  ['alto', 'Más de $60.000', (p) => p > 60000],
];

export default function CitasAnticipacion() {
  const navigate = useNavigate();
  const sesion = useClienteSesion();
  const { todos } = useProfesionalesPublicos();
  const calificaciones = useCalificacionesProfesionales();
  const hoy = hoyLocal();

  const [slots, setSlots] = useState(null);
  const [servicios, setServicios] = useState(null);
  const [zona, setZona] = useState(null);
  const [rango, setRango] = useState('todos');
  const [buscar, setBuscar] = useState('');
  const [acceso, setAcceso] = useState(null);

  // Horarios libres desde hoy y precios de todos los profesionales.
  useEffect(() => {
    const u1 = onSnapshot(query(collection(db, 'calendarioprofesionales'), where('fecha', '>=', hoy)), (s) => {
      setSlots(s.docs.map((d) => d.data()).filter((x) => !x.ocupado && x.hora && x.barberoId));
    }, () => setSlots([]));
    const u2 = onSnapshot(collection(db, 'servicios'), (s) => {
      const lista = leerServicios(s.docs.filter((d) => d.data().barberoId));
      const porId = new Map(s.docs.map((d) => [d.id, d.data().barberoId]));
      setServicios(lista.map((x) => ({ ...x, barberoId: porId.get(x.id) })));
    }, () => setServicios([]));
    return () => { u1(); u2(); };
  }, [hoy]);

  // Por profesional: días con cupo, próximo horario y precio desde.
  const disponibilidad = useMemo(() => {
    const minAhora = minutosAhora();
    const m = {};
    (slots || []).forEach((x) => {
      const min = horaAMinutos(x.hora);
      if (x.fecha === hoy && min <= minAhora) return;
      const e = (m[x.barberoId] = m[x.barberoId] || { dias: new Set(), proximo: null });
      e.dias.add(x.fecha);
      if (!e.proximo || x.fecha < e.proximo.fecha || (x.fecha === e.proximo.fecha && min < e.proximo.min)) e.proximo = { fecha: x.fecha, hora: x.hora, min };
    });
    (servicios || []).forEach((s) => {
      if (!m[s.barberoId]) return;
      m[s.barberoId].desde = Math.min(m[s.barberoId].desde ?? Infinity, s.precio);
      m[s.barberoId].servicios = (m[s.barberoId].servicios || 0) + 1;
    });
    return m;
  }, [slots, servicios, hoy]);

  const conCupo = useMemo(() => (todos || []).filter((p) => disponibilidad[p.id]), [todos, disponibilidad]);
  const zonaActiva = zona ?? (sesion.perfil?.zona && conCupo.some((p) => atiendeEnZona(p, sesion.perfil.zona)) ? sesion.perfil.zona : '');
  const zonas = useMemo(() => {
    const vistas = new Map();
    conCupo.forEach((p) => zonasDe(p).forEach((z) => { const k = String(z).trim(); if (k && !vistas.has(k.toLowerCase())) vistas.set(k.toLowerCase(), k); }));
    return [...vistas.values()].sort((a, b) => a.localeCompare(b));
  }, [conCupo]);

  const filtroPrecio = RANGOS.find(([id]) => id === rango)[2];
  const lista = conCupo
    .filter((p) => atiendeEnZona(p, zonaActiva))
    .filter((p) => rango === 'todos' || (disponibilidad[p.id].desde != null && filtroPrecio(disponibilidad[p.id].desde)))
    .filter((p) => !buscar.trim() || normalizarTexto(`${nombreProfesional(p)} ${p.especialidad || ''}`).includes(normalizarTexto(buscar)))
    .sort((a, b) => {
      const pa = disponibilidad[a.id].proximo; const pb = disponibilidad[b.id].proximo;
      return pa.fecha.localeCompare(pb.fecha) || pa.min - pb.min;
    });
  const cargando = todos === null || slots === null || servicios === null;
  const filtrosActivos = (zonaActiva ? 1 : 0) + (rango !== 'todos' ? 1 : 0) + (buscar.trim() ? 1 : 0);

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60 pb-10">
      <header className="bg-vk-intenso text-white rounded-b-[2.5rem] relative overflow-hidden">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-20 bottom-0 w-60 h-60 rounded-full bg-cyan-300/15 pointer-events-none" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-10">
          <BarraCliente sesion={sesion} onEntrar={() => setAcceso('entrar')} />
          <p className="text-xs font-extrabold tracking-widest text-sky-100 uppercase mt-6 flex items-center gap-1.5"><CalendarDays size={14} /> Agendar con anticipación</p>
          <h1 className="text-2xl sm:text-3xl font-black leading-tight mt-1">Elige tu profesional y tu horario</h1>
          <p className="text-sm text-sky-100 mt-1">
            {cargando ? 'Buscando horarios disponibles…' : `${conCupo.length} ${conCupo.length === 1 ? 'profesional con' : 'profesionales con'} horarios disponibles`}
          </p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-6 -mt-6 relative space-y-4">
        {/* Filtros */}
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl shadow-lg shadow-slate-900/5 p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <label className="flex-1 flex items-center gap-2 bg-slate-50 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 rounded-2xl px-3">
              <Search size={16} className="text-slate-400" />
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o especialidad" aria-label="Buscar profesional" className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
              {buscar && <button type="button" onClick={() => setBuscar('')} aria-label="Borrar búsqueda" className="text-slate-400 cursor-pointer"><X size={15} /></button>}
            </label>
            {filtrosActivos > 0 && (
              <button type="button" onClick={() => { setZona(''); setRango('todos'); setBuscar(''); }} className="vk-presion shrink-0 text-xs font-bold text-blue-700 bg-blue-50 px-3 py-2.5 rounded-2xl cursor-pointer">Limpiar</button>
            )}
          </div>
          <div>
            <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1"><MapPin size={12} /> Zona</p>
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
              {[['', 'Todas'], ...zonas.map((z) => [z, z])].map(([v, t]) => (
                <button key={t} type="button" onClick={() => setZona(v)} className={`vk-presion shrink-0 text-xs font-bold px-3.5 py-2 rounded-full cursor-pointer ${normalizarTexto(zonaActiva) === normalizarTexto(v) ? 'bg-vk text-white' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-700'}`}>{t}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1"><SlidersHorizontal size={12} /> Precio desde</p>
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
              {RANGOS.map(([id, t]) => (
                <button key={id} type="button" onClick={() => setRango(id)} className={`vk-presion shrink-0 text-xs font-bold px-3.5 py-2 rounded-full cursor-pointer ${rango === id ? 'bg-vk text-white' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-700'}`}>{t}</button>
              ))}
            </div>
          </div>
        </div>

        {cargando ? (
          <div className="grid sm:grid-cols-2 gap-3">{[0, 1, 2, 3].map((n) => <div key={n} className="vk-esqueleto h-40 rounded-3xl" />)}</div>
        ) : lista.length === 0 ? (
          <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-8 text-center">
            <span className="mx-auto w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center"><CalendarDays size={24} /></span>
            <p className="font-black text-slate-900 mt-3">{conCupo.length ? 'Ningún profesional coincide con tus filtros' : 'Aún no hay horarios publicados'}</p>
            <p className="text-sm text-slate-500 mt-1">{conCupo.length ? 'Prueba con otra zona o rango de precio.' : 'Vuelve pronto o pide un profesional ahora.'}</p>
            {conCupo.length > 0 && <button type="button" onClick={() => { setZona(''); setRango('todos'); setBuscar(''); }} className="vk-presion mt-3 bg-vk text-white font-extrabold text-sm px-5 py-3 rounded-2xl cursor-pointer">Ver todos</button>}
          </div>
        ) : (
          <>
            <p className="text-sm font-black text-slate-700 px-1">{lista.length} {lista.length === 1 ? 'resultado' : 'resultados'}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {lista.map((p, n) => {
                const d = disponibilidad[p.id];
                const foto = fotoProfesional(p);
                const nombre = nombreProfesional(p);
                const calif = calificaciones[p.id];
                return (
                  <article key={p.id} style={{ animationDelay: `${Math.min(n, 8) * 45}ms` }} className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm flex flex-col">
                    <div className="flex items-center gap-3">
                      <span className="w-16 h-16 rounded-2xl overflow-hidden bg-vk text-white text-lg font-black flex items-center justify-center shrink-0">{foto ? <img src={foto} alt="" className="w-full h-full object-cover" loading="lazy" /> : iniciales(nombre)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-extrabold text-slate-900 flex items-center gap-1 min-w-0"><span className="truncate">{nombre}</span>{p.verificado && <InsigniaVerificado tam={11} />}{p.nivel?.n > 0 && <InsigniaNivel nivel={p.nivel.n} className="shrink-0" />}</p>
                        <p className="text-xs text-slate-500 truncate">{p.especialidad || 'Profesional VISARKA'}</p>
                        <p className="flex items-center gap-2 mt-1">
                          {calif ? <span className="flex items-center gap-0.5 text-xs font-bold text-slate-700"><Star size={12} className="fill-amber-400 text-amber-400" /> {calif.promedio.toFixed(1)} <span className="text-slate-400 font-semibold">({calif.total})</span></span> : <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">Nuevo</span>}
                          {zonasDe(p)[0] && <span className="text-[11px] text-slate-500 truncate flex items-center gap-0.5"><MapPin size={11} /> {zonasDe(p).slice(0, 2).join(', ')}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <div className="bg-emerald-50 ring-1 ring-emerald-100 rounded-2xl px-3 py-2">
                        <p className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider">Próximo cupo</p>
                        <p className="text-sm font-black text-emerald-900 leading-tight">{d.proximo.fecha === hoy ? 'Hoy' : mayus(fechaCorta(d.proximo.fecha))}</p>
                        <p className="text-xs font-bold text-emerald-700">{d.proximo.hora}</p>
                      </div>
                      <div className="bg-slate-50 rounded-2xl px-3 py-2">
                        <p className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Desde</p>
                        <p className="text-sm font-black text-slate-900 tabular-nums">{d.desde != null ? fmtCOP(d.desde) : 'Por definir'}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-3">
                      <p className="text-xs font-bold text-slate-500">{d.dias.size} {d.dias.size === 1 ? 'día disponible' : 'días disponibles'}</p>
                      <button type="button" onClick={() => navigate(`/reservar/${p.id}?desde=agendar`)} className="vk-presion bg-vk text-white font-extrabold text-sm pl-4 pr-3 py-2.5 rounded-2xl shadow-md shadow-sky-500/25 flex items-center gap-1 cursor-pointer">Agendar <ChevronRight size={16} /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>

      <ModalAccesoCliente abierto={!!acceso} modoInicial={acceso || 'entrar'} perfilActual={sesion.perfil} onCerrar={() => setAcceso(null)} onListo={() => setAcceso(null)} />
    </div>
  );
}
