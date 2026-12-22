// Correos de las citas: cada movimiento (nueva, confirmada, reprogramada, cancelada, finalizada)
// avisa al cliente y al negocio dueño de la cita (establecimiento o profesional independiente).
// Domicilio → «tu servicio a domicilio quedó agendado» con el profesional y la dirección del cliente.
// Establecimiento → el lugar, su dirección y un botón «Cómo llegar».
// Nunca lanza error ni frena la acción del usuario.

import { doc, getDoc, setDoc } from 'firebase/firestore';

const SITIO_CALIFICAR = 'https://www.visarka.com';
import { auth, db } from './firebase';
import { enviarCorreo } from './correos';

const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || '').trim());
const primerCorreo = (...l) => l.map((c) => String(c || '').trim()).find(esCorreo) || '';
const unir = (...l) => l.map((x) => String(x || '').trim()).filter(Boolean).join(', ');

const fechaBonita = (f) => {
  if (!f) return '';
  const [y, m, d] = String(f).slice(0, 10).split('-').map(Number);
  if (!y) return String(f);
  const t = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const serviciosDe = (c) => (Array.isArray(c?.servicios) ? c.servicios.map((s) => s?.nombre || s).filter(Boolean).join(', ') : c?.servicio || '');
const nombreCliente = (c) => String(c?.clienteNombre || c?.nombreCliente || '').trim();
const totalDe = (c) => {
  const t = c?.precioTotal ?? c?.precio;
  if (t === undefined || t === null || t === '') return '';
  return typeof t === 'number' ? `$${t.toLocaleString('es-CO')}` : String(t);
};

export const esCitaDomicilio = (c) => Boolean(
  c?.esDomicilio || c?.origen === 'serviciosenlinea' || c?.solicitudId || c?.tipo === 'domicilio'
  || (!c?.establecimientoId && (c?.direccion || c?.direccionRegistrada || c?.tipoReserva === 'link_profesional')),
);

const nombreProfesional = (c, p) => String(c?.profesionalNombre || c?.barberoName || c?.barberoNombre
  || [p?.nombre, p?.apellido].filter(Boolean).join(' ') || '').trim();

// Datos del negocio dueño de la cita. Se pueden pasar ya cargados para no leer de nuevo.
async function negocioDe(cita, dado) {
  try {
    const est = cita?.establecimientoId ? (dado ? { exists: () => true, data: () => dado } : await getDoc(doc(db, 'establecimientos', cita.establecimientoId))) : null;
    if (est?.exists()) {
      const d = est.data() || {};
      return {
        tipo: 'establecimiento', datos: d, nombre: d.nombre || cita.establecimientoNombre || 'el establecimiento',
        email: primerCorreo(d.email, d.correo), panel: '/panelestablecimientos',
        direccion: unir(d.direccion, d.barrio, d.ciudad),
        mapa: d.ubicacion?.lat && d.ubicacion?.lng
          ? `https://www.google.com/maps/search/?api=1&query=${d.ubicacion.lat},${d.ubicacion.lng}`
          : (d.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(unir(d.direccion, d.ciudad))}` : ''),
        telefono: d.whatsapp || d.telefono || '',
      };
    }
    const id = cita?.profesionalId || cita?.barberoId;
    if (!id) return null;
    const d = (dado && !cita?.establecimientoId ? dado : null) || (await getDoc(doc(db, 'profesionales', id))).data() || {};
    return {
      tipo: 'profesional', datos: d, nombre: nombreProfesional(cita, d) || 'tu profesional',
      email: primerCorreo(d.email, d.correo), panel: '/panelprofesionales', telefono: d.telefono || '',
    };
  } catch (e) {
    console.warn('Correo de cita: no se pudo leer el negocio', e);
    return null;
  }
}

const COLORES = { nueva: '#2563eb', pendiente: '#2563eb', confirmada: '#16a34a', reprogramada: '#ea580c', cancelada: '#dc2626', finalizada: '#7c3aed' };

function textoCliente(evento, dom, n, cita) {
  const prof = nombreProfesional(cita, n?.datos);
  if (dom) {
    return {
      nueva: ['Tu servicio a domicilio quedó agendado', `${prof || 'Tu profesional'} llegará a tu dirección el día y la hora acordados.`],
      confirmada: ['Tu servicio a domicilio está confirmado', `${prof || 'Tu profesional'} confirmó tu servicio. Ten lista tu dirección a la hora acordada.`],
      reprogramada: ['Tu servicio a domicilio cambió de fecha u hora', 'Revisa los nuevos datos de tu servicio.'],
      cancelada: ['Tu servicio a domicilio fue cancelado', 'Si quieres, puedes agendar otro servicio desde VISARKA.'],
      finalizada: ['¡Gracias por elegir VISARKA!', `Tu servicio con ${prof || 'tu profesional'} quedó finalizado. ¿Cómo te fue? Califícalo con estrellas y déjale un comentario desde este correo, sin iniciar sesión.`],
    }[evento];
  }
  return {
    pendiente: ['Recibimos tu reserva', `Tu reserva en ${n?.nombre || 'el establecimiento'} quedó registrada. Te avisaremos cuando revisen tu pago y la confirmen.`],
    nueva: ['Tu cita quedó agendada', `Te esperamos en ${n?.nombre || 'el establecimiento'}. Si no puedes asistir, avisa con tiempo.`],
    confirmada: ['Tu cita está confirmada', `Te esperamos en ${n?.nombre || 'el establecimiento'}. Si no puedes asistir, avisa con tiempo.`],
    reprogramada: ['Tu cita cambió de fecha u hora', 'Revisa los nuevos datos de tu cita.'],
    cancelada: ['Tu cita fue cancelada', 'Si quieres, puedes agendar una nueva hora desde VISARKA.'],
    finalizada: ['¡Gracias por tu visita!', `Tu cita en ${n?.nombre || 'el establecimiento'} quedó finalizada. Califica con estrellas el establecimiento y al profesional que te atendió, directo desde este correo y sin iniciar sesión.`],
  }[evento];
}

function textoNegocio(evento, dom, cita) {
  const cli = nombreCliente(cita) || 'un cliente';
  const que = dom ? 'servicio a domicilio' : 'cita';
  return {
    pendiente: [`Nueva reserva por aprobar: ${cli}`, 'Tienes una reserva con comprobante de pago por revisar', `${cli} reservó y envió su comprobante. Revísalo en tu agenda para confirmar la cita.`],
    nueva: [`${dom ? 'Nuevo domicilio' : 'Nueva cita'}: ${cli} · ${cita?.hora || ''}`, dom ? 'Tienes un nuevo servicio a domicilio' : 'Tienes una nueva cita', `${cli} agendó un${dom ? ' servicio a domicilio' : 'a cita'} contigo en VISARKA.`],
    confirmada: [`${dom ? 'Domicilio' : 'Cita'} confirmado: ${cli}`, `${dom ? 'Servicio a domicilio' : 'Cita'} confirmado`, `La ${que} de ${cli} quedó confirmada.`],
    reprogramada: [`${dom ? 'Domicilio' : 'Cita'} reprogramado: ${cli}`, 'Una cita cambió de fecha u hora', `La ${que} de ${cli} tiene nueva fecha u hora.`],
    cancelada: [`${dom ? 'Domicilio' : 'Cita'} cancelado: ${cli}`, `${dom ? 'Servicio a domicilio' : 'Cita'} cancelado`, 'El espacio quedó libre en tu agenda.'],
    finalizada: [`${dom ? 'Domicilio' : 'Cita'} finalizado: ${cli}`, `${dom ? 'Servicio a domicilio' : 'Cita'} finalizado`, `La ${que} de ${cli} quedó finalizada y registrada en tu panel.`],
  }[evento];
}

// Enlace firmado para calificar desde el correo sin iniciar sesión (lo da el servidor
// solo a quien finalizó la cita). Si no se puede, el botón lleva al panel del cliente.
// Enlace directo a la vista de calificar. Primero con una clave privada que guarda quien
// finalizó (no depende del servidor en ese momento); si no se puede, con la firma del servidor.
async function enlaceCalificar(citaId) {
  const usuario = auth.currentUser;
  if (!citaId || !usuario) return '';
  try {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const k = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const guardado = setDoc(doc(db, 'tokensCalificar', citaId), { token: k, creadoEn: new Date().toISOString() });
    await Promise.race([guardado, new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 6000))]);
    return `${SITIO_CALIFICAR}/calificar/${citaId}?k=${k}`;
  } catch (e) {
    console.warn('clave de calificación', e?.code || e?.message);
  }
  if (typeof fetch !== 'function') return '';
  for (let i = 0; i < 3; i += 1) {
    try {
      const r = await fetch('/api/calificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await usuario.getIdToken()}` },
        body: JSON.stringify({ accion: 'enlace', citaId }),
      });
      const d = r.ok ? await r.json() : null;
      if (typeof d?.url === 'string' && d.url.startsWith('https://')) return d.url;
      if (r.status === 403 || r.status === 400) return '';
    } catch { /* se reintenta */ }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  return '';
}

