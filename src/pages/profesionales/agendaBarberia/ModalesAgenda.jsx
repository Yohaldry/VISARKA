import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { Check, Clock, Loader2, Minus, Plus, Search, Trash2, X, CalendarDays, Scissors, Phone, Mail, Lock } from 'lucide-react';
import { db } from '../../../components/firebase';
import {
  ESTADOS, fechaLarga, hhmm, hora12, minutosDe, pesos, precioDe, servicioDe, turnoBarbero,
} from '../../../barberias/utilBarberia';
import {
  asegurarClienteComoBarbero, correoValido, datosClienteEnCita, normTexto as normalizarTexto, ocultarCorreo, ocultarTelefono, telLocal,
} from '../../../barberias/clientesBarberia';
import { horaCorta } from './utilAgenda';

export const claseCampo = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:bg-white rounded-xl px-3 py-2.5 text-[16px] text-slate-900 outline-none transition';
const ahora = () => new Date().toISOString();

export function Ventana({ titulo, subtitulo, onCerrar, children, pie, etiqueta }) {
  return (
    <div className="vk-capa fixed inset-0 z-[9999] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label={etiqueta || titulo}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        <div className="flex items-start gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-black text-slate-900 leading-tight break-words">{titulo}</h3>
            {subtitulo && <p className="text-xs font-semibold text-slate-500 mt-0.5">{subtitulo}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"><X size={17} /></button>
        </div>
        <div className="px-5 pb-4 overflow-y-auto overscroll-contain flex-1">{children}</div>
        {pie && <div className="px-5 py-3 border-t border-slate-100 bg-white">{pie}</div>}
      </div>
    </div>
  );
}

const Etiqueta = ({ texto, children }) => (
  <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">{texto}<div className="mt-1 normal-case tracking-normal font-normal">{children}</div></label>
);

// Paso de duración: − 5 min / + 5 min.
function Duracion({ valor, onCambiar }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => onCambiar(Math.max(5, valor - 5))} aria-label="Restar 5 minutos" className="vk-presion w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center cursor-pointer"><Minus size={16} /></button>
      <span className="flex-1 text-center font-black text-slate-900 tabular-nums">{valor} min</span>
      <button type="button" onClick={() => onCambiar(Math.min(600, valor + 5))} aria-label="Sumar 5 minutos" className="vk-presion w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center cursor-pointer"><Plus size={16} /></button>
    </div>
  );
}

// Servicios de la barbería con buscador.
export function SelectorServicios({ servicios, elegidos, onCambiar }) {
  const [q, setQ] = useState('');
  const lista = useMemo(() => {
    const t = normalizarTexto(q);
    return t ? servicios.filter((s) => normalizarTexto(s.nombre).includes(t)) : servicios;
  }, [servicios, q]);
  if (!servicios.length) return <p className="text-sm font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">La barbería aún no tiene servicios creados.</p>;
  const alternar = (n) => onCambiar(elegidos.includes(n) ? elegidos.filter((x) => x !== n) : [...elegidos, n]);
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar servicio" className={`${claseCampo} pl-9`} />
      </div>
      <div className="max-h-56 overflow-y-auto overscroll-contain rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100">
        {lista.map((s) => {
          const sel = elegidos.includes(s.nombre);
          return (
            <button key={s.id || s.nombre} type="button" onClick={() => alternar(s.nombre)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer ${sel ? 'bg-indigo-50' : 'bg-white hover:bg-slate-50'}`}>
              <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${sel ? 'bg-indigo-600 text-white' : 'ring-1 ring-slate-300'}`}>{sel && <Check size={13} />}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-slate-900 break-words">{s.nombre}</span>
                <span className="block text-[11px] text-slate-500">{Number(s.duracion) || 30} min</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums shrink-0">{pesos(s.precio)}</span>
            </button>
          );
        })}
        {!lista.length && <p className="px-3 py-4 text-sm text-slate-500 text-center">Sin resultados.</p>}
      </div>
    </div>
  );
}

