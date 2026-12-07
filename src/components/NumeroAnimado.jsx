import { useEffect, useRef, useState } from 'react';

// Número que cambia con una transición corta en lugar de saltar de golpe.
export default function NumeroAnimado({ valor, prefijo = '$', sufijo = '', duracion = 650 }) {
  const objetivo = Number(valor) || 0;
  const [mostrado, setMostrado] = useState(objetivo);
  const desdeRef = useRef(objetivo);
  useEffect(() => {
    const desde = desdeRef.current;
    if (desde === objetivo) return undefined;
    let frame;
    const inicio = performance.now();
    const paso = (t) => {
      const avance = Math.min(1, (t - inicio) / duracion);
      const suavizado = 1 - Math.pow(1 - avance, 3);
      const actual = desde + (objetivo - desde) * suavizado;
      desdeRef.current = actual;
      setMostrado(actual);
      if (avance < 1) frame = requestAnimationFrame(paso);
    };
    frame = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(frame);
  }, [objetivo, duracion]);
  return <span className="tabular-nums">{prefijo}{Math.round(mostrado).toLocaleString('es-CO')}{sufijo}</span>;
}
