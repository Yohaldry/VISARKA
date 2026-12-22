import { useState } from 'react';
import { CalendarPlus, Clock3, Hourglass, Loader2, Mail, MessageCircle, Phone, Sparkles, Trash2, UserPlus } from 'lucide-react';
import { FRANJAS, HORAS_PREFERIDAS, agregarAEspera, huecoPara, marcarEspera, quitarEspera, textoHora, textoPreferencias } from '../../barberias/listaEspera';
import { enlaceWhatsApp, textoHuecoLibre } from '../../barberias/agendaPro';
import { fechaLarga, hoyISO, nombreBarbero } from '../../barberias/utilBarberia';

// Lista de espera del negocio (establecimiento o profesional). Nada se agenda solo:
// el negocio llama o escribe al cliente, acuerdan la hora y la asigna desde aquí.
//   duenio: { establecimientoId } o { profesionalId }
//   onAsignar(entrada, hora): abre la cita nueva con los datos del cliente.
const ahora = () => new Date().toISOString();

export default function ListaEsperaNegocio({ duenio, lista, citas = [], slots = [], negocio = {}, profesionales = [], onAsignar, onAviso }) {
  const [nuevo, setNuevo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setNuevo((x) => ({ ...x, [k]: v }));
  const alternar = (k, v) => setNuevo((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  const guardar = async () => {
    if (!nuevo.clienteNombre.trim() || nuevo.telefono.replace(/\D/g, '').length < 7) { onAviso?.('Escribe el nombre y un teléfono válido'); return; }
    setGuardando(true);
    try {
      await agregarAEspera({ ...nuevo, ...duenio, franjas: nuevo.franjas.length ? nuevo.franjas : ['cualquiera'], origen: 'negocio' });
      setNuevo(null); onAviso?.('Cliente anotado en la lista de espera');
    } catch { onAviso?.('No se pudo guardar. Revisa tu conexión.'); }
    setGuardando(false);
  };

  const campo = 'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-orange-400 focus:bg-white rounded-xl px-3 py-2.5 text-[16px] text-slate-900 outline-none';
  const chip = (a) => `vk-presion rounded-full text-xs font-extrabold cursor-pointer ${a ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'}`;

  if (nuevo) {
    return (
      <div className="space-y-3">
        <input value={nuevo.clienteNombre} onChange={(e) => set('clienteNombre', e.target.value.slice(0, 80))} placeholder="Nombre del cliente" aria-label="Nombre" className={campo} />
        <input inputMode="tel" value={nuevo.telefono} onChange={(e) => set('telefono', e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16))} placeholder="Celular (WhatsApp)" aria-label="Celular" className={campo} />
        <input value={nuevo.servicio} onChange={(e) => set('servicio', e.target.value.slice(0, 80))} placeholder="Servicio (corte, barba…)" aria-label="Servicio" className={campo} />
        <div className="grid grid-cols-2 gap-2">
          <input type="date" min={hoyISO()} value={nuevo.fecha} onChange={(e) => set('fecha', e.target.value)} aria-label="Día" className={campo} />
          {profesionales.length > 0 ? (
            <select value={nuevo.barberoId} onChange={(e) => set('barberoId', e.target.value)} aria-label="Profesional" className={campo}>
              <option value="">Cualquiera</option>
              {profesionales.map((b) => <option key={b.id} value={b.id}>{nombreBarbero(b)}</option>)}
            </select>
          ) : <button type="button" onClick={() => set('fecha', '')} className={`${chip(!nuevo.fecha)} px-3`}>Cualquier día</button>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FRANJAS.filter(([id]) => id !== 'cualquiera').map(([id, t]) => <button key={id} type="button" onClick={() => alternar('franjas', id)} className={`${chip(nuevo.franjas.includes(id))} px-3 py-1.5`}>{t}</button>)}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {HORAS_PREFERIDAS.map((h) => <button key={h} type="button" onClick={() => alternar('horas', h)} className={`${chip(nuevo.horas.includes(h))} py-1.5 tabular-nums`}>{textoHora(h)}</button>)}
        </div>
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={() => setNuevo(null)} className="vk-presion flex-1 h-11 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer">Cancelar</button>
          <button type="button" onClick={guardar} disabled={guardando} className="vk-presion flex-[2] h-11 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">{guardando && <Loader2 size={15} className="animate-spin" />} Anotar</button>
        </div>
      </div>
    );
  }

  const conHueco = lista.map((x) => ({ x, hueco: huecoPara(x, citas, slots) })).sort((a, b) => Boolean(b.hueco) - Boolean(a.hueco));
  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setNuevo({ clienteNombre: '', telefono: '', servicio: '', barberoId: '', fecha: hoyISO(), franjas: [], horas: [] })}
        className="vk-presion w-full h-11 rounded-2xl bg-slate-900 text-white text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"><UserPlus size={16} /> Anotar cliente</button>
      {!lista.length ? (
        <div className="text-center py-8 px-4">
          <span className="mx-auto w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center"><Hourglass size={22} /></span>
          <p className="mt-2 font-black text-slate-900">Nadie en espera</p>
          <p className="text-xs text-slate-500 mt-1">Los clientes que no encuentran una hora se anotan desde tu enlace de reservas con las horas que les sirven. Te llega un correo cada vez.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {conHueco.map(({ x, hueco }) => {
            const b = profesionales.find((y) => y.id === x.barberoId);
            const wa = enlaceWhatsApp(x.telefono, textoHuecoLibre(x, negocio.nombre), negocio.pais);
            const tel = String(x.telefono || '').replace(/\D/g, '');
            return (
              <li key={x.id} className={`rounded-2xl ring-1 p-3 ${hueco ? 'ring-emerald-300 bg-emerald-50/70' : 'ring-slate-200 bg-white'}`}>
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white font-black flex items-center justify-center shrink-0">{String(x.clienteNombre || '?').trim().charAt(0).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-slate-900 truncate">{x.clienteNombre}</p>
                    <p className="text-xs text-slate-600 flex items-center gap-1"><Clock3 size={11} className="shrink-0" /> <span className="truncate">{x.fecha ? fechaLarga(x.fecha) : 'Cualquier día'} · {textoPreferencias(x)}</span></p>
                    {b && <p className="text-[11px] text-slate-500">Con {nombreBarbero(b)}</p>}
                    {x.servicio && <p className="text-[11px] text-slate-500 truncate">{x.servicio}</p>}
                    {x.email && <p className="text-[11px] text-slate-500 truncate flex items-center gap-1"><Mail size={10} /> {x.email}</p>}
                    {x.origen === 'enlace' && <p className="text-[10px] font-extrabold text-sky-700 mt-0.5">Se anotó desde tu enlace</p>}
                    {x.avisadoEn && <p className="text-[10px] font-bold text-slate-400">Contactado {new Date(x.avisadoEn).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</p>}
                    {hueco && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-800 bg-emerald-100 rounded-full px-2 py-0.5">
                        <Sparkles size={11} /> {hueco.motivo === 'nueva' ? `Habilitaste una hora que le sirve: ${hueco.hora}` : `Se liberó un espacio a las ${hueco.hora}`}{!x.fecha && hueco.fecha ? ` · ${fechaLarga(hueco.fecha)}` : ''}
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => quitarEspera(x.id).catch(() => onAviso?.('No se pudo quitar'))} aria-label="Quitar de la lista" className="vk-presion w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"><Trash2 size={14} /></button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                  <a href={tel.length >= 7 ? `tel:${tel}` : undefined} onClick={() => marcarEspera(x.id, { avisadoEn: ahora() }).catch(() => {})} className="vk-presion text-xs font-extrabold bg-white text-slate-800 ring-1 ring-slate-200 rounded-full h-9 flex items-center justify-center gap-1"><Phone size={13} /> Llamar</a>
                  {wa ? <a href={wa} target="_blank" rel="noreferrer" onClick={() => marcarEspera(x.id, { avisadoEn: ahora() }).catch(() => {})} className="vk-presion text-xs font-extrabold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 rounded-full h-9 flex items-center justify-center gap-1"><MessageCircle size={13} /> WhatsApp</a> : <span />}
                  <button type="button" onClick={() => onAsignar?.({ ...x, _huecoFecha: hueco?.fecha || '' }, hueco?.hora || x.horas?.[0] || '')} className="vk-presion text-xs font-extrabold bg-gradient-to-r from-orange-500 to-rose-500 text-white rounded-full h-9 flex items-center justify-center gap-1 cursor-pointer"><CalendarPlus size={13} /> Asignar</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
