import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import {
  CalendarDays, CheckCircle2, Loader2, Phone, Play, Scissors, Trash2, UserX, XCircle, MessageCircle, Pencil, Check, Star, UserPlus, Minus, Plus, Search, X, Clock, ShoppingBag, StickyNote,
} from 'lucide-react';
import FichaCita from './FichaCita';
import useAncho from './useAncho';
import { segmentosDe, colorDeServicio, horaCorta } from '../pages/profesionales/agendaBarberia/utilAgenda';
import { db } from '../components/firebase';
import {
  ESTADOS, METODOS_PAGO, barberoDe, deISO, clienteDe, duracionDe, estadoDe, fechaDe, fechaLarga, hhmm, hora12, minutosDe,
  nombreBarbero, pesos, porcentajeBarbero, precioDe, turnoBarbero,
} from './utilBarberia';
import { AvatarBarbero, Boton, Campo, claseInput } from './ui';
import { hayCupo, avisarLimite, MENSAJE_LIMITE_CITAS } from './membresia';
import {
  buscarPorTelefono, citaSinDatos, correoValido, crearCliente, datosClienteEnCita, nombreCompleto, telLocal,
} from './clientesBarberia';

// ---------- Cliente de la cita: primero el celular; si no existe, se crea ----------
function ClienteDeCita({ clientes, f, set }) {
  const tel = telLocal(f.telefono);
  const elegido = (clientes || []).find((c) => c.id === f.clienteId) || null;
  const encontrado = elegido || buscarPorTelefono(clientes, tel);
  const sugeridos = !encontrado && tel.length >= 3 && tel.length < 10 ? (clientes || []).filter((c) => telLocal(c.telefono).startsWith(tel)).slice(0, 4) : [];

  if (encontrado) {
    return (
      <div className="vk-aparecer rounded-2xl bg-emerald-50/70 ring-1 ring-emerald-200 p-3 flex items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-emerald-600 text-white font-black flex items-center justify-center shrink-0">{nombreCompleto(encontrado).charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-emerald-700">Cliente encontrado</p>
          <p className="font-extrabold text-slate-900 truncate">{nombreCompleto(encontrado)}</p>
          <p className="text-xs text-slate-500 truncate">{encontrado.telefono}{encontrado.email ? ` · ${encontrado.email}` : ''}</p>
        </div>
        <button type="button" onClick={() => { set('clienteId', ''); set('telefono', ''); }} className="vk-presion text-xs font-extrabold text-slate-600 bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 cursor-pointer">Cambiar</button>
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      <Campo etiqueta="Celular del cliente (opcional)" ayuda={tel.length && tel.length < 10 ? 'Escribe los 10 dígitos: si ya es tu cliente, lo encontramos.' : ''}>
        <input inputMode="tel" value={f.telefono} onChange={(e) => { set('clienteId', ''); set('telefono', e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16)); }} placeholder="300 123 4567" className={claseInput} />
      </Campo>
      {sugeridos.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {sugeridos.map((c) => (
            <button key={c.id} type="button" onClick={() => { set('clienteId', c.id); set('telefono', c.telefono); }} className="vk-presion text-xs font-bold bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 cursor-pointer">{nombreCompleto(c)} · {c.telefono}</button>
          ))}
        </div>
      )}
      {tel.length >= 10 ? (
        <div className="vk-aparecer rounded-2xl bg-sky-50/70 ring-1 ring-sky-200 p-3 space-y-2.5">
          <p className="text-sm font-black text-sky-900">Cliente nuevo</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseInput} /></Campo>
            <Campo etiqueta="Apellido (opcional)"><input value={f.apellido} onChange={(e) => set('apellido', e.target.value)} className={claseInput} /></Campo>
          </div>
          <Campo etiqueta="Correo (opcional)"><input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="cliente@correo.com" className={claseInput} /></Campo>
        </div>
      ) : !tel.length && (
        <div className="vk-aparecer rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-3 space-y-2">
          <p className="text-sm font-black text-slate-800 flex items-center gap-1.5"><UserX size={15} className="text-slate-500" /> Cita sin datos</p>
          <p className="text-xs text-slate-500">Si el cliente prefiere no dar su celular ni su correo, la cita queda como «Cita sin datos». Puedes anotar cómo se llama.</p>
          <Campo etiqueta="Nombre o apodo (opcional)"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder="Ej.: Pepe" className={claseInput} /></Campo>
        </div>
      )}
    </div>
  );
}

const ahora = () => new Date().toISOString();
const separarNombre = (n = '') => {
  const p = String(n).trim().split(/\s+/);
  return { nombre: p[0] || '', apellido: p.slice(1).join(' ') };
};

