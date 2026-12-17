// Herramientas de la agenda: recordatorios con confirmación del cliente y lista de espera.
import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../components/firebase';
import { CalendarPlus, Check, CheckCircle2, MessageCircle, Sparkles, Trash2, UserPlus } from 'lucide-react';
import { Boton, Campo, Modal, Vacio, claseInput } from './ui';
import { enlaceWhatsApp, porConfirmar, telefonoDeCita, textoHuecoLibre, textoRecordatorio } from './agendaPro';
import { FRANJAS, agregarAEspera, huecoPara, marcarEspera, quitarEspera, textoFranja } from './listaEspera';
import { fechaLarga, hoyISO, nombreBarbero, servicioDe, sumarDias } from './utilBarberia';

const ahora = () => new Date().toISOString();

export function ModalRecordatorios({ citas, clientes, establecimiento, onCerrar, onAviso }) {
  const hoy = hoyISO();
  const [dia, setDia] = useState(sumarDias(hoy, 1));
  const lista = porConfirmar(citas, dia);
  const negocio = establecimiento?.nombre || '';

  const confirmar = async (c) => {
    try { await updateDoc(doc(db, 'citas', c.id), { confirmoCliente: true, confirmoClienteEn: ahora(), ...(c.estado === 'pendiente' && !c.anticipo ? { estado: 'confirmada' } : {}) }); onAviso?.('Cita confirmada por el cliente'); }
    catch { onAviso?.('No se pudo marcar. Revisa tu conexión.'); }
  };
  const marcarEnviado = (c) => { updateDoc(doc(db, 'citas', c.id), { recordatorioEnviadoEn: ahora() }).catch(() => {}); };

  return (
    <Modal titulo="Recordatorios" subtitulo="Escríbele al cliente por WhatsApp y marca cuando confirme." onCerrar={onCerrar}>
      <div className="flex gap-2 mb-4">
        {[[hoy, 'Hoy'], [sumarDias(hoy, 1), 'Mañana'], [sumarDias(hoy, 2), fechaLarga(sumarDias(hoy, 2))]].map(([f, t]) => (
          <button key={f} type="button" onClick={() => setDia(f)} className={`vk-presion flex-1 text-xs font-extrabold rounded-full px-3 py-2 cursor-pointer ${dia === f ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{t} · {porConfirmar(citas, f).length}</button>
        ))}
      </div>
      {!lista.length ? (
        <Vacio Icono={CheckCircle2} titulo="Todo confirmado" texto="No quedan citas sin confirmar para ese día." />
      ) : (
        <ul className="space-y-2">
          {lista.map((c) => {
            const wa = enlaceWhatsApp(telefonoDeCita(c, clientes), textoRecordatorio(c, negocio), establecimiento?.pais);
            return (
              <li key={c.id} className="rounded-2xl ring-1 ring-slate-200 p-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-slate-900 truncate">{c.hora} · {c.clienteNombre || c.cliente || 'Cliente'}</p>
                  <p className="text-xs text-slate-500 truncate">{servicioDe(c)}{c.barberoName ? ` · ${c.barberoName}` : ''}</p>
                  {c.recordatorioEnviadoEn && <p className="text-[11px] font-bold text-sky-700 mt-0.5">Recordatorio enviado</p>}
                </div>
                {wa ? (
                  <a href={wa} target="_blank" rel="noreferrer" onClick={() => marcarEnviado(c)} aria-label="Enviar recordatorio por WhatsApp" className="vk-presion w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 flex items-center justify-center shrink-0"><MessageCircle size={18} /></a>
                ) : <span className="text-[10px] font-bold text-slate-400 w-14 text-center shrink-0">Sin teléfono</span>}
                <button type="button" onClick={() => confirmar(c)} className="vk-presion text-xs font-extrabold bg-emerald-600 text-white rounded-full px-3 h-10 flex items-center gap-1 shrink-0 cursor-pointer"><Check size={14} /> Confirmó</button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

export function ModalListaEspera({ uid, lista, citas, activos, establecimiento, onCerrar, onNueva, onAviso }) {
  const [nuevo, setNuevo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const negocio = establecimiento?.nombre || '';
  const set = (k, v) => setNuevo((x) => ({ ...x, [k]: v }));

  const guardar = async () => {
    if (!nuevo.clienteNombre.trim() || nuevo.telefono.replace(/\D/g, '').length < 7) { onAviso?.('Escribe el nombre y un teléfono válido'); return; }
    setGuardando(true);
    try { await agregarAEspera({ ...nuevo, establecimientoId: uid, origen: 'barberia' }); setNuevo(null); onAviso?.('Cliente anotado en la lista de espera'); }
    catch { onAviso?.('No se pudo guardar. Revisa tu conexión.'); }
    setGuardando(false);
  };
  const agendar = (x) => {
    marcarEspera(x.id, { estado: 'agendado' }).catch(() => {});
    onNueva?.({ fecha: x.fecha || hoyISO(), barberoId: x.barberoId || undefined });
    onCerrar();
  };

  return (
    <Modal titulo="Lista de espera" subtitulo="Clientes que quieren un espacio si se libera uno." onCerrar={onCerrar}
      pie={nuevo ? (
        <div className="flex gap-2"><Boton variante="suave" onClick={() => setNuevo(null)} className="flex-1">Cancelar</Boton><Boton onClick={guardar} disabled={guardando} className="flex-1">{guardando ? 'Guardando…' : 'Anotar'}</Boton></div>
      ) : <Boton onClick={() => setNuevo({ clienteNombre: '', telefono: '', servicio: '', barberoId: '', fecha: hoyISO(), franja: 'cualquiera', notas: '' })} className="w-full"><UserPlus size={16} /> Anotar cliente</Boton>}>
      {nuevo ? (
        <div className="space-y-3">
          <Campo etiqueta="Nombre"><input value={nuevo.clienteNombre} onChange={(e) => set('clienteNombre', e.target.value.slice(0, 80))} className={claseInput} /></Campo>
          <Campo etiqueta="Teléfono (WhatsApp)"><input inputMode="tel" value={nuevo.telefono} onChange={(e) => set('telefono', e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16))} className={claseInput} /></Campo>
          <Campo etiqueta="Servicio"><input value={nuevo.servicio} onChange={(e) => set('servicio', e.target.value.slice(0, 80))} placeholder="Corte, barba…" className={claseInput} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Día"><input type="date" min={hoyISO()} value={nuevo.fecha} onChange={(e) => set('fecha', e.target.value)} className={claseInput} /></Campo>
            <Campo etiqueta="Barbero">
              <select value={nuevo.barberoId} onChange={(e) => set('barberoId', e.target.value)} className={claseInput}>
                <option value="">Cualquiera</option>
                {activos.map((b) => <option key={b.id} value={b.id}>{nombreBarbero(b)}</option>)}
              </select>
            </Campo>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FRANJAS.map(([id, t]) => <button key={id} type="button" onClick={() => set('franja', id)} className={`vk-presion text-xs font-extrabold rounded-full px-3 py-1.5 cursor-pointer ${nuevo.franja === id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{t}</button>)}
          </div>
        </div>
      ) : !lista.length ? (
        <Vacio Icono={UserPlus} titulo="Nadie en espera" texto="Anota aquí a los clientes que no encontraron espacio. También pueden anotarse desde tu enlace de reservas." />
      ) : (
        <ul className="space-y-2">
          {lista.map((x) => {
            const hueco = huecoPara(x, citas);
            const b = activos.find((y) => y.id === x.barberoId);
            const wa = enlaceWhatsApp(x.telefono, textoHuecoLibre(x, negocio), establecimiento?.pais);
            return (
              <li key={x.id} className={`rounded-2xl ring-1 p-3 ${hueco ? 'ring-emerald-300 bg-emerald-50/60' : 'ring-slate-200'}`}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-slate-900 truncate">{x.clienteNombre}</p>
                    <p className="text-xs text-slate-500">{x.fecha ? fechaLarga(x.fecha) : 'Cualquier día'} · {textoFranja(x.franja)}{b ? ` · ${nombreBarbero(b)}` : ''}</p>
                    {x.servicio && <p className="text-xs text-slate-500 truncate">{x.servicio}</p>}
                    {x.origen === 'enlace' && <p className="text-[10px] font-extrabold text-sky-700 mt-0.5">Se anotó desde el enlace</p>}
                    {hueco && <p className="mt-1 text-[11px] font-extrabold text-emerald-700 flex items-center gap-1"><Sparkles size={12} /> Se liberó un espacio a las {hueco.hora}</p>}
                  </div>
                  <button type="button" onClick={() => quitarEspera(x.id).catch(() => onAviso?.('No se pudo quitar'))} aria-label="Quitar de la lista" className="vk-presion w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"><Trash2 size={14} /></button>
                </div>
                <div className="flex gap-2 mt-2">
                  {wa && <a href={wa} target="_blank" rel="noreferrer" onClick={() => marcarEspera(x.id, { avisadoEn: ahora() }).catch(() => {})} className="vk-presion flex-1 text-xs font-extrabold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 rounded-full h-9 flex items-center justify-center gap-1"><MessageCircle size={14} /> Avisar</a>}
                  <button type="button" onClick={() => agendar(x)} className="vk-presion flex-1 text-xs font-extrabold bg-slate-900 text-white rounded-full h-9 flex items-center justify-center gap-1 cursor-pointer"><CalendarPlus size={14} /> Agendar</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
