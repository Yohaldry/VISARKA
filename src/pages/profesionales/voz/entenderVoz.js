// «Ey Visa» / «Hey VISARKA»: detectar la frase de activación y convertir lo dictado en un registro.

export const normalizar = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// «VISARKA» como lo escribe el dictado del teléfono: visarka, bisarca, vi sarka, bisagra, Vizcarra…
// Se compara por cómo suena (v=b, z=s, c/qu=k…) y se toleran 1 o 2 letras distintas.
const sonido = (t) => normalizar(t).replace(/[^a-z]/g, '')
  .replace(/qu/g, 'k').replace(/c([ei])/g, 's$1').replace(/c/g, 'k').replace(/q/g, 'k')
  .replace(/v/g, 'b').replace(/[zx]/g, 's').replace(/h/g, '').replace(/w/g, 'b').replace(/(.)\1+/g, '$1');
const OBJETIVO = 'bisarka';
const SALUDOS = new Set(['hey', 'hei', 'ey', 'ei', 'oye', 'oy', 'ok', 'okey', 'okay', 'hola', 'ay', 'ai', 'hay', 'e', 'he', 'eh', 'jey', 'je', 'a', 'ah', 'ahi', 'y']);
// Palabras con las que empieza una orden: «Ey Visa, registra…» aunque el teléfono escriba mal el «Ey».
const ORDEN = /^(elimin|borr|edit|cambi|corrig|modific|ayud|vamos|producid|hoy|ayer|fueron|registr|anot|apunt|agreg|guard|pon|ponle|ponme|mete|suma|cobr|hic|hice|le hice|corte|barba)/;

function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Busca todas las veces que se dijo «Hey VISARKA» y devuelve la última: { ini, fin } en el texto original.
export function ultimaActivacion(texto) {
  const original = String(texto || '');
  const palabras = [...original.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ t: m[0], ini: m.index, fin: m.index + m[0].length }));
  let ultima = null;
  for (let i = 0; i < palabras.length; i++) {
    let hallado = false;
    for (let largo = 1; largo <= 3 && i + largo <= palabras.length; largo++) {
      const trozo = palabras.slice(i, i + largo);
      let crudo = trozo.map((x) => x.t).join('');
      // «heyvisarka» o «eyvisarka» pegados.
      crudo = crudo.replace(/^(hey|hei|ey|ei|oye)(?=[vb])/i, '');
      const s = sonido(crudo);
      if (s.length < 5 || s.length > 10 || s[0] !== 'b' || !/^bi?s/.test(s)) continue;
      // «Ey visa anota…»: si la primera palabra ya es «visa», lo que sigue solo cuenta si suena a «-rka».
      const kVisa = trozo.findIndex((x) => distancia(sonido(x.t).replace(/^(e|ei|ey|i)(?=b)/, ''), 'bisa') <= 1);
      if (kVisa >= 0 && kVisa < trozo.length - 1 && !/^(a?r|k)/.test(sonido(trozo.slice(kVisa + 1).map((x) => x.t).join('')))) continue;
      const conSaludo = (i > 0 && SALUDOS.has(normalizar(palabras[i - 1].t))) || crudo.length < trozo.map((x) => x.t).join('').length;
      if (distancia(s, OBJETIVO) <= (conSaludo ? (s.length >= 8 ? 3 : 2) : 1)) {
        const ini = conSaludo && i > 0 && SALUDOS.has(normalizar(palabras[i - 1].t)) ? palabras[i - 1].ini : trozo[0].ini;
        ultima = { ini, fin: trozo[trozo.length - 1].fin };
        i += largo - 1;
        hallado = true;
        break;
      }
    }
    if (hallado) continue;
    // Forma corta «Ey Visa»: siempre con saludo delante, para no confundirla con «pagó con visa».
    const corta = sonido(palabras[i].t);
    const saludoAntes = i > 0 && SALUDOS.has(normalizar(palabras[i - 1].t));
    if ((saludoAntes && corta.length >= 4 && corta.length <= 5 && corta[0] === 'b' && distancia(corta, 'bisa') <= 1)
      || /^(e|ei|ey|i)bisa$/.test(corta)) { // «heyvisa», «eivisa», «Ibiza» pegados
      ultima = { ini: saludoAntes ? palabras[i - 1].ini : palabras[i].ini, fin: palabras[i].fin };
    }
  }
  if (ultima) return ultima;
  // Respaldo: una palabra que suena a «visa» (avisa, evisa, bisa, visa…) seguida de una orden («registra…»).
  for (let i = palabras.length - 2; i >= 0; i--) {
    const sw = sonido(palabras[i].t).replace(/^(e|ei|ey|a|ai|i)(?=b)/, '');
    if (sw[0] !== 'b' || distancia(sw, 'bisa') > 1) continue;
    if (!ORDEN.test(normalizar(palabras[i + 1].t))) continue;
    const ini = i > 0 && SALUDOS.has(normalizar(palabras[i - 1].t)) ? palabras[i - 1].ini : palabras[i].ini;
    return { ini, fin: palabras[i].fin };
  }
  return null;
}

