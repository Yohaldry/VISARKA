// Motor de la Mesa de Oro (XAU/USD). Funciones puras: reciben velas cerradas y devuelven el análisis.
// La MISMA lógica sirve para el aviso en vivo y para la prueba histórica, y en cada vela solo se usa
// lo que ya se sabía en ese momento (un pivote cuenta desde que queda confirmado, no antes).
// Vela: { t (segundos, apertura), o, h, l, c }.

export const ESTRATEGIAS = [
  { id: 'barrido', nombre: 'Barrido + giro', corto: 'BG', color: '#a78bfa', ayuda: 'El precio barre un máximo o mínimo, cambia la estructura y se entra en el retroceso.' },
  { id: 'fibo', nombre: 'Fibonacci + tendencia', corto: 'FT', color: '#fbbf24', ayuda: 'Retroceso al 50%–61,8% a favor de la tendencia de 1 hora.' },
  { id: 'retest', nombre: 'Ruptura + retesteo', corto: 'RR', color: '#38bdf8', ayuda: 'Rompe un nivel con cierre, vuelve a probarlo y lo respeta.' },
  { id: 'falsa', nombre: 'Falsa ruptura', corto: 'FR', color: '#fb7185', ayuda: 'En mercado lateral, sale del rango, no se sostiene y regresa.' },
];
export const REGLAS = { objetivoR: 2, maxDia: 3, perdidasSeguidas: 2, velasMax: 36, stopMinAtr: 0.8, costoMax: 0.2 };
const HUECO = 1800; // un salto mayor a 30 min es cierre de mercado
const HORA_BOGOTA = 5 * 3600;
export const diaBogota = (t) => Math.floor((t - HORA_BOGOTA) / 86400);

const ema = (v, n) => { const k = 2 / (n + 1); let e = v[0]; return v.map((x, i) => (e = i ? x * k + e * (1 - k) : x)); };
function atrDe(velas, n) {
  let a = 0;
  return velas.map((v, i) => {
    const tr = i ? Math.max(v.h - v.l, Math.abs(v.h - velas[i - 1].c), Math.abs(v.l - velas[i - 1].c)) : v.h - v.l;
    a = i < n ? (a * i + tr) / (i + 1) : (a * (n - 1) + tr) / n;
    return a;
  });
}
function rsiDe(c, n = 14) {
  let g = 0; let p = 0;
  return c.map((x, i) => {
    if (!i) return 50;
    const d = x - c[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n; p = (p * (n - 1) + Math.max(-d, 0)) / n;
    return p === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / p);
  });
}
// Pivotes: extremo entre k velas a cada lado. `en` = vela en la que queda confirmado.
function pivotes(velas, k, campo, signo) {
  const r = [];
  for (let i = k; i < velas.length - k; i++) {
    const x = velas[i][campo] * signo; let ok = true;
    for (let j = 1; j <= k && ok; j++) if (velas[i - j][campo] * signo >= x || velas[i + j][campo] * signo > x) ok = false;
    if (ok) r.push({ i, p: velas[i][campo], en: i + k });
  }
  return r;
}
function ultimos(lista, i, n) {
  let a = 0; let b = lista.length;
  while (a < b) { const m = (a + b) >> 1; if (lista[m].en <= i) a = m + 1; else b = m; }
  return lista.slice(Math.max(0, a - n), a);
}

// Horario de Nueva York según el cambio de hora de EE. UU., con caché por día.
const cacheNY = new Map();
const fmtNY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' });
function minutosNY(t) {
  const dia = Math.floor(t / 86400);
  if (!cacheNY.has(dia)) cacheNY.set(dia, (12 - Number(fmtNY.format(new Date((dia * 86400 + 43200) * 1000)))) * 60);
  return (((Math.floor(t / 60) % 1440) - cacheNY.get(dia)) + 1440) % 1440;
}
export const enSesion = (t) => { const h = (t % 86400) / 3600; return h >= 7 && h < 20; };
// Franjas en las que suelen salir datos fuertes de EE. UU. No es un calendario: no conoce el evento de cada día.
export function enNoticias(t) {
  const m = minutosNY(t);
  const miercoles = new Date(t * 1000).getUTCDay() === 3;
  return (m >= 505 && m < 530) || (miercoles && m >= 835 && m < 880);
}

