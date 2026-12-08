// Color de los iconos de la barra de estado en la app Android: oscuros sobre fondos claros
// y claros sobre fondos oscuros. En el navegador no hace nada.
import { useEffect } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

const pila = [];
const aplicar = () => {
  const oscuro = pila.length ? pila[pila.length - 1] : true;
  SystemBars.setStyle({ style: oscuro ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
};

// `fondoOscuro`: la parte de arriba de la pantalla es oscura (iconos blancos).
export function useBarrasSistema(fondoOscuro, activo = true) {
  useEffect(() => {
    if (!activo || !Capacitor.isNativePlatform()) return undefined;
    const marca = fondoOscuro;
    pila.push(marca);
    aplicar();
    return () => {
      const i = pila.lastIndexOf(marca);
      if (i >= 0) pila.splice(i, 1);
      aplicar();
    };
  }, [fondoOscuro, activo]);
}