// ---------- Nueva cita / editar cita (estilo carrito) ----------
const duracionTxt = (m) => {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
};
const normal = (t = '') => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const fechaCabecera = (iso) => (iso ? deISO(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Elige la fecha');

// La cita guarda un renglón por servicio (2 cortes = 2 renglones); aquí se agrupan con su cantidad.
function carritoDeCita(cita, catalogo) {
  const items = [];
  (Array.isArray(cita?.servicios) ? cita.servicios : []).forEach((s) => {
    const x = typeof s === 'string' ? { nombre: s } : s;
    if (!x?.nombre) return;
    const ya = items.find((i) => i.nombre === x.nombre);
    if (ya) { ya.cantidad += 1; return; }
    const def = catalogo.find((c) => c.nombre === x.nombre) || {};
    items.push({
      nombre: x.nombre, precio: Number(x.precio ?? def.precio) || 0, duracion: Number(x.duracion ?? def.duracion) || 30,
      color: colorDeServicio(x.nombre, catalogo), fijo: x.color || def.color || '', cantidad: 1,
    });
  });
  return items;
}

function Cantidad({ q, onMenos, onMas, color, chico = false, nombre }) {
  const t = chico ? 'w-7 h-7' : 'w-8 h-8';
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={onMenos} disabled={!q} aria-label={`Quitar ${nombre}`}
        className={`vk-presion ${t} rounded-full bg-white ring-1 ring-slate-200 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default`}><Minus size={chico ? 13 : 15} /></button>
      <span key={q} className="vk-pop min-w-5 text-center text-sm font-black tabular-nums text-slate-900">{q}</span>
      <button type="button" onClick={onMas} aria-label={`Añadir ${nombre}`}
        className={`vk-presion ${t} rounded-full text-white flex items-center justify-center cursor-pointer shadow-md`} style={{ background: color, boxShadow: `0 6px 14px -6px ${color}` }}><Plus size={chico ? 13 : 15} /></button>
    </div>
  );
}

export function ModalCita({ uid, establecimiento, equipo, clientes, inicial, cita, onCerrar, onListo }) {
  const servicios = useMemo(() => (Array.isArray(establecimiento.servicios) ? establecimiento.servicios : []), [establecimiento.servicios]);
  const ancho = useAncho();
  const [f, setF] = useState(() => {
    if (cita) {
      return {
        barberoId: barberoDe(cita), fecha: fechaDe(cita), hora: hhmm(minutosDe(cita.hora) ?? 540),
        clienteId: cita.clienteBarberiaId || '', ...separarNombre(cita.sinDatos ? (cita.clienteApodo || '') : clienteDe(cita)), email: cita.clienteEmail || cita.correo || '',
        telefono: cita.clienteBarberiaId ? '' : (cita.clienteTelefono || cita.telefono || ''),
        precio: String(precioDe(cita) || ''), duracion: String(duracionDe(cita)), notas: cita.notas || '',
      };
    }
    return {
      barberoId: inicial?.barberoId || equipo[0]?.id || '', fecha: inicial?.fecha, hora: inicial?.hora || '09:00',
      clienteId: inicial?.clienteId || '', telefono: '', nombre: '', apellido: '', email: '', precio: '', duracion: '30', notas: '',
    };
  });
  const [carrito, setCarrito] = useState(() => carritoDeCita(cita, servicios));
  const [buscar, setBuscar] = useState('');
  const [ajustar, setAjustar] = useState(false);
  const [verNotas, setVerNotas] = useState(Boolean(cita?.notas));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  const cantidadDe = (nombre) => carrito.find((x) => x.nombre === nombre)?.cantidad || 0;
  const cambiar = (s, delta) => {
    const i = carrito.findIndex((x) => x.nombre === s.nombre);
    let n;
    if (i < 0) {
      if (delta <= 0) return;
      n = [...carrito, {
        nombre: s.nombre, precio: Number(s.precio) || 0, duracion: Number(s.duracion) || 30,
        color: colorDeServicio(s.nombre, servicios), fijo: s.color || '', cantidad: 1,
      }];
    } else {
      const q = carrito[i].cantidad + delta;
      n = q <= 0 ? carrito.filter((_, j) => j !== i) : carrito.map((x, j) => (j === i ? { ...x, cantidad: q } : x));
    }
    setCarrito(n);
    if (n.length) {
      setF((x) => ({
        ...x,
        precio: String(n.reduce((a, y) => a + y.precio * y.cantidad, 0)),
        duracion: String(n.reduce((a, y) => a + y.duracion * y.cantidad, 0)),
      }));
    }
  };

  const barbero = equipo.find((b) => b.id === f.barberoId);
  const nombreB = barbero ? nombreBarbero(barbero).split(' ')[0] : '';
  const turno = barbero && f.fecha ? turnoBarbero(establecimiento, barbero.id, f.fecha) : null;
  const unidades = carrito.reduce((a, x) => a + x.cantidad, 0);
  const precio = Number(f.precio) || 0;
  const duracion = Number(f.duracion) || 0;
  const filtrados = buscar.trim() ? servicios.filter((s) => normal(s.nombre).includes(normal(buscar.trim()))) : servicios;
  const lineas = carrito.reduce((acc, x) => {
    const ini = acc.length ? acc[acc.length - 1].ini + acc[acc.length - 1].duracion * acc[acc.length - 1].cantidad : (minutosDe(f.hora) ?? 540);
    return [...acc, { ...x, ini }];
  }, []);

  const guardar = async () => {
    setError('');
    if (!f.barberoId) return setError('Elige el profesional.');
    if (!f.fecha || !f.hora) return setError('Elige fecha y hora.');
    let cliente = (clientes || []).find((c) => c.id === f.clienteId) || buscarPorTelefono(clientes, f.telefono);
    const tel = telLocal(f.telefono);
    const sinDatos = !cliente && !tel.length;
    if (!cliente && !sinDatos) {
      if (tel.length < 10) return setError('El celular debe tener 10 dígitos (o déjalo vacío para una cita sin datos).');
      if (!f.nombre.trim()) return setError('Escribe el nombre del cliente nuevo.');
      if (f.email.trim() && !correoValido(f.email)) return setError('El correo no es válido (o déjalo vacío).');
    }
    if (!(Number(f.precio) >= 0)) return setError('El precio no es válido.');
    setGuardando(true);
    try {
      if ((!cita || cita.fecha !== f.fecha) && !(await hayCupo(establecimiento, uid, f.fecha, 'barberia'))) {
        setGuardando(false);
        avisarLimite(MENSAJE_LIMITE_CITAS);
        return setError(MENSAJE_LIMITE_CITAS);
      }
      if (!cliente && !sinDatos) {
        const nuevo = { nombre: f.nombre, apellido: f.apellido, email: f.email, telefono: f.telefono };
        cliente = { ...nuevo, id: await crearCliente(uid, nuevo) };
      }
      const lista = carrito.flatMap((x) => Array.from({ length: x.cantidad }, () => ({
        nombre: x.nombre, precio: x.precio, duracion: x.duracion, ...(x.fijo ? { color: x.fijo } : {}),
      })));
      const datos = {
        establecimientoId: uid,
        barberoId: f.barberoId, profesionalId: f.barberoId, barberoName: nombreBarbero(barbero),
        // El contacto completo vive solo en la ficha del cliente del establecimiento; la cita guarda una parte.
        ...(sinDatos ? citaSinDatos(f.nombre) : { ...datosClienteEnCita(cliente), sinDatos: false }), clienteTelefono: '', telefono: '', clienteEmail: '', correo: '',
        establecimientoNombre: establecimiento.nombre || 'Barbería',
        servicio: carrito.map((x) => (x.cantidad > 1 ? `${x.nombre} x${x.cantidad}` : x.nombre)).join(', ') || 'Servicio general', servicios: lista,
        precio, precioTotal: precio, duracion: duracion || 30, duracionTotal: duracion || 30,
        duracionManual: Boolean(carrito.length) && duracion !== carrito.reduce((a, y) => a + y.duracion * y.cantidad, 0),
        fecha: f.fecha, fechaStr: f.fecha, hora: hora12(minutosDe(f.hora)), notas: f.notas.trim(),
      };
      if (cita) await updateDoc(doc(db, 'citas', cita.id), { ...datos, origen: cita.origen || 'barberia', actualizadoEn: ahora() });
      else await addDoc(collection(db, 'citas'), { ...datos, estado: 'confirmada', origen: 'barberia', createdAt: ahora() });
      onListo?.(cita ? 'Cita actualizada' : 'Cita agendada');
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar la cita. Revisa tu conexión.');
    } finally {
      setGuardando(false);
    }
  };

  const cabecera = (
    <header className="relative shrink-0 px-5 pt-[max(1.1rem,env(safe-area-inset-top))] pb-5 text-white overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #312e81 0%, #4338ca 28%, #2563eb 62%, #06b6d4 100%)' }}>
      <span className="vk-flotar pointer-events-none absolute -right-12 -top-16 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
      <span className="pointer-events-none absolute right-20 top-12 w-28 h-28 rounded-full bg-fuchsia-300/25 blur-2xl" />
      <div className="relative pr-11">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/70">{cita ? 'Editar cita' : 'Nueva cita'}</p>
        <p className="text-2xl font-black tracking-tight first-letter:uppercase mt-0.5 leading-tight">{fechaCabecera(f.fecha)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="sr-only">Fecha</span>
            <input type="date" value={f.fecha || ''} onChange={(e) => set('fecha', e.target.value)} className="w-full rounded-xl bg-white/15 ring-1 ring-white/30 focus:ring-2 focus:ring-white px-3 py-2 text-[16px] sm:text-sm font-bold text-white outline-none [color-scheme:dark]" />
          </label>
          <label className="block">
            <span className="sr-only">Hora</span>
            <input type="time" step={300} value={f.hora} onChange={(e) => set('hora', e.target.value)} className="w-full rounded-xl bg-white/15 ring-1 ring-white/30 focus:ring-2 focus:ring-white px-3 py-2 text-[16px] sm:text-sm font-bold text-white outline-none [color-scheme:dark]" />
          </label>
        </div>
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion absolute right-4 top-[max(1rem,env(safe-area-inset-top))] w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 ring-1 ring-white/40 flex items-center justify-center cursor-pointer"><X size={18} /></button>
    </header>
  );

  const bloqueProfesional = (
    <div className="space-y-2">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Profesional</p>
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
        {equipo.map((b) => (
          <button key={b.id} type="button" onClick={() => set('barberoId', b.id)} className={`vk-presion shrink-0 flex items-center gap-2 pl-1 pr-3 py-1 rounded-full cursor-pointer ring-1 transition ${f.barberoId === b.id ? 'bg-gradient-to-r from-indigo-600 to-sky-500 text-white ring-transparent shadow-md shadow-indigo-500/25' : 'bg-white ring-slate-200 text-slate-700'}`}>
            <AvatarBarbero b={b} tam="w-7 h-7 text-[10px]" /> <span className="text-sm font-bold">{nombreBarbero(b).split(' ')[0]}</span>
          </button>
        ))}
      </div>
      {!equipo.length && <p className="text-xs font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Primero vincula a tu equipo en la sección Equipo; cuando acepten, podrás agendarles citas.</p>}
      {turno && !turno.trabaja && <p className="text-xs font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Ese día {nombreB} no trabaja ({turno.motivo}). Puedes agendar igual si lo acordaron.</p>}
    </div>
  );

  const catalogo = (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar servicio" aria-label="Buscar servicio" className={`${claseInput} pl-9 !bg-white`} />
        </div>
      </div>
      {!servicios.length ? (
        <p className="text-sm text-slate-500 bg-white rounded-2xl ring-1 ring-slate-200 p-4">Crea tus servicios en la sección Servicios para elegirlos aquí. Igual puedes agendar con un precio manual.</p>
      ) : !filtrados.length ? (
        <p className="text-sm text-slate-500 text-center py-6">No hay servicios con «{buscar}».</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {filtrados.map((s, i) => {
            const color = colorDeServicio(s.nombre, servicios);
            const q = cantidadDe(s.nombre);
            return (
              <div key={s.id || s.nombre} className="vk-aparecer relative rounded-2xl bg-white overflow-hidden transition-shadow duration-200"
                style={{ animationDelay: `${Math.min(i, 12) * 30}ms`, boxShadow: q ? `0 0 0 2px ${color}, 0 12px 26px -12px ${color}` : '0 0 0 1px rgb(226 232 240)' }}>
                <button type="button" onClick={() => cambiar(s, 1)} className="vk-presion relative w-full text-left pl-4 pr-3 pt-3 pb-2 cursor-pointer"
                  style={{ background: `linear-gradient(140deg, ${color}2e, ${color}0d 55%, #ffffff)` }}>
                  <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
                  <p className="font-extrabold text-[13px] text-slate-900 leading-tight line-clamp-2 pr-6 min-h-[2.1rem]">{s.nombre}</p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-1 flex items-center gap-1"><Clock size={11} /> {duracionTxt(Number(s.duracion) || 30)}</p>
                  <p className="text-sm font-black text-slate-900 tabular-nums mt-0.5">{pesos(s.precio)}</p>
                  {q > 0 && <span key={q} className="vk-pop absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full text-[11px] font-black text-white flex items-center justify-center" style={{ background: color }}>×{q}</span>}
                </button>
                <div className="flex items-center justify-end px-2 pb-2 pt-1 bg-white">
                  <Cantidad q={q} color={color} chico nombre={s.nombre} onMenos={() => cambiar(s, -1)} onMas={() => cambiar(s, 1)} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const bloqueCarrito = (
    <div className="rounded-3xl bg-white shadow-lg shadow-slate-900/5 ring-1 ring-slate-200/70 p-4">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <p className="font-black text-slate-900 flex items-center gap-2"><ShoppingBag size={16} className="text-indigo-600" /> Servicios
          {unidades > 0 && <span key={unidades} className="vk-pop text-[11px] font-black text-white bg-gradient-to-r from-indigo-600 to-sky-500 rounded-full px-2 py-0.5">{unidades}</span>}
        </p>
        {carrito.length > 0 && <p className="text-xs font-bold text-slate-500">{duracionTxt(duracion)} en total</p>}
      </div>
      {!carrito.length ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 px-4 py-5 text-center">
          <p className="text-sm font-bold text-slate-600">Aún no hay servicios</p>
          <p className="text-xs text-slate-400 mt-0.5">{ancho ? 'Toca un servicio de la izquierda para añadirlo.' : 'Toca un servicio de arriba para añadirlo.'} Usa + si el cliente quiere más de uno.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {lineas.map((x) => (
            <li key={x.nombre} className="vk-aparecer relative rounded-2xl pl-4 pr-2.5 py-2.5 flex items-center gap-2 overflow-hidden"
              style={{ background: `linear-gradient(90deg, ${x.color}24, ${x.color}0a 70%, transparent)` }}>
              <span className="absolute left-0 inset-y-0 w-1" style={{ background: x.color }} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-sm text-slate-900 break-words">{x.nombre}{x.cantidad > 1 && <span className="ml-1 text-xs font-black" style={{ color: x.color }}>×{x.cantidad}</span>}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{horaCorta(x.ini, true)} · {duracionTxt(x.duracion * x.cantidad)}{nombreB ? <> · <span className="text-rose-500">♥</span> {nombreB}</> : null}</p>
              </div>
              <div className="shrink-0 flex flex-col items-end gap-1">
                <p className="text-sm font-black text-slate-900 tabular-nums">{pesos(x.precio * x.cantidad)}</p>
                <Cantidad q={x.cantidad} color={x.color} chico nombre={x.nombre} onMenos={() => cambiar(x, -1)} onMas={() => cambiar(x, 1)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const bloqueNotas = verNotas ? (
    <Campo etiqueta="Notas (opcional)"><textarea rows={2} autoFocus={!cita} value={f.notas} onChange={(e) => set('notas', e.target.value)} placeholder="Ej.: degradado bajo, trae foto de referencia" className={`${claseInput} resize-none`} /></Campo>
  ) : (
    <button type="button" onClick={() => setVerNotas(true)} className="vk-presion inline-flex items-center gap-1.5 text-sm font-extrabold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-full px-3.5 py-2 cursor-pointer"><StickyNote size={15} /> Añadir nota</button>
  );

  const pie = (
    <footer className="shrink-0 border-t border-slate-100 bg-white/95 backdrop-blur px-4 sm:px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] space-y-2.5">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-500">Total</p>
          <button type="button" onClick={() => setAjustar((v) => !v)} className="text-[11px] font-extrabold text-indigo-700 inline-flex items-center gap-1 cursor-pointer"><Pencil size={11} /> {ajustar ? 'Listo' : 'Ajustar precio o duración'}</button>
        </div>
        <p key={precio} className="vk-pop text-2xl font-black text-slate-900 tabular-nums">{pesos(precio)}</p>
      </div>
      {ajustar && (
        <div className="vk-aparecer grid grid-cols-2 gap-2.5">
          <Campo etiqueta="Precio (COP)"><input inputMode="numeric" value={f.precio} onChange={(e) => set('precio', e.target.value.replace(/\D/g, ''))} placeholder="0" className={claseInput} /></Campo>
          <Campo etiqueta="Duración (min)"><input inputMode="numeric" value={f.duracion} onChange={(e) => set('duracion', e.target.value.replace(/\D/g, ''))} className={claseInput} /></Campo>
        </div>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <Boton variante="suave" onClick={onCerrar} className="flex-1">Cancelar</Boton>
        <button type="button" onClick={guardar} disabled={guardando}
          className="vk-presion flex-[2] rounded-2xl py-3 font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg shadow-indigo-500/30"
          style={{ background: 'linear-gradient(120deg, #4338ca, #2563eb 55%, #06b6d4)' }}>
          {guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {cita ? 'Guardar cambios' : 'Agendar cita'}
        </button>
      </div>
    </footer>
  );

  const clienteTarjeta = (
    <div className="rounded-3xl bg-white shadow-lg shadow-slate-900/5 ring-1 ring-slate-200/70 p-4 space-y-2">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Cliente</p>
      <ClienteDeCita clientes={clientes} f={f} set={set} />
    </div>
  );

  return createPortal(
    <div className="vk-capa fixed inset-0 z-[90] bg-slate-950/55 backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label={cita ? 'Editar cita' : 'Nueva cita'}
        className="relative w-full sm:max-w-5xl h-full sm:h-[min(46rem,94dvh)] bg-white rounded-t-[1.75rem] sm:rounded-[2rem] shadow-2xl overflow-hidden flex flex-col md:flex-row">
        {ancho ? (
          <>
            <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-gradient-to-b from-slate-50 via-white to-indigo-50/40">
              <div className="shrink-0 px-6 pt-6 pb-3">
                <p className="text-xl font-black text-slate-900">Elige los servicios</p>
                <p className="text-sm text-slate-500">Toca una tarjeta para sumarla. Con + y − cambias cuántos quiere el cliente.</p>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pb-6">{catalogo}</div>
            </section>
            <aside className="w-[25rem] shrink-0 min-h-0 flex flex-col border-l border-slate-100 bg-slate-50/60">
              {cabecera}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-3">
                {bloqueProfesional}
                {clienteTarjeta}
                {bloqueCarrito}
                {bloqueNotas}
              </div>
              {pie}
            </aside>
          </>
        ) : (
          <>
            {cabecera}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-4 space-y-4 bg-gradient-to-b from-slate-50 to-white">
              {bloqueProfesional}
              {clienteTarjeta}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Servicios</p>
                {catalogo}
              </div>
              {bloqueCarrito}
              {bloqueNotas}
            </div>
            {pie}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Detalle de una cita con todas sus acciones ----------
export function DetalleCita({ cita, equipo, clientes, citas, establecimiento, onCerrar, onEditar, onAviso }) {
  const [paso, setPaso] = useState('');
  const [metodo, setMetodo] = useState(cita.metodoPago || 'efectivo');
  const [precioFinal, setPrecioFinal] = useState(String(precioDe(cita) || ''));
  const [propina, setPropina] = useState('');
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const est = estadoDe(cita);
  const barbero = equipo.find((b) => b.id === barberoDe(cita));
  const ficha = (clientes || []).find((c) => c.id === cita.clienteBarberiaId) || null;
  const tel = telLocal(ficha?.telefono || cita.clienteTelefono || cita.telefono || '');
  const correo = ficha?.email || cita.clienteEmail || cita.correo || '';
  const inicio = minutosDe(cita.hora);

  const actualizar = async (cambios, aviso) => {
    setOcupado(true);
    try {
      await updateDoc(doc(db, 'citas', cita.id), { ...cambios, actualizadoEn: ahora() });
      onAviso?.(aviso);
      onCerrar();
    } catch (e) {
      console.error(e);
      onAviso?.('No se pudo actualizar la cita.');
    } finally {
      setOcupado(false);
    }
  };

  const finalizar = () => actualizar({
    estado: 'finalizada', etapa: 'finalizada', metodoPago: metodo,
    precio: Number(precioFinal) || 0, precioTotal: Number(precioFinal) || 0, propina: Number(propina) || 0,
    porcentajeBarbero: porcentajeBarbero(barbero), finalizadaEn: ahora(),
  }, 'Servicio finalizado y cobrado');

  const eliminar = async () => {
    setOcupado(true);
    try { await deleteDoc(doc(db, 'citas', cita.id)); onAviso?.('Cita eliminada'); onCerrar(); } catch (e) {
      console.error(e); onAviso?.('No se pudo eliminar.');
    } finally { setOcupado(false); }
  };

  const abierta = !['finalizada', 'cancelada', 'inasistente', 'bloqueado'].includes(est);

  const ini = inicio ?? 0;
  const dur = duracionDe(cita);
  const nombreB = barbero ? nombreBarbero(barbero) : cita.barberoName || '';
  const listaServ = Array.isArray(cita.servicios) ? cita.servicios : [];
  const segmentos = segmentosDe(cita, ini, dur, establecimiento?.servicios)
    .map((sg) => ({ ...sg, barbero: nombreB, precio: sg.precio || (listaServ.length <= 1 ? precioDe(cita) : 0) }));
  const historial = ficha ? (citas || []).filter((c) => c.clienteBarberiaId === ficha.id && estadoDe(c) === 'finalizada') : [];
  const ultima = historial.map((c) => fechaDe(c)).sort().pop();
  const gastado = historial.reduce((a, c) => a + precioDe(c), 0);
  const etiquetas = [
    historial.length >= 5 ? { texto: 'Fiel', clase: 'bg-violet-600 text-white' } : historial.length >= 2 ? { texto: 'Recurrente', clase: 'bg-blue-600 text-white' } : { texto: 'Nuevo', clase: 'bg-emerald-600 text-white' },
    ...(cita.origen === 'barberia' ? [] : [{ texto: cita.origen === 'serviciosenlinea' ? 'Domicilio' : 'Reserva en línea', clase: 'bg-slate-200 text-slate-700' }]),
  ];
  const wa = tel ? `https://wa.me/${tel.length === 10 ? `57${tel}` : tel}?text=${encodeURIComponent(`Hola ${clienteDe(cita)}, te escribimos de ${establecimiento?.nombre || 'la barbería'} por tu cita del ${fechaLarga(fechaDe(cita))} a las ${cita.hora}.`)}` : '';
  const cliente = {
    nombre: ficha ? nombreCompleto(ficha) : clienteDe(cita),
    contacto: [correo, tel ? tel.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') : ''],
    etiquetas,
    acciones: tel ? (
      <div className="grid grid-cols-2 gap-2">
        <a href={`tel:${tel}`} className="vk-presion rounded-full ring-1 ring-slate-200 bg-white py-2 text-sm font-extrabold text-slate-700 flex items-center justify-center gap-1.5"><Phone size={14} /> Llamar</a>
        <a href={wa} target="_blank" rel="noreferrer" className="vk-presion rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 py-2 text-sm font-extrabold flex items-center justify-center gap-1.5"><MessageCircle size={14} /> WhatsApp</a>
      </div>
    ) : null,
    datos: [
      { Icono: CalendarDays, titulo: 'Última visita', texto: ultima ? fechaLarga(ultima) : 'Primera visita' },
      { Icono: Star, titulo: `${historial.length} ${historial.length === 1 ? 'visita' : 'visitas'}`, texto: `${pesos(gastado)} en servicios` },
      ...(ficha?.creadoEn || ficha?.createdAt ? [{ Icono: UserPlus, titulo: 'Cliente desde', texto: fechaLarga(String(ficha.creadoEn || ficha.createdAt).slice(0, 10)) }] : []),
      { Icono: Scissors, titulo: 'Comisión del barbero', texto: pesos(precioDe(cita) * (cita.porcentajeBarbero ?? porcentajeBarbero(barbero)) / 100) },
    ],
  };
  const origenTexto = cita.origen === 'barberia' ? 'Agendada en la barbería' : '';

  return (
    <FichaCita
      cliente={cliente}
      fecha={fechaDe(cita)}
      ini={ini}
      fin={ini + dur}
      origen={origenTexto}
      estado={{ texto: ESTADOS[est].texto }}
      servicios={segmentos}
      total={precioDe(cita)}
      onAnadir={abierta ? () => onEditar(cita) : null}
      textoAnadir="Añadir o cambiar servicios"
      onCerrar={onCerrar}
      pie={paso ? null : abierta ? (
        <button type="button" onClick={() => setPaso('finalizar')} className="vk-presion w-full py-3.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"><CheckCircle2 size={17} /> Cobrar y finalizar</button>
      ) : cita.metodoPago && est === 'finalizada' ? (
        <p className="text-center text-sm font-bold text-emerald-700">Pagado · {METODOS_PAGO.find((m) => m.id === cita.metodoPago)?.texto || cita.metodoPago}</p>
      ) : null}
    >
      {cita.notas && <p className="text-sm text-slate-700 bg-amber-50 ring-1 ring-amber-100 rounded-2xl px-3 py-2">📝 {cita.notas}</p>}
      {cita.motivoCancelacion && <p className="text-sm text-rose-700 bg-rose-50 rounded-2xl px-3 py-2">Motivo: {cita.motivoCancelacion}</p>}
        {paso === 'finalizar' ? (
          <div className="vk-aparecer bg-emerald-50/70 ring-1 ring-emerald-200 rounded-2xl p-4 space-y-3">
            <p className="font-black text-emerald-900">Cobrar y finalizar</p>
            <div className="grid grid-cols-2 gap-2">
              {METODOS_PAGO.map((m) => (
                <button key={m.id} type="button" onClick={() => setMetodo(m.id)} className={`vk-presion py-2 rounded-xl text-xs font-extrabold ring-1 cursor-pointer ${metodo === m.id ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-white text-slate-700 ring-slate-200'}`}>{m.texto}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Campo etiqueta="Valor cobrado"><input inputMode="numeric" value={precioFinal} onChange={(e) => setPrecioFinal(e.target.value.replace(/\D/g, ''))} className={claseInput} /></Campo>
              <Campo etiqueta="Propina"><input inputMode="numeric" value={propina} onChange={(e) => setPropina(e.target.value.replace(/\D/g, ''))} placeholder="0" className={claseInput} /></Campo>
            </div>
            <div className="flex gap-2">
              <Boton variante="suave" onClick={() => setPaso('')} className="flex-1">Volver</Boton>
              <Boton variante="exito" onClick={finalizar} disabled={ocupado} className="flex-[2]">{ocupado ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Finalizar servicio</Boton>
            </div>
          </div>
        ) : paso === 'cancelar' ? (
          <div className="vk-aparecer bg-rose-50/70 ring-1 ring-rose-200 rounded-2xl p-4 space-y-3">
            <p className="font-black text-rose-900">Cancelar la cita</p>
            <div className="flex flex-wrap gap-1.5">
              {['El cliente canceló', 'El barbero no puede', 'Reprogramada', 'Otro'].map((m) => (
                <button key={m} type="button" onClick={() => setMotivo(m)} className={`vk-presion px-3 py-1.5 rounded-full text-xs font-bold ring-1 cursor-pointer ${motivo === m ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-slate-700 ring-slate-200'}`}>{m}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <Boton variante="suave" onClick={() => setPaso('')} className="flex-1">Volver</Boton>
              <Boton variante="oscuro" onClick={() => actualizar({ estado: 'cancelada', motivoCancelacion: motivo || 'Sin motivo', canceladaEn: ahora() }, 'Cita cancelada')} disabled={ocupado} className="flex-[2] !bg-rose-600">Confirmar cancelación</Boton>
            </div>
          </div>
        ) : paso === 'eliminar' ? (
          <div className="vk-aparecer bg-slate-50 ring-1 ring-slate-200 rounded-2xl p-4 space-y-3">
            <p className="font-black text-slate-900">¿Eliminar esta cita?</p>
            <p className="text-sm text-slate-500">Se borra del todo y no cuenta en los reportes. Si solo no se hizo, mejor cancélala.</p>
            <div className="flex gap-2">
              <Boton variante="suave" onClick={() => setPaso('')} className="flex-1">Volver</Boton>
              <Boton variante="oscuro" onClick={eliminar} disabled={ocupado} className="flex-1 !bg-rose-600"><Trash2 size={15} /> Eliminar</Boton>
            </div>
          </div>
        ) : null}
      {!paso && (
        <div className="rounded-3xl bg-white ring-1 ring-slate-200/70 p-3">
          <p className="text-xs font-black text-slate-500 uppercase tracking-wide px-1 mb-2">Acciones</p>
          <div className="flex flex-wrap gap-2">
            {abierta && est === 'pendiente' && <Boton onClick={() => actualizar({ estado: 'confirmada' }, 'Cita confirmada')} disabled={ocupado}><Check size={16} /> Confirmar</Boton>}
            {abierta && est !== 'en_servicio' && <Boton variante="oscuro" onClick={() => actualizar({ estado: 'en_servicio', etapa: 'en_servicio', iniciadaEn: ahora() }, 'Servicio en curso')} disabled={ocupado}><Play size={15} /> Iniciar servicio</Boton>}
            {abierta && <Boton variante="borde" onClick={() => onEditar(cita)}><Pencil size={15} /> Editar / mover</Boton>}
            {abierta && <Boton variante="borde" onClick={() => actualizar({ estado: 'inasistente' }, 'Marcada como no asistió')} disabled={ocupado}><UserX size={15} /> No asistió</Boton>}
            {abierta && <Boton variante="peligro" onClick={() => setPaso('cancelar')}><XCircle size={15} /> Cancelar</Boton>}
            {!abierta && est !== 'bloqueado' && <Boton variante="borde" onClick={() => actualizar({ estado: 'confirmada', etapa: '' }, 'Cita reabierta')} disabled={ocupado}><CalendarDays size={15} /> Reabrir</Boton>}
            <Boton variante="peligro" onClick={() => setPaso('eliminar')}><Trash2 size={15} /> Eliminar</Boton>
          </div>
        </div>
      )}
    </FichaCita>
  );
}
