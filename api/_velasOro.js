// Velas del oro para el vigilante: desde un centro de datos responde mejor el segundo servidor.
import { SERVIDORES, descargarVelas } from '../src/admin/oro/historia.js';

export const velasOro = (marco, total) => descargarVelas(marco, total, { servidores: [...SERVIDORES].reverse() });
