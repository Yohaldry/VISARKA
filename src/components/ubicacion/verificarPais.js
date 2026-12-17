import { PAISES, paisDe } from './moneda';

// Pide la ubicación del GPS del dispositivo (obligatorio para elegir país).
const posicion = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) return reject(Object.assign(new Error('sin-gps'), { codigo: 'sin-gps' }));
  navigator.geolocation.getCurrentPosition(resolve, (e) => reject(Object.assign(new Error('gps'), { codigo: e?.code === 1 ? 'denegado' : 'no-disponible' })), {
    enableHighAccuracy: true, timeout: 20000, maximumAge: 0,
  });
});

export const MENSAJES_GPS = {
  'sin-gps': 'Tu dispositivo no tiene GPS disponible. Usa un celular o un navegador con ubicación para elegir tu país.',
  denegado: 'Debes activar el GPS y permitir la ubicación para confirmar el país donde te encuentras.',
  'no-disponible': 'No pudimos obtener tu ubicación. Activa el GPS del dispositivo e inténtalo de nuevo.',
  distinto: 'Debes seleccionar el país donde te ubicas.',
};

// Devuelve el código ISO del país donde está el dispositivo (sin internet: fronteras incluidas en la app).
export async function paisDelDispositivo() {
  const { coords } = await posicion();
  const { iso1A2Code } = await import('@rapideditor/country-coder');
  return iso1A2Code([coords.longitude, coords.latitude]) || '';
}

// Confirma con el GPS que el usuario está en el país elegido. Lanza un error con `mensaje` si no.
export async function verificarPaisGPS(pais) {
  const elegido = paisDe(pais);
  let iso;
  try { iso = await paisDelDispositivo(); } catch (e) { throw Object.assign(new Error('gps'), { codigo: e.codigo, mensaje: MENSAJES_GPS[e.codigo] || MENSAJES_GPS['no-disponible'] }); }
  if (iso !== elegido.iso) {
    const real = PAISES.find((p) => p.iso === iso);
    const extra = real ? ` Tu ubicación indica ${real.bandera} ${real.id}.` : iso ? ' Tu ubicación está fuera de los países disponibles.' : '';
    throw Object.assign(new Error('distinto'), { codigo: 'distinto', detectado: iso, mensaje: MENSAJES_GPS.distinto + extra });
  }
  return iso;
}
