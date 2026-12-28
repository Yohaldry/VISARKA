// «Hey VISARKA»: detectar la frase de activación y convertir lo dictado en un registro.

export const normalizar = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// La palabra «VISARKA» como la escribe el dictado: visarka, bisarca, vi sarka, visarca, vizarka…
const ACTIVACION = /(?:(?:hey|hei|ey|ei|oye|ok|okey|okay)\s*,?\s*)?[vb]\s?i\s?[sz]\s?a+\s?r\s?[kcq]u?\s?a\b/;

// Devuelve lo dicho después de «Hey VISARKA», o null si no se dijo.
export function despuesDeActivacion(texto) {
  const n = normalizar(texto);
  const m = ACTIVACION.exec(n);
  if (!m) return null;
  return String(texto).slice(m.index + m[0].length).replace(/^[\s,.:;!¡¿?]+/, '');
}

const pad = (n) => String(n).padStart(2, '0');
export const fechaISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

const UNIDADES = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };

// "setenta y siete mil" → 77000 ; "77 mil 500" → 77500 ; "77.000" → 77000.
export function leerValor(texto) {
  const n = normalizar(texto).replace(/\$/g, ' ');
  // Cifras con separador de miles o "mil".
  const conMil = /(\d{1,3})\s*(?:mil|lucas|barras|k)\b(?:\s*(?:con\s*)?(\d{1,3}))?/.exec(n);
  if (conMil) return Number(conMil[1]) * 1000 + (conMil[2] ? Number(conMil[2]) : 0);
  const sep = /\b(\d{1,3}(?:[.,]\d{3})+)\b/.exec(n);
  if (sep) return Number(sep[1].replace(/[.,]/g, ''));
  const plano = /\b(\d{4,7})\b/.exec(n);
  if (plano) return Number(plano[1]);
  // En letras: "setenta y siete mil".
  const palabras = n.replace(/[^a-z\s]/g, ' ').split(/\s+/);
  let mejor = 0;
  for (let i = 0; i < palabras.length; i++) {
    let acum = 0; let total = 0; let usado = false; let j = i;
    for (; j < palabras.length; j++) {
      const w = palabras[j];
      if (w === 'y' && usado) continue;
      if (UNIDADES[w] != null) { acum += UNIDADES[w]; usado = true; continue; }
      if ((w === 'mil' || w === 'lucas' || w === 'barras') && usado) { total += (acum || 1) * 1000; acum = 0; continue; }
      break;
    }
    const v = total + acum;
    if (total && v > mejor) mejor = v;
  }
  return mejor || null;
}

// "a las 4 de la tarde" → "16:00"
export function leerHora(texto, ahora = new Date()) {
  const n = normalizar(texto);
  if (/\b(ahorita|ahora mismo|en este momento)\b/.test(n)) return `${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`;
  if (/\bmedio ?dia\b/.test(n)) return '12:00';
  const m = /\ba\s+las?\s+(\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:[:.](\d{2})|\s+y\s+(media|cuarto|\d{1,2}))?(?:\s*(?:de la|del|en la)?\s*(manana|tarde|noche|am|pm|a\.?\s?m|p\.?\s?m))?/.exec(n);
  if (!m) return null;
  let h = /\d/.test(m[1]) ? Number(m[1]) : UNIDADES[m[1]];
  let min = m[2] ? Number(m[2]) : m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : m[3] ? Number(m[3]) : 0;
  const franja = (m[4] || '').replace(/[\s.]/g, '');
  if (/tarde|noche|pm/.test(franja) && h < 12) h += 12;
  else if (/manana|am/.test(franja) && h === 12) h = 0;
  else if (!franja && h >= 1 && h <= 7) h += 12;
  if (h > 23 || min > 59) return null;
  return `${pad(h)}:${pad(min)}`;
}

export function leerFecha(texto, hoy = new Date()) {
  const n = normalizar(texto);
  const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (/\bantier|anteayer|antes de ayer\b/.test(n)) { d.setDate(d.getDate() - 2); return fechaISO(d); }
  if (/\bayer\b/.test(n)) { d.setDate(d.getDate() - 1); return fechaISO(d); }
  if (/\bpara manana\b|\bmanana (?:a las|en la)\b|\bdia de manana\b/.test(n)) { d.setDate(d.getDate() + 1); return fechaISO(d); }
  const dia = DIAS.findIndex((x) => new RegExp(`\\b(?:el|este)\\s+${x}\\b`).test(n));
  if (dia >= 0) { const atras = (d.getDay() - dia + 7) % 7; d.setDate(d.getDate() - atras); return fechaISO(d); }
  return fechaISO(d);
}

