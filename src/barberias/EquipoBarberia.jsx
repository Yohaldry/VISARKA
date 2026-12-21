import React, { useState } from 'react';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import {
  UserPlus, Search, Loader2, Clock3, CalendarOff, Percent, Unlink, Check, Trash2, Users, Mail, Plus, CheckCircle2,
} from 'lucide-react';
import { db } from '../components/firebase';
import {
  DIAS, HORARIO_DEFECTO, fechaCorta, hoyISO, nombreBarbero, porcentajeBarbero, turnoBarbero, hora12,
} from './utilBarberia';
import { AvatarBarbero, Boton, Campo, Encabezado, Modal, Vacio, claseInput } from './ui';
import { cerrarVinculacion } from './vinculaciones';
import { correoInvitacionVinculo } from '../components/correos';
import { LIMITES_GRATIS, avisarLimite, esGratis } from './membresia';

// Buscar por correo un barbero ya registrado en VISARKA y enviarle la invitación.
function ModalVincular({ uid, establecimiento, onCerrar, onAviso }) {
  const [correo, setCorreo] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [encontrado, setEncontrado] = useState(null);
  const [msg, setMsg] = useState('');
  const [comision, setComision] = useState('50');

  const buscar = async (e) => {
    e.preventDefault();
    const c = correo.trim().toLowerCase();
    if (!c) return;
    setBuscando(true); setMsg(''); setEncontrado(null);
    try {
      const s = await getDocs(query(collection(db, 'profesionales'), where('email', '==', c)));
      if (s.empty) setMsg('No hay un barbero VISARKA con ese correo. Pídele que se registre como barbero en el portal profesional.');
      else {
        const p = { id: s.docs[0].id, ...s.docs[0].data() };
        if (p.establecimientoId && p.establecimientoId !== uid && p.estadoVinculacion !== 'rechazado') setMsg(`${nombreBarbero(p)} ya trabaja con otra barbería.`);
        else if (p.establecimientoId === uid) setMsg(`${nombreBarbero(p)} ya está en tu equipo.`);
        else setEncontrado(p);
      }
    } catch (err) {
      console.error(err);
      setMsg('No se pudo buscar. Revisa tu conexión.');
    } finally { setBuscando(false); }
  };

  const vincular = async () => {
    try {
      await updateDoc(doc(db, 'profesionales', encontrado.id), {
        establecimientoId: uid, establecimientoNombre: establecimiento.nombre || 'Barbería',
        estadoVinculacion: 'pendiente', porcentaje: Number(comision) || 50, comisionBarbero: Number(comision) || 50,
        vinculadoEn: new Date().toISOString(), vinculadoDesde: '',
      });
      correoInvitacionVinculo({ email: encontrado.email || encontrado.correo, nombre: encontrado.nombre, negocio: establecimiento.nombre, comision: Number(comision) || 50 });
      onAviso('Invitación enviada. El barbero debe aceptarla desde su panel.');
      onCerrar();
    } catch (err) {
      console.error(err);
      setMsg('No se pudo enviar la invitación.');
    }
  };

  return (
    <Modal titulo="Vincular barbero" subtitulo="Busca a un barbero que ya tenga cuenta en VISARKA" onCerrar={onCerrar}>
      <form onSubmit={buscar} className="flex gap-2">
        <div className="relative flex-1">
          <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="correo@del-barbero.com" className={`${claseInput} pl-9`} />
        </div>
        <Boton type="submit" variante="oscuro" disabled={buscando}>{buscando ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Buscar</Boton>
      </form>
      {msg && <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3 py-2.5 mt-3">{msg}</p>}
      {encontrado && (
        <div className="vk-aparecer mt-4 bg-slate-50 ring-1 ring-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-3">
            <AvatarBarbero b={encontrado} tam="w-12 h-12 text-base" />
            <div className="min-w-0">
              <p className="font-black text-slate-900 truncate">{nombreBarbero(encontrado)}</p>
              <p className="text-xs text-slate-500 truncate">{encontrado.especialidad || 'Barbero'} · {encontrado.email}</p>
            </div>
          </div>
          <Campo etiqueta="Comisión del barbero (%)" ayuda="Porcentaje de cada servicio que le corresponde al barbero.">
            <input inputMode="numeric" value={comision} onChange={(e) => setComision(e.target.value.replace(/\D/g, '').slice(0, 3))} className={claseInput} />
          </Campo>
          <Boton onClick={vincular} className="w-full"><UserPlus size={16} /> Enviar invitación</Boton>
        </div>
      )}
    </Modal>
  );
}

// Días que trabaja cada barbero, su horario y sus días libres.
function ModalTurnos({ uid, establecimiento, barbero, onCerrar, onAviso }) {
  const actual = establecimiento.turnos?.[barbero.id] || {};
  const horario = establecimiento.horarioBarberia || HORARIO_DEFECTO;
  const [semana, setSemana] = useState(() => Object.fromEntries(DIAS.map((d) => {
    const s = actual.semana?.[d.id];
    const h = horario[d.id] || HORARIO_DEFECTO[d.id];
    return [d.id, { trabaja: s ? s.trabaja !== false : h.abierto !== false, inicio: s?.inicio || h.inicio, fin: s?.fin || h.fin }];
  })));
  const [libres, setLibres] = useState(() => (actual.libres || []).filter((l) => l.fecha >= hoyISO()));
  const [nuevaFecha, setNuevaFecha] = useState('');
  const [nuevoMotivo, setNuevoMotivo] = useState('Día libre');
  const [comision, setComision] = useState(String(porcentajeBarbero(barbero)));
  const [guardando, setGuardando] = useState(false);
  const setDia = (id, k, v) => setSemana((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));

  const guardar = async () => {
    setGuardando(true);
    try {
      await updateDoc(doc(db, 'establecimientos', uid), { [`turnos.${barbero.id}`]: { semana, libres } });
      const pct = Number(comision) || 50;
      if (pct !== porcentajeBarbero(barbero)) await updateDoc(doc(db, 'profesionales', barbero.id), { porcentaje: pct, comisionBarbero: pct });
      onAviso(`Turnos de ${nombreBarbero(barbero).split(' ')[0]} guardados`);
      onCerrar();
    } catch (e) {
      console.error(e);
      onAviso('No se pudieron guardar los turnos.');
    } finally { setGuardando(false); }
  };

  return (
    <Modal
      titulo={`Turnos de ${nombreBarbero(barbero)}`}
      subtitulo="Marca los días que trabaja y su horario"
      onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={guardando} className="w-full py-3">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar turnos</Boton>}
    >
      <div className="space-y-5">
        <section>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Semana</p>
          <div className="space-y-1.5">
            {DIAS.map((d) => {
              const s = semana[d.id];
              return (
                <div key={d.id} className={`flex items-center gap-2 rounded-2xl px-2.5 py-2 ${s.trabaja ? 'bg-emerald-50/60 ring-1 ring-emerald-200' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                  <button type="button" role="switch" aria-checked={s.trabaja} aria-label={`Trabaja el ${d.id}`} onClick={() => setDia(d.id, 'trabaja', !s.trabaja)} className={`w-10 h-6 rounded-full p-1 flex items-center shrink-0 cursor-pointer transition-colors ${s.trabaja ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                    <span className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${s.trabaja ? 'translate-x-4' : ''}`} />
                  </button>
                  <span className="w-10 text-sm font-extrabold text-slate-800">{d.corto}</span>
                  {s.trabaja ? (
                    <span className="flex items-center gap-1.5 ml-auto">
                      <input type="time" value={s.inicio} onChange={(e) => setDia(d.id, 'inicio', e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-lg px-2 py-1 text-[16px] sm:text-sm w-[6.5rem]" aria-label={`Entrada ${d.id}`} />
                      <span className="text-slate-400 text-xs">a</span>
                      <input type="time" value={s.fin} onChange={(e) => setDia(d.id, 'fin', e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-lg px-2 py-1 text-[16px] sm:text-sm w-[6.5rem]" aria-label={`Salida ${d.id}`} />
                    </span>
                  ) : <span className="ml-auto text-xs font-bold text-slate-400">Descansa</span>}
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Días libres, vacaciones o permisos</p>
          <div className="flex gap-2">
            <input type="date" min={hoyISO()} value={nuevaFecha} onChange={(e) => setNuevaFecha(e.target.value)} className={`${claseInput} flex-1`} aria-label="Fecha libre" />
            <select value={nuevoMotivo} onChange={(e) => setNuevoMotivo(e.target.value)} className={`${claseInput} flex-1`} aria-label="Motivo">
              {['Día libre', 'Vacaciones', 'Permiso', 'Incapacidad', 'Capacitación'].map((m) => <option key={m}>{m}</option>)}
            </select>
            <Boton variante="oscuro" onClick={() => { if (nuevaFecha && !libres.some((l) => l.fecha === nuevaFecha)) { setLibres([...libres, { fecha: nuevaFecha, motivo: nuevoMotivo }].sort((a, b) => a.fecha.localeCompare(b.fecha))); setNuevaFecha(''); } }} aria-label="Agregar día libre"><Plus size={16} /></Boton>
          </div>
          {libres.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {libres.map((l) => (
                <li key={l.fecha} className="flex items-center gap-1.5 bg-amber-50 ring-1 ring-amber-200 text-amber-900 text-xs font-bold pl-2.5 pr-1 py-1 rounded-full">
                  <span className="inline-block first-letter:uppercase">{fechaCorta(l.fecha)}</span> · {l.motivo}
                  <button type="button" onClick={() => setLibres(libres.filter((x) => x.fecha !== l.fecha))} aria-label="Quitar" className="w-5 h-5 rounded-full hover:bg-amber-100 flex items-center justify-center cursor-pointer"><Trash2 size={11} /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Campo etiqueta="Comisión del barbero (%)" ayuda="Se usa para calcular lo que se le paga por cada servicio finalizado.">
          <input inputMode="numeric" value={comision} onChange={(e) => setComision(e.target.value.replace(/\D/g, '').slice(0, 3))} className={claseInput} />
        </Campo>
      </div>
    </Modal>
  );
}

export default function EquipoBarberia({ uid, establecimiento, equipo, onAviso }) {
  const [vincular, setVincularEstado] = useState(false);
  // Plan Gratis: hasta 2 barberos (vinculados o con invitación pendiente).
  const setVincular = (v) => {
    if (v && esGratis(establecimiento) && equipo.filter((b) => b.estadoVinculacion !== 'rechazado' && b.id !== uid).length >= LIMITES_GRATIS.barberos) {
      avisarLimite(`El plan Gratis permite ${LIMITES_GRATIS.barberos} barberos. Con el plan Agenda vinculas a todo tu equipo.`);
      return;
    }
    setVincularEstado(v);
  };
  const [turnosDe, setTurnosDe] = useState(null);
  const [quitar, setQuitar] = useState(null);
  const [estadoQuitar, setEstadoQuitar] = useState('');
  const cerrarQuitar = () => { if (estadoQuitar === 'cargando') return; setQuitar(null); setEstadoQuitar(''); };
  const hoy = hoyISO();

  const desvincular = async () => {
    setEstadoQuitar('cargando');
    try {
      await cerrarVinculacion({ barbero: quitar, establecimientoId: uid, establecimientoNombre: establecimiento.nombre, por: 'barberia' });
      setEstadoQuitar('ok');
    } catch (e) { console.error(e); setEstadoQuitar('error'); }
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Equipo" texto="Tus barberos, sus días de trabajo y su comisión.">
        <Boton onClick={() => setVincular(true)}><UserPlus size={16} /> Vincular barbero</Boton>
      </Encabezado>

      {equipo.length === 0 ? (
        <Vacio Icono={Users} titulo="Tu equipo está vacío" texto="Vincula a los barberos que ya tienen cuenta en VISARKA con su correo. Ellos aceptan la invitación desde su panel." accion={<Boton onClick={() => setVincular(true)}><UserPlus size={16} /> Vincular el primero</Boton>} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {equipo.map((b) => {
            const pendiente = b.estadoVinculacion === 'pendiente';
            const t = turnoBarbero(establecimiento, b.id, hoy);
            const semana = establecimiento.turnos?.[b.id]?.semana;
            const proximosLibres = (establecimiento.turnos?.[b.id]?.libres || []).filter((l) => l.fecha >= hoy).slice(0, 2);
            return (
              <article key={b.id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm flex flex-col">
                <div className="flex items-center gap-3">
                  <AvatarBarbero b={b} tam="w-14 h-14 text-lg" anillo={pendiente ? 'opacity-60' : t.trabaja ? 'ring-2 ring-emerald-400' : ''} />
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-slate-900 truncate">{nombreBarbero(b)}</p>
                    <p className="text-xs text-slate-500 truncate">{b.especialidad || 'Barbero'}</p>
                    {pendiente
                      ? <span className="inline-block mt-1 text-[10px] font-extrabold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full">Invitación pendiente</span>
                      : <span className={`inline-block mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${t.trabaja ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{t.trabaja ? `Hoy ${hora12(t.inicio)} – ${hora12(t.fin)}` : `Hoy: ${t.motivo}`}</span>}
                  </div>
                  <span className="text-right shrink-0">
                    <span className="block text-lg font-black text-slate-900 flex items-center gap-0.5 justify-end">{porcentajeBarbero(b)}<Percent size={13} /></span>
                    <span className="block text-[10px] font-bold text-slate-400">comisión</span>
                  </span>
                </div>
                <div className="flex gap-1 mt-3">
                  {DIAS.map((d) => {
                    const s = semana?.[d.id];
                    const trabaja = s ? s.trabaja !== false : (establecimiento.horarioBarberia?.[d.id] || HORARIO_DEFECTO[d.id]).abierto !== false;
                    return <span key={d.id} title={d.id} className={`flex-1 text-center text-[10px] font-extrabold py-1 rounded-lg ${trabaja ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400 line-through'}`}>{d.corto}</span>;
                  })}
                </div>
                {proximosLibres.length > 0 && <p className="text-[11px] text-amber-700 font-semibold mt-2 flex items-center gap-1"><CalendarOff size={12} /> Libre: {proximosLibres.map((l) => fechaCorta(l.fecha)).join(', ')}</p>}
                <div className="grid grid-cols-[1fr_auto] gap-2 mt-auto pt-3">
                  <Boton variante="borde" onClick={() => setTurnosDe(b)} disabled={pendiente}><Clock3 size={15} /> Turnos y comisión</Boton>
                  <Boton variante="peligro" onClick={() => setQuitar(b)} aria-label="Desvincular"><Unlink size={15} /></Boton>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {vincular && <ModalVincular uid={uid} establecimiento={establecimiento} onCerrar={() => setVincular(false)} onAviso={onAviso} />}
      {turnosDe && <ModalTurnos uid={uid} establecimiento={establecimiento} barbero={turnosDe} onCerrar={() => setTurnosDe(null)} onAviso={onAviso} />}
      {quitar && (
        <Modal titulo={estadoQuitar === 'ok' ? 'Desvinculación exitosa' : '¿Desvincular barbero?'} onCerrar={cerrarQuitar}
          pie={estadoQuitar === 'ok'
            ? <Boton className="w-full" onClick={cerrarQuitar}>Cerrar</Boton>
            : <div className="flex gap-2"><Boton variante="suave" className="flex-1" onClick={cerrarQuitar} disabled={estadoQuitar === 'cargando'}>Volver</Boton><Boton variante="oscuro" className="flex-1 !bg-rose-600" onClick={desvincular} disabled={estadoQuitar === 'cargando'}>{estadoQuitar === 'cargando' ? <><Loader2 size={15} className="animate-spin" /> Desvinculando…</> : <><Unlink size={15} /> {estadoQuitar === 'error' ? 'Reintentar' : 'Desvincular'}</>}</Boton></div>}>
          {estadoQuitar === 'ok' ? (
            <div className="text-center py-2">
              <div className="vk-pop mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 grid place-items-center mb-3"><CheckCircle2 size={30} /></div>
              <p className="text-sm text-slate-600"><b>{nombreBarbero(quitar)}</b> ya no hace parte de tu equipo. Lo facturado hasta hoy queda guardado en tus finanzas.</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600"><b>{nombreBarbero(quitar)}</b> deja de aparecer en tu equipo y en tu agenda. Lo facturado hasta hoy queda congelado en tus finanzas; desde este momento sus números ya no se suman aquí y él sigue con sus propias finanzas.</p>
              {estadoQuitar === 'error' && <p className="mt-3 text-sm font-bold text-rose-600">No se pudo desvincular. Revisa tu conexión e inténtalo de nuevo.</p>}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
