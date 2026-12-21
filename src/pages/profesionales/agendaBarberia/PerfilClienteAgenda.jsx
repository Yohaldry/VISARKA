import { numeroWhatsApp } from '../../../components/ubicacion/moneda';
import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { Building2, CalendarDays, Car, Landmark, Lock, Mail, MapPin, MessageCircle, Phone, Scissors, Store, X } from 'lucide-react';
import { db } from '../../../components/firebase';
import { ESTADOS, estadoDe, pesos, precioDe } from '../../../barberias/utilBarberia';
import { telLocal } from '../../../barberias/clientesBarberia';

/*
  Perfil del cliente desde el detalle de una cita de la agenda del profesional.
  - Cliente propio: todos sus datos (contacto, dirección, cuenta VISARKA) e historial de servicios contigo.
  - Cliente de un establecimiento: solo su nombre e historial de servicios en ese establecimiento;
    el contacto queda protegido (lo tiene el establecimiento).
*/
const iniciales = (n) => String(n || 'C').split(' ').filter(Boolean).slice(0, 2).map((t) => t[0]).join('').toUpperCase();
const fechaBonita = (f) => {
  const [y, m, d] = String(f || '').slice(0, 10).split('-').map(Number);
  return y ? new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};
const serviciosTexto = (x) => (Array.isArray(x.servicios) && x.servicios.length
  ? x.servicios.map((s) => (typeof s === 'string' ? s : s?.nombre)).filter(Boolean).join(', ')
  : x.servicio || 'Servicio');
const finalizado = (x) => ['finalizada', 'completada', 'pagado'].includes(String(x.estado || '').toLowerCase()) || x.etapa === 'finalizada' || x.origenHistorial === 'wallet';
const deEstablecimiento = (c) => c.origen === 'barberia' || c.tipoReserva === 'link_barberia';

