// Validación de precios según la moneda del país: en pesos colombianos ningún servicio
// cuesta menos de $2.000 (quien escribe "40" casi siempre quiso decir "40.000").
import { monedaDePais } from './ubicacion/moneda';

export const PRECIO_MINIMO = { COP: 2000, USD: 1, MXN: 20 };
export const minimoDe = (moneda = 'COP') => PRECIO_MINIMO[moneda] || 1;

export function numeroPrecio(p, moneda = 'COP') {
  if (typeof p === 'number') return p;
  const t = String(p ?? '').trim();
  if (!t) return 0;
  if (moneda === 'COP') return Number(t.replace(/[^\d]/g, '')) || 0;
  return Number(t.replace(/[^\d.,]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')) || 0;
}

// Mensaje de error del precio (vacío si está bien). 0 se acepta: servicio gratis.
export function errorPrecio(p, moneda = 'COP') {
  const t = String(p ?? '').trim();
  if (!t) return 'Escribe el precio.';
  const n = numeroPrecio(p, moneda);
  if (n === 0) return /grat/i.test(t) || t === '0' ? '' : 'Escribe el precio en números.';
  const min = minimoDe(moneda);
  if (n >= min) return '';
  if (moneda === 'COP') return `En pesos colombianos (COP) un servicio no puede valer menos de $2.000. ¿Quisiste escribir $${(n * 1000).toLocaleString('es-CO')}?`;
  if (moneda === 'MXN') return `En pesos mexicanos (MXN) un servicio no puede valer menos de $${min}.`;
  return `El precio debe ser de al menos US$${min}.`;
}

export const precioBajo = (s, moneda) => { const n = numeroPrecio(s?.precio, moneda); return n > 0 && n < minimoDe(moneda); };
export const serviciosPrecioBajo = (servicios = [], moneda = 'COP') => (servicios || []).filter((s) => precioBajo(s, moneda));
export const monedaBarberia = (e = {}) => monedaDePais(e.pais);