export function preparar(velas) {
  const c = velas.map((v) => v.c);
  // Sesgo de 1 hora: en cada vela cuenta solo la última hora ya terminada.
  const horas = [];
  for (const v of velas) {
    const t = Math.floor(v.t / 3600); const u = horas[horas.length - 1];
    if (!u || u.t !== t) horas.push({ t, o: v.o, h: v.h, l: v.l, c: v.c });
    else { u.h = Math.max(u.h, v.h); u.l = Math.min(u.l, v.l); u.c = v.c; }
  }
  const ch = horas.map((x) => x.c); const e20 = ema(ch, 20); const e50 = ema(ch, 50); const ah = atrDe(horas, 14);
  const sesgoHora = horas.map((x, i) => {
    if (i < 30 || Math.abs(e20[i] - e50[i]) < 0.3 * ah[i]) return 0;
    return e20[i] > e50[i] && x.c > e50[i] ? 1 : e20[i] < e50[i] && x.c < e50[i] ? -1 : 0;
  });
  let k = 0;
  const sesgo = velas.map((v) => { const t = Math.floor(v.t / 3600); while (horas[k].t < t) k++; return k ? sesgoHora[k - 1] : 0; });
  // Máximo y mínimo del día anterior.
  const dias = []; const diaDe = [];
  for (const v of velas) {
    const d = diaBogota(v.t); const u = dias[dias.length - 1];
    if (!u || u.d !== d) dias.push({ d, h: v.h, l: v.l }); else { u.h = Math.max(u.h, v.h); u.l = Math.min(u.l, v.l); }
    diaDe.push(dias.length - 1);
  }
  return {
    velas, sesgo, dias, diaDe, ema9: ema(c, 9), ema21: ema(c, 21), atr: atrDe(velas, 14), atrLargo: atrDe(velas, 100), rsi: rsiDe(c),
    altos: pivotes(velas, 5, 'h', 1), bajos: pivotes(velas, 5, 'l', -1), altosMen: pivotes(velas, 2, 'h', 1), bajosMen: pivotes(velas, 2, 'l', -1),
  };
}

// Vista «como si fuera compra»: en ventas se invierte el signo y sirve la misma regla.
function vista(x, d) {
  const { velas } = x; const s = (l) => l.map((p) => ({ ...p, p: p.p * d }));
  return {
    O: (j) => velas[j].o * d, C: (j) => velas[j].c * d,
    H: (j) => (d > 0 ? velas[j].h : -velas[j].l), L: (j) => (d > 0 ? velas[j].l : -velas[j].h),
    techos: (i, n) => s(ultimos(d > 0 ? x.altos : x.bajos, i, n)), pisos: (i, n) => s(ultimos(d > 0 ? x.bajos : x.altos, i, n)),
    techosMen: (i, n) => s(ultimos(d > 0 ? x.altosMen : x.bajosMen, i, n)),
    pisoAyer: (i) => { const a = x.dias[x.diaDe[i] - 1]; return a ? (d > 0 ? a.l : -a.h) : null; },
  };
}
const minL = (v, a, b) => { let m = Infinity; for (let j = a; j <= b; j++) m = Math.min(m, v.L(j)); return m; };
const maxH = (v, a, b) => { let m = -Infinity; for (let j = a; j <= b; j++) m = Math.max(m, v.H(j)); return m; };
const rechazo = (v, i) => { const cu = v.C(i) - v.O(i); return cu > 0 && (Math.min(v.O(i), v.C(i)) - v.L(i) >= cu * 0.6 || v.C(i) > v.H(i - 1)); };

