// Historial del cliente: lo que se ha hecho, dónde, con quién y cuánto ha pagado.
import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { CalendarDays, Clock, MapPin, Receipt, Repeat, Scissors, Star, Store, Trophy, Wallet, X } from 'lucide-react';
import { dbCliente as db } from '../components/firebase';
import { fmtDinero, paisDe } from '../components/ubicacion/moneda';
import { METODOS_PAGO } from '../barberias/utilBarberia';

export const finalizado = (x) => ['finalizada', 'completada'].includes(String(x?.estado || '').toLowerCase()) || String(x?.etapa || '').toLowerCase() === 'finalizada';

// El precio puede venir como número o como texto ("$60.000 COP").
export const montoDe = (x) => {
  const v = x?.precioTotal ?? x?.precio ?? x?.total;
  if (typeof v === 'number') return v;
  const n = Number(String(v || '').replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export const monedaDe = (x, est) => x?.moneda || (est?.pais ? paisDe(est.pais).moneda : 'COP');
export const dinero = (n, x, est) => fmtDinero(n, monedaDe(x, est));
export const textoMetodo = (m) => (m ? METODOS_PAGO.find((p) => p.id === m)?.texto || String(m).charAt(0).toUpperCase() + String(m).slice(1) : '');

// Falta calificar: al profesional y, si fue en un establecimiento, también al establecimiento.
export const faltaCalificar = (x) => finalizado(x) && (!x.calificacion || (x.establecimientoId && !x.calificacionEstablecimiento));

// Nombre, logo, dirección y país de los establecimientos donde se atendió.
export function useEstablecimientosInfo(ids) {
  const clave = [...new Set(ids.filter(Boolean))].sort().join(',');
  const [info, setInfo] = useState({});
  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    clave.split(',').forEach((id) => {
      getDoc(doc(db, 'establecimientos', id)).then((d) => {
        if (vivo && d.exists()) setInfo((p) => ({ ...p, [id]: { id, ...d.data() } }));
      }).catch(() => {});
    });
    return () => { vivo = false; };
  }, [clave]);
  return info;
}

export const nombreEst = (x, est) => est?.nombre || x?.establecimientoNombre || '';
export const logoEst = (est) => est?.logo || est?.foto || est?.fotoPerfil || '';

const masVisto = (lista) => {
  const c = {};
  lista.filter(Boolean).forEach((k) => { c[k] = (c[k] || 0) + 1; });
  const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return top ? { clave: top[0], veces: top[1] } : null;
};

