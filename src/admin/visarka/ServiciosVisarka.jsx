// Servicios que mantienen a VISARKA funcionando: plan, costo, vencimiento y estado en vivo.
// Los proveedores no dejan leer su facturación desde aquí: el plan y la fecha se anotan a mano,
// y el servidor comprueba en vivo los que sí se pueden revisar (base de datos, WhatsApp, IA, correos).
import React, { useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, CircleDashed, ExternalLink, Loader2, Pencil, Plus, RefreshCw, Server, Trash2, Wallet, XCircle } from 'lucide-react';
import { Boton, Campo, Modal, claseInput } from '../../barberias/ui';
import { pesos } from '../../barberias/utilBarberia';
import { borrarServicio, cargarServiciosBase, CICLOS, diasPara, estadoServicio, guardarServicio, hoyIso, revisarEnVivo, siguienteVence, useConfigFinanzas } from './datosVisarka';
import { ModalMovimiento } from './FinanzasVisarka';

const ESTADOS = {
  vencido: { txt: 'Vencido', clase: 'bg-rose-100 text-rose-800 ring-rose-200', orden: 0 },
  porVencer: { txt: 'Por vencer', clase: 'bg-amber-100 text-amber-800 ring-amber-200', orden: 1 },
  sinFecha: { txt: 'Sin fecha', clase: 'bg-slate-100 text-slate-600 ring-slate-200', orden: 2 },
  alDia: { txt: 'Al día', clase: 'bg-emerald-50 text-emerald-700 ring-emerald-200', orden: 3 },
  gratis: { txt: 'Gratis', clase: 'bg-sky-50 text-sky-700 ring-sky-200', orden: 4 },
};
const fecha = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const costoTxt = (s) => (Number(s.costo) > 0 ? `${s.moneda === 'COP' ? pesos(s.costo) : `US$${Number(s.costo).toLocaleString('es-CO')}`}${s.ciclo === 'anual' ? ' / año' : s.ciclo === 'mensual' ? ' / mes' : ''}` : '');

