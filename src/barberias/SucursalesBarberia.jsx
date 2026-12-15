import React, { useState } from 'react';
import { Store, Plus, MapPin, Crown, Check, ArrowRight, Building2, Pencil } from 'lucide-react';
import { Modal, Campo, claseInput, Boton, Encabezado } from './ui';
import { estadoMembresia, PLANES, fechaLarga, usd } from './membresia';
import { crearSucursal, marcaDe, renombrarSucursal } from './sucursales';

function EstadoPlan({ e }) {
  const m = estadoMembresia(e);
  if (m.activa) return <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200 rounded-full px-2.5 py-1 flex items-center gap-1"><Crown size={12} /> {PLANES[m.plan]?.nombre} · hasta {fechaLarga(m.vence)}</span>;
  if (m.enPrueba) return <span className="text-[11px] font-extrabold text-violet-700 bg-violet-50 ring-1 ring-violet-200 rounded-full px-2.5 py-1">Prueba Total · {m.diasPrueba} días</span>;
  if (m.vencida) return <span className="text-[11px] font-extrabold text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-full px-2.5 py-1">Membresía vencida</span>;
  return <span className="text-[11px] font-extrabold text-slate-600 bg-slate-100 rounded-full px-2.5 py-1">Plan Gratis</span>;
}

