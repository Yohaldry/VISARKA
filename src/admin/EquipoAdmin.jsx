// Equipo VISARKA en el admin: embajadores (código de descuento) y jefes de operación.
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { BadgeCheck, Check, Copy, Gift, Loader2, Search, ShieldCheck, Store, Scissors, Trash2, UserPlus } from 'lucide-react';
import { db } from '../components/firebase';
import { Boton, Campo, Encabezado, Modal, Vacio, claseInput } from '../barberias/ui';
import { normalizar } from './datosAdmin';
import {
  COL_EMBAJADORES, COL_JEFES, DESCUENTO_EMBAJADOR, nombrarEmbajador, nombrarJefe, quitarEmbajador, quitarJefe,
} from '../equipo/equipoVisarka';

const nombreProf = (p) => [p.nombre, p.apellido].filter(Boolean).join(' ') || p.email || 'Sin nombre';
const enlaceCodigo = (codigo, tipo = 'establecimiento') => `https://visarka.com/acceso/${tipo}?modo=registro&codigo=${codigo}`;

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
  const cuentas = useMemo(() => [
    ...(datos.profesionales || []).map((p) => ({ id: p.id, tipo: 'profesional', nombre: nombreProf(p), sub: [p.ciudad, p.pais].filter(Boolean).join(', '), foto: p.foto })),
    ...(datos.establecimientos || []).map((e) => ({ id: e.id, tipo: 'establecimiento', nombre: e.nombre || e.email || 'Establecimiento', sub: [e.ciudad, e.pais].filter(Boolean).join(', '), foto: e.foto || e.logo })),
  ], [datos.profesionales, datos.establecimientos]);

  // Cuántas cuentas se registraron con el código de cada embajador.
  const registrados = useMemo(() => {
    const m = {};
    [...(datos.profesionales || []), ...(datos.establecimientos || [])].forEach((x) => { if (x.embajadorId) m[x.embajadorId] = (m[x.embajadorId] || 0) + 1; });
    return m;
  }, [datos.profesionales, datos.establecimientos]);

  const lista = pestana === 'embajadores' ? embajadores : jefes;

  return (
    <div className="space-y-4">
      <Encabezado titulo="Equipo VISARKA" texto="Nombra embajadores con su código de descuento y delega jefes de operación con acceso a la Oficina Socios." >
        <Boton onClick={() => setNombrar(pestana === 'embajadores' ? 'embajador' : 'jefe')}><UserPlus size={16} /> {pestana === 'embajadores' ? 'Nuevo embajador' : 'Nuevo jefe'}</Boton>
      </Encabezado>

      <div className="inline-flex bg-slate-100 rounded-2xl p-1">
        {[['embajadores', 'Embajadores', Gift, embajadores], ['jefes', 'Jefes de operación', ShieldCheck, jefes]].map(([id, t, I, l]) => (
          <button key={id} type="button" onClick={() => setPestana(id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-extrabold flex items-center gap-1.5 cursor-pointer transition ${pestana === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
            <I size={15} /> {t} <span className="text-[11px] text-slate-400">{l ? l.length : ''}</span>
          </button>
        ))}
      </div>

      {lista === null ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-blue-600" /></div>
      ) : lista.length === 0 ? (
        <Vacio Icono={pestana === 'embajadores' ? Gift : ShieldCheck} titulo={pestana === 'embajadores' ? 'Aún no hay embajadores' : 'Aún no hay jefes de operación'}
          texto={pestana === 'embajadores' ? 'Cada embajador recibe un código que da descuento en la primera membresía de quien se registre con él.' : 'El jefe de operaciones ve la Oficina Socios y todos los datos del ranking.'}
          accion={<Boton onClick={() => setNombrar(pestana === 'embajadores' ? 'embajador' : 'jefe')}><UserPlus size={16} /> Nombrar</Boton>} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {lista.map((x) => pestana === 'embajadores'
            ? <TarjetaEmbajador key={x.id} e={x} registrados={registrados[x.id] || 0} onQuitar={() => setQuitar({ ...x, rol: 'embajador' })} onAviso={onAviso} />
            : <TarjetaJefe key={x.id} j={x} onQuitar={() => setQuitar({ ...x, rol: 'jefe' })} />)}
        </div>
      )}

      {nombrar && (
        <ModalNombrar rol={nombrar} cuentas={cuentas} yaNombrados={new Set(((nombrar === 'embajador' ? embajadores : jefes) || []).map((x) => x.id))}
          onCerrar={() => setNombrar(null)} onAviso={onAviso} />
      )}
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
            : `El código ${quitar.codigo} deja de funcionar para nuevos registros. Las cuentas que ya lo usaron conservan su descuento.`}</p>
        </Modal>
      )}
    </div>
  );
}

function IconoTipo({ tipo }) {
  return tipo === 'establecimiento' ? <Store size={13} /> : <Scissors size={13} />;
}

