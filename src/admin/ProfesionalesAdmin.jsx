import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Mail, Phone, MapPin, Percent, Link2, Store, CalendarDays, ShieldCheck, ShieldOff, Bike, Scissors, BookOpen } from 'lucide-react';
import { AvatarBarbero, Boton, Encabezado, Modal, Vacio, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { diasDeBarbero, facturacion, fechaRegistro, nombreDe, normalizar, quincenaAnterior, quincenaDe, quincenaSiguiente, ultimasQuincenas } from './datosAdmin';
import { BarrasDias, EstadoCuenta, Filtros, ModalHabilitacion } from './uiAdmin';
import CartaPreciosAdmin from './CartaPreciosAdmin';

// Ficha completa de un barbero: datos de su cuenta, quincena actual y quincenas pasadas.
export function FichaProfesional({ prof, datos, onCerrar, onAviso }) {
  const [q, setQ] = useState(quincenaDe);
  const [habilitacion, setHabilitacion] = useState(false);
  const hoy = quincenaDe();
  const esActual = q.id === hoy.id;
  const detalle = useMemo(() => diasDeBarbero(datos, prof.id, q), [datos, prof.id, q]);
  const historial = useMemo(() => ultimasQuincenas(12).map((x) => {
    const r = diasDeBarbero(datos, prof.id, x);
    return { q: x, bruto: r.bruto, ganancia: r.comision, servicios: r.finalizadas };
  }), [datos, prof.id]);
  const barberia = datos.establecimientos.find((e) => e.id === (prof.establecimientoId || prof.establecimiento));
  const registro = fechaRegistro(prof);
  const nombre = nombreDe(prof);
  const actualProf = datos.profesionales.find((p) => p.id === prof.id) || prof;

  const filas = [
    [Mail, 'Correo', prof.correo || prof.email || '—'],
    [Phone, 'Teléfono', prof.telefono || '—'],
    [MapPin, 'Ciudad / zonas', [prof.ciudad, ...(prof.zonasTrabajo || [])].filter(Boolean).join(', ') || '—'],
    [Scissors, 'Especialidad', prof.especialidad || '—'],
    [Percent, 'Porcentaje del barbero', prof.porcentaje !== undefined && prof.porcentaje !== '' ? `${prof.porcentaje}%` : '—'],
    [Store, 'Barbería', barberia?.nombre || 'Independiente'],
    [Bike, 'Domicilios', prof.activodomicilios ? 'Activo ahora' : 'Apagado'],
    [CalendarDays, 'Registro', registro ? registro.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'],
  ];

  return (
    <Modal titulo={nombre} subtitulo={`ID ${prof.id}`} onCerrar={onCerrar} ancho="sm:max-w-3xl"
      pie={(
        <div className="flex flex-col sm:flex-row gap-2">
          <a href={`/reservar/${prof.id}`} target="_blank" rel="noreferrer" className="vk-presion flex-1 inline-flex items-center justify-center gap-1.5 font-extrabold text-sm px-4 py-3 rounded-xl bg-slate-100 text-slate-700"><Link2 size={16} /> Ver su link de reservas</a>
          <Boton variante={actualProf.inhabilitado ? 'exito' : 'peligro'} onClick={() => setHabilitacion(true)} className="flex-1 py-3">{actualProf.inhabilitado ? <><ShieldCheck size={16} /> Habilitar cuenta</> : <><ShieldOff size={16} /> Inhabilitar cuenta</>}</Boton>
        </div>
      )}>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <AvatarBarbero b={prof} tam="w-14 h-14 text-lg" />
          <div className="min-w-0">
            <EstadoCuenta inhabilitado={actualProf.inhabilitado} />
            {actualProf.inhabilitado && actualProf.motivoInhabilitado && <p className="text-xs text-rose-700 mt-1">Motivo: {actualProf.motivoInhabilitado}</p>}
          </div>
        </div>

        <section aria-label="Datos de la cuenta" className="grid sm:grid-cols-2 gap-2">
          {filas.map(([I, k, v]) => (
            <div key={k} className="flex items-start gap-2.5 bg-slate-50 rounded-2xl px-3 py-2.5">
              <I size={15} className="text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{k}</p><p className="text-sm font-bold text-slate-900 break-words">{v}</p></div>
            </div>
          ))}
        </section>

        <section aria-label="Quincena" className="ring-1 ring-slate-200 rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => setQ(quincenaAnterior(q))} aria-label="Quincena anterior" className="vk-presion w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><ChevronLeft size={18} /></button>
            <div className="text-center min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{esActual ? 'Quincena actual' : 'Quincena pasada'}</p>
              <p className="font-black text-slate-900 first-letter:uppercase">{q.txt}</p>
            </div>
            <button type="button" onClick={() => setQ(quincenaSiguiente(q))} disabled={esActual} aria-label="Quincena siguiente" className="vk-presion w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer disabled:opacity-30"><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {[['Facturado', pesos(detalle.bruto)], ['Ganancia barbero', pesos(detalle.comision)], ['Servicios', detalle.finalizadas]].map(([k, v]) => (
              <div key={k} className="bg-slate-50 rounded-2xl px-2.5 py-2"><p className="text-[10px] font-bold text-slate-500 truncate">{k}</p><p className="font-black text-slate-900 tabular-nums truncate">{v}</p></div>
            ))}
          </div>
          <div className="mt-4"><BarrasDias dias={detalle.dias} /></div>
          {detalle.canceladas > 0 && <p className="text-xs text-slate-500 mt-2">{detalle.canceladas} cita{detalle.canceladas === 1 ? '' : 's'} cancelada{detalle.canceladas === 1 ? '' : 's'} en esta quincena.</p>}
        </section>

        <section aria-label="Historial de quincenas">
          <h3 className="font-black text-slate-900 mb-2">Últimas 12 quincenas</h3>
          <div className="ring-1 ring-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="text-left px-3 py-2">Quincena</th><th className="text-right px-3 py-2">Facturado</th><th className="text-right px-3 py-2 hidden sm:table-cell">Ganancia</th><th className="text-right px-3 py-2">Serv.</th></tr></thead>
              <tbody>
                {historial.map((h) => (
                  <tr key={h.q.id} onClick={() => setQ(h.q)} className={`border-t border-slate-100 cursor-pointer hover:bg-blue-50/50 ${h.q.id === q.id ? 'bg-blue-50' : ''}`}>
                    <td className="px-3 py-2 font-bold text-slate-800 first-letter:uppercase">{h.q.txt}{h.q.id === hoy.id && <span className="ml-1.5 text-[10px] font-black text-amber-700 bg-amber-50 px-1.5 rounded-full">en curso</span>}</td>
                    <td className="px-3 py-2 text-right font-black tabular-nums">{pesos(h.bruto)}</td>
                    <td className="px-3 py-2 text-right tabular-nums hidden sm:table-cell">{pesos(h.ganancia)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{h.servicios}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {habilitacion && <ModalHabilitacion coleccion="profesionales" item={actualProf} nombre={nombre} onCerrar={() => setHabilitacion(false)} onAviso={onAviso} />}
    </Modal>
  );
}

const FILTROS = [['todos', 'Todos'], ['habilitados', 'Habilitados'], ['inhabilitados', 'Inhabilitados'], ['domicilio', 'Con domicilio activo']];

export default function ProfesionalesAdmin({ datos, filtroInicial = 'todos', onFicha, onAviso }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState(filtroInicial);
  const [q, setQ] = useState(quincenaDe);
  const [habilitacion, setHabilitacion] = useState(null);
  const [carta, setCarta] = useState(false);
  const hoy = quincenaDe();

  const fin = useMemo(() => facturacion(datos, [q.desde, q.hasta]), [datos, q]);
  const porId = useMemo(() => new Map(fin.barberos.map((b) => [b.barbero.id, b])), [fin]);
  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    return datos.profesionales
      .filter((p) => filtro === 'todos' || (filtro === 'habilitados' && !p.inhabilitado) || (filtro === 'inhabilitados' && p.inhabilitado) || (filtro === 'domicilio' && p.activodomicilios))
      .filter((p) => !t || normalizar([nombreDe(p), p.correo, p.email, p.telefono, p.ciudad].join(' ')).includes(t))
      .map((p) => ({ p, f: porId.get(p.id) || { bruto: 0, comision: 0, servicios: 0 } }))
      .sort((a, b) => b.f.bruto - a.f.bruto || nombreDe(a.p).localeCompare(nombreDe(b.p)));
  }, [datos.profesionales, filtro, buscar, porId]);
  const nombreBarberia = (p) => datos.establecimientos.find((e) => e.id === (p.establecimientoId || p.establecimiento))?.nombre || 'Independiente';

  return (
    <div className="space-y-4">
      <Encabezado titulo="Barberos" texto={`${datos.profesionales.length} cuentas · facturación de la quincena ${q.txt}`}>
        <Boton variante="borde" onClick={() => setCarta(true)}><BookOpen size={15} /> Carta de precios</Boton>
        <div className="flex items-center gap-1 bg-white ring-1 ring-slate-200 rounded-xl p-1">
          <button type="button" onClick={() => setQ(quincenaAnterior(q))} aria-label="Quincena anterior" className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer"><ChevronLeft size={16} /></button>
          <span className="text-xs font-extrabold text-slate-700 px-1 min-w-[6.5rem] text-center first-letter:uppercase">{q.id === hoy.id ? 'Quincena actual' : q.txt}</span>
          <button type="button" onClick={() => setQ(quincenaSiguiente(q))} disabled={q.id === hoy.id} aria-label="Quincena siguiente" className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer disabled:opacity-30"><ChevronRight size={16} /></button>
        </div>
      </Encabezado>

      <div className="flex flex-col lg:flex-row gap-2">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, correo, teléfono o ciudad" className={`${claseInput} pl-9`} aria-label="Buscar barbero" />
        </label>
        <Filtros etiqueta="Filtrar barberos" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />
      </div>

      {lista.length === 0 ? <Vacio Icono={Scissors} titulo="No hay barberos con ese filtro" /> : (
        <>
          {/* PC: tabla */}
          <div className="hidden md:block bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                <tr><th className="text-left px-4 py-2.5">Barbero</th><th className="text-left px-3 py-2.5">Barbería</th><th className="text-right px-3 py-2.5">Facturado</th><th className="text-right px-3 py-2.5">Ganancia</th><th className="text-right px-3 py-2.5">Serv.</th><th className="text-left px-3 py-2.5">Estado</th><th className="px-4 py-2.5" /></tr>
              </thead>
              <tbody>
                {lista.map(({ p, f }) => (
                  <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-2.5">
                      <button type="button" onClick={() => onFicha(p)} className="flex items-center gap-2.5 text-left cursor-pointer">
                        <AvatarBarbero b={p} tam="w-9 h-9 text-xs" />
                        <span className="min-w-0"><span className="block font-extrabold text-slate-900 truncate max-w-[14rem]">{nombreDe(p)}</span><span className="block text-[11px] text-slate-500 truncate max-w-[14rem]">{p.correo || p.email || p.telefono || '—'}</span></span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 truncate max-w-[10rem]">{nombreBarberia(p)}</td>
                    <td className="px-3 py-2.5 text-right font-black tabular-nums">{pesos(f.bruto)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{pesos(f.comision)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{f.servicios}</td>
                    <td className="px-3 py-2.5"><EstadoCuenta inhabilitado={p.inhabilitado} /></td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button type="button" onClick={() => onFicha(p)} className="text-xs font-bold text-blue-700 hover:underline cursor-pointer mr-3">Ver cuenta</button>
                      <button type="button" onClick={() => setHabilitacion(p)} className={`text-xs font-bold cursor-pointer ${p.inhabilitado ? 'text-emerald-700' : 'text-rose-600'}`}>{p.inhabilitado ? 'Habilitar' : 'Inhabilitar'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Teléfono: tarjetas */}
          <ul className="md:hidden space-y-2.5">
            {lista.map(({ p, f }) => (
              <li key={p.id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-3.5 shadow-sm">
                <button type="button" onClick={() => onFicha(p)} className="w-full flex items-center gap-3 text-left cursor-pointer">
                  <AvatarBarbero b={p} />
                  <span className="flex-1 min-w-0"><span className="block font-extrabold text-slate-900 truncate">{nombreDe(p)}</span><span className="block text-[11px] text-slate-500 truncate">{nombreBarberia(p)}</span></span>
                  <EstadoCuenta inhabilitado={p.inhabilitado} />
                </button>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {[['Facturado', pesos(f.bruto)], ['Ganancia', pesos(f.comision)], ['Servicios', f.servicios]].map(([k, v]) => (
                    <div key={k} className="bg-slate-50 rounded-xl px-2 py-1.5"><p className="text-[10px] text-slate-500 font-bold">{k}</p><p className="text-sm font-black tabular-nums truncate">{v}</p></div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2.5">
                  <Boton variante="suave" onClick={() => onFicha(p)} className="py-2">Ver cuenta</Boton>
                  <Boton variante={p.inhabilitado ? 'exito' : 'peligro'} onClick={() => setHabilitacion(p)} className="py-2">{p.inhabilitado ? 'Habilitar' : 'Inhabilitar'}</Boton>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {habilitacion && <ModalHabilitacion coleccion="profesionales" item={habilitacion} nombre={nombreDe(habilitacion)} onCerrar={() => setHabilitacion(null)} onAviso={onAviso} />}
      {carta && <CartaPreciosAdmin profesionales={datos.profesionales} onCerrar={() => setCarta(false)} onAviso={onAviso} />}
    </div>
  );
}