// Tarjeta de resumen arriba del historial.
export function ResumenHistorial({ historial, profesionales, establecimientos, nombreProf, onCalificar }) {
  const hechos = useMemo(() => historial.filter(finalizado), [historial]);
  if (!hechos.length) return null;
  const porMoneda = {};
  hechos.forEach((x) => {
    const m = monedaDe(x, establecimientos[x.establecimientoId]);
    porMoneda[m] = (porMoneda[m] || 0) + montoDe(x) + (Number(x.propina) || 0);
  });
  const lugar = masVisto(hechos.map((x) => x.establecimientoId));
  const prof = masVisto(hechos.map((x) => x.barberoId || x.profesionalId));
  const pendientes = hechos.filter(faltaCalificar);
  const ultimo = hechos[0];
  return (
    <section className="vk-aparecer relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-sky-900 text-white p-5 shadow-lg">
      <div className="absolute -right-12 -top-14 w-48 h-48 rounded-full bg-sky-400/20 blur-2xl" />
      <p className="relative text-[11px] font-black uppercase tracking-[0.18em] text-sky-300">Tu historial VISARKA</p>
      <div className="relative grid grid-cols-2 gap-3 mt-3">
        <div className="rounded-2xl bg-white/10 ring-1 ring-white/15 p-3">
          <p className="text-[11px] font-bold text-white/70 flex items-center gap-1"><Scissors size={12} /> Servicios</p>
          <p className="text-2xl font-black tabular-nums">{hechos.length}</p>
        </div>
        <div className="rounded-2xl bg-white/10 ring-1 ring-white/15 p-3">
          <p className="text-[11px] font-bold text-white/70 flex items-center gap-1"><Wallet size={12} /> Has pagado</p>
          {Object.entries(porMoneda).map(([m, v]) => <p key={m} className="text-lg font-black tabular-nums leading-tight">{fmtDinero(v, m)}</p>)}
        </div>
      </div>
      <div className="relative mt-3 space-y-1.5 text-sm">
        {lugar && (
          <p className="flex items-center gap-2"><Store size={15} className="text-sky-300 shrink-0" /> <span className="truncate">Tu lugar favorito: <b>{nombreEst(hechos.find((x) => x.establecimientoId === lugar.clave), establecimientos[lugar.clave]) || 'Establecimiento'}</b> ({lugar.veces} {lugar.veces === 1 ? 'vez' : 'veces'})</span></p>
        )}
        {prof && (
          <p className="flex items-center gap-2"><Trophy size={15} className="text-amber-300 shrink-0" /> <span className="truncate">Te atiende más: <b>{nombreProf(profesionales[prof.clave], hechos.find((x) => (x.barberoId || x.profesionalId) === prof.clave))}</b></span></p>
        )}
        {ultimo?.fecha && <p className="flex items-center gap-2"><CalendarDays size={15} className="text-sky-300 shrink-0" /> Último servicio: <b>{ultimo.fecha}</b></p>}
      </div>
      {pendientes.length > 0 && (
        <button type="button" onClick={() => onCalificar(pendientes[0])} className="vk-presion relative mt-4 w-full rounded-2xl bg-amber-400 text-slate-900 font-black text-sm py-3 flex items-center justify-center gap-1.5 cursor-pointer">
          <Star size={16} className="fill-slate-900" /> Tienes {pendientes.length} {pendientes.length === 1 ? 'servicio' : 'servicios'} por calificar
        </button>
      )}
    </section>
  );
}

