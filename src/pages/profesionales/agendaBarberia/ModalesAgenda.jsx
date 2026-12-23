import { numeroWhatsApp } from '../../../components/ubicacion/moneda';
import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc } from 'firebase/firestore';
import { addDoc, deleteDoc, setDoc, updateDoc } from '../../../components/escrituraLocal';
import { Check, Clock, Loader2, Minus, Plus, Search, Trash2, X, CalendarDays, Scissors, Lock, Phone, MessageCircle, MapPin, UserRound, UserCheck, Bike, Store, NotebookPen } from 'lucide-react';
import { db } from '../../../components/firebase';
import {
  ESTADOS, deISO, hhmm, hora12, hoyISO, minutosDe, pesos, precioDe, sumarDias, turnoBarbero,
} from '../../../barberias/utilBarberia';
import {
  asegurarClienteComoBarbero, citaSinDatos, correoValido, datosClienteEnCita, normTexto as normalizarTexto, ocultarCorreo, ocultarTelefono, telLocal,
} from '../../../barberias/clientesBarberia';
import { segmentosDe } from './utilAgenda';
import FichaCita from '../../../barberias/FichaCita';
import HojaCita from '../../../barberias/HojaCita';
import { useCarrito } from '../../../barberias/carritoCita';
import { combosDe } from '../../../barberias/combos';
import { horaEnTurnoBarberia } from '../../../barberias/vinculaciones';
import { HORAS } from '../agenda/agendaUtils';
import { avisarCita, eventoDeEstado } from '../../../components/correosCitas';
import { hayCupo, LIMITES_GRATIS } from '../../../barberias/membresia';
import { buscarFichaCliente, guardarFichaCliente } from '../../../clientes/fichasReserva';
import PerfilClienteAgenda from './PerfilClienteAgenda';
import { marcarEspera } from '../../../barberias/listaEspera';
import { buscarClientePorTelefono } from '../../../clientes/cuentaCliente';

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
  if (!servicios.length) return <p className="text-sm font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Aún no hay servicios creados.</p>;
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
  const lista = servicios.filter((s) => elegidos.includes(s.nombre)).map((s) => ({ nombre: s.nombre, precio: Number(s.precio) || 0, duracion: Number(s.duracion) || 30, ...(s.color ? { color: s.color } : {}) }));
  return { lista, precio: lista.reduce((a, s) => a + s.precio, 0), duracion: lista.reduce((a, s) => a + s.duracion, 0) };
};

// ---------- Nueva cita (queda a nombre de la barbería) ----------
// Elegir para quién es la cita nueva cuando el profesional está vinculado a un establecimiento.
export function ElegirTipoCita({ est, enTurno, pro, onElegir, onCerrar }) {
  const op = (id, Icono, titulo, texto, clase) => (
    <button type="button" onClick={() => onElegir(id)}
      className={`vk-presion w-full text-left rounded-3xl p-4 flex items-center gap-3.5 ring-1 cursor-pointer transition hover:shadow-md ${clase}`}>
      <span className="w-12 h-12 rounded-2xl bg-white/80 grid place-items-center shrink-0 shadow-sm"><Icono size={22} /></span>
      <span className="min-w-0">
        <span className="block text-[15px] font-black">{titulo}</span>
        <span className="block text-xs font-semibold opacity-80 mt-0.5">{texto}</span>
      </span>
    </button>
  );
  return (
    <Ventana titulo="¿Qué vas a agendar?" subtitulo={est ? 'Elige dónde vas a atender a este cliente' : 'Un servicio que ya hiciste o una cita con tu cliente'} onCerrar={onCerrar}>
      <div className="space-y-2.5 pt-1">
        {est
          ? op('barberia', Store, `Para ${est?.nombre || 'el establecimiento'}`, enTurno ? 'En el local, con los servicios y clientes del establecimiento' : 'Fuera de tu horario en el local, pero puedes agendarla', 'bg-violet-50 ring-violet-200 text-violet-900')
          : op('manual', NotebookPen, 'Registro manual', 'Un servicio que ya hiciste o el producido del día, directo a tus Finanzas', 'bg-emerald-50 ring-emerald-200 text-emerald-900')}
        {op('domicilio', Bike, 'Cita con cliente a domicilio', pro ? 'Tu cliente, en su dirección, con tus servicios' : 'Requiere VISARKA Pro', 'bg-orange-50 ring-orange-200 text-orange-900')}
      </div>
    </Ventana>
  );
}

