import React, { Suspense, lazy, useState } from 'react';
import { signOut } from 'firebase/auth';
import { LayoutDashboard, Scissors, Store, Users, ShoppingBag, Crown, Truck, LogOut, Loader2, AlertTriangle, ArrowLeftRight, Gift } from 'lucide-react';
import { auth } from '../components/firebase';
import { useDatosAdmin } from './datosAdmin';
import ResumenAdmin from './ResumenAdmin';
import ProfesionalesAdmin, { FichaProfesional } from './ProfesionalesAdmin';
import BarberiasAdmin from './BarberiasAdmin';
import ClientesAdmin from './ClientesAdmin';
import MarketplaceAdmin from './MarketplaceAdmin';
import MembresiasAdmin from './MembresiasAdmin';
import ReferidosAdmin from './ReferidosAdmin';
import { useRetirosAdmin } from '../referidos/referidos';

const PanelAdminMx = lazy(() => import('../mensajeria/PanelAdminMx.jsx'));
const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

const SECCIONES = [
  { id: 'resumen', txt: 'Resumen', Icono: LayoutDashboard },
  { id: 'profesionales', txt: 'Barberos', Icono: Scissors },
  { id: 'barberias', txt: 'Barberías', Icono: Store },
  { id: 'membresias', txt: 'Membresías', Icono: Crown },
  { id: 'referidos', txt: 'Referidos', Icono: Gift },
  { id: 'clientes', txt: 'Clientes', Icono: Users },
  { id: 'marketplace', txt: 'Marketplace', Icono: ShoppingBag },
];

const leer = (k, def) => new URLSearchParams(window.location.search).get(k) || def;
const escribir = (cambios) => {
  const url = new URL(window.location.href);
  Object.entries(cambios).forEach(([k, v]) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k)));
  window.history.replaceState(null, '', url);
};