// Devuelve lo dicho después del último «Hey VISARKA», o null si no se dijo.
export function despuesDeActivacion(texto) {
  const m = ultimaActivacion(texto);
  if (!m) return null;
  return String(texto).slice(m.fin).replace(/^[\s,.:;!¡¿?]+/, '');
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
  const m = /(?:registrad[ao]|registra(?:r|le)?|anota(?:r|le)?|apunta(?:r|le)?|agrega(?:r|le)?|guarda(?:r|le)?)?\s*(?:a|al cliente|a la clienta|cliente|para)\s+([A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+(?!un\b|una\b|el\b|la\b|servicio\b|corte\b|de\b|por\b|a\b|con\b|que\b|hoy\b|en\b|y\b|del\b|para\b|mil\b)[A-Za-zÁÉÍÓÚÑáéíóúñ]+){0,2})/i.exec(limpio);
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

// ¿Habla del producido de todo el día y no de un servicio suelto?
const PRODUCIDO = /\b(producido|produccion|produje|lo del dia|total del dia|el dia de hoy fue|cierre del dia|cerre (?:el dia|caja)|registra(?:r)? el dia|hice hoy|hoy hice|ayer hice|me hice|facture|turnos?)\b/;
const CANTIDAD = /\b(\d{1,3}|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinticinco|treinta)\s+(?:servicios?|turnos?|cortes?|clientes?|personas?|motilad[ao]s?|cabezas?|trabajos?)\b/;
export function leerCantidad(texto) {
  const m = CANTIDAD.exec(normalizar(texto));
  if (!m) return null;
  const v = /\d/.test(m[1]) ? Number(m[1]) : UNIDADES[m[1]];
  return v > 0 ? v : null;
}
export function esProducido(texto) {
  const n = normalizar(texto);
  if (PRODUCIDO.test(n)) return true;
  const c = leerCantidad(texto);
  return Boolean(c && c > 1); // «fueron 6 servicios» es un día, no un servicio
}

// Lectura local (sin red): sirve de respaldo si la IA no responde.
export function entenderLocal(texto, { servicios = [], ahora = new Date() } = {}) {
  if (esProducido(texto)) {
    // El valor no puede ser la cantidad («6 turnos»): leerValor solo toma cifras de dinero.
    const total = leerValor(normalizar(texto).replace(CANTIDAD, ' '));
    return { entendido: true, tipo: 'producido', cantidad: leerCantidad(texto), cliente: null, servicio: null, total, fecha: leerFecha(texto, ahora), hora: null };
  }
  const serv = leerServicio(texto, servicios);
  const total = leerValor(texto) || serv?.precio || null;
  const cliente = leerCliente(texto);
  return {
    entendido: Boolean(cliente || total || serv),
    tipo: 'servicio',
    cantidad: null,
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
    if (ia.accion === 'eliminar' || ia.accion === 'editar') {
      const cambios = {};
      if (ia.nuevo_cliente) cambios.cliente = ia.nuevo_cliente;
      if (ia.nuevo_servicio) cambios.servicio = ia.nuevo_servicio;
      if (Number(ia.nuevo_total) > 0) cambios.total = Number(ia.nuevo_total);
      if (/^\d{4}-\d{2}-\d{2}$/.test(ia.nueva_fecha || '')) cambios.fecha = ia.nueva_fecha;
      if (/^\d{2}:\d{2}$/.test(ia.nueva_hora || '')) cambios.hora = ia.nueva_hora;
      if (Number(ia.nueva_cantidad) > 0) cambios.cantidad = Number(ia.nueva_cantidad);
      return {
        entendido: ia.entendido, accion: ia.accion, fuente: 'ia', cambios,
        objetivo: { cliente: ia.cliente || null, fecha: /^\d{4}-\d{2}-\d{2}$/.test(ia.fecha || '') ? ia.fecha : null, todos: Boolean(ia.todos), producido: ia.tipo === 'producido' },
      };
    }
    const tipo = ia.tipo === 'producido' || ia.tipo === 'servicio' ? ia.tipo : local.tipo;
    if (tipo === 'producido') {
      return {
        entendido: ia.entendido, tipo, cliente: null, servicio: null, hora: null,
        cantidad: Number(ia.cantidad) > 0 ? Number(ia.cantidad) : (local.tipo === 'producido' ? local.cantidad : null),
        total: Number(ia.total) > 0 ? Number(ia.total) : local.total,
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(ia.fecha || '') ? ia.fecha : local.fecha,
        pregunta: ia.pregunta || null, fuente: 'ia',
      };
    }
    return {
      entendido: ia.entendido,
      tipo: 'servicio',
      cantidad: null,
      cliente: ia.cliente || (local.tipo === 'servicio' ? local.cliente : null),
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
