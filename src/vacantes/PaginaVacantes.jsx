import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Briefcase, Search, Store } from 'lucide-react';
import { dbCliente } from '../components/firebase';
import { PAISES } from '../components/ubicacion/moneda';
import { CARGOS, escucharVacantesAbiertas } from './vacantes';
import TarjetaVacante from './TarjetaVacante';

const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Clasificados de VISARKA: todas las vacantes abiertas de las barberías (público, sin sesión).
export default function PaginaVacantes() {
  const [vacantes, setVacantes] = useState(null);
  const [cargo, setCargo] = useState('');
  const [pais, setPais] = useState('');
  const [buscar, setBuscar] = useState('');

  useEffect(() => escucharVacantesAbiertas(dbCliente, setVacantes), []);

  const lista = useMemo(() => {
    const q = sinTildes(buscar);
    return (vacantes || []).filter((v) => (!cargo || v.cargo === cargo) && (!pais || (v.pais || 'Colombia') === pais)
      && (!q || sinTildes([v.barberiaNombre, v.ciudad, v.barberiaBarrio, v.cargo, v.descripcion].join(' ')).includes(q)));
  }, [vacantes, cargo, pais, buscar]);

  const chip = (activo, texto, onClick) => (
    <button type="button" onClick={onClick} aria-pressed={activo}
      className={`vk-presion px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap ring-1 cursor-pointer ${activo ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200'}`}>{texto}</button>
  );

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60">
      <header className="bg-vk-intenso text-white relative overflow-hidden">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10" />
        <div className="absolute left-1/3 -bottom-24 w-64 h-64 rounded-full bg-cyan-300/15" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-8 relative">
          <a href="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-100"><ArrowLeft size={16} /> VISARKA</a>
          <p className="mt-5 text-xs font-extrabold tracking-widest uppercase text-cyan-200 flex items-center gap-1.5"><Briefcase size={14} /> Clasificados VISARKA</p>
          <h1 className="text-3xl sm:text-4xl font-black mt-1 leading-tight">Vacantes en barberías</h1>
          <p className="text-sm sm:text-base text-sky-100 mt-1 max-w-xl">Encuentra tu próxima silla. Postúlate con tu hoja de vida y tus certificados en un toque.</p>
          <div className="mt-5 relative max-w-xl">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Busca por ciudad, barrio o barbería" aria-label="Buscar vacantes"
              className="w-full bg-white text-slate-900 rounded-2xl pl-11 pr-4 py-3.5 text-[16px] sm:text-sm outline-none shadow-xl" />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {chip(!pais, 'Todos los países', () => setPais(''))}
          {PAISES.map((p) => chip(pais === p.id, `${p.bandera} ${p.id}`, () => setPais(p.id)))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {chip(!cargo, 'Todos los cargos', () => setCargo(''))}
          {CARGOS.map((c) => chip(cargo === c, c, () => setCargo(c)))}
        </div>

        {vacantes === null ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-52 rounded-3xl" />)}</div>
        ) : lista.length === 0 ? (
          <div className="text-center py-14 bg-white rounded-3xl ring-1 ring-slate-200/80">
            <Briefcase className="mx-auto text-slate-300" size={40} />
            <p className="font-black text-slate-900 mt-2">No hay vacantes con esos filtros</p>
            <p className="text-sm text-slate-500">Vuelve pronto: las barberías publican vacantes todo el tiempo.</p>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-slate-500">{lista.length} {lista.length === 1 ? 'vacante abierta' : 'vacantes abiertas'}</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{lista.map((v) => <TarjetaVacante key={v.id} v={v} />)}</div>
          </>
        )}

        <a href="/cliente?acceso=entrar&destino=establecimiento" className="vk-presion flex items-center gap-3 bg-slate-900 text-white rounded-3xl p-4">
          <span className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0"><Store size={20} /></span>
          <span className="min-w-0">
            <span className="block text-sm font-black">¿Tienes una barbería?</span>
            <span className="block text-xs text-slate-300">Publica tus vacantes gratis desde tu panel de VISARKA.</span>
          </span>
        </a>
      </main>
    </div>
  );
}