function barrido(x, i, d) {
  const v = vista(x, d); const atr = x.atr[i]; const ch = [false, false, false, false, false];
  const txt = ['Nivel de liquidez cercano', 'El precio lo barre y no continúa', 'Cambio de estructura (MSS)', 'Retroceso con vela a favor', 'Espacio de 1:2 hasta el siguiente nivel'];
  const niveles = v.pisos(i, 5).map((p) => ({ p: p.p, desde: p.en, i: p.i }));
  const ayer = v.pisoAyer(i); if (ayer != null) niveles.push({ p: ayer, desde: 0, i: -1 });
  let nivel; let sl; let clave; let zona;
  if (niveles.some((n) => Math.abs(v.C(i) - n.p) < 4 * atr)) ch[0] = true;
  for (let j = i - 1; j >= i - 15 && !ch[1]; j--) for (const n of niveles) {
    if (n.desde >= j || !(v.L(j) < n.p && v.C(j) > n.p)) continue;
    if (n.i >= 0 && minL(v, n.i + 1, j - 1) < n.p) continue;
    ch[0] = true; ch[1] = true; nivel = n.p; clave = `b${j}`;
    const ext = minL(v, j, i); const ref = v.techosMen(j, 1)[0];
    if (!ref || v.C(i) < n.p) break;
    if (ref.p > ext) zona = [ext + 0.3 * (ref.p - ext), ref.p - 0.38 * (ref.p - ext) + 0.8 * atr]; // aún debe romper la estructura y retroceder
    let m = 0; for (let q = j + 1; q <= i && !m; q++) if (v.C(q) > ref.p) m = q;
    if (!m) break;
    ch[2] = true; sl = ext - 0.15 * atr;
    const pico = maxH(v, m, i); zona = [ext + 0.3 * (pico - ext), pico - 0.38 * (pico - ext) + 0.8 * atr];
    ch[3] = i > m && v.L(i) <= pico - 0.38 * (pico - ext) && v.C(i) > v.O(i);
    const r = v.C(i) - sl; const op = v.techos(i, 6).map((p) => p.p).filter((p) => p > v.C(i) + 0.3 * atr);
    ch[4] = ch[3] && (!op.length || Math.max(...op) >= v.C(i) + 2 * r);
    break;
  }
  return { txt, ch, sl, nivel, clave, zona };
}

function fibo(x, i, d) {
  const v = vista(x, d); const atr = x.atr[i]; const ch = [false, false, false, false, false];
  const txt = ['Tendencia clara en 1 hora', 'Impulso marcado', 'Retroceso al 50%–61,8%', 'Vela de rechazo', 'Espacio de 1:2 dentro de la extensión'];
  ch[0] = x.sesgo[i] === d;
  const b = v.techos(i, 1)[0]; if (!b) return { txt, ch };
  const a = v.pisos(i, 6).filter((p) => p.i < b.i).pop(); if (!a) return { txt, ch };
  const tramo = b.p - a.p; ch[1] = tramo >= 3 * atr && maxH(v, b.i + 1, i) <= b.p;
  const f = (n) => b.p - n * tramo; let roto = false;
  for (let j = b.i + 1; j <= i; j++) if (v.C(j) < f(0.786)) roto = true;
  const fondo = minL(v, b.i + 1, i);
  ch[2] = ch[1] && !roto && fondo <= f(0.5) && v.C(i) > f(0.7);
  ch[3] = ch[2] && rechazo(v, i) && Math.min(v.L(i), v.L(i - 1)) <= f(0.45);
  const sl = Math.min(fondo, f(0.786)) - 0.1 * atr;
  ch[4] = ch[3] && v.C(i) + 2 * (v.C(i) - sl) <= f(-0.272);
  return { txt, ch, sl, nivel: f(0.5), nivel2: f(0.618), clave: `f${b.i}`, zona: ch[0] && ch[1] && !roto ? [f(0.65), f(0.45) + 0.3 * atr] : null };
}

