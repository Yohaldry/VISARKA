// Utilidades de VISARKA Mensajería Express: estados, tarifas, distancias, zonas,
// imágenes y reconocimiento del administrador.

import { numeroWhatsApp } from '../components/ubicacion/moneda';
export const MARCA = 'VISARKA Mensajería Express';

// El administrador del panel se reconoce por la huella SHA-256 de su correo (así el correo
// no queda escrito en el código público). firestore.rules usa la misma huella.
const HUELLAS_ADMIN = ['858faed40e7fea13dff88e10372d9c6a14a9729751285278cd6cdfa2c9c4bc17'];

export async function huellaCorreo(email = '') {
  const datos = new TextEncoder().encode(String(email).trim().toLowerCase());
  const h = await crypto.subtle.digest('SHA-256', datos);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function esCorreoAdminMx(email) {
  if (!email) return false;
  try { return HUELLAS_ADMIN.includes(await huellaCorreo(email)); } catch { return false; }
}

// ───────── Estados del pedido ─────────
export const ESTADOS = {
  pendiente: { txt: 'Por aprobar', corto: 'Revisión', color: 'bg-amber-100 text-amber-800 ring-amber-200', punto: 'bg-amber-500' },
  buscando: { txt: 'Buscando domiciliario', corto: 'Buscando', color: 'bg-sky-100 text-sky-800 ring-sky-200', punto: 'bg-sky-500' },
  asignado: { txt: 'Domiciliario asignado', corto: 'Asignado', color: 'bg-violet-100 text-violet-800 ring-violet-200', punto: 'bg-violet-500' },
  en_tienda: { txt: 'Domiciliario en la tienda', corto: 'En tienda', color: 'bg-indigo-100 text-indigo-800 ring-indigo-200', punto: 'bg-indigo-500' },
  recogido: { txt: 'En camino al cliente', corto: 'En ruta', color: 'bg-orange-100 text-orange-800 ring-orange-200', punto: 'bg-orange-500' },
  entregado: { txt: 'Entregado', corto: 'Entregado', color: 'bg-emerald-100 text-emerald-800 ring-emerald-200', punto: 'bg-emerald-500' },
  rechazado: { txt: 'Rechazado', corto: 'Rechazado', color: 'bg-rose-100 text-rose-800 ring-rose-200', punto: 'bg-rose-500' },
  cancelado: { txt: 'Cancelado', corto: 'Cancelado', color: 'bg-slate-100 text-slate-600 ring-slate-200', punto: 'bg-slate-400' },
};
export const ACTIVOS = ['pendiente', 'buscando', 'asignado', 'en_tienda', 'recogido'];
export const EN_RUTA = ['asignado', 'en_tienda', 'recogido'];
export const LINEA_TIEMPO = [
  ['pendiente', 'Pedido recibido', 'creadoEn'],
  ['buscando', 'Aprobado por VISARKA', 'aprobadoEn'],
  ['asignado', 'Domiciliario asignado', 'aceptadoEn'],
  ['en_tienda', 'Llegó a la tienda', 'enTiendaEn'],
  ['recogido', 'Paquete recogido', 'recogidoEn'],
  ['entregado', 'Entregado', 'entregadoEn'],
];

export const TAMANOS = {
  pequeno: { txt: 'Pequeño', ayuda: 'Sobre, documento, cabe en la mano', factor: 1, icono: '✉️' },
  mediano: { txt: 'Mediano', ayuda: 'Caja de zapatos, bolsa de ropa', factor: 1.25, icono: '📦' },
  grande: { txt: 'Grande', ayuda: 'Ocupa toda la maleta de la moto', factor: 1.65, icono: '🧳' },
};

export const VEHICULOS = { moto: 'Moto', bicicleta: 'Bicicleta', carro: 'Carro' };
// Marcas de moto que se venden en Colombia.
export const MARCAS_MOTO = ['AKT', 'Auteco', 'Ayco', 'Bajaj', 'Benelli', 'BMW Motorrad', 'CFMoto', 'Ducati', 'Harley-Davidson', 'Hero', 'Honda', 'Jialing', 'Kawasaki', 'Keeway', 'KTM', 'Kymco', 'Piaggio', 'Royal Enfield', 'Starker', 'Suzuki', 'SYM', 'Triumph', 'TVS', 'UM', 'Vespa', 'Victory', 'Voge', 'Yamaha', 'Zontes', 'Otra'];
export const COLORES_VEHICULO = ['Negro', 'Blanco', 'Gris', 'Plateado', 'Rojo', 'Azul', 'Verde', 'Amarillo', 'Naranja', 'Morado', 'Café', 'Beige', 'Dorado', 'Multicolor'];
// Placa de moto en Colombia: tres letras, dos números y una letra (ABC12D).
export const placaMotoValida = (p = '') => /^[A-Z]{3}\d{2}[A-Z]$/.test(String(p).replace(/[\s-]/g, '').toUpperCase());

export const TIPOS_DOC = { CC: 'Cédula de ciudadanía', CE: 'Cédula de extranjería', PPT: 'Permiso por protección temporal', PA: 'Pasaporte' };
export const CATEGORIAS_TIENDA = ['Ropa y accesorios', 'Comida', 'Tecnología', 'Belleza', 'Farmacia', 'Hogar', 'Papelería', 'Mascotas', 'Otro'];

// Tarifas por defecto (el administrador las cambia en mxConfig/tarifas).
// Tarifas por tramos de distancia desde la tienda: lo que paga la tienda (cobro) y lo que
// recibe el domiciliario (pago). La diferencia queda para VISARKA.
export const TARIFAS_BASE = {
  tramo1Km: 5, tramo1Cobro: 9000, tramo1Pago: 8000,
  tramo2Km: 10, tramo2Cobro: 12000, tramo2Pago: 11000,
  tramo3Cobro: 14000, tramo3Pago: 13000,
  maxLote: 3, radioLoteTiendaKm: 1.5, radioLoteDestinoKm: 3,
};
export const tramosTarifa = (t = TARIFAS_BASE) => {
  const v = { ...TARIFAS_BASE, ...t };
  const n = (k) => Number(v[k]) || 0;
  return [
    { id: 1, desde: 0, hasta: n('tramo1Km'), cobro: n('tramo1Cobro'), pago: n('tramo1Pago'), txt: `Hasta ${n('tramo1Km')} km` },
    { id: 2, desde: n('tramo1Km'), hasta: n('tramo2Km'), cobro: n('tramo2Cobro'), pago: n('tramo2Pago'), txt: `De ${n('tramo1Km')} a ${n('tramo2Km')} km` },
    { id: 3, desde: n('tramo2Km'), hasta: Infinity, cobro: n('tramo3Cobro'), pago: n('tramo3Pago'), txt: `Más de ${n('tramo2Km')} km` },
  ];
};
export const tramoDe = (km, t = TARIFAS_BASE) => {
  const d = Number(km) || 0;
  const l = tramosTarifa(t);
  return l.find((x) => d <= x.hasta) || l[l.length - 1];
};

// ───────── Zonas (preparado para más ciudades) ─────────
export const CIUDADES = {
  'Bogotá D.C.': {
    centro: { lat: 4.6533, lng: -74.0836 },
    zonas: {
      'Usaquén': [4.7030, -74.0320], 'Chapinero': [4.6486, -74.0628], 'Santa Fe': [4.6097, -74.0698], 'San Cristóbal': [4.5690, -74.0870],
      'Usme': [4.4790, -74.1260], 'Tunjuelito': [4.5760, -74.1340], 'Bosa': [4.6180, -74.1900], 'Kennedy': [4.6300, -74.1550],
      'Fontibón': [4.6780, -74.1420], 'Engativá': [4.7050, -74.1100], 'Suba': [4.7410, -74.0840], 'Barrios Unidos': [4.6670, -74.0740],
      'Teusaquillo': [4.6440, -74.0880], 'Los Mártires': [4.6050, -74.0900], 'Antonio Nariño': [4.5890, -74.1000], 'Puente Aranda': [4.6150, -74.1150],
      'La Candelaria': [4.5960, -74.0730], 'Rafael Uribe Uribe': [4.5750, -74.1150], 'Ciudad Bolívar': [4.5100, -74.1500], 'Sumapaz': [4.2600, -74.2100],
    },
  },
  'Soacha': {
    centro: { lat: 4.5794, lng: -74.2168 },
    zonas: {
      'Soacha Central': [4.5794, -74.2168], 'Compartir': [4.5960, -74.2050], 'La Despensa': [4.6000, -74.1890], 'Cazucá': [4.5800, -74.1810],
      'San Mateo': [4.5880, -74.2080], 'San Humberto': [4.5720, -74.2280],
    },
  },
};
export const coordsZona = (ciudad, zona) => {
  const c = CIUDADES[ciudad];
  const z = c?.zonas?.[zona];
  return z ? { lat: z[0], lng: z[1] } : c?.centro || CIUDADES['Bogotá D.C.'].centro;
};

// ───────── Distancias y tarifas ─────────
export function distanciaKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// Distancia por calles (aproximada a partir de la línea recta).
export const kmRuta = (a, b) => {
  const d = distanciaKm(a, b);
  return d == null ? null : Math.max(0.6, d * 1.32);
};
// Lo que se cobra a la tienda según la distancia de la entrega.
export const calcularTarifa = (km, t = TARIFAS_BASE) => tramoDe(km, t).cobro;
// Lo que recibe el domiciliario por esa misma entrega.
export const gananciaDomiciliario = (km, t = TARIFAS_BASE) => tramoDe(km, t).pago;
export const minutosEstimados = (km) => Math.max(12, Math.round(8 + (km || 3) * 3.2));

// Ola de ofertas: el pedido se ofrece primero a los domiciliarios a 3 km de la tienda; si
// nadie lo toma, se amplía a 5 km y luego a 7 km (máximo). Cada ola dura SEG_OLA segundos.
export const SEG_OLA = 25;
export const OLAS = [
  { hasta: SEG_OLA, km: 3 },
  { hasta: SEG_OLA * 2, km: 5 },
  { hasta: Infinity, km: 7 },
];
export function radioOferta(aprobadoMs, ahora = Date.now()) {
  const s = Math.max(0, (ahora - aprobadoMs) / 1000);
  return OLAS.find((o) => s < o.hasta).km;
}

// Dos pedidos pueden ir juntos si son pequeños o medianos, se recogen cerca y se entregan cerca.
export function compatiblesEnRuta(a, b, t = TARIFAS_BASE) {
  if (a.tamano === 'grande' || b.tamano === 'grande') return false;
  const dT = distanciaKm(a.origen, b.origen);
  const dD = distanciaKm(a.destino, b.destino);
  return dT != null && dD != null && dT <= t.radioLoteTiendaKm && dD <= t.radioLoteDestinoKm;
}

// Orden de paradas: primero todas las recogidas, luego entregas por cercanía.
export function ordenarParadas(pedidos, desde) {
  const recoger = [];
  const vistos = new Set();
  for (const p of pedidos) {
    if (['asignado', 'en_tienda'].includes(p.estado) && !vistos.has(p.tiendaId)) {
      vistos.add(p.tiendaId);
      recoger.push({ tipo: 'recoger', pedido: p, punto: p.origen, ids: pedidos.filter((x) => x.tiendaId === p.tiendaId && ['asignado', 'en_tienda'].includes(x.estado)).map((x) => x.id) });
    }
  }
  let actual = recoger.length ? recoger[recoger.length - 1].punto : desde;
  const pendientes = pedidos.filter((p) => ['asignado', 'en_tienda', 'recogido'].includes(p.estado));
  const entregar = [];
  while (pendientes.length) {
    let mejor = 0;
    let mejorD = Infinity;
    pendientes.forEach((p, i) => {
      const d = distanciaKm(actual, p.destino) ?? 0;
      if (d < mejorD) { mejorD = d; mejor = i; }
    });
    const [p] = pendientes.splice(mejor, 1);
    entregar.push({ tipo: 'entregar', pedido: p, punto: p.destino, ids: [p.id] });
    actual = p.destino;
  }
  return [...recoger, ...entregar];
}

export function linkRutaGoogle(paradas, desde) {
  const pts = paradas.map((p) => p.punto).filter((p) => p?.lat != null);
  if (!pts.length) return '';
  const f = (p) => `${p.lat},${p.lng}`;
  const destino = pts[pts.length - 1];
  const intermedios = pts.slice(0, -1);
  const params = new URLSearchParams({ api: '1', destination: f(destino), travelmode: 'driving' });
  if (desde?.lat != null) params.set('origin', f(desde));
  if (intermedios.length) params.set('waypoints', intermedios.map(f).join('|'));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
export const linkPuntoGoogle = (p, texto) => (p?.lat != null
  ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texto || '')}`);

// Lee las coordenadas de un enlace de ubicación (Google Maps / WhatsApp).
export function coordsDeEnlace(texto = '') {
  const t = decodeURIComponent(String(texto));
  const patrones = [/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/, /[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/, /(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/];
  for (const p of patrones) {
    const m = t.match(p);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

// ───────── Formatos ─────────
export const cop = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
export const ms = (v) => {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v.seconds) return v.seconds * 1000;
  const t = Date.parse(v);
  return Number.isNaN(t) ? 0 : t;
};
export const horaCorta = (v) => {
  const t = ms(v);
  return t ? new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
};
export const fechaCorta = (v) => {
  const t = ms(v);
  return t ? new Date(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '';
};
export const hace = (v) => {
  const s = Math.max(0, Math.round((Date.now() - ms(v)) / 1000));
  if (s < 45) return 'ahora';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86400)} d`;
};
export const iniciales = (t = '') => t.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'MX';
export const soloDigitos = (t = '') => String(t).replace(/\D/g, '');
export const esHoy = (v) => {
  const t = ms(v);
  if (!t) return false;
  const a = new Date(t);
  const b = new Date();
  return a.toDateString() === b.toDateString();
};
export const linkWhatsApp = (tel, texto, pais) => {
  const n = numeroWhatsApp(soloDigitos(tel), pais);
  return `https://wa.me/${n}?text=${encodeURIComponent(texto || '')}`;
};
// Soporte técnico de VISARKA Mensajería Express (WhatsApp).
export const SOPORTE_WHATSAPP = '573332548430';
export const linkSoporte = (rol = '', guia = '') => `https://wa.me/${SOPORTE_WHATSAPP}?text=${encodeURIComponent(`Hola, necesito soporte técnico de VISARKA Mensajería Express${rol ? ` (soy ${rol})` : ''}${guia ? `. Pedido ${guia}` : ''}.`)}`;
// Promedio de estrellas de una ficha de reputación ({ suma, calificaciones }).
export const promedioReputacion = (r) => (r?.calificaciones ? r.suma / r.calificaciones : null);

