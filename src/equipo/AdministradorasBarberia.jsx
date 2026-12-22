// Sección del dueño: cuentas de administradora por sede, con permisos limitados.
import { useState } from 'react';
import { Building2, Check, Copy, EyeOff, Loader2, Mail, Pause, Play, Share2, ShieldCheck, Trash2, UserCog, UserPlus, X } from 'lucide-react';
import { Boton, Campo, Encabezado, Modal, Vacio, claseInput } from '../barberias/ui';
import {
  PERMISOS_ADMIN, PERMISOS_BASE, anularInvitacion, cambiarPermisos, crearInvitacion, enlaceInvitacion, pausarAdministradora, quitarAdministradora, useAdministradoras,
} from './administradoras';

const nombreSede = (s, duenoUid) => (s.id === duenoUid ? s.nombreSucursal || s.nombre || 'Principal' : s.nombreSucursal || s.nombre || 'Sucursal');

export default function AdministradorasBarberia({ duenoUid, sedes, sedeActiva, onAviso }) {
  const { cuentas, invitaciones } = useAdministradoras(duenoUid);
  const [nueva, setNueva] = useState(false);
  const [editar, setEditar] = useState(null);
  const [quitar, setQuitar] = useState(null);
  const sedeDe = (id) => sedes.find((x) => x.id === id);

  return (
    <div className="space-y-4 max-w-3xl">
      <Encabezado titulo="Administradoras" texto="Cuentas para quien administra tu local: entran con su propio correo, solo a la sede que elijas y con los permisos que les des.">
        <Boton onClick={() => setNueva(true)}><UserPlus size={16} /> Nueva administradora</Boton>
      </Encabezado>

      <div className="rounded-2xl bg-violet-50 ring-1 ring-violet-200 px-4 py-3 text-[13px] text-violet-900 flex gap-2.5">
        <EyeOff size={18} className="shrink-0 mt-0.5 text-violet-600" />
        <p>Las administradoras <b>no ven el teléfono ni el correo</b> de tus clientes, no exportan tu base de clientes y no entran a Ajustes, Sucursales, Membresía, Referidos, Vacantes ni a esta sección.</p>
      </div>

      {cuentas === null ? <div className="flex justify-center py-10"><Loader2 className="animate-spin text-blue-600" /></div> : (
        <>
          {cuentas.length === 0 && !(invitaciones || []).length && (
            <Vacio Icono={UserCog} titulo="Aún no tienes administradoras" texto="Invita a la persona que maneja tu local. Le llega un link para crear su acceso." accion={<Boton onClick={() => setNueva(true)}><UserPlus size={16} /> Invitar</Boton>} />
          )}
          {cuentas.length > 0 && (
            <ul className="space-y-2.5">
              {cuentas.map((c) => (
                <li key={c.id} className={`rounded-2xl bg-white ring-1 ring-slate-200 p-4 shadow-sm ${c.activo === false ? 'opacity-70' : ''}`}>
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-blue-600 text-white flex items-center justify-center font-black shrink-0">{(c.nombre || 'A').charAt(0).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-black text-slate-900 truncate flex items-center gap-2">{c.nombre || 'Administradora'} {c.activo === false && <span className="text-[10px] font-black bg-amber-100 text-amber-700 rounded-full px-2 py-0.5">PAUSADA</span>}</p>
                      <p className="text-[12px] text-slate-500 truncate flex items-center gap-1"><Mail size={12} /> {c.email}</p>
                      <p className="text-[12px] font-bold text-blue-700 flex items-center gap-1 mt-0.5"><Building2 size={12} /> {sedeDe(c.establecimientoId) ? nombreSede(sedeDe(c.establecimientoId), duenoUid) : c.sedeNombre || 'Sede'}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">Resumen</span>
                        {[...new Set((c.permisos || []).map((p) => (p === 'inventario' || p === 'finanzas' ? 'caja' : p)))].map((p) => <span key={p} className="text-[10px] font-bold bg-blue-50 text-blue-700 rounded-full px-2 py-0.5">{PERMISOS_ADMIN.find((x) => x.id === p)?.texto || p}</span>)}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    <Boton variante="borde" className="!px-2 !py-2 text-xs" onClick={() => setEditar(c)}><ShieldCheck size={14} /> Permisos</Boton>
                    <Boton variante="borde" className="!px-2 !py-2 text-xs" onClick={async () => { await pausarAdministradora(c.id, c.activo === false); onAviso?.(c.activo === false ? 'Acceso reactivado' : 'Acceso pausado'); }}>
                      {c.activo === false ? <><Play size={14} /> Reactivar</> : <><Pause size={14} /> Pausar</>}
                    </Boton>
                    <Boton variante="peligro" className="!px-2 !py-2 text-xs" onClick={() => setQuitar(c)}><Trash2 size={14} /> Quitar</Boton>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {(invitaciones || []).length > 0 && (
            <section>
              <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">Invitaciones sin aceptar</h2>
              <ul className="space-y-2">
                {invitaciones.map((i) => <Invitacion key={i.id} inv={i} sede={sedeDe(i.establecimientoId)} duenoUid={duenoUid} onAviso={onAviso} />)}
              </ul>
            </section>
          )}
        </>
      )}

      {nueva && <ModalNueva duenoUid={duenoUid} sedes={sedes} sedeActiva={sedeActiva} onCerrar={() => setNueva(false)} onAviso={onAviso} />}
      {editar && <ModalPermisos cuenta={editar} onCerrar={() => setEditar(null)} onAviso={onAviso} />}
      {quitar && (
        <Modal titulo="Quitar administradora" subtitulo={quitar.nombre} onCerrar={() => setQuitar(null)}
          pie={<div className="flex gap-2"><Boton variante="suave" onClick={() => setQuitar(null)}>Cancelar</Boton><Boton variante="peligro" className="flex-1" onClick={async () => { await quitarAdministradora(quitar.id); onAviso?.('Administradora quitada'); setQuitar(null); }}><Trash2 size={15} /> Quitar acceso</Boton></div>}>
          <p className="text-sm text-slate-600">Deja de entrar a tu panel de inmediato. Su cuenta de VISARKA sigue existiendo, pero sin acceso a tu local.</p>
        </Modal>
      )}
    </div>
  );
}

function SelectorPermisos({ valor, onCambiar }) {
  const alternar = (id) => onCambiar(valor.includes(id) ? valor.filter((x) => x !== id) : [...valor, id]);
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      {PERMISOS_ADMIN.map((p) => {
        const on = valor.includes(p.id);
        return (
          <button key={p.id} type="button" onClick={() => alternar(p.id)} aria-pressed={on}
            className={`text-left rounded-xl px-3 py-2 ring-1 cursor-pointer transition flex items-start gap-2 ${on ? 'bg-blue-50 ring-blue-400' : 'bg-white ring-slate-200 hover:ring-slate-300'}`}>
            <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${on ? 'bg-blue-600 text-white' : 'ring-1 ring-slate-300'}`}>{on && <Check size={13} strokeWidth={3} />}</span>
            <span className="min-w-0"><span className="block text-[13px] font-extrabold text-slate-900">{p.texto}</span><span className="block text-[11px] text-slate-500">{p.ayuda}</span></span>
          </button>
        );
      })}
    </div>
  );
}

function ModalNueva({ duenoUid, sedes, sedeActiva, onCerrar, onAviso }) {
  const [f, setF] = useState({ nombre: '', email: '', sede: sedes.some((x) => x.id === sedeActiva) ? sedeActiva : duenoUid, permisos: PERMISOS_BASE });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const sede = sedes.find((x) => x.id === f.sede) || sedes[0];

  const guardar = async () => {
    if (!f.nombre.trim()) return setError('Escribe el nombre de la administradora.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setError('Escribe un correo válido.');
    setGuardando(true); setError('');
    try {
      setCodigo(await crearInvitacion({ duenoUid, establecimientoId: sede.id, sedeNombre: nombreSede(sede, duenoUid), nombre: f.nombre, email: f.email, permisos: f.permisos }));
      onAviso?.('Invitación creada');
    } catch (e) { console.error(e); setError('No se pudo crear la invitación. Intenta de nuevo.'); }
    setGuardando(false);
  };

  if (codigo) {
    const link = enlaceInvitacion(codigo);
    const texto = `Hola ${f.nombre.split(' ')[0]}, te invito a administrar ${nombreSede(sede, duenoUid)} en VISARKA. Crea tu acceso aquí: ${link}`;
    return (
      <Modal titulo="¡Invitación lista!" subtitulo={`Para ${f.nombre}`} onCerrar={onCerrar} pie={<Boton className="w-full py-3" onClick={onCerrar}>Listo</Boton>}>
        <div className="space-y-3 text-center">
          <span className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-blue-600 text-white flex items-center justify-center mx-auto vk-pop"><UserCog size={28} /></span>
          <p className="text-sm text-slate-600">Envíale este link. Con él crea su acceso usando <b>{f.email}</b>.</p>
          <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 px-3 py-2 text-[12px] font-mono text-slate-700 break-all">{link}</div>
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="borde" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500); }).catch(() => {})}>{copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? 'Copiado' : 'Copiar link'}</Boton>
            <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" className="vk-presion inline-flex items-center justify-center gap-1.5 font-extrabold text-sm px-4 py-2.5 rounded-xl bg-emerald-500 text-white"><Share2 size={15} /> WhatsApp</a>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo="Nueva administradora" subtitulo="Le enviaremos un link para crear su acceso" onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" onClick={onCerrar}>Cancelar</Boton><Boton className="flex-1 py-3" disabled={guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} Crear invitación</Boton></div>}>
      <div className="space-y-3">
        <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => setF((x) => ({ ...x, nombre: e.target.value }))} placeholder="Nombre y apellido" className={claseInput} /></Campo>
        <Campo etiqueta="Correo con el que entrará"><input type="email" inputMode="email" value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} placeholder="correo@ejemplo.com" className={claseInput} /></Campo>
        {sedes.length > 1 ? (
          <Campo etiqueta="Sede que administra">
            <select value={f.sede} onChange={(e) => setF((x) => ({ ...x, sede: e.target.value }))} className={claseInput}>
              {sedes.map((s) => <option key={s.id} value={s.id}>{nombreSede(s, duenoUid)}</option>)}
            </select>
          </Campo>
        ) : <p className="text-[12px] font-bold text-blue-700 flex items-center gap-1"><Building2 size={13} /> Administrará {nombreSede(sedes[0], duenoUid)}</p>}
        <div>
          <p className="text-[13px] font-bold text-slate-700 mb-1.5">Permisos <span className="font-medium text-slate-400">(el Resumen siempre está)</span></p>
          <SelectorPermisos valor={f.permisos} onCambiar={(permisos) => setF((x) => ({ ...x, permisos }))} />
        </div>
        {error && <p className="text-sm font-bold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

function ModalPermisos({ cuenta, onCerrar, onAviso }) {
  const [permisos, setPermisos] = useState([...new Set((cuenta.permisos || []).map((p) => (p === 'inventario' || p === 'finanzas' ? 'caja' : p)))]);
  const [guardando, setGuardando] = useState(false);
  return (
    <Modal titulo="Permisos" subtitulo={cuenta.nombre} onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" onClick={onCerrar}>Cancelar</Boton><Boton className="flex-1 py-3" disabled={guardando} onClick={async () => { setGuardando(true); try { await cambiarPermisos(cuenta.id, permisos); onAviso?.('Permisos guardados · se aplican al volver a entrar'); onCerrar(); } catch (e) { console.error(e); onAviso?.('No se pudo guardar.'); setGuardando(false); } }}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton></div>}>
      <SelectorPermisos valor={permisos} onCambiar={setPermisos} />
    </Modal>
  );
}

function Invitacion({ inv, sede, duenoUid, onAviso }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <li className="rounded-2xl bg-white ring-1 ring-dashed ring-slate-300 px-3.5 py-2.5 flex items-center gap-3">
      <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><Mail size={16} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold text-slate-900 truncate">{inv.nombre} <span className="font-semibold text-slate-400">· {inv.email}</span></p>
        <p className="text-[11px] text-slate-500 truncate">{sede ? nombreSede(sede, duenoUid) : inv.sedeNombre} · esperando que cree su acceso</p>
      </div>
      <button type="button" aria-label="Copiar link" onClick={() => navigator.clipboard?.writeText(enlaceInvitacion(inv.id)).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500); }).catch(() => {})} className="vk-presion w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center cursor-pointer">{copiado ? <Check size={15} /> : <Copy size={15} />}</button>
      <button type="button" aria-label="Anular invitación" onClick={async () => { await anularInvitacion(inv.id); onAviso?.('Invitación anulada'); }} className="vk-presion w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><X size={15} /></button>
    </li>
  );
}
