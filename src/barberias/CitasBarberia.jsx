import { Contacto, useOcultarContacto } from '../equipo/privacidad';
import { marcarEspera } from './listaEspera';
import { numeroWhatsApp } from '../components/ubicacion/moneda';
import React, { useMemo, useState } from 'react';
import { avisarCita, eventoDeEstado } from '../components/correosCitas';
import { collection, doc } from 'firebase/firestore';
import { addDoc, deleteDoc, updateDoc } from '../components/escrituraLocal';
import {
  CalendarDays, CheckCircle2, Loader2, Phone, Play, Scissors, Trash2, UserX, XCircle, MessageCircle, Pencil, Check, Star, UserPlus, AlertTriangle, Wallet, CalendarPlus, Repeat, DoorOpen,
} from 'lucide-react';
import FichaCita from './FichaCita';
import { RevisionPago } from './RevisionPago';
import SelectorCortesias, { useCortesias } from './existencia/SelectorCortesias';
import { descontarCortesias } from './existencia/datosExistencia';
import HojaCita from './HojaCita';
import { carritoDeCita, useCarrito } from './carritoCita';
import { combosDe } from './combos';
import { segmentosDe } from '../pages/profesionales/agendaBarberia/utilAgenda';
import { db } from '../components/firebase';
import {
  ESTADOS, METODOS_PAGO, barberoDe, clienteDe, duracionDe, estadoDe, fechaDe, fechaLarga, hhmm, hora12, minutosDe,
  nombreBarbero, pesos, porcentajeBarbero, precioDe, turnoBarbero, sumarDias, hoyISO, cantidadConTipos,
} from './utilBarberia';
import { AvatarBarbero, Boton, Campo, claseInput } from './ui';
import { hayCupo, avisarLimite, MENSAJE_LIMITE_CITAS } from './membresia';
import { REPETICIONES, cruzan, diasEntreVisitas, fechasRepetidas, horaDeCita, rangosDeCita, rangosNuevos, tiemposDeServicios } from './agendaPro';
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
          <p className="text-xs text-slate-500 truncate"><Contacto>{encontrado.telefono}{encontrado.email ? ` · ${encontrado.email}` : ''}</Contacto></p>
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
            <button key={c.id} type="button" onClick={() => { set('clienteId', c.id); set('telefono', c.telefono); }} className="vk-presion text-xs font-bold bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 cursor-pointer">{nombreCompleto(c)} <Contacto oculto="">· {c.telefono}</Contacto></button>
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
export function ModalCita({ uid, establecimiento, equipo, clientes, citas = [], inicial, cita, onCerrar, onListo }) {
  const servicios = useMemo(() => (Array.isArray(establecimiento.servicios) ? establecimiento.servicios : []), [establecimiento.servicios]);
  const [f, setF] = useState(() => {
    if (cita) {
      return {
        barberoId: barberoDe(cita), fecha: fechaDe(cita), hora: hhmm(minutosDe(cita.hora) ?? 540),
        clienteId: cita.clienteBarberiaId || '', ...separarNombre(cita.sinDatos ? (cita.clienteApodo || '') : clienteDe(cita)), email: cita.clienteEmail || cita.correo || '',
        telefono: cita.clienteBarberiaId ? '' : (cita.clienteTelefono || cita.telefono || ''),
        precio: String(precioDe(cita) || ''), duracion: String(duracionDe(cita, servicios)), notas: cita.notas || '',
      };
    }
    return {
      barberoId: inicial?.barberoId || equipo[0]?.id || '', fecha: inicial?.fecha, hora: inicial?.hora || '09:00',
      clienteId: inicial?.clienteId || '', telefono: inicial?.telefono || '', ...separarNombre(inicial?.nombre || ''), email: inicial?.email || '', notas: inicial?.notas || '',
      // Al volver a agendar llegan los mismos servicios: el total y la duración salen de ellos.
      ...(() => {
        const items = inicial?.servicios ? carritoDeCita({ servicios: inicial.servicios }, servicios) : [];
        if (!items.length) return { precio: '', duracion: '30' };
        return { precio: String(items.reduce((t, x) => t + x.precio * x.cantidad, 0)), duracion: String(items.reduce((t, x) => t + x.duracion * x.cantidad, 0)) };
      })(),
    };
  });
  const carro = useCarrito(servicios, () => carritoDeCita(cita || (inicial?.servicios ? { servicios: inicial.servicios } : null), servicios));
  const [repetir, setRepetir] = useState('');
  const [veces, setVeces] = useState(4);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const cambiar = (s, d) => {
    const n = carro.cambiar(s, d);
    if (n.length) { const t = carro.totales(n); setF((x) => ({ ...x, precio: String(t.precio), duracion: String(t.duracion) })); }
  };

  const barbero = equipo.find((b) => b.id === f.barberoId);
  const nombreB = barbero ? nombreBarbero(barbero).split(' ')[0] : '';
  const turno = barbero && f.fecha ? turnoBarbero(establecimiento, barbero.id, f.fecha) : null;
  const precio = Number(f.precio) || 0;
  const duracion = Number(f.duracion) || 0;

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
      const datos = {
        establecimientoId: uid,
        barberoId: f.barberoId, profesionalId: f.barberoId, barberoName: nombreBarbero(barbero),
        // El contacto completo vive solo en la ficha del cliente del establecimiento; la cita guarda una parte.
        ...(sinDatos ? citaSinDatos(f.nombre) : { ...datosClienteEnCita(cliente), sinDatos: false }), clienteTelefono: '', telefono: '', clienteEmail: '', correo: '',
        establecimientoNombre: establecimiento.nombre || 'Barbería',
        servicio: carro.texto() || 'Servicio general', servicios: carro.renglones(),
        precio, precioTotal: precio, duracion: duracion || 30, duracionTotal: duracion || 30,
        duracionManual: Boolean(carro.carrito.length) && duracion !== carro.totales().duracion,
        fecha: f.fecha, fechaStr: f.fecha, hora: hora12(minutosDe(f.hora)), notas: f.notas.trim(),
      };
      const tiempos = tiemposDeServicios(carro.renglones(), servicios);
      datos.limpieza = tiempos.limpieza || 0;
      datos.espera = tiempos.espera || null;
      if (cita) {
        await updateDoc(doc(db, 'citas', cita.id), { ...datos, origen: cita.origen || 'barberia', actualizadoEn: ahora() });
        if ((datos.fecha && datos.fecha !== (cita.fecha || cita.fechaStr)) || (datos.hora && datos.hora !== cita.hora)) {
          avisarCita({ ...cita, ...datos, clienteEmail: cita.clienteEmail || cliente?.email || '' }, 'reprogramada', { negocio: establecimiento });
        }
        onListo?.('Cita actualizada');
        return;
      }
      const fechas = fechasRepetidas(f.fecha, repetir, veces);
      const serieId = fechas.length > 1 ? `serie_${Date.now().toString(36)}` : '';
      const nuevos = rangosNuevos(minutosDe(f.hora), duracion || 30, tiempos);
      const saltadas = [];
      let creadas = 0;
      for (const [n, fecha] of fechas.entries()) {
        if (n > 0) {
          const ocupado = citas.some((c) => fechaDe(c) === fecha && barberoDe(c) === f.barberoId && !['cancelada', 'inasistente'].includes(estadoDe(c)) && cruzan(rangosDeCita(c, servicios), nuevos));
          if (ocupado || !(await hayCupo(establecimiento, uid, fecha, 'barberia'))) { saltadas.push(fecha); continue; }
        }
        const refNueva = await addDoc(collection(db, 'citas'), { ...datos, fecha, fechaStr: fecha, ...(serieId ? { serieId, serieNumero: n + 1, serieTotal: fechas.length } : {}), estado: 'confirmada', origen: 'barberia', createdAt: ahora() });
        if (creadas === 0) avisarCita({ ...datos, id: refNueva.id, fecha, fechaStr: fecha, estado: 'confirmada', clienteEmail: cliente?.email || '' }, 'nueva', { negocio: establecimiento });
        creadas += 1;
      }
      if (creadas && inicial?.esperaId) marcarEspera(inicial.esperaId, { estado: 'agendado' }).catch(() => {});
      onListo?.(creadas > 1
        ? `${creadas} citas agendadas${saltadas.length ? ` · ${saltadas.length} fecha${saltadas.length > 1 ? 's' : ''} sin espacio: ${saltadas.map((x) => fechaLarga(x)).join(', ')}` : ''}`
        : 'Cita agendada');
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar la cita. Revisa tu conexión.');
    } finally {
      setGuardando(false);
    }
  };

  const profesional = (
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

  return (
    <HojaCita
      titulo={cita ? 'Editar cita' : 'Nueva cita'}
      fecha={f.fecha} hora={f.hora} onFecha={(v) => set('fecha', v)} onHora={(v) => set('hora', v)}
      profesional={profesional}
      cliente={<ClienteDeCita clientes={clientes} f={f} set={set} />}
      servicios={servicios} carro={{ ...carro, cambiar }} nombreProfesional={nombreB} combos={combosDe(establecimiento)}
      notas={f.notas} onNotas={(v) => set('notas', v)} notasAbiertas={Boolean(cita?.notas)}
      precio={precio} duracion={duracion} onPrecio={(v) => set('precio', v)} onDuracion={(v) => set('duracion', v)}
      avisoServicios="Crea tus servicios en la sección Servicios para elegirlos aquí. Igual puedes agendar con un precio manual."
      error={error} guardando={guardando} textoGuardar={cita ? 'Guardar cambios' : 'Agendar cita'}
      onGuardar={guardar} onCerrar={onCerrar}
      extra={cita ? null : (
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Repetir cita</p>
          <div className="flex flex-wrap gap-1.5">
            {REPETICIONES.map(([v, t]) => (
              <button key={v} type="button" onClick={() => setRepetir(v)} className={`vk-presion text-xs font-extrabold rounded-full px-3 py-1.5 ring-1 cursor-pointer ${repetir === v ? 'bg-indigo-600 text-white ring-indigo-600' : 'bg-white text-slate-600 ring-slate-200'}`}>{t}</button>
            ))}
          </div>
          {repetir && (
            <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
              Total de citas
              <select value={veces} onChange={(e) => setVeces(Number(e.target.value))} className="bg-slate-50 ring-1 ring-slate-200 rounded-xl px-2 py-1.5 text-[16px] sm:text-sm outline-none">
                {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="text-xs font-semibold text-slate-500">Si una fecha ya está ocupada, se salta.</span>
            </label>
          )}
        </div>
      )}
    />
  );
}

// ---------- Detalle de una cita con todas sus acciones ----------
export function DetalleCita({ cita, equipo, clientes, citas, establecimiento, onCerrar, onEditar, onNueva, onAviso }) {
  const [paso, setPaso] = useState('');
  const [metodo, setMetodo] = useState(cita.metodoPago || 'efectivo');
  const [precioFinal, setPrecioFinal] = useState(String(precioDe(cita) || ''));
  const [propina, setPropina] = useState('');
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [cortesias, setCortesias] = useState({});
  const est = estadoDe(cita);
  const estCita = cita.establecimientoId || establecimiento?.id || '';
  const insumos = useCortesias(estCita, paso === 'finalizar');
  const ocultarContacto = useOcultarContacto();
  const barbero = equipo.find((b) => b.id === barberoDe(cita));
  const ficha = (clientes || []).find((c) => c.id === cita.clienteBarberiaId) || null;
  const tel = telLocal(ficha?.telefono || cita.clienteTelefono || cita.telefono || '');
  const correo = ficha?.email || cita.clienteEmail || cita.correo || '';
  const inicio = minutosDe(cita.hora);

  const actualizar = async (cambios, aviso) => {
    setOcupado(true);
    try {
      await updateDoc(doc(db, 'citas', cita.id), { ...cambios, actualizadoEn: ahora() });
      const evento = eventoDeEstado({ ...cita, estado: est }, cambios);
      if (evento) avisarCita({ ...cita, ...cambios, clienteEmail: correo }, evento, { negocio: establecimiento, motivo: cambios.motivoCancelacion });
      onAviso?.(aviso);
      onCerrar();
    } catch (e) {
      console.error(e);
      onAviso?.('No se pudo actualizar la cita.');
    } finally {
      setOcupado(false);
    }
  };

  const finalizar = async () => {
    setOcupado(true);
    try {
      // Conteo según la clasificación del catálogo (independiente / complementario).
      const nConteo = cantidadConTipos(cita, establecimiento?.servicios);
      await updateDoc(doc(db, 'citas', cita.id), {
        ...(nConteo ? { cantidadServicios: nConteo } : {}),
        estado: 'finalizada', etapa: 'finalizada', metodoPago: metodo,
        precio: Number(precioFinal) || 0, precioTotal: Number(precioFinal) || 0, propina: Number(propina) || 0,
        porcentajeBarbero: porcentajeBarbero(barbero), finalizadaEn: ahora(), actualizadoEn: ahora(),
      });
      avisarCita({ ...cita, estado: 'finalizada', precioTotal: Number(precioFinal) || cita.precioTotal, clienteEmail: correo }, 'finalizada', { negocio: establecimiento });
      // Insumos de cortesía usados: no se cobran y salen del stock.
      const usados = insumos.filter((p) => cortesias[p.id] > 0).map((p) => ({ producto: p, cantidad: cortesias[p.id] }));
      if (usados.length) {
        try { await descontarCortesias(db, estCita, usados, cita.id, clienteDe(cita)); } catch (e2) { console.error('Cortesías', e2); }
      }
      onAviso?.(usados.length ? 'Servicio finalizado · cortesías descontadas del stock' : 'Servicio finalizado y cobrado');
      // Si hay un cliente identificado, ofrece dejar agendada la próxima visita.
      if (ficha && onNueva) setPaso('proxima'); else onCerrar();
    } catch (e) {
      console.error(e);
      onAviso?.('No se pudo actualizar la cita.');
    } finally {
      setOcupado(false);
    }
  };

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
  const delCliente = ficha ? (citas || []).filter((c) => c.clienteBarberiaId === ficha.id && c.id !== cita.id) : [];
  const faltas = delCliente.filter((c) => estadoDe(c) === 'inasistente').length;
  const cancelo = delCliente.filter((c) => estadoDe(c) === 'cancelada' && /cliente/i.test(c.motivoCancelacion || '')).length;
  const cadaDias = diasEntreVisitas([...historial.map((c) => fechaDe(c)), fechaDe(cita)]);
  const proxima = sumarDias(fechaDe(cita) < hoyISO() ? hoyISO() : fechaDe(cita), cadaDias);
  const anticipo = cita.anticipo?.monto ? cita.anticipo : null;
  const gastado = historial.reduce((a, c) => a + precioDe(c), 0);
  const etiquetas = [
    historial.length >= 5 ? { texto: 'Fiel', clase: 'bg-violet-600 text-white' } : historial.length >= 2 ? { texto: 'Recurrente', clase: 'bg-blue-600 text-white' } : { texto: 'Nuevo', clase: 'bg-emerald-600 text-white' },
    ...(cita.origen === 'barberia' ? [] : [{ texto: cita.origen === 'serviciosenlinea' ? 'Domicilio' : 'Reserva en línea', clase: 'bg-slate-200 text-slate-700' }]),
  ];
  const wa = tel ? `https://wa.me/${numeroWhatsApp(tel, establecimiento?.pais)}?text=${encodeURIComponent(`Hola ${clienteDe(cita)}, te escribimos de ${establecimiento?.nombre || 'la barbería'} por tu cita del ${fechaLarga(fechaDe(cita))} a las ${cita.hora}.`)}` : '';
  const cliente = {
    nombre: ficha ? nombreCompleto(ficha) : clienteDe(cita),
    contacto: ocultarContacto ? ['Contacto reservado al dueño'] : [correo, tel ? tel.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') : ''],
    etiquetas,
    acciones: tel && !ocultarContacto ? (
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
      estado={{ texto: cita.pago?.estado === 'pendiente' && est === 'pendiente' ? 'Pago por aprobar' : est === 'confirmada' && cita.llegoEn ? 'Cliente en el local' : ESTADOS[est].texto }}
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
      {(faltas > 0 || cancelo > 0 || ficha?.notas) && (
        <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 px-3 py-2.5 space-y-1">
          <p className="text-xs font-black text-rose-800 flex items-center gap-1.5"><AlertTriangle size={14} /> Alertas del cliente</p>
          {faltas > 0 && <p className="text-sm font-bold text-rose-700">No asistió {faltas} {faltas === 1 ? 'vez' : 'veces'}</p>}
          {cancelo > 0 && <p className="text-sm font-bold text-rose-700">Canceló {cancelo} {cancelo === 1 ? 'vez' : 'veces'}</p>}
          {ficha?.notas && <p className="text-sm text-rose-900">📝 {ficha.notas}</p>}
        </div>
      )}
      {(cita.confirmoCliente || cita.clienteNoAsistira || cita.serieId) && (
        <div className="flex flex-wrap gap-1.5">
          {cita.confirmoCliente && <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 rounded-full px-3 py-1 flex items-center gap-1"><CheckCircle2 size={13} /> El cliente confirmó{cita.confirmoPor === 'whatsapp' ? ' por WhatsApp' : ''}</span>}
          {cita.clienteNoAsistira && !cita.confirmoCliente && <span className="text-xs font-extrabold bg-rose-100 text-rose-800 rounded-full px-3 py-1 flex items-center gap-1"><XCircle size={13} /> El cliente avisó que no asistirá</span>}
          {cita.serieId && <span className="text-xs font-extrabold bg-indigo-100 text-indigo-800 rounded-full px-3 py-1 flex items-center gap-1"><Repeat size={13} /> Cita {cita.serieNumero} de {cita.serieTotal}</span>}
        </div>
      )}
      {cita.pago?.modo && cita.pago.modo !== 'establecimiento' && <RevisionPago cita={cita} onAviso={onAviso} onListo={onCerrar} />}
      {cita.pago?.modo === 'establecimiento' && <p className="text-xs font-bold text-slate-600 bg-slate-50 ring-1 ring-slate-200 rounded-2xl px-3 py-2">💵 El cliente paga en el establecimiento</p>}
      {anticipo && (
        <div className={`rounded-2xl px-3 py-2.5 ring-1 flex items-center gap-2 ${anticipo.estado === 'recibido' ? 'bg-emerald-50 ring-emerald-200 text-emerald-800' : 'bg-amber-50 ring-amber-200 text-amber-900'}`}>
          <Wallet size={16} className="shrink-0" />
          <p className="text-sm font-bold flex-1">Anticipo {pesos(anticipo.monto)} · {anticipo.estado === 'recibido' ? 'recibido' : 'pendiente de comprobante'}</p>
          {anticipo.estado !== 'recibido' && abierta && <button type="button" disabled={ocupado} onClick={() => actualizar({ anticipo: { ...anticipo, estado: 'recibido', recibidoEn: ahora() }, ...(est === 'pendiente' ? { estado: 'confirmada' } : {}) }, 'Anticipo recibido')} className="vk-presion text-xs font-extrabold bg-emerald-600 text-white rounded-full px-3 py-1.5 cursor-pointer">Recibido</button>}
        </div>
      )}
      {cita.notas && <p className="text-sm text-slate-700 bg-amber-50 ring-1 ring-amber-100 rounded-2xl px-3 py-2">📝 {cita.notas}</p>}
      {cita.motivoCancelacion && <p className="text-sm text-rose-700 bg-rose-50 rounded-2xl px-3 py-2">Motivo: {cita.motivoCancelacion}</p>}
        {paso === 'proxima' ? (
          <div className="vk-aparecer bg-indigo-50/70 ring-1 ring-indigo-200 rounded-2xl p-4 space-y-3">
            <p className="font-black text-indigo-900 flex items-center gap-2"><CalendarPlus size={17} /> ¿Le dejamos la próxima cita?</p>
            <p className="text-sm text-indigo-900/80">{historial.length ? `Suele volver cada ${cadaDias} días.` : 'Lo normal es volver en unas 3 semanas.'} Sugerencia: <b>{fechaLarga(proxima)}</b> a las {cita.hora} con {nombreB || 'el mismo profesional'}.</p>
            <div className="flex gap-2">
              <Boton variante="suave" onClick={onCerrar} className="flex-1">Ahora no</Boton>
              <Boton onClick={() => onNueva({ fecha: proxima, hora: horaDeCita(cita), barberoId: barberoDe(cita), clienteId: ficha.id, servicios: cita.servicios })} className="flex-[2]"><CalendarPlus size={15} /> Agendar próxima</Boton>
            </div>
          </div>
        ) : paso === 'finalizar' ? (
          <div className="vk-aparecer bg-emerald-50/70 ring-1 ring-emerald-200 rounded-2xl p-4 space-y-3">
            <p className="font-black text-emerald-900">Cobrar y finalizar</p>
            {(() => {
              const n = cantidadConTipos(cita, establecimiento?.servicios);
              return n ? <p className="text-[11px] font-bold text-emerald-800 bg-white/70 rounded-xl px-2.5 py-1.5">Se contará{n === 1 ? '' : 'n'} <b>{n} servicio{n === 1 ? '' : 's'}</b> en el día del establecimiento y del profesional.</p> : null;
            })()}
            <div className="grid grid-cols-2 gap-2">
              {METODOS_PAGO.map((m) => (
                <button key={m.id} type="button" onClick={() => setMetodo(m.id)} className={`vk-presion py-2 rounded-xl text-xs font-extrabold ring-1 cursor-pointer ${metodo === m.id ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-white text-slate-700 ring-slate-200'}`}>{m.texto}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Campo etiqueta="Valor cobrado"><input inputMode="numeric" value={precioFinal} onChange={(e) => setPrecioFinal(e.target.value.replace(/\D/g, ''))} className={claseInput} /></Campo>
              <Campo etiqueta="Propina"><input inputMode="numeric" value={propina} onChange={(e) => setPropina(e.target.value.replace(/\D/g, ''))} placeholder="0" className={claseInput} /></Campo>
            </div>
            <SelectorCortesias productos={insumos} valor={cortesias} onCambiar={setCortesias} />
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
            {abierta && est !== 'en_servicio' && !cita.llegoEn && <Boton variante="borde" onClick={() => actualizar({ llegoEn: ahora(), etapa: 'llego' }, 'Marcado: el cliente llegó')} disabled={ocupado}><DoorOpen size={15} className="text-sky-600" /> Llegó el cliente</Boton>}
            {abierta && est === 'pendiente' && cita.pago?.estado !== 'pendiente' && <Boton onClick={() => actualizar({ estado: 'confirmada' }, 'Cita confirmada')} disabled={ocupado}><Check size={16} /> Confirmar</Boton>}
            {abierta && !cita.confirmoCliente && <Boton variante="borde" onClick={() => actualizar({ confirmoCliente: true, confirmoClienteEn: ahora() }, 'Marcada: el cliente confirmó')} disabled={ocupado}><CheckCircle2 size={15} className="text-emerald-600" /> Cliente confirmó</Boton>}
            {!abierta && ficha && onNueva && est === 'finalizada' && <Boton variante="borde" onClick={() => setPaso('proxima')}><CalendarPlus size={15} /> Próxima cita</Boton>}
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
