import { useState } from 'react';
import { colorDeServicio } from '../pages/profesionales/agendaBarberia/utilAgenda';
import { minutosDeDuracion } from './utilBarberia';
import { filasCombo } from './combos';

export const duracionTxt = (m) => {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
};
export const durDe = (s) => minutosDeDuracion(s?.duracion) || 30;

// La cita guarda un renglón por servicio (2 cortes = 2 renglones); aquí se agrupan con su cantidad.
export function carritoDeCita(cita, catalogo = []) {
  const items = [];
  const filas = Array.isArray(cita?.servicios) ? cita.servicios : [];
  // Los servicios de un combo se juntan otra vez en un solo renglón «combo».
  const veces = {};
  filas.forEach((s) => {
    if (!s?.comboId) return;
    const k = `${s.comboId}|${s.comboN || 0}`;
    (veces[k] = veces[k] || []).push(s);
  });
  Object.entries(veces).forEach(([k, grupo]) => {
    const id = k.split('|')[0];
    const ya = items.find((i) => i.combo && i.clave === `combo:${id}`);
    if (ya) { ya.cantidad += 1; return; }
    items.push(itemCombo({ id, nombre: grupo[0].comboNombre || 'Combo' }, grupo.map((g) => ({ ...g }))));
  });
  filas.forEach((s) => {
    const x = typeof s === 'string' ? { nombre: s } : s;
    if (!x?.nombre || x.comboId) return;
    const ya = items.find((i) => i.nombre === x.nombre);
    if (ya) { ya.cantidad += 1; return; }
    const def = catalogo.find((c) => c.nombre === x.nombre) || {};
    items.push({
      nombre: x.nombre, precio: Number(x.precio ?? def.precio) || 0, duracion: minutosDeDuracion(x.duracion) || minutosDeDuracion(def.duracion) || 30,
      color: colorDeServicio(x.nombre, catalogo), fijo: x.color || def.color || '', cantidad: 1,
    });
  });
  return items;
}

// Renglón de carrito para un combo: guarda los servicios de una vez el combo.
export function itemCombo(combo, filas) {
  return {
    combo: true, clave: `combo:${combo.id}`, comboId: String(combo.id), nombre: combo.nombre, filas,
    precio: filas.reduce((a, f) => a + (Number(f.precio) || 0), 0),
    duracion: filas.reduce((a, f) => a + (minutosDeDuracion(f.duracion) || 30), 0),
    color: '#c026d3', fijo: '', cantidad: 1,
  };
}

// Estado del carrito: cambiar(servicio, +1 / −1) y totales.
export function useCarrito(catalogo, inicial = []) {
  const [carrito, setCarrito] = useState(inicial);
  const igual = (x, s) => (s?.esCombo || s?.combo ? x.clave === (s.clave || `combo:${s.id}`) : !x.combo && x.nombre === s.nombre);
  const cantidadDe = (nombre) => carrito.find((x) => !x.combo && x.nombre === nombre)?.cantidad || 0;
  const cantidadCombo = (combo) => carrito.find((x) => x.clave === `combo:${combo.id}`)?.cantidad || 0;
  const cambiar = (s, delta) => {
    const i = carrito.findIndex((x) => igual(x, s));
    let n;
    if (i < 0) {
      if (delta <= 0) return carrito;
      n = [...carrito, s.esCombo ? itemCombo(s, filasCombo(s)) : { nombre: s.nombre, precio: Number(s.precio) || 0, duracion: durDe(s), color: colorDeServicio(s.nombre, catalogo), fijo: s.color || '', cantidad: 1 }];
    } else {
      const q = carrito[i].cantidad + delta;
      n = q <= 0 ? carrito.filter((_, j) => j !== i) : carrito.map((x, j) => (j === i ? { ...x, cantidad: q } : x));
    }
    setCarrito(n);
    return n;
  };
  const totales = (lista = carrito) => ({
    precio: lista.reduce((a, y) => a + y.precio * y.cantidad, 0),
    duracion: lista.reduce((a, y) => a + y.duracion * y.cantidad, 0),
  });
  // Un renglón por unidad, como se guarda en la cita.
  const renglones = () => carrito.flatMap((x) => (x.combo
    ? Array.from({ length: x.cantidad }, (_, vez) => x.filas.map((f) => ({ ...f, comboN: vez })))
    : Array.from({ length: x.cantidad }, () => [{
      nombre: x.nombre, precio: x.precio, duracion: x.duracion, ...(x.fijo ? { color: x.fijo } : {}),
    }])).flat());
  const texto = () => carrito.map((x) => (x.cantidad > 1 ? `${x.nombre} x${x.cantidad}` : x.nombre)).join(', ');
  return { carrito, cantidadDe, cantidadCombo, cambiar, totales, renglones, texto };
}

