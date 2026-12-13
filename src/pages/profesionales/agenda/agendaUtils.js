import { fmtDinero } from '../../../components/ubicacion/moneda';
// Utilidades de la agenda del profesional (domicilios, citas y disponibilidad).

export const HORAS = ['06:00 AM', '07:00 AM', '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM', '07:00 PM', '08:00 PM', '09:00 PM', '10:00 PM', '11:00 PM'];

export const ZONAS_BOGOTA_MAPA = [
  { claves: ['usaquen', 'cedritos', 'santa barbara', 'tobarin', 'contador'], coords: { lat: 4.695, lon: -74.031 }, pin: { top: '24%', left: '65%' } },
  { claves: ['chapinero alto', 'chapinero', 'quinta camacho', 'la cabrera', 'rosales'], coords: { lat: 4.652, lon: -74.058 }, pin: { top: '36%', left: '57%' } },
  { claves: ['teusaquillo', 'palermo', 'soledad', 'galerias', 'esmeralda'], coords: { lat: 4.638, lon: -74.084 }, pin: { top: '54%', left: '44%' } },
  { claves: ['suba', 'niza', 'colina campestre', 'mazuren'], coords: { lat: 4.742, lon: -74.078 }, pin: { top: '18%', left: '46%' } },
  { claves: ['engativa', 'alamos', 'normandia', 'boyaca'], coords: { lat: 4.698, lon: -74.118 }, pin: { top: '32%', left: '31%' } },
  { claves: ['fontibon', 'modelia', 'hayuelos', 'salitre'], coords: { lat: 4.672, lon: -74.132 }, pin: { top: '46%', left: '28%' } },
  { claves: ['kennedy', 'tintal', 'castilla', 'americas'], coords: { lat: 4.628, lon: -74.152 }, pin: { top: '66%', left: '24%' } },
  { claves: ['barrios unidos', '7 de agosto', 'polo'], coords: { lat: 4.674, lon: -74.076 }, pin: { top: '38%', left: '48%' } },
  { claves: ['santa fe', 'centro', 'candelaria', 'macarena'], coords: { lat: 4.609, lon: -74.072 }, pin: { top: '62%', left: '53%' } },
  { claves: ['rafael uribe', 'quiroga', 'restrepo', 'antonio narino'], coords: { lat: 4.582, lon: -74.098 }, pin: { top: '76%', left: '42%' } },
];

export const norm = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export const parsePrecioNumero = (val) => {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (!val) return null;
  const digits = String(val).replace(/[^\d]/g, '');
  if (!digits) return null;
  const num = Number(digits);
  return Number.isNaN(num) ? null : num;
};

export const formatearCOP = (n) => fmtDinero(n);

export const ubicarSolicitudEnMapa = (sol) => {
  if (typeof sol?.lat === 'number' && typeof sol?.lon === 'number') {
    const topPct = Math.min(82, Math.max(18, Number((50 - (sol.lat - 4.665) * 420).toFixed(1))));
    const leftPct = Math.min(82, Math.max(18, Number((50 + (sol.lon + 74.08) * 420).toFixed(1))));
    return { coords: { lat: sol.lat, lon: sol.lon }, pin: { top: `${topPct}%`, left: `${leftPct}%` } };
  }
  const textoDir = norm(`${sol?.direccion || ''} ${sol?.zona || ''}`);
  const match = ZONAS_BOGOTA_MAPA.find(z => z.claves.some(k => textoDir.includes(k)));
  if (match) return { coords: match.coords, pin: match.pin };
  const hash = Array.from(textoDir || sol?.id || 'sol').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const offsetLat = (((hash % 17) - 8) * 0.004);
  const offsetLon = ((((hash >> 3) % 17) - 8) * 0.005);
  const lat = Number((4.665 + offsetLat).toFixed(5));
  const lon = Number((-74.08 + offsetLon).toFixed(5));
  return {
    coords: { lat, lon },
    pin: { top: `${50 - offsetLat * 420}%`, left: `${50 + offsetLon * 420}%` }
  };
};

export const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Deja cada servicio con nombre, precio numérico y precio en texto.
export const normalizarServicios = (lista = []) => lista.map(s => {
  const precioNum = parsePrecioNumero(s.precioNum ?? s.precio ?? s.precioFormatted) ?? 35000;
  const precioTexto =
    (typeof s.precioFormatted === 'string' && s.precioFormatted.trim()) ||
    (typeof s.precio === 'string' && s.precio.trim()) ||
    formatearCOP(precioNum);
  return { nombre: s.nombre || s.name || 'Servicio', precioNum, precio: precioTexto };
});

