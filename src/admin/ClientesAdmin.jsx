import { numeroWhatsApp } from '../components/ubicacion/moneda';
import React, { useMemo, useState } from 'react';
import { Search, Users, MessageCircle, Store, Scissors, Mail, Phone, MapPin, CalendarDays, ChevronRight, Bike, CalendarCheck2, CalendarX2, Clock3 } from 'lucide-react';
import { Modal, Vacio, claseInput } from '../barberias/ui';
import { barberoDe, cantidadServicios, estadoDe, fechaDe, pesos, precioDe, servicioDe } from '../barberias/utilBarberia';
import { fechaRegistro, nombreDe, normalizar } from './datosAdmin';
import { Filtros } from './uiAdmin';
import { esDomicilio } from './movimientosAdmin';

const FILTROS = [['todos', 'Todos'], ['establecimiento', 'De establecimientos'], ['profesional', 'De profesionales'], ['sin', 'Sin servicios']];
const tel10 = (t) => String(t || '').replace(/\D/g, '').slice(-10);
const correo = (c) => String(c.clienteEmail || c.correo || c.email || '').trim().toLowerCase();

// Une cada cuenta de cliente con sus citas (por cuenta, celular o correo) y con los negocios que lo atienden.
function indexarClientes(datos) {
  const ests = new Map(datos.establecimientos.map((e) => [e.id, e]));
  const pros = new Map(datos.profesionales.map((p) => [p.id, p]));
  const porId = new Map(); const porTel = new Map(); const porCorreo = new Map();
  const meter = (m, k, c) => { if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(c); };
  datos.citas.forEach((c) => {
    if (c.esBloqueo) return;
    meter(porId, c.clienteId, c);
    meter(porTel, tel10(c.clienteTelefono || c.telefono || c.telefonoCliente).length === 10 ? tel10(c.clienteTelefono || c.telefono || c.telefonoCliente) : '', c);
    meter(porCorreo, correo(c), c);
  });
  return (cliente) => {
    const vistas = new Map();
    [porId.get(cliente.id), porTel.get(tel10(cliente.telefono).length === 10 ? tel10(cliente.telefono) : ''), porCorreo.get(String(cliente.email || '').toLowerCase())]
      .forEach((l) => (l || []).forEach((c) => vistas.set(c.id, c)));
    const citas = [...vistas.values()].sort((a, b) => `${fechaDe(b)} ${b.hora || ''}`.localeCompare(`${fechaDe(a)} ${a.hora || ''}`));
    const duenos = new Map();
    let servicios = 0; let gastado = 0;
    citas.forEach((c) => {
      const est = c.establecimientoId && ests.get(c.establecimientoId);
      const pro = pros.get(barberoDe(c));
      const clave = est ? `e${est.id}` : pro ? `p${pro.id}` : '';
      if (clave) {
        const d = duenos.get(clave) || { tipo: est ? 'establecimiento' : 'profesional', item: est || pro, nombre: est ? est.nombre || 'Establecimiento' : nombreDe(pro), citas: 0 };
        d.citas += 1; duenos.set(clave, d);
      }
      if (estadoDe(c) === 'finalizada') { servicios += cantidadServicios(c); gastado += precioDe(c); }
    });
    return { citas, duenos: [...duenos.values()].sort((a, b) => b.citas - a.citas), servicios, gastado, ests, pros };
  };
}

