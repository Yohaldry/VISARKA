// Finanzas de VISARKA con el método de los jarrones (reparto «Para empresa», editable).
// Las membresías aprobadas entran solas como ingreso y se reparten por porcentaje.
import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Crown, Loader2, Pencil, Plus, Settings2, Trash2, Wallet } from 'lucide-react';
import { Boton, Campo, Modal, claseInput } from '../../barberias/ui';
import { pesos } from '../../barberias/utilBarberia';
import { Filtros, rangoAdmin } from '../uiAdmin';
import { borrarMovimiento, calcularJarrones, crearMovimiento, guardarJarrones, hoyIso, JARRONES_EMPRESA, useConfigFinanzas, useMovimientosVisarka } from './datosVisarka';

const PERIODOS = [['mes', 'Este mes'], ['ultimos30', '30 días'], ['anio', 'Este año'], ['todo', 'Todo']];
const fechaBonita = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function FinanzasVisarka({ datos, onAviso }) {
  const config = useConfigFinanzas();
  const movimientos = useMovimientosVisarka();
  const [periodo, setPeriodo] = useState('mes');
  const [modal, setModal] = useState(null); // 'ingreso' | 'gasto' | 'traslado' | 'jarrones'
  const rango = useMemo(() => (periodo === 'todo' ? null : periodo === 'anio' ? [`${new Date().getFullYear()}-01-01`, `${new Date().getFullYear()}-12-31`] : rangoAdmin(periodo)), [periodo]);

  const r = useMemo(() => (config && movimientos ? calcularJarrones({ jarrones: config.jarrones, pagosMembresia: datos.pagosMembresia, movimientos, rango }) : null), [config, movimientos, datos.pagosMembresia, rango]);
  // Los saldos de los jarrones se acumulan desde siempre (es dinero guardado); el periodo filtra ingresos, gastos y la lista.
  const acumulado = useMemo(() => (config && movimientos ? calcularJarrones({ jarrones: config.jarrones, pagosMembresia: datos.pagosMembresia, movimientos }) : null), [config, movimientos, datos.pagosMembresia]);

  if (!r || !acumulado) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-blue-600" /></div>;
  const totalSaldo = acumulado.jarrones.reduce((a, j) => a + j.saldo, 0);

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1430] via-[#13307a] to-[#0369a1] text-white p-5 shadow-xl shadow-blue-900/20">
        <span className="absolute -right-14 -top-14 w-56 h-56 rounded-full bg-sky-400/20 blur-2xl pointer-events-none" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[0.25em] text-sky-200 flex items-center gap-1.5"><Wallet size={12} /> FINANZAS VISARKA</p>
            <p className="text-3xl sm:text-4xl font-black tabular-nums mt-1">{pesos(totalSaldo)}</p>
            <p className="text-xs text-white/70">Guardado entre todos los jarrones</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setModal('ingreso')} className="vk-presion h-10 px-3.5 rounded-xl bg-emerald-400 text-slate-900 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"><ArrowDownLeft size={16} /> Ingreso</button>
            <button type="button" onClick={() => setModal('gasto')} className="vk-presion h-10 px-3.5 rounded-xl bg-white text-slate-900 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"><ArrowUpRight size={16} /> Gasto</button>
            <button type="button" onClick={() => setModal('traslado')} className="vk-presion h-10 px-3 rounded-xl bg-white/10 ring-1 ring-white/20 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer" aria-label="Mover entre jarrones"><ArrowLeftRight size={16} /><span className="hidden sm:inline">Mover</span></button>
            <button type="button" onClick={() => setModal('jarrones')} className="vk-presion h-10 w-10 rounded-xl bg-white/10 ring-1 ring-white/20 inline-flex items-center justify-center cursor-pointer" aria-label="Editar porcentajes"><Settings2 size={16} /></button>
          </div>
        </div>
      </section>

      <Filtros etiqueta="Periodo" opciones={PERIODOS} valor={periodo} onCambiar={setPeriodo} />
      <div className="grid grid-cols-3 gap-2">
        {[['Ingresos', r.ingresos, 'text-emerald-600'], ['Gastos', r.gastos, 'text-rose-600'], ['Resultado', r.neto, r.neto >= 0 ? 'text-slate-900' : 'text-rose-600']].map(([t, v, c]) => (
          <div key={t} className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3 shadow-sm">
            <p className="text-[11px] font-extrabold text-slate-500">{t}</p>
            <p className={`text-base sm:text-xl font-black tabular-nums truncate ${c}`}>{pesos(v)}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="font-black text-slate-900 mb-2">Jarrones</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
          {acumulado.jarrones.map((j) => {
            const lleno = j.entra > 0 ? Math.max(0, Math.min(100, (j.saldo / j.entra) * 100)) : 0;
            return (
              <div key={j.id} className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: j.color }} />
                  <p className="text-xs font-extrabold text-slate-700 truncate flex-1">{j.nombre}</p>
                  <span className="text-[11px] font-black text-slate-400 tabular-nums">{j.pct}%</span>
                </div>
                <p className={`mt-1.5 text-lg font-black tabular-nums ${j.saldo < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{pesos(j.saldo)}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${lleno}%`, background: j.color }} /></div>
                <p className="text-[10px] text-slate-500 mt-1">Entró {pesos(j.entra)} · salió {pesos(j.sale)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900">Movimientos</h2>
        {r.movimientos.length === 0 ? <p className="text-sm text-slate-500 py-6 text-center">Sin movimientos en este periodo.</p> : (
          <ul className="mt-2 divide-y divide-slate-100">
            {r.movimientos.slice(0, 120).map((m) => {
              const j = (id) => config.jarrones.find((x) => x.id === id)?.nombre || '';
              const sub = m.tipo === 'ingreso' ? (m.jarron ? `Todo a ${j(m.jarron)}` : 'Repartido en los jarrones') : m.tipo === 'gasto' ? j(m.jarron) : `${j(m.desde)} → ${j(m.hacia)}`;
              return (
                <li key={m.id} className="flex items-center gap-2.5 py-2.5">
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${m.tipo === 'ingreso' ? 'bg-emerald-50 text-emerald-600' : m.tipo === 'gasto' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'}`}>
                    {m.auto ? <Crown size={15} /> : m.tipo === 'ingreso' ? <ArrowDownLeft size={15} /> : m.tipo === 'gasto' ? <ArrowUpRight size={15} /> : <ArrowLeftRight size={15} />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{m.concepto || (m.tipo === 'traslado' ? 'Movimiento entre jarrones' : 'Sin concepto')}</p>
                    <p className="text-[11px] text-slate-500 truncate">{fechaBonita(m.fecha)} · {sub}{m.detalle ? ` · ${m.detalle}` : ''}</p>
                  </div>
                  <p className={`text-sm font-black tabular-nums shrink-0 ${m.tipo === 'ingreso' ? 'text-emerald-600' : m.tipo === 'gasto' ? 'text-rose-600' : 'text-slate-500'}`}>{m.tipo === 'gasto' ? '−' : m.tipo === 'ingreso' ? '+' : ''}{pesos(m.monto)}</p>
                  {!m.auto && (
                    <button type="button" aria-label="Borrar movimiento" onClick={async () => { if (window.confirm('¿Borrar este movimiento?')) { await borrarMovimiento(m.id); onAviso('Movimiento borrado'); } }} className="w-8 h-8 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-[11px] text-slate-400 mt-2">Las membresías aprobadas entran solas (con la corona). Los saldos de los jarrones se cuentan desde siempre.</p>
      </section>

      {modal === 'jarrones' && <ModalJarrones jarrones={config.jarrones} onCerrar={() => setModal(null)} onAviso={onAviso} />}
      {['ingreso', 'gasto', 'traslado'].includes(modal) && <ModalMovimiento tipo={modal} jarrones={acumulado.jarrones} onCerrar={() => setModal(null)} onAviso={onAviso} />}
    </div>
  );
}

export function ModalMovimiento({ tipo, jarrones, onCerrar, onAviso, inicial = {} }) {
  const [monto, setMonto] = useState(inicial.monto ? String(inicial.monto) : '');
  const [concepto, setConcepto] = useState(inicial.concepto || '');
  const [fecha, setFecha] = useState(hoyIso());
  const [jarron, setJarron] = useState(inicial.jarron || (tipo === 'ingreso' ? '' : jarrones[0]?.id));
  const [desde, setDesde] = useState(jarrones[2]?.id || jarrones[0]?.id);
  const [hacia, setHacia] = useState(jarrones[0]?.id);
  const [guardando, setGuardando] = useState(false);
  const valor = Math.round(Number(String(monto).replace(/\D/g, '')) || 0);
  const titulo = { ingreso: 'Nuevo ingreso', gasto: 'Nuevo gasto', traslado: 'Mover entre jarrones' }[tipo];
  const valido = valor > 0 && (tipo !== 'traslado' || desde !== hacia) && (tipo === 'traslado' || concepto.trim());

  const guardar = async () => {
    if (!valido || guardando) return;
    setGuardando(true);
    try {
      await crearMovimiento({ tipo, monto: valor, concepto: concepto.trim().slice(0, 120), fecha, ...(tipo === 'traslado' ? { desde, hacia } : jarron ? { jarron } : {}), ...(inicial.servicioId ? { servicioId: inicial.servicioId } : {}) });
      onAviso(tipo === 'gasto' ? 'Gasto registrado' : tipo === 'ingreso' ? 'Ingreso registrado' : 'Dinero movido');
      onCerrar(true);
    } catch (e) {
      onAviso(`No se pudo guardar (${e?.code || 'error'})`);
      setGuardando(false);
    }
  };

  return (
    <Modal titulo={titulo} onCerrar={() => onCerrar(false)} pie={<Boton className="w-full" disabled={!valido || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Guardar</Boton>}>
      <div className="space-y-3">
        <Campo etiqueta="Monto (pesos)"><input inputMode="numeric" autoFocus value={valor ? valor.toLocaleString('es-CO') : ''} onChange={(e) => setMonto(e.target.value)} placeholder="0" className={`${claseInput} text-lg font-black`} /></Campo>
        {tipo !== 'traslado' && <Campo etiqueta="Concepto"><input value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={120} placeholder={tipo === 'gasto' ? 'Ej: Firebase de diciembre' : 'Ej: Patrocinio'} className={claseInput} /></Campo>}
        {tipo === 'gasto' && (
          <Campo etiqueta="Sale del jarrón"><select value={jarron} onChange={(e) => setJarron(e.target.value)} className={claseInput}>{jarrones.map((j) => <option key={j.id} value={j.id}>{j.nombre} · {pesos(j.saldo)}</option>)}</select></Campo>
        )}
        {tipo === 'ingreso' && (
          <Campo etiqueta="Reparto" ayuda="Lo normal es repartirlo por porcentaje.">
            <select value={jarron} onChange={(e) => setJarron(e.target.value)} className={claseInput}>
              <option value="">Repartir en todos los jarrones</option>
              {jarrones.map((j) => <option key={j.id} value={j.id}>Todo a {j.nombre}</option>)}
            </select>
          </Campo>
        )}
        {tipo === 'traslado' && (
          <div className="grid grid-cols-2 gap-2">
            <Campo etiqueta="Desde"><select value={desde} onChange={(e) => setDesde(e.target.value)} className={claseInput}>{jarrones.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}</select></Campo>
            <Campo etiqueta="Hacia"><select value={hacia} onChange={(e) => setHacia(e.target.value)} className={claseInput}>{jarrones.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}</select></Campo>
          </div>
        )}
        <Campo etiqueta="Fecha"><input type="date" value={fecha} max={hoyIso()} onChange={(e) => setFecha(e.target.value || hoyIso())} className={claseInput} /></Campo>
      </div>
    </Modal>
  );
}

function ModalJarrones({ jarrones, onCerrar, onAviso }) {
  const [lista, setLista] = useState(() => jarrones.map((j) => ({ ...j })));
  const [guardando, setGuardando] = useState(false);
  const total = lista.reduce((a, j) => a + (Number(j.pct) || 0), 0);
  const cambiar = (i, k, v) => setLista((l) => l.map((j, x) => (x === i ? { ...j, [k]: v } : j)));
  const guardar = async () => {
    if (total !== 100 || lista.some((j) => !j.nombre.trim())) return;
    setGuardando(true);
    try {
      await guardarJarrones(lista.map((j) => ({ ...j, nombre: j.nombre.trim().slice(0, 40), pct: Number(j.pct) || 0 })));
      onAviso('Porcentajes guardados'); onCerrar();
    } catch (e) { onAviso(`No se pudo guardar (${e?.code || 'error'})`); setGuardando(false); }
  };
  return (
    <Modal titulo="Porcentajes de los jarrones" subtitulo="Cada ingreso se reparte así. Deben sumar 100 %." onCerrar={onCerrar}
      pie={(
        <div className="flex gap-2">
          <Boton variante="suave" onClick={() => setLista(JARRONES_EMPRESA.map((j) => ({ ...j })))}>Plan empresa</Boton>
          <Boton className="flex-1" disabled={total !== 100 || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Pencil size={15} />} Guardar</Boton>
        </div>
      )}>
      <div className="space-y-2">
        {lista.map((j, i) => (
          <div key={j.id} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: j.color }} />
            <input value={j.nombre} onChange={(e) => cambiar(i, 'nombre', e.target.value)} aria-label="Nombre del jarrón" className={`${claseInput} flex-1`} />
            <div className="relative w-24 shrink-0">
              <input inputMode="numeric" value={j.pct} onChange={(e) => cambiar(i, 'pct', Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0))} aria-label={`Porcentaje de ${j.nombre}`} className={`${claseInput} pr-7 text-right font-black`} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
            </div>
          </div>
        ))}
        <p className={`text-sm font-extrabold text-right ${total === 100 ? 'text-emerald-600' : 'text-rose-600'}`}>Total {total} %</p>
      </div>
    </Modal>
  );
}