export const codigoAleatorio = () => String(Math.floor(1000 + Math.random() * 9000));
export const numeroGuia = () => `MX${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

// ───────── Imágenes ─────────
// Reduce una foto (documento, selfie, prueba de entrega) para guardarla en Firestore.
// Baja la calidad y el tamaño hasta que pese menos de `maxBytes` (Firestore admite
// documentos de hasta 1 MB y las fotos de los teléfonos son muy pesadas).
export function comprimirImagen(fuente, { max = 1000, calidad = 0.7, maxBytes = 280000 } = {}) {
  return new Promise((resolve, reject) => {
    const crear = (src, liberar) => {
      const img = new Image();
      img.onload = () => {
        try {
          let lado = max;
          let q = calidad;
          let url = '';
          for (let i = 0; i < 8; i += 1) {
            const esc = Math.min(1, lado / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * esc));
            c.height = Math.max(1, Math.round(img.height * esc));
            const g = c.getContext('2d');
            g.fillStyle = '#fff';
            g.fillRect(0, 0, c.width, c.height);
            g.drawImage(img, 0, 0, c.width, c.height);
            url = c.toDataURL('image/jpeg', q);
            c.width = 0;
            c.height = 0;
            if (url.length <= maxBytes) break;
            if (q > 0.5) q -= 0.1; else lado = Math.round(lado * 0.8);
          }
          liberar?.();
          resolve(url);
        } catch (e) {
          liberar?.();
          reject(e);
        }
      };
      img.onerror = () => { liberar?.(); reject(new Error('No se pudo leer la imagen')); };
      img.src = src;
    };
    if (typeof fuente === 'string') crear(fuente);
    else {
      const url = URL.createObjectURL(fuente);
      crear(url, () => URL.revokeObjectURL(url));
    }
  });
}

// Espera una promesa como máximo `seg` segundos.
export function conLimite(promesa, seg = 25, codigo = 'tiempo-agotado') {
  let t;
  return Promise.race([promesa, new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error(codigo), { code: codigo })), seg * 1000); })]).finally(() => clearTimeout(t));
}

// ───────── Lectura del documento ─────────
// Cédula colombiana amarilla: el código PDF417 del reverso trae número, apellidos,
// nombres, sexo y fecha de nacimiento.
export function leerCodigoCedula(crudo = '') {
  if (!crudo) return null;
  const t = String(crudo).replace(/\0/g, ' ');
  const limpiar = (s) => s.replace(/[^A-ZÁÉÍÓÚÑ ]/gi, ' ').replace(/\s+/g, ' ').trim();
  const fijo = () => {
    if (t.length < 160) return null;
    const numero = String(Number(t.slice(48, 58).replace(/\D/g, '')) || '');
    const apellidos = limpiar(`${t.slice(58, 81)} ${t.slice(81, 104)}`);
    const nombres = limpiar(`${t.slice(104, 127)} ${t.slice(127, 150)}`);
    const nac = t.slice(152, 160);
    if (numero.length < 6 || !nombres) return null;
    return { numero, apellidos, nombres, sexo: t.slice(151, 152).trim(), nacimiento: /^\d{8}$/.test(nac) ? `${nac.slice(0, 4)}-${nac.slice(4, 6)}-${nac.slice(6)}` : '' };
  };
  const flexible = () => {
    const m = t.match(/(\d{6,10})\s*([A-ZÑ]{2,})\s+([A-ZÑ]{2,})?\s*([A-ZÑ]{2,})\s*([A-ZÑ]{2,})?\s*0?([MF])(\d{8})/);
    if (m) {
      const nac = m[7];
      return { numero: String(Number(m[1])), apellidos: limpiar(`${m[2]} ${m[3] || ''}`), nombres: limpiar(`${m[4]} ${m[5] || ''}`), sexo: m[6], nacimiento: `${nac.slice(0, 4)}-${nac.slice(4, 6)}-${nac.slice(6)}` };
    }
    const n = t.match(/\b(\d{6,10})\b/);
    return n ? { numero: String(Number(n[1])), apellidos: '', nombres: '', sexo: '', nacimiento: '' } : null;
  };
  return fijo() || flexible();
}
const titulo = (s = '') => s.toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
export const nombreDesdeDocumento = (d) => (d ? titulo(`${d.nombres} ${d.apellidos}`.trim()) : '');
