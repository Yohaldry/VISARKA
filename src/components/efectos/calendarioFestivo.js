// Calendario de celebraciones (pensado para Colombia) y el efecto visual de cada una.
// temaDelDia(fecha) devuelve la celebración activa ese día, o null si no hay ninguna.
// Cada celebración empieza unos días antes de la fecha, para "ir calentando".

const DIA = 864e5;
const d = (y, m, dia) => new Date(y, m - 1, dia);
const sumar = (f, n) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n);

// Domingo de Pascua (algoritmo gregoriano anónimo).
export function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return d(y, mes, dia);
}

// n-ésimo día de la semana del mes (dow: 0 = domingo … 6 = sábado).
export function enesimo(y, m, dow, n) {
  const primero = d(y, m, 1);
  const delta = (dow - primero.getDay() + 7) % 7;
  return d(y, m, 1 + delta + (n - 1) * 7);
}

export const TEMAS = {
  'anio-nuevo': {
    nombre: 'Año Nuevo', icono: '🎆', descripcion: 'Confeti dorado y destellos',
    viento: 'brisa',
    grupos: [
      { tipo: 'confeti', mov: 'cae', cantidad: 0.9, colores: ['#facc15', '#fde68a', '#e5e7eb', '#f59e0b', '#ffffff'] },
      { tipo: 'emoji', mov: 'sube', cantidad: 0.06, emojis: ['✨', '🎉', '🥂'] },
    ],
  },
  'san-valentin': {
    nombre: 'San Valentín', icono: '💘', descripcion: 'Corazones que flotan',
    viento: 'brisa',
    grupos: [{ tipo: 'emoji', mov: 'sube', cantidad: 0.22, emojis: ['❤️', '💖', '💕', '💘'] }],
  },
  carnaval: {
    nombre: 'Carnaval', icono: '🎭', descripcion: 'Lluvia de confeti de colores',
    viento: 'rafagas',
    grupos: [
      { tipo: 'confeti', mov: 'cae', cantidad: 1, colores: ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#f97316'] },
      { tipo: 'emoji', mov: 'cae', cantidad: 0.05, emojis: ['🎭', '🎊'] },
    ],
  },
  mujer: {
    nombre: 'Día de la Mujer', icono: '🌷', descripcion: 'Pétalos con la brisa',
    viento: 'brisa',
    grupos: [{ tipo: 'emoji', mov: 'cae', cantidad: 0.22, emojis: ['🌸', '🌷', '💐', '🌺'] }],
  },
  madre: {
    nombre: 'Día de la Madre', icono: '💐', descripcion: 'Pétalos y flores',
    viento: 'brisa',
    grupos: [{ tipo: 'emoji', mov: 'cae', cantidad: 0.24, emojis: ['🌸', '🌷', '💐', '🌹', '💗'] }],
  },
  padre: {
    nombre: 'Día del Padre', icono: '💈', descripcion: 'Barbería con estilo',
    viento: 'brisa',
    grupos: [{ tipo: 'emoji', mov: 'cae', cantidad: 0.16, emojis: ['💈', '✂️', '🎩', '👔', '🧔'] }],
  },
  independencia: {
    nombre: 'Independencia de Colombia', icono: '🇨🇴', descripcion: 'Confeti amarillo, azul y rojo',
    viento: 'rafagas',
    grupos: [
      { tipo: 'confeti', mov: 'cae', cantidad: 0.9, colores: ['#facc15', '#facc15', '#1d4ed8', '#dc2626'] },
      { tipo: 'emoji', mov: 'cae', cantidad: 0.04, emojis: ['🇨🇴'] },
    ],
  },
  'amor-amistad': {
    nombre: 'Amor y Amistad', icono: '💌', descripcion: 'Corazones y cartas que suben',
    viento: 'brisa',
    grupos: [{ tipo: 'emoji', mov: 'sube', cantidad: 0.22, emojis: ['❤️', '💌', '💕', '🤝', '💛'] }],
  },
  halloween: {
    nombre: 'Halloween', icono: '🎃', descripcion: 'Murciélagos, fantasmas y niebla',
    viento: 'rafagas',
    niebla: 'rgba(76, 29, 149, 0.16)',
    relampagos: true,
    grupos: [
      { tipo: 'emoji', mov: 'cruza', cantidad: 0.1, emojis: ['🦇'], aletea: true },
      { tipo: 'emoji', mov: 'flota', cantidad: 0.07, emojis: ['👻', '🎃', '🕸️', '💀'] },
    ],
  },
  velitas: {
    nombre: 'Día de las Velitas', icono: '🕯️', descripcion: 'Luces cálidas que suben',
    viento: 'calma',
    grupos: [
      { tipo: 'luz', mov: 'sube', cantidad: 0.55, colores: ['#fbbf24', '#f59e0b', '#fde68a', '#fb923c'] },
      { tipo: 'emoji', mov: 'sube', cantidad: 0.05, emojis: ['🕯️', '🏮'] },
    ],
  },
  navidad: {
    nombre: 'Navidad', icono: '🎄', descripcion: 'Ventarrón de nieve',
    viento: 'rafagas',
    sombra: true,
    grupos: [{ tipo: 'copo', mov: 'cae', cantidad: 1 }],
  },
};

// Rangos del año, en orden de prioridad: el primero que contenga la fecha gana.
function rangos(y) {
  const p = pascua(y);
  const madre = enesimo(y, 5, 0, 2);
  const padre = enesimo(y, 6, 0, 3);
  const amistad = enesimo(y, 9, 6, 3);
  return [
    ['anio-nuevo', d(y, 1, 1), d(y, 1, 6)],
    ['anio-nuevo', d(y, 12, 31), d(y, 12, 31)],
    ['velitas', d(y, 12, 6), d(y, 12, 8)],
    ['navidad', d(y, 12, 1), d(y, 12, 30)],
    ['san-valentin', d(y, 2, 10), d(y, 2, 14)],
    ['carnaval', sumar(p, -53), sumar(p, -47)],
    ['mujer', d(y, 3, 6), d(y, 3, 8)],
    ['madre', sumar(madre, -6), madre],
    ['padre', sumar(padre, -6), padre],
    ['independencia', d(y, 7, 18), d(y, 7, 20)],
    ['amor-amistad', sumar(amistad, -6), amistad],
    ['halloween', d(y, 10, 24), d(y, 10, 31)],
  ];
}

export function temaDelDia(fecha = new Date()) {
  const y = fecha.getFullYear();
  const hoy = d(y, fecha.getMonth() + 1, fecha.getDate()).getTime();
  for (const [id, ini, fin] of rangos(y)) {
    if (hoy >= ini.getTime() && hoy <= fin.getTime()) return { id, ...TEMAS[id] };
  }
  return null;
}

// Próxima celebración desde hoy (para mostrar "Próximo: Halloween en 12 días").
export function proximoTema(fecha = new Date()) {
  const hoy = d(fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()).getTime();
  let mejor = null;
  for (const y of [fecha.getFullYear(), fecha.getFullYear() + 1]) {
    for (const [id, ini] of rangos(y)) {
      const t = ini.getTime();
      if (t > hoy && (!mejor || t < mejor.t)) mejor = { id, t };
    }
  }
  if (!mejor) return null;
  return { id: mejor.id, ...TEMAS[mejor.id], dias: Math.round((mejor.t - hoy) / DIA) };
}
