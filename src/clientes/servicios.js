import { moneda } from '../components/ubicacion/moneda';
// Utilidades para mostrar y guardar los servicios que elige un cliente.

export const fmtCOP = (n) => (moneda() === 'COP' ? `$${Math.round(n || 0).toLocaleString('es-CO')}` : moneda() === 'MXN' ? `$${Number(n || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 })}` : `$${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`);

// Convierte los documentos de "servicios" de un profesional en una lista limpia.
export const leerServicios = (docs) => docs.map((d) => {
  const x = d.data();
  const precio = Number(x.precioNum || String(x.precio || '').replace(/[^\d]/g, '') || 35000) || 35000;
  return { id: d.id, nombre: x.nombre || x.name || 'Servicio', descripcion: x.descripcion || '', precio, duracion: x.duracion || '', paquete: x.categoria === 'paquete', foto: x.foto || '', recomendado: Boolean(x.recomendado) };
}).filter((x) => !String(x.duracion).toLowerCase().includes('interno'));

// Servicios elegidos con su cantidad, listos para guardar en la cita o solicitud.
export const serviciosParaGuardar = (elegidos) => elegidos.map((s) => ({
  nombre: s.cantidad > 1 ? `${s.nombre} ×${s.cantidad}` : s.nombre,
  cantidad: s.cantidad,
  precioUnitario: s.precio,
  precioNum: s.precio * s.cantidad,
  precio: `${fmtCOP(s.precio * s.cantidad)} ${moneda()}`,
}));
