// Botón flotante del domiciliario (solo en la APK de Android). Mientras está conectado, un
// servicio nativo mantiene la app recibiendo pedidos y muestra un botón redondo encima de las
// demás apps; al llegar un pedido con la app en segundo plano, sale la alerta encima de todo.
// En la web todas estas funciones no hacen nada.
import { Capacitor, registerPlugin } from '@capacitor/core';

const nativo = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
const Burbuja = registerPlugin('Burbuja');
const sinBurbuja = { flotante: false, bateria: true, activa: false, nativo: false };

const llamar = async (metodo, datos) => {
  if (!nativo()) return sinBurbuja;
  try { return { ...(await Burbuja[metodo](datos || {})), nativo: true }; } catch { return sinBurbuja; }
};

export const hayBurbuja = nativo;
export const estadoBurbuja = () => llamar('estado');
export const activarBurbuja = () => llamar('activar');
export const apagarBurbuja = () => llamar('apagar');
export const pedirPermisoBurbuja = () => llamar('pedirPermiso');
export const pedirSinRestriccionBateria = () => llamar('pedirBateria');
export const avisarEnBurbuja = (titulo, texto) => llamar('avisar', { titulo, texto });
export const quitarAvisoBurbuja = () => llamar('quitarAviso');
