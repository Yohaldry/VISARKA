import { useEffect, useState } from 'react';
import { TEMAS, temaDelDia, proximoTema } from './calendarioFestivo';

const CLAVE = 'vk_efectos';

// Tema visual activo según la fecha. Para ver uno antes de tiempo:
// agrega ?efecto=halloween (o navidad, carnaval, velitas…) a la dirección.
function calcular() {
  let forzado = null;
  try {
    const q = new URLSearchParams(window.location.search).get('efecto');
    if (q) sessionStorage.setItem('vk_efecto_prueba', q);
    forzado = q || sessionStorage.getItem('vk_efecto_prueba');
  } catch { /* sin almacenamiento */ }
  if (forzado === 'ninguno') return null;
  if (forzado && TEMAS[forzado]) return { id: forzado, ...TEMAS[forzado] };
  return temaDelDia(new Date());
}

export default function useTemporada() {
  const [tema, setTema] = useState(calcular);
  const [activos, setActivos] = useState(() => {
    try {
      const v = localStorage.getItem(CLAVE) ?? localStorage.getItem('vk_nieve');
      return v !== '0';
    } catch { return true; }
  });

  // Revisa cada hora por si cambió el día (la app puede quedar abierta).
  useEffect(() => {
    const id = setInterval(() => setTema((prev) => {
      const nuevo = calcular();
      return prev?.id === nuevo?.id ? prev : nuevo;
    }), 36e5);
    return () => clearInterval(id);
  }, []);

  const alternar = () => setActivos((v) => {
    try { localStorage.setItem(CLAVE, v ? '0' : '1'); } catch { /* sin almacenamiento */ }
    return !v;
  });

  return { tema, activos, alternar, proximo: tema ? null : proximoTema(new Date()) };
}
