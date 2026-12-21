import { useEffect, useMemo, useState } from 'react';
import { MapPin, Search, Check, ChevronDown, Loader2 } from 'lucide-react';
import { paisDe, cargarGeo } from './moneda';
import ElegirPais from './ElegirPais';

const quitarTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const claseCampo = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-2.5 text-[16px] sm:text-sm text-slate-900 outline-none transition';

// País → departamento/estado → ciudad, con buscador. Devuelve { pais, estado, ciudad, moneda }.
export default function SelectorUbicacion({ valor, onCambiar }) {
  const pais = paisDe(valor?.pais);
  const [estados, setEstados] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    let vivo = true;
    setEstados(null);
    cargarGeo(pais.iso).then((l) => { if (vivo) setEstados(l); });
    return () => { vivo = false; };
  }, [pais.iso]);

  const estado = valor?.estado || '';
  const ciudades = useMemo(() => {
    if (!estados) return [];
    if (estado) return (estados.find((e) => e.n === estado)?.c || []).map((c) => [c, estado]);
    return estados.flatMap((e) => e.c.map((c) => [c, e.n]));
  }, [estados, estado]);

  // Al escribir se busca en todo el país: elegir la ciudad también ajusta el departamento/estado.
  const filtradas = useMemo(() => {
    const q = quitarTildes(buscar);
    if (!q) return ciudades.slice(0, 80);
    const todas = (estados || []).flatMap((e) => e.c.map((c) => [c, e.n]));
    const propias = ciudades.filter(([c]) => quitarTildes(c).includes(q));
    const otras = todas.filter(([c, e]) => e !== estado && quitarTildes(c).includes(q));
    // Primero la coincidencia exacta, luego las que empiezan igual y al final las que la contienen.
    const peso = ([c]) => { const n = quitarTildes(c); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
    return [...propias, ...otras].map((x, i) => [x, peso(x), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([x]) => x).slice(0, 80);
  }, [ciudades, estados, estado, buscar]);

  const cambiar = (parcial) => onCambiar({ pais: pais.id, estado, ciudad: valor?.ciudad || '', moneda: pais.moneda, ...parcial });

  return (
    <div className="space-y-2.5">
      <div>
        <ElegirPais valor={valor?.pais || ''} confirmarCambio={!!valor?.pais} onCambiar={(p) => onCambiar({ pais: p.id, estado: '', ciudad: '', moneda: p.moneda })} />
        {pais.conversion && <p className="text-[11px] text-slate-500 mt-1">En Venezuela tus cuentas van en dólares y ves la conversión a bolívares.</p>}
      </div>

      <label className="block">
        <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><MapPin size={13} className="text-blue-600" /> {pais.etiquetaEstado}</span>
        <div className="relative">
          <select value={estado} onChange={(e) => cambiar({ estado: e.target.value, ciudad: '' })} className={`${claseCampo} appearance-none pr-9`} disabled={!estados}>
            <option value="">{estados ? `Todos los ${pais.etiquetaEstado === 'Departamento' ? 'departamentos' : 'estados'}` : 'Cargando…'}</option>
            {(estados || []).map((e) => <option key={e.n} value={e.n}>{e.n}</option>)}
          </select>
          <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </label>

      <div>
        <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5"><MapPin size={13} className="text-blue-600" /> Ciudad</span>
        <button type="button" onClick={() => setAbierto((v) => !v)} className={`${claseCampo} text-left flex items-center justify-between cursor-pointer`}>
          <span className={valor?.ciudad ? 'text-slate-900 font-semibold' : 'text-slate-400'}>{valor?.ciudad || 'Elige tu ciudad'}</span>
          <ChevronDown size={16} className="text-slate-400" />
        </button>
        {abierto && (
          <div className="mt-1.5 rounded-2xl ring-1 ring-slate-200 bg-white shadow-lg overflow-hidden">
            <div className="p-2 border-b border-slate-100 relative">
              <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input autoFocus value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Busca tu ciudad" className="w-full bg-slate-50 rounded-xl pl-8 pr-3 py-2 text-[16px] sm:text-sm outline-none" />
            </div>
            <div className="max-h-56 overflow-y-auto">
              {!estados && <p className="p-3 text-xs text-slate-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Cargando ciudades…</p>}
              {filtradas.map(([c, e]) => (
                <button key={`${e}|${c}`} type="button" onClick={() => { cambiar({ ciudad: c, estado: e }); setAbierto(false); setBuscar(''); }}
                  className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-sky-50 flex items-center justify-between gap-2 cursor-pointer">
                  <span><span className="font-semibold text-slate-900">{c}</span>{(!estado || e !== estado) && <span className="text-slate-400 text-xs"> · {e}</span>}</span>
                  {valor?.ciudad === c && <Check size={15} className="text-blue-600" />}
                </button>
              ))}
              {estados && buscar.trim() && (
                <button type="button" onClick={() => { cambiar({ ciudad: buscar.trim() }); setAbierto(false); setBuscar(''); }}
                  className="w-full text-left px-3.5 py-2.5 text-sm text-blue-700 font-bold hover:bg-sky-50 cursor-pointer">
                  Usar «{buscar.trim()}»
                </button>
              )}
              {estados && !buscar && ciudades.length > 80 && <p className="px-3.5 py-2 text-[11px] text-slate-400">Escribe para buscar entre {ciudades.length.toLocaleString('es-CO')} ciudades.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
