import { useEffect, useState } from 'react';

// Países donde opera VISARKA y la moneda en que se llevan las cuentas.
// Venezuela trabaja en dólares y muestra la conversión a bolívares.
export const PAISES = [
  { id: 'Colombia', iso: 'CO', indicativo: '57', moneda: 'COP', bandera: '🇨🇴', etiquetaEstado: 'Departamento' },
  { id: 'Venezuela', iso: 'VE', indicativo: '58', moneda: 'USD', bandera: '🇻🇪', etiquetaEstado: 'Estado', conversion: 'VES' },
  { id: 'Estados Unidos', iso: 'US', indicativo: '1', moneda: 'USD', bandera: '🇺🇸', etiquetaEstado: 'Estado' },
  { id: 'México', iso: 'MX', indicativo: '52', moneda: 'MXN', bandera: '🇲🇽', etiquetaEstado: 'Estado' },
];

const ALIAS = { 'estados unidos (ee.uu.)': 'Estados Unidos', 'ee.uu.': 'Estados Unidos', usa: 'Estados Unidos', 'united states': 'Estados Unidos', mexico: 'México', 'méxico': 'México', mx: 'México' };
export function paisDe(nombre) {
  const n = String(nombre || '').trim();
  const real = ALIAS[n.toLowerCase()] || n;
  return PAISES.find((p) => p.id.toLowerCase() === real.toLowerCase()) || PAISES[0];
}
export const monedaDePais = (pais) => paisDe(pais).moneda;
// Número para WhatsApp: a un celular local (10 dígitos, o 11 con 0 en Venezuela) le pone el indicativo del país.
// País del panel que se está viendo (lo fija el panel al cargar el perfil); se usa cuando no se indica otro.
let paisActual = '';
export const fijarPais = (p) => { paisActual = p || ''; };
export function numeroWhatsApp(tel, pais = paisActual) {
  let d = String(tel || '').replace(/\D/g, '');
  const { indicativo } = paisDe(pais || paisActual);
  if (indicativo === '58' && d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.length === 10 ? `${indicativo}${d}` : d;
}

export const paisActivo = () => paisActual;
// Celular local (sin indicativo) para el país dado o el del panel/enlace activo:
// quita el indicativo de ese país y, en Venezuela, el 0 inicial (0412… → 412…).
// Un número de otro país escrito con su indicativo se deja completo.
export function telefonoLocal(tel, pais = paisActual) {
  const d = String(tel || '').replace(/\D/g, '');
  const { indicativo } = paisDe(pais);
  if (d.length === indicativo.length + 10 && d.startsWith(indicativo)) return d.slice(indicativo.length);
  if (indicativo === '58' && d.length === 11 && d.startsWith('0')) return d.slice(1);
  return d;
}
// País al que pertenece un número guardado: el base si es local, o el de su indicativo si es de otro país.
export function paisDelTelefono(tel, paisBase = paisActual) {
  const base = paisDe(paisBase);
  const crudo = String(tel || '').trim();
  const d = crudo.replace(/\D/g, '');
  // Escrito con «+»: manda el indicativo, aunque el número aún esté incompleto.
  if (crudo.startsWith('+')) return [...PAISES].sort((x, y) => y.indicativo.length - x.indicativo.length).find((p) => d.startsWith(p.indicativo)) || base;
  if (d.length <= 10 || (d.length === 11 && d.startsWith('0'))) return base;
  return PAISES.find((p) => p.id !== base.id && d.startsWith(p.indicativo) && d.length === p.indicativo.length + 10) || base;
}
export const ejemploCelular = (pais) => ({ VE: '412 000 0000', US: '305 000 0000', MX: '55 0000 0000' }[paisDe(pais).iso] || '300 000 0000');

// Moneda activa del panel que se está viendo (la fija el panel al cargar el perfil).
let actual = 'COP';
export const fijarMoneda = (m) => { actual = m || 'COP'; };
export const moneda = () => actual;
// Tasa del día (Bs por 1 dólar) que fija el establecimiento en Venezuela; la usa su link de reserva.
let tasaFija = null;
export const fijarTasaBs = (t) => { tasaFija = Number(t) > 0 ? Number(t) : null; };
export const tasaBsFija = () => tasaFija;
export const fmtBs = (usd, t = tasaFija) => `Bs ${(Number(usd || 0) * t).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function fmtDinero(n, m = actual) {
  const v = Number(n) || 0;
  if (m === 'USD') return `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })} USD`;
  if (m === 'MXN') return `$${v.toLocaleString('es-MX', { maximumFractionDigits: 2 })} MXN`;
  if (m === 'VES') return `Bs ${v.toLocaleString('es-VE', { maximumFractionDigits: 2 })}`;
  return `$${Math.round(v).toLocaleString('es-CO')} COP`;
}

// Tasa del dólar en bolívares, guardada por día en el navegador.
const FUENTES = [
  ['https://open.er-api.com/v6/latest/USD', (j) => j?.rates?.VES],
  ['https://api.exchangerate-api.com/v4/latest/USD', (j) => j?.rates?.VES],
  ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', (j) => j?.usd?.ves],
];
export function useTasaBs(activa = true) {
  const hoy = new Date().toLocaleDateString('en-CA');
  const [tasa, setTasa] = useState(() => {
    try { const g = JSON.parse(localStorage.getItem('vk_tasa_ves') || 'null'); return g?.fecha === hoy ? g.valor : null; } catch { return null; }
  });
  useEffect(() => {
    if (!activa || tasa) return undefined;
    let vivo = true;
    (async () => {
      for (const [url, leer] of FUENTES) {
        try {
          const r = await fetch(url);
          if (!r.ok) continue;
          const v = Number(leer(await r.json()));
          if (v > 0) {
            if (vivo) setTasa(v);
            try { localStorage.setItem('vk_tasa_ves', JSON.stringify({ fecha: hoy, valor: v })); } catch { /* sin almacenamiento */ }
            return;
          }
        } catch { /* probar la siguiente fuente */ }
      }
    })();
    return () => { vivo = false; };
  }, [activa, tasa, hoy]);
  return tasa;
}

// Tasas del dólar para comparar montos de distintos países (ranking mundial).
// Valor = cuántas unidades de esa moneda vale 1 USD. Se guarda por día; si no hay internet usa valores de respaldo.
const RESPALDO_TASAS = { USD: 1, COP: 4000, MXN: 18, VES: 40 };
const FUENTES_TASAS = [
  ['https://open.er-api.com/v6/latest/USD', (j) => j?.rates],
  ['https://api.exchangerate-api.com/v4/latest/USD', (j) => j?.rates],
  ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', (j) => j?.usd && Object.fromEntries(Object.entries(j.usd).map(([k, v]) => [k.toUpperCase(), v]))],
];
export function useTasasUSD(activa = true) {
  const hoy = new Date().toLocaleDateString('en-CA');
  const [tasas, setTasas] = useState(() => {
    try { const g = JSON.parse(localStorage.getItem('vk_tasas_usd') || 'null'); return g?.fecha === hoy ? g.valor : null; } catch { return null; }
  });
  useEffect(() => {
    if (!activa || tasas) return undefined;
    let vivo = true;
    (async () => {
      for (const [url, leer] of FUENTES_TASAS) {
        try {
          const r = await fetch(url);
          if (!r.ok) continue;
          const t = leer(await r.json());
          if (t && Number(t.COP) > 0 && Number(t.MXN) > 0) {
            const valor = { USD: 1, COP: Number(t.COP), MXN: Number(t.MXN), VES: Number(t.VES) || RESPALDO_TASAS.VES };
            if (vivo) setTasas(valor);
            try { localStorage.setItem('vk_tasas_usd', JSON.stringify({ fecha: hoy, valor })); } catch { /* sin almacenamiento */ }
            return;
          }
        } catch { /* probar la siguiente fuente */ }
      }
    })();
    return () => { vivo = false; };
  }, [activa, tasas, hoy]);
  return tasas || RESPALDO_TASAS;
}
// Convierte un monto de una moneda a otra usando las tasas contra el dólar.
export function convertirMoneda(monto, de, a, tasas = RESPALDO_TASAS) {
  if (!monto || de === a) return Number(monto) || 0;
  const td = tasas[de] || RESPALDO_TASAS[de] || 1; const ta = tasas[a] || RESPALDO_TASAS[a] || 1;
  return (Number(monto) / td) * ta;
}
// Monto corto para tarjetas pequeñas: $1.2M, $350k (pesos) o $1.250 (dólares).
export function dineroCorto(n, m = actual) {
  const v = Math.round(Number(n) || 0);
  if (m === 'USD') return v >= 10000 ? `$${(v / 1000).toFixed(1).replace('.0', '')}k` : `$${v.toLocaleString('en-US')}`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1).replace('.0', '')}M`;
  if (v >= 1e3) return `$${Math.round(v / 1e3)}k`;
  return `$${v}`;
}

// Listas de estados y ciudades (archivos estáticos en /geo, se cargan al abrir el selector).
const cacheGeo = {};
export function cargarGeo(iso) {
  if (!cacheGeo[iso]) cacheGeo[iso] = fetch(`/geo/${iso}.json`).then((r) => r.json()).catch(() => { delete cacheGeo[iso]; return []; });
  return cacheGeo[iso];
}