function retest(x, i, d) {
  const v = vista(x, d); const atr = x.atr[i]; const ch = [false, false, false, false];
  const txt = ['Nivel con varios toques', 'Cierre de vela fuera del nivel', 'Regresa a probar el nivel', 'Rechazo confirmado'];
  const t = v.techos(i, 8); let nivel; let toque;
  for (let q = t.length - 1; q > 0 && nivel == null; q--) for (let w = q - 1; w >= 0; w--) if (Math.abs(t[q].p - t[w].p) < 0.6 * atr) { nivel = Math.max(t[q].p, t[w].p); toque = t[q]; break; }
  if (nivel == null) return { txt, ch };
  ch[0] = true; let j = 0;
  for (let q = Math.max(toque.en, i - 20); q < i; q++) if (v.C(q) > nivel + 0.1 * atr && v.C(q - 1) <= nivel) j = q;
  if (!j) return { txt, ch, nivel, zona: v.C(i) <= nivel || v.C(i - 1) <= nivel ? [nivel + 0.2 * atr, nivel + 1.5 * atr] : null };
  ch[1] = true; let dentro = false;
  for (let q = j + 1; q <= i; q++) if (v.C(q) < nivel - 0.1 * atr) dentro = true;
  ch[2] = !dentro && Math.min(v.L(i), i - 1 > j ? v.L(i - 1) : Infinity) <= nivel + 0.3 * atr;
  ch[3] = ch[2] && v.C(i) > nivel && rechazo(v, i);
  return { txt, ch, sl: Math.min(nivel, minL(v, j + 1, i)) - 0.3 * atr, nivel, clave: `r${j}`, zona: dentro ? null : [nivel + 0.2 * atr, nivel + 1.5 * atr] };
}

function falsa(x, i, d) {
  const v = vista(x, d); const atr = x.atr[i]; const ch = [false, false, false, false, false];
  const txt = ['Mercado lateral en 1 hora', 'El precio atraviesa el borde del rango', 'No se sostiene fuera', 'Recupera el nivel con claridad', 'Espacio de 1:2 dentro del rango'];
  ch[0] = x.sesgo[i] === 0;
  const piso = minL(v, i - 60, i - 4); const techo = maxH(v, i - 60, i - 4); let j = 0;
  for (let q = i - 1; q >= i - 3 && !j; q--) if (v.L(q) < piso) j = q;
  const zona = ch[0] && techo - piso > 3 * atr ? [piso, piso + 1.1 * atr] : null;
  if (!j) return { txt, ch, nivel: piso, zona };
  ch[1] = true; ch[2] = v.C(i) > piso; ch[3] = v.C(i) > piso + 0.2 * atr && v.C(i) > v.O(i);
  const sl = minL(v, j, i) - 0.15 * atr;
  ch[4] = ch[3] && v.C(i) + 2 * (v.C(i) - sl) <= techo;
  return { txt, ch, sl, nivel: piso, clave: `x${j}`, zona };
}
const DETECTORES = { barrido, fibo, retest, falsa };
export const INICIO = 120;

function evaluar(x, i, id, d) {
  const r = DETECTORES[id](x, i, d); const listo = r.ch.every(Boolean); let sl = r.sl == null ? null : r.sl * d;
  const c = x.velas[i].c;
  if (sl != null && Math.abs(c - sl) < REGLAS.stopMinAtr * x.atr[i]) sl = c - d * REGLAS.stopMinAtr * x.atr[i];
  return { id, dir: d, listo, sl, nivel: r.nivel == null ? null : r.nivel * d, nivel2: r.nivel2 == null ? null : r.nivel2 * d, clave: `${id}${d}${r.clave}`, zona: r.zona ? [r.zona[0] * d, r.zona[1] * d].sort((p, q) => p - q) : null, checks: r.txt.map((txt, q) => ({ txt, ok: r.ch[q] })), hechas: r.ch.filter(Boolean).length };
}
// Las 4 estrategias en la vela i; de cada una, la dirección que va más adelantada.
export const estrategiasEn = (x, i) => ESTRATEGIAS.map(({ id }) => {
  const a = evaluar(x, i, id, 1); const b = evaluar(x, i, id, -1);
  if (a.listo !== b.listo) return a.listo ? a : b;
  return b.hechas > a.hechas || (b.hechas === a.hechas && x.sesgo[i] < 0) ? b : a;
});

