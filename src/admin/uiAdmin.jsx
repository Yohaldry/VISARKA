import React, { useState } from 'react';
import { Loader2, ShieldCheck, ShieldOff } from 'lucide-react';
import { Boton, Campo, Modal, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { cambiarHabilitacion } from './datosAdmin';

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
