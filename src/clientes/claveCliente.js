// Clave del cliente en sus citas: une cada servicio con su cuenta por el celular,
// sin dejar el número a la vista en la cita (los establecimientos lo ocultan al profesional).
// La misma fórmula está en api/calificar.js: si se cambia aquí, cambiarla allá.
const cyrb53 = (texto, semilla = 0) => {
  let h1 = 0xdeadbeef ^ semilla;
  let h2 = 0x41c6ce57 ^ semilla;
  for (let i = 0; i < texto.length; i += 1) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

// Últimos 10 dígitos: así da igual si se escribió con indicativo, espacios o guiones.
export const digitosTelefono = (t) => String(t || '').replace(/\D/g, '').slice(-10);

export const claveTelefono = (t) => {
  const d = digitosTelefono(t);
  return d.length >= 7 ? `t${cyrb53(`visarka-cliente:${d}`).toString(36)}` : '';
};