// Zonas donde nacería la próxima alerta si el precio llega y confirma: a lo sumo una de compra y una de venta.
// Solo se proponen si lo que no depende del precio (tendencia, rango, nivel) ya se cumple. Es una condición, no un pronóstico.
export const ZONA_MAX = 5; // en rangos medios de vela (ATR)
export function zonasEn(x, i, { activas = ESTRATEGIAS.map((e) => e.id), usadas = null } = {}) {
  const c = x.velas[i].c; const atr = x.atr[i];
  return [1, -1].map((d) => {
    const l = [];
    for (const { id } of ESTRATEGIAS) {
      if (!activas.includes(id)) continue; const e = evaluar(x, i, id, d);
      if (!e.zona || e.listo || (usadas && usadas.has(e.clave))) continue;
      const lejos = c > e.zona[1] ? c - e.zona[1] : c < e.zona[0] ? e.zona[0] - c : 0; if (lejos > ZONA_MAX * atr) continue;
      const avance = e.hechas / e.checks.length; l.push({ id, dir: d, lo: e.zona[0], hi: e.zona[1], hechas: e.hechas, de: e.checks.length, falta: e.checks.find((q) => !q.ok)?.txt || '', orden: avance - (0.12 * lejos) / atr });
    }
    return l.sort((a, b) => b.orden - a.orden)[0] || null;
  }).filter(Boolean);
}

// Los 10 agentes. Seis opinan sobre la dirección (1 compra, -1 venta, 0 neutral) y cuatro son filtros (ok).
const num = (n, d = 2) => n.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
export function agentesEn(x, i, spread, todoElDia = true, continuo = false) {
  const v = x.velas[i]; const atr = x.atr[i]; const rsi = x.rsi[i];
  const a = ultimos(x.altosMen, i, 2); const b = ultimos(x.bajosMen, i, 2);
  const est = a.length < 2 || b.length < 2 ? 0 : a[1].p > a[0].p && b[1].p > b[0].p ? 1 : a[1].p < a[0].p && b[1].p < b[0].p ? -1 : 0;
  let liq = 0;
  for (let j = i; j > i - 6 && !liq; j--) {
    if (ultimos(x.bajos, j - 1, 4).some((p) => x.velas[j].l < p.p && x.velas[j].c > p.p)) liq = 1;
    else if (ultimos(x.altos, j - 1, 4).some((p) => x.velas[j].h > p.p && x.velas[j].c < p.p)) liq = -1;
  }
  const velaDir = rechazo(vista(x, 1), i) ? 1 : rechazo(vista(x, -1), i) ? -1 : 0;
  const rel = atr / x.atrLargo[i]; const dif = x.ema9[i] - x.ema21[i]; const ritmo = Math.abs(dif) < 0.1 * atr ? 0 : Math.sign(dif);
  const cierre = v.t + (i ? Math.min(v.t - x.velas[i - 1].t, 300) : 60);
  const costo = spread / Math.max(1.2 * atr, 1e-9);
  const lado = (n, s, b2, z) => (n > 0 ? s : n < 0 ? b2 : z);
  return [
    { id: 'tendencia', nombre: 'Tendencia 1 h', voto: x.sesgo[i], dato: lado(x.sesgo[i], 'alcista', 'bajista', 'lateral') },
    { id: 'ritmo', nombre: 'Medias 9/21', voto: ritmo, dato: lado(ritmo, 'suben', 'bajan', 'juntas') },
    { id: 'estructura', nombre: 'Estructura', voto: est, dato: lado(est, 'máximos crecientes', 'mínimos decrecientes', 'sin definir') },
    { id: 'liquidez', nombre: 'Liquidez', voto: liq, dato: lado(liq, 'barrió mínimos', 'barrió máximos', 'sin barridos') },
    { id: 'impulso', nombre: 'Impulso RSI', voto: rsi > 55 ? 1 : rsi < 45 ? -1 : 0, dato: `RSI ${Math.round(rsi)}` },
    { id: 'velas', nombre: 'Velas', voto: velaDir, dato: lado(velaDir, 'rechazo abajo', 'rechazo arriba', 'sin rechazo') },
    { id: 'volatilidad', nombre: 'Volatilidad', filtro: true, ok: rel > 0.5 && rel < 2.5, dato: `rango ${continuo ? '' : '$'}${num(atr)}` },
    { id: 'horario', nombre: 'Horario', filtro: true, ok: continuo || todoElDia || enSesion(cierre), dato: continuo ? 'abierto 24 horas' : enSesion(cierre) ? 'Londres / N. York' : todoElDia ? 'sesión tranquila' : 'fuera de sesión' },
    { id: 'noticias', nombre: 'Franja de noticias', filtro: true, ok: continuo || !enNoticias(cierre), dato: continuo ? 'no le afectan' : enNoticias(cierre) ? 'hora de datos EE. UU.' : 'despejada' },
    { id: 'costo', nombre: 'Costo', filtro: true, ok: costo <= REGLAS.costoMax, dato: `spread ${continuo ? '' : '$'}${num(spread)}` },
  ];
}
export function consenso(agentes, dir) {
  const v = agentes.filter((a) => !a.filtro); return v.filter((a) => a.voto === dir).length / v.length;
}

