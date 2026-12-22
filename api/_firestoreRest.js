// Firestore por su API web (fetch), sin el SDK de firebase-admin para la base de datos:
// en Vercel el SDK se queda colgado. Usa el token de la cuenta de servicio (FIREBASE_SERVICE_ACCOUNT).
// Con FIRESTORE_EMULATOR_HOST habla con el emulador (pruebas).

import { cert, getApps, initializeApp } from 'firebase-admin/app';

const ESPERA = 8000;

export function appAdmin() {
  return getApps()[0] || initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}
const proyecto = () => JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT).project_id;
const emulador = () => process.env.FIRESTORE_EMULATOR_HOST;
const raiz = () => `${emulador() ? `http://${emulador()}` : 'https://firestore.googleapis.com'}/v1/projects/${proyecto()}/databases/(default)/documents`;
const nombre = (ruta) => `projects/${proyecto()}/databases/(default)/documents/${ruta}`;

let tokenCache = { valor: '', vence: 0 };
async function token() {
  if (emulador()) return 'owner';
  if (tokenCache.valor && Date.now() < tokenCache.vence) return tokenCache.valor;
  const t = await appAdmin().options.credential.getAccessToken();
  tokenCache = { valor: t.access_token, vence: Date.now() + Math.max(60, (t.expires_in || 3600) - 120) * 1000 };
  return tokenCache.valor;
}

async function pedir(url, opciones = {}) {
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), ESPERA);
  try {
    return await fetch(url, { ...opciones, signal: ctrl.signal, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...(opciones.headers || {}) } });
  } finally {
    clearTimeout(reloj);
  }
}

// ---------- Valores de Firestore <-> JavaScript ----------
export const marcaServidor = Symbol('serverTimestamp');
function aValor(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(aValor) } };
  if (typeof v === 'object') return { mapValue: { fields: aCampos(v) } };
  return { stringValue: String(v) };
}
const aCampos = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== marcaServidor && v !== undefined).map(([k, v]) => [k, aValor(v)]));
function deValor(v = {}) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return new Date(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(deValor);
  if ('mapValue' in v) return deCampos(v.mapValue.fields);
  return null;
}
const deCampos = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, deValor(v)]));

// Lee un documento: null si no existe.
export async function leer(ruta) {
  const r = await pedir(`${raiz()}/${ruta}`);
  if (r.status === 404) return null;
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    let detalle = '';
    try { const e = JSON.parse(t).error || {}; detalle = `${e.status || ''} ${String(e.message || '').slice(0, 160)}`.trim(); } catch { /* sin detalle */ }
    throw Object.assign(new Error(`firestore ${r.status}`), { code: r.status, detalle });
  }
  return deCampos((await r.json()).fields);
}

// Varias escrituras atómicas. Cada una: { crear | actualizar | combinar: ruta, datos }.
// crear falla si el documento ya existe (devuelve { conflicto: true }).
export async function escribir(operaciones) {
  const writes = operaciones.map((o) => {
    const ruta = o.crear || o.actualizar || o.combinar;
    const sello = Object.entries(o.datos).filter(([, v]) => v === marcaServidor).map(([k]) => ({ fieldPath: k, setToServerValue: 'REQUEST_TIME' }));
    const w = { update: { name: nombre(ruta), fields: aCampos(o.datos) } };
    if (o.crear) w.currentDocument = { exists: false };
    if (o.actualizar) w.currentDocument = { exists: true };
    if (!o.crear) w.updateMask = { fieldPaths: Object.keys(o.datos).filter((k) => o.datos[k] !== marcaServidor).map((k) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : `\`${k}\``)) };
    if (sello.length) w.updateTransforms = sello;
    return w;
  });
  const r = await pedir(`${raiz()}:commit`, { method: 'POST', body: JSON.stringify({ writes }) });
  if (r.ok) return { ok: true };
  const t = await r.text();
  if (r.status === 409 || /ALREADY_EXISTS|FAILED_PRECONDITION/.test(t)) return { conflicto: true };
  throw Object.assign(new Error(`firestore ${r.status}: ${t.slice(0, 160)}`), { code: r.status });
}

// Documentos de una colección cuyo campo es igual a un valor (máximo `limite`). Devuelve [{ ruta, datos }].
export async function consultar(coleccion, campo, valor, limite = 500) {
  const r = await pedir(`${raiz()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: coleccion }], where: { fieldFilter: { field: { fieldPath: campo }, op: 'EQUAL', value: aValor(valor) } }, limit: limite } }),
  });
  if (!r.ok) throw Object.assign(new Error(`firestore ${r.status}`), { code: r.status });
  const prefijo = `projects/${proyecto()}/databases/(default)/documents/`;
  return (await r.json()).filter((x) => x.document).map((x) => ({ ruta: x.document.name.slice(prefijo.length), datos: deCampos(x.document.fields) }));
}

// Documentos de una subcolección (por ejemplo profesionales/{id}/hojaVida). Devuelve rutas.
export async function listar(rutaColeccion) {
  const r = await pedir(`${raiz()}/${rutaColeccion}?pageSize=300&mask.fieldPaths=__name__`);
  if (r.status === 404) return [];
  if (!r.ok) throw Object.assign(new Error(`firestore ${r.status}`), { code: r.status });
  const prefijo = `projects/${proyecto()}/databases/(default)/documents/`;
  return ((await r.json()).documents || []).map((d) => d.name.slice(prefijo.length));
}

// Borra documentos por ruta, en tandas de 400 (límite de una escritura atómica: 500).
export async function borrarRutas(rutas) {
  const unicas = [...new Set(rutas)];
  for (let i = 0; i < unicas.length; i += 400) {
    const writes = unicas.slice(i, i + 400).map((ruta) => ({ delete: nombre(ruta) }));
    const r = await pedir(`${raiz()}:commit`, { method: 'POST', body: JSON.stringify({ writes }) });
    if (!r.ok) throw Object.assign(new Error(`firestore ${r.status}: ${(await r.text()).slice(0, 160)}`), { code: r.status });
  }
  return unicas.length;
}
