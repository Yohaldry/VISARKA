// Combos del establecimiento: varios servicios del catálogo con un precio especial.
// En la cita cada servicio del combo queda como su propio renglón (con su color y su tiempo),
// con el precio del combo repartido entre ellos, para que la agenda, la caja y el conteo
// de servicios (independiente / complementario) funcionen igual que con servicios sueltos.
import { minutosDeDuracion } from './utilBarberia';

const num = (v) => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0;

// Servicios del catálogo que forman un combo, uno por unidad.
export function unidadesCombo(combo, catalogo = []) {
  return (combo?.items || []).flatMap((it) => {
    const s = (catalogo || []).find((x) => String(x?.id) === String(it?.id) || (!it?.id && x?.nombre === it?.nombre));
    if (!s?.nombre) return [];
    // El combo puede darle a cada servicio un tiempo propio (p. ej. la barba toma menos dentro del combo).
    const minutos = Number(it.minutos) || 0;
    const u = minutos > 0 ? { ...s, duracion: minutos } : s;
    return Array.from({ length: Math.max(1, Number(it.cantidad) || 1) }, () => u);
  });
}

// Combo con sus datos calculados: precio normal, ahorro, duración y si pide anticipo.
export function resolverCombo(combo, catalogo = []) {
  const unidades = unidadesCombo(combo, catalogo);
  const regular = unidades.reduce((a, s) => a + num(s.precio), 0);
  // El precio sale de sumar los servicios y aplicar el % de descuento del combo.
  const descuento = Math.max(0, Math.min(90, Number(combo?.descuento) || 0));
  const precio = descuento > 0 ? Math.round((regular * (100 - descuento)) / 100) : num(combo?.precio);
  const duracion = unidades.reduce((a, s) => a + (minutosDeDuracion(s.duracion) || 30), 0);
  const ahorro = Math.max(0, regular - precio);
  return {
    ...combo, esCombo: true, clave: `combo:${combo?.id}`, unidades, regular, precio, duracion, ahorro,
    descuento, pct: descuento > 0 ? descuento : (regular > 0 ? Math.round((ahorro / regular) * 100) : 0),
    anticipo: unidades.some((s) => s.anticipoObligatorio),
  };
}

// Combos activos y válidos (al menos 2 servicios que sigan en el catálogo).
export function combosDe(est) {
  const catalogo = Array.isArray(est?.servicios) ? est.servicios.filter((s) => s?.activo !== false) : [];
  return (Array.isArray(est?.combos) ? est.combos : [])
    .filter((c) => c && c.activo !== false)
    .map((c) => resolverCombo(c, catalogo))
    .filter((c) => c.unidades.length >= 2 && c.precio > 0);
}

// Renglones de la cita para una vez el combo (vez = 0, 1… si se pide varias veces).
export function filasCombo(combo, vez = 0) {
  const u = combo.unidades || [];
  const base = combo.regular || 0;
  let repartido = 0;
  return u.map((s, i) => {
    const ultimo = i === u.length - 1;
    const precio = ultimo ? combo.precio - repartido
      : Math.round(base > 0 ? (num(s.precio) * combo.precio) / base : combo.precio / u.length);
    repartido += precio;
    return {
      nombre: s.nombre, precio, duracion: minutosDeDuracion(s.duracion) || 30, ...(s.color ? { color: s.color } : {}),
      comboId: String(combo.id), comboNombre: combo.nombre, comboN: vez, comboCuenta: Math.max(1, Number(combo.cuentaComo) || 1),
    };
  });
}
