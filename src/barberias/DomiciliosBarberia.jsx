import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { Bike, Clock, HandCoins, MapPin, Power, Scissors } from 'lucide-react';
import { db } from '../components/firebase';
import { Encabezado, Modal, Boton, AvatarBarbero, Vacio } from './ui';
import { nombreBarbero, hora12 } from './utilBarberia';
import { TIPO_OFERTA, contraofertar, precioDeOferta, tomarOferta } from '../clientes/ofertas';
import { avisarCita } from '../components/correosCitas';
import { fmtCOP } from '../clientes/servicios';

const LLEGADA = [20, 30, 45, 60];
const fechaLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hace = (t) => {
  const ms = t?.toMillis ? t.toMillis() : new Date(t || 0).getTime();
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return m < 1 ? 'Ahora' : m < 60 ? `Hace ${m} min` : `Hace ${Math.round(m / 60)} h`;
};

/*
  Servicios a domicilio de la barbería: con el interruptor encendido, la barbería recibe las
  ofertas de los clientes (igual que los profesionales), la acepta asignando un barbero de su
  equipo o hace una contraoferta. Si el cliente acepta la contraoferta, se agenda sola.
*/
export default function DomiciliosBarberia({ uid, establecimiento, activos = [], onAviso }) {
  const activo = Boolean(establecimiento?.domicilios?.activo);
  const [ofertas, setOfertas] = useState([]);
  const [accion, setAccion] = useState(null); // { tipo: 'aceptar'|'contra', sol, barberoId, minutos, precio }
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!activo) { setOfertas([]); return undefined; }
    return onSnapshot(query(collection(db, 'serviciosenlinea'), where('estado', '==', 'pendiente'), where('tipoSolicitud', '==', TIPO_OFERTA)),
      (s) => setOfertas(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setOfertas([]));
  }, [activo]);

  const alternar = async () => {
    try {
      await updateDoc(doc(db, 'establecimientos', uid), { domicilios: { ...(establecimiento?.domicilios || {}), activo: !activo, actualizado: new Date().toISOString() } });
      onAviso?.(!activo ? 'Servicios a domicilio activados' : 'Servicios a domicilio desactivados');
    } catch (e) { console.error(e); onAviso?.('No se pudo cambiar. Revisa tu conexión.', 'error'); }
  };

  const agendar = async (sol, barberoId, minutos) => {
    const b = activos.find((x) => x.id === barberoId);
    const momento = new Date();
    const llegada = new Date(momento.getTime() + minutos * 60000);
    const total = precioDeOferta(sol);
    const gane = await tomarOferta(db, sol.id, {
      aceptadaEn: momento.toISOString(), barberoId, profesionalId: barberoId, profesionalNombre: nombreBarbero(b),
      establecimientoId: uid, establecimientoNombre: establecimiento?.nombre || 'Barbería', etapa: 'aceptada', minutosLlegada: minutos, precioAcordado: total,
    });
    if (!gane) return false;
    const servicios = (sol.servicios || []).map((s) => ({ nombre: s.nombre, precio: Number(s.precioNum) || 0, duracion: 30 }));
    const nuevaCita = {
      establecimientoId: uid, establecimientoNombre: establecimiento?.nombre || 'Barbería',
      barberoId, profesionalId: barberoId, barberoName: nombreBarbero(b),
      clienteId: sol.clienteId || null, clienteNombre: sol.clienteNombre || 'Cliente', nombreCliente: sol.clienteNombre || 'Cliente',
      clienteTelefono: sol.clienteTelefono || '', telefono: sol.clienteTelefono || '',
      direccion: sol.direccion || '', zona: sol.zona || '', torreApto: sol.torreApto || '', referencia: sol.referencia || '',
      servicio: servicios.map((s) => s.nombre).join(', ') || 'Servicio a domicilio', servicios,
      precio: total, precioTotal: total, duracion: Math.max(30, servicios.length * 30),
      fecha: fechaLocal(llegada), fechaStr: fechaLocal(llegada), hora: hora12(llegada.getHours() * 60 + llegada.getMinutes()),
      estado: 'confirmada', origen: 'serviciosenlinea', deOferta: true, esDomicilio: true, solicitudId: sol.id, etapa: 'aceptada', minutosLlegada: minutos,
      createdAt: momento.toISOString(),
      clienteEmail: sol.clienteEmail || sol.email || '',
    };
    const ref = await addDoc(collection(db, 'citas'), nuevaCita);
    avisarCita({ ...nuevaCita, id: ref.id }, 'nueva', { negocio: establecimiento });
    return true;
  };

  // Si el cliente acepta nuestra contraoferta, se agenda con el barbero que se propuso.
  const hechos = useRef(new Set());
  useEffect(() => {
    if (!activo) return undefined;
    return onSnapshot(query(collection(db, 'serviciosenlinea'), where('aceptoContraofertaDe', '==', uid), where('estado', '==', 'contraoferta_aceptada')), (s) => {
      s.docs.forEach(async (d) => {
        if (hechos.current.has(d.id)) return;
        hechos.current.add(d.id);
        const sol = { id: d.id, ...d.data() };
        const c = sol.contraofertas?.[uid] || {};
        try { if (await agendar(sol, c.barberoId || activos[0]?.id, Number(sol.minutosLlegada) || 30)) onAviso?.(`¡${sol.clienteNombre || 'El cliente'} aceptó tu contraoferta! Quedó en la agenda.`); } catch (e) { console.error(e); hechos.current.delete(d.id); }
      });
    }, () => {});
  }, [activo, uid, activos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmar = async () => {
    const a = accion;
    if (!a?.barberoId) return onAviso?.('Elige el barbero que va.', 'error');
    setOcupado(true);
    try {
      if (a.tipo === 'aceptar') {
        const ok = await agendar(a.sol, a.barberoId, a.minutos);
        onAviso?.(ok ? 'Oferta aceptada. Quedó en la agenda.' : 'Otro profesional la tomó primero.', ok ? 'ok' : 'error');
      } else {
        const b = activos.find((x) => x.id === a.barberoId);
        await contraofertar(db, a.sol.id, { id: uid, tipo: 'barberia', barberoId: a.barberoId, nombre: `${establecimiento?.nombre || 'Barbería'} · ${nombreBarbero(b)}`, foto: establecimiento?.foto || establecimiento?.logo || '' }, a.precio, a.minutos);
        onAviso?.(`Contraoferta enviada: ${fmtCOP(a.precio)}`);
      }
      setAccion(null);
    } catch (e) { console.error(e); onAviso?.('No se pudo completar. Intenta de nuevo.', 'error'); } finally { setOcupado(false); }
  };

  const lista = useMemo(() => [...ofertas].sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0)), [ofertas]);

  return (
    <div className="space-y-4 max-w-3xl">
      <Encabezado titulo="Domicilios" texto="Atiende clientes en su casa: recibe sus ofertas, acéptalas con un barbero de tu equipo o propón otro precio." />
      <div className={`rounded-3xl p-5 text-white shadow-lg flex items-center gap-4 ${activo ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/20' : 'bg-gradient-to-br from-slate-700 to-slate-900'}`}>
        <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0"><Bike size={24} /></span>
        <div className="flex-1 min-w-0">
          <p className="font-black text-lg leading-tight">{activo ? 'Servicios a domicilio activos' : 'Servicios a domicilio apagados'}</p>
          <p className="text-xs text-white/85">{activo ? 'Tu barbería recibe las ofertas de clientes cercanos.' : 'Actívalos para recibir ofertas de clientes que quieren el servicio en casa.'}</p>
        </div>
        <button type="button" onClick={alternar} aria-pressed={activo} className="vk-presion shrink-0 bg-white text-slate-900 font-extrabold text-sm px-4 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"><Power size={15} /> {activo ? 'Apagar' : 'Activar'}</button>
      </div>

      {activo && !activos.length && <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3.5">Vincula al menos un barbero en «Equipo» para poder aceptar ofertas.</p>}

      {activo && (lista.length === 0 ? (
        <Vacio Icono={HandCoins} titulo="Sin ofertas por ahora" texto="Cuando un cliente cercano haga una oferta, aparece aquí al instante." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {lista.map((sol) => {
            const mia = sol.contraofertas?.[uid];
            return (
              <article key={sol.id} className="vk-aparecer bg-white rounded-3xl ring-1 ring-slate-200 shadow-sm p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-slate-400">{hace(sol.creadoEn)}</p>
                    <p className="font-extrabold text-slate-900 truncate">{sol.clienteNombre || 'Cliente'}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Ofrece</p>
                    <p className="text-xl font-black text-emerald-700 tabular-nums">{fmtCOP(precioDeOferta(sol))}</p>
                  </div>
                </div>
                <p className="text-sm text-slate-700 flex items-start gap-2"><Scissors size={14} className="text-slate-400 mt-0.5 shrink-0" /> {(sol.servicios || []).map((s) => s.nombre).join(', ')}</p>
                <p className="text-sm text-slate-700 flex items-start gap-2"><MapPin size={14} className="text-slate-400 mt-0.5 shrink-0" /> {sol.zona || sol.direccion || 'Dirección al aceptar'}</p>
                {mia && <p className="text-xs font-bold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-3 py-2">Tu contraoferta: {fmtCOP(mia.precio)} · esperando al cliente</p>}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={!activos.length} onClick={() => setAccion({ tipo: 'contra', sol, barberoId: activos[0]?.id, minutos: 30, precio: precioDeOferta(sol) + 5000 })} className="vk-presion py-2.5 rounded-2xl bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-sm font-extrabold cursor-pointer disabled:opacity-50">Reofertar</button>
                  <button type="button" disabled={!activos.length} onClick={() => setAccion({ tipo: 'aceptar', sol, barberoId: activos[0]?.id, minutos: 30 })} className="vk-presion py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-extrabold cursor-pointer disabled:opacity-50">Aceptar</button>
                </div>
              </article>
            );
          })}
        </div>
      ))}

      {accion && (
        <Modal titulo={accion.tipo === 'aceptar' ? `Aceptar ${fmtCOP(precioDeOferta(accion.sol))}` : 'Reofertar'} subtitulo={accion.sol.clienteNombre || 'Cliente'} onCerrar={() => !ocupado && setAccion(null)}
          pie={<Boton onClick={confirmar} disabled={ocupado} className="w-full">{ocupado ? 'Enviando…' : accion.tipo === 'aceptar' ? 'Aceptar y agendar' : `Enviar contraoferta · ${fmtCOP(accion.precio || 0)}`}</Boton>}>
          <div className="space-y-4">
            {accion.tipo === 'contra' && (
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">Tu precio</p>
                <input type="number" inputMode="numeric" min={2000} step={1000} value={accion.precio || ''} onChange={(e) => setAccion((a) => ({ ...a, precio: Number(e.target.value) }))} className="w-full text-center text-3xl font-black bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-amber-500 rounded-2xl py-3 outline-none tabular-nums" />
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {[2000, 5000, 10000].map((m) => <button key={m} type="button" onClick={() => setAccion((a) => ({ ...a, precio: precioDeOferta(a.sol) + m }))} className="py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-extrabold cursor-pointer">+{fmtCOP(m)}</button>)}
                </div>
              </div>
            )}
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase mb-1.5">¿Quién va?</p>
              <div className="grid grid-cols-2 gap-2">
                {activos.map((b) => (
                  <button key={b.id} type="button" onClick={() => setAccion((a) => ({ ...a, barberoId: b.id }))} className={`vk-presion rounded-2xl p-2.5 flex items-center gap-2 text-left cursor-pointer ${accion.barberoId === b.id ? 'bg-blue-50 ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                    <AvatarBarbero b={b} tam="w-9 h-9 text-xs" /> <span className="text-sm font-bold text-slate-800 truncate">{nombreBarbero(b)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase mb-1.5 flex items-center gap-1"><Clock size={12} /> Llega en</p>
              <div className="grid grid-cols-4 gap-2">
                {LLEGADA.map((m) => <button key={m} type="button" onClick={() => setAccion((a) => ({ ...a, minutos: m }))} className={`py-2.5 rounded-xl text-sm font-extrabold cursor-pointer ${accion.minutos === m ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{m} min</button>)}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
