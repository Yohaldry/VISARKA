// App Android de VISARKA Domiciliarios: solo el acceso (registro / inicio de sesión) y el
// panel del domiciliario. Se compila aparte (vite.domiciliario.config.js) y Capacitor la
// empaqueta como APK. Cualquier otra ruta vuelve al acceso de domiciliarios.
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import CargandoVista from '../components/CargandoVista.jsx';
import ErrorPantalla from '../components/ErrorPantalla.jsx';
import '../index.css';
import { evitarClicFantasma } from '../components/clicFantasma.js';
import IntroVisarka from '../components/IntroVisarka.jsx';

window.VISARKA_APP = 'domiciliario';
// Toda la app usa la paleta VISARKA y abre con la intro animada del logo.
document.documentElement.classList.add('tema-vk');
evitarClicFantasma();

const AccesoMensajeria = lazy(() => import('../mensajeria/AccesoMensajeria.jsx'));
const PanelMx = lazy(() => import('../mensajeria/PanelMx.jsx'));
const SeguimientoMx = lazy(() => import('../mensajeria/Seguimiento.jsx'));

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <div className="min-h-dvh w-full bg-slate-50 text-slate-900 font-sans overflow-x-hidden">
        <IntroVisarka />
        <ErrorPantalla>
          <Suspense fallback={<CargandoVista />}>
            <Routes>
              <Route path="/mensajeria/domiciliarios" element={<AccesoMensajeria rolFijo="domiciliario" />} />
              <Route path="/mensajeria/panel" element={<PanelMx />} />
              <Route path="/mensajeria/seguimiento/:id" element={<SeguimientoMx />} />
              <Route path="*" element={<Navigate to="/mensajeria/domiciliarios" replace />} />
            </Routes>
          </Suspense>
        </ErrorPantalla>
      </div>
    </BrowserRouter>
  </React.StrictMode>,
);
