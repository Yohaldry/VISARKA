// Correos de notificación de VISARKA (EmailJS).
// Una sola plantilla general en EmailJS («VISARKA · Notificación») recibe el asunto, el título,
// el saludo, el mensaje, una tabla de detalles y un botón. Cada aviso arma su propio contenido aquí.
// Los envíos van en segundo plano: si un correo falla, la acción del usuario no se bloquea.

import { LOGO_VISARKA } from '../clientes/cuentaCliente';

const SERVICIO = 'service_3othf3p';
const CLAVE_PUBLICA = 'KkSIkwz5CJUR3QLzw';
// ID de la plantilla general en EmailJS (Email Templates → la plantilla → Settings → Template ID).
export const PLANTILLA_GENERAL = 'template_lhfg6m8';
const SITIO = 'https://visarka.com';

const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || '').trim());
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0] || '';

// Tabla de detalles (Fecha, Hora, Servicios…) ya escapada, para {{{detalles_html}}} en la plantilla.
function tablaDetalles(detalles = []) {
  const filas = detalles.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!filas.length) return '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:18px 0 4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px">${
    filas.map(([k, v], i) => `<tr><td style="padding:10px 16px;font:600 13px Arial,sans-serif;color:#64748b;${i ? 'border-top:1px solid #e2e8f0;' : ''}width:38%">${esc(k)}</td><td style="padding:10px 16px;font:700 14px Arial,sans-serif;color:#0f172a;${i ? 'border-top:1px solid #e2e8f0;' : ''}">${esc(v)}</td></tr>`).join('')
  }</table>`;
}

// Cinco estrellas con enlace: cada una abre la página de calificar con esa nota elegida.
function filaEstrellas(url) {
  if (!/^https:\/\//.test(String(url || ''))) return '';
  const u = esc(url);
  const estrellas = [1, 2, 3, 4, 5].map((n) => `<a href="${u}&amp;e=${n}" style="text-decoration:none;font-size:34px;line-height:40px;color:#f59e0b;padding:0 3px" title="${n} estrella${n > 1 ? 's' : ''}">&#9733;</a>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 4px;background:#fffbeb;border:1px solid #fde68a;border-radius:14px"><tr><td align="center" style="padding:14px 10px 4px;font:800 14px Arial,sans-serif;color:#92400e">Toca las estrellas para calificar</td></tr><tr><td align="center" style="padding:0 10px 12px">${estrellas}</td></tr></table>`;
}

// Envío base. Nunca lanza error.
export async function enviarCorreo({ para, nombre = '', asunto, titulo, mensaje, detalles = [], boton = null, etiqueta = 'Notificación', color = '#2563eb', estrellasUrl = '' }) {
  if (!esCorreo(para) || !asunto) return false;
  try {
    const { default: emailjs } = await import('@emailjs/browser');
    await emailjs.send(SERVICIO, PLANTILLA_GENERAL, {
      to_email: String(para).trim(),
      to_name: primerNombre(nombre) || 'Hola',
      asunto,
      etiqueta,
      color,
      titulo: titulo || asunto,
      mensaje,
      detalles_html: tablaDetalles(detalles) + filaEstrellas(estrellasUrl),
      boton_texto: boton?.texto || '',
      boton_url: boton?.url ? (boton.url.startsWith('http') ? boton.url : `${SITIO}${boton.url}`) : '',
      boton_display: boton?.texto ? 'inline-block' : 'none',
      logo_url: LOGO_VISARKA,
      sitio_url: SITIO,
      anio: String(new Date().getFullYear()),
    }, CLAVE_PUBLICA);
    return true;
  } catch (e) {
    console.warn('Correo no enviado:', asunto, e?.text || e);
    return false;
  }
}
// Sin esperar: para usar justo después de guardar algo.
export const correo = (datos) => { enviarCorreo(datos); };

