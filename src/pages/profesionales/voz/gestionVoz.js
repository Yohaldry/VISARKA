// «Ey Visa, elimina…» / «Ey Visa, edita…»: entender qué registros tocar y qué cambiarles.
import { normalizar, leerFecha, leerValor, leerHora, leerCantidad, fechaISO } from './entenderVoz';

const ELIMINAR = /^(elimin|borr|quit|anul|suprim|bot)/;
const EDITAR = /^(edit|cambi|corrig|modific|actualiz|arregl)/;
const DIAS = /\b(hoy|ayer|antier|anteayer|antes de ayer|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/;
const NO_NOMBRE = new Set(['hoy', 'ayer', 'antier', 'anteayer', 'el', 'la', 'los', 'las', 'mis', 'mi', 'todos', 'todas', 'servicio', 'servicios', 'registro', 'registros',
  'producido', 'dia', 'un', 'una', 'este', 'esta', 'ese', 'esa', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'que', 'valor', 'hora',
  'fecha', 'nombre', 'precio', 'corte', 'barba', 'cliente', 'clienta', 'semana', 'mes', 'manana', 'tarde', 'noche', 'las', 'de', 'del', 'a', 'al', 'por', 'y', 'mil', 'pesos', 'cambia', 'cambiale']);

const VERBO = /^(elimin|borr|quit|anul|edit|cambi|corrig|modific|actualiz|arregl|registr|anot|apunt|agreg|guard|ayud|hac|pon|ver|bus)\w*(ar|er|ir|lo|la|le|los)$/;
const capital = (t) => t.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

// ¿Pide eliminar o editar? Solo si la orden está al principio («ayúdame a eliminar…», «vamos a editar…»).
export function accionDe(texto) {
  const palabras = normalizar(texto).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 6);
  for (const w of palabras) {
    if (ELIMINAR.test(w)) return 'eliminar';
    if (EDITAR.test(w)) return 'editar';
    if (/^(registr|anot|apunt|agreg|guard)/.test(w)) return 'registrar';
  }
  return 'registrar';
}

// Nombre del cliente: «de Pedro», «del cliente Juan Pérez», «a María», «el de Ana».
function leerNombre(texto) {
  const original = String(texto).replace(/[.,;:!?¿¡]/g, ' ');
  const re = /\b(?:de|del cliente|de la clienta|a|al cliente|a la clienta|cliente|clienta|para)\s+([A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]+)?)/gi;
  let m;
  while ((m = re.exec(original))) {
    const partes = m[1].split(/\s+/).filter((w) => !NO_NOMBRE.has(normalizar(w)));
    // Solo palabras seguidas desde el principio («Pedro Gómez», no «Pedro que…»).
    const enOrden = [];
    for (const w of m[1].split(/\s+/)) { if (NO_NOMBRE.has(normalizar(w)) || VERBO.test(normalizar(w))) break; enOrden.push(w); }
    if (enOrden.length && partes.length) return capital(enOrden.join(' '));
  }
  return null;
}

// Lo que se pide cambiar al editar (respaldo local; la IA lo entiende mejor).
export function leerCambios(texto, ahora = new Date()) {
  const n = normalizar(texto);
  const c = {};
  const valor = /\b(valor|precio|cobr\w*|total|plata|pesos|mil|lucas|\d{2,3}[.,]\d{3})\b/.test(n) ? leerValor(texto) : null;
  if (valor) c.total = valor;
  if (/\ba\s+las?\s+/.test(n) || /\bhora\b/.test(n)) { const h = leerHora(texto, ahora); if (h) c.hora = h; }
  const serv = /\bservicio\s+(?:a|por|era|es)\s+(?:un|una)?\s*([a-zñ ]+?)(?:\s+(?:y|de|por|a las|con)\b|$)/.exec(n)
    || /\bno era\s+[a-zñ ]+?,?\s+(?:era|es)\s+(?:un|una)?\s*([a-zñ ]+?)(?:\s+(?:y|de|por|a las|con)\b|$)/.exec(n);
  if (serv) c.servicio = capital(serv[1].trim());
  const nom = /\b(?:nombre|cliente|clienta)\s+(?:a|por|es|era|se llama)\s+([a-zñ]+(?:\s+[a-zñ]+)?)/.exec(n) || /\bno era\s+[a-zñ]+(?:\s+[a-zñ]+)?,?\s+(?:era|es)\s+([a-zñ]+(?:\s+[a-zñ]+)?)\s*$/.exec(n);
  if (nom) c.cliente = capital(nom[1]);
  const cant = leerCantidad(texto);
  if (cant) c.cantidad = cant;
  if (/\b(pasalo|muevelo|pasarlo|moverlo|cambia la fecha|fecha)\b/.test(n) && DIAS.test(n.replace(/^.*?(pasalo|muevelo|pasarlo|moverlo|fecha)/, ''))) {
    c.fecha = leerFecha(n.replace(/^.*?(pasalo|muevelo|pasarlo|moverlo|fecha)/, ''), ahora);
  }
  return c;
}

