import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import HomePrincipal from './pages/profesionales/HomePrincipal.jsx';
import CargandoVista from './components/CargandoVista.jsx';
import ErrorPantalla from './components/ErrorPantalla.jsx';

// Cada vista se descarga solo cuando se visita: la página de inicio ya no carga el
// código de los paneles, el wallet ni el admin.
const PanelProfesionales = lazy(() => import('./pages/profesionales/PanelProfesionales.jsx'));
const PanelEstablecimientos = lazy(() => import('./pages/profesionales/establecimientos/PanelEstablecimientos.jsx'));
const AgendaEstablecimiento = lazy(() => import('./pages/profesionales/establecimientos/AgendaEstablecimiento.jsx'));
const LoginProfesionales = lazy(() => import('./pages/profesionales/LoginProfesionales.jsx'));
const CalendarioBarberos = lazy(() => import('./pages/calendariobarberos/CalendarioBarberos.jsx'));
const BarberBookingView = lazy(() => import('./pages/profesionales/BarberBookingView.jsx'));
const ProfesionalesActivos = lazy(() => import('./pages/profesionales/vistaclientes/ProfesionalesActivos.jsx'));
const AdminGuard = lazy(() => import('./pages/admin/AdminGuard.jsx'));
const Catalogo = lazy(() => import('./components/Catalogo'));
const PanelCliente = lazy(() => import('./pages/clientes/PanelCliente.jsx'));
// VISARKA Mensajería Express
const LandingMensajeria = lazy(() => import('./mensajeria/LandingMensajeria.jsx'));
const AccesoMensajeria = lazy(() => import('./mensajeria/AccesoMensajeria.jsx'));
const PanelMx = lazy(() => import('./mensajeria/PanelMx.jsx'));
const SeguimientoMx = lazy(() => import('./mensajeria/Seguimiento.jsx'));

// Precarga en segundo plano (cuando el navegador está libre) el código de las vistas a
// las que suele ir el usuario desde el inicio, para que el siguiente clic sea inmediato.
const precargarVistasFrecuentes = () => {
  import('./components/firebase');
  import('./pages/profesionales/vistaclientes/ProfesionalesActivos.jsx');
  import('./pages/profesionales/LoginProfesionales.jsx');
  import('./pages/clientes/PanelCliente.jsx');
};

export default function App() {
  const navigate = useNavigate();

  useEffect(() => {
    const programar = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    const cancelar = window.cancelIdleCallback || clearTimeout;
    const id = programar(precargarVistasFrecuentes, { timeout: 4000 });
    return () => cancelar(id);
  }, []);

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-[#00E5FF] selection:text-slate-950 m-0 p-0 overflow-x-hidden touch-pan-y">

      {/* Contenedor principal */}
      <main className="flex-1 w-full m-0 p-0">
        <ErrorPantalla>
        <Suspense fallback={<CargandoVista />}>
          <Routes>
            {/* Ruta de Inicio */}
            <Route path="/" element={<HomePrincipal />} />

            {/* Ruta del Calendario de Barberos */}
            <Route path="/calendariobarberos" element={<CalendarioBarberos />} />

            {/* Ruta de Reserva Pública para el Cliente (con el ID dinámico del barbero) */}
            <Route path="/reservar/:barberoId" element={<BarberBookingView />} />

            {/* Ruta para Iniciar Sesión / Clientes */}
            <Route
              path="/login"
              element={
                <LoginProfesionales
                  onLoginSuccess={() => navigate('/')}
                  onGoBack={() => navigate('/')}
                  onGoToRegister={() => navigate('/login')}
                />
              }
            />

            {/* Ruta para el Panel de Profesionales */}
            <Route path="/panelprofesionales" element={<PanelProfesionales />} />

            {/* Panel de Establecimientos (destino del login de establecimientos) */}
            <Route path="/panelestablecimientos" element={<PanelEstablecimientos />} />

            {/* Agenda pública del establecimiento (/agendaestablecimiento?id=...) */}
            <Route path="/agendaestablecimiento" element={<AgendaEstablecimiento />} />

            {/* Ruta del Panel Admin (requiere sesión y estar en la colección 'admins') */}
            <Route path="/admin" element={<AdminGuard />} />

            {/* Otras rutas */}
            <Route path="/catalog" element={<Catalogo />} />
            {/* Panel del cliente: perfil, solicitudes en curso, pendientes e historial */}
            <Route path="/cliente" element={<PanelCliente />} />
            <Route path="/bookings" element={<Navigate to="/cliente?seccion=servicios" replace />} />
            <Route path="/profile" element={<Navigate to="/cliente?seccion=perfil" replace />} />
            <Route path="/register" element={<div className="text-center py-20">Sección de Registro</div>} />
            <Route path="/profesionalesactivos" element={<ProfesionalesActivos />} />

            {/* VISARKA Mensajería Express */}
            <Route path="/mensajeria" element={<LandingMensajeria />} />
            <Route path="/mensajeria/acceso" element={<AccesoMensajeria />} />
            <Route path="/mensajeria/tiendas" element={<AccesoMensajeria rolFijo="tienda" />} />
            <Route path="/mensajeria/domiciliarios" element={<AccesoMensajeria rolFijo="domiciliario" />} />
            <Route path="/mensajeria/panel" element={<PanelMx />} />
            <Route path="/mensajeria/seguimiento/:id" element={<SeguimientoMx />} />

            {/* Cualquier otra dirección: aviso en lugar de una pantalla en blanco */}
            <Route path="*" element={(
              <div className="min-h-dvh flex flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-5xl font-black text-slate-200">404</p>
                <p className="font-black text-slate-900">Esta página no existe</p>
                <a href="/" className="bg-slate-900 text-white font-extrabold text-sm px-5 py-3 rounded-xl">Ir al inicio</a>
              </div>
            )} />
          </Routes>
        </Suspense>
        </ErrorPantalla>
      </main>
    </div>
  );
}
