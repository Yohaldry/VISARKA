import { useEffect, useState } from 'react';

// true en pantallas de computador o tableta ancha (768 px o más).
const MQ = '(min-width: 768px)';
export default function useAncho() {
  const [ancho, setAncho] = useState(() => typeof window !== 'undefined' && window.matchMedia(MQ).matches);
  useEffect(() => {
    const m = window.matchMedia(MQ);
    const f = () => setAncho(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return ancho;
}