const direccionCliente = (c) => (c?.direccionRegistrada ? 'Tu dirección registrada'
  : unir(c?.direccion, c?.torreApto, c?.zona));

/**
 * Avisa al cliente y al negocio de un movimiento de la cita.
 * evento: 'nueva' | 'pendiente' | 'confirmada' | 'reprogramada' | 'cancelada' | 'finalizada'
 * opciones: { negocio (datos ya cargados), motivo, avisarCliente = true, avisarNegocio = true }
 */
export async function notificarCita(cita, evento, { negocio = null, motivo = '', avisarCliente = true, avisarNegocio = true } = {}) {
  try {
    if (!cita || cita.esBloqueo || cita.estado === 'bloqueado') return;
    const dom = esCitaDomicilio(cita);
    const n = await negocioDe(cita, negocio);
    const color = COLORES[evento] || '#2563eb';
    const fecha = fechaBonita(cita.fecha || cita.fechaStr);
    const prof = nombreProfesional(cita, n?.tipo === 'profesional' ? n.datos : null);
    const envios = [];

    const correoCliente = primerCorreo(cita.clienteEmail, cita.email, cita.correo);
    if (avisarCliente && correoCliente) {
      const [titulo, mensaje] = textoCliente(evento, dom, n, cita) || textoCliente('nueva', dom, n, cita);
      const detalles = dom
        ? [['Profesional', prof || n?.nombre], ['Fecha', fecha], ['Hora', cita.hora], ['Dirección', direccionCliente(cita).replace('Tu dirección registrada', 'Tu dirección registrada en VISARKA')], ['Servicios', serviciosDe(cita)], ['Total', totalDe(cita)], ['Teléfono del profesional', n?.telefono]]
        : [['Lugar', n?.nombre], ['Dirección', n?.direccion], ['Profesional', prof], ['Fecha', fecha], ['Hora', cita.hora], ['Servicios', serviciosDe(cita)], ['Total', totalDe(cita)], ['WhatsApp', n?.telefono]];
      const terminada = evento === 'cancelada' || evento === 'finalizada';
      const urlCalificar = evento === 'finalizada' ? await enlaceCalificar(cita.id) : '';
      envios.push(enviarCorreo({
        para: correoCliente, nombre: nombreCliente(cita), color,
        etiqueta: dom ? 'Servicio a domicilio' : 'Tu cita',
        asunto: dom ? `${titulo}${prof ? ` · ${prof}` : ''}` : `${titulo}${n?.nombre ? ` · ${n.nombre}` : ''}`,
        titulo,
        mensaje: evento === 'cancelada' && motivo ? `${mensaje} Motivo: ${motivo}.` : mensaje,
        detalles: terminada ? detalles.filter(([k]) => !['Teléfono del profesional', 'WhatsApp'].includes(k)) : detalles,
        estrellasUrl: urlCalificar,
        boton: !dom && !terminada && n?.mapa ? { texto: 'Cómo llegar', url: n.mapa } : (urlCalificar ? { texto: '⭐ Calificar ahora', url: urlCalificar } : { texto: evento === 'finalizada' ? 'Calificar' : 'Ver mis citas', url: '/cliente' }),
      }));
    }

    if (avisarNegocio && n?.email && n.email.toLowerCase() !== correoCliente.toLowerCase()) {
      const [asunto, titulo, mensaje] = textoNegocio(evento, dom, cita) || textoNegocio('nueva', dom, cita);
      envios.push(enviarCorreo({
        para: n.email, nombre: n.nombre, color, etiqueta: dom ? 'Domicilios' : 'Agenda',
        asunto, titulo, mensaje: evento === 'cancelada' && motivo ? `${mensaje} Motivo: ${motivo}.` : mensaje,
        detalles: [
          ['Cliente', nombreCliente(cita)], ['Teléfono', cita.clienteTelefono || cita.telefono],
          ...(n.tipo === 'establecimiento' ? [['Profesional', prof]] : []),
          ['Fecha', fecha], ['Hora', cita.hora],
          ...(dom ? [['Dirección', cita.direccionRegistrada ? 'Dirección registrada del cliente (mírala en tu agenda)' : unir(cita.direccion, cita.torreApto, cita.zona)]] : []),
          ['Servicios', serviciosDe(cita)], ['Total', totalDe(cita)],
        ],
        boton: { texto: 'Ver mi agenda', url: n.panel },
      }));
    }
    await Promise.allSettled(envios);
  } catch (e) {
    console.warn('Correo de cita no enviado', e);
  }
}