// Clientes: cada uno con el establecimiento o profesional que lo atiende. Al tocarlo se abre su ficha.
export default function ClientesAdmin({ datos, onCliente }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [limite, setLimite] = useState(60);
  const [abierto, setAbierto] = useState(null);

  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    const de = indexarClientes(datos);
    return datos.clientes.map((c) => ({ c, ...de(c), f: fechaRegistro(c) }))
      .filter((x) => filtro === 'todos' || (filtro === 'sin' && !x.duenos.length) || x.duenos.some((d) => d.tipo === filtro))
      .filter((x) => !t || normalizar([nombreDe(x.c), x.c.email, x.c.telefono, x.c.zona, x.c.ciudad, ...x.duenos.map((d) => d.nombre)].join(' ')).includes(t))
      .sort((a, b) => b.citas.length - a.citas.length || (b.f?.getTime() || 0) - (a.f?.getTime() || 0));
  }, [datos, buscar, filtro]);
  const abrir = (c) => (onCliente ? onCliente(c) : setAbierto(c));

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">Clientes</h1>
        <p className="text-xs text-slate-500">{datos.clientes.length} cuentas · toca uno para ver sus datos e historial</p>
      </div>
      <label className="relative block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar cliente, celular o negocio" className={`${claseInput} pl-9`} aria-label="Buscar cliente" />
      </label>
      <Filtros etiqueta="Filtrar clientes" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />
      {lista.length === 0 ? <Vacio Icono={Users} titulo="No hay clientes con esa búsqueda" /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
          <ul className="divide-y divide-slate-100">
            {lista.slice(0, limite).map(({ c, duenos, servicios, gastado }) => (
              <li key={c.id} className="flex items-center gap-1">
                <button type="button" onClick={() => abrir(c)} className="flex-1 min-w-0 px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer hover:bg-slate-50">
                  <span className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 bg-emerald-50 text-emerald-700">{nombreDe(c).slice(0, 1).toUpperCase()}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-extrabold text-slate-900 truncate">{nombreDe(c)}</p>
                    {duenos.length ? (
                      <p className="flex items-center gap-1 min-w-0 mt-0.5">
                        <span className={`shrink-0 inline-flex items-center gap-0.5 text-[9.5px] font-black px-1.5 py-px rounded-full ${duenos[0].tipo === 'establecimiento' ? 'bg-violet-100 text-violet-700' : 'bg-blue-100 text-blue-700'}`}>{duenos[0].tipo === 'establecimiento' ? <Store size={9} /> : <Scissors size={9} />}{duenos[0].tipo === 'establecimiento' ? 'Establecimiento' : 'Profesional'}</span>
                        <span className="text-[11px] text-slate-600 font-bold truncate">{duenos[0].nombre}</span>
                        {duenos.length > 1 && <span className="text-[10px] text-slate-400 shrink-0">+{duenos.length - 1}</span>}
                      </p>
                    ) : <p className="text-[11px] text-slate-400">Sin servicios todavía</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-[12.5px] font-black tabular-nums ${gastado ? 'text-slate-900' : 'text-slate-300'}`}>{pesos(gastado)}</p>
                    <p className="text-[10px] text-slate-500 tabular-nums">{servicios} serv.</p>
                  </div>
                </button>
                {c.telefono ? <a href={`https://wa.me/${numeroWhatsApp(tel10(c.telefono), c.pais || 'Colombia')}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${nombreDe(c)}`} className="w-8 h-8 mr-2 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"><MessageCircle size={14} /></a> : <span className="w-8 mr-2 shrink-0" />}
              </li>
            ))}
          </ul>
          {lista.length > limite && <button type="button" onClick={() => setLimite((l) => l + 60)} className="w-full py-3 text-sm font-bold text-blue-700 border-t border-slate-100 cursor-pointer">Ver más ({lista.length - limite})</button>}
        </div>
      )}
      {abierto && <FichaCliente cliente={abierto} datos={datos} onCerrar={() => setAbierto(null)} />}
    </div>
  );
}