async function consultar(col, filtros) {
  try {
    const s = await getDocs(query(collection(db, col), ...filtros.map(([k, v]) => where(k, '==', v))));
    return s.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

export default function PerfilClienteAgenda({ cita, uid, est, onCerrar }) {
  const protegido = deEstablecimiento(cita);
  const [historial, setHistorial] = useState(null);
  const [cuenta, setCuenta] = useState(null);
  const tel = telLocal(cita.clienteTelefono || cita.telefono || '');
  const nombreEst = cita.establecimientoNombre || est?.nombre || 'el establecimiento';

  useEffect(() => {
    let vivo = true;
    (async () => {
      let lista = [];
      if (protegido) {
        // Historial en el establecimiento por su ficha de cliente (sin contactos).
        if (cita.clienteBarberiaId && cita.establecimientoId) {
          lista = await consultar('citas', [['establecimientoId', cita.establecimientoId], ['clienteBarberiaId', cita.clienteBarberiaId]]);
        } else lista = [cita];
      } else {
        const fuentes = [];
        if (tel.length >= 7) {
          fuentes.push(consultar('citas', [['barberoId', uid], ['clienteTelefono', tel]]), consultar('citas', [['barberoId', uid], ['telefono', tel]]));
          fuentes.push(consultar('wallet', [['barberId', uid], ['telefono', tel]]), consultar('wallet', [['barberId', uid], ['clienteTelefono', tel]]));
        }
        if (cita.clienteId) fuentes.push(consultar('citas', [['barberoId', uid], ['clienteId', cita.clienteId]]));
        const res = await Promise.all(fuentes);
        const vistos = new Set();
        res.forEach((l, i) => l.forEach((x) => {
          const k = `${i >= 2 && i <= 3 ? 'w' : 'c'}${x.id}`;
          if (vistos.has(k)) return;
          vistos.add(k);
          lista.push(i >= 2 && i <= 3 ? { ...x, origenHistorial: 'wallet' } : x);
        }));
        lista = lista.filter((x) => !deEstablecimiento(x));
        if (!lista.some((x) => x.id === cita.id)) lista.push(cita);
        if (cita.clienteId) {
          try { const p = await getDoc(doc(db, 'clientes', cita.clienteId)); if (vivo && p.exists()) setCuenta(p.data()); } catch { /* sin cuenta */ }
        }
      }
      lista = lista.filter((x) => !x.esBloqueo)
        .sort((a, b) => `${b.fecha || ''}${b.hora || ''}`.localeCompare(`${a.fecha || ''}${a.hora || ''}`));
      if (vivo) setHistorial(lista);
    })();
    return () => { vivo = false; };
  }, [cita.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Datos del cliente propio: lo más reciente de su historial y de su cuenta VISARKA.
  const datos = useMemo(() => {
    if (protegido) return null;
    const conDir = (historial || []).find((x) => x.direccion && !x.direccionRegistrada) || cita;
    const email = cita.clienteEmail || cita.email || (historial || []).map((x) => x.clienteEmail || x.email).find(Boolean) || cuenta?.email || '';
    const parq = conDir.parqueadero === 'si' || conDir.parqueadero === true || conDir.parqueaderoMoto === true ? true
      : conDir.parqueadero === 'no' || conDir.parqueadero === false ? false : null;
    return {
      telefono: tel || telLocal(cuenta?.telefono || cuenta?.celular || ''),
      email,
      direccion: [conDir.direccion, conDir.zona || conDir.barrio].filter(Boolean).join(' · '),
      torreApto: conDir.torreApto || '',
      referencia: conDir.referencia || '',
      parqueadero: parq,
    };
  }, [historial, cuenta]); // eslint-disable-line react-hooks/exhaustive-deps

  const nombre = useMemo(() => {
    const base = String(cita.clienteNombre || cita.nombreCliente || cita.cliente || 'Cliente').trim();
    if (cuenta?.apellido && !base.toLowerCase().includes(String(cuenta.apellido).toLowerCase())) return `${base} ${cuenta.apellido}`;
    return base;
  }, [cita, cuenta]);

  const hechos = (historial || []).filter(finalizado);
  const gastado = protegido ? 0 : hechos.reduce((a, x) => a + (Number(x.total) || precioDe(x) || 0), 0);
  const primera = (historial || []).map((x) => x.fecha).filter(Boolean).sort()[0];

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onCerrar]);

  return (
    <div className="vk-capa fixed inset-0 z-[10000] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onCerrar()} role="dialog" aria-modal="true" aria-label={`Perfil de ${nombre}`}>
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className={`relative p-5 text-white ${protegido ? 'bg-gradient-to-br from-violet-600 to-indigo-700' : 'bg-vk-intenso'}`}>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 grid place-items-center cursor-pointer"><X size={17} /></button>
          <span className="w-16 h-16 rounded-full bg-white text-indigo-700 text-xl font-black grid place-items-center ring-4 ring-white/30">{iniciales(nombre)}</span>
          <h2 className="text-xl font-black mt-3 pr-10">{nombre}</h2>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] font-extrabold rounded-full px-2.5 py-1 bg-white/15 ring-1 ring-white/25">
            {protegido ? <><Store size={13} /> Cliente de {nombreEst}</> : <>✓ Cliente tuyo</>}
          </p>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {[
              [historial ? hechos.length : '—', hechos.length === 1 ? 'servicio' : 'servicios'],
              [historial ? (protegido ? (historial.length) : pesos(gastado)) : '—', protegido ? 'citas en total' : 'gastado'],
              [primera ? fechaBonita(primera) : '—', 'primera visita'],
            ].map(([v, t]) => (
              <div key={t} className="bg-white/12 ring-1 ring-white/20 rounded-2xl px-2 py-2.5 text-center">
                <p className="text-[15px] font-black leading-tight truncate">{v}</p>
                <p className="text-[10px] text-sky-100 font-semibold mt-0.5">{t}</p>
              </div>
            ))}
          </div>
          {!protegido && datos?.telefono && (
            <div className="grid grid-cols-3 gap-2 mt-3">
              <a href={`tel:${datos.telefono}`} className="vk-presion bg-white/15 ring-1 ring-white/25 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><Phone size={16} /> Llamar</a>
              <a href={`https://wa.me/${numeroWhatsApp(datos.telefono)}`} target="_blank" rel="noreferrer" className="vk-presion bg-white/15 ring-1 ring-white/25 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><MessageCircle size={16} /> WhatsApp</a>
              {datos.email ? <a href={`mailto:${datos.email}`} className="vk-presion bg-white/15 ring-1 ring-white/25 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><Mail size={16} /> Correo</a> : <span />}
            </div>
          )}
        </div>

        <div className="p-5 space-y-4">
          {protegido ? (
            <p className="flex items-start gap-2.5 rounded-2xl bg-violet-50 ring-1 ring-violet-200 px-3.5 py-3 text-[13px] text-violet-900">
              <Lock size={17} className="shrink-0 mt-0.5" />
              <span><b>Datos protegidos.</b> El teléfono, el correo y la dirección de este cliente los tiene {nombreEst}. Aquí ves su historial de servicios.</span>
            </p>
          ) : (
            <div className="space-y-2 text-sm">
              {[
                [Phone, datos?.telefono ? datos.telefono.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') : ''],
                [Mail, datos?.email],
                [MapPin, datos?.direccion],
                [Building2, datos?.torreApto],
                [Landmark, datos?.referencia],
                [Car, datos?.parqueadero === null || datos?.parqueadero === undefined ? '' : datos.parqueadero ? 'Hay parqueadero' : 'No hay parqueadero'],
              ].filter(([, t]) => t).map(([I, t], i) => (
                <p key={i} className="flex items-start gap-2.5 text-slate-800"><I size={16} className="text-blue-600 mt-0.5 shrink-0" /> <span className="break-words min-w-0">{t}</span></p>
              ))}
              {!datos?.telefono && !datos?.email && !datos?.direccion && <p className="text-sm text-slate-500">Este cliente no tiene datos de contacto guardados.</p>}
            </div>
          )}

          <div>
            <h3 className="text-sm font-black text-slate-900 mb-2">Historial de servicios</h3>
            {historial === null ? (
              <div className="space-y-1.5">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-14 rounded-2xl" />)}</div>
            ) : (
              <div className="space-y-1.5">
                {historial.map((x) => {
                  const e = x.origenHistorial === 'wallet' ? { texto: 'Registrado' } : (ESTADOS[estadoDe(x)] || { texto: '' });
                  const mio = (x.barberoId || x.barberId || x.profesionalId) === uid;
                  const valor = x.origenHistorial === 'wallet' ? Number(x.total) || 0 : precioDe(x);
                  return (
                    <div key={`${x.origenHistorial || 'c'}-${x.id}`} className={`rounded-2xl px-3 py-2.5 flex items-center gap-2.5 ${x.id === cita.id ? 'bg-indigo-50 ring-1 ring-indigo-200' : 'bg-slate-50'}`}>
                      <span className="w-8 h-8 rounded-xl bg-white text-blue-600 ring-1 ring-slate-200 grid place-items-center shrink-0"><Scissors size={14} /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-slate-800 truncate">{serviciosTexto(x)}</span>
                        <span className="block text-[11px] text-slate-500 truncate">
                          <CalendarDays size={10} className="inline -mt-0.5" /> {fechaBonita(x.fecha) || 'Sin fecha'}{x.hora ? ` · ${x.hora}` : ''}
                          {protegido && !mio && (x.barberoName || x.profesionalNombre) ? ` · con ${x.barberoName || x.profesionalNombre}` : ''}
                          {x.id === cita.id ? ' · esta cita' : ''}
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        {e.texto && <span className={`block text-[10.5px] font-extrabold rounded-full px-2 py-0.5 ring-1 ${e.chip || 'bg-slate-100 text-slate-600 ring-slate-200'}`}>{e.texto}</span>}
                        {(mio || !protegido) && valor > 0 && <span className="block text-[11px] font-bold text-slate-700 mt-0.5">{pesos(valor)}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
