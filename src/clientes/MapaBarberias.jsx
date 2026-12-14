import React, { Suspense, lazy, useState } from 'react';
import MapaBarberiasCuadros from './MapaBarberiasCuadros';

// Mapa vectorial animado; si el teléfono no puede dibujarlo, el mapa de cuadros de siempre.
const MapaBarberiasVector = lazy(() => import('./MapaBarberiasVector'));
function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
class Protector extends React.Component {
  constructor(p) { super(p); this.state = { fallo: false }; }
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(e) { console.warn('Mapa vectorial no disponible', e); }
  render() { return this.state.fallo ? this.props.respaldo : this.props.children; }
}

export default function MapaBarberias(props) {
  const [fallo, setFallo] = useState(() => !webgl());
  const respaldo = <MapaBarberiasCuadros {...props} />;
  if (fallo) return respaldo;
  return (
    <Protector respaldo={respaldo}>
      <Suspense fallback={<div className={`vk-esqueleto rounded-3xl ${props.className || 'h-72'}`} />}>
        <MapaBarberiasVector {...props} onFallo={() => setFallo(true)} />
      </Suspense>
    </Protector>
  );
}