// "03:00 PM", "3:30 pm", "15:00" o "3:00 p. m." -> minutos desde medianoche (para ordenar).
export const horaAMinutos = (hora = '') => {
  const t = String(hora).toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  const m = t.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a m|p m)?/);
  if (!m) return 24 * 60;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const sufijo = (m[3] || '').replace(' ', '');
  if (sufijo === 'pm' && h < 12) h += 12;
  if (sufijo === 'am' && h === 12) h = 0;
  return h * 60 + min;
};

// Fecha de creación de una solicitud (Timestamp de Firestore, ISO o milisegundos).
export const fechaDeCreacion = (valor) => {
  if (!valor) return null;
  if (typeof valor.toDate === 'function') return valor.toDate();
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const tiempoTranscurrido = (valor, ahora = Date.now()) => {
  const d = fechaDeCreacion(valor);
  if (!d) return '';
  const min = Math.max(0, Math.floor((ahora - d.getTime()) / 60000));
  if (min < 1) return 'Ahora';
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.floor(h / 24)} d`;
};

// Teléfono colombiano listo para wa.me (agrega 57 a celulares de 10 dígitos).
const telefonoInternacional = (tel = '') => {
  const digitos = String(tel).replace(/\D/g, '');
  if (digitos.length === 10 && digitos.startsWith('3')) return `57${digitos}`;
  return digitos;
};

export const enlaceLlamada = (tel) => (tel ? `tel:${String(tel).replace(/[^\d+]/g, '')}` : null);

export const enlaceWhatsApp = (tel, mensaje = '') => {
  const numero = telefonoInternacional(tel);
  if (!numero) return null;
  return `https://wa.me/${numero}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
};

const destinoTexto = (direccion, zona) => [direccion, zona, 'Bogotá'].filter(Boolean).join(', ');

export const enlaceGoogleMaps = (direccion, zona) =>
  (direccion || zona) ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destinoTexto(direccion, zona))}` : null;

export const enlaceWaze = (direccion, zona) =>
  (direccion || zona) ? `https://waze.com/ul?q=${encodeURIComponent(destinoTexto(direccion, zona))}&navigate=yes` : null;

// Etapas de un servicio a domicilio. Se guardan en el campo `etapa` de la cita;
// el campo `estado` no cambia hasta finalizar, así el resto de la app no se ve afectado.
export const ETAPAS = [
  { id: 'aceptada', corto: 'Aceptado', accion: 'Voy en camino', descripcion: 'Servicio aceptado' },
  { id: 'en_camino', corto: 'En camino', accion: 'Llegué al domicilio', descripcion: 'Vas en camino' },
  { id: 'llegue', corto: 'Llegué', accion: 'Iniciar servicio', descripcion: 'Estás en el domicilio' },
  { id: 'en_servicio', corto: 'En servicio', accion: 'Finalizar servicio', descripcion: 'Servicio en curso' },
];

export const indiceEtapa = (cita) => {
  const i = ETAPAS.findIndex(e => e.id === cita?.etapa);
  return i === -1 ? 0 : i;
};

export const estadoDe = (c) => String(c?.estado || 'pendiente').toLowerCase().trim();
export const esFinalizada = (c) => ['finalizada', 'finalizado'].includes(estadoDe(c));
export const esCancelada = (c) => ['cancelada', 'cancelado'].includes(estadoDe(c));
export const esBloqueo = (c) => estadoDe(c) === 'bloqueado';
export const esDomicilio = (c) => Boolean(c?.direccion) || c?.origen === 'serviciosenlinea';

export const nombreCliente = (c) => c?.nombreCliente || c?.clienteNombre || 'Cliente';
export const telefonoCliente = (c) => c?.telefono || c?.clienteTelefono || '';

export const totalDeCita = (c) => {
  const directo = parsePrecioNumero(c?.precioTotal);
  if (directo) return directo;
  if (Array.isArray(c?.servicios)) {
    return c.servicios.reduce((acc, s) => acc + (typeof s === 'object' ? (parsePrecioNumero(s.precioNum ?? s.precio) || 0) : 0), 0);
  }
  return 0;
};

export const textoServicios = (c) => {
  if (!Array.isArray(c?.servicios) || !c.servicios.length) return 'Servicio';
  return c.servicios.map(s => (typeof s === 'object' ? (s.nombre || s.name || 'Servicio') : String(s))).join(', ');
};
