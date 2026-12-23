import { ESTRATEGIAS } from './motor';

export const POR_ID = Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, e]));
export const MARCOS = [[60, 'M1'], [300, 'M5'], [900, 'M15']];
export const C = { verde: '#2dd4a7', rojo: '#fb5a72', ambar: '#fbbf24', gris: '#94a3b8', azul: '#38bdf8' };
export const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';
export const n2 = (n, d = 2) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
export const signo = (n, d = 2) => { const v = Math.abs(n) < 0.5 * 10 ** -d ? 0 : n; return `${v > 0 ? '+' : ''}${n2(v, d)}`; };
export const hora = (t) => new Date(t * 1000).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Bogota' });
export const fecha = (t) => new Date(t * 1000).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' });
export const fechaLarga = (t) => new Date(t * 1000).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
export const lado = (d) => (d > 0 ? 'COMPRA' : 'VENTA');
export const colorLado = (d) => (d > 0 ? C.verde : C.rojo);
export const duracion = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
