// Piezas compartidas del Equipo VISARKA (admin, jefes de operación y embajadores):
// buscar cuentas, crear embajadores, tarjeta del embajador y activar el año gratis.
import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import { BadgeCheck, Check, Copy, Gift, Loader2, Search, Store, Scissors, Trash2, UserPlus } from 'lucide-react';
import { db } from '../components/firebase';
import { Boton, Modal, Vacio, claseInput } from '../barberias/ui';
import {
  COL_EMBAJADORES, activarAnioGratis, mensajeErrorAnio, nombrarEmbajador, quitarEmbajador, tieneMasDeUnAnio,
} from './equipoVisarka';

export const nombreProf = (p) => [p.nombre, p.apellido].filter(Boolean).join(' ') || p.email || 'Sin nombre';
export const enlaceCodigo = (codigo, tipo = 'establecimiento') => `https://visarka.com/acceso/${tipo}?modo=registro&codigo=${codigo}`;
const normalizar = (t = '') => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Profesionales y establecimientos como "cuentas" para elegir.
export function aCuentas(profesionales = [], establecimientos = []) {
  return [
    ...profesionales.map((p) => ({ id: p.id, tipo: 'profesional', nombre: nombreProf(p), sub: [p.email || p.correo, p.ciudad].filter(Boolean).join(' · '), foto: p.foto, datos: p })),
    ...establecimientos.map((e) => ({ id: e.id, tipo: 'establecimiento', nombre: e.nombre || e.email || 'Establecimiento', sub: [e.email, e.ciudad].filter(Boolean).join(' · '), foto: e.foto || e.logo, datos: e })),
  ];
}

// Carga las cuentas una sola vez (sin escuchar en vivo, para no gastar lecturas).
export function useCuentasVisarka(activo = true) {
  const [cuentas, setCuentas] = useState(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;
    Promise.all([getDocs(collection(db, 'profesionales')), getDocs(collection(db, 'establecimientos'))])
      .then(([p, e]) => { if (vivo) setCuentas(aCuentas(p.docs.map((d) => ({ id: d.id, ...d.data() })), e.docs.map((d) => ({ id: d.id, ...d.data() })))); })
      .catch((err) => { console.error(err); if (vivo) setCuentas([]); });
    return () => { vivo = false; };
  }, [activo, vuelta]);
  return [cuentas, () => setVuelta((v) => v + 1)];
}

export function useEmbajadores() {
  const [lista, setLista] = useState(null);
  useEffect(() => onSnapshot(collection(db, COL_EMBAJADORES), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setLista([])), []);
  return lista;
}

export function IconoTipo({ tipo }) {
  return tipo === 'establecimiento' ? <Store size={13} /> : <Scissors size={13} />;
}