// WhatsApp (bot de VISARKA): el servidor lee la cita real y decide qué mensajes enviar.
const EVENTOS_WHATSAPP = ['nueva', 'pendiente', 'confirmada', 'finalizada'];
export function avisarWhatsApp(citaId, evento) {
  if (!citaId || !EVENTOS_WHATSAPP.includes(evento) || typeof fetch !== 'function') return;
  fetch('/api/notificar', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ citaId, evento }), keepalive: true,
  }).catch(() => { /* WhatsApp es un extra: si falla, la cita sigue igual */ });
}

// Sin esperar: para llamar justo después de guardar.
export const avisarCita = (cita, evento, opciones) => {
  notificarCita(cita, evento, opciones);
  if (!cita?.esBloqueo) avisarWhatsApp(cita?.id, evento);
};

// Evento de correo según el cambio de estado guardado.
export const eventoDeEstado = (antes, cambios = {}) => {
  const e = cambios.estado;
  if (cambios.etapa === 'finalizada' || e === 'finalizada' || e === 'completada') return antes?.estado === 'finalizada' ? '' : 'finalizada';
  if (e === 'cancelada' && antes?.estado !== 'cancelada') return 'cancelada';
  if (e === 'confirmada' && antes?.estado !== 'confirmada') return 'confirmada';
  if ((cambios.fecha && cambios.fecha !== antes?.fecha) || (cambios.hora && cambios.hora !== antes?.hora)) return 'reprogramada';
  return '';
};