const resumenServicios = (servicios, elegidos) => {
  const lista = servicios.filter((s) => elegidos.includes(s.nombre)).map((s) => ({ nombre: s.nombre, precio: Number(s.precio) || 0, duracion: Number(s.duracion) || 30 }));
  return { lista, precio: lista.reduce((a, s) => a + s.precio, 0), duracion: lista.reduce((a, s) => a + s.duracion, 0) };
};

// ---------- Nueva cita (queda a nombre de la barbería) ----------
export function ModalNuevaCita({ uid, est, barbero, inicial, onCerrar, onAviso }) {
  const servicios = Array.isArray(est.servicios) ? est.servicios : [];
  const [f, setF] = useState({ fecha: inicial.fecha, hora: hhmm(inicial.ini ?? 540), telefono: '', nombre: '', apellido: '', email: '', notas: '' });
  const [elegidos, setElegidos] = useState([]);
  const [duracion, setDuracion] = useState(30);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const res = resumenServicios(servicios, elegidos);
  const cambiarServicios = (n) => { setElegidos(n); const r = resumenServicios(servicios, n); if (r.lista.length) setDuracion(r.duracion); };

  const guardar = async () => {
    setError('');
    if (!f.fecha || !f.hora) return setError('Elige la fecha y la hora.');
    if (telLocal(f.telefono).length < 10) return setError('Escribe el celular del cliente (10 dígitos).');
    if (!f.nombre.trim() || !f.apellido.trim()) return setError('Escribe el nombre y el apellido.');
    if (!correoValido(f.email)) return setError('Escribe un correo electrónico válido.');
    if (!res.lista.length) return setError('Elige al menos un servicio.');
    setGuardando(true);
    try {
      const cliente = { nombre: f.nombre, apellido: f.apellido, email: f.email, telefono: f.telefono };
      const id = await asegurarClienteComoBarbero(est.id, cliente);
      const ini = minutosDe(f.hora);
      await addDoc(collection(db, 'citas'), {
        establecimientoId: est.id, establecimientoNombre: est.nombre || 'Barbería', origen: 'barberia', creadaPor: 'barbero',
        barberoId: uid, profesionalId: uid, barberoName: barbero?.nombre || 'Barbero',
        ...datosClienteEnCita({ ...cliente, id }), clienteTelefono: '', telefono: '', clienteEmail: '', correo: '',
        servicio: res.lista.map((s) => s.nombre).join(', '), servicios: res.lista,
        precio: res.precio, precioTotal: res.precio, duracion,
        fecha: f.fecha, fechaStr: f.fecha, hora: hora12(ini), notas: f.notas.trim(),
        estado: 'confirmada', createdAt: ahora(),
      });
      onAviso('Cita agendada para la barbería');
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo agendar. Revisa tu conexión.');
    } finally { setGuardando(false); }
  };

  return (
    <Ventana titulo="Nueva cita" subtitulo={`Para ${est.nombre || 'la barbería'} · el cliente queda en la barbería`} onCerrar={onCerrar}
      pie={<button type="button" onClick={guardar} disabled={guardando} className="vk-presion w-full py-3 rounded-2xl bg-vk text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">{guardando ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />} Agendar cita</button>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <Etiqueta texto="Fecha"><input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} className={claseCampo} /></Etiqueta>
          <Etiqueta texto="Hora"><input type="time" step={300} value={f.hora} onChange={(e) => set('hora', e.target.value)} className={claseCampo} /></Etiqueta>
        </div>
        <Etiqueta texto="Celular del cliente"><input inputMode="tel" value={f.telefono} onChange={(e) => set('telefono', e.target.value)} placeholder="300 123 4567" className={claseCampo} /></Etiqueta>
        <div className="grid grid-cols-2 gap-2.5">
          <Etiqueta texto="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseCampo} /></Etiqueta>
          <Etiqueta texto="Apellido"><input value={f.apellido} onChange={(e) => set('apellido', e.target.value)} className={claseCampo} /></Etiqueta>
        </div>
        <Etiqueta texto="Correo electrónico"><input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="cliente@correo.com" className={claseCampo} /></Etiqueta>
        <div>
          <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1">Servicios de la barbería</p>
          <SelectorServicios servicios={servicios} elegidos={elegidos} onCambiar={cambiarServicios} />
        </div>
        <div className="grid grid-cols-2 gap-2.5 items-end">
          <Etiqueta texto="Duración"><Duracion valor={duracion} onCambiar={setDuracion} /></Etiqueta>
          <div className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[11px] font-extrabold text-slate-500 uppercase">Total</p><p className="font-black text-slate-900 tabular-nums">{pesos(res.precio)}</p></div>
        </div>
        <Etiqueta texto="Notas (opcional)"><textarea rows={2} value={f.notas} onChange={(e) => set('notas', e.target.value)} className={`${claseCampo} resize-none`} /></Etiqueta>
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Ventana>
  );
}

