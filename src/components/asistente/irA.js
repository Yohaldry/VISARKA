// Navegación pedida por el asistente: ruta + sección interna del panel.
// La sección se deja en sessionStorage y el panel la toma al montarse o al recibir el evento.
import { useEffect } from 'react';

const LLAVE = 'vk-ir-seccion';
const EVENTO = 'visarka:ir-seccion';

export const RUTAS_PERMITIDAS = ['/', '/profesionalesactivos', '/cliente', '/panelprofesionales', '/panelestablecimientos', '/vacantes', '/mensajeria'];

export function irA(navigate, { ruta, seccion }) {
  const [camino, consulta = ''] = String(ruta || '/').split('?');
  if (!RUTAS_PERMITIDAS.includes(camino)) return false;
  if (camino === '/cliente') {
    const p = new URLSearchParams(consulta);
    if (seccion && seccion !== 'inicio') p.set('seccion', seccion);
    navigate(`/cliente${p.toString() ? `?${p}` : ''}`);
    return true;
  }
  if (seccion) sessionStorage.setItem(LLAVE, JSON.stringify({ ruta: camino, seccion }));
  if (window.location.pathname === camino) window.dispatchEvent(new Event(EVENTO));
  else navigate(camino + (consulta ? `?${consulta}` : ''));
  return true;
}

// En un panel: aplica la sección que pidió el asistente (al montar y cuando llegue el evento).
export function useSeccionAsistente(ruta, aplicar, listo = true) {
  useEffect(() => {
    if (!listo) return undefined;
    const tomar = () => {
      try {
        const d = JSON.parse(sessionStorage.getItem(LLAVE) || 'null');
        if (d?.ruta === ruta && d.seccion) { sessionStorage.removeItem(LLAVE); aplicar(d.seccion); }
      } catch { sessionStorage.removeItem(LLAVE); }
    };
    tomar();
    window.addEventListener(EVENTO, tomar);
    return () => window.removeEventListener(EVENTO, tomar);
  }, [ruta, listo]); // eslint-disable-line react-hooks/exhaustive-deps
}
