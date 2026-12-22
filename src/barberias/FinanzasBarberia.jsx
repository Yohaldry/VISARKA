import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import {
  Wallet, TrendingUp, TrendingDown, PiggyBank, Plus, Trash2, Download, HandCoins, Receipt, Scissors, Loader2, Check,
} from 'lucide-react';
import { db } from '../components/firebase';
import {
  CATEGORIAS_GASTO, METODOS_PAGO, calcularFinanzas, deISO, enRango, fechaCorta, hoyISO, nombreBarbero, pesos, rangoPeriodo, sumarDias,
} from './utilBarberia';
import { AvatarBarbero, Boton, Campo, Encabezado, Kpi, Modal, claseInput } from './ui';

const PERIODOS = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['semana', 'Semana'], ['quincena', 'Quincena'], ['mes', 'Mes'], ['rango', 'Rango']];

function ModalGasto({ uid, barbero, saldo, onCerrar, onAviso }) {
  const [f, setF] = useState({
    categoria: barbero ? 'Pago a barberos' : 'Arriendo', concepto: barbero ? `Pago a ${nombreBarbero(barbero)}` : '',
    monto: barbero && saldo > 0 ? String(Math.round(saldo)) : '', fecha: hoyISO(), metodo: 'efectivo',
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const guardar = async () => {
    if (!(Number(f.monto) > 0)) return setError('Escribe el valor.');
    if (!f.concepto.trim()) return setError('Escribe el concepto.');
    setGuardando(true);
    try {
      await addDoc(collection(db, 'egresos'), {
        establecimientoId: uid, categoria: f.categoria, concepto: f.concepto.trim(), monto: Number(f.monto), fecha: f.fecha,
        metodoPago: f.metodo, ...(barbero ? { barberoId: barbero.id, barberoNombre: nombreBarbero(barbero) } : {}),
        tipo: 'gasto_establecimiento', createdAt: new Date().toISOString(),
      });
      onAviso(barbero ? 'Pago al barbero registrado' : 'Gasto registrado');
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar.');
    } finally { setGuardando(false); }
  };
  return (
    <Modal titulo={barbero ? `Pagar a ${nombreBarbero(barbero)}` : 'Registrar gasto'} subtitulo={barbero ? `Saldo pendiente del periodo: ${pesos(saldo)}` : 'Arriendo, insumos, servicios, publicidad…'} onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={guardando} className="w-full py-3">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton>}>
      <div className="space-y-3">
        {!barbero && (
          <Campo etiqueta="Categoría">
            <select value={f.categoria} onChange={(e) => set('categoria', e.target.value)} className={claseInput}>{CATEGORIAS_GASTO.filter((c) => c !== 'Pago a barberos').map((c) => <option key={c}>{c}</option>)}</select>
          </Campo>
        )}
        <Campo etiqueta="Concepto"><input value={f.concepto} onChange={(e) => set('concepto', e.target.value)} placeholder="Ej. Arriendo de diciembre" className={claseInput} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Valor (COP)"><input inputMode="numeric" value={f.monto} onChange={(e) => set('monto', e.target.value.replace(/\D/g, ''))} className={claseInput} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} className={claseInput} /></Campo>
        </div>
        <Campo etiqueta="Pagado con">
          <select value={f.metodo} onChange={(e) => set('metodo', e.target.value)} className={claseInput}>{METODOS_PAGO.map((m) => <option key={m.id} value={m.id}>{m.texto}</option>)}</select>
        </Campo>
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

function descargarCSV(nombre, filas) {
  const csv = filas.map((f) => f.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function FinanzasBarberia({ uid, establecimiento, activos: activosHoy, exBarberos = [], citas, registros, gastos, onAviso, embebido = false }) {
  const activos = useMemo(() => [...activosHoy, ...exBarberos], [activosHoy, exBarberos]);
  const [periodo, setPeriodo] = useState('quincena');
  const [desde, setDesde] = useState(sumarDias(hoyISO(), -6));
  const [hasta, setHasta] = useState(hoyISO());
  const [modalGasto, setModalGasto] = useState(null);
  const rango = useMemo(() => rangoPeriodo(periodo, desde, hasta), [periodo, desde, hasta]);
  const fin = useMemo(() => calcularFinanzas({ citas, registros, gastos, equipo: activos, rango }), [citas, registros, gastos, activos, rango]);
  const gastosPeriodo = gastos.filter((g) => enRango(String(g.fecha || '').slice(0, 10), rango)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

  const dias = [];
  for (let d = rango[0]; d <= rango[1] && dias.length < 62; d = sumarDias(d, 1)) dias.push(d);
  const maxDia = Math.max(1, ...dias.map((d) => fin.porDia[d] || 0));
  const totalMetodos = Object.values(fin.metodos).reduce((a, b) => a + b, 0) || 1;

  const borrarGasto = async (g) => {
    try { await deleteDoc(doc(db, 'egresos', g.id)); onAviso('Gasto eliminado'); } catch (e) { console.error(e); onAviso('No se pudo eliminar.'); }
  };

  const exportar = () => {
    const filas = [
      ['Reporte', establecimiento.nombre || 'Barbería', `${rango[0]} a ${rango[1]}`],
      [],
      ['Ingresos por servicios', fin.bruto], ['Comisiones de barberos', fin.comisiones], ['Otros gastos', fin.otrosGastos], ['Utilidad', fin.utilidad],
      [],
      ['Barbero', 'Servicios', 'Producido', 'Comisión', 'Pagado', 'Saldo'],
      ...fin.barberos.map((r) => [nombreBarbero(r.barbero), r.servicios, r.bruto, r.comision, r.pagado, r.comision - r.pagado]),
      [],
      ['Fecha', 'Categoría', 'Concepto', 'Valor'],
      ...gastosPeriodo.map((g) => [g.fecha, g.categoria, g.concepto, g.monto]),
    ];
    descargarCSV(`finanzas-${rango[0]}-${rango[1]}.csv`, filas);
  };

  return (
    <div className="space-y-4">
      {embebido ? (
        // Dentro de Caja y finanzas: el título ya está arriba, solo van las acciones.
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-500">Facturación del equipo · {rango[0] === rango[1] ? fechaCorta(rango[0]) : `${fechaCorta(rango[0])} – ${fechaCorta(rango[1])}`}</p>
          <div className="flex gap-2">
            <Boton variante="borde" className="!px-3 !py-2 text-xs" onClick={exportar}><Download size={15} /> Exportar</Boton>
            <Boton className="!px-3 !py-2 text-xs" onClick={() => setModalGasto({})}><Plus size={15} /> Registrar gasto</Boton>
          </div>
        </div>
      ) : (
        <Encabezado titulo="Finanzas" texto={rango[0] === rango[1] ? fechaCorta(rango[0]) : `${fechaCorta(rango[0])} – ${fechaCorta(rango[1])}`}>
          <Boton variante="borde" onClick={exportar}><Download size={16} /> Exportar</Boton>
          <Boton onClick={() => setModalGasto({})}><Plus size={16} /> Registrar gasto</Boton>
        </Encabezado>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex bg-white ring-1 ring-slate-200/80 rounded-full p-1 shadow-sm overflow-x-auto scrollbar-none max-w-full">
          {PERIODOS.map(([id, t]) => (
            <button key={id} type="button" onClick={() => setPeriodo(id)} className={`vk-presion shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${periodo === id ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>{t}</button>
          ))}
        </div>
        {periodo === 'rango' && (
          <div className="flex items-center gap-1.5">
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-sm" aria-label="Desde" />
            <span className="text-slate-400 text-xs">a</span>
            <input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-full px-3 py-1.5 text-sm" aria-label="Hasta" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="col-span-2 lg:col-span-1"><Kpi destacado titulo="Ingresos por servicios" valor={pesos(fin.bruto)} detalle={`${fin.finalizadas} servicios · ticket ${pesos(fin.ticket)}`} Icono={Wallet} /></div>
        <Kpi titulo="Comisiones barberos" valor={pesos(fin.comisiones)} detalle={`Pagado ${pesos(fin.pagosBarberos)}`} Icono={HandCoins} color="bg-violet-50 text-violet-600" />
        <Kpi titulo="Gastos" valor={pesos(fin.otrosGastos)} detalle={`${gastosPeriodo.filter((g) => !g.barberoId).length} registros`} Icono={TrendingDown} color="bg-rose-50 text-rose-600" />
        <Kpi titulo="Utilidad" valor={pesos(fin.utilidad)} detalle={fin.bruto ? `Margen ${Math.round((fin.utilidad / fin.bruto) * 100)}%` : 'Sin ingresos aún'} Icono={PiggyBank} color={fin.utilidad >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'} />
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4">
        <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm min-w-0">
          <h2 className="font-black text-slate-900 flex items-center gap-2"><TrendingUp size={16} className="text-blue-600" /> Producido por día</h2>
          {dias.length > 1 ? (
            <div className="mt-4 h-40 flex items-end gap-1 overflow-x-auto scrollbar-none">
              {dias.map((d) => {
                const v = fin.porDia[d] || 0;
                return (
                  <div key={d} className="flex-1 min-w-[0.9rem] h-full flex flex-col justify-end items-center gap-1 group" title={`${fechaCorta(d)}: ${pesos(v)}`}>
                    <div className={`w-full rounded-t-md transition-all ${d === hoyISO() ? 'bg-vk' : 'bg-sky-200 group-hover:bg-sky-300'}`} style={{ height: `${Math.max(v ? 4 : 1, (v / maxDia) * 100)}%` }} />
                    {dias.length <= 16 && <span className="text-[9px] font-bold text-slate-400">{deISO(d).getDate()}</span>}
                  </div>
                );
              })}
            </div>
          ) : <p className="text-3xl font-black text-slate-900 mt-3">{pesos(fin.bruto)}</p>}

          <h3 className="font-black text-slate-900 mt-6 text-sm">Caja por método de pago</h3>
          {Object.keys(fin.metodos).length === 0 ? <p className="text-sm text-slate-500 mt-1">Sin cobros en este periodo.</p> : (
            <ul className="mt-2 space-y-2">
              {Object.entries(fin.metodos).sort((a, b) => b[1] - a[1]).map(([m, v]) => (
                <li key={m}>
                  <div className="flex justify-between text-sm"><span className="block first-letter:uppercase font-semibold text-slate-600">{METODOS_PAGO.find((x) => x.id === m)?.texto || m}</span><span className="font-extrabold text-slate-900 tabular-nums">{pesos(v)}</span></div>
                  <div className="h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden"><div className="h-full bg-vk rounded-full" style={{ width: `${(v / totalMetodos) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
          <h2 className="font-black text-slate-900 flex items-center gap-2"><Scissors size={16} className="text-blue-600" /> Servicios más vendidos</h2>
          {fin.porServicio.length === 0 ? <p className="text-sm text-slate-500 mt-2">Aún no hay servicios finalizados.</p> : (
            <ol className="mt-3 space-y-2">
              {fin.porServicio.slice(0, 6).map(([s, n], i) => (
                <li key={s} className="flex items-center gap-2.5 text-sm">
                  <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-black flex items-center justify-center shrink-0">{i + 1}</span>
                  <span className="flex-1 truncate font-semibold text-slate-700">{s}</span>
                  <span className="font-black text-slate-900">{n}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="grid grid-cols-2 gap-2 mt-5 text-center">
            <div className="bg-rose-50 rounded-2xl py-2.5"><p className="text-lg font-black text-rose-700">{fin.canceladas}</p><p className="text-[10px] font-bold text-rose-600">Cancelaciones</p></div>
            <div className="bg-slate-100 rounded-2xl py-2.5"><p className="text-lg font-black text-slate-700">{fin.inasistencias}</p><p className="text-[10px] font-bold text-slate-500">No asistieron</p></div>
          </div>
        </section>
      </div>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center justify-between">
          <h2 className="font-black text-slate-900">Liquidación de barberos</h2>
          <span className="text-[11px] font-bold text-slate-400">Comisión − pagado = saldo</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[36rem]">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 text-left">
                <th className="px-4 sm:px-5 py-2 font-extrabold">Barbero</th><th className="px-2 py-2 font-extrabold text-right">Servicios</th>
                <th className="px-2 py-2 font-extrabold text-right">Producido</th><th className="px-2 py-2 font-extrabold text-right">Comisión</th>
                <th className="px-2 py-2 font-extrabold text-right">Pagado</th><th className="px-2 py-2 font-extrabold text-right">Saldo</th><th className="px-4 sm:px-5 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fin.barberos.length === 0 && <tr><td colSpan={7} className="px-5 py-6 text-center text-slate-500">Sin movimientos en este periodo.</td></tr>}
              {fin.barberos.map((r) => {
                const saldo = r.comision - r.pagado;
                return (
                  <tr key={r.barbero.id}>
                    <td className="px-4 sm:px-5 py-2.5"><span className="flex items-center gap-2.5"><AvatarBarbero b={r.barbero} tam="w-8 h-8 text-[11px]" /><span className="min-w-0"><span className="block font-bold text-slate-900 truncate max-w-[10rem]">{nombreBarbero(r.barbero)}</span>{r.barbero.exVinculado && <span className="block text-[10px] font-bold text-slate-400">Desvinculado · números congelados</span>}</span></span></td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{r.servicios}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums font-semibold">{pesos(r.bruto)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{pesos(r.comision)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-emerald-700">{pesos(r.pagado)}</td>
                    <td className={`px-2 py-2.5 text-right tabular-nums font-black ${saldo > 0 ? 'text-amber-700' : 'text-slate-400'}`}>{pesos(saldo)}</td>
                    <td className="px-4 sm:px-5 py-2.5 text-right">
                      {saldo > 0 && <Boton variante="borde" className="!px-3 !py-1.5 !text-xs" onClick={() => setModalGasto({ barbero: r.barbero, saldo })}>Pagar</Boton>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-slate-900 flex items-center gap-2"><Receipt size={16} className="text-rose-600" /> Gastos y pagos</h2>
          <button type="button" onClick={() => setModalGasto({})} className="text-xs font-bold text-blue-700 cursor-pointer flex items-center gap-1"><Plus size={14} /> Agregar</button>
        </div>
        {gastosPeriodo.length === 0 ? <p className="text-sm text-slate-500 mt-2">No hay gastos en este periodo.</p> : (
          <ul className="mt-2 divide-y divide-slate-100">
            {gastosPeriodo.map((g) => (
              <li key={g.id} className="py-2.5 flex items-center gap-3">
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-slate-900 truncate">{g.concepto}</span>
                  <span className="block text-[11px] text-slate-500 first-letter:uppercase">{fechaCorta(String(g.fecha).slice(0, 10))} · {g.categoria}</span>
                </span>
                <span className="text-sm font-black text-rose-700 tabular-nums">−{pesos(g.monto)}</span>
                <button type="button" onClick={() => borrarGasto(g)} aria-label="Eliminar gasto" className="vk-presion w-8 h-8 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {modalGasto && <ModalGasto uid={uid} barbero={modalGasto.barbero} saldo={modalGasto.saldo} onCerrar={() => setModalGasto(null)} onAviso={onAviso} />}
    </div>
  );
}
