import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export function useVertical() {
  const mq = '(orientation: portrait) and (max-width: 900px)';
  const [v, setV] = useState(() => window.matchMedia(mq).matches);
  useEffect(() => { const m = window.matchMedia(mq); const f = () => setV(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return v;
}

// Capa a pantalla completa sobre todo el admin. Con `girada` el contenido va a lo ancho del teléfono
// (el iPhone no permite que una página gire la pantalla, así que se gira el contenido).
export default function Capa({ girada = false, nivel = 120, fondo = '#050b18', onCerrar, etiqueta, children }) {
  useEffect(() => {
    const antes = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const tecla = (e) => e.key === 'Escape' && onCerrar?.(); window.addEventListener('keydown', tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener('keydown', tecla); };
  }, [onCerrar]);
  const caja = girada ? { position: 'fixed', top: 0, left: '100dvw', width: '100dvh', height: '100dvw', transform: 'rotate(90deg)', transformOrigin: 'top left' } : { position: 'fixed', inset: 0 };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={etiqueta} className="oro oro-capa" style={{ position: 'fixed', inset: 0, zIndex: nivel, background: fondo }}><div style={caja}>{children}</div></div>, document.body);
}
