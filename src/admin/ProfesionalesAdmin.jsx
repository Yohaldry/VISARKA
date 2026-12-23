import React, { useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../components/firebase';
import SelectorUbicacion from '../components/ubicacion/SelectorUbicacion';
import { paisDe } from '../components/ubicacion/moneda';
import { Pencil, Loader2, ChevronLeft, ChevronRight, Search, Mail, Phone, MapPin, Percent, Link2, Store, CalendarDays, ShieldCheck, ShieldOff, Bike, Scissors, BookOpen, Activity, Moon, Trash2 } from 'lucide-react';
import { AvatarBarbero, Boton, Modal, Vacio, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { diasDeBarbero, facturacion, fechaRegistro, haceDias, nombreDe, normalizar, quincenaAnterior, quincenaDe, quincenaSiguiente, ultimasQuincenas } from './datosAdmin';
import { BotonCorreoVerificado, InterruptorVerificado, BarrasDias, EstadoCuenta, Filtros, FilaCuenta, ModalHabilitacion, ordenarPorMovimiento, PERIODOS_LISTA, rangoAdmin } from './uiAdmin';
import { proActivo } from '../barberias/membresia';
import CertificadosAdmin from './CertificadosAdmin';
import CartaPreciosAdmin from './CartaPreciosAdmin';

// Ficha completa de un profesional: datos de su cuenta, quincena actual y quincenas pasadas.
export function FichaProfesional({ prof, datos, actividad, onCerrar, onAviso, onVerEst, onEliminar }) {
  const [q, setQ] = useState(quincenaDe);
  const [habilitacion, setHabilitacion] = useState(false);
  const [ubicacion, setUbicacion] = useState(false);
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
    [MapPin, 'Ciudad / zonas', [actualProf.ciudad, actualProf.estado, actualProf.pais, ...(actualProf.zonasTrabajo || [])].filter(Boolean).join(', ') || '—', () => setUbicacion(true)],
    [Scissors, 'Especialidad', prof.especialidad || '—'],
    [Percent, 'Porcentaje del profesional', prof.porcentaje !== undefined && prof.porcentaje !== '' ? `${prof.porcentaje}%` : '—'],
    [Store, 'Establecimiento', barberia?.nombre || 'Independiente'],
    [Activity, 'Último movimiento', haceDias(actividad?.profesionales.get(prof.id)?.dias ?? 9999)],
    [Bike, 'Domicilios', prof.activodomicilios ? 'Activo ahora' : 'Apagado'],
    [CalendarDays, 'Registro', registro ? registro.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'],
  ];

  return (
    <Modal titulo={nombre} subtitulo={`ID ${prof.id}`} onCerrar={onCerrar} ancho="sm:max-w-3xl"
      pie={(
        <div className="flex flex-col sm:flex-row gap-2">
          {barberia && onVerEst && <button type="button" onClick={() => onVerEst(barberia)} className="vk-presion flex-1 inline-flex items-center justify-center gap-1.5 font-extrabold text-sm px-4 py-3 rounded-xl bg-blue-50 text-blue-700 cursor-pointer"><Store size={16} /> Ver su establecimiento</button>}
          <a href={`/reservar/${prof.id}`} target="_blank" rel="noreferrer" className="vk-presion flex-1 inline-flex items-center justify-center gap-1.5 font-extrabold text-sm px-4 py-3 rounded-xl bg-slate-100 text-slate-700"><Link2 size={16} /> Ver su link de reservas</a>
          <Boton variante={actualProf.inhabilitado ? 'exito' : 'peligro'} onClick={() => setHabilitacion(true)} className="flex-1 py-3">{actualProf.inhabilitado ? <><ShieldCheck size={16} /> Habilitar cuenta</> : <><ShieldOff size={16} /> Inhabilitar cuenta</>}</Boton>
          {onEliminar && <Boton variante="peligro" onClick={() => onEliminar(actualProf)} className="py-3 !bg-rose-600 !text-white" aria-label="Eliminar cuenta"><Trash2 size={16} /> <span className="sm:hidden">Eliminar cuenta</span></Boton>}
        </div>
      )}>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <AvatarBarbero b={prof} tam="w-14 h-14 text-lg" />
          <div className="min-w-0">
            <EstadoCuenta inhabilitado={actualProf.inhabilitado} />
            {actualProf.inhabilitadoPorInactividad && actualProf.inhabilitado && <p className="text-xs text-amber-700 mt-1 flex items-center gap-1"><Moon size={12} /> Pausada por inactividad: se reactiva sola cuando lo solicite.</p>}
            {actualProf.inhabilitado && actualProf.motivoInhabilitado && <p className="text-xs text-rose-700 mt-1">Motivo: {actualProf.motivoInhabilitado}</p>}
          </div>
        </div>
        <InterruptorVerificado coleccion="profesionales" item={actualProf} onAviso={onAviso} />
        <BotonCorreoVerificado tipo="profesional" item={actualProf} onAviso={onAviso} />

        <section aria-label="Datos de la cuenta" className="grid sm:grid-cols-2 gap-2">
          {filas.map(([I, k, v, editar]) => (
            <div key={k} className="flex items-start gap-2.5 bg-slate-50 rounded-2xl px-3 py-2.5">
              <I size={15} className="text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1"><p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{k}</p><p className="text-sm font-bold text-slate-900 break-words">{v}</p></div>
              {editar && <button type="button" onClick={editar} className="vk-presion shrink-0 self-center inline-flex items-center gap-1 text-xs font-extrabold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-full px-2.5 py-1.5 cursor-pointer"><Pencil size={12} /> Cambiar</button>}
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
            {[['Facturado', pesos(detalle.bruto)], ['Ganancia', pesos(detalle.comision)], ['Servicios', detalle.finalizadas]].map(([k, v]) => (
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
      {ubicacion && <ModalCiudad prof={actualProf} nombre={nombre} onCerrar={() => setUbicacion(false)} onAviso={onAviso} />}
    </Modal>
  );
}

// El admin corrige el país, departamento/estado y ciudad de un profesional (también su moneda).
function ModalCiudad({ prof, nombre, onCerrar, onAviso }) {
  const [u, setU] = useState({ pais: prof.pais || 'Colombia', estado: prof.estado || '', ciudad: prof.ciudad || '' });
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    if (!u.ciudad) return;
    setGuardando(true);
    try {
      const p = paisDe(u.pais);
      await updateDoc(doc(db, 'profesionales', prof.id), {
        pais: p.id, moneda: p.moneda, estado: u.estado || '', ciudad: u.ciudad,
        ...(prof.paisVerificadoEn ? {} : { paisVerificadoEn: new Date().toISOString() }),
      });
      onAviso?.(`${nombre}: ciudad cambiada a ${u.ciudad}`);
      onCerrar();
    } catch (e) { console.error(e); onAviso?.(`No se pudo cambiar la ciudad (${e.code || 'error'})`); setGuardando(false); }
  };
  return (
    <Modal titulo="Cambiar ciudad" subtitulo={nombre} onCerrar={onCerrar}
      pie={<Boton className="w-full" disabled={!u.ciudad || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />} Guardar ciudad</Boton>}>
      <p className="text-sm text-slate-600 mb-3">Ahora: <b>{[prof.ciudad, prof.estado, prof.pais].filter(Boolean).join(', ') || 'sin ciudad'}</b>. Con la nueva ciudad aparece en el ranking y en la búsqueda de esa zona.</p>
      <SelectorUbicacion valor={u} onCambiar={(x) => setU({ pais: x.pais, estado: x.estado || '', ciudad: x.ciudad || '' })} />
    </Modal>
  );
}

const FILTROS = [['todos', 'Todos'], ['pro', 'Pro'], ['domicilio', 'Domicilio activo'], ['inhabilitados', 'Inhabilitados']];

export default function ProfesionalesAdmin({ datos, actividad, filtroInicial = 'todos', onFicha, onAviso }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState(filtroInicial);
  const [periodo, setPeriodo] = useState('ultimos30');
  const [carta, setCarta] = useState(false);

  const fin = useMemo(() => facturacion(datos, rangoAdmin(periodo)), [datos, periodo]);
  const porId = useMemo(() => new Map(fin.barberos.map((b) => [b.barbero.id, b])), [fin]);
  const nombreEst = (p) => datos.establecimientos.find((e) => e.id === (p.establecimientoId || p.establecimiento))?.nombre || '';
  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    const filas = datos.profesionales
      .filter((p) => filtro === 'todos' || (filtro === 'pro' && proActivo(p)) || (filtro === 'inhabilitados' && p.inhabilitado) || (filtro === 'domicilio' && p.activodomicilios))
      .filter((p) => !t || normalizar([nombreDe(p), p.correo, p.email, p.telefono, p.ciudad].join(' ')).includes(t))
      .map((p) => {
        const f = porId.get(p.id) || { bruto: 0, comision: 0, servicios: 0 };
        return { id: p.id, item: p, bruto: f.bruto, servicios: f.servicios, dias: actividad.profesionales.get(p.id)?.dias ?? 9999 };
      });
    return ordenarPorMovimiento(filas, (x) => nombreDe(x.item));
  }, [datos.profesionales, filtro, buscar, porId, actividad]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-3">
      <CertificadosAdmin onAviso={onAviso} />
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">Profesionales</h1>
          <p className="text-xs text-slate-500">{datos.profesionales.length} cuentas · primero los que más facturan</p>
        </div>
        <button type="button" onClick={() => setCarta(true)} className="vk-presion shrink-0 h-9 px-3 rounded-xl bg-white ring-1 ring-slate-200 text-xs font-extrabold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"><BookOpen size={14} /> Carta de precios</button>
      </div>
      <label className="relative block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar profesional" className={`${claseInput} pl-9`} aria-label="Buscar profesional" />
      </label>
      <Filtros etiqueta="Periodo" opciones={PERIODOS_LISTA} valor={periodo} onCambiar={setPeriodo} />
      <Filtros etiqueta="Filtrar profesionales" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />

      {lista.length === 0 ? <Vacio Icono={Scissors} titulo="No hay profesionales con ese filtro" /> : (
        <ul className="bg-white ring-1 ring-slate-200/80 rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-100">
          {lista.map((x, n) => (
            <FilaCuenta key={x.id} fila={x} anterior={lista[n - 1]} onAbrir={() => onFicha(x.item)}
              avatar={<AvatarBarbero b={x.item} tam="w-9 h-9 text-xs" />}
              nombre={nombreDe(x.item)}
              sub={nombreEst(x.item) || 'Independiente'}
              etiquetas={[proActivo(x.item) && ['Pro', 'bg-amber-100 text-amber-800'], x.item.activodomicilios && ['Domicilio', 'bg-orange-100 text-orange-700']]} />
          ))}
        </ul>
      )}
      {carta && <CartaPreciosAdmin profesionales={datos.profesionales} onCerrar={() => setCarta(false)} onAviso={onAviso} />}
    </div>
  );
}