export default function SucursalesBarberia({ duenoUid, principal, sucursales, activaId, onCambiar, onAviso }) {
  const marca = marcaDe(principal);
  const [nueva, setNueva] = useState(false);
  const [f, setF] = useState({ nombreSucursal: '', direccion: '', barrio: '', ciudad: principal?.ciudad || '', whatsapp: principal?.whatsapp || '', copiarServicios: true, copiarHorario: true });
  const [guardando, setGuardando] = useState(false);
  const [renombrar, setRenombrar] = useState(null);
  const todas = [{ ...principal, id: duenoUid, principal: true }, ...(sucursales || [])];
  const mensual = todas.reduce((t, e) => { const m = estadoMembresia(e); return t + (m.activa ? PLANES[m.plan]?.usd || 0 : 0); }, 0);

  const crear = async () => {
    if (f.nombreSucursal.trim().length < 2 || f.direccion.trim().length < 5) { onAviso('Escribe el nombre de la sucursal y su dirección'); return; }
    setGuardando(true);
    try {
      const id = await crearSucursal(duenoUid, principal, f);
      setNueva(false);
      setF({ ...f, nombreSucursal: '', direccion: '', barrio: '' });
      onAviso(`Sucursal ${f.nombreSucursal.trim()} creada`);
      onCambiar(id, 'ajustes');
    } catch (e) { console.error(e); onAviso(`No se pudo crear la sucursal (${e.code || 'error'})`); } finally { setGuardando(false); }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <Encabezado titulo="Sucursales" texto={`Todas las sedes de ${marca}. Cada una tiene su agenda, equipo, link con QR y su propia membresía.`}>
        <Boton onClick={() => setNueva(true)}><Plus size={16} /> Nueva sucursal</Boton>
      </Encabezado>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3.5"><p className="text-[11px] font-bold text-slate-400 uppercase">Sedes</p><p className="text-2xl font-black text-slate-900">{todas.length}</p></div>
        <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3.5"><p className="text-[11px] font-bold text-slate-400 uppercase">Con membresía</p><p className="text-2xl font-black text-slate-900">{todas.filter((e) => estadoMembresia(e).activa).length}</p></div>
        <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3.5"><p className="text-[11px] font-bold text-slate-400 uppercase">Pagas al mes</p><p className="text-2xl font-black text-slate-900">{usd(mensual)}</p></div>
      </div>

      <div className="space-y-2.5">
        {todas.map((e) => {
          const activa = e.id === activaId;
          return (
            <div key={e.id} className={`bg-white rounded-3xl p-4 ring-1 ${activa ? 'ring-2 ring-blue-500' : 'ring-slate-200/80'}`}>
              <div className="flex items-start gap-3">
                <span className="w-12 h-12 rounded-2xl bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">{e.foto ? <img src={e.foto} alt="" className="w-full h-full object-cover" /> : <Store size={20} className="text-slate-400" />}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                    {e.principal ? (e.nombre || marca) : (e.nombreSucursal || e.nombre)}
                    {e.principal && <span className="text-[10px] font-extrabold uppercase text-blue-700 bg-blue-50 rounded-full px-2 py-0.5">Principal</span>}
                    {activa && <span className="text-[10px] font-extrabold uppercase text-white bg-blue-600 rounded-full px-2 py-0.5 flex items-center gap-0.5"><Check size={10} /> Abierta</span>}
                  </p>
                  <p className="text-xs text-slate-500 truncate flex items-center gap-1"><MapPin size={12} /> {[e.direccion, e.barrio, e.ciudad].filter(Boolean).join(' · ') || 'Sin dirección'}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5"><EstadoPlan e={e} /></div>
                </div>
                {!e.principal && <button type="button" onClick={() => setRenombrar({ id: e.id, valor: e.nombreSucursal || '' })} aria-label="Cambiar nombre" className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"><Pencil size={15} /></button>}
              </div>
              <div className="flex gap-2 mt-3">
                <Boton variante="secundario" className="!text-xs flex-1" onClick={() => onCambiar(e.id, 'membresia')}><Crown size={14} /> {estadoMembresia(e).activa ? 'Membresía' : 'Pagar membresía'}</Boton>
                <Boton className="!text-xs flex-1" disabled={activa} onClick={() => onCambiar(e.id, 'resumen')}>{activa ? 'Estás aquí' : <>Abrir <ArrowRight size={14} /></>}</Boton>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-500 bg-sky-50 rounded-2xl px-4 py-3 leading-relaxed">💡 Cada sucursal paga su membresía por aparte, y la pagas tú desde aquí con la misma cuenta. Una sucursal nueva empieza con 14 días de prueba del plan Total. Para que salga en la web, completa en sus Ajustes la ubicación en el mapa y el horario, y vincula al menos un barbero.</p>

      {nueva && (
        <Modal titulo="Nueva sucursal" subtitulo={`Se verá como «${marca} · ${f.nombreSucursal || 'Nombre de la zona'}»`} onCerrar={() => setNueva(false)}
          pie={<Boton className="w-full" disabled={guardando} onClick={crear}><Building2 size={16} /> {guardando ? 'Creando…' : 'Crear sucursal'}</Boton>}>
          <div className="space-y-3">
            <Campo etiqueta="Nombre de la sucursal (zona)" ayuda="Ej: Usaquén, Chapinero, Centro Comercial Andino"><input className={claseInput} value={f.nombreSucursal} onChange={(e) => setF({ ...f, nombreSucursal: e.target.value })} /></Campo>
            <Campo etiqueta="Dirección"><input className={claseInput} value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Barrio"><input className={claseInput} value={f.barrio} onChange={(e) => setF({ ...f, barrio: e.target.value })} /></Campo>
              <Campo etiqueta="Ciudad"><input className={claseInput} value={f.ciudad} onChange={(e) => setF({ ...f, ciudad: e.target.value })} /></Campo>
            </div>
            <Campo etiqueta="WhatsApp de la sucursal"><input className={claseInput} inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></Campo>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={f.copiarServicios} onChange={(e) => setF({ ...f, copiarServicios: e.target.checked })} /> Copiar los servicios y precios de {marca}</label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={f.copiarHorario} onChange={(e) => setF({ ...f, copiarHorario: e.target.checked })} /> Copiar el horario de atención</label>
          </div>
        </Modal>
      )}
      {renombrar && (
        <Modal titulo="Nombre de la sucursal" onCerrar={() => setRenombrar(null)}
          pie={<Boton className="w-full" onClick={async () => { try { await renombrarSucursal(renombrar.id, marca, renombrar.valor); onAviso('Nombre actualizado'); } catch (e) { onAviso(`No se pudo (${e.code || 'error'})`); } setRenombrar(null); }}>Guardar</Boton>}>
          <Campo etiqueta="Zona o nombre"><input className={claseInput} value={renombrar.valor} onChange={(e) => setRenombrar({ ...renombrar, valor: e.target.value })} /></Campo>
        </Modal>
      )}
    </div>
  );
}
