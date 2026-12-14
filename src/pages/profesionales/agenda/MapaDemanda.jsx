import React, { Suspense, lazy, useState } from 'react';
import MapaSolicitudes from './MapaSolicitudes';

const MapaDemandaVector = lazy(() => import('./MapaDemandaVector'));
function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
class Protector extends React.Component {
  constructor(p) { super(p); this.state = { fallo: false }; }
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(e) { console.warn('Mapa vectorial no disponible', e); }
  render() { return this.state.fallo ? this.props.respaldo : this.props.children; }
}

// Mapa del profesional: vectorial con la demanda; si el teléfono no puede, el mapa de antes.
export default function MapaDemanda(props) {
  const [fallo, setFallo] = useState(() => !webgl());
  const respaldo = <MapaSolicitudes enLinea={props.enLinea} solicitudes={props.solicitudes} seleccionada={props.seleccionada} onSeleccionar={props.onSeleccionar} />;
  if (fallo) return respaldo;
  return (
    <Protector respaldo={respaldo}>
      <Suspense fallback={<div className="vk-esqueleto h-64 rounded-3xl" />}>
        <MapaDemandaVector {...props} onFallo={() => setFallo(true)} />
      </Suspense>
    </Protector>
  );
}