// Lista para buscar y elegir una cuenta.
export function BuscadorCuentas({ cuentas, excluir = new Set(), elegida, onElegir, etiqueta }) {
  const [busca, setBusca] = useState('');
  const q = normalizar(busca.trim());
  const filtradas = (cuentas || []).filter((c) => !excluir.has(c.id) && (!q || normalizar(`${c.nombre} ${c.sub}`).includes(q))).slice(0, 40);
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nombre, correo o ciudad" className={`${claseInput} pl-9`} aria-label="Buscar cuenta" />
      </div>
      <ul className="max-h-64 overflow-y-auto space-y-1 -mx-1 px-1">
        {cuentas === null && <li className="flex justify-center py-6"><Loader2 className="animate-spin text-blue-600" /></li>}
        {cuentas && filtradas.length === 0 && <li className="text-sm text-slate-500 text-center py-6">Sin cuentas que coincidan.</li>}
        {filtradas.map((c) => {
          const sel = elegida?.id === c.id && elegida?.tipo === c.tipo;
          const extra = etiqueta?.(c);
          return (
            <li key={`${c.tipo}-${c.id}`}>
              <button type="button" onClick={() => onElegir(c)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer transition ${sel ? 'bg-blue-50 ring-2 ring-blue-500' : 'hover:bg-slate-50'}`}>
                <span className="w-9 h-9 rounded-full overflow-hidden bg-vk text-white flex items-center justify-center shrink-0">
                  {c.foto ? <img src={c.foto} alt="" className="w-full h-full object-cover" /> : <IconoTipo tipo={c.tipo} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-slate-900 truncate">{c.nombre}</span>
                  <span className="block text-[11px] font-semibold text-slate-500 truncate"><span className="capitalize">{c.tipo}</span>{c.sub ? ` · ${c.sub}` : ''}</span>
                </span>
                {extra}
                {sel && <Check size={16} className="text-blue-600 shrink-0" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Crear un embajador (admin o jefe de operaciones).
export function ModalNuevoEmbajador({ cuentas, yaNombrados, creadoPor = '', onCerrar, onAviso }) {
  const [elegida, setElegida] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState('');
  const guardar = async () => {
    if (!elegida) return;
    setGuardando(true);
    try {
      const codigo = await nombrarEmbajador({ ...elegida, creadoPor });
      setListo(codigo);
      onAviso?.(`${elegida.nombre} ahora es embajador · ${codigo}`);
    } catch (e) { console.error(e); onAviso?.('No se pudo crear el embajador. Intenta de nuevo.'); }
    setGuardando(false);
  };
  if (listo) {
    return (
      <Modal titulo="¡Embajador creado!" onCerrar={onCerrar} pie={<Boton className="w-full py-3" onClick={onCerrar}>Listo</Boton>}>
        <div className="text-center py-2 space-y-2">
          <span className="w-16 h-16 rounded-full bg-gradient-to-br from-fuchsia-500 to-blue-600 text-white flex items-center justify-center mx-auto vk-pop"><BadgeCheck size={30} /></span>
          <p className="text-sm text-slate-600">Código de <b>{elegida?.nombre}</b></p>
          <p className="font-mono font-black text-3xl tracking-[0.2em] text-slate-900">{listo}</p>
          <p className="text-[12px] text-slate-500">Quien se registre con este código recibe 1 año gratis: plan Total si es establecimiento, VISARKA Pro si es profesional.</p>
        </div>
      </Modal>
    );
  }
  return (
    <Modal titulo="Nuevo embajador" subtitulo="Busca la cuenta de un profesional o establecimiento" onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" onClick={onCerrar}>Cancelar</Boton>
        <Boton className="flex-1 py-3" disabled={!elegida || guardando} onClick={guardar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Crear código</Boton></div>}>
      <BuscadorCuentas cuentas={cuentas} excluir={yaNombrados} elegida={elegida} onElegir={setElegida} />
    </Modal>
  );
}

// Activar 1 año gratis a una cuenta (embajador, jefe o admin).
export function ModalActivarAnio({ porUid, cuentas, onCerrar, onAviso, onActivada }) {
  const [elegida, setElegida] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(null);
  const [error, setError] = useState('');
  const activar = async () => {
    if (!elegida) return;
    setGuardando(true); setError('');
    try {
      await activarAnioGratis({ tipo: elegida.tipo, id: elegida.id, por: porUid });
      setListo(elegida);
      onActivada?.();
      onAviso?.(`${elegida.nombre}: 1 año gratis activo`);
    } catch (e) { console.error(e); setError(mensajeErrorAnio(e)); }
    setGuardando(false);
  };
  if (listo) {
    return (
      <Modal titulo="¡Año gratis activado!" onCerrar={onCerrar} pie={<Boton className="w-full py-3" onClick={onCerrar}>Listo</Boton>}>
        <div className="text-center py-2 space-y-2">
          <span className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 text-white flex items-center justify-center mx-auto vk-pop"><Gift size={30} /></span>
          <p className="font-black text-lg text-slate-900">{listo.nombre}</p>
          <p className="text-sm text-slate-600">{listo.tipo === 'establecimiento' ? 'Plan Total' : 'VISARKA Pro'} gratis por 12 meses, desde hoy.</p>
        </div>
      </Modal>
    );
  }
  return (
    <Modal titulo="Activar 1 año gratis" subtitulo="Plan Total al establecimiento o VISARKA Pro al profesional" onCerrar={onCerrar}
      pie={<div className="flex gap-2"><Boton variante="suave" onClick={onCerrar}>Cancelar</Boton>
        <Boton className="flex-1 py-3" disabled={!elegida || guardando} onClick={activar}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />} Activar año gratis</Boton></div>}>
      <div className="space-y-3">
        <BuscadorCuentas cuentas={cuentas} elegida={elegida} onElegir={(c) => { setElegida(c); setError(''); }}
          etiqueta={(c) => (tieneMasDeUnAnio(c.datos) ? <span className="shrink-0 text-[10px] font-black text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">Ya activa</span> : null)} />
        {error && <p className="text-[13px] font-bold text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3 py-2">{error}</p>}
      </div>
    </Modal>
  );
}

export function TarjetaEmbajador({ e, registrados = 0, activados = 0, onQuitar, onAviso }) {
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
          <span className="flex-1 font-mono font-black text-xl tracking-[0.15em] text-slate-900 truncate">{e.codigo}</span>
          <button type="button" onClick={() => copiar(e.codigo, 'codigo')} className="vk-presion h-9 px-2.5 rounded-xl bg-slate-100 text-xs font-extrabold flex items-center gap-1 cursor-pointer">
            {copiado === 'codigo' ? <Check size={14} /> : <Copy size={14} />} Código
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 py-2"><p className="text-lg font-black text-emerald-700">{activados}</p><p className="text-[10px] font-bold text-emerald-700/80">Años gratis activados</p></div>
          <div className="rounded-xl bg-blue-50 py-2"><p className="text-lg font-black text-blue-700">{registrados}</p><p className="text-[10px] font-bold text-blue-700/80">Registrados con el código</p></div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => copiar(enlaceCodigo(e.codigo, 'establecimiento'), 'est')} className="vk-presion flex-1 h-9 rounded-xl ring-1 ring-slate-200 text-[11px] font-extrabold text-slate-700 flex items-center justify-center gap-1 cursor-pointer">
            {copiado === 'est' ? <Check size={13} /> : <Store size={13} />} Link local
          </button>
          <button type="button" onClick={() => copiar(enlaceCodigo(e.codigo, 'profesional'), 'pro')} className="vk-presion flex-1 h-9 rounded-xl ring-1 ring-slate-200 text-[11px] font-extrabold text-slate-700 flex items-center justify-center gap-1 cursor-pointer">
            {copiado === 'pro' ? <Check size={13} /> : <Scissors size={13} />} Link profesional
          </button>
          {onQuitar && <button type="button" onClick={onQuitar} aria-label="Quitar embajador" className="vk-presion h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>}
        </div>
      </div>
    </article>
  );
}

// Conteos por embajador: registrados con su código y años gratis que activó.
export function contarPorEmbajador(cuentas = []) {
  const registrados = {}; const activados = {};
  cuentas.forEach(({ datos: x }) => {
    if (x.embajadorId) registrados[x.embajadorId] = (registrados[x.embajadorId] || 0) + 1;
    if (x.membresiaCortesia === 'embajador' && x.membresiaActivadaPor) activados[x.membresiaActivadaPor] = (activados[x.membresiaActivadaPor] || 0) + 1;
  });
  return { registrados, activados };
}

// Embajadores para el jefe de operaciones (Oficina Socios): crear, ver y activar años gratis.
export function PanelEmbajadoresJefe({ uid, onAviso }) {
  const embajadores = useEmbajadores();
  const [modal, setModal] = useState(null); // 'nuevo' | 'anio'
  const [quitar, setQuitar] = useState(null);
  const [cuentas, recargar] = useCuentasVisarka(true);
  const { registrados, activados } = useMemo(() => contarPorEmbajador(cuentas || []), [cuentas]);
  const totalAnios = Object.values(activados).reduce((a, b) => a + b, 0);
  return (
    <section className="rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black tracking-[0.2em] text-violet-600 flex items-center gap-1"><Gift size={12} /> EMBAJADORES</p>
          <h3 className="text-lg font-black text-slate-900">Códigos de 1 año gratis</h3>
          <p className="text-[13px] text-slate-500">Crea embajadores y activa el año gratis a cualquier profesional o establecimiento. {totalAnios > 0 && <b className="text-emerald-700">{totalAnios} años activados.</b>}</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Boton variante="suave" className="flex-1 sm:flex-none" onClick={() => setModal('anio')}><Gift size={16} /> Activar año gratis</Boton>
          <Boton className="flex-1 sm:flex-none" onClick={() => setModal('nuevo')}><UserPlus size={16} /> Nuevo embajador</Boton>
        </div>
      </div>
      {embajadores === null ? <div className="flex justify-center py-6"><Loader2 className="animate-spin text-blue-600" /></div>
        : embajadores.length === 0 ? <Vacio Icono={Gift} titulo="Aún no hay embajadores" texto="Cada embajador recibe un código corto: quien se registre con él obtiene 1 año gratis." />
          : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {embajadores.map((e) => <TarjetaEmbajador key={e.id} e={e} registrados={registrados[e.id] || 0} activados={activados[e.id] || 0} onAviso={onAviso} onQuitar={() => setQuitar(e)} />)}
            </div>
          )}
      {modal === 'nuevo' && <ModalNuevoEmbajador cuentas={cuentas} yaNombrados={new Set((embajadores || []).map((x) => x.id))} creadoPor={uid} onCerrar={() => setModal(null)} onAviso={onAviso} />}
      {modal === 'anio' && <ModalActivarAnio porUid={uid} cuentas={cuentas} onCerrar={() => setModal(null)} onAviso={onAviso} onActivada={recargar} />}
      {quitar && (
        <Modal titulo="Quitar embajador" subtitulo={quitar.nombre} onCerrar={() => setQuitar(null)}
          pie={<div className="flex gap-2"><Boton variante="suave" onClick={() => setQuitar(null)}>Cancelar</Boton>
            <Boton variante="peligro" className="flex-1" onClick={async () => {
              try { await quitarEmbajador(quitar.id, quitar.codigo); onAviso?.(`${quitar.nombre} ya no es embajador`); } catch (err) { console.error(err); onAviso?.('No se pudo quitar.'); }
              setQuitar(null);
            }}><Trash2 size={15} /> Quitar</Boton></div>}>
          <p className="text-sm text-slate-600">El código {quitar.codigo} deja de funcionar. Las cuentas que ya tienen su año gratis lo conservan.</p>
        </Modal>
      )}
    </section>
  );
}
