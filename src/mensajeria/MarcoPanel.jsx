import React from 'react';
import { Link } from 'react-router-dom';
import { cerrarTodo, pasarACliente, EN_APP } from '../clientes/pasarRol';
import { LogOut, Headset, UserRound } from 'lucide-react';
import { LogoMx } from './ui';
import { useBarrasSistema } from './barrasSistema';
import { linkSoporte } from './mx';

// Botón de soporte técnico por WhatsApp. `rol`: 'tienda' | 'domiciliario'.
export function BotonSoporte({ rol, guia, oscuro = false, texto = true, className = '' }) {
  return (
    <a href={linkSoporte(rol, guia)} target="_blank" rel="noreferrer" aria-label="Soporte técnico por WhatsApp" title="Soporte técnico"
      className={`vk-presion h-10 rounded-xl flex items-center justify-center gap-1.5 px-3 text-xs font-extrabold shrink-0 ${oscuro ? 'bg-white/10 text-white ring-1 ring-white/15' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'} ${className}`}>
      <Headset size={16} />{texto && <span>Soporte</span>}
    </a>
  );
}

// Estructura de los paneles de Mensajería Express: barra lateral en PC y barra inferior
// en teléfono. `pestanas`: [{ id, txt, Icono, insignia }].
// `lleno`: el contenido ocupa todo el alto disponible, sin márgenes (mapa a pantalla completa).
// `soporte`: rol ('tienda' | 'domiciliario') para mostrar el botón de soporte técnico.
export default function MarcoPanel({ titulo, subtitulo, pestanas, actual, onPestana, acciones, children, rolTxt, nombre, lleno = false, soporte = '' }) {
  useBarrasSistema(false);
  // En la web, tienda y domiciliario vuelven a su cuenta de cliente; en la APK y el admin se cierra sesión.
  const aCliente = !!soporte && !EN_APP;
  return (
    <div className={`bg-[#f5f6fa] text-slate-900 lg:pl-64 ${lleno ? 'h-dvh flex flex-col overflow-hidden' : 'min-h-dvh'}`}>
      {/* Barra lateral (PC) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-mx-noche text-white flex-col p-5 z-40">
        <Link to="/mensajeria"><LogoMx claro /></Link>
        <nav className="mt-9 space-y-1 flex-1" aria-label="Secciones">
          {pestanas.map(({ id, txt, Icono, insignia }) => (
            <button key={id} type="button" onClick={() => onPestana(id)} aria-current={actual === id ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${actual === id ? 'bg-white/12 text-white ring-1 ring-white/15' : 'text-white/60 hover:text-white hover:bg-white/5'}`}>
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${actual === id ? 'bg-mx shadow-lg shadow-orange-600/30' : 'bg-white/5'}`}><Icono size={16} /></span>
              <span className="flex-1 text-left">{txt}</span>
              {!!insignia && <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-mx text-[11px] font-black flex items-center justify-center">{insignia}</span>}
            </button>
          ))}
        </nav>
        <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-3">
          <p className="text-[10px] font-black tracking-widest uppercase text-orange-300">{rolTxt}</p>
          <p className="text-sm font-bold truncate mt-0.5">{nombre}</p>
          {soporte && <BotonSoporte rol={soporte} oscuro className="mt-2.5 w-full !h-9" />}
          <button type="button" onClick={() => (aCliente ? pasarACliente() : cerrarTodo())} className="mt-2.5 w-full flex items-center justify-center gap-2 text-xs font-bold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg py-2 cursor-pointer">{aCliente ? <><UserRound size={14} /> Pasar a cliente</> : <><LogOut size={14} /> Cerrar sesión</>}</button>
        </div>
      </aside>

      {/* Cabecera */}
      <header className={`${lleno ? 'relative shrink-0' : 'sticky top-0'} z-30 bg-[#f5f6fa]/85 backdrop-blur-md border-b border-slate-200/60 pt-[env(safe-area-inset-top)]`}>
        <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden"><LogoMx compacto /></span>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black leading-tight truncate">{titulo}</h1>
              {subtitulo && <p className="text-[11px] sm:text-xs text-slate-500 truncate">{subtitulo}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {acciones}
            {soporte && <BotonSoporte rol={soporte} texto={false} className="lg:hidden w-10 !px-0" />}
            <button type="button" onClick={() => (aCliente ? pasarACliente() : cerrarTodo())} aria-label={aCliente ? 'Pasar a cliente' : 'Cerrar sesión'} title={aCliente ? 'Pasar a cliente' : 'Cerrar sesión'} className="lg:hidden w-10 h-10 rounded-xl bg-white ring-1 ring-slate-200 flex items-center justify-center text-slate-600 cursor-pointer">{aCliente ? <UserRound size={17} /> : <LogOut size={17} />}</button>
          </div>
        </div>
      </header>

      {lleno ? (
        <div key={actual} className="relative flex-1 min-h-0">{children}</div>
      ) : (
        <div className="px-4 sm:px-6 lg:px-8 py-5 pb-28 lg:pb-10 max-w-7xl">
          <div key={actual} className="mx-fundido">{children}</div>
        </div>
      )}

      {/* Barra inferior (teléfono) */}
      <nav className={`lg:hidden ${lleno ? 'relative shrink-0' : 'fixed bottom-0 inset-x-0'} z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]`} aria-label="Secciones">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${pestanas.length}, minmax(0, 1fr))` }}>
          {pestanas.map(({ id, txt, Icono, insignia }) => (
            <button key={id} type="button" onClick={() => onPestana(id)} aria-current={actual === id ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] font-extrabold cursor-pointer transition ${actual === id ? 'text-slate-950' : 'text-slate-400'}`}>
              <span className={`relative w-11 h-7 rounded-full flex items-center justify-center transition-all duration-300 ${actual === id ? 'bg-mx text-white shadow-md shadow-orange-600/30' : ''}`}>
                <Icono size={17} />
                {!!insignia && <span className="absolute -top-1 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white">{insignia}</span>}
              </span>
              <span className="truncate max-w-full px-0.5">{txt}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
