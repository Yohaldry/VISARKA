// Pagos de Mensajería Express: el cliente le paga a VISARKA por sus canales oficiales (nunca
// al domiciliario). VISARKA le paga a la tienda el producto y al domiciliario su ganancia; la
// diferencia del domicilio (tarifa − ganancia) queda para VISARKA.
import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../components/firebase';

export const TIPOS_CANAL = ['Nequi', 'Daviplata', 'Bancolombia', 'Llave Bre-B', 'Davivienda', 'Banco de Bogotá', 'Otro'];

// Montos de un pedido. Los pedidos viejos (cobro contraentrega) no tienen los campos nuevos.
export function montosPedido(p) {
  const producto = Number(p.recaudo) || 0;
  const domicilioCliente = p.domicilioPaga === 'cliente';
  const totalCliente = p.totalCliente ?? (producto + (domicilioCliente ? (p.tarifa || 0) : 0));
  const pagoTienda = p.pagoTienda ?? (producto - (domicilioCliente ? 0 : (p.domicilioPaga === 'tienda' ? (p.tarifa || 0) : 0)));
  const pagoCliente = p.pagoCliente || (totalCliente > 0 ? 'pendiente' : 'no_aplica');
  return {
    producto, totalCliente, pagoTienda, pagoCliente,
    domicilioPaga: p.domicilioPaga || 'tienda',
    gananciaVisarka: (p.tarifa || 0) - (p.ganancia || 0),
  };
}

export function useCanalesPago() {
  const [c, setC] = useState(null);
  useEffect(() => onSnapshot(doc(db, 'mxConfig', 'pagos'), (d) => setC(d.exists() ? d.data() : { canales: [] }), () => setC({ canales: [] })), []);
  return c;
}
export const guardarCanalesPago = (datos) => setDoc(doc(db, 'mxConfig', 'pagos'), { ...datos, actualizadoEn: serverTimestamp() });

// Admin: pago del cliente recibido y liquidaciones a tiendas y domiciliarios.
export const marcarPagoCliente = (id, recibido = true) => updateDoc(doc(db, 'mxPedidos', id), recibido
  ? { pagoCliente: 'recibido', pagoClienteEn: serverTimestamp() }
  : { pagoCliente: 'pendiente', pagoClienteEn: null });
export async function liquidar(ids, campo) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => lote.update(doc(db, 'mxPedidos', id), { [campo]: true, [`${campo}En`]: serverTimestamp() }));
    // eslint-disable-next-line no-await-in-loop
    await lote.commit();
  }
}

const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
export const textoCanales = (canales = []) => canales.map((c) => `• ${c.tipo}: ${c.numero}${c.titular ? ` (${c.titular})` : ''}`).join('\n');
export const mensajePagoCliente = ({ total, canales, nota }) => (total > 0
  ? `💳 Total a pagar: ${pesos(total)}\nPágalo SOLO a los canales oficiales de VISARKA (puedes pagar cuando llegue tu pedido):\n${textoCanales(canales)}${nota ? `\n${nota}` : ''}\n⚠️ No entregues dinero al domiciliario.`
  : '✅ Este pedido ya está pago. No entregues dinero al domiciliario.');
export const mensajeCanales = ({ canales, nota }) => `💳 Paga tu pedido SOLO a los canales oficiales de VISARKA (puedes pagar cuando llegue):\n${textoCanales(canales)}${nota ? `\n${nota}` : ''}\n⚠️ No entregues dinero al domiciliario.`;