// Panel único de administración de VISARKA en /admin, con dos áreas separadas:
// 1) Barberos, barberías, clientes y marketplace.  2) Mensajería Express (tiendas y domiciliarios).
export default function AdminVisarka({ usuario }) {
  const [area, setAreaEstado] = useState(() => leer('area', 'barberos'));
  const [seccion, setSeccionEstado] = useState(() => (SECCIONES.some((s) => s.id === leer('s')) ? leer('s') : 'resumen'));
  const [filtroProf, setFiltroProf] = useState('todos');
  const [ficha, setFicha] = useState(null);
  const [aviso, setAviso] = useState('');
  const datos = useDatosAdmin();
  const retiros = useRetirosAdmin();

  const setArea = (a) => { setAreaEstado(a); escribir({ area: a === 'barberos' ? '' : a }); window.scrollTo({ top: 0 }); };
  const ir = (s, filtro) => {
    setSeccionEstado(s);
    if (filtro) setFiltroProf(filtro);
    escribir({ s: s === 'resumen' ? '' : s });
    window.scrollTo({ top: 0 });
  };
  const mostrarAviso = (t) => { setAviso(t); setTimeout(() => setAviso(''), 2800); };
  const salir = () => signOut(auth);

  if (area === 'mensajeria') {
    const volver = (
      <button type="button" onClick={() => setArea('barberos')} className="vk-presion h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
        <ArrowLeftRight size={14} /> <span className="hidden sm:inline">Barberos y barberías</span><span className="sm:hidden">Barberos</span>
      </button>
    );
    return (
      <Suspense fallback={<div className="min-h-dvh flex items-center justify-center"><Loader2 className="animate-spin text-orange-600" /></div>}>
        <PanelAdminMx usuario={usuario} selector={volver} />
      </Suspense>
    );
  }

  const actual = SECCIONES.find((s) => s.id === seccion);
  const permisosFaltan = Object.keys(datos.errores).length > 0;
  const pagosPorAprobar = (datos.pagosMembresia || []).filter((p) => p.estado === 'pendiente').length;
  const retirosPendientes = (retiros || []).filter((r) => r.estado === 'pendiente').length;
  const burbuja = (id) => (id === 'membresias' ? pagosPorAprobar : id === 'referidos' ? retirosPendientes : 0);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-800 lg:pl-64">
      {/* Barra lateral (PC) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-[#0a1124] text-white flex-col p-5 z-40">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-white p-1.5"><img src={LOGO} alt="" className="w-full h-full object-contain" /></span>
          <div><p className="font-black tracking-widest">VISARKA</p><p className="text-[10px] font-black tracking-[0.2em] text-sky-300">ADMINISTRADOR</p></div>
        </div>
        <p className="mt-8 mb-2 px-3 text-[10px] font-black tracking-widest uppercase text-white/40">Barberos y barberías</p>
        <nav className="space-y-1" aria-label="Secciones">
          {SECCIONES.map(({ id, txt, Icono }) => (
            <button key={id} type="button" onClick={() => ir(id)} aria-current={seccion === id ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${seccion === id ? 'bg-white/10 text-white ring-1 ring-white/15' : 'text-white/60 hover:text-white hover:bg-white/5'}`}>
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${seccion === id ? 'bg-vk' : 'bg-white/5'}`}><Icono size={16} /></span>{txt}
              {burbuja(id) > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-slate-900 text-[11px] font-black flex items-center justify-center">{burbuja(id)}</span>}
            </button>
          ))}
        </nav>
        <p className="mt-6 mb-2 px-3 text-[10px] font-black tracking-widest uppercase text-white/40">Otras áreas</p>
        <button type="button" onClick={() => setArea('mensajeria')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-white/60 hover:text-white hover:bg-white/5 cursor-pointer">
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/20 text-orange-300"><Truck size={16} /></span>Mensajería Express
        </button>
        <div className="mt-auto rounded-2xl bg-white/5 ring-1 ring-white/10 p-3">
          <p className="text-[10px] font-black tracking-widest uppercase text-sky-300">Sesión</p>
          <p className="text-sm font-bold truncate mt-0.5">{usuario.email}</p>
          <button type="button" onClick={salir} className="mt-2.5 w-full flex items-center justify-center gap-2 text-xs font-bold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg py-2 cursor-pointer"><LogOut size={14} /> Cerrar sesión</button>
        </div>
      </aside>

      {/* Cabecera (teléfono) */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="h-14 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img src={LOGO} alt="" className="w-8 h-8 object-contain" />
            <div className="min-w-0"><p className="text-[10px] font-black tracking-widest text-slate-400 leading-none">VISARKA ADMIN</p><p className="font-black text-slate-900 truncate leading-tight">{actual?.txt}</p></div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={() => setArea('mensajeria')} className="vk-presion h-9 px-3 rounded-xl bg-orange-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"><Truck size={14} /> Mensajería</button>
            <button type="button" onClick={salir} aria-label="Cerrar sesión" className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"><LogOut size={16} /></button>
          </div>
        </div>
      </header>

      <main className="px-4 sm:px-6 lg:px-8 py-5 pb-28 lg:pb-10 max-w-7xl">
        {permisosFaltan && (
          <p role="alert" className="mb-4 flex items-start gap-2 text-sm text-amber-900 bg-amber-50 ring-1 ring-amber-200 rounded-2xl px-3 py-2.5">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Algunos datos no se pudieron leer ({Object.keys(datos.errores).join(', ')}). Publica las reglas de Firestore más recientes.
          </p>
        )}
        {datos.cargando ? (
          <div className="space-y-3"><div className="vk-esqueleto h-10 w-48 rounded-xl" /><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="vk-esqueleto h-24 rounded-2xl" />)}</div><div className="vk-esqueleto h-72 rounded-3xl" /></div>
        ) : (
          <div key={seccion} className="vk-aparecer">
            {seccion === 'resumen' && <ResumenAdmin datos={datos} ir={ir} onFicha={setFicha} />}
            {seccion === 'profesionales' && <ProfesionalesAdmin key={filtroProf} datos={datos} filtroInicial={filtroProf} onFicha={setFicha} onAviso={mostrarAviso} />}
            {seccion === 'barberias' && <BarberiasAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'clientes' && <ClientesAdmin datos={datos} />}
            {seccion === 'marketplace' && <MarketplaceAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'membresias' && <MembresiasAdmin datos={datos} onAviso={mostrarAviso} />}
            {seccion === 'referidos' && <ReferidosAdmin datos={datos} onAviso={mostrarAviso} />}
          </div>
        )}
      </main>

      {/* Barra inferior (teléfono) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]" aria-label="Secciones">
        <div className="grid grid-cols-7">
          {SECCIONES.map(({ id, txt, Icono }) => (
            <button key={id} type="button" onClick={() => ir(id)} aria-current={seccion === id ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] font-extrabold cursor-pointer ${seccion === id ? 'text-blue-700' : 'text-slate-400'}`}>
              <span className={`relative w-11 h-7 rounded-full flex items-center justify-center transition ${seccion === id ? 'bg-blue-50' : ''}`}><Icono size={17} />{burbuja(id) > 0 && <span className="absolute -top-1 right-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-slate-900 text-[9px] font-black flex items-center justify-center">{burbuja(id)}</span>}</span><span className="truncate max-w-full px-0.5">{txt}</span>
            </button>
          ))}
        </div>
      </nav>

      {ficha && <FichaProfesional prof={ficha} datos={datos} onCerrar={() => setFicha(null)} onAviso={mostrarAviso} />}
      {aviso && <div role="status" className="fixed z-[100] left-1/2 -translate-x-1/2 bottom-24 lg:bottom-8 bg-slate-900 text-white text-sm font-bold px-4 py-2.5 rounded-full shadow-xl">{aviso}</div>}
    </div>
  );
}