// Lectura local de «elimina…» / «edita…».
export function entenderGestionLocal(texto, ahora = new Date()) {
  const accion = accionDe(texto);
  if (accion === 'registrar') return null;
  const n = normalizar(texto);
  const fecha = DIAS.test(n) ? leerFecha(texto, ahora) : null;
  const objetivo = {
    cliente: leerNombre(texto),
    fecha,
    todos: /\btod[oa]s?\b/.test(n),
    producido: /\bproducid/.test(n),
  };
  return { accion, objetivo, cambios: accion === 'editar' ? leerCambios(texto, ahora) : {} };
}

// ¿El nombre dicho es este cliente? «Pedro» ≈ «Pedro Gómez», «pedro gomes» ≈ «Pedro Gómez».
function cerca(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || a.length < 3) return false;
  let dif = 0;
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (a[i] === b[j]) { i++; j++; continue; }
    dif++;
    if (dif > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return true;
}
export function mismoCliente(dicho, guardado) {
  const d = normalizar(dicho).split(/\s+/).filter(Boolean);
  const g = normalizar(guardado).split(/\s+/).filter(Boolean);
  if (!d.length || !g.length) return false;
  return d.every((w) => g.some((x) => cerca(w, x) || (w.length >= 4 && x.startsWith(w))));
}

const orden = (a, b) => `${b.fecha || ''} ${b.hora || ''}`.localeCompare(`${a.fecha || ''} ${a.hora || ''}`);

// Los registros que coinciden con lo pedido, del más reciente al más antiguo.
export function buscarRegistros(registros, objetivo, accion, hoy = fechaISO(new Date())) {
  let lista = registros.slice();
  const { cliente, fecha, producido } = objetivo || {};
  if (producido) lista = lista.filter((r) => r.esProducidoDia);
  if (cliente) lista = lista.filter((r) => !r.esProducidoDia && mismoCliente(cliente, r.cliente || ''));
  if (fecha) lista = lista.filter((r) => String(r.fecha || '').slice(0, 10) === fecha);
  // Eliminar sin decir de quién ni de qué día: los de hoy.
  else if (!cliente && !producido && accion === 'eliminar') lista = lista.filter((r) => String(r.fecha || '').slice(0, 10) === hoy);
  return lista.sort(orden);
}

// «El primero», «el de las 10», «el de 30 mil», «Pedro Ruiz»: cuál de la lista.
const ORDINALES = [
  [/\b(primer[oa]?|uno|una|1)\b/, 0], [/\b(segund[oa]|dos|2)\b/, 1], [/\b(tercer[oa]?|tres|3)\b/, 2],
  [/\b(cuart[oa]|cuatro|4)\b/, 3], [/\b(quint[oa]|cinco|5)\b/, 4], [/\b(sext[oa]|seis|6)\b/, 5],
];
export function escogerDeLista(frase, lista, ahora = new Date()) {
  if (!lista?.length) return -1;
  const n = normalizar(frase);
  if (/\b(ultimo|ultima)\b/.test(n)) return lista.length - 1;
  // Por nombre (solo si los nombres son distintos).
  const palabras = n.replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !NO_NOMBRE.has(w));
  const puntos = lista.map((r) => {
    const g = normalizar(r.cliente || '').split(/\s+/);
    return palabras.filter((w) => g.some((x) => cerca(w, x))).length;
  });
  const max = Math.max(...puntos);
  if (max > 0 && puntos.filter((p) => p === max).length === 1) return puntos.indexOf(max);
  // Por hora.
  if (/\b(a las|las|hora|manana|tarde|noche|\d{1,2}:\d{2})\b/.test(n)) {
    const h = leerHora(/\blas?\s+/.test(n) ? `a ${n.replace(/^.*?\b(las?)\s+/, '$1 ')}` : `a las ${n}`, ahora);
    if (h) {
      const i = lista.findIndex((r) => r.hora === h);
      if (i >= 0) return i;
      const hh = h.slice(0, 2);
      const j = lista.filter((r) => String(r.hora || '').slice(0, 2) === hh);
      if (j.length === 1) return lista.indexOf(j[0]);
    }
  }
  // Por valor.
  if (/\b(mil|pesos|lucas|\d{2,3}[.,]?\d{3})\b/.test(n)) {
    const v = leerValor(frase);
    if (v) { const i = lista.filter((r) => Number(r.total) === v); if (i.length === 1) return lista.indexOf(i[0]); }
  }
  // Por posición.
  for (const [re, i] of ORDINALES) if (re.test(n) && i < lista.length) return i;
  return -1;
}
