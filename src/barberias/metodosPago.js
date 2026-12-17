// Métodos de pago que un establecimiento puede recibir de sus clientes, por país.
// Cada método pide el dato principal (celular, correo, número de cuenta…) y, si aplica, banco y documento.
import { paisDe } from '../components/ubicacion/moneda';

const CEL = { etiqueta: 'Número de celular', teclado: 'tel' };
const CORREO = { etiqueta: 'Correo o usuario', teclado: 'email' };
const CUENTA = { etiqueta: 'Número de cuenta', teclado: 'numeric' };

export const METODOS_POR_PAIS = {
  Colombia: [
    { id: 'nequi', nombre: 'Nequi', dato: CEL },
    { id: 'daviplata', nombre: 'Daviplata', dato: CEL },
    { id: 'breb', nombre: 'Llave Bre-B', dato: { etiqueta: 'Llave (celular, correo o código)', teclado: 'text' } },
    { id: 'bancolombia', nombre: 'Bancolombia', dato: CUENTA, tipoCuenta: true, documento: 'Cédula o NIT' },
    { id: 'davivienda', nombre: 'Davivienda', dato: CUENTA, tipoCuenta: true, documento: 'Cédula o NIT' },
    { id: 'bogota', nombre: 'Banco de Bogotá', dato: CUENTA, tipoCuenta: true, documento: 'Cédula o NIT' },
    { id: 'bbva_co', nombre: 'BBVA', dato: CUENTA, tipoCuenta: true, documento: 'Cédula o NIT' },
    { id: 'otro_banco_co', nombre: 'Otro banco', dato: CUENTA, banco: true, tipoCuenta: true, documento: 'Cédula o NIT' },
  ],
  Venezuela: [
    { id: 'pago_movil', nombre: 'Pago Móvil', dato: CEL, banco: true, documento: 'Cédula o RIF' },
    { id: 'transferencia_ve', nombre: 'Transferencia en bolívares', dato: { etiqueta: 'Número de cuenta (20 dígitos)', teclado: 'numeric' }, banco: true, tipoCuenta: true, documento: 'Cédula o RIF' },
    { id: 'zelle_ve', nombre: 'Zelle', dato: CORREO },
    { id: 'binance', nombre: 'Binance Pay (USDT)', dato: { etiqueta: 'Binance Pay ID o correo', teclado: 'text' } },
    { id: 'zinli', nombre: 'Zinli', dato: CORREO },
    { id: 'paypal_ve', nombre: 'PayPal', dato: CORREO },
    { id: 'wally', nombre: 'Wally', dato: CEL },
  ],
  'Estados Unidos': [
    { id: 'zelle', nombre: 'Zelle', dato: { etiqueta: 'Correo o celular', teclado: 'email' } },
    { id: 'cashapp', nombre: 'Cash App', dato: { etiqueta: '$Cashtag', teclado: 'text' } },
    { id: 'venmo', nombre: 'Venmo', dato: { etiqueta: '@usuario', teclado: 'text' } },
    { id: 'paypal', nombre: 'PayPal', dato: CORREO },
    { id: 'apple_cash', nombre: 'Apple Cash', dato: CEL },
    { id: 'ach', nombre: 'Transferencia bancaria (ACH)', dato: CUENTA, banco: true, routing: true },
  ],
  México: [
    { id: 'spei', nombre: 'Transferencia SPEI (CLABE)', dato: { etiqueta: 'CLABE interbancaria (18 dígitos)', teclado: 'numeric' }, banco: true, documento: 'RFC (opcional)' },
    { id: 'tarjeta_mx', nombre: 'Depósito a tarjeta de débito', dato: { etiqueta: 'Número de tarjeta (16 dígitos)', teclado: 'numeric' }, banco: true },
    { id: 'oxxo', nombre: 'Depósito en OXXO', dato: { etiqueta: 'Número de tarjeta para depósito', teclado: 'numeric' }, banco: true },
    { id: 'spin_oxxo', nombre: 'Spin by OXXO', dato: CEL },
    { id: 'mercadopago_mx', nombre: 'Mercado Pago', dato: { etiqueta: 'CVU, correo o celular', teclado: 'text' } },
    { id: 'codi', nombre: 'CoDi', dato: CEL, banco: true },
    { id: 'dimo', nombre: 'DiMo (pago con celular)', dato: CEL, banco: true },
    { id: 'nu_mx', nombre: 'Nu México', dato: { etiqueta: 'CLABE o número de tarjeta', teclado: 'numeric' } },
    { id: 'bbva_mx', nombre: 'BBVA México', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'banorte', nombre: 'Banorte', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'santander_mx', nombre: 'Santander', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'banamex', nombre: 'Banamex', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'azteca', nombre: 'Banco Azteca', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'bancoppel', nombre: 'BanCoppel', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'hsbc_mx', nombre: 'HSBC', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' } },
    { id: 'paypal_mx', nombre: 'PayPal', dato: CORREO },
    { id: 'otro_banco_mx', nombre: 'Otro banco', dato: { etiqueta: 'CLABE, cuenta o tarjeta', teclado: 'numeric' }, banco: true },
  ],
};

export const TIPOS_CUENTA = ['Ahorros', 'Corriente'];

export const metodosDePais = (pais) => METODOS_POR_PAIS[paisDe(pais).id] || METODOS_POR_PAIS.Colombia;
export const metodoDe = (pais, id) => metodosDePais(pais).find((m) => m.id === id) || Object.values(METODOS_POR_PAIS).flat().find((m) => m.id === id) || null;

// Métodos válidos guardados en el perfil del establecimiento.
export const metodosDelNegocio = (est = {}) => (Array.isArray(est.metodosPago) ? est.metodosPago : []).filter((m) => m?.tipo && String(m.dato || '').trim());

// Texto con los datos de un método para mostrárselo al cliente.
export function lineasMetodo(m, pais) {
  const def = metodoDe(pais, m.tipo);
  return [
    m.banco ? `Banco: ${m.banco}` : '',
    m.tipoCuenta ? `Cuenta ${m.tipoCuenta.toLowerCase()}` : '',
    `${def?.dato?.etiqueta || 'Dato'}: ${m.dato}`,
    m.routing ? `Routing: ${m.routing}` : '',
    m.titular ? `Titular: ${m.titular}` : '',
    m.documento ? `${def?.documento || 'Documento'}: ${m.documento}` : '',
    m.nota || '',
  ].filter(Boolean);
}
