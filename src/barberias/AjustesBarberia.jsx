import React, { useState } from 'react';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { Check, Copy, ExternalLink, Loader2, LogOut, Store, Clock3, Link2, LocateFixed } from 'lucide-react';
import { db } from '../components/firebase';
import { DIAS, HORARIO_DEFECTO } from './utilBarberia';
import { Boton, Campo, Encabezado, claseInput } from './ui';

export default function AjustesBarberia({ uid, establecimiento, onAviso, onSalir }) {
  const [f, setF] = useState(() => ({
    nombre: establecimiento.nombre || '', whatsapp: establecimiento.whatsapp || establecimiento.telefono || '',
    direccion: establecimiento.direccion || '', ciudad: establecimiento.ciudad || 'Bogotá',
  }));
  const [horario, setHorario] = useState(() => ({ ...HORARIO_DEFECTO, ...(establecimiento.horarioBarberia || {}) }));
  const [guardando, setGuardando] = useState(false);
  const [ubicacion, setUbicacion] = useState(establecimiento.ubicacion || null);
  const [ubicando, setUbicando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setDia = (id, k, v) => setHorario((h) => ({ ...h, [id]: { ...h[id], [k]: v } }));
  const enlace = `${window.location.origin}/agendaestablecimiento?id=${uid}`;

  const guardar = async () => {
    if (!f.nombre.trim()) return onAviso('Escribe el nombre de la barbería.');
    setGuardando(true);
    try {
      await updateDoc(doc(db, 'establecimientos', uid), {
        nombre: f.nombre.trim(), whatsapp: f.whatsapp.replace(/\D/g, ''), direccion: f.direccion.trim(), ciudad: f.ciudad.trim(),
        horarioBarberia: horario, ...(ubicacion ? { ubicacion } : {}),
      });
      // Los productos ya publicados toman el nombre y el WhatsApp nuevos.
      const productos = await getDocs(query(collection(db, 'marketplace'), where('establecimientoId', '==', uid)));
      await Promise.all(productos.docs.map((d) => updateDoc(d.ref, { establecimientoNombre: f.nombre.trim(), whatsapp: f.whatsapp.replace(/\D/g, '') })));
      onAviso('Ajustes guardados');
    } catch (e) { console.error(e); onAviso('No se pudieron guardar los ajustes.'); } finally { setGuardando(false); }
  };

  // Ubicación exacta para que los clientes cercanos encuentren la barbería.
  const tomarUbicacion = () => {
    if (!navigator.geolocation) return onAviso('Este dispositivo no permite obtener la ubicación.');
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const u = { lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) };
        setUbicacion(u);
        try { await updateDoc(doc(db, 'establecimientos', uid), { ubicacion: u }); onAviso('Ubicación guardada: los clientes cercanos ya te ven'); } catch (e) { console.error(e); onAviso('No se pudo guardar la ubicación.'); }
        setUbicando(false);
      },
      () => { setUbicando(false); onAviso('Activa el permiso de ubicación del navegador.'); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const copiar = async () => {
    try { await navigator.clipboard.writeText(enlace); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* sin portapapeles */ }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <Encabezado titulo="Ajustes" texto="Datos de tu barbería, horario de atención y enlace de reservas.">
        <Boton onClick={guardar} disabled={guardando}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton>
      </Encabezado>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Store size={16} className="text-blue-600" /> Tu barbería</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseInput} /></Campo>
          <Campo etiqueta="WhatsApp" ayuda="Lo usan los clientes para pedir tus productos."><input inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="300 123 4567" className={claseInput} /></Campo>
          <Campo etiqueta="Dirección"><input value={f.direccion} onChange={(e) => set('direccion', e.target.value)} className={claseInput} /></Campo>
          <Campo etiqueta="Ciudad"><input value={f.ciudad} onChange={(e) => set('ciudad', e.target.value)} className={claseInput} /></Campo>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-slate-50 rounded-2xl px-3 py-2.5">
          <span className="text-xs text-slate-600 flex-1 min-w-[12rem]">
            {ubicacion ? <>Ubicación en el mapa guardada <b>({ubicacion.lat.toFixed(4)}, {ubicacion.lng.toFixed(4)})</b>. Apareces en “Barberías cerca de ti”.</> : 'Guarda la ubicación (estando en la barbería) para aparecer a los clientes cercanos.'}
          </span>
          <Boton variante="borde" onClick={tomarUbicacion} disabled={ubicando}>{ubicando ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />} {ubicacion ? 'Actualizar ubicación' : 'Usar mi ubicación'}</Boton>
        </div>
        <p className="text-xs text-slate-500">Correo de acceso: <b>{establecimiento.email || '—'}</b></p>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Clock3 size={16} className="text-blue-600" /> Horario de atención</h2>
        <p className="text-xs text-slate-500 mt-0.5">Es el horario base. Los turnos de cada barbero se ajustan en Equipo.</p>
        <div className="space-y-1.5 mt-3">
          {DIAS.map((d) => {
            const h = horario[d.id];
            return (
              <div key={d.id} className={`flex items-center gap-2 rounded-2xl px-2.5 py-2 ${h.abierto !== false ? 'bg-blue-50/50 ring-1 ring-blue-100' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                <button type="button" role="switch" aria-checked={h.abierto !== false} aria-label={`Abierto el ${d.id}`} onClick={() => setDia(d.id, 'abierto', h.abierto === false)} className={`w-10 h-6 rounded-full p-1 flex items-center shrink-0 cursor-pointer transition-colors ${h.abierto !== false ? 'bg-blue-600' : 'bg-slate-300'}`}>
                  <span className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${h.abierto !== false ? 'translate-x-4' : ''}`} />
                </button>
                <span className="w-10 text-sm font-extrabold text-slate-800">{d.corto}</span>
                {h.abierto !== false ? (
                  <span className="flex items-center gap-1.5 ml-auto">
                    <input type="time" value={h.inicio} onChange={(e) => setDia(d.id, 'inicio', e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-lg px-2 py-1 text-[16px] sm:text-sm w-[6.5rem]" aria-label={`Abre ${d.id}`} />
                    <span className="text-slate-400 text-xs">a</span>
                    <input type="time" value={h.fin} onChange={(e) => setDia(d.id, 'fin', e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-lg px-2 py-1 text-[16px] sm:text-sm w-[6.5rem]" aria-label={`Cierra ${d.id}`} />
                  </span>
                ) : <span className="ml-auto text-xs font-bold text-slate-400">Cerrado</span>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Link2 size={16} className="text-blue-600" /> Enlace de reservas</h2>
        <p className="text-xs text-slate-500 mt-0.5">Compártelo en Instagram o WhatsApp para que tus clientes agenden.</p>
        <div className="flex gap-2 mt-3">
          <input readOnly value={enlace} className={`${claseInput} flex-1 text-xs`} aria-label="Enlace de reservas" />
          <Boton variante="borde" onClick={copiar} aria-label="Copiar enlace">{copiado ? <Check size={16} /> : <Copy size={16} />}</Boton>
          <a href={enlace} target="_blank" rel="noreferrer" className="vk-presion inline-flex items-center justify-center px-3 rounded-xl bg-slate-100 text-slate-700" aria-label="Abrir enlace"><ExternalLink size={16} /></a>
        </div>
      </section>

      <Boton variante="peligro" onClick={onSalir} className="w-full sm:w-auto"><LogOut size={16} /> Cerrar sesión</Boton>
    </div>
  );
}