// Señales completas de toda la historia (se calculan una vez; luego simular es barato).
export function buscarSenales(x) {
  const r = [];
  for (let i = INICIO; i < x.velas.length; i++) for (const { id } of ESTRATEGIAS) for (const d of [1, -1]) {
    const e = evaluar(x, i, id, d); if (e.listo) r.push({ ...e, i });
  }
  return r;
}

// Opera las señales vela por vela: entra en la apertura siguiente, una posición a la vez, descuenta el spread
// y, si en una misma vela se tocan stop y objetivo, cuenta como pérdida.
export function simular(x, senales, { spread = 0.3, activas = ESTRATEGIAS.map((e) => e.id), capital = 100, riesgo = 1, todoElDia = true, freno = false, objetivo = REGLAS.objetivoR, continuo = false } = {}) {
  const { velas } = x; const ops = []; const registro = []; const usadas = new Set();
  let saldo = capital; let pos = null; let dia = null; let hoy = 0; let seguidas = 0; let q = 0; let pico = capital; let caida = 0;
  const nuevoDia = (t) => { const d = diaBogota(t); if (d !== dia) { dia = d; hoy = 0; seguidas = 0; } };
  const cerrar = (i, precio, motivo) => {
    const r = ((precio - pos.entrada) * pos.dir - spread) / pos.r; const usd = saldo * (riesgo / 100) * r; saldo += usd;
    pico = Math.max(pico, saldo); caida = Math.max(caida, 1 - saldo / pico);
    const op = { ...pos, sale: i, precioSalida: precio, resultado: r, usd, motivo, tSale: velas[i].t }; ops.push(op);
    registro.push({ tipo: r > 0 ? 'gana' : 'pierde', t: velas[i].t, ...op }); seguidas = r > 0 ? 0 : seguidas + 1; pos = null;
  };
  let bloqueo = null; const n = velas.length;
  for (let i = INICIO; i < n; i++) {
    const v = velas[i]; nuevoDia(v.t);
    if (pos && i >= pos.desde) {
      const tocaSl = pos.dir > 0 ? v.l <= pos.sl : v.h >= pos.sl; const tocaTp = pos.dir > 0 ? v.h >= pos.tp : v.l <= pos.tp;
      const hueco = i + 1 < n && velas[i + 1].t - v.t > HUECO;
      if (tocaSl) cerrar(i, pos.dir > 0 ? Math.min(pos.sl, v.o) : Math.max(pos.sl, v.o), 'tocó el stop');
      else if (tocaTp) cerrar(i, pos.tp, 'llegó al objetivo');
      else if (hueco) cerrar(i, v.c, 'cierre del mercado');
      else if (i - pos.desde >= REGLAS.velasMax) cerrar(i, v.c, 'se agotó el tiempo');
    }
    bloqueo = null;
    while (q < senales.length && senales[q].i < i) q++;
    for (; q < senales.length && senales[q].i === i; q++) {
      const s = senales[q]; if (pos || !activas.includes(s.id) || usadas.has(s.clave)) continue;
      if (i + 1 < n && velas[i + 1].t - v.t > HUECO) continue;
      const entrada = i + 1 < n ? velas[i + 1].o : v.c; const r = (entrada - s.sl) * s.dir;
      if (r <= 0) continue;
      const ag = agentesEn(x, i, spread, todoElDia, continuo); const malo = ag.find((a) => a.filtro && !a.ok && a.id !== 'costo'); // el costo se mide abajo con el stop real
      let motivo = malo ? `${malo.nombre}: ${malo.dato}` : null;
      if (!motivo && spread / r > REGLAS.costoMax) motivo = 'el spread se come la operación';
      if (!motivo && freno && hoy >= REGLAS.maxDia) motivo = `ya van ${REGLAS.maxDia} operaciones hoy`;
      if (!motivo && freno && seguidas >= REGLAS.perdidasSeguidas) motivo = `${REGLAS.perdidasSeguidas} pérdidas seguidas hoy`;
      usadas.add(s.clave);
      if (motivo) { bloqueo = { ...s, motivo }; registro.push({ tipo: 'bloqueo', t: v.t, id: s.id, dir: s.dir, motivo }); continue; }
      pos = { id: s.id, dir: s.dir, desde: i + 1, tEntra: i + 1 < n ? velas[i + 1].t : null, tSenal: v.t, entrada, sl: s.sl, r, tp: entrada + s.dir * objetivo * r, nivel: s.nivel, consenso: consenso(ag, s.dir), checks: s.checks };
      hoy++; registro.push({ tipo: 'entrada', t: v.t, ...pos });
    }
  }
  return { ops, registro, usadas, pos, saldo, capital, caida, bloqueo, hoy, seguidas, parado: freno && (hoy >= REGLAS.maxDia || seguidas >= REGLAS.perdidasSeguidas) };
}

