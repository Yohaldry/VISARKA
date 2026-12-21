// Utilidades del bot de WhatsApp de VISARKA (WhatsApp Cloud API de Meta + Firebase Admin).
// Variables en Vercel:
//   WHATSAPP_TOKEN          → token permanente (usuario del sistema del Business Manager)
//   WHATSAPP_PHONE_ID       → Phone Number ID del número que envía
//   WHATSAPP_VERIFY_TOKEN   → texto inventado para validar el webhook en Meta
//   WHATSAPP_APP_SECRET     → clave secreta de la app (Configuración de la app → Básica), firma de webhooks
//   WHATSAPP_IDIOMA         → idioma de las plantillas (por defecto «es»)
//   FIREBASE_SERVICE_ACCOUNT → ya configurada para recuperar contraseña
// Los archivos de /api que empiezan con «_» no son rutas.

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, initializeFirestore } from 'firebase-admin/firestore';

export const SITIO = 'https://www.visarka.com';
const VERSION = process.env.WHATSAPP_API_VERSION || 'v25.0';

export const PLANTILLAS = {
  agendada: 'visarka_cita_agendada',
  nuevaNegocio: 'visarka_nueva_cita',
  finalizada: 'visarka_cita_finalizada',
  recordatorio: 'visarka_recordatorio_cita',
  noAsistira: 'visarka_cliente_no_asistira',
};

export const whatsappListo = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.FIREBASE_SERVICE_ACCOUNT);

// En Vercel la conexión gRPC de Firestore se queda colgada: se usa REST (preferRest).
let firestore;
export function db() {
  if (firestore) return firestore;
  const app = getApps()[0] || initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  try { firestore = initializeFirestore(app, { preferRest: true }); } catch { firestore = getFirestore(app); }
  return firestore;
}

// ---------- Países, teléfonos y horas ----------
const PAISES = {
  colombia: { indicativo: '57', zona: 'America/Bogota' },
  venezuela: { indicativo: '58', zona: 'America/Caracas' },
  mexico: { indicativo: '52', zona: 'America/Mexico_City' },
  'estados unidos': { indicativo: '1', zona: 'America/New_York' },
};
const ALIAS = { 'méxico': 'mexico', mx: 'mexico', usa: 'estados unidos', 'ee.uu.': 'estados unidos', 'united states': 'estados unidos', 'estados unidos (ee.uu.)': 'estados unidos' };
export function paisDe(nombre) {
  const n = String(nombre || '').trim().toLowerCase();
  return PAISES[ALIAS[n] || n] || PAISES.colombia;
}

// Número en formato internacional sin «+» (igual que numeroWhatsApp de la web).
export function numero(tel, pais) {
  let d = String(tel || '').replace(/\D/g, '');
  const { indicativo } = paisDe(pais);
  if (indicativo === '58' && d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = `${indicativo}${d}`;
  return d.length >= 11 && d.length <= 15 ? d : '';
}
// Para comparar números sin importar el indicativo.
export const mismoNumero = (a, b) => {
  const x = String(a || '').replace(/\D/g, '').slice(-10);
  return x.length === 10 && x === String(b || '').replace(/\D/g, '').slice(-10);
};

// «10:00 a. m.», «2:30 PM», «14:00» → minutos del día.
export function minutosDeHora(h) {
  const s = String(h || '').toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
  const m = s.match(/(\d{1,2}):(\d{2})\s*(a ?m|p ?m)?/);
  if (!m) return null;
  let hh = Number(m[1]); const mm = Number(m[2]);
  if (m[3]?.startsWith('p') && hh < 12) hh += 12;
  if (m[3]?.startsWith('a') && hh === 12) hh = 0;
  return hh * 60 + mm;
}
function desfase(t, zona) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
}
// Momento real (UTC) en que empieza la cita según la zona del país del negocio.
export function inicioCita(cita, pais) {
  const [y, mo, d] = String(cita?.fecha || cita?.fechaStr || '').slice(0, 10).split('-').map(Number);
  const min = minutosDeHora(cita?.hora || cita?.horaInicio);
  if (!y || !mo || !d || min === null) return null;
  const zona = paisDe(pais).zona;
  const local = Date.UTC(y, mo - 1, d, Math.floor(min / 60), min % 60);
  let t = local;
  for (let i = 0; i < 2; i++) t = local - desfase(t, zona);
  return new Date(t);
}
// Fecha de hoy (yyyy-mm-dd) en una zona.
export function hoyEn(zona, masDias = 0) {
  return new Date(Date.now() + masDias * 864e5).toLocaleDateString('en-CA', { timeZone: zona });
}

