import { rutaBarberia } from '../barberias/enlaceBarberia';
import React, { useMemo, useState } from 'react';
import { Search, Store, MapPin, Users, Package, ExternalLink, Phone } from 'lucide-react';
import { Boton, Encabezado, Vacio, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { facturacion, normalizar, quincenaDe } from './datosAdmin';
import { EstadoCuenta, Filtros, ModalHabilitacion } from './uiAdmin';
import { ChipMembresia } from '../barberias/Membresia';
import { estadoMembresia } from '../barberias/membresia';

const FILTROS = [['todos', 'Todas'], ['habilitados', 'Habilitadas'], ['inhabilitados', 'Inhabilitadas'], ['sinUbicacion', 'Sin ubicación']];

export default function BarberiasAdmin({ datos, onAviso }) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [habilitacion, setHabilitacion] = useState(null);
  const q = quincenaDe();

  const lista = useMemo(() => {
    const t = normalizar(buscar.trim());
    return datos.establecimientos
      .filter((e) => filtro === 'todos' || (filtro === 'habilitados' && !e.inhabilitado) || (filtro === 'inhabilitados' && e.inhabilitado) || (filtro === 'sinUbicacion' && !e.ubicacion))
      .filter((e) => !t || normalizar([e.nombre, e.email, e.direccion, e.ciudad, e.whatsapp].join(' ')).includes(t))
      .map((e) => {
        const equipo = datos.profesionales.filter((p) => (p.establecimientoId || p.establecimiento) === e.id);
        const ids = new Set(equipo.map((p) => p.id));
        const fin = facturacion({
          profesionales: equipo,
          citas: datos.citas.filter((c) => c.establecimientoId === e.id || ids.has(c.barberoId || c.profesionalId)),
          wallet: datos.wallet.filter((w) => ids.has(w.barberId || w.barberoId)),
        }, [q.desde, q.hasta]);
        return { e, equipo, fin, productos: datos.marketplace.filter((m) => m.establecimientoId === e.id).length };
      })
      .sort((a, b) => b.fin.bruto - a.fin.bruto);
  }, [datos, filtro, buscar, q.desde, q.hasta]);

  return (
    <div className="space-y-4">
      <Encabezado titulo="Barberías" texto={`${datos.establecimientos.length} establecimientos · facturación de la quincena ${q.txt}`} />
      <div className="flex flex-col lg:flex-row gap-2">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar barbería, dirección o ciudad" className={`${claseInput} pl-9`} aria-label="Buscar barbería" />
        </label>
        <Filtros etiqueta="Filtrar barberías" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />
      </div>
      {lista.length === 0 ? <Vacio Icono={Store} titulo="No hay barberías con ese filtro" /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {lista.map(({ e, equipo, fin, productos }) => (
            <article key={e.id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm flex flex-col">
              <div className="flex items-start gap-3">
                <span className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0"><Store size={19} /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-slate-900 truncate">{e.nombre || 'Barbería sin nombre'}</p>
                  <p className="text-[11px] text-slate-500 truncate">{e.email || '—'}</p>
                </div>
                <div className="flex flex-col items-end gap-1"><EstadoCuenta inhabilitado={e.inhabilitado} /><ChipMembresia estado={estadoMembresia(e)} /></div>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-slate-600">
                <li className="flex items-center gap-1.5 truncate"><MapPin size={13} className="text-slate-400 shrink-0" /> {[e.direccion, e.ciudad].filter(Boolean).join(', ') || 'Sin dirección'} {e.ubicacion ? <span className="text-emerald-700 font-bold">· en el mapa</span> : <span className="text-amber-700 font-bold">· sin ubicación</span>}</li>
                <li className="flex items-center gap-1.5"><Phone size={13} className="text-slate-400" /> {e.whatsapp || e.telefono || 'Sin WhatsApp'}</li>
                <li className="flex items-center gap-1.5"><Users size={13} className="text-slate-400" /> {equipo.length} barbero{equipo.length === 1 ? '' : 's'} · <Package size={13} className="text-slate-400" /> {productos} producto{productos === 1 ? '' : 's'}</li>
              </ul>
              {e.inhabilitado && e.motivoInhabilitado && <p className="text-xs text-rose-700 bg-rose-50 rounded-xl px-2.5 py-1.5 mt-2">Motivo: {e.motivoInhabilitado}</p>}
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="bg-slate-50 rounded-xl px-2.5 py-1.5"><p className="text-[10px] text-slate-500 font-bold">Facturado quincena</p><p className="font-black tabular-nums">{pesos(fin.bruto)}</p></div>
                <div className="bg-slate-50 rounded-xl px-2.5 py-1.5"><p className="text-[10px] text-slate-500 font-bold">Servicios</p><p className="font-black tabular-nums">{fin.finalizadas}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 mt-auto">
                <a href={rutaBarberia(e)} target="_blank" rel="noreferrer" className="vk-presion inline-flex items-center justify-center gap-1.5 font-extrabold text-sm py-2 rounded-xl bg-slate-100 text-slate-700"><ExternalLink size={14} /> Su agenda</a>
                <Boton variante={e.inhabilitado ? 'exito' : 'peligro'} onClick={() => setHabilitacion(e)} className="py-2">{e.inhabilitado ? 'Habilitar' : 'Inhabilitar'}</Boton>
              </div>
            </article>
          ))}
        </div>
      )}
      {habilitacion && <ModalHabilitacion coleccion="establecimientos" item={habilitacion} nombre={habilitacion.nombre || 'Barbería'} onCerrar={() => setHabilitacion(null)} onAviso={onAviso} />}
    </div>
  );
}
