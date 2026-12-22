// Piezas del admin para una cuenta: lista de movimientos, ficha rápida y borrado completo.
import React, { useMemo, useState } from 'react';
import { AlertTriangle, Ban, Bike, CalendarCheck2, CalendarX2, CheckCircle2, ChevronRight, Crown, Link2Off, Loader2, LogIn, Mail, MapPin, NotebookPen, Phone, Scissors, Sparkles, Store, Trash2, UserPlus } from 'lucide-react';
import { AvatarBarbero, Boton, Modal, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { fechaRegistro, nombreDe } from './datosAdmin';
import { BotonCorreoVerificado, EstadoCuenta, InterruptorVerificado } from './uiAdmin';
import { InsigniaNivel } from '../components/niveles/Niveles';
import { cuandoFue, movimientosDe } from './movimientosAdmin';
import { eliminarCuentaAdmin } from './visarka/datosVisarka';

const ICONOS = {
  finalizada: [CalendarCheck2, 'bg-emerald-50 text-emerald-600'],
  cancelada: [CalendarX2, 'bg-rose-50 text-rose-600'],
  cita: [CalendarCheck2, 'bg-blue-50 text-blue-600'],
  registro: [NotebookPen, 'bg-violet-50 text-violet-600'],
  membresia: [Crown, 'bg-amber-50 text-amber-600'],
  vinculo: [Link2Off, 'bg-slate-100 text-slate-600'],
  panel: [LogIn, 'bg-sky-50 text-sky-600'],
  'registro-cuenta': [UserPlus, 'bg-slate-100 text-slate-600'],
};

export function ListaMovimientos({ movs, vacio = 'Sin movimientos todavía.' }) {
  if (!movs.length) return <p className="text-sm text-slate-500 py-4 text-center">{vacio}</p>;
  return (
    <ol className="relative space-y-1.5">
      {movs.map((m) => {
        const [Icono, color] = ICONOS[m.clase] || ICONOS.panel;
        return (
          <li key={m.id} className="flex items-start gap-2.5 rounded-xl px-1 py-1.5">
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${color}`}>{m.domicilio ? <Bike size={15} /> : <Icono size={15} />}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-800 leading-tight">{m.titulo}</p>
              {m.detalle && <p className="text-[11px] text-slate-500 truncate">{m.detalle}</p>}
              <p className="text-[10px] font-bold text-slate-400 mt-0.5">{cuandoFue(m.ms)}</p>
            </div>
            {m.monto > 0 && <p className="text-xs font-black text-slate-700 tabular-nums shrink-0">{pesos(m.monto)}</p>}
          </li>
        );
      })}
    </ol>
  );
}

// Ficha rápida de una cuenta (profesional o establecimiento) con sus últimos movimientos.
export function DetalleCuenta({ tipo, item, datos, onCerrar, onAviso, onAbrir }) {
  const [eliminar, setEliminar] = useState(false);
  const actual = (tipo === 'profesional' ? datos.profesionales : datos.establecimientos).find((x) => x.id === item.id) || item;
  const movs = useMemo(() => movimientosDe(tipo, actual, datos, 80), [tipo, actual, datos]);
  const nombre = tipo === 'profesional' ? nombreDe(actual) : actual.nombre || 'Establecimiento';
  const reg = fechaRegistro(actual);
  const est = tipo === 'profesional' ? datos.establecimientos.find((e) => e.id === actual.establecimientoId) : null;
  const filas = [
    [Mail, actual.email || actual.correo],
    [Phone, actual.telefono || actual.whatsapp],
    [MapPin, [actual.ciudad, actual.estado, actual.pais].filter(Boolean).join(', ')],
    tipo === 'profesional' ? [Store, est ? est.nombre : 'Independiente'] : [Scissors, `${datos.profesionales.filter((p) => p.establecimientoId === actual.id).length} profesionales vinculados`],
    [UserPlus, reg ? `Se registró el ${reg.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''],
  ].filter(([, v]) => v);

  if (eliminar) return <ModalEliminarCuenta tipo={tipo} item={actual} onAviso={onAviso} onCerrar={(hecho) => (hecho ? onCerrar() : setEliminar(false))} />;
  return (
    <Modal titulo={nombre} subtitulo={tipo === 'profesional' ? 'Profesional' : actual.duenoId && actual.duenoId !== actual.id ? 'Sucursal' : 'Establecimiento'} onCerrar={onCerrar} ancho="sm:max-w-xl"
      pie={(
        <div className="flex gap-2">
          <Boton variante="peligro" onClick={() => setEliminar(true)} aria-label="Eliminar cuenta"><Trash2 size={15} /> <span className="hidden sm:inline">Eliminar</span></Boton>
          {onAbrir && <Boton className="flex-1" onClick={() => onAbrir(actual)}>{tipo === 'profesional' ? 'Ver ficha completa' : 'Abrir su panel'} <ChevronRight size={16} /></Boton>}
        </div>
      )}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          {tipo === 'profesional' ? <AvatarBarbero b={actual} tam="w-14 h-14 text-lg" /> : (
            <span className="w-14 h-14 rounded-2xl bg-slate-900 text-white overflow-hidden flex items-center justify-center shrink-0">{actual.foto ? <img src={actual.foto} alt="" className="w-full h-full object-cover" /> : <Store size={22} />}</span>
          )}
          <div className="min-w-0 space-y-1">
            <EstadoCuenta inhabilitado={actual.inhabilitado} />
            {actual.inhabilitado && actual.motivoInhabilitado && <p className="text-xs text-rose-700">{actual.motivoInhabilitado}</p>}
            {actual.nivel?.n > 0 && <InsigniaNivel nivel={actual.nivel.n} tam="md" />}
          </div>
        </div>
        <InterruptorVerificado coleccion={tipo === 'profesional' ? 'profesionales' : 'establecimientos'} item={actual} onAviso={onAviso} />
        <BotonCorreoVerificado tipo={tipo} item={actual} onAviso={onAviso} />
        <ul className="grid sm:grid-cols-2 gap-1.5">
          {filas.map(([Icono, v], i) => <li key={i} className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 rounded-xl px-2.5 py-2 min-w-0"><Icono size={13} className="text-slate-400 shrink-0" /><span className="truncate">{v}</span></li>)}
        </ul>
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1"><Sparkles size={12} /> Movimientos de la cuenta</h3>
          <ListaMovimientos movs={movs} />
        </div>
      </div>
    </Modal>
  );
}

// Borrado completo con confirmación escrita. Explica qué se conserva.
export function ModalEliminarCuenta({ tipo, item, onCerrar, onAviso }) {
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const nombre = tipo === 'profesional' ? nombreDe(item) : item.nombre || 'Establecimiento';
  const listo = texto.trim().toUpperCase() === 'ELIMINAR';

  const borrar = async () => {
    if (!listo || estado) return;
    setEstado('borrando'); setError('');
    try {
      const r = await eliminarCuentaAdmin(null, tipo, item.id);
      setResultado(r); setEstado('hecho');
      onAviso(`${nombre} fue eliminado de VISARKA`);
    } catch (e) { setError(e.message); setEstado(''); }
  };

  if (resultado) {
    return (
      <Modal titulo="Cuenta eliminada" onCerrar={() => onCerrar(true)} pie={<Boton className="w-full" onClick={() => onCerrar(true)}>Listo</Boton>}>
        <div className="text-center space-y-3">
          <span className="mx-auto w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center"><CheckCircle2 size={28} /></span>
          <p className="font-black text-slate-900">{nombre} ya no está en VISARKA</p>
          <ul className="text-sm text-slate-600 space-y-1 text-left bg-slate-50 rounded-2xl p-3">
            <li>• {resultado.borrados} registros borrados{resultado.sucursales ? ` (con ${resultado.sucursales} sucursal${resultado.sucursales === 1 ? '' : 'es'})` : ''}.</li>
            {tipo === 'establecimiento' && <li>• {resultado.citasConservadas} servicios finalizados conservados para los números de los profesionales.</li>}
            {tipo === 'establecimiento' && resultado.profesionalesLiberados > 0 && <li>• {resultado.profesionalesLiberados} profesional{resultado.profesionalesLiberados === 1 ? '' : 'es'} quedaron independientes, sin perder nada.</li>}
            <li>• {resultado.acceso === 'borrado' ? 'El acceso se borró: el correo puede registrarse de nuevo.' : resultado.acceso === 'conservado' ? 'El acceso se conservó porque usa otra cuenta de VISARKA (profesional o establecimiento).' : 'No tenía acceso con correo.'}</li>
          </ul>
        </div>
      </Modal>
    );
  }
  return (
    <Modal titulo={`Eliminar a ${nombre}`} subtitulo="Esta acción no se puede deshacer." onCerrar={() => onCerrar(false)}
      pie={<Boton variante="peligro" className="w-full !bg-rose-600 !text-white" disabled={!listo || !!estado} onClick={borrar}>{estado ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Eliminar por completo</Boton>}>
      <div className="space-y-3 text-sm">
        <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-3 text-rose-900">
          <p className="font-extrabold flex items-center gap-1.5"><AlertTriangle size={16} /> Se borra todo lo de esta cuenta</p>
          <p className="text-xs mt-1">{tipo === 'establecimiento'
            ? 'Perfil, sucursales, clientes, existencia, caja, gastos, vacantes, productos y citas sin atender. El correo queda libre para registrarse otra vez.'
            : 'Perfil, servicios, agenda, clientes propios, sus citas y registros propios. El correo queda libre para registrarse otra vez.'}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-emerald-900">
          <p className="font-extrabold flex items-center gap-1.5"><Ban size={15} className="rotate-90" /> Lo que no se toca</p>
          <p className="text-xs mt-1">{tipo === 'establecimiento'
            ? 'Los profesionales vinculados quedan independientes y conservan sus servicios finalizados y sus números.'
            : 'Lo que hizo dentro de un establecimiento se queda: el establecimiento no pierde sus servicios ni sus números.'}</p>
        </div>
        <label className="block">
          <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Escribe ELIMINAR para confirmar</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} autoCapitalize="characters" autoComplete="off" className={claseInput} />
        </label>
        {error && <p role="alert" className="text-xs font-bold text-rose-700">{error}</p>}
      </div>
    </Modal>
  );
}
