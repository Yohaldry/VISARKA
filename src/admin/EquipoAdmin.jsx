// Equipo VISARKA en el admin: embajadores (código corto de 1 año gratis) y jefes de operación.
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { CalendarDays, Check, Gift, Loader2, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import DiasVisitaAdmin from './DiasVisitaAdmin';
import { db } from '../components/firebase';
import { Boton, Encabezado, Modal, Vacio } from '../barberias/ui';
import { COL_EMBAJADORES, COL_JEFES, nombrarJefe, quitarEmbajador, quitarJefe } from '../equipo/equipoVisarka';
import {
  BuscadorCuentas, IconoTipo, ModalActivarAnio, ModalNuevoEmbajador, TarjetaEmbajador, aCuentas, contarPorEmbajador,
} from '../equipo/GestionEmbajadores';

function useColeccion(nombre) {
  const [lista, setLista] = useState(null);
  useEffect(() => onSnapshot(collection(db, nombre), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([])), [nombre]);
  return lista;
}

export default function EquipoAdmin({ datos, onAviso }) {
  const [pestana, setPestana] = useState('embajadores');
  const embajadores = useColeccion(COL_EMBAJADORES);
  const jefes = useColeccion(COL_JEFES);
  const [nombrar, setNombrar] = useState(null); // 'embajador' | 'jefe'
  const [quitar, setQuitar] = useState(null);

  // Todas las cuentas que se pueden nombrar (profesionales y establecimientos).
  const cuentas = useMemo(() => aCuentas(datos.profesionales || [], datos.establecimientos || []), [datos.profesionales, datos.establecimientos]);
  const { registrados, activados } = useMemo(() => contarPorEmbajador(cuentas), [cuentas]);
  const [anio, setAnio] = useState(false);

  const lista = pestana === 'embajadores' ? embajadores : jefes;

  return (
    <div className="space-y-4">
      <Encabezado titulo="Equipo VISARKA" texto="Los embajadores tienen un código corto que activa 1 año gratis. Los jefes de operación ven la Oficina Socios, crean embajadores y activan años gratis." >
        <Boton variante="suave" onClick={() => setAnio(true)}><Gift size={16} /> Activar año gratis</Boton>
        {pestana !== 'visitas' && <Boton onClick={() => setNombrar(pestana === 'embajadores' ? 'embajador' : 'jefe')}><UserPlus size={16} /> {pestana === 'embajadores' ? 'Nuevo embajador' : 'Nuevo jefe'}</Boton>}
      </Encabezado>

      <div className="inline-flex flex-wrap bg-slate-100 rounded-2xl p-1">
        {[['embajadores', 'Embajadores', Gift, embajadores], ['jefes', 'Jefes de operación', ShieldCheck, jefes], ['visitas', 'Días de visita', CalendarDays, null]].map(([id, t, I, l]) => (
          <button key={id} type="button" onClick={() => setPestana(id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-extrabold flex items-center gap-1.5 cursor-pointer transition ${pestana === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
            <I size={15} /> {t} <span className="text-[11px] text-slate-400">{l ? l.length : ''}</span>
          </button>
        ))}
      </div>

      {pestana === 'visitas' ? (
        <DiasVisitaAdmin onAviso={onAviso} />
      ) : lista === null ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-blue-600" /></div>
      ) : lista.length === 0 ? (
        <Vacio Icono={pestana === 'embajadores' ? Gift : ShieldCheck} titulo={pestana === 'embajadores' ? 'Aún no hay embajadores' : 'Aún no hay jefes de operación'}
          texto={pestana === 'embajadores' ? 'Cada embajador recibe un código corto: quien se registre con él obtiene 1 año gratis.' : 'El jefe de operaciones ve la Oficina Socios y el ranking completo, crea embajadores y activa años gratis.'}
          accion={<Boton onClick={() => setNombrar(pestana === 'embajadores' ? 'embajador' : 'jefe')}><UserPlus size={16} /> Nombrar</Boton>} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {lista.map((x) => pestana === 'embajadores'
            ? <TarjetaEmbajador key={x.id} e={x} registrados={registrados[x.id] || 0} activados={activados[x.id] || 0} onQuitar={() => setQuitar({ ...x, rol: 'embajador' })} onAviso={onAviso} />
            : <TarjetaJefe key={x.id} j={x} onQuitar={() => setQuitar({ ...x, rol: 'jefe' })} />)}
        </div>
      )}

      {nombrar === 'embajador' && (
        <ModalNuevoEmbajador cuentas={cuentas} yaNombrados={new Set((embajadores || []).map((x) => x.id))} creadoPor="admin" onCerrar={() => setNombrar(null)} onAviso={onAviso} />
      )}
      {nombrar === 'jefe' && (
        <ModalJefe cuentas={cuentas} yaNombrados={new Set((jefes || []).map((x) => x.id))} onCerrar={() => setNombrar(null)} onAviso={onAviso} />
      )}
      {anio && <ModalActivarAnio porUid="admin" cuentas={cuentas} onCerrar={() => setAnio(false)} onAviso={onAviso} />}
      {quitar && (
        <Modal titulo={quitar.rol === 'jefe' ? 'Quitar jefe de operaciones' : 'Quitar embajador'} subtitulo={quitar.nombre} onCerrar={() => setQuitar(null)}
          pie={<div className="flex gap-2"><Boton variante="suave" onClick={() => setQuitar(null)}>Cancelar</Boton>
            <Boton variante="peligro" className="flex-1" onClick={async () => {
              try {
                if (quitar.rol === 'jefe') await quitarJefe(quitar.id); else await quitarEmbajador(quitar.id, quitar.codigo);
                onAviso?.(`${quitar.nombre} ya no es ${quitar.rol === 'jefe' ? 'jefe de operaciones' : 'embajador'}`);
              } catch (e) { console.error(e); onAviso?.('No se pudo quitar. Intenta de nuevo.'); }
              setQuitar(null);
            }}><Trash2 size={15} /> Quitar</Boton></div>}>
          <p className="text-sm text-slate-600">{quitar.rol === 'jefe'
            ? 'Deja de ver la Oficina Socios y los datos completos del ranking.'
            : `El código ${quitar.codigo} deja de funcionar para nuevos registros. Las cuentas que ya tienen su año gratis lo conservan.`}</p>
        </Modal>
      )}
    </div>
  );
}

function TarjetaJefe({ j, onQuitar }) {
  return (
    <article className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm p-4 flex items-center gap-3">
      <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-500/30"><ShieldCheck size={20} /></span>
      <div className="min-w-0 flex-1">
        <p className="font-black text-slate-900 truncate">{j.nombre}</p>
        <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1 capitalize"><IconoTipo tipo={j.tipo} /> {j.tipo} · Oficina Socios</p>
      </div>
      <button type="button" onClick={onQuitar} aria-label="Quitar jefe" className="vk-presion h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
    </article>
  );
}

function ModalJefe({ cuentas, yaNombrados, onCerrar, onAviso }) {
  const [elegida, setElegida] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    if (!elegida) return;
    setGuardando(true);
    try { await nombrarJefe(elegida); onAviso?.(`${elegida.nombre} ahora es jefe de operaciones`); onCerrar(); } catch (e) { console.error(e); onAviso?.('No se pudo guardar. Intenta de nuevo.'); }
    setGuardando(false);
  };
  return (
    <Modal titulo="Nombrar jefe de operaciones" subtitulo="Busca la cuenta de un profesional o establecimiento" onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" onClick={onCerrar}>Cancelar</Boton>
        <Boton className="flex-1 py-3" disabled={!elegida || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Nombrar jefe</Boton></div>}>
      <BuscadorCuentas cuentas={cuentas} excluir={yaNombrados} elegida={elegida} onElegir={setElegida} />
    </Modal>
  );
}