// Hoja con todo el detalle de un servicio.
export function DetalleServicio({ item, profesional, est, nombreProf, fotoProf, onCalificar, onCerrar }) {
  const servicios = Array.isArray(item.servicios) ? item.servicios : [];
  const total = montoDe(item);
  const propina = Number(item.propina) || 0;
  const nombreLugar = nombreEst(item, est);
  const volver = item.establecimientoId ? `/barberia/${item.establecimientoId}` : (item.barberoId || item.profesionalId) ? `/reservar/${item.barberoId || item.profesionalId}` : '';
  const precioDe = (s) => (typeof s === 'object' ? Number(s.precioNum ?? s.precio) || Number(String(s.precio || '').replace(/[^\d]/g, '')) || 0 : 0);
  return (
    <div className="vk-capa fixed inset-0 z-[75] bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="vk-aparecer w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="relative bg-gradient-to-br from-sky-500 to-indigo-600 text-white p-5 rounded-t-3xl">
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-white/75">{finalizado(item) ? 'Servicio realizado' : 'Tu servicio'}</p>
          <p className="text-2xl font-black mt-1 pr-10">{dinero(total + propina, item, est)}</p>
          <p className="text-sm text-white/85 flex items-center gap-3 mt-1">
            {item.fecha && <span className="flex items-center gap-1"><CalendarDays size={14} /> {item.fecha}</span>}
            {item.hora && <span className="flex items-center gap-1"><Clock size={14} /> {item.hora}</span>}
          </p>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-full overflow-hidden bg-vk text-white font-black flex items-center justify-center shrink-0">
              {fotoProf(profesional) ? <img src={fotoProf(profesional)} alt="" className="w-full h-full object-cover" /> : (nombreProf(profesional, item)[0] || 'V')}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase">Te atendió</p>
              <p className="font-black text-slate-900 truncate">{nombreProf(profesional, item)}</p>
            </div>
          </div>
          {nombreLugar && (
            <div className="flex items-center gap-3 bg-slate-50 rounded-2xl p-3">
              <span className="w-11 h-11 rounded-xl overflow-hidden bg-white ring-1 ring-slate-200 flex items-center justify-center shrink-0">
                {logoEst(est) ? <img src={logoEst(est)} alt="" className="w-full h-full object-cover" /> : <Store size={18} className="text-slate-500" />}
              </span>
              <div className="min-w-0">
                <p className="font-extrabold text-slate-900 truncate">{nombreLugar}</p>
                {(est?.direccion || est?.ciudad) && <p className="text-xs text-slate-500 truncate flex items-center gap-1"><MapPin size={11} /> {[est.direccion, est.ciudad].filter(Boolean).join(' · ')}</p>}
              </div>
            </div>
          )}
          {!item.establecimientoId && item.direccion && (
            <p className="text-sm text-slate-600 flex items-center gap-1.5"><MapPin size={14} className="text-blue-600" /> A domicilio · {item.direccion}</p>
          )}
          <div className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100">
            <p className="px-4 py-2.5 text-xs font-black text-slate-500 uppercase flex items-center gap-1.5"><Receipt size={13} /> Lo que te hiciste</p>
            {(servicios.length ? servicios : [{ nombre: item.servicio || 'Servicio' }]).map((s, i) => (
              <div key={i} className="px-4 py-2.5 flex justify-between gap-3 text-sm">
                <span className="text-slate-800">{typeof s === 'string' ? s : s.nombre}</span>
                {precioDe(s) > 0 && <span className="font-bold text-slate-900 tabular-nums">{dinero(precioDe(s), item, est)}</span>}
              </div>
            ))}
            {propina > 0 && <div className="px-4 py-2.5 flex justify-between text-sm"><span className="text-slate-600">Propina</span><span className="font-bold tabular-nums">{dinero(propina, item, est)}</span></div>}
            <div className="px-4 py-3 flex justify-between text-sm font-black bg-slate-50 rounded-b-2xl">
              <span>Total pagado</span><span className="tabular-nums">{dinero(total + propina, item, est)}</span>
            </div>
          </div>
          {textoMetodo(item.metodoPago) && <p className="text-sm text-slate-600 flex items-center gap-1.5"><Wallet size={14} className="text-emerald-600" /> Pagaste con <b>{textoMetodo(item.metodoPago)}</b></p>}
          {(item.calificacion || item.calificacionEstablecimiento) && (
            <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm space-y-1">
              {item.calificacion && <p className="flex items-center gap-1.5 text-amber-900"><Star size={14} className="fill-amber-400 text-amber-400" /> Profesional: <b>{item.calificacion}/5</b>{item.comentarioCalificacion ? ` · “${item.comentarioCalificacion}”` : ''}</p>}
              {item.calificacionEstablecimiento && <p className="flex items-center gap-1.5 text-amber-900"><Star size={14} className="fill-amber-400 text-amber-400" /> Establecimiento: <b>{item.calificacionEstablecimiento}/5</b>{item.comentarioEstablecimiento ? ` · “${item.comentarioEstablecimiento}”` : ''}</p>}
            </div>
          )}
          <div className="grid gap-2">
            {faltaCalificar(item) && (
              <button type="button" onClick={() => onCalificar(item)} className="vk-presion w-full rounded-2xl bg-amber-400 text-slate-900 font-black text-sm py-3 flex items-center justify-center gap-1.5 cursor-pointer"><Star size={16} className="fill-slate-900" /> Calificar este servicio</button>
            )}
            {volver && finalizado(item) && (
              <a href={volver} className="vk-presion w-full rounded-2xl bg-vk text-white font-black text-sm py-3 flex items-center justify-center gap-1.5"><Repeat size={16} /> Volver a agendar</a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
