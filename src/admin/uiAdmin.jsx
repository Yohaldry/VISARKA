import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../components/firebase';
import { BadgeCheck, ChevronRight, Loader2, MailCheck, ShieldCheck, ShieldOff } from 'lucide-react';
import { marcarCorreoVerificado } from './visarka/datosVisarka';
import { Boton, Campo, Modal, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { cambiarHabilitacion, haceDias, quincenaAnterior, quincenaDe } from './datosAdmin';
import { isoFecha } from '../barberias/utilBarberia';
import { rangoUltimosDias } from '../components/rankingFacturacion';

export const EstadoCuenta = ({ inhabilitado }) => (
  <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full ${inhabilitado ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-100' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100'}`}>
    {inhabilitado ? <ShieldOff size={12} /> : <ShieldCheck size={12} />} {inhabilitado ? 'Inhabilitado' : 'Habilitado'}
  </span>
);

export const Filtros = ({ opciones, valor, onCambiar, etiqueta }) => (
  <div role="group" aria-label={etiqueta} className="flex gap-1 bg-slate-100 rounded-xl p-1 overflow-x-auto">
    {opciones.map(([id, txt]) => (
      <button key={id} type="button" onClick={() => onCambiar(id)} aria-pressed={valor === id}
        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${valor === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{txt}</button>
    ))}
  </div>
);

// Gráfico de barras horizontales (un solo tono): cada barra muestra su valor escrito.
export function BarrasTop({ filas, vacio = 'Sin datos en este periodo.' }) {
  const max = Math.max(1, ...filas.map((f) => f.valor));
  if (!filas.length || filas.every((f) => !f.valor)) return <p className="text-sm text-slate-500 py-8 text-center">{vacio}</p>;
  return (
    <ol className="space-y-3">
      {filas.map((f, i) => (
        <li key={f.id} className="group" title={f.ayuda}>
          <div className="flex items-center gap-2.5">
            <span className="w-6 text-center text-xs font-black text-slate-400 tabular-nums">{i + 1}</span>
            {f.avatar}
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-extrabold text-slate-900 truncate">{f.nombre}</p>
                <p className="text-sm font-black text-slate-900 tabular-nums shrink-0">{pesos(f.valor)}</p>
              </div>
              <div className="h-3 mt-1 rounded-r-[4px] bg-slate-100 overflow-hidden">
                <div className="h-full rounded-r-[4px] bg-blue-600 group-hover:bg-blue-700 transition-[width] duration-700" style={{ width: `${Math.max(2, (f.valor / max) * 100)}%` }} />
              </div>
              {f.detalle && <p className="text-[11px] text-slate-500 mt-0.5">{f.detalle}</p>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

// Columnas por día de una quincena, con tooltip nativo en cada barra.
export function BarrasDias({ dias }) {
  const max = Math.max(1, ...dias.map((d) => d.valor));
  const [activo, setActivo] = useState(null);
  const sel = activo != null ? dias.find((d) => d.dia === activo) : null;
  return (
    <div>
      <p className="text-xs text-slate-500 h-4">{sel ? <>Día {sel.dia}: <b className="text-slate-900">{pesos(sel.valor)}</b></> : 'Toca una barra para ver el día'}</p>
      <div className="flex items-end gap-[2px] h-28 mt-2" role="img" aria-label="Facturación por día de la quincena">
        {dias.map((d) => (
          <button key={d.dia} type="button" onMouseEnter={() => setActivo(d.dia)} onFocus={() => setActivo(d.dia)} onClick={() => setActivo(d.dia)} title={`Día ${d.dia}: ${pesos(d.valor)}`}
            className="flex-1 h-full flex items-end cursor-pointer" aria-label={`Día ${d.dia}: ${pesos(d.valor)}`}>
            <span className={`w-full rounded-t-[4px] ${d.valor ? (activo === d.dia ? 'bg-blue-800' : 'bg-blue-600') : 'bg-slate-200'}`} style={{ height: d.valor ? `${Math.max(6, (d.valor / max) * 100)}%` : '3px' }} />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-slate-400 mt-1 tabular-nums"><span>{dias[0]?.dia}</span><span>{dias[dias.length - 1]?.dia}</span></div>
    </div>
  );
}

// Confirmación para habilitar o inhabilitar una cuenta (con motivo opcional).
export function ModalHabilitacion({ coleccion, item, nombre, onCerrar, onAviso }) {
  const inhabilitar = !item.inhabilitado;
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const confirmar = async () => {
    setEnviando(true);
    try {
      await cambiarHabilitacion(coleccion, item.id, inhabilitar, motivo);
      onAviso(inhabilitar ? `${nombre} quedó inhabilitado` : `${nombre} quedó habilitado`);
      onCerrar();
    } catch (e) { console.error(e); onAviso('No se pudo cambiar el estado. Revisa los permisos.'); setEnviando(false); }
  };
  return (
    <Modal titulo={inhabilitar ? 'Inhabilitar cuenta' : 'Habilitar cuenta'} subtitulo={nombre} onCerrar={onCerrar}
      pie={<Boton variante={inhabilitar ? 'peligro' : 'exito'} onClick={confirmar} disabled={enviando} className="w-full py-3">{enviando ? <Loader2 size={16} className="animate-spin" /> : inhabilitar ? <ShieldOff size={16} /> : <ShieldCheck size={16} />} {inhabilitar ? 'Inhabilitar' : 'Habilitar'}</Boton>}>
      {inhabilitar ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">No podrá entrar a su panel, desaparece de la página principal y de las listas de los clientes, y deja de recibir domicilios. Puedes habilitarlo de nuevo cuando quieras.</p>
          <Campo etiqueta="Motivo (lo verá en su panel)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Ej. Pago pendiente de la quincena" className={claseInput} /></Campo>
        </div>
      ) : <p className="text-sm text-slate-600">Recupera el acceso a su panel y vuelve a aparecer para los clientes.</p>}
    </Modal>
  );
}

// ───────── Periodos y listas compactas ─────────
export const PERIODOS_LISTA = [['ultimos30', 'Últimos 30 días'], ['quincena', 'Esta quincena'], ['anterior', 'Quincena pasada'], ['mes', 'Este mes']];
export function rangoAdmin(periodo) {
  const hoy = new Date();
  if (periodo === 'ultimos30') return rangoUltimosDias(30, hoy);
  if (periodo === 'previos30') { const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 30); return rangoUltimosDias(30, h); }
  if (periodo === 'quincena') { const q = quincenaDe(); return [q.desde, q.hasta]; }
  if (periodo === 'anterior') { const q = quincenaAnterior(quincenaDe()); return [q.desde, q.hasta]; }
  if (periodo === 'mes') return [isoFecha(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), isoFecha(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0))];
  return [`${hoy.getFullYear()}-01-01`, `${hoy.getFullYear()}-12-31`];
}

// Grupos de la lista: facturando, con movimiento reciente, sin movimiento en 5 días e inhabilitadas.
const GRUPOS = ['Facturando en el periodo', 'Con movimiento reciente, sin facturar', 'Sin movimiento en los últimos 5 días', 'Inhabilitadas o en pausa'];
const grupoDe = (x) => (x.item.inhabilitado ? 3 : x.bruto > 0 ? 0 : x.dias < 5 ? 1 : 2);
export const ordenarPorMovimiento = (filas, nombre) => [...filas].sort((a, b) => grupoDe(a) - grupoDe(b) || b.bruto - a.bruto || a.dias - b.dias || nombre(a).localeCompare(nombre(b)));

// Fila compacta de un profesional o un establecimiento (pensada para el teléfono).
export function FilaCuenta({ fila, anterior, avatar, nombre, sub, etiquetas = [], onAbrir }) {
  const g = grupoDe(fila);
  const titulo = !anterior || grupoDe(anterior) !== g;
  const { item } = fila;
  return (
    <>
      {titulo && <li className="px-3 py-1.5 bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">{GRUPOS[g]}</li>}
      <li>
        <button type="button" onClick={onAbrir} className={`w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer hover:bg-slate-50 ${g >= 2 ? 'opacity-70' : ''}`}>
          {avatar}
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1 min-w-0">
              <span className="text-[13.5px] font-extrabold text-slate-900 truncate">{nombre}</span>
              {etiquetas.filter(Boolean).map(([t, c]) => <span key={t} className={`shrink-0 text-[9px] font-black px-1.5 py-px rounded-full ${c}`}>{t}</span>)}
              {item.inhabilitado && <span className={`shrink-0 text-[9px] font-black px-1.5 py-px rounded-full ${item.inhabilitadoPorInactividad ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700'}`}>{item.inhabilitadoPorInactividad ? 'En pausa' : 'Inhabilitado'}</span>}
            </span>
            <span className="block text-[11px] text-slate-500 truncate">{[sub, haceDias(fila.dias)].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="text-right shrink-0">
            <span className={`block text-[13px] font-black tabular-nums ${fila.bruto ? 'text-slate-900' : 'text-slate-300'}`}>{fila.bruto ? pesos(fila.bruto) : '$0'}</span>
            <span className="block text-[10px] text-slate-500 tabular-nums">{fila.servicios} serv.</span>
          </span>
          <ChevronRight size={15} className="text-slate-300 shrink-0" />
        </button>
      </li>
    </>
  );
}

// Interruptor «Cuenta verificada»: solo el admin puede ponerlo o quitarlo.
export function InterruptorVerificado({ coleccion, item, onAviso }) {
  const [guardando, setGuardando] = useState(false);
  const activo = Boolean(item?.verificado);
  const cambiar = async () => {
    setGuardando(true);
    try {
      await updateDoc(doc(db, coleccion, item.id), { verificado: !activo, verificadoEn: !activo ? new Date().toISOString() : null });
      onAviso?.(!activo ? 'Cuenta verificada ✓' : 'Se quitó la verificación');
    } catch (e) {
      console.error(e);
      onAviso?.('No se pudo cambiar la verificación');
    }
    setGuardando(false);
  };
  return (
    <button type="button" role="switch" aria-checked={activo} onClick={cambiar} disabled={guardando}
      className={`vk-presion w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left ring-1 transition cursor-pointer disabled:opacity-60 ${activo ? 'bg-gradient-to-r from-sky-50 to-blue-50 ring-sky-200' : 'bg-white ring-slate-200'}`}>
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${activo ? 'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-500/30' : 'bg-slate-100 text-slate-400'}`}><BadgeCheck size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-black text-slate-900">Cuenta verificada</span>
        <span className="block text-[11px] text-slate-500">{activo ? 'Muestra el check azul en su perfil y en las búsquedas.' : 'Actívalo para mostrar el check azul de VISARKA.'}</span>
      </span>
      <span className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${activo ? 'bg-blue-600' : 'bg-slate-300'}`}>
        {guardando ? <Loader2 size={14} className="absolute inset-0 m-auto animate-spin text-white" /> : <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${activo ? 'left-[22px]' : 'left-0.5'}`} />}
      </span>
    </button>
  );
}

// Dar por verificado el correo de la cuenta, aunque la persona no haya abierto el enlace.
export function BotonCorreoVerificado({ tipo, item, onAviso }) {
  const [guardando, setGuardando] = useState(false);
  const [hecho, setHecho] = useState(Boolean(item?.correoVerificado));
  const marcar = async () => {
    setGuardando(true);
    try { await marcarCorreoVerificado(tipo, item.id); setHecho(true); onAviso?.('Correo marcado como verificado ✓'); } catch (e) { onAviso?.(e.message || 'No se pudo marcar el correo'); }
    setGuardando(false);
  };
  return (
    <div className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1 ${hecho ? 'bg-emerald-50 ring-emerald-200' : 'bg-white ring-slate-200'}`}>
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${hecho ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`}><MailCheck size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-black text-slate-900">Correo verificado</span>
        <span className="block text-[11px] text-slate-500">{hecho ? 'Marcado por el administrador.' : 'Quítale el aviso de verificar correo aunque no haya abierto el enlace.'}</span>
      </span>
      {hecho ? <span className="text-[11px] font-black text-emerald-700 shrink-0">Listo</span> : (
        <button type="button" onClick={marcar} disabled={guardando} className="vk-presion shrink-0 h-9 px-3 rounded-xl bg-slate-900 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
          {guardando ? <Loader2 size={14} className="animate-spin" /> : <MailCheck size={14} />} Marcar
        </button>
      )}
    </div>
  );
}
