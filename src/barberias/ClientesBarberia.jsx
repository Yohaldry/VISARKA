import { Contacto, SoloDueno } from '../equipo/privacidad';
import React, { useMemo, useState } from 'react';
import { Contact, Loader2, Mail, Pencil, Phone, Plus, Search, Trash2, UserPlus, Check, Lock, FileSpreadsheet } from 'lucide-react';
import { exportarExcel, fechaExcel } from '../components/exportarClientes';
import { avisarLimite } from './membresia';
import CampoCelularPais from '../components/ubicacion/CampoCelularPais';
import {
  correoValido, crearCliente, editarCliente, eliminarCliente, nombreCompleto, normTexto, telLocal,
} from './clientesBarberia';
import { estadoDe, fechaDe, fechaLarga, pesos, precioDe } from './utilBarberia';
import { Boton, Campo, Encabezado, Modal, Vacio, claseInput } from './ui';

function ModalCliente({ uid, cliente, clientes, onCerrar, onAviso }) {
  const [f, setF] = useState({
    nombre: cliente?.nombre || '', apellido: cliente?.apellido || '', telefono: cliente?.telefono || '', email: cliente?.email || '', notas: cliente?.notas || '',
  });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const guardar = async () => {
    setError('');
    const tel = telLocal(f.telefono);
    if (!f.nombre.trim() || !f.apellido.trim()) return setError('Escribe el nombre y el apellido.');
    if (tel.length < 10) return setError('El celular debe tener 10 dígitos.');
    if (f.email.trim() && !correoValido(f.email)) return setError('El correo no es válido.');
    const repetido = clientes.find((c) => c.id !== cliente?.id && telLocal(c.telefono) === tel);
    if (repetido) return setError(`Ese celular ya es de ${nombreCompleto(repetido)}.`);
    setGuardando(true);
    try {
      if (cliente) await editarCliente(cliente.id, f); else await crearCliente(uid, f);
      onAviso(cliente ? 'Cliente actualizado' : 'Cliente creado');
      onCerrar();
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar. Revisa tu conexión.');
    } finally { setGuardando(false); }
  };

  return (
    <Modal
      titulo={cliente ? 'Editar cliente' : 'Nuevo cliente'}
      onCerrar={onCerrar}
      pie={(
        <div className="flex gap-2">
          <Boton variante="suave" onClick={onCerrar} className="flex-1">Cancelar</Boton>
          <Boton onClick={guardar} disabled={guardando} className="flex-[2]">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton>
        </div>
      )}
    >
      <div className="space-y-3">
        <SoloDueno mostrar={!cliente}><Campo etiqueta="Celular"><CampoCelularPais valor={f.telefono} onChange={(v) => set('telefono', v)} className={claseInput} /></Campo></SoloDueno>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseInput} /></Campo>
          <Campo etiqueta="Apellido"><input value={f.apellido} onChange={(e) => set('apellido', e.target.value)} className={claseInput} /></Campo>
        </div>
        <SoloDueno mostrar={!cliente}><Campo etiqueta="Correo electrónico"><input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} className={claseInput} /></Campo></SoloDueno>
        <Campo etiqueta="Notas (opcional)"><textarea rows={2} value={f.notas} onChange={(e) => set('notas', e.target.value)} placeholder="Preferencias, alergias…" className={`${claseInput} resize-none`} /></Campo>
        {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

export default function ClientesBarberia({ uid, clientes, citas, onAviso, onNueva, limite = null, establecimiento }) {
  const [buscar, setBuscar] = useState('');
  const [editar, setEditar] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const todos = useMemo(() => clientes || [], [clientes]);
  // Plan Gratis: solo se ven los últimos clientes; el resto queda con candado.
  const lista = useMemo(() => (limite && todos.length > limite
    ? [...todos].sort((a, b) => String(b.creadoEn || '').localeCompare(String(a.creadoEn || ''))).slice(0, limite)
    : todos), [todos, limite]);
  const ocultos = todos.length - lista.length;

  // Visitas y gasto de cada cliente, según las citas de la barbería.
  const historial = useMemo(() => {
    const m = new Map();
    citas.forEach((c) => {
      if (!c.clienteBarberiaId) return;
      const h = m.get(c.clienteBarberiaId) || { visitas: 0, gastado: 0, ultima: '', proxima: '' };
      const est = estadoDe(c);
      const f = fechaDe(c);
      if (est === 'finalizada') { h.visitas += 1; h.gastado += precioDe(c); if (f > h.ultima) h.ultima = f; }
      else if (!['cancelada', 'inasistente'].includes(est) && (!h.proxima || f < h.proxima)) h.proxima = f;
      m.set(c.clienteBarberiaId, h);
    });
    return m;
  }, [citas]);

  const filtrados = useMemo(() => {
    const q = normTexto(buscar);
    const d = buscar.replace(/\D/g, '');
    if (!q) return lista;
    return lista.filter((c) => normTexto(`${nombreCompleto(c)} ${c.email || ''}`).includes(q) || (d && telLocal(c.telefono).includes(d)));
  }, [lista, buscar]);

  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    if (!lista.length) return onAviso('Aún no tienes clientes para exportar.');
    setExportando(true);
    try {
      await exportarExcel({
        nombre: `clientes-${establecimiento?.nombre || 'establecimiento'}`,
        filas: [...lista].sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b))),
        columnas: [
          { titulo: 'Nombre', valor: (c) => c.nombre, ancho: 20 },
          { titulo: 'Apellido', valor: (c) => c.apellido, ancho: 20 },
          { titulo: 'Teléfono', valor: (c) => c.telefono, ancho: 16 },
          { titulo: 'Correo', valor: (c) => c.email, ancho: 28 },
          { titulo: 'Visitas', valor: (c) => historial.get(c.id)?.visitas || 0, tipo: 'numero', ancho: 10 },
          { titulo: 'Total gastado', valor: (c) => historial.get(c.id)?.gastado || 0, tipo: 'numero', ancho: 16 },
          { titulo: 'Última visita', valor: (c) => fechaExcel(historial.get(c.id)?.ultima), ancho: 14 },
          { titulo: 'Próxima cita', valor: (c) => fechaExcel(historial.get(c.id)?.proxima), ancho: 14 },
          { titulo: 'Notas', valor: (c) => c.notas, ancho: 36 },
          { titulo: 'Cliente desde', valor: (c) => fechaExcel(c.creadoEn), ancho: 14 },
        ],
      });
      onAviso(`Exportados ${lista.length} clientes a Excel`);
    } catch (e) { console.error(e); onAviso('No se pudo exportar.'); } finally { setExportando(false); }
  };

  const confirmarBorrado = async () => {
    setBorrando(true);
    try { await eliminarCliente(borrar.id); onAviso('Cliente eliminado'); setBorrar(null); } catch (e) {
      console.error(e); onAviso('No se pudo eliminar.');
    } finally { setBorrando(false); }
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Clientes" texto="Los clientes que agenda tu barbería. Solo tú los ves: tus barberos ven la cita, no el contacto completo.">
        <SoloDueno><button type="button" onClick={exportar} disabled={exportando} className="vk-presion h-11 px-4 rounded-2xl bg-emerald-600 text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-md shadow-emerald-600/20">
          {exportando ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}<span className="hidden sm:inline">Exportar a Excel</span><span className="sm:hidden">Excel</span>
        </button></SoloDueno>
        <Boton onClick={() => setEditar({})}><UserPlus size={16} /> Nuevo cliente</Boton>
      </Encabezado>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, celular o correo" className={`${claseInput} pl-9 bg-white`} />
      </div>
      <p className="text-xs font-bold text-slate-500">{filtrados.length} de {lista.length} {lista.length === 1 ? 'cliente' : 'clientes'}{ocultos > 0 ? ` · ${ocultos} con candado` : ''}</p>
      {ocultos > 0 && (
        <button type="button" data-libre onClick={() => avisarLimite(`Tienes ${todos.length} clientes y el plan Gratis muestra los últimos ${limite}. Con el plan Agenda desbloqueas toda tu cartera.`)}
          className="vk-presion w-full rounded-3xl bg-[#0a1124] text-white p-4 flex items-center gap-3 text-left cursor-pointer">
          <span className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0"><Lock size={20} className="text-cyan-300" /></span>
          <span className="flex-1 min-w-0"><span className="block font-black">+{ocultos} clientes con candado</span><span className="block text-xs text-white/70">Desbloquea toda tu cartera con el plan Agenda</span></span>
          <span className="text-xs font-extrabold bg-white text-slate-900 rounded-xl px-3 py-2 shrink-0">Ver planes</span>
        </button>
      )}

      {clientes === null ? (
        <div className="vk-esqueleto h-40 rounded-3xl" />
      ) : !filtrados.length ? (
        <Vacio Icono={Contact} titulo={lista.length ? 'Sin resultados' : 'Aún no tienes clientes'} texto={lista.length ? 'Prueba con otro nombre o número.' : 'Se crean solos al agendar una cita con un celular nuevo, o agrégalos aquí.'} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtrados.map((c) => {
            const h = historial.get(c.id) || { visitas: 0, gastado: 0 };
            return (
              <div key={c.id} className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-full bg-vk-suave text-blue-700 font-black flex items-center justify-center shrink-0">{nombreCompleto(c).charAt(0).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-slate-900 truncate">{nombreCompleto(c)}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1 truncate"><Phone size={11} /> <Contacto>{c.telefono || '—'}</Contacto></p>
                    <SoloDueno>{c.email && <p className="text-xs text-slate-500 flex items-center gap-1 truncate"><Mail size={11} /> {c.email}</p>}</SoloDueno>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 rounded-xl px-2.5 py-2"><p className="text-slate-500 font-bold">Visitas</p><p className="font-black text-slate-900">{h.visitas}</p></div>
                  <div className="bg-slate-50 rounded-xl px-2.5 py-2"><p className="text-slate-500 font-bold">Gastado</p><p className="font-black text-slate-900">{pesos(h.gastado)}</p></div>
                </div>
                {(h.ultima || h.proxima) && (
                  <p className="text-[11px] text-slate-500 font-semibold">
                    {h.ultima && <>Última visita: {fechaLarga(h.ultima)}</>}{h.ultima && h.proxima && ' · '}{h.proxima && <span className="text-blue-700">Próxima: {fechaLarga(h.proxima)}</span>}
                  </p>
                )}
                {c.notas && <p className="text-xs text-slate-600 bg-amber-50/60 rounded-xl px-2.5 py-1.5">📝 {c.notas}</p>}
                <div className="grid grid-cols-3 gap-1.5">
                  <Boton variante="suave" className="!px-2 text-xs" onClick={() => onNueva({ clienteId: c.id })}><Plus size={14} /> Cita</Boton>
                  <Boton variante="borde" className="!px-2 text-xs" onClick={() => setEditar(c)}><Pencil size={14} /> Editar</Boton>
                  <SoloDueno><Boton variante="peligro" className="!px-2 text-xs" onClick={() => setBorrar(c)}><Trash2 size={14} /> Eliminar</Boton></SoloDueno>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editar && <ModalCliente uid={uid} cliente={editar.id ? editar : null} clientes={lista} onCerrar={() => setEditar(null)} onAviso={onAviso} />}
      {borrar && (
        <Modal titulo="¿Eliminar cliente?" onCerrar={() => setBorrar(null)} pie={(
          <div className="flex gap-2">
            <Boton variante="suave" className="flex-1" onClick={() => setBorrar(null)}>Volver</Boton>
            <Boton variante="oscuro" className="flex-1 !bg-rose-600" disabled={borrando} onClick={confirmarBorrado}>{borrando ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Eliminar</Boton>
          </div>
        )}>
          <p className="text-sm text-slate-600"><strong>{nombreCompleto(borrar)}</strong> sale de tu lista de clientes. Sus citas pasadas siguen en la agenda y en las finanzas con su nombre.</p>
        </Modal>
      )}
    </div>
  );
}