// Busca al cliente entre las citas y registros que la agenda ya tiene en memoria (sin esperar la red).
function buscarConocido(conocidos, tel) {
  const hits = conocidos.filter((c) => c.telefono === tel).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
  if (!hits.length) return null;
  const conNombre = hits.find((c) => c.nombre) || {};
  const [n1, ...resto] = String(conNombre.nombre || '').trim().split(/\s+/);
  const vistas = new Set();
  const direcciones = hits.filter((c) => c.direccion && !vistas.has(c.direccion.toLowerCase()) && vistas.add(c.direccion.toLowerCase()))
    .map((c) => ({ direccion: c.direccion, zona: c.zona || '', torreApto: c.torreApto || '', referencia: c.referencia || '' })).slice(0, 3);
  return { nombre: conNombre.apellido ? conNombre.nombre : n1 || '', apellido: conNombre.apellido || resto.join(' '), email: (hits.find((c) => c.email) || {}).email || '', direcciones };
}

export function ModalNuevaCita({ uid, est, barbero, inicial, servicios: propios = [], conocidos = [], onCerrar, onAviso }) {
  // Sin establecimiento: cita a domicilio con un cliente propio, con sus propios servicios.
  const personal = !est;
  const servicios = personal ? propios : (Array.isArray(est.servicios) ? est.servicios : []);
  const [f, setF] = useState(() => {
    const [nom, ...ape] = String(inicial.nombre || '').trim().split(/\s+/);
    const t = String(inicial.telefono || '').replace(/\D/g, '');
    return { fecha: inicial.fecha, hora: hhmm(inicial.ini ?? 540), telefono: t.length === 12 && t.startsWith('57') ? t.slice(2) : t, nombre: nom || '', apellido: ape.join(' '), email: inicial.email || '', notas: inicial.notas || '', precio: '', duracion: '30', direccion: '', zona: '', torreApto: '', referencia: '' };
  });
  const carro = useCarrito(servicios);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [encontrado, setEncontrado] = useState(null); // null | 'buscando' | { nombre, direcciones } | 'nuevo'
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const cambiar = (s, d) => {
    const n = carro.cambiar(s, d);
    if (n.length) { const t = carro.totales(n); setF((x) => ({ ...x, precio: String(t.precio), duracion: String(t.duracion) })); }
  };
  const precio = Number(f.precio) || 0;
  const duracion = Number(f.duracion) || 30;
  const tel = telLocal(f.telefono);
  const sinDatos = !tel.length && !f.email.trim();

  // Reconoce al cliente por su celular: en tu base (domicilio) o en la del establecimiento.
  useEffect(() => {
    if (tel.length !== 10) { setEncontrado(null); return undefined; }
    let vivo = true;
    const aplicar = (r, final) => {
      if (!vivo) return;
      if (!r) { if (final) setEncontrado((e) => (e && typeof e === 'object' ? e : 'nuevo')); return; }
      const dir = personal ? (r.direcciones || [])[0] : null;
      setF((x) => ({
        ...x,
        nombre: x.nombre || r.nombre || '', apellido: x.apellido || r.apellido || '',
        ...(personal ? { email: x.email || r.email || '' } : {}),
        ...(dir && !x.direccion ? { direccion: dir.direccion || '', zona: dir.zona || '', torreApto: dir.torreApto || '', referencia: dir.referencia || '' } : {}),
      }));
      setEncontrado((e) => {
        const prev = e && typeof e === 'object' ? e : null;
        const dirs = personal ? [...(prev?.direcciones || []), ...(r.direcciones || [])].filter((d, i, a) => d?.direccion && a.findIndex((y) => y.direccion === d.direccion) === i).slice(0, 3) : [];
        return { nombre: prev?.nombre || `${r.nombre || ''} ${r.apellido || ''}`.trim(), direcciones: dirs };
      });
    };
    // 1) Al instante: lo que la agenda ya tiene cargado (tus citas y registros).
    const local = personal ? buscarConocido(conocidos, tel) : null;
    setEncontrado(local ? null : 'buscando');
    aplicar(local, false);
    // 2) En segundo plano y con tope de tiempo: la ficha guardada y citas anteriores.
    const tope = new Promise((ok) => setTimeout(() => ok(null), 2500));
    Promise.race([
      buscarFichaCliente(db, personal ? { negocioId: uid, campo: 'barberoId', telefono: tel } : { negocioId: est.id, campo: 'establecimientoId', telefono: tel }).catch(() => null),
      tope,
    ]).then((r) => aplicar(r, true));
    return () => { vivo = false; };
  }, [tel]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = async () => {
    setError('');
    if (!f.fecha || !f.hora) return setError('Elige la fecha y la hora.');
    if (tel.length && tel.length < 10) return setError('El celular debe tener 10 dígitos (o déjalo vacío).');
    if (f.email.trim() && !correoValido(f.email)) return setError('El correo no es válido (o déjalo vacío).');
    if (!sinDatos && !f.nombre.trim()) return setError('Escribe el nombre del cliente.');
    if (personal && !f.direccion.trim()) return setError('Escribe la dirección del domicilio.');
    if (!personal && !sinDatos && !tel.length) return setError('Para guardar al cliente en el establecimiento escribe su celular, o deja celular y correo vacíos para una cita sin datos.');
    if (!carro.carrito.length) return setError('Elige al menos un servicio.');
    const nombreCliente = `${f.nombre.trim()} ${f.apellido.trim()}`.trim();
    const comunes = {
      servicio: carro.texto(), servicios: carro.renglones(),
      precio, precioTotal: precio, duracion, duracionTotal: duracion, duracionManual: duracion !== carro.totales().duracion,
      fecha: f.fecha, fechaStr: f.fecha, hora: hora12(minutosDe(f.hora)), notas: f.notas.trim(),
      estado: 'confirmada', createdAt: ahora(),
    };
    setGuardando(true);
    try {
      if (personal) {
        const domicilio = { direccion: f.direccion.trim(), zona: f.zona.trim(), torreApto: f.torreApto.trim(), referencia: f.referencia.trim() };
        const nueva = {
          origen: 'profesional', creadaPor: 'barbero', establecimientoId: '',
          tipo: 'domicilio', esDomicilio: true, tipoReserva: 'agenda_profesional',
          barberoId: uid, profesionalId: uid, barberoName: barbero?.nombre || 'Barbero',
          profesionalNombre: [barbero?.nombre, barbero?.apellido].filter(Boolean).join(' '),
          ...(sinDatos ? citaSinDatos(nombreCliente) : { clienteNombre: nombreCliente, nombreCliente }),
          clienteTelefono: tel, telefono: tel, clienteEmail: f.email.trim().toLowerCase(),
          ...domicilio,
          ...comunes,
        };
        // Si el cliente tiene cuenta VISARKA, la cita queda en su historial y puede calificarla.
        if (tel.length === 10) {
          const cuenta = await Promise.race([buscarClientePorTelefono(tel).catch(() => null), new Promise((ok) => setTimeout(() => ok(null), 2000))]);
          if (cuenta?.uid) nueva.clienteId = cuenta.uid;
        }
        const ref = await addDoc(collection(db, 'citas'), nueva);
        avisarCita({ ...nueva, id: ref.id }, 'nueva');
        // Ficha para reconocerlo la próxima vez (también en tu link de reservas).
        if (tel.length === 10) {
          guardarFichaCliente(db, {
            negocioId: uid, tipo: 'profesional', telefono: tel, nombre: f.nombre.trim(), apellido: f.apellido.trim(), email: f.email.trim(),
            direccion: domicilio, direccionesPrevias: encontrado?.direcciones || [],
          }).catch(() => {});
        }
        if (inicial.esperaId) marcarEspera(inicial.esperaId, { estado: 'agendado' }).catch(() => {});
        onAviso('Cita a domicilio agendada');
        onCerrar();
        return;
      }
      if (!(await hayCupo(est, est.id, f.fecha, 'barbero'))) {
        setGuardando(false);
        return setError(`${est.nombre || 'Tu barbería'} llegó al límite de ${LIMITES_GRATIS.citasDia} citas de ese día de su plan Gratis. Pídele que active su plan.`);
      }
      const cliente = { nombre: f.nombre, apellido: f.apellido, email: f.email, telefono: f.telefono };
      const id = sinDatos ? '' : await asegurarClienteComoBarbero(est.id, cliente);
      const nuevaEst = {
        establecimientoId: est.id, establecimientoNombre: est.nombre || 'Barbería', origen: 'barberia', creadaPor: 'barbero',
        barberoId: uid, profesionalId: uid, barberoName: barbero?.nombre || 'Barbero',
        ...(sinDatos ? citaSinDatos(nombreCliente) : datosClienteEnCita({ ...cliente, id })), clienteTelefono: '', telefono: '', clienteEmail: '', correo: '',
        ...comunes,
      };
      const refEst = await addDoc(collection(db, 'citas'), nuevaEst);
      // El correo del cliente no se guarda en la cita (el barbero no ve contactos), pero sí se le avisa.
      avisarCita({ ...nuevaEst, id: refEst.id, clienteEmail: sinDatos ? '' : f.email.trim() }, 'nueva', { negocio: est });
      onAviso(`Cita agendada para ${est.nombre || 'el establecimiento'}`);
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo agendar. Revisa tu conexión.');
    } finally { setGuardando(false); }
  };

  const nombreYo = String(barbero?.nombre || 'Tú').split(' ')[0];
  const cliente = (
    <div className="space-y-2.5">
      <Etiqueta texto={personal ? 'Celular' : 'Celular (opcional)'}>
        <div className="relative">
          <input inputMode="tel" value={f.telefono} onChange={(e) => set('telefono', e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16))} placeholder="300 123 4567" className={`${claseCampo} pr-10`} />
          {encontrado === 'buscando' && <Loader2 size={16} className="animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />}
        </div>
      </Etiqueta>
      {encontrado && typeof encontrado === 'object' && (
        <p className="vk-aparecer flex items-center gap-2 rounded-xl bg-emerald-50 ring-1 ring-emerald-200 px-3 py-2 text-[12.5px] font-bold text-emerald-800">
          <UserCheck size={16} className="shrink-0" /> {personal ? 'Cliente tuyo encontrado' : `Cliente de ${est.nombre || 'el establecimiento'} encontrado`}{encontrado.nombre ? `: ${encontrado.nombre}` : ''}
        </p>
      )}
      {encontrado === 'nuevo' && <p className="vk-aparecer flex items-center gap-2 rounded-xl bg-sky-50 ring-1 ring-sky-200 px-3 py-2 text-[12.5px] font-bold text-sky-800"><UserRound size={16} className="shrink-0" /> Cliente nuevo: escribe sus datos y queda guardado.</p>}
      <div className="grid grid-cols-2 gap-2.5">
        <Etiqueta texto={sinDatos ? 'Nombre (opcional)' : 'Nombre'}><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseCampo} /></Etiqueta>
        <Etiqueta texto="Apellido (opcional)"><input value={f.apellido} onChange={(e) => set('apellido', e.target.value)} className={claseCampo} /></Etiqueta>
      </div>
      <Etiqueta texto="Correo (opcional)"><input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="cliente@correo.com" className={claseCampo} /></Etiqueta>
      {personal && (
        <div className="rounded-2xl bg-orange-50/70 ring-1 ring-orange-200 p-3 space-y-2.5">
          <p className="text-xs font-black text-orange-900 flex items-center gap-1.5"><MapPin size={14} /> Dirección del domicilio</p>
          {encontrado && typeof encontrado === 'object' && encontrado.direcciones.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {encontrado.direcciones.map((d, i) => (
                <button key={i} type="button" onClick={() => setF((x) => ({ ...x, direccion: d.direccion || '', zona: d.zona || '', torreApto: d.torreApto || '', referencia: d.referencia || '' }))}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold cursor-pointer ring-1 ${f.direccion === d.direccion ? 'bg-orange-500 text-white ring-orange-500' : 'bg-white text-orange-800 ring-orange-200'}`}>{d.direccion}</button>
              ))}
            </div>
          )}
          <Etiqueta texto="Dirección"><input value={f.direccion} onChange={(e) => set('direccion', e.target.value)} placeholder="Calle 123 # 45-67" className={claseCampo} /></Etiqueta>
          <div className="grid grid-cols-2 gap-2.5">
            <Etiqueta texto="Barrio (opcional)"><input value={f.zona} onChange={(e) => set('zona', e.target.value)} className={claseCampo} /></Etiqueta>
            <Etiqueta texto="Torre / apto (opcional)"><input value={f.torreApto} onChange={(e) => set('torreApto', e.target.value)} className={claseCampo} /></Etiqueta>
          </div>
          <Etiqueta texto="Referencia (opcional)"><input value={f.referencia} onChange={(e) => set('referencia', e.target.value)} placeholder="Portería, casa esquinera…" className={claseCampo} /></Etiqueta>
        </div>
      )}
      {sinDatos && <p className="vk-aparecer text-[11px] font-semibold text-slate-500 bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2">Sin celular ni correo, la cita queda como «Cita sin datos».</p>}
    </div>
  );
  const profesional = (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow-md shadow-indigo-500/25">
        <span className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center text-[11px] font-black">{nombreYo.charAt(0).toUpperCase()}</span>
        <span className="text-sm font-bold">{nombreYo}</span>
      </span>
      {personal
        ? <span className="text-xs font-extrabold text-orange-700 bg-orange-50 ring-1 ring-orange-200 rounded-full px-2.5 py-1">🛵 A domicilio · cliente tuyo</span>
        : <span className="text-xs font-extrabold text-violet-700 bg-violet-50 ring-1 ring-violet-200 rounded-full px-2.5 py-1">💈 Para {est.nombre || 'el establecimiento'}</span>}
    </div>
  );

  return (
    <HojaCita
      titulo={personal ? 'Nueva cita a domicilio' : 'Nueva cita'} capa="z-[9999]"
      fecha={f.fecha} hora={f.hora} onFecha={(v) => set('fecha', v)} onHora={(v) => set('hora', v)}
      profesional={profesional} cliente={cliente}
      servicios={servicios} carro={{ ...carro, cambiar }} nombreProfesional={nombreYo} combos={personal ? [] : combosDe(est)}
      notas={f.notas} onNotas={(v) => set('notas', v)}
      precio={precio} duracion={duracion} onPrecio={(v) => set('precio', v)} onDuracion={(v) => set('duracion', v)}
      avisoServicios={personal ? 'Aún no tienes servicios externos creados. Créalos en Servicios → Servicios Externos.' : 'El establecimiento aún no tiene servicios creados.'}
      error={error} guardando={guardando} onGuardar={guardar} onCerrar={onCerrar}
    />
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
          barberoId: uid, profesionalId: uid, establecimientoId: est?.id || '', createdAt: ahora(),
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
export function DetalleEvento({ ev, est, servicios: propios = [], onCerrar, onAviso, onDomicilios }) {
  const c = ev.cita;
  const deBarberia = ev.tipo === 'cita';
  // Citas de la barbería: servicios de la barbería y contacto oculto. Las propias: servicios y contacto completos.
  const servicios = deBarberia ? (Array.isArray(est?.servicios) ? est.servicios : []) : propios;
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
  const telCompleto = telLocal(c.clienteTelefono || c.telefono || '');
  const tel = deBarberia ? (c.clienteTelefonoOculto || ocultarTelefono(c.clienteTelefono || c.telefono)) : (telCompleto ? telCompleto.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') : '');
  const correo = deBarberia ? (c.clienteEmailOculto || ocultarCorreo(c.clienteEmail || c.email || c.correo)) : (c.clienteEmail || c.email || c.correo || '');

  const guardar = async (cambios, aviso) => {
    setOcupado(true); setError('');
    try {
      await updateDoc(doc(db, 'citas', c.id), { ...cambios, actualizadoEn: ahora() });
      const evento = eventoDeEstado(c, cambios);
      if (evento) avisarCita({ ...c, ...cambios }, evento, { motivo: cambios.motivoCancelacion });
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
    guardar({ fecha, fechaStr: fecha, hora: hora12(ini), duracion, duracionTotal: duracion, ...(duracion !== ev.dur ? { duracionManual: true } : {}) }, 'Cita actualizada');
  };
  const guardarServicios = () => {
    const r = resumenServicios(servicios, elegidos);
    if (!r.lista.length) return setError('Elige al menos un servicio.');
    guardar({ servicios: r.lista, servicio: r.lista.map((s) => s.nombre).join(', '), precio: r.precio, precioTotal: r.precio, duracion: r.duracion, duracionTotal: r.duracion, duracionManual: false }, 'Servicios actualizados');
  };

  const domicilioPropio = ev.tipo === 'domicilio' && !c.solicitudId && c.origen === 'profesional';
  const [verPerfil, setVerPerfil] = useState(false);
  const aviso = domicilioPropio ? '' : ev.tipo === 'domicilio'
    ? 'Servicio a domicilio: sus etapas (en camino, llegué, finalizar) se manejan en Domicilios.'
    : ev.tipo === 'personal' && !editable ? (['pendiente', 'confirmada'].includes(ev.estado) ? 'Reserva en línea: gestiónala desde Domicilios › Citas.' : `${ESTADOS[ev.estado]?.texto || 'Cerrada'}.`)
      : deBarberia && !editable ? `${ESTADOS[ev.estado]?.texto || 'Cerrada'}: solo la barbería puede modificarla.` : '';
  const segmentos = segmentosDe(c, ev.ini, ev.dur, servicios)
    .map((sg) => ({ ...sg, barbero: c.barberoName || '', precio: sg.precio || ((c.servicios || []).length <= 1 ? precioDe(c) : 0) }));
  const cliente = {
    nombre: c.clienteNombre || c.nombreCliente || c.cliente || 'Cliente',
    contacto: [correo, tel],
    etiquetas: deBarberia
      ? [{ texto: `💈 ${est?.nombre || 'Barbería'}`, clase: 'bg-violet-600 text-white' }, { texto: 'Cliente de la barbería', clase: 'bg-slate-200 text-slate-700' }]
      : ev.tipo === 'domicilio'
        ? [{ texto: '🛵 Domicilio', clase: 'bg-orange-500 text-white' }, { texto: 'Cliente tuyo', clase: 'bg-emerald-600 text-white' }]
        : [{ texto: 'Cliente tuyo', clase: 'bg-emerald-600 text-white' }],
    acciones: !deBarberia && telCompleto ? (
      <div className="grid grid-cols-2 gap-2">
        <a href={`tel:${telCompleto}`} className="vk-presion rounded-full ring-1 ring-slate-200 bg-white py-2 text-sm font-extrabold text-slate-700 flex items-center justify-center gap-1.5"><Phone size={14} /> Llamar</a>
        <a href={`https://wa.me/${numeroWhatsApp(telCompleto)}`} target="_blank" rel="noreferrer" className="vk-presion rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 py-2 text-sm font-extrabold flex items-center justify-center gap-1.5"><MessageCircle size={14} /> WhatsApp</a>
      </div>
    ) : null,
    datos: [
      ...(deBarberia ? [{ Icono: Lock, titulo: 'Datos protegidos', texto: 'El contacto completo lo tiene la barbería.' }] : []),
      ...(c.direccion ? [{ Icono: MapPin, titulo: 'Dirección', texto: [c.direccion, c.barrio || c.zona].filter(Boolean).join(' · ') }] : []),
      { Icono: Clock, titulo: 'Duración', texto: `${ev.dur} min` },
    ],
  };
  const abiertaPropia = (ev.tipo === 'personal' || domicilioPropio) && editable;
  const conPerfil = !c.sinDatos && !String(cliente.nombre).startsWith('Cita sin datos');

  return (
    <FichaCita
      cliente={cliente}
      fecha={ev.fecha}
      ini={ev.ini}
      fin={ev.fin}
      origen={deBarberia ? (est?.nombre || 'Barbería') : ev.tipo === 'domicilio' ? 'A domicilio' : 'Tu agenda'}
      estado={{ texto: ESTADOS[ev.estado]?.texto || '' }}
      servicios={segmentos}
      total={precioDe(c)}
      onAnadir={editable && !cambiandoServicios ? () => setCambiandoServicios(true) : null}
      textoAnadir="Añadir o cambiar servicios"
      onCerrar={onCerrar}
      pie={editable && !cambiandoServicios && cambioHorario ? (
        <button type="button" onClick={guardarHorario} disabled={ocupado} className="vk-presion w-full py-3.5 rounded-full bg-slate-900 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar cambios</button>
      ) : abiertaPropia && !cambiandoServicios ? (
        <div className="flex gap-2">
          <button type="button" onClick={() => guardar({ estado: 'cancelada', canceladaEn: ahora() }, 'Cita cancelada')} disabled={ocupado} className="vk-presion px-4 py-3.5 rounded-full bg-rose-50 text-rose-700 font-extrabold cursor-pointer">Cancelar</button>
          <button type="button" onClick={() => guardar({ estado: 'finalizada', etapa: 'finalizada', finalizadaEn: ahora() }, 'Servicio finalizado')} disabled={ocupado} className="vk-presion flex-1 py-3.5 rounded-full bg-slate-900 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"><Check size={16} /> Finalizar servicio</button>
        </div>
      ) : (ev.tipo === 'domicilio' || (ev.tipo === 'personal' && !editable && ['pendiente', 'confirmada'].includes(ev.estado))) && onDomicilios ? (
        <button type="button" onClick={() => { onCerrar(); onDomicilios(); }} className="vk-presion w-full py-3.5 rounded-full bg-orange-500 text-white font-extrabold cursor-pointer">🛵 Gestionar en Domicilios</button>
      ) : null}
    >
      {conPerfil && (
        <button type="button" onClick={() => setVerPerfil(true)}
          className="vk-presion w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-500 text-white px-4 py-3 flex items-center gap-3 shadow-md shadow-indigo-500/20 cursor-pointer">
          <span className="w-9 h-9 rounded-xl bg-white/20 grid place-items-center shrink-0"><UserRound size={18} /></span>
          <span className="flex-1 text-left">
            <span className="block text-sm font-black">Ver perfil del cliente</span>
            <span className="block text-[11px] font-semibold text-sky-100">{deBarberia ? 'Historial de servicios (datos protegidos)' : 'Todos sus datos e historial de servicios'}</span>
          </span>
          <span className="text-lg">›</span>
        </button>
      )}
      {verPerfil && <PerfilClienteAgenda cita={c} uid={ev.cita.barberoId || ev.cita.profesionalId} est={deBarberia ? est : null} onCerrar={() => setVerPerfil(false)} />}
      {aviso && <p className="text-xs font-semibold text-slate-600 bg-white ring-1 ring-slate-200/70 rounded-2xl px-3 py-2">{aviso}</p>}
      {cambiandoServicios && (
        <div className="rounded-3xl bg-white ring-1 ring-slate-200/70 p-3 space-y-2">
          <p className="text-xs font-black text-slate-900 flex items-center gap-1.5"><Scissors size={14} /> {deBarberia ? `Servicios de ${est?.nombre || 'la barbería'}` : 'Tus servicios'}</p>
          <SelectorServicios servicios={servicios} elegidos={elegidos} onCambiar={setElegidos} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setCambiandoServicios(false); setElegidos(elegidosIni); }} className="py-2.5 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer">Cancelar</button>
            <button type="button" onClick={guardarServicios} disabled={ocupado} className="py-2.5 rounded-xl bg-slate-900 text-white text-sm font-extrabold cursor-pointer">Guardar · {pesos(resumenServicios(servicios, elegidos).precio)}</button>
          </div>
        </div>
      )}
      {editable && !cambiandoServicios && (
        <div className="rounded-3xl bg-white ring-1 ring-slate-200/70 p-3 space-y-2.5">
          <p className="text-xs font-black text-slate-900 flex items-center gap-1.5"><CalendarDays size={14} /> Fecha, hora y duración</p>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha" className={claseCampo} />
            <input type="time" step={300} value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora" className={claseCampo} />
          </div>
          <Duracion valor={duracion} onCambiar={setDuracion} />
          <p className="text-[11px] text-slate-500">También puedes dejar presionada la cita en la agenda y arrastrarla; desde su borde inferior cambias la duración.</p>
        </div>
      )}
      {c.notas && <p className="text-sm text-slate-700 bg-amber-50 rounded-2xl px-3 py-2">📝 {c.notas}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
    </FichaCita>
  );
}

// ---------- Horas libres para domicilio ----------
const idHora = (uid, fecha, h) => `${uid}_${fecha}_${h.replace(/\s+/g, '_')}`;
const PRESETS = [
  { texto: 'Mañana', horas: ['07:00 AM', '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM'] },
  { texto: 'Tarde', horas: ['02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'] },
  { texto: 'Noche', horas: ['06:00 PM', '07:00 PM', '08:00 PM', '09:00 PM'] },
];

export function ModalHorasDomicilio({ uid, est, inicial, slots = [], onCerrar, onAviso }) {
  const hoy = hoyISO();
  const dias = useMemo(() => Array.from({ length: 21 }, (_, i) => sumarDias(hoy, i)), [hoy]);
  const [elegidosDias, setElegidosDias] = useState(() => [inicial?.fecha && inicial.fecha >= hoy ? inicial.fecha : hoy]);
  const unDia = elegidosDias.length === 1 ? elegidosDias[0] : '';
  const publicadas = (f) => slots.filter((x) => x.fecha === f && !x.ocupado).map((x) => x.hora);
  const [horas, setHoras] = useState(() => (inicial?.hora ? [...new Set([...publicadas(elegidosDias[0]), inicial.hora])] : publicadas(elegidosDias[0])));
  const [guardando, setGuardando] = useState(false);
  const bloqueada = (h) => Boolean(est) && elegidosDias.every((f) => horaEnTurnoBarberia(est, uid, f, h));
  const ocupadaEn = (h) => unDia && slots.some((x) => x.fecha === unDia && x.hora === h && x.ocupado);

  const cambiarDias = (f) => {
    const n = elegidosDias.includes(f) ? elegidosDias.filter((x) => x !== f) : [...elegidosDias, f].sort();
    if (!n.length) return;
    setElegidosDias(n);
    if (n.length === 1) setHoras(publicadas(n[0]));
  };
  const alternar = (h) => setHoras((l) => (l.includes(h) ? l.filter((x) => x !== h) : [...l, h]));

  const guardar = async () => {
    setGuardando(true);
    try {
      let nuevas = 0;
      let quitadas = 0;
      for (const f of elegidosDias) {
        for (const h of horas) {
          if (horaEnTurnoBarberia(est, uid, f, h) && est) continue;
          if (slots.some((x) => x.fecha === f && x.hora === h)) continue;
          await setDoc(doc(db, 'calendarioprofesionales', idHora(uid, f, h)), { barberoId: uid, fecha: f, hora: h, ocupado: false, creadoEn: new Date().toISOString() }, { merge: true });
          nuevas += 1;
        }
      }
      if (unDia) {
        for (const x of slots.filter((y) => y.fecha === unDia && !y.ocupado && !horas.includes(y.hora))) {
          await deleteDoc(doc(db, 'calendarioprofesionales', x.id));
          quitadas += 1;
        }
      }
      onAviso(nuevas || quitadas ? `Horas de domicilio: ${nuevas} nuevas${quitadas ? `, ${quitadas} quitadas` : ''}` : 'Sin cambios');
      onCerrar();
    } catch (e) {
      console.error(e);
      onAviso('No se pudieron guardar las horas.');
    } finally { setGuardando(false); }
  };

  return (
    <Ventana titulo="🛵 Horas para domicilio" subtitulo="Marca cuándo puedes ir a casa de tus clientes. Ellos solo podrán reservarte en esas horas." onCerrar={onCerrar}
      pie={<button type="button" onClick={guardar} disabled={guardando} className="vk-presion w-full py-3 rounded-2xl bg-emerald-600 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">{guardando ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />} Guardar horas</button>}>
      <div className="space-y-4">
        <div>
          <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1.5">1 · Días {elegidosDias.length > 1 && <span className="normal-case text-emerald-700">({elegidosDias.length} elegidos)</span>}</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
            {dias.map((f) => {
              const sel = elegidosDias.includes(f);
              const d = deISO(f);
              const n = publicadas(f).length;
              return (
                <button key={f} type="button" onClick={() => cambiarDias(f)}
                  className={`snap-start shrink-0 w-14 py-2 rounded-2xl flex flex-col items-center gap-0.5 cursor-pointer ring-1 ${sel ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-white text-slate-700 ring-slate-200'}`}>
                  <span className="text-[10px] font-bold uppercase">{d.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '')}</span>
                  <span className="text-lg font-black leading-none">{d.getDate()}</span>
                  <span className={`text-[9px] font-bold ${sel ? 'text-emerald-100' : 'text-emerald-600'}`}>{n ? `${n} h` : ' '}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Toca varios días para repetir las mismas horas.</p>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">2 · Horas</p>
            <div className="flex gap-1">
              {PRESETS.map((p) => (
                <button key={p.texto} type="button" onClick={() => setHoras((l) => [...new Set([...l, ...p.horas.filter((h) => !bloqueada(h))])])} className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 rounded-full px-2.5 py-1 cursor-pointer">+ {p.texto}</button>
              ))}
            </div>
          </div>
          {est && <p className="mb-2 text-[11px] font-semibold text-violet-800 bg-violet-50 ring-1 ring-violet-200 rounded-xl px-3 py-2">💈 Las horas de tu horario en {est.nombre || 'la barbería'} no se pueden usar para domicilios.</p>}
          <div className="grid grid-cols-3 gap-2">
            {HORAS.map((h) => {
              const off = bloqueada(h);
              const ocup = ocupadaEn(h);
              const sel = !off && (horas.includes(h) || ocup);
              return (
                <button key={h} type="button" disabled={off || ocup} onClick={() => alternar(h)}
                  className={`py-2 rounded-xl text-xs font-bold flex flex-col items-center leading-tight ${off ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ocup ? 'bg-orange-100 text-orange-800 cursor-not-allowed' : sel ? 'bg-emerald-600 text-white cursor-pointer shadow-sm' : 'bg-white ring-1 ring-slate-200 text-slate-700 cursor-pointer'}`}>
                  <span className={off ? 'line-through' : ''}>{h.replace(/^0/, '')}</span>
                  {off && <span className="text-[9px] font-extrabold text-violet-500">Barbería</span>}
                  {ocup && <span className="text-[9px] font-extrabold">Reservada</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Ventana>
  );
}