const ESTADO = {
  finalizada: ['Finalizada', 'bg-emerald-50 text-emerald-700', CalendarCheck2],
  cancelada: ['Cancelada', 'bg-rose-50 text-rose-700', CalendarX2],
};
// Ficha del cliente: todos sus datos, de quién es y el historial de servicios agendados y finalizados.
export function FichaCliente({ cliente, datos, onCerrar, onNegocio }) {
  const r = useMemo(() => indexarClientes(datos)(cliente), [datos, cliente]);
  const f = fechaRegistro(cliente);
  const hoy = new Date().toISOString().slice(0, 10);
  const proximas = r.citas.filter((c) => fechaDe(c) >= hoy && !['finalizada', 'cancelada'].includes(estadoDe(c))).length;
  const filas = [
    [Mail, cliente.email],
    [Phone, cliente.telefono],
    [MapPin, [cliente.direccion, cliente.barrio || cliente.zona, cliente.ciudad, cliente.pais].filter(Boolean).join(', ')],
    [CalendarDays, f ? `Cliente desde el ${f.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''],
  ].filter(([, v]) => v);
  return (
    <Modal titulo={nombreDe(cliente)} subtitulo="Cliente" onCerrar={onCerrar} ancho="sm:max-w-xl">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[['Servicios', r.servicios], ['Gastado', pesos(r.gastado)], ['Próximas', proximas]].map(([t, v]) => (
            <div key={t} className="rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 py-2.5"><p className="text-base font-black text-slate-900 tabular-nums">{v}</p><p className="text-[10px] font-bold text-slate-500">{t}</p></div>
          ))}
        </div>
        <ul className="grid sm:grid-cols-2 gap-1.5">
          {filas.map(([Icono, v], i) => <li key={i} className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 rounded-xl px-2.5 py-2 min-w-0"><Icono size={13} className="text-slate-400 shrink-0" /><span className="truncate">{v}</span></li>)}
        </ul>
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-1.5">Lo atienden</h3>
          {r.duenos.length === 0 ? <p className="text-sm text-slate-500">Todavía no tiene servicios con nadie.</p> : (
            <div className="flex flex-wrap gap-1.5">
              {r.duenos.map((d) => (
                <button key={`${d.tipo}${d.item.id}`} type="button" disabled={!onNegocio} onClick={() => onNegocio?.(d.tipo, d.item)} className={`vk-presion inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ring-1 cursor-pointer disabled:cursor-default ${d.tipo === 'establecimiento' ? 'bg-violet-50 text-violet-800 ring-violet-200' : 'bg-blue-50 text-blue-800 ring-blue-200'}`}>
                  {d.tipo === 'establecimiento' ? <Store size={13} /> : <Scissors size={13} />} {d.nombre} <span className="opacity-60">· {d.citas}</span>{onNegocio && <ChevronRight size={12} />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-1.5">Historial de servicios</h3>
          {r.citas.length === 0 ? <p className="text-sm text-slate-500 py-3 text-center">Sin citas.</p> : (
            <ul className="space-y-1.5">
              {r.citas.slice(0, 80).map((c) => {
                const e = estadoDe(c);
                const [txt, clase, Icono] = ESTADO[e] || [e === 'pendiente' ? 'Pendiente' : 'Agendada', 'bg-blue-50 text-blue-700', Clock3];
                const est = c.establecimientoId && r.ests.get(c.establecimientoId);
                const pro = r.pros.get(barberoDe(c));
                return (
                  <li key={c.id} className="flex items-start gap-2.5 rounded-2xl ring-1 ring-slate-200/70 p-2.5">
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${clase}`}>{esDomicilio(c) ? <Bike size={15} /> : <Icono size={15} />}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 truncate">{servicioDe(c) || 'Servicio'}</p>
                      <p className="text-[11px] text-slate-500 truncate">{[est?.nombre, pro && nombreDe(pro), esDomicilio(c) && 'a domicilio'].filter(Boolean).join(' · ')}</p>
                      <p className="text-[10.5px] font-bold text-slate-400">{fechaDe(c)}{c.hora ? ` · ${c.hora}` : ''}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${clase}`}>{txt}</span>
                      {precioDe(c) > 0 && <p className="text-xs font-black text-slate-700 tabular-nums mt-1">{pesos(precioDe(c))}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
