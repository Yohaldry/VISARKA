// Motor de análisis facial de la Asesoría Visagista.
//
// Usa la malla facial de MediaPipe (478 puntos del rostro) y, sobre esos puntos, mide
// proporciones como lo haría un visagista: largo del rostro, ancho de frente, pómulos,
// mandíbula y mentón, el ángulo del perfil, y analiza la zona del cabello y de la piel.
// Las medidas se comparan con el promedio medido sobre rostros reales.

const MODELO = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let detector = null;
let cargando = null;

// Carga (una sola vez) el detector de malla facial. Los archivos del motor se sirven
// desde el propio sitio (/mediapipe) para no depender de servidores externos.
export function cargarDetector() {
  if (detector) return Promise.resolve(detector);
  if (cargando) return cargando;
  cargando = (async () => {
    const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
    // eslint-disable-next-line no-undef
    const archivos = await FilesetResolver.forVisionTasks(__RUTA_MEDIAPIPE__);
    const opciones = (delegate) => ({
      baseOptions: { modelAssetPath: MODELO, delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFacialTransformationMatrixes: true,
      outputFaceBlendshapes: false,
      minFaceDetectionConfidence: 0.6,
      minFacePresenceConfidence: 0.6,
      minTrackingConfidence: 0.6,
    });
    try {
      detector = await FaceLandmarker.createFromOptions(archivos, opciones('GPU'));
    } catch {
      detector = await FaceLandmarker.createFromOptions(archivos, opciones('CPU'));
    }
    return detector;
  })().catch((e) => { cargando = null; throw e; });
  return cargando;
}

// Conexiones de la malla para dibujarla (se cargan con el detector).
export async function conexionesMalla() {
  const { FaceLandmarker } = await import('@mediapipe/tasks-vision');
  return {
    teselado: FaceLandmarker.FACE_LANDMARKS_TESSELATION,
    ovalo: FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
    ojos: [...FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, ...FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE],
    cejas: [...FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW, ...FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW],
    labios: FaceLandmarker.FACE_LANDMARKS_LIPS,
  };
}

// ───────── Pose de la cabeza ─────────
// La matriz de transformación (4x4, por columnas) lleva el rostro canónico a la cámara.
export function poseDeMatriz(m) {
  const d = m?.data;
  if (!d || d.length < 16) return null;
  const norma = (a, b, c) => Math.hypot(a, b, c) || 1;
  const s = norma(d[8], d[9], d[10]);
  const fx = d[8] / s; const fy = d[9] / s; const fz = d[10] / s; // hacia dónde mira el rostro
  const s0 = norma(d[0], d[1], d[2]);
  const yaw = (Math.atan2(fx, fz) * 180) / Math.PI;
  const pitch = (Math.asin(Math.max(-1, Math.min(1, fy))) * 180) / Math.PI;
  const roll = (Math.atan2(d[1] / s0, d[0] / s0) * 180) / Math.PI;
  return { yaw, pitch, roll };
}

// Respaldo si no hay matriz: giro estimado por la posición de la nariz entre las mejillas.
export function giroEstimado(p) {
  const izq = Math.abs(p[1].x - p[234].x); const der = Math.abs(p[454].x - p[1].x);
  const t = (der - izq) / Math.max(1e-6, der + izq);
  return (Math.asin(Math.max(-1, Math.min(1, t * 1.2))) * 180) / Math.PI;
}

// ───────── Forma del rostro ─────────
// Puntos de la malla: 10 parte alta de la frente, 152 mentón, 234/454 pómulos,
// 54/284 frente, 172/397 mandíbula (gonion), 176/400 mentón.
// Promedio y dispersión medidos con la malla sobre 58 rostros reales de frente.
const PROMEDIO = { largo: 1.199, frente: 0.854, mandibula: 0.805, menton: 0.330 };
const DISPERSION = { largo: 0.055, frente: 0.028, mandibula: 0.026, menton: 0.021 };

// Rostro "tipo" de cada forma, en desviaciones respecto al promedio:
// [largo, frente, mandíbula, mentón]
const PROTOTIPOS = {
  ovalado: [0, 0, 0, 0],
  redondo: [-1.7, 0.1, 0.4, 0.6],
  cuadrado: [-1.0, 0.6, 1.7, 1.1],
  rectangular: [1.7, 0.5, 1.4, 0.9],
  alargado: [1.9, 0, -0.2, -0.1],
  corazon: [0.1, 1.3, -1.3, -1.4],
  diamante: [0.4, -1.5, -1.1, -0.8],
  triangulo: [-0.2, -1.5, 1.3, 0.7],
};
const PESOS = [1.2, 1, 1.1, 0.8];

const punto = (p, i, w, h) => ({ x: p[i].x * w, y: p[i].y * h });

// Medidas en píxeles corrigiendo la inclinación (línea de los ojos horizontal).
export function medirRostro(p, w, h) {
  const ojoI = punto(p, 33, w, h); const ojoD = punto(p, 263, w, h);
  const ang = Math.atan2(ojoD.y - ojoI.y, ojoD.x - ojoI.x);
  const c = Math.cos(-ang); const s = Math.sin(-ang);
  const r = (i) => { const q = punto(p, i, w, h); return { x: q.x * c - q.y * s, y: q.x * s + q.y * c }; };
  const ancho = (a, b) => Math.abs(r(a).x - r(b).x);
  const pomulos = ancho(234, 454);
  const largo = Math.abs(r(152).y - r(10).y);
  const v = {
    largo: largo / pomulos,
    frente: ancho(54, 284) / pomulos,
    mandibula: ancho(172, 397) / pomulos,
    menton: ancho(176, 400) / pomulos,
  };
  return { relaciones: v, pixeles: { pomulos, largo, frente: ancho(54, 284), mandibula: ancho(172, 397), menton: ancho(176, 400) } };
}

// Promedia varias mediciones (cuadros) y clasifica la forma del rostro.
export function clasificarForma(mediciones) {
  const n = mediciones.length;
  const prom = ['largo', 'frente', 'mandibula', 'menton'].reduce((a, k) => {
    const vals = mediciones.map((m) => m.relaciones[k]).sort((x, y) => x - y);
    a[k] = vals[Math.floor(n / 2)]; // mediana: resiste cuadros malos
    return a;
  }, {});
  const z = ['largo', 'frente', 'mandibula', 'menton'].map((k) => (prom[k] - PROMEDIO[k]) / DISPERSION[k]);
  const distancias = Object.entries(PROTOTIPOS).map(([forma, pr]) => ({
    forma,
    d: Math.sqrt(pr.reduce((a, v, i) => a + PESOS[i] * (z[i] - v) ** 2, 0)),
  })).sort((a, b) => a.d - b.d);
  // Confianza: qué tanto gana la primera opción frente a la segunda.
  const [a, b] = distancias;
  const confianza = Math.max(0.35, Math.min(0.97, 0.5 + (b.d - a.d) / (b.d + a.d + 1e-6)));
  return {
    forma: a.forma,
    segunda: b.forma,
    confianza: Math.round(confianza * 100),
    relaciones: Object.fromEntries(Object.entries(prom).map(([k, v]) => [k, Math.round(v * 1000) / 1000])),
    desviaciones: z.map((v) => Math.round(v * 100) / 100),
  };
}

// Tercios faciales (frente, nariz, boca-mentón) en porcentaje del alto medido.
export function tercios(p, h) {
  const y = (i) => p[i].y * h;
  const ceja = (y(105) + y(334)) / 2;
  const base = y(2);
  const total = y(152) - y(10);
  const t1 = (ceja - y(10)) / total; const t2 = (base - ceja) / total; const t3 = (y(152) - base) / total;
  return [t1, t2, t3].map((v) => Math.round(v * 100));
}

// ───────── Perfil ─────────
// Ángulo de convexidad facial glabela (9) – subnasal (2) – pogonion (175).
// En un giro de θ grados, el desplazamiento horizontal de los puntos de la línea media
// es la profundidad por sen(θ): se corrige dividiendo entre sen(θ).
export function convexidadPerfil(p, w, h, yawGrados) {
  const sen = Math.sin((Math.abs(yawGrados) * Math.PI) / 180);
  if (sen < 0.45) return null; // hace falta girar al menos ~27°
  const q = (i) => ({ x: p[i].x * w, y: p[i].y * h });
  const g = q(9); const sn = q(2); const pg = q(175); const punta = q(1);
  // Eje "hacia adelante": hacia donde apunta la nariz en la imagen.
  const lado = Math.sign(punta.x - (g.x + pg.x) / 2) || 1;
  const c = (o) => ({ u: ((o.x - g.x) * lado) / sen, v: o.y - g.y });
  const G = { u: 0, v: 0 }; const S = c(sn); const P = c(pg);
  const v1 = { u: G.u - S.u, v: G.v - S.v }; const v2 = { u: P.u - S.u, v: P.v - S.v };
  const cos = (v1.u * v2.u + v1.v * v2.v) / (Math.hypot(v1.u, v1.v) * Math.hypot(v2.u, v2.v) || 1);
  const angulo = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  // ¿El subnasal queda por delante (convexo) o por detrás (cóncavo) de la línea glabela–mentón?
  const t = P.v ? S.v / P.v : 0;
  const delante = S.u - P.u * t > 0;
  return delante ? 180 - angulo : -(180 - angulo);
}

export function clasificarPerfil(valores) {
  if (!valores.length) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const c = orden[Math.floor(orden.length / 2)];
  const tipo = c > 18 ? 'convexo' : c < 7 ? 'concavo' : 'recto';
  return { tipo, convexidad: Math.round(c * 10) / 10, muestras: valores.length };
}

// ───────── Utilidades de color ─────────
function aLab(r, g, b) {
  const lin = (u) => { u /= 255; return u > 0.04045 ? ((u + 0.055) / 1.055) ** 2.4 : u / 12.92; };
  const R = lin(r); const G = lin(g); const B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

function puntoEnPoligono(x, y, pol) {
  let dentro = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i, i += 1) {
    if ((pol[i].y > y) !== (pol[j].y > y) && x < ((pol[j].x - pol[i].x) * (y - pol[i].y)) / (pol[j].y - pol[i].y) + pol[i].x) dentro = !dentro;
  }
  return dentro;
}

// Estadísticas de una zona del rostro definida por puntos de la malla.
function zona(img, p, indices, paso = 2) {
  const { width: w, height: h, data } = img;
  const pol = indices.map((i) => ({ x: p[i].x * w, y: p[i].y * h }));
  const xs = pol.map((q) => q.x); const ys = pol.map((q) => q.y);
  const x0 = Math.max(1, Math.floor(Math.min(...xs))); const x1 = Math.min(w - 2, Math.ceil(Math.max(...xs)));
  const y0 = Math.max(1, Math.floor(Math.min(...ys))); const y1 = Math.min(h - 2, Math.ceil(Math.max(...ys)));
  let n = 0; let sL = 0; let sL2 = 0; let sa = 0; let sb = 0; let brillos = 0; let alta = 0;
  for (let y = y0; y <= y1; y += paso) {
    for (let x = x0; x <= x1; x += paso) {
      if (!puntoEnPoligono(x, y, pol)) continue;
      const i = (y * w + x) * 4;
      const [L, a, b] = aLab(data[i], data[i + 1], data[i + 2]);
      const mx = Math.max(data[i], data[i + 1], data[i + 2]); const mn = Math.min(data[i], data[i + 1], data[i + 2]);
      if (mx > 225 && mx - mn < 28) brillos += 1;
      // detalle fino: diferencia con el promedio de los vecinos (textura, poros, marcas)
      const vec = (k) => (data[k] + data[k + 1] + data[k + 2]) / 3;
      const c = vec(i); const m4 = (vec(i - 4) + vec(i + 4) + vec(i - w * 4) + vec(i + w * 4)) / 4;
      alta += Math.abs(c - m4);
      n += 1; sL += L; sL2 += L * L; sa += a; sb += b;
    }
  }
  if (!n) return null;
  const L = sL / n;
  return { L, dL: Math.sqrt(Math.max(0, sL2 / n - L * L)), a: sa / n, b: sb / n, brillo: brillos / n, textura: alta / n, n };
}

// ───────── Piel ─────────
const MEJILLA_I = [117, 118, 101, 36, 205, 187, 123];
const MEJILLA_D = [346, 347, 330, 266, 425, 411, 352];
const FRENTE = [109, 10, 338, 337, 336, 9, 107, 108];
const NARIZ = [168, 6, 197, 195, 5, 4, 45, 275];
const BAJO_OJO_I = [111, 117, 118, 119, 120, 121, 128, 245, 233, 232, 231, 230, 229, 228];
const BAJO_OJO_D = [340, 346, 347, 348, 349, 350, 357, 465, 453, 452, 451, 450, 449, 448];

export function analizarPiel(img, p) {
  const mi = zona(img, p, MEJILLA_I); const md = zona(img, p, MEJILLA_D);
  const fr = zona(img, p, FRENTE); const nz = zona(img, p, NARIZ);
  const bi = zona(img, p, BAJO_OJO_I); const bd = zona(img, p, BAJO_OJO_D);
  if (!mi || !md || !fr || !nz) return null;
  const mej = { L: (mi.L + md.L) / 2, a: (mi.a + md.a) / 2, textura: (mi.textura + md.textura) / 2, dL: (mi.dL + md.dL) / 2 };
  const brilloT = (fr.brillo + nz.brillo) / 2;
  const ojeras = bi && bd ? mej.L - (bi.L + bd.L) / 2 : 0;
  const hallazgos = [];
  if (brilloT > 0.05) hallazgos.push('grasa');
  else if (brilloT < 0.005 && mej.textura > 5.5) hallazgos.push('seca');
  if (mej.a > 17) hallazgos.push('rojeces');
  if (mej.textura > 6.5) hallazgos.push('textura');
  if (mej.dL > 7.5 || Math.abs(mi.L - md.L) > 7) hallazgos.push('manchas');
  if (ojeras > 9) hallazgos.push('ojeras');
  const tipo = hallazgos.includes('grasa') ? (mej.textura < 5 ? 'mixta' : 'grasa') : hallazgos.includes('seca') ? 'seca' : 'normal';
  return {
    tipo,
    hallazgos,
    medidas: { brilloZonaT: Math.round(brilloT * 1000) / 10, rojez: Math.round(mej.a * 10) / 10, textura: Math.round(mej.textura * 10) / 10, uniformidad: Math.round(mej.dL * 10) / 10, ojeras: Math.round(ojeras * 10) / 10 },
  };
}

// ───────── Cabello ─────────
// Mira la franja sobre la frente: si tiene color de piel hay poco cabello (o entradas);
// si no, mide la textura (líneas ordenadas = liso; enredadas = rizado/afro) y el color.
export function analizarCabello(img, p) {
  const { width: w, height: h, data } = img;
  const X = (i) => p[i].x * w; const Y = (i) => p[i].y * h;
  const largo = Math.abs(Y(152) - Y(10));
  const xi = Math.max(1, Math.round(Math.min(X(103), X(67)))); const xd = Math.min(w - 2, Math.round(Math.max(X(332), X(297))));
  const yTop = Math.max(1, Math.round(Y(10) - largo * 0.45)); const yBot = Math.max(2, Math.round(Y(10) - largo * 0.04));
  const piel = zona(img, p, FRENTE);
  if (!piel || yBot - yTop < 6 || xd - xi < 6) return null;
  let n = 0; let comoPiel = 0; let sL = 0; let sa = 0; let sb = 0;
  let jxx = 0; let jyy = 0; let jxy = 0; let energia = 0;
  const gris = (x, y) => { const i = (y * w + x) * 4; return (data[i] + data[i + 1] + data[i + 2]) / 3; };
  for (let y = yTop + 1; y < yBot - 1; y += 2) {
    for (let x = xi + 1; x < xd - 1; x += 2) {
      const i = (y * w + x) * 4;
      const [L, a, b] = aLab(data[i], data[i + 1], data[i + 2]);
      const dPiel = Math.hypot(L - piel.L, a - piel.a, b - piel.b);
      n += 1;
      if (dPiel < 14) { comoPiel += 1; continue; }
      sL += L; sa += a; sb += b;
      const gx = gris(x + 1, y) - gris(x - 1, y); const gy = gris(x, y + 1) - gris(x, y - 1);
      jxx += gx * gx; jyy += gy * gy; jxy += gx * gy; energia += Math.abs(gx) + Math.abs(gy);
    }
  }
  const pelo = n - comoPiel;
  const cobertura = n ? pelo / n : 0;
  if (cobertura < 0.25) return { tipo: null, cobertura: Math.round(cobertura * 100), entradas: true, color: null, nota: 'Poco cabello visible sobre la frente (rapado, entradas o calvicie).' };
  const L = sL / pelo;
  const coherencia = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / (jxx + jyy + 1e-6); // 1 = líneas ordenadas
  const detalle = energia / pelo;
  let tipo;
  if (coherencia > 0.42) tipo = 'liso';
  else if (coherencia > 0.28) tipo = 'ondulado';
  else if (detalle > 22) tipo = 'afro';
  else tipo = 'rizado';
  const color = L < 22 ? 'negro' : L < 34 ? 'castaño oscuro' : L < 48 ? 'castaño' : (sb / pelo) > 18 ? 'rubio' : 'gris o canoso';
  return {
    tipo,
    cobertura: Math.round(cobertura * 100),
    entradas: cobertura < 0.55,
    color,
    medidas: { coherencia: Math.round(coherencia * 100) / 100, detalle: Math.round(detalle * 10) / 10, luminosidad: Math.round(L) },
  };
}

// Recorta una imagen alrededor del rostro (para guardar una foto liviana en la ficha).
export function recorteRostro(fuente, p, w, h, { lado = 520, calidad = 0.72, espejo = false } = {}) {
  const xs = p.map((q) => q.x * w); const ys = p.map((q) => q.y * h);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2; const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const t = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.75;
  const c = document.createElement('canvas');
  c.width = lado; c.height = Math.round(lado * 1.2);
  const g = c.getContext('2d');
  g.fillStyle = '#0b1020'; g.fillRect(0, 0, c.width, c.height);
  const sw = t; const sh = t * 1.2;
  if (espejo) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(fuente, cx - sw / 2, cy - sh / 2 - t * 0.08, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', calidad);
}