export default function ServiciosVisarka({ servicios, usuario, onAviso }) {
  const config = useConfigFinanzas();
  const [editar, setEditar] = useState(null); // servicio | {} nuevo
  const [pagar, setPagar] = useState(null);
  const [vivo, setVivo] = useState(null);
  const [revisando, setRevisando] = useState(false);
  const [cargando, setCargando] = useState(false);

  const revisar = async () => {
    setRevisando(true);
    try { setVivo(await revisarEnVivo(usuario)); } catch (e) { onAviso(e.message); }
    setRevisando(false);
  };

  if (!servicios) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-blue-600" /></div>;
  const lista = [...servicios].sort((a, b) => ESTADOS[estadoServicio(a)].orden - ESTADOS[estadoServicio(b)].orden || (diasPara(a.vence) ?? 9e9) - (diasPara(b.vence) ?? 9e9) || String(a.nombre).localeCompare(b.nombre));
  const atender = lista.filter((s) => ['vencido', 'porVencer'].includes(estadoServicio(s)));
  const fallas = vivo ? Object.entries(vivo.servicios || {}).filter(([, r]) => r.ok === false) : [];
  const mensual = servicios.filter((s) => s.ciclo === 'mensual' && s.moneda === 'USD').reduce((a, s) => a + (Number(s.costo) || 0), 0)
    + servicios.filter((s) => s.ciclo === 'anual' && s.moneda === 'USD').reduce((a, s) => a + (Number(s.costo) || 0) / 12, 0);

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1430] via-[#1e1b4b] to-[#4c1d95] text-white p-5 shadow-xl shadow-indigo-900/25">
        <span className="absolute -right-14 -top-14 w-56 h-56 rounded-full bg-violet-400/25 blur-2xl pointer-events-none" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[0.25em] text-violet-200 flex items-center gap-1.5"><Server size={12} /> SERVICIOS DE VISARKA</p>
            <p className="text-2xl sm:text-3xl font-black mt-1">{atender.length ? `${atender.length} por atender` : 'Todo al día'}</p>
            <p className="text-xs text-white/70">{servicios.length} servicios · aviso {15} días antes de vencer{mensual > 0 ? ` · ≈ US$${mensual.toFixed(0)} al mes` : ''}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={revisar} disabled={revisando} className="vk-presion h-10 px-3.5 rounded-xl bg-white text-slate-900 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">{revisando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Revisar en vivo</button>
            <button type="button" onClick={() => setEditar({})} aria-label="Agregar servicio" className="vk-presion h-10 w-10 rounded-xl bg-white/10 ring-1 ring-white/20 inline-flex items-center justify-center cursor-pointer"><Plus size={17} /></button>
          </div>
        </div>
      </section>

      {servicios.length === 0 && (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-5 text-center shadow-sm">
          <p className="font-black text-slate-900">Carga la lista de servicios de VISARKA</p>
          <p className="text-sm text-slate-500 mt-1">Firebase, Vercel, EmailJS, WhatsApp, Anthropic, el dominio y los demás. Luego anotas el plan y la fecha de vencimiento de cada uno.</p>
          <Boton className="mt-3" disabled={cargando} onClick={async () => { setCargando(true); try { await cargarServiciosBase(); onAviso('Lista cargada'); } catch (e) { onAviso(`No se pudo cargar (${e?.code || 'error'})`); } setCargando(false); }}>{cargando ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Cargar lista</Boton>
        </div>
      )}

      {fallas.length > 0 && (
        <div role="alert" className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-3 text-sm text-rose-800">
          <p className="font-extrabold flex items-center gap-1.5"><AlertTriangle size={16} /> {fallas.length} servicio{fallas.length === 1 ? '' : 's'} con problema ahora</p>
          <ul className="mt-1 space-y-0.5 text-xs">{fallas.map(([k, r]) => <li key={k}>• <b>{lista.find((s) => s.revisar === k)?.nombre || k}:</b> {r.detalle}</li>)}</ul>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-2.5">
        {lista.map((s) => {
          const est = estadoServicio(s);
          const d = diasPara(s.vence);
          const enVivo = vivo && s.revisar ? vivo.servicios?.[s.revisar] : null;
          return (
            <article key={s.id} className={`bg-white rounded-2xl p-3.5 shadow-sm ring-1 ${est === 'vencido' ? 'ring-rose-300' : est === 'porVencer' ? 'ring-amber-300' : 'ring-slate-200/80'}`}>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-black text-slate-900 truncate">{s.nombre}</p>
                    {s.esencial && <span className="text-[9px] font-black px-1.5 py-px rounded-full bg-slate-900 text-white">ESENCIAL</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">{s.uso}</p>
                </div>
                <span className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full ring-1 ${ESTADOS[est].clase}`}>{ESTADOS[est].txt}</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                <p className="bg-slate-50 rounded-lg px-2 py-1.5"><span className="block text-slate-400 font-bold">Plan</span><span className="font-extrabold text-slate-700">{s.plan || '—'}</span>{costoTxt(s) && <span className="block text-slate-500">{costoTxt(s)}</span>}</p>
                <p className="bg-slate-50 rounded-lg px-2 py-1.5"><span className="block text-slate-400 font-bold">Vence</span>
                  <span className={`font-extrabold ${est === 'vencido' ? 'text-rose-700' : est === 'porVencer' ? 'text-amber-700' : 'text-slate-700'}`}>{s.vence ? fecha(s.vence) : 'Sin anotar'}</span>
                  {d !== null && <span className="block text-slate-500">{d < 0 ? `Hace ${-d} día${d === -1 ? '' : 's'}` : d === 0 ? 'Hoy' : `En ${d} día${d === 1 ? '' : 's'}`}</span>}
                </p>
              </div>
              {s.creditos ? <p className="mt-1.5 text-[11px] text-slate-600"><b>Créditos:</b> {s.creditos}</p> : null}
              {enVivo && (
                <p className={`mt-1.5 text-[11px] flex items-start gap-1 ${enVivo.ok === true ? 'text-emerald-700' : enVivo.ok === false ? 'text-rose-700' : 'text-slate-500'}`}>
                  {enVivo.ok === true ? <CheckCircle2 size={13} className="shrink-0 mt-px" /> : enVivo.ok === false ? <XCircle size={13} className="shrink-0 mt-px" /> : <CircleDashed size={13} className="shrink-0 mt-px" />} {enVivo.detalle}
                </p>
              )}
              {s.nota && <p className="mt-1.5 text-[11px] text-slate-500 italic">{s.nota}</p>}
              <div className="mt-2.5 flex gap-1.5">
                {s.enlace && <a href={s.enlace} target="_blank" rel="noopener noreferrer" className="vk-presion flex-1 h-9 rounded-xl bg-slate-900 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"><ExternalLink size={13} /> Abrir panel</a>}
                {s.ciclo !== 'gratis' && <button type="button" onClick={() => setPagar(s)} className="vk-presion flex-1 h-9 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"><Wallet size={13} /> Registrar pago</button>}
                <button type="button" onClick={() => setEditar(s)} aria-label={`Editar ${s.nombre}`} className="vk-presion w-9 h-9 rounded-xl bg-slate-100 text-slate-600 inline-flex items-center justify-center cursor-pointer"><Pencil size={14} /></button>
              </div>
            </article>
          );
        })}
      </div>
      {vivo && <p className="text-[11px] text-slate-400">Revisado {new Date(vivo.revisadoEn).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}. El saldo exacto de créditos y el cupo de correos solo se ven en el panel de cada proveedor.</p>}

      {editar && <ModalServicio servicio={editar} onCerrar={() => setEditar(null)} onAviso={onAviso} />}
      {pagar && config && (
        <ModalMovimiento tipo="gasto" jarrones={config.jarrones} inicial={{ concepto: `${pagar.nombre}${pagar.plan ? ` · ${pagar.plan}` : ''}`, jarron: config.jarrones.find((j) => j.id === 'operacion')?.id || config.jarrones[0].id, servicioId: pagar.id }}
          onAviso={onAviso}
          onCerrar={async (guardado) => {
            const s = pagar;
            setPagar(null);
            if (guardado && ['mensual', 'anual'].includes(s.ciclo)) {
              const vence = siguienteVence(s);
              await guardarServicio(s.id, { vence, ultimoPago: hoyIso() }).catch(() => {});
              onAviso(`Pago registrado · ahora vence el ${fecha(vence)}`);
            } else if (guardado) {
              await guardarServicio(s.id, { ultimoPago: hoyIso() }).catch(() => {});
            }
          }} />
      )}
    </div>
  );
}

function ModalServicio({ servicio, onCerrar, onAviso }) {
  const nuevo = !servicio.id;
  const [f, setF] = useState({ nombre: '', uso: '', plan: '', ciclo: 'mensual', moneda: 'USD', costo: 0, vence: '', creditos: '', enlace: '', nota: '', ...servicio });
  const [guardando, setGuardando] = useState(false);
  const cambiar = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const guardar = async () => {
    if (!f.nombre.trim()) return;
    setGuardando(true);
    const { id, creadoEn, actualizadoEn, ...datos } = f; // eslint-disable-line no-unused-vars
    try {
      await guardarServicio(nuevo ? null : servicio.id, { ...datos, nombre: f.nombre.trim().slice(0, 60), costo: Number(String(f.costo).replace(',', '.')) || 0, enlace: /^https:\/\//.test(f.enlace.trim()) ? f.enlace.trim() : '' });
      onAviso(nuevo ? 'Servicio agregado' : 'Servicio guardado'); onCerrar();
    } catch (e) { onAviso(`No se pudo guardar (${e?.code || 'error'})`); setGuardando(false); }
  };
  return (
    <Modal titulo={nuevo ? 'Nuevo servicio' : servicio.nombre} onCerrar={onCerrar}
      pie={(
        <div className="flex gap-2">
          {!nuevo && <Boton variante="peligro" onClick={async () => { if (window.confirm(`¿Quitar ${servicio.nombre} de la lista?`)) { await borrarServicio(servicio.id); onAviso('Servicio quitado'); onCerrar(); } }}><Trash2 size={15} /></Boton>}
          <Boton className="flex-1" disabled={!f.nombre.trim() || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <CalendarClock size={16} />} Guardar</Boton>
        </div>
      )}>
      <div className="space-y-3">
        <Campo etiqueta="Nombre"><input value={f.nombre} onChange={cambiar('nombre')} className={claseInput} /></Campo>
        <Campo etiqueta="Para qué se usa"><input value={f.uso} onChange={cambiar('uso')} className={claseInput} /></Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="Plan"><input value={f.plan} onChange={cambiar('plan')} placeholder="Ej: Blaze" className={claseInput} /></Campo>
          <Campo etiqueta="Pago"><select value={f.ciclo} onChange={cambiar('ciclo')} className={claseInput}>{CICLOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Campo etiqueta="Costo"><input inputMode="decimal" value={f.costo} onChange={cambiar('costo')} className={claseInput} /></Campo>
          <Campo etiqueta="Moneda"><select value={f.moneda} onChange={cambiar('moneda')} className={claseInput}><option value="USD">US$</option><option value="COP">COP</option></select></Campo>
        </div>
        <Campo etiqueta="Fecha de vencimiento o renovación" ayuda="Te avisamos 15 días antes."><input type="date" value={f.vence} onChange={cambiar('vence')} className={claseInput} /></Campo>
        <Campo etiqueta="Créditos o cupo (opcional)"><input value={f.creditos} onChange={cambiar('creditos')} placeholder="Ej: quedan US$12 · 140 de 200 correos" className={claseInput} /></Campo>
        <Campo etiqueta="Enlace del panel de pago"><input value={f.enlace} onChange={cambiar('enlace')} placeholder="https://…" className={claseInput} /></Campo>
        <Campo etiqueta="Nota"><input value={f.nota} onChange={cambiar('nota')} className={claseInput} /></Campo>
      </div>
    </Modal>
  );
}