// Resumen honesto: además del promedio por operación (en R), su margen de error al 95%.
export function estadisticas(ops) {
  const n = ops.length; if (!n) return { n: 0, ganadas: 0, acierto: 0, media: 0, margen: 0, total: 0, juicio: 'sin' };
  const rs = ops.map((o) => o.resultado); const total = rs.reduce((a, b) => a + b, 0); const media = total / n;
  const margen = n > 1 ? 1.96 * Math.sqrt(rs.reduce((a, r) => a + (r - media) ** 2, 0) / (n - 1) / n) : Infinity;
  const ganadas = rs.filter((r) => r > 0).length;
  const juicio = n < 30 ? 'pocas' : media + margen < 0 ? 'pierde' : media - margen > 0 && n >= 100 ? 'ventaja' : 'dudosa';
  return { n, ganadas, acierto: ganadas / n, media, margen, total, juicio };
}

// Tamaño: 1 lote de oro = 100 onzas (contrato habitual; se confirma en MetaTrader). Lote mínimo 0,01.
export function tamano({ capital, riesgo, distancia, spread, onzas = 100, minimo = 0.01 }) {
  const dinero = capital * riesgo / 100; const porLote = (distancia + spread) * onzas;
  const ideal = dinero / porLote; const lotes = Math.floor(ideal / minimo + 1e-9) * minimo; const perdidaMinima = porLote * minimo;
  return { dinero, ideal, lotes, alcanza: lotes >= minimo, perdidaMinima, pctMinimo: (perdidaMinima / capital) * 100, capitalNecesario: perdidaMinima / (riesgo / 100) };
}
