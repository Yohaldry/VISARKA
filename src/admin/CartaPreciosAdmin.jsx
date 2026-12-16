import React, { useMemo, useState } from 'react';
import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { BookOpen, Search, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { db } from '../components/firebase';
import { Boton, Modal, claseInput } from '../barberias/ui';
import { pesos } from '../barberias/utilBarberia';
import { GRUPOS_SERVICIO, SERVICIOS_CARTA, docServicioInterno, normalizarServicio } from '../components/cartaPrecios';
import { nombreDe } from './datosAdmin';

// Reemplaza los servicios internos de un barbero por los de la carta. Los servicios externos
// (los que ven los clientes al reservar) no se tocan.
async function cargarCartaABarbero(barberoId) {
  const snap = await getDocs(query(collection(db, 'servicios'), where('barberoId', '==', barberoId)));
  const borrar = snap.docs.filter((d) => String(d.data().duracion || '').toLowerCase().trim() === 'interno');
  const ops = [
    ...borrar.map((d) => (b) => b.delete(d.ref)),
    ...SERVICIOS_CARTA.map((s) => (b) => b.set(doc(collection(db, 'servicios')), docServicioInterno(barberoId, s))),
  ];
  for (let i = 0; i < ops.length; i += 400) {
    const lote = writeBatch(db);
    ops.slice(i, i + 400).forEach((op) => op(lote));
    await lote.commit();
  }
  return { borrados: borrar.length, creados: SERVICIOS_CARTA.length };
}

const PALABRA = 'CARGAR';

export default function CartaPreciosAdmin({ profesionales, onCerrar, onAviso }) {
  const [buscar, setBuscar] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [estado, setEstado] = useState(null); // { hechos, total, errores: [], borrados }
  const corriendo = estado && estado.hechos < estado.total;
  const terminado = estado && estado.hechos >= estado.total;

  const lista = useMemo(() => {
    const t = normalizarServicio(buscar);
    return SERVICIOS_CARTA.filter((s) => !t || normalizarServicio(s.nombre).includes(t));
  }, [buscar]);

  const cargar = async () => {
    const barberos = profesionales.filter((p) => p.id);
    setEstado({ hechos: 0, total: barberos.length, errores: [], borrados: 0 });
    let borrados = 0;
    const errores = [];
    for (let i = 0; i < barberos.length; i += 1) {
      const p = barberos[i];
      try {
        const r = await cargarCartaABarbero(p.id);
        borrados += r.borrados;
      } catch (e) {
        console.error('Carta de precios', p.id, e);
        errores.push(nombreDe(p));
      }
      setEstado({ hechos: i + 1, total: barberos.length, errores: [...errores], borrados });
    }
    onAviso?.(errores.length ? `Carta cargada con ${errores.length} error(es)` : `Carta cargada a ${barberos.length} profesionales`);
  };

  return (
    <Modal titulo="Carta de precios" subtitulo={`${SERVICIOS_CARTA.length} servicios internos en ${GRUPOS_SERVICIO.length} grupos`} onCerrar={corriendo ? () => {} : onCerrar} ancho="sm:max-w-2xl"
      pie={terminado ? (
        <Boton className="w-full" onClick={onCerrar}>Listo</Boton>
      ) : (
        <div className="space-y-2.5">
          <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-3 text-xs text-amber-900 flex gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <p>Se <b>eliminan todos los servicios internos</b> de los <b>{profesionales.length} profesionales</b> registrados y se crean los de esta carta. Los servicios externos y los registros de Finanzas no se tocan. No se puede deshacer.</p>
          </div>
          <label className="block text-xs font-bold text-slate-600">Escribe <b>{PALABRA}</b> para confirmar
            <input value={confirmacion} onChange={(e) => setConfirmacion(e.target.value.toUpperCase())} disabled={!!corriendo} className={`${claseInput} mt-1`} placeholder={PALABRA} aria-label="Confirmación" />
          </label>
          <Boton variante="exito" className="w-full" disabled={confirmacion !== PALABRA || !!corriendo || !profesionales.length} onClick={cargar}>
            {corriendo ? <><Loader2 size={16} className="animate-spin" /> Cargando {estado.hechos} de {estado.total}…</> : <><BookOpen size={16} /> Cargar carta a todos los profesionales</>}
          </Boton>
        </div>
      )}>
      {estado && (
        <div className={`mb-3 rounded-2xl p-3 text-sm ${terminado && !estado.errores.length ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-50 text-slate-700'}`}>
          <div className="flex items-center gap-2 font-bold">
            {terminado ? <CheckCircle2 size={17} /> : <Loader2 size={17} className="animate-spin" />}
            {estado.hechos} de {estado.total} profesionales · {estado.borrados} servicios internos anteriores eliminados
          </div>
          <div className="h-1.5 bg-white rounded-full mt-2 overflow-hidden"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${estado.total ? (estado.hechos / estado.total) * 100 : 0}%` }} /></div>
          {estado.errores.length > 0 && <p className="text-xs text-rose-700 mt-2">No se pudo cargar a: {estado.errores.join(', ')}. Puedes volver a intentarlo.</p>}
        </div>
      )}
      <label className="relative block mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar en la carta" className={`${claseInput} pl-9`} aria-label="Buscar en la carta" />
      </label>
      <div className="space-y-4">
        {GRUPOS_SERVICIO.map((g) => {
          const items = lista.filter((s) => s.grupo === g.id);
          if (!items.length) return null;
          return (
            <section key={g.id}>
              <h3 className="text-[11px] font-black uppercase tracking-wider mb-1.5 flex items-center gap-1.5" style={{ color: g.color }}><span className="w-2.5 h-2.5 rounded-full" style={{ background: g.color }} /> {g.nombre} · {items.length}</h3>
              <ul className="rounded-2xl ring-1 ring-slate-200 divide-y divide-slate-100 overflow-hidden">
                {items.map((s) => (
                  <li key={s.nombre} className="flex items-center justify-between gap-3 px-3 py-2 text-sm" style={{ borderLeft: `4px solid ${g.color}` }}>
                    <span className="font-semibold text-slate-800">{s.nombre}</span>
                    <span className="font-extrabold tabular-nums text-slate-900 shrink-0">{s.precio ? pesos(s.precio) : 'Gratis'}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!lista.length && <p className="text-sm text-slate-500 text-center py-6">Ningún servicio coincide con «{buscar}».</p>}
      </div>
    </Modal>
  );
}