// ---------- Bloqueo de horario (almuerzo, llegar tarde, día libre…) ----------
const TIPOS = [
  { id: 'almuerzo', texto: 'Almuerzo', ini: 780, dur: 60 },
  { id: 'tarde', texto: 'Llego más tarde', dur: 60 },
  { id: 'temprano', texto: 'Salgo temprano', dur: 60 },
  { id: 'libre', texto: 'Día libre', todo: true },
  { id: 'otro', texto: 'Otro', dur: 60 },
];

export function ModalBloqueo({ uid, est, bloqueo, inicial, onCerrar, onAviso, subtitulo = 'La barbería ve este horario como no disponible' }) {
  const c = bloqueo?.cita;
  const [tipo, setTipo] = useState(c?.tipoBloqueo || (inicial?.todo ? 'libre' : 'otro'));
  const [fecha, setFecha] = useState(bloqueo?.fecha || inicial?.fecha);
  const [todo, setTodo] = useState(Boolean(c?.todoElDia || inicial?.todo));
  const [ini, setIni] = useState(hhmm(bloqueo?.ini ?? inicial?.ini ?? 780));
  const [fin, setFin] = useState(hhmm(bloqueo?.fin ?? (inicial?.ini ?? 780) + 60));
  const [motivo, setMotivo] = useState(c?.motivo || '');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const turno = turnoBarbero(est, uid, fecha);

  const elegirTipo = (t) => {
    setTipo(t.id);
    setTodo(Boolean(t.todo));
    const base = turno.trabaja ? turno : { inicio: 480, fin: 1200 };
    if (t.id === 'almuerzo') { setIni(hhmm(t.ini)); setFin(hhmm(t.ini + t.dur)); }
    if (t.id === 'tarde') { setIni(hhmm(base.inicio)); setFin(hhmm(base.inicio + t.dur)); }
    if (t.id === 'temprano') { setIni(hhmm(base.fin - t.dur)); setFin(hhmm(base.fin)); }
  };

  const guardar = async () => {
    setError('');
    const base = turno.trabaja ? turno : { inicio: 480, fin: 1200 };
    const a = todo ? base.inicio : minutosDe(ini);
    const b = todo ? base.fin : minutosDe(fin);
    if (!fecha) return setError('Elige la fecha.');
    if (a == null || b == null || b <= a) return setError('La hora final debe ser después de la inicial.');
    const texto = motivo.trim() || TIPOS.find((t) => t.id === tipo)?.texto || 'No disponible';
    const datos = {
      fecha, fechaStr: fecha, hora: hora12(a), horaInicio: hora12(a), horaFin: hora12(b), duracion: b - a, duracionTotal: b - a,
      motivo: texto, tipoBloqueo: tipo, todoElDia: todo, actualizadoEn: ahora(),
    };
    setOcupado(true);
    try {
      if (c) await updateDoc(doc(db, 'citas', c.id), datos);
      else {
        await addDoc(collection(db, 'citas'), {
          ...datos, esBloqueo: true, estado: 'bloqueado', origen: 'bloqueo',
          barberoId: uid, profesionalId: uid, establecimientoId: est.id, createdAt: ahora(),
        });
      }
      onAviso(c ? 'Bloqueo actualizado' : 'Horario bloqueado');
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar el bloqueo.');
    } finally { setOcupado(false); }
  };

  const eliminar = async () => {
    setOcupado(true);
    try { await deleteDoc(doc(db, 'citas', c.id)); onAviso('Bloqueo eliminado'); onCerrar(); } catch (e) {
      console.error(e); setError('No se pudo eliminar.');
    } finally { setOcupado(false); }
  };

  return (
    <Ventana titulo={c ? 'Editar bloqueo' : 'Bloquear horario'} subtitulo={subtitulo} onCerrar={onCerrar}
      pie={(
        <div className="flex gap-2">
          {c && <button type="button" onClick={eliminar} disabled={ocupado} className="vk-presion px-4 py-3 rounded-2xl bg-rose-50 text-rose-700 font-extrabold flex items-center gap-1.5 cursor-pointer"><Trash2 size={16} /> Eliminar</button>}
          <button type="button" onClick={guardar} disabled={ocupado} className="vk-presion flex-1 py-3 rounded-2xl bg-slate-900 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />} {c ? 'Guardar' : 'Bloquear'}</button>
        </div>
      )}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {TIPOS.map((t) => (
            <button key={t.id} type="button" onClick={() => elegirTipo(t)} className={`vk-presion px-3 py-1.5 rounded-full text-xs font-bold ring-1 cursor-pointer ${tipo === t.id ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200'}`}>{t.texto}</button>
          ))}
        </div>
        <Etiqueta texto="Fecha"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={claseCampo} /></Etiqueta>
        <button type="button" role="switch" aria-checked={todo} onClick={() => setTodo(!todo)} className="w-full flex items-center justify-between rounded-xl bg-slate-50 ring-1 ring-slate-200 px-3 py-2.5 cursor-pointer">
          <span className="text-sm font-bold text-slate-800">Todo el día</span>
          <span className={`w-11 h-6 rounded-full p-0.5 transition-colors ${todo ? 'bg-indigo-600' : 'bg-slate-300'}`}><span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${todo ? 'translate-x-5' : ''}`} /></span>
        </button>
        {!todo && (
          <div className="grid grid-cols-2 gap-2.5">
            <Etiqueta texto="Desde"><input type="time" step={300} value={ini} onChange={(e) => setIni(e.target.value)} className={claseCampo} /></Etiqueta>
            <Etiqueta texto="Hasta"><input type="time" step={300} value={fin} onChange={(e) => setFin(e.target.value)} className={claseCampo} /></Etiqueta>
          </div>
        )}
        <Etiqueta texto="Motivo (opcional)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={TIPOS.find((t) => t.id === tipo)?.texto} className={claseCampo} /></Etiqueta>
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Ventana>
  );
}

// ---------- Detalle de una cita ----------
export function DetalleEvento({ ev, est, onCerrar, onAviso }) {
  const c = ev.cita;
  const servicios = Array.isArray(est.servicios) ? est.servicios : [];
  const elegidosIni = (c.servicios || []).map((s) => (typeof s === 'string' ? s : s?.nombre)).filter(Boolean);
  const [fecha, setFecha] = useState(ev.fecha);
  const [hora, setHora] = useState(hhmm(ev.ini));
  const [duracion, setDuracion] = useState(ev.dur);
  const [cambiandoServicios, setCambiandoServicios] = useState(false);
  const [elegidos, setElegidos] = useState(elegidosIni);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const editable = ev.editable;
  const cambioHorario = fecha !== ev.fecha || minutosDe(hora) !== ev.ini || duracion !== ev.dur;
  const tel = c.clienteTelefonoOculto || ocultarTelefono(c.clienteTelefono || c.telefono);
  const correo = c.clienteEmailOculto || ocultarCorreo(c.clienteEmail || c.email || c.correo);

  const guardar = async (cambios, aviso) => {
    setOcupado(true); setError('');
    try {
      await updateDoc(doc(db, 'citas', c.id), { ...cambios, actualizadoEn: ahora() });
      onAviso(aviso);
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar el cambio.');
    } finally { setOcupado(false); }
  };
  const guardarHorario = () => {
    const ini = minutosDe(hora);
    if (!fecha || ini == null) return setError('Revisa la fecha y la hora.');
    guardar({ fecha, fechaStr: fecha, hora: hora12(ini), duracion }, 'Cita actualizada');
  };
  const guardarServicios = () => {
    const r = resumenServicios(servicios, elegidos);
    if (!r.lista.length) return setError('Elige al menos un servicio.');
    guardar({ servicios: r.lista, servicio: r.lista.map((s) => s.nombre).join(', '), precio: r.precio, precioTotal: r.precio, duracion: r.duracion }, 'Servicios actualizados');
  };

  const aviso = ev.tipo === 'personal'
    ? 'Cita de tu agenda personal: gestiónala desde Agenda.'
    : !editable ? `${ESTADOS[ev.estado]?.texto || 'Cerrada'}: solo la barbería puede modificarla.` : '';

  return (
    <Ventana titulo={c.clienteNombre || c.nombreCliente || c.cliente || 'Cliente'} subtitulo={`${fechaLarga(ev.fecha)} · ${horaCorta(ev.ini, true)} – ${horaCorta(ev.fin, true)}`} onCerrar={onCerrar}
      pie={editable && !cambiandoServicios && cambioHorario ? (
        <button type="button" onClick={guardarHorario} disabled={ocupado} className="vk-presion w-full py-3 rounded-2xl bg-vk text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar cambios</button>
      ) : null}>
      <div className="space-y-3.5">
        <div className="flex flex-wrap gap-1.5">
          <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ring-1 ${ESTADOS[ev.estado]?.chip || ''}`}>{ESTADOS[ev.estado]?.texto}</span>
          {ev.tipo === 'cita' && <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-violet-100 text-violet-700">💈 {est.nombre || 'Barbería'}</span>}
          {ev.tipo === 'personal' && <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">Personal</span>}
        </div>
        {aviso && <p className="text-xs font-semibold text-slate-600 bg-slate-50 rounded-xl px-3 py-2">{aviso}</p>}

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-2xl bg-slate-50 p-3 min-w-0"><p className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><Phone size={12} /> Celular</p><p className="font-bold text-slate-900 break-words">{tel || '—'}</p></div>
          <div className="rounded-2xl bg-slate-50 p-3 min-w-0"><p className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><Mail size={12} /> Correo</p><p className="font-bold text-slate-900 break-all">{correo || '—'}</p></div>
        </div>

        {editable ? (
          <div className="rounded-2xl ring-1 ring-slate-200 p-3 space-y-2.5">
            <p className="text-xs font-black text-slate-900 flex items-center gap-1.5"><CalendarDays size={14} /> Fecha, hora y duración</p>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha" className={claseCampo} />
              <input type="time" step={300} value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora" className={claseCampo} />
            </div>
            <Duracion valor={duracion} onCambiar={setDuracion} />
            <p className="text-[11px] text-slate-500">También puedes dejar presionada la cita en la agenda y arrastrarla; desde su borde inferior cambias la duración.</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-50 p-3 text-sm flex items-center gap-2"><Clock size={15} className="text-slate-500" /><span className="font-bold text-slate-900">{ev.dur} min</span></div>
        )}

        <div className="rounded-2xl ring-1 ring-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black text-slate-900 flex items-center gap-1.5"><Scissors size={14} /> Servicios</p>
            {editable && !cambiandoServicios && <button type="button" onClick={() => setCambiandoServicios(true)} className="text-xs font-extrabold text-indigo-700 bg-indigo-50 rounded-full px-3 py-1.5 cursor-pointer">Cambiar servicios</button>}
          </div>
          {cambiandoServicios ? (
            <>
              <SelectorServicios servicios={servicios} elegidos={elegidos} onCambiar={setElegidos} />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setCambiandoServicios(false); setElegidos(elegidosIni); }} className="py-2.5 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer">Cancelar</button>
                <button type="button" onClick={guardarServicios} disabled={ocupado} className="py-2.5 rounded-xl bg-slate-900 text-white text-sm font-extrabold cursor-pointer">Guardar · {pesos(resumenServicios(servicios, elegidos).precio)}</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-800 break-words">{servicioDe(c)}</p>
              <p className="text-sm font-black text-slate-900">{pesos(precioDe(c))}</p>
            </>
          )}
        </div>
        {c.notas && <p className="text-sm text-slate-700 bg-amber-50 rounded-xl px-3 py-2">📝 {c.notas}</p>}
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Ventana>
  );
}