// ---------- Textos ----------
export const fechaBonita = (f) => {
  const [y, m, d] = String(f || '').slice(0, 10).split('-').map(Number);
  if (!y) return String(f || '');
  const t = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const serviciosDe = (c) => (Array.isArray(c?.servicios) ? c.servicios.map((s) => s?.nombre || s).filter(Boolean).join(', ') : c?.servicio || '') || 'Servicio';
export const nombreCliente = (c) => String(c?.clienteNombre || c?.nombreCliente || '').trim() || 'Cliente';
export const primerNombre = (n) => String(n || '').trim().split(' ')[0] || 'Hola';
export const totalDe = (c) => {
  const t = c?.precioTotal ?? c?.precio;
  if (t === undefined || t === null || t === '') return 'Por definir';
  return typeof t === 'number' ? `$${t.toLocaleString('es-CO')}` : String(t);
};
export const telefonoCliente = (c) => c?.clienteTelefono || c?.telefono || c?.telefonoCliente || '';
export const esDomicilio = (c) => Boolean(c?.esDomicilio || c?.origen === 'serviciosenlinea' || c?.solicitudId || c?.tipo === 'domicilio'
  || (!c?.establecimientoId && (c?.direccion || c?.direccionRegistrada || c?.tipoReserva === 'link_profesional')));

// Negocio dueño de la cita: establecimiento o profesional independiente.
export async function negocioDe(base, cita) {
  if (cita?.establecimientoId) {
    const s = await base.doc(`establecimientos/${cita.establecimientoId}`).get();
    if (s.exists) {
      const d = s.data() || {};
      return { tipo: 'establecimiento', nombre: d.nombre || cita.establecimientoNombre || 'el establecimiento', telefono: d.whatsapp || d.telefono || '', pais: d.pais || 'Colombia' };
    }
  }
  const id = cita?.profesionalId || cita?.barberoId;
  if (!id) return null;
  const s = await base.doc(`profesionales/${id}`).get();
  const d = s.exists ? s.data() || {} : {};
  const nombre = String(cita?.profesionalNombre || cita?.barberoName || cita?.barberoNombre || [d.nombre, d.apellido].filter(Boolean).join(' ') || 'tu profesional').trim();
  return { tipo: 'profesional', nombre, telefono: d.whatsapp || d.telefono || '', pais: d.pais || 'Colombia' };
}
// «en Barbería Lords» o «a domicilio con Kevin».
export const lugarCita = (cita, n) => (esDomicilio(cita) || n?.tipo === 'profesional' ? `a domicilio con ${n?.nombre || 'tu profesional'}` : `en ${n?.nombre || 'el establecimiento'}`);

// ---------- Envío ----------
// Meta no acepta parámetros vacíos, con saltos de línea ni más de 4 espacios seguidos.
const param = (t) => ({ type: 'text', text: String(t ?? '').replace(/[\n\r\t]+/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, 900) || '—' });

async function enviar(cuerpo) {
  const r = await fetch(`https://graph.facebook.com/${VERSION}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...cuerpo }),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('WhatsApp', r.status, datos?.error?.message || datos);
    throw new Error(datos?.error?.message || `WhatsApp ${r.status}`);
  }
  return datos;
}

export function enviarPlantilla(para, nombre, parametros = [], botones = []) {
  const components = [{ type: 'body', parameters: parametros.map(param) }];
  botones.forEach((payload, i) => components.push({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload }] }));
  return enviar({ to: para, type: 'template', template: { name: nombre, language: { code: process.env.WHATSAPP_IDIOMA || 'es' }, components } });
}

export const enviarTexto = (para, texto) => enviar({ to: para, type: 'text', text: { preview_url: true, body: String(texto).slice(0, 4000) } });