const capital = (t) => t.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

export function leerCliente(texto) {
  const limpio = String(texto).replace(/[.,;]/g, ' ');
  const m = /(?:registra(?:r|le)?|anota(?:r|le)?|apunta(?:r|le)?|agrega(?:r|le)?|guarda(?:r|le)?)?\s*(?:a|al cliente|a la clienta|cliente|para)\s+([A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+(?!un\b|una\b|el\b|la\b|servicio\b|corte\b|de\b|por\b|a\b|con\b|que\b|hoy\b)[A-Za-zÁÉÍÓÚÑáéíóúñ]+){0,2})/i.exec(limpio);
  if (!m) return null;
  const nombre = m[1].trim();
  if (/^(las?|los|un|una|el|servicio)$/i.test(nombre)) return null;
  return capital(nombre);
}

export function leerServicio(texto, servicios = []) {
  const n = normalizar(texto);
  let mejor = null;
  for (const s of servicios) {
    const nom = normalizar(s.nombre);
    if (!nom) continue;
    if (n.includes(nom) && (!mejor || nom.length > normalizar(mejor.nombre).length)) mejor = s;
  }
  if (!mejor) {
    // Por palabras: "servicio vip" ↔ "Corte VIP".
    let puntos = 0;
    for (const s of servicios) {
      const ws = normalizar(s.nombre).split(/\s+/).filter((w) => w.length > 2);
      const p = ws.filter((w) => new RegExp(`\\b${w}\\b`).test(n)).length / (ws.length || 1);
      if (p > puntos && p >= 0.5) { puntos = p; mejor = s; }
    }
  }
  if (mejor) return { nombre: mejor.nombre, precio: Number(mejor.precio) || 0, duracion: Number(mejor.duracion) || 0 };
  const libre = /(?:un|una|el)\s+(?:servicio\s+(?:de\s+)?)?([a-zñ\s]+?)\s+(?:de|por|en|a las|para|hoy|ayer|antier|anteayer|manana|el|este|\d)\b/.exec(n);
  return libre ? { nombre: capital(libre[1].trim()), precio: 0, duracion: 0 } : null;
}

// Lectura local (sin red): sirve de respaldo si la IA no responde.
export function entenderLocal(texto, { servicios = [], ahora = new Date() } = {}) {
  const serv = leerServicio(texto, servicios);
  const total = leerValor(texto) || serv?.precio || null;
  const cliente = leerCliente(texto);
  return {
    entendido: Boolean(cliente || total || serv),
    cliente,
    servicio: serv?.nombre || null,
    total,
    fecha: leerFecha(texto, ahora),
    hora: leerHora(texto, ahora),
  };
}

// Primero la IA de VISARKA (entiende mejor el dictado); si falla, la lectura local.
export async function entenderDictado(texto, { servicios = [], clientes = [], ahora = new Date() } = {}) {
  const local = entenderLocal(texto, { servicios, ahora });
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch('/api/asistente', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
      body: JSON.stringify({
        modo: 'registro-voz', texto,
        hoy: fechaISO(ahora), diaSemana: DIAS[ahora.getDay()], ahora: `${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`,
        servicios: servicios.map((s) => ({ nombre: s.nombre, precio: Number(s.precio) || 0 })), clientes,
      }),
    });
    clearTimeout(t);
    if (!r.ok) throw new Error(String(r.status));
    const ia = await r.json();
    if (typeof ia?.entendido !== 'boolean') throw new Error('respuesta');
    return {
      entendido: ia.entendido,
      cliente: ia.cliente || local.cliente,
      servicio: ia.servicio || local.servicio,
      total: Number(ia.total) > 0 ? Number(ia.total) : local.total,
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(ia.fecha || '') ? ia.fecha : local.fecha,
      hora: /^\d{2}:\d{2}$/.test(ia.hora || '') ? ia.hora : local.hora,
      pregunta: ia.pregunta || null,
      fuente: 'ia',
    };
  } catch {
    return { ...local, pregunta: null, fuente: 'local' };
  }
}
