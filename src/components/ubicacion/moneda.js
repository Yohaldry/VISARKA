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

// Moneda activa del panel que se está viendo (la fija el panel al cargar el perfil).
let actual = 'COP';
export const fijarMoneda = (m) => { actual = m || 'COP'; };
export const moneda = () => actual;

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

// Listas de estados y ciudades (archivos estáticos en /geo, se cargan al abrir el selector).
const cacheGeo = {};
export function cargarGeo(iso) {
  if (!cacheGeo[iso]) cacheGeo[iso] = fetch(`/geo/${iso}.json`).then((r) => r.json()).catch(() => { delete cacheGeo[iso]; return []; });
  return cacheGeo[iso];
}
