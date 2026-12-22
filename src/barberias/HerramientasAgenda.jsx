// Herramientas de la agenda: recordatorios con confirmación del cliente y lista de espera.
import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../components/firebase';
import { CalendarPlus, Check, CheckCircle2, MessageCircle, Sparkles, Trash2, UserPlus } from 'lucide-react';
import { Boton, Campo, Modal, Vacio, claseInput } from './ui';
import { enlaceWhatsApp, porConfirmar, telefonoDeCita, textoHuecoLibre, textoRecordatorio } from './agendaPro';
import ListaEsperaNegocio from '../components/espera/ListaEsperaNegocio';
import { fechaLarga, hhmm, hoyISO, minutosDe, nombreBarbero, servicioDe, sumarDias } from './utilBarberia';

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
  const asignar = (x, hora) => {
    const min = minutosDe(hora);
    onNueva?.({
      fecha: x._huecoFecha || x.fecha || hoyISO(), barberoId: x.barberoId || undefined, ...(min != null ? { hora: hhmm(min) } : {}),
      telefono: x.telefono || '', nombre: x.clienteNombre || '', email: x.email || '', notas: x.servicio || '', esperaId: x.id,
    });
    onCerrar();
  };
  return (
    <Modal titulo="Lista de espera" subtitulo="Clientes que no encontraron hora. Llámalos y asígnales una." onCerrar={onCerrar}>
      <ListaEsperaNegocio duenio={{ establecimientoId: uid }} lista={lista} citas={citas} negocio={{ nombre: establecimiento?.nombre, pais: establecimiento?.pais }}
        profesionales={activos} onAsignar={asignar} onAviso={onAviso} />
    </Modal>
  );
}