// Lista de espera: correo al negocio (nuevo cliente esperando) y, si dejó correo, confirmación al cliente.
const HORA_TXT = (h) => { const [a, b] = String(h).split(':').map(Number); return `${((a + 11) % 12) + 1}${b ? `:${String(b).padStart(2, '0')}` : ''} ${a >= 12 ? 'p. m.' : 'a. m.'}`; };
const FRANJA_TXT = { manana: 'Mañana', tarde: 'Tarde', noche: 'Noche', cualquiera: 'Cualquier hora' };
export async function avisarEspera(entrada) {
  try {
    const n = await negocioDe({ establecimientoId: entrada.establecimientoId || '', profesionalId: entrada.profesionalId || '' });
    const franjas = (entrada.franjas || []).filter((f) => f !== 'cualquiera').map((f) => FRANJA_TXT[f] || f).join(', ');
    const horas = (entrada.horas || []).map(HORA_TXT).join(', ');
    const detalles = [
      ['Cliente', entrada.clienteNombre], ['Celular', entrada.telefono], ['Correo', entrada.email],
      ['Día', entrada.fecha ? fechaBonita(entrada.fecha) : 'Cualquier día'], ['Momento', franjas], ['Horas que le sirven', horas], ['Notas', entrada.servicio],
    ];
    const tareas = [];
    if (n?.email) {
      tareas.push(enviarCorreo({
        para: n.email, nombre: n.nombre, etiqueta: 'Lista de espera', color: '#ea580c',
        asunto: `${entrada.clienteNombre} se anotó en tu lista de espera`, titulo: 'Nuevo cliente en tu lista de espera',
        mensaje: 'No encontró una hora que le sirviera. Llámalo para acordar una hora y asígnasela desde tu lista de espera en la agenda.',
        detalles, boton: { texto: 'Ver mi lista de espera', url: `${SITIO_CALIFICAR}${n.panel}` },
      }));
    }
    if (esCorreo(entrada.email)) {
      tareas.push(enviarCorreo({
        para: entrada.email, nombre: entrada.clienteNombre, etiqueta: 'Lista de espera', color: '#ea580c',
        asunto: `Estás en la lista de espera de ${n?.nombre || 'VISARKA'}`, titulo: 'Quedaste en la lista de espera',
        mensaje: `${n?.nombre || 'El negocio'} ya sabe qué horas te sirven. Te contactará para acordar tu cita.`,
        detalles: detalles.filter(([k]) => ['Día', 'Momento', 'Horas que le sirven'].includes(k)),
      }));
    }
    await Promise.allSettled(tareas);
  } catch (e) {
    console.warn('Correo de lista de espera', e);
  }
}
