// Intro animada con el logo de VISARKA. En la APK de domiciliarios sale cada vez que se abre
// la app; en la web, la primera vez que se entra a las vistas del domiciliario en la sesión.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const CLAVE = 'vk-intro-vista';
let mostradaEnEstaCarga = false;

function debeMostrarse() {
  if (mostradaEnEstaCarga) return false;
  if (window.VISARKA_APP === 'domiciliario') return true;
  try { return !sessionStorage.getItem(CLAVE); } catch { return true; }
}

export default function IntroVisarka({ subtitulo = 'Domiciliarios' }) {
  const [visible, setVisible] = useState(debeMostrarse);
  useEffect(() => {
    if (!visible) return undefined;
    mostradaEnEstaCarga = true;
    try { sessionStorage.setItem(CLAVE, '1'); } catch { /* sin almacenamiento */ }
    const t = setTimeout(() => setVisible(false), 2450);
    return () => clearTimeout(t);
  }, [visible]);
  if (!visible) return null;
  return createPortal(
    <div className="vk-intro" role="presentation" aria-hidden="true" onClick={() => setVisible(false)}>
      <div className="vk-intro-logo"><img src="/logo-visarka.png" alt="" draggable="false" /></div>
      <div className="vk-intro-texto">VISARKA</div>
      <div className="vk-intro-sub">{subtitulo}</div>
      <div className="vk-intro-barra" />
    </div>,
    document.body,
  );
}
