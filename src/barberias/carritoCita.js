import { useState } from 'react';
import { colorDeServicio } from '../pages/profesionales/agendaBarberia/utilAgenda';
import { minutosDeDuracion } from './utilBarberia';

export const duracionTxt = (m) => {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
};
export const durDe = (s) => minutosDeDuracion(s?.duracion) || 30;

// La cita guarda un renglón por servicio (2 cortes = 2 renglones); aquí se agrupan con su cantidad.
export function carritoDeCita(cita, catalogo = []) {
  const items = [];
  (Array.isArray(cita?.servicios) ? cita.servicios : []).forEach((s) => {
    const x = typeof s === 'string' ? { nombre: s } : s;
    if (!x?.nombre) return;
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

// Estado del carrito: cambiar(servicio, +1 / −1) y totales.
export function useCarrito(catalogo, inicial = []) {
  const [carrito, setCarrito] = useState(inicial);
  const cantidadDe = (nombre) => carrito.find((x) => x.nombre === nombre)?.cantidad || 0;
  const cambiar = (s, delta) => {
    const i = carrito.findIndex((x) => x.nombre === s.nombre);
    let n;
    if (i < 0) {
      if (delta <= 0) return carrito;
      n = [...carrito, { nombre: s.nombre, precio: Number(s.precio) || 0, duracion: durDe(s), color: colorDeServicio(s.nombre, catalogo), fijo: s.color || '', cantidad: 1 }];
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
  const renglones = () => carrito.flatMap((x) => Array.from({ length: x.cantidad }, () => ({
    nombre: x.nombre, precio: x.precio, duracion: x.duracion, ...(x.fijo ? { color: x.fijo } : {}),
  })));
  const texto = () => carrito.map((x) => (x.cantidad > 1 ? `${x.nombre} x${x.cantidad}` : x.nombre)).join(', ');
  return { carrito, cantidadDe, cambiar, totales, renglones, texto };
}

