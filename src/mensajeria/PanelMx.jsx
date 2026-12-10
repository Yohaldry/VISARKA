import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { cerrarTodo, pasarACliente, EN_APP } from '../clientes/pasarRol';
import { Clock3, ShieldAlert, LogOut, Store, Bike, LayoutDashboard, WifiOff, UserRound } from 'lucide-react';
import CargandoVista from '../components/CargandoVista.jsx';
import useSesionMx, { leerRolPreferido, guardarRolPreferido, URL_ACCESO } from './useSesionMx';
import { LogoMx, useTemaVk } from './ui';
import IntroVisarka from '../components/IntroVisarka.jsx';

const PanelTienda = lazy(() => import('./PanelTienda.jsx'));
const PanelDomiciliario = lazy(() => import('./PanelDomiciliario.jsx'));
const PanelAdminMx = lazy(() => import('./PanelAdminMx.jsx'));

function Pantalla({ icono: Icono, tono, titulo, texto, children }) {
  return (
    <div className="min-h-dvh bg-mx-noche text-white flex flex-col items-center justify-center p-6 text-center">
      <LogoMx claro />
      <div className="mt-10 max-w-md mx-entrar">
        <span className={`w-16 h-16 rounded-3xl ${tono} flex items-center justify-center mx-auto`}><Icono size={30} /></span>
        <h1 className="text-2xl font-black mt-5">{titulo}</h1>
        <p className="text-white/65 mt-2">{texto}</p>
        <div className="mt-7 flex flex-col gap-2">{children}</div>
      </div>
    </div>
  );
}

// Decide qué panel mostrar según la cuenta: VISARKA (admin), tienda o domiciliario.
export default function PanelMx() {
  const s = useSesionMx();
  // El domiciliario ve todo con la paleta VISARKA (también la espera y la revisión de cuenta).
  const domiciliario = window.VISARKA_APP === 'domiciliario' || leerRolPreferido() === 'domiciliario';
  useTemaVk(domiciliario);
  const [lento, setLento] = useState(false);
  useEffect(() => {
    if (!s.cargando) return undefined;
    const t = setTimeout(() => setLento(true), 15000);
    return () => clearTimeout(t);
  }, [s.cargando]);
  if (s.cargando && lento) {
    return (
      <Pantalla icono={WifiOff} tono="bg-slate-700" titulo="Está tardando más de lo normal" texto="No pudimos cargar tu cuenta. Revisa tu conexión a internet e intenta de nuevo.">
        <button type="button" onClick={() => window.location.reload()} className="vk-presion bg-white text-slate-950 font-extrabold py-3 rounded-xl cursor-pointer">Reintentar</button>
        <button type="button" onClick={() => cerrarTodo()} className="vk-presion bg-white/10 ring-1 ring-white/15 font-extrabold py-3 rounded-xl cursor-pointer">Cerrar sesión</button>
      </Pantalla>
    );
  }
  if (s.cargando) return <CargandoVista texto="Cargando Mensajería Express…" />;
  const preferido = leerRolPreferido();
  // Sin sesión vuelve al inicio de sesión del último perfil usado.
  if (!s.user) return <Navigate to={URL_ACCESO[preferido] || '/mensajeria'} replace />;

  const disponibles = [s.esAdmin && 'admin', s.tienda && 'tienda', s.domiciliario && 'domiciliario'].filter(Boolean);
  if (!disponibles.length) {
    return <Navigate to={preferido === 'tienda' || preferido === 'domiciliario' ? `${URL_ACCESO[preferido]}?modo=registro` : '/mensajeria'} replace />;
  }
  const rol = disponibles.includes(preferido) ? preferido : disponibles[0];
  const cambiar = disponibles.length > 1 ? (r) => { guardarRolPreferido(r); window.location.reload(); } : null;
  const otros = cambiar ? disponibles.filter((r) => r !== rol) : [];
  const ICONOS = { admin: LayoutDashboard, tienda: Store, domiciliario: Bike };
  const NOMBRES = { admin: 'Panel VISARKA', tienda: 'Mi tienda', domiciliario: 'Domiciliario' };
  const selector = otros.length ? (
    <div className="flex gap-1">
      {otros.map((r) => { const I = ICONOS[r]; return <button key={r} type="button" onClick={() => cambiar(r)} title={`Cambiar a ${NOMBRES[r]}`} aria-label={`Cambiar a ${NOMBRES[r]}`} className="w-10 h-10 rounded-xl bg-white ring-1 ring-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"><I size={17} /></button>; })}
    </div>
  ) : null;

  const perfil = rol === 'tienda' ? s.tienda : rol === 'domiciliario' ? s.domiciliario : null;
  if (perfil && perfil.estado !== 'activo') {
    const enRevision = perfil.estado === 'pendiente';
    return (
      <Pantalla icono={enRevision ? Clock3 : ShieldAlert} tono={enRevision ? 'bg-mx' : 'bg-rose-600'}
        titulo={enRevision ? 'Tu cuenta está en revisión' : 'Tu cuenta está inhabilitada'}
        texto={enRevision
          ? `Recibimos tus datos y documentos. El equipo de VISARKA los verifica y habilita tu cuenta de ${rol === 'tienda' ? 'tienda' : 'domiciliario'}. Esta pantalla se actualiza sola.`
          : (perfil.motivoEstado || 'Comunícate con VISARKA para conocer el motivo y reactivar tu cuenta.')}>
        {otros.map((r) => <button key={r} type="button" onClick={() => cambiar(r)} className="vk-presion bg-white text-slate-950 font-extrabold py-3 rounded-xl cursor-pointer">Ir a {NOMBRES[r]}</button>)}
        {EN_APP
          ? <button type="button" onClick={() => cerrarTodo()} className="vk-presion bg-white/10 ring-1 ring-white/15 font-extrabold py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer"><LogOut size={16} /> Cerrar sesión</button>
          : <button type="button" onClick={() => pasarACliente()} className="vk-presion bg-white/10 ring-1 ring-white/15 font-extrabold py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer"><UserRound size={16} /> Pasar a cliente</button>}
        <Link to="/mensajeria" className="text-sm text-white/60 font-bold mt-2">Volver al inicio</Link>
      </Pantalla>
    );
  }

  return (
    <Suspense fallback={<CargandoVista />}>
      {rol === 'domiciliario' && <IntroVisarka />}
      {rol === 'admin' && <PanelAdminMx usuario={s.user} selector={selector} />}
      {rol === 'tienda' && <PanelTienda usuario={s.user} tienda={s.tienda} selector={selector} />}
      {rol === 'domiciliario' && <PanelDomiciliario usuario={s.user} domi={s.domiciliario} selector={selector} />}
    </Suspense>
  );
}