// ——— Ayudas de formato ———
const fechaBonita = (f) => {
  if (!f) return '';
  const [y, m, d] = String(f).slice(0, 10).split('-').map(Number);
  if (!y) return String(f);
  const t = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const serviciosDe = (c) => (Array.isArray(c?.servicios) ? c.servicios.map((s) => s?.nombre || s).filter(Boolean).join(', ') : c?.servicio || '');
const nombreCliente = (c) => [c?.clienteNombre, c?.clienteApellido].filter(Boolean).join(' ');
const lugarCita = (c, negocio) => negocio || c?.establecimientoNombre || c?.barberoNombre || '';

// ——— 1. Bienvenida ———
const BIENVENIDAS = {
  cliente: ['Tu cuenta de cliente está lista', 'Ya puedes reservar en establecimientos y con profesionales cerca de ti, pedir servicios a domicilio y ver tus citas en un solo lugar.', 'Reservar ahora', '/cliente'],
  barbero: ['Tu panel de profesional está listo', 'Registra tus servicios, lleva tus finanzas, comparte tu link de reservas y recibe clientes a domicilio desde VISARKA.', 'Abrir mi panel', '/panelprofesionales'],
  establecimiento: ['Tu establecimiento ya está en VISARKA', 'Configura tus servicios, tu equipo y tus métodos de pago, y comparte tu link y tu QR para que tus clientes reserven 24/7.', 'Abrir mi panel', '/panelestablecimientos'],
};
export function correoBienvenida({ email, nombre, rol = 'cliente', negocio = '' }) {
  const [titulo, mensaje, texto, url] = BIENVENIDAS[rol] || BIENVENIDAS.cliente;
  correo({ para: email, nombre, asunto: `¡Bienvenido a VISARKA${negocio ? `, ${negocio}` : ''}!`, etiqueta: 'Bienvenida', titulo, mensaje, boton: { texto, url }, color: '#7c3aed' });
}

// ——— 2. Citas ———
// tipo: 'confirmada' | 'cancelada' | 'reprogramada' | 'nueva'
const TEXTO_CITA = {
  confirmada: ['Tu cita está confirmada', 'Te esperamos. Si no puedes asistir, avísale al establecimiento con tiempo.', '#16a34a'],
  cancelada: ['Tu cita fue cancelada', 'Si quieres, puedes agendar una nueva hora desde VISARKA.', '#dc2626'],
  reprogramada: ['Tu cita cambió de fecha u hora', 'Revisa los nuevos datos de tu cita.', '#ea580c'],
  nueva: ['Recibimos tu reserva', 'Tu reserva quedó registrada. Te avisaremos cualquier cambio.', '#2563eb'],
};
export function correoCitaCliente(cita, tipo, { negocio = '', motivo = '' } = {}) {
  const [titulo, mensaje, color] = TEXTO_CITA[tipo] || TEXTO_CITA.nueva;
  const lugar = lugarCita(cita, negocio);
  correo({
    para: cita?.clienteEmail || cita?.correo, nombre: cita?.clienteNombre, color, etiqueta: 'Tu cita',
    asunto: `${titulo}${lugar ? ` · ${lugar}` : ''}`, titulo,
    mensaje: tipo === 'cancelada' && motivo ? `${mensaje} Motivo: ${motivo}.` : mensaje,
    detalles: [['Lugar', lugar], ['Fecha', fechaBonita(cita?.fecha || cita?.fechaStr)], ['Hora', cita?.hora], ['Servicios', serviciosDe(cita)]],
    boton: { texto: 'Ver mis citas', url: '/cliente' },
  });
}
// Aviso al negocio (establecimiento o profesional) de una cita nueva o cancelada por el cliente.
export function correoCitaNegocio(cita, tipo, { email, nombre, panel = '/panelestablecimientos' }) {
  const nueva = tipo !== 'cancelada';
  correo({
    para: email, nombre, color: nueva ? '#2563eb' : '#dc2626', etiqueta: 'Agenda',
    asunto: nueva ? `Nueva cita: ${nombreCliente(cita) || 'cliente'} · ${cita?.hora || ''}` : `Cita cancelada: ${nombreCliente(cita) || 'cliente'}`,
    titulo: nueva ? 'Tienes una nueva cita' : 'Una cita fue cancelada',
    mensaje: nueva ? 'Un cliente reservó desde tu link de VISARKA.' : 'El espacio quedó libre en tu agenda.',
    detalles: [['Cliente', nombreCliente(cita)], ['Teléfono', cita?.clienteTelefono], ['Fecha', fechaBonita(cita?.fecha || cita?.fechaStr)], ['Hora', cita?.hora], ['Servicios', serviciosDe(cita)]],
    boton: { texto: 'Ver mi agenda', url: panel },
  });
}

// ——— 3. Comprobante del anticipo ———
export function correoPagoCita(cita, aprobado, { negocio = '', motivo = '' } = {}) {
  const lugar = lugarCita(cita, negocio);
  correo({
    para: cita?.clienteEmail || cita?.correo, nombre: cita?.clienteNombre, etiqueta: 'Pago de tu cita',
    color: aprobado ? '#16a34a' : '#dc2626',
    asunto: aprobado ? `Pago aprobado · tu cita está confirmada${lugar ? ` en ${lugar}` : ''}` : 'Tu comprobante de pago no fue aprobado',
    titulo: aprobado ? 'Recibimos tu pago' : 'No pudimos aprobar tu pago',
    mensaje: aprobado ? 'El establecimiento revisó tu comprobante y tu cita quedó confirmada.'
      : `El establecimiento revisó tu comprobante y no lo pudo aprobar${motivo ? `: ${motivo}` : ''}. La reserva se canceló; puedes agendar de nuevo cuando quieras.`,
    detalles: [['Lugar', lugar], ['Fecha', fechaBonita(cita?.fecha || cita?.fechaStr)], ['Hora', cita?.hora], ['Servicios', serviciosDe(cita)]],
    boton: { texto: aprobado ? 'Ver mis citas' : 'Agendar de nuevo', url: '/cliente' },
  });
}

// ——— 4. Pedidos de la tienda del link ———
export function correoPedidoNegocio(pedido, { email, nombre }) {
  correo({
    para: email, nombre, etiqueta: 'Ventas', color: '#9333ea',
    asunto: `Nuevo pedido de ${pedido?.cliente?.nombre || 'un cliente'}`,
    titulo: 'Tienes un pedido nuevo',
    mensaje: 'Un cliente pidió productos desde tu link de reservas y envió el comprobante. Revísalo en Existencia → Ventas para aprobarlo o cancelarlo.',
    detalles: [['Cliente', pedido?.cliente?.nombre], ['Teléfono', pedido?.cliente?.telefono], ['Productos', (pedido?.items || []).map((i) => `${i.cantidad || 1}× ${i.nombre}`).join(', ')], ['Pago', pedido?.metodo]],
    boton: { texto: 'Ver ventas', url: '/panelestablecimientos' },
  });
}

// ——— 5. Membresía ———
export function correoMembresia({ email, nombre, plan = 'Pro', vence = null, aprobada = true, motivo = '', panel = '/panelestablecimientos' }) {
  correo({
    para: email, nombre, etiqueta: 'Membresía', color: aprobada ? '#ca8a04' : '#dc2626',
    asunto: aprobada ? `¡Tu membresía ${plan} está activa!` : 'Tu pago de membresía no fue aprobado',
    titulo: aprobada ? `Ya eres ${plan}` : 'No pudimos aprobar tu pago',
    mensaje: aprobada ? 'Revisamos tu pago y activamos tu membresía. Ya tienes todas sus funciones disponibles en tu panel.'
      : `Revisamos tu comprobante y no lo pudimos aprobar${motivo ? `: ${motivo}` : ''}. Puedes enviarlo de nuevo desde tu panel.`,
    detalles: aprobada ? [['Plan', plan], ['Vence', vence ? new Date(vence).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '']] : [],
    boton: { texto: 'Abrir mi panel', url: panel },
  });
}

// ——— 6. Referidos ———
export function correoRetiro({ email, nombre, monto, pagado = false, metodo = '' }) {
  correo({
    para: email, nombre, etiqueta: 'Referidos', color: pagado ? '#16a34a' : '#2563eb',
    asunto: pagado ? 'Te pagamos tus ganancias de referidos' : 'Recibimos tu solicitud de retiro',
    titulo: pagado ? '¡Pago enviado!' : 'Solicitud de retiro recibida',
    mensaje: pagado ? 'Ya enviamos el pago de tus ganancias. Puedes ver el comprobante en tu billetera de referidos.'
      : 'Revisaremos tu solicitud y te avisaremos cuando hagamos el pago.',
    detalles: [['Monto', monto], ['Método', metodo]],
    boton: { texto: 'Ver mi billetera', url: '/panelprofesionales' },
  });
}

// ——— 7. Vinculación ———
export function correoVinculacion({ email, nombre, negocio, vinculado = true, panel = '/panelprofesionales' }) {
  correo({
    para: email, nombre, etiqueta: 'Equipo', color: vinculado ? '#0891b2' : '#475569',
    asunto: vinculado ? `Ahora eres parte de ${negocio || 'un establecimiento'}` : `Ya no estás vinculado a ${negocio || 'el establecimiento'}`,
    titulo: vinculado ? 'Te vinculaste a un establecimiento' : 'Desvinculación realizada',
    mensaje: vinculado ? 'Tus servicios y citas en ese establecimiento se registran desde ahora en tu panel.'
      : 'Tus números hasta hoy quedan guardados. Desde ahora sigues con tus finanzas propias y puedes vincularte a otro establecimiento.',
    detalles: [['Establecimiento', negocio]],
    boton: { texto: 'Abrir mi panel', url: panel },
  });
}

// Invitación del establecimiento al profesional (queda pendiente hasta que la acepte).
export function correoInvitacionVinculo({ email, nombre, negocio, comision }) {
  correo({
    para: email, nombre, etiqueta: 'Equipo', color: '#0891b2',
    asunto: `${negocio || 'Un establecimiento'} te invitó a su equipo en VISARKA`,
    titulo: 'Tienes una invitación a un equipo',
    mensaje: 'Entra a tu panel de profesional para aceptarla o rechazarla. Cuando la aceptes, tus servicios en ese establecimiento se registran en tu panel.',
    detalles: [['Establecimiento', negocio], ['Comisión', comision ? `${comision}%` : '']],
    boton: { texto: 'Ver invitación', url: '/panelprofesionales' },
  });
}
// Aviso al establecimiento: el profesional aceptó o rechazó la invitación.
export function correoRespuestaVinculo({ email, negocio, profesional, aceptado = true }) {
  correo({
    para: email, nombre: negocio, etiqueta: 'Equipo', color: aceptado ? '#16a34a' : '#475569',
    asunto: aceptado ? `${profesional || 'Un profesional'} ya es parte de tu equipo` : `${profesional || 'El profesional'} no aceptó tu invitación`,
    titulo: aceptado ? 'Nuevo profesional en tu equipo' : 'Invitación rechazada',
    mensaje: aceptado ? 'Aceptó tu invitación. Desde ahora sus servicios y citas en tu establecimiento se registran en tu panel.'
      : 'Puedes invitar a otro profesional desde la sección Equipo de tu panel.',
    detalles: [['Profesional', profesional]],
    boton: { texto: 'Ver mi equipo', url: '/panelestablecimientos' },
  });
}

// ——— 8. Postulaciones ———
export function correoPostulacion({ email, nombre, candidato, vacante = '', telefono = '' }) {
  correo({
    para: email, nombre, etiqueta: 'Vacantes', color: '#db2777',
    asunto: `Nueva postulación${vacante ? ` a ${vacante}` : ''}: ${candidato || 'un profesional'}`,
    titulo: 'Un profesional se postuló',
    mensaje: 'Revisa su perfil, sus certificados y su experiencia en tu panel.',
    detalles: [['Profesional', candidato], ['Vacante', vacante], ['Teléfono', telefono]],
    boton: { texto: 'Ver postulaciones', url: '/panelestablecimientos' },
  });
}