function TarjetaEmbajador({ e, registrados, onQuitar, onAviso }) {
  const [copiado, setCopiado] = useState('');
  const copiar = (texto, cual) => navigator.clipboard?.writeText(texto).then(() => { setCopiado(cual); setTimeout(() => setCopiado(''), 1500); onAviso?.('Copiado'); }).catch(() => {});
  return (
    <article className="relative overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
      <div className="bg-gradient-to-br from-fuchsia-600 via-violet-600 to-blue-600 text-white px-4 py-3">
        <p className="text-[10px] font-black tracking-[0.2em] text-white/70 flex items-center gap-1"><Gift size={11} /> EMBAJADOR</p>
        <p className="font-black text-base truncate">{e.nombre}</p>
        <p className="text-[11px] font-semibold text-white/80 flex items-center gap-1 capitalize"><IconoTipo tipo={e.tipo} /> {e.tipo}</p>
      </div>
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="flex-1 font-mono font-black text-lg tracking-wider text-slate-900 truncate">{e.codigo}</span>
          <button type="button" onClick={() => copiar(e.codigo, 'codigo')} className="vk-presion h-9 px-2.5 rounded-xl bg-slate-100 text-xs font-extrabold flex items-center gap-1 cursor-pointer">
            {copiado === 'codigo' ? <Check size={14} /> : <Copy size={14} />} Código
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 py-2"><p className="text-lg font-black text-emerald-700">{e.descuento}%</p><p className="text-[10px] font-bold text-emerald-700/80">Descuento 1er pago</p></div>
          <div className="rounded-xl bg-blue-50 py-2"><p className="text-lg font-black text-blue-700">{registrados}</p><p className="text-[10px] font-bold text-blue-700/80">Registrados</p></div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => copiar(enlaceCodigo(e.codigo, 'establecimiento'), 'est')} className="vk-presion flex-1 h-9 rounded-xl ring-1 ring-slate-200 text-[11px] font-extrabold text-slate-700 flex items-center justify-center gap-1 cursor-pointer">
            {copiado === 'est' ? <Check size={13} /> : <Store size={13} />} Link local
          </button>
          <button type="button" onClick={() => copiar(enlaceCodigo(e.codigo, 'profesional'), 'pro')} className="vk-presion flex-1 h-9 rounded-xl ring-1 ring-slate-200 text-[11px] font-extrabold text-slate-700 flex items-center justify-center gap-1 cursor-pointer">
            {copiado === 'pro' ? <Check size={13} /> : <Scissors size={13} />} Link profesional
          </button>
          <button type="button" onClick={onQuitar} aria-label="Quitar embajador" className="vk-presion h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
        </div>
      </div>
    </article>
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

function ModalNombrar({ rol, cuentas, yaNombrados, onCerrar, onAviso }) {
  const [busca, setBusca] = useState('');
  const [elegida, setElegida] = useState(null);
  const [descuento, setDescuento] = useState(DESCUENTO_EMBAJADOR);
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState('');
  const q = normalizar(busca);
  const filtradas = cuentas.filter((c) => !yaNombrados.has(c.id) && (!q || normalizar(`${c.nombre} ${c.sub}`).includes(q))).slice(0, 40);

  const guardar = async () => {
    if (!elegida) return;
    setGuardando(true);
    try {
      if (rol === 'jefe') {
        await nombrarJefe(elegida);
        onAviso?.(`${elegida.nombre} ahora es jefe de operaciones`);
        onCerrar();
      } else {
        const codigo = await nombrarEmbajador({ ...elegida, descuento });
        setListo(codigo);
        onAviso?.(`${elegida.nombre} ahora es embajador · ${codigo}`);
      }
    } catch (e) { console.error(e); onAviso?.('No se pudo guardar. Intenta de nuevo.'); }
    setGuardando(false);
  };

  if (listo) {
    return (
      <Modal titulo="¡Embajador creado!" onCerrar={onCerrar} pie={<Boton className="w-full py-3" onClick={onCerrar}>Listo</Boton>}>
        <div className="text-center py-2 space-y-2">
          <span className="w-16 h-16 rounded-full bg-gradient-to-br from-fuchsia-500 to-blue-600 text-white flex items-center justify-center mx-auto vk-pop"><BadgeCheck size={30} /></span>
          <p className="text-sm text-slate-600">Código de <b>{elegida?.nombre}</b></p>
          <p className="font-mono font-black text-2xl tracking-wider text-slate-900">{listo}</p>
          <p className="text-[12px] text-slate-500">{descuento}% de descuento en la primera membresía de quien se registre con él.</p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo={rol === 'jefe' ? 'Nombrar jefe de operaciones' : 'Nombrar embajador'} subtitulo="Busca la cuenta de un profesional o establecimiento" onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" onClick={onCerrar}>Cancelar</Boton>
        <Boton className="flex-1 py-3" disabled={!elegida || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {rol === 'jefe' ? 'Nombrar jefe' : 'Crear código'}</Boton></div>}>
      <div className="space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nombre, ciudad o país" className={`${claseInput} pl-9`} aria-label="Buscar cuenta" />
        </div>
        <ul className="max-h-64 overflow-y-auto space-y-1 -mx-1 px-1">
          {filtradas.length === 0 && <li className="text-sm text-slate-500 text-center py-6">Sin cuentas que coincidan.</li>}
          {filtradas.map((c) => (
            <li key={`${c.tipo}-${c.id}`}>
              <button type="button" onClick={() => setElegida(c)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer transition ${elegida?.id === c.id && elegida?.tipo === c.tipo ? 'bg-blue-50 ring-2 ring-blue-500' : 'hover:bg-slate-50'}`}>
                <span className="w-9 h-9 rounded-full overflow-hidden bg-vk text-white flex items-center justify-center shrink-0">
                  {c.foto ? <img src={c.foto} alt="" className="w-full h-full object-cover" /> : <IconoTipo tipo={c.tipo} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-slate-900 truncate">{c.nombre}</span>
                  <span className="block text-[11px] font-semibold text-slate-500 truncate capitalize">{c.tipo}{c.sub ? ` · ${c.sub}` : ''}</span>
                </span>
                {elegida?.id === c.id && elegida?.tipo === c.tipo && <Check size={16} className="text-blue-600 shrink-0" />}
              </button>
            </li>
          ))}
        </ul>
        {rol === 'embajador' && (
          <Campo etiqueta="Descuento en la primera membresía (%)">
            <input type="number" min="1" max="100" value={descuento} onChange={(e) => setDescuento(e.target.value)} className={claseInput} />
          </Campo>
        )}
      </div>
    </Modal>
  );
}
