import React, { useMemo, useState } from 'react';
import { Check, X, Scissors, Store, UserCheck, MapPin, Phone, Mail, Clock3 } from 'lucide-react';
import { Boton, Encabezado, Vacio, Modal, Campo, claseInput, Kpi } from '../barberias/ui';
import { Filtros } from './uiAdmin';
import { aprobarSolicitud, rechazarSolicitud } from '../clientes/solicitudesRol';

const ROL = { barbero: ['Barbero', Scissors, 'bg-sky-50 text-sky-700'], establecimiento: ['Barbería', Store, 'bg-indigo-50 text-indigo-700'] };
const fecha = (t) => (t?.seconds ? new Date(t.seconds * 1000).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

// Solicitudes de clientes que quieren pasar a barbero (3 cortes) o barbería (datos y logo).
// Al aprobar se crea su perfil y el cliente pasa a su panel con la misma cuenta.
export default function SolicitudesAdmin({ datos, usuario, onAviso }) {
  const [vista, setVista] = useState('pendiente');
  const [foto, setFoto] = useState(null);
  const [rechazo, setRechazo] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [cargando, setCargando] = useState('');
  const todas = useMemo(() => [...(datos.solicitudesRol || [])].sort((a, b) => (b.enviadaEn?.seconds || 0) - (a.enviadaEn?.seconds || 0)), [datos.solicitudesRol]);
  const pendientes = todas.filter((s) => s.estado === 'pendiente').reverse();
  const lista = vista === 'pendiente' ? pendientes : todas.filter((s) => s.estado !== 'pendiente');

  const aprobar = async (s) => {
    setCargando(s.id);
    try {
      await aprobarSolicitud(s, usuario);
      onAviso(`${ROL[s.rol][0]} aprobado: ${s.rol === 'establecimiento' ? s.nombreBarberia : s.nombre}`);
    } catch (e) {
      console.error(e);
      onAviso('No se pudo aprobar. Revisa tu conexión y los permisos.');
    } finally {
      setCargando('');
    }
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Solicitudes" texto="Clientes que piden pasar a barbero o barbería. Al aprobar, se activa su panel con la misma cuenta. Tiendas y domiciliarios se aprueban en Mensajería." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi titulo="Por aprobar" valor={pendientes.length} detalle="Barberos y barberías" Icono={Clock3} color="bg-amber-50 text-amber-600" destacado={pendientes.length > 0} />
        <Kpi titulo="Barberos" valor={pendientes.filter((s) => s.rol === 'barbero').length} detalle="Pendientes" Icono={Scissors} color="bg-sky-50 text-sky-600" />
        <Kpi titulo="Barberías" valor={pendientes.filter((s) => s.rol === 'establecimiento').length} detalle="Pendientes" Icono={Store} color="bg-indigo-50 text-indigo-600" />
        <Kpi titulo="Aprobadas" valor={todas.filter((s) => s.estado === 'aprobado').length} detalle="En total" Icono={UserCheck} color="bg-emerald-50 text-emerald-600" />
      </div>
      <Filtros etiqueta="Vista" opciones={[['pendiente', `Por aprobar (${pendientes.length})`], ['revisadas', 'Revisadas']]} valor={vista} onCambiar={setVista} />

      {lista.length === 0 ? (
        <Vacio Icono={UserCheck} titulo={vista === 'pendiente' ? 'No hay solicitudes por aprobar' : 'Aún no hay solicitudes revisadas'} texto={vista === 'pendiente' ? 'Cuando un cliente pida pasar a barbero o barbería aparecerá aquí.' : undefined} />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {lista.map((s) => {
            const [txt, Icono, color] = ROL[s.rol] || ROL.barbero;
            const fotos = s.rol === 'barbero' ? (s.fotos || []) : [s.logo].filter(Boolean);
            return (
              <article key={s.id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full ${color}`}><Icono size={12} /> {txt}</span>
                    <p className="font-black text-slate-900 mt-1.5 truncate">{s.rol === 'establecimiento' ? s.nombreBarberia : s.nombre}</p>
                    {s.rol === 'establecimiento' && <p className="text-xs text-slate-500 truncate">Dueño: {s.nombre}</p>}
                  </div>
                  <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${s.estado === 'pendiente' ? 'bg-amber-50 text-amber-700' : s.estado === 'aprobado' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {s.estado === 'pendiente' ? 'Pendiente' : s.estado === 'aprobado' ? 'Aprobada' : 'Rechazada'}
                  </span>
                </div>
                <div className={`grid gap-1.5 mt-3 ${s.rol === 'barbero' ? 'grid-cols-3' : 'grid-cols-3'}`}>
                  {fotos.map((f, i) => (
                    <button key={i} type="button" onClick={() => setFoto(f)} aria-label={s.rol === 'barbero' ? `Ver corte ${i + 1}` : 'Ver logo'} className="aspect-[3/4] rounded-xl overflow-hidden ring-1 ring-slate-200 cursor-zoom-in">
                      <img src={f} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <div className="text-xs text-slate-600 space-y-1 mt-3">
                  <p className="flex items-center gap-1.5 truncate"><Mail size={12} className="text-slate-400 shrink-0" /> {s.email}</p>
                  <p className="flex items-center gap-1.5"><Phone size={12} className="text-slate-400 shrink-0" /> {s.rol === 'establecimiento' ? `${s.whatsapp} (WhatsApp)` : s.telefono}</p>
                  <p className="flex items-center gap-1.5 truncate"><MapPin size={12} className="text-slate-400 shrink-0" /> {[s.direccion, s.zona, s.ciudad, s.pais].filter(Boolean).join(' · ')}</p>
                  <p className="text-slate-400">Enviada {fecha(s.enviadaEn)}</p>
                  {s.estado === 'rechazado' && s.motivo && <p className="text-rose-700">Motivo: {s.motivo}</p>}
                </div>
                {s.estado === 'pendiente' && (
                  <div className="grid grid-cols-2 gap-2 mt-auto pt-4">
                    <Boton variante="peligro" onClick={() => { setRechazo(s); setMotivo(''); }}><X size={15} /> Rechazar</Boton>
                    <Boton variante="exito" disabled={cargando === s.id} onClick={() => aprobar(s)}><Check size={15} /> Aprobar</Boton>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {foto && (
        <div className="vk-capa fixed inset-0 z-[95] bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setFoto(null)}>
          <img src={foto} alt="Foto de la solicitud" className="max-w-full max-h-full rounded-2xl" />
        </div>
      )}
      {rechazo && (
        <Modal titulo="Rechazar solicitud" subtitulo={rechazo.rol === 'establecimiento' ? rechazo.nombreBarberia : rechazo.nombre} onCerrar={() => setRechazo(null)}
          pie={<Boton variante="oscuro" className="w-full" onClick={async () => { await rechazarSolicitud(rechazo, motivo.trim()); onAviso('Solicitud rechazada'); setRechazo(null); }}>Rechazar solicitud</Boton>}>
          <Campo etiqueta="Motivo (lo ve el cliente)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: las fotos no se ven bien, sube otras" className={claseInput} /></Campo>
        </Modal>
      )}
    </div>
  );
}
