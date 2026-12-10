import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import {
  CalendarDays, CheckCircle2, Loader2, Phone, Play, Scissors, Trash2, UserX, XCircle, MessageCircle, Pencil, Check, Star, UserPlus,
} from 'lucide-react';
import FichaCita from './FichaCita';
import { segmentosDe } from '../pages/profesionales/agendaBarberia/utilAgenda';
import { db } from '../components/firebase';
import {
  ESTADOS, METODOS_PAGO, barberoDe, clienteDe, duracionDe, estadoDe, fechaDe, fechaLarga, hhmm, hora12, minutosDe,
  nombreBarbero, pesos, porcentajeBarbero, precioDe, turnoBarbero,
} from './utilBarberia';
import { AvatarBarbero, Boton, Campo, Modal, claseInput } from './ui';
import { hayCupo, avisarLimite, MENSAJE_LIMITE_CITAS } from './membresia';
import {
  buscarPorTelefono, correoValido, crearCliente, datosClienteEnCita, nombreCompleto, telLocal,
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
      <Campo etiqueta="Celular del cliente" ayuda={tel.length < 10 ? 'Escribe el celular: si ya es tu cliente, lo encontramos.' : ''}>
        <input inputMode="tel" autoFocus value={f.telefono} onChange={(e) => { set('clienteId', ''); set('telefono', e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16)); }} placeholder="300 123 4567" className={claseInput} />
      </Campo>
      {sugeridos.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {sugeridos.map((c) => (
            <button key={c.id} type="button" onClick={() => { set('clienteId', c.id); set('telefono', c.telefono); }} className="vk-presion text-xs font-bold bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 cursor-pointer">{nombreCompleto(c)} · {c.telefono}</button>
          ))}
        </div>
      )}
      {tel.length >= 10 && (
        <div className="vk-aparecer rounded-2xl bg-sky-50/70 ring-1 ring-sky-200 p-3 space-y-2.5">
          <p className="text-sm font-black text-sky-900">Cliente nuevo</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseInput} /></Campo>
            <Campo etiqueta="Apellido"><input value={f.apellido} onChange={(e) => set('apellido', e.target.value)} className={claseInput} /></Campo>
          </div>
          <Campo etiqueta="Correo electrónico"><input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="cliente@correo.com" className={claseInput} /></Campo>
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

// ---------- Nueva cita / editar cita ----------
export function ModalCita({ uid, establecimiento, equipo, clientes, inicial, cita, onCerrar, onListo }) {
  const servicios = useMemo(() => (Array.isArray(establecimiento.servicios) ? establecimiento.servicios : []), [establecimiento.servicios]);
  const [f, setF] = useState(() => {
    if (cita) {
      return {
        barberoId: barberoDe(cita), fecha: fechaDe(cita), hora: hhmm(minutosDe(cita.hora) ?? 540),
        clienteId: cita.clienteBarberiaId || '', ...separarNombre(clienteDe(cita)), email: cita.clienteEmail || cita.correo || '',
        telefono: cita.clienteBarberiaId ? '' : (cita.clienteTelefono || cita.telefono || ''), elegidos: (cita.servicios || []).map((s) => (typeof s === 'string' ? s : s?.nombre)).filter(Boolean),
        precio: String(precioDe(cita) || ''), duracion: String(duracionDe(cita)), notas: cita.notas || '',
      };
    }
    return {
      barberoId: inicial?.barberoId || equipo[0]?.id || '', fecha: inicial?.fecha, hora: inicial?.hora || '09:00',
      clienteId: inicial?.clienteId || '', telefono: '', nombre: '', apellido: '', email: '', elegidos: [], precio: '', duracion: '30', notas: '',
    };
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const alternarServicio = (s) => {
    const elegidos = f.elegidos.includes(s.nombre) ? f.elegidos.filter((n) => n !== s.nombre) : [...f.elegidos, s.nombre];
    const lista = servicios.filter((x) => elegidos.includes(x.nombre));
    setF((x) => ({
      ...x, elegidos,
      precio: lista.length ? String(lista.reduce((a, y) => a + (Number(y.precio) || 0), 0)) : x.precio,
      duracion: lista.length ? String(lista.reduce((a, y) => a + (Number(y.duracion) || 30), 0)) : x.duracion,
    }));
  };

  const barbero = equipo.find((b) => b.id === f.barberoId);
  const turno = barbero && f.fecha ? turnoBarbero(establecimiento, barbero.id, f.fecha) : null;

  const guardar = async () => {
    setError('');
    if (!f.barberoId) return setError('Elige el barbero.');
    if (!f.fecha || !f.hora) return setError('Elige fecha y hora.');
    let cliente = (clientes || []).find((c) => c.id === f.clienteId) || buscarPorTelefono(clientes, f.telefono);
    if (!cliente) {
      if (telLocal(f.telefono).length < 10) return setError('Escribe el celular del cliente (10 dígitos).');
      if (!f.nombre.trim() || !f.apellido.trim()) return setError('Escribe el nombre y el apellido del cliente nuevo.');
      if (!correoValido(f.email)) return setError('Escribe un correo electrónico válido.');
    }
    if (!(Number(f.precio) >= 0)) return setError('El precio no es válido.');
    setGuardando(true);
    try {
      if ((!cita || cita.fecha !== f.fecha) && !(await hayCupo(establecimiento, uid, f.fecha, 'barberia'))) {
        setGuardando(false);
        avisarLimite(MENSAJE_LIMITE_CITAS);
        return setError(MENSAJE_LIMITE_CITAS);
      }
      if (!cliente) {
        const nuevo = { nombre: f.nombre, apellido: f.apellido, email: f.email, telefono: f.telefono };
        cliente = { ...nuevo, id: await crearCliente(uid, nuevo) };
      }
      const lista = servicios.filter((x) => f.elegidos.includes(x.nombre)).map((s) => ({ nombre: s.nombre, precio: Number(s.precio) || 0, duracion: Number(s.duracion) || 30, ...(s.color ? { color: s.color } : {}) }));
      const precio = Number(f.precio) || 0;
      const datos = {
        establecimientoId: uid,
        barberoId: f.barberoId, profesionalId: f.barberoId, barberoName: nombreBarbero(barbero),
        // El contacto completo vive solo en la ficha del cliente de la barbería; la cita guarda una parte.
        ...datosClienteEnCita(cliente), clienteTelefono: '', telefono: '', clienteEmail: '', correo: '',
        establecimientoNombre: establecimiento.nombre || 'Barbería',
        servicio: lista.map((s) => s.nombre).join(', ') || 'Servicio general', servicios: lista,
        precio, precioTotal: precio, duracion: Number(f.duracion) || 30,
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

  return (
    <Modal
      titulo={cita ? 'Editar cita' : 'Nueva cita'}
      subtitulo={f.fecha ? fechaLarga(f.fecha) : ''}
      onCerrar={onCerrar}
      pie={(
        <div className="flex gap-2">
          <Boton variante="suave" onClick={onCerrar} className="flex-1">Cancelar</Boton>
          <Boton onClick={guardar} disabled={guardando} className="flex-[2]">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {cita ? 'Guardar cambios' : 'Agendar cita'}</Boton>
        </div>
      )}
    >
      <div className="space-y-3.5">
        <Campo grupo etiqueta="Barbero">
          <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
            {equipo.map((b) => (
              <button key={b.id} type="button" onClick={() => set('barberoId', b.id)} className={`vk-presion shrink-0 flex items-center gap-2 pl-1 pr-3 py-1 rounded-full cursor-pointer ring-1 ${f.barberoId === b.id ? 'bg-blue-50 ring-blue-500 text-blue-800' : 'bg-white ring-slate-200 text-slate-700'}`}>
                <AvatarBarbero b={b} tam="w-7 h-7 text-[10px]" /> <span className="text-sm font-bold">{nombreBarbero(b).split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </Campo>
        {!equipo.length && <p className="text-xs font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Primero vincula a tus barberos en la sección Equipo; cuando acepten, podrás agendarles citas.</p>}
        {turno && !turno.trabaja &&<p className="text-xs font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Ese día {nombreBarbero(barbero).split(' ')[0]} no trabaja ({turno.motivo}). Puedes agendar igual si lo acordaron.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Fecha"><input type="date" value={f.fecha || ''} onChange={(e) => set('fecha', e.target.value)} className={claseInput} /></Campo>
          <Campo etiqueta="Hora"><input type="time" step={300} value={f.hora} onChange={(e) => set('hora', e.target.value)} className={claseInput} /></Campo>
        </div>
        <ClienteDeCita clientes={clientes} f={f} set={set} />
        <Campo grupo etiqueta="Servicios" ayuda={servicios.length ? 'Toca para sumar varios; el precio y la duración se calculan solos.' : 'Crea tus servicios en la sección Servicios para elegirlos aquí.'}>
          <div className="flex flex-wrap gap-1.5">
            {servicios.map((s) => (
              <button key={s.id || s.nombre} type="button" onClick={() => alternarServicio(s)} className={`vk-presion px-3 py-1.5 rounded-full text-xs font-bold ring-1 cursor-pointer ${f.elegidos.includes(s.nombre) ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200'}`}>
                {s.nombre} · {pesos(s.precio)}
              </button>
            ))}
          </div>
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Precio (COP)"><input inputMode="numeric" value={f.precio} onChange={(e) => set('precio', e.target.value.replace(/\D/g, ''))} placeholder="0" className={claseInput} /></Campo>
          <Campo etiqueta="Duración (min)"><input inputMode="numeric" value={f.duracion} onChange={(e) => set('duracion', e.target.value.replace(/\D/g, ''))} className={claseInput} /></Campo>
        </div>
        <Campo etiqueta="Notas (opcional)"><textarea rows={2} value={f.notas} onChange={(e) => set('notas', e.target.value)} className={`${claseInput} resize-none`} /></Campo>
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Modal>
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
