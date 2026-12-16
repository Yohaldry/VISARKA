import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db as dbAdminMemb } from '../components/firebase';
import { registrarComision, usdTxt } from '../referidos/referidos';
import { Crown, Check, X, Clock3, AlertTriangle, MessageCircle, Store, Receipt, Pause, Search, Scissors, Rocket, Gift } from 'lucide-react';
import { Boton, Encabezado, Vacio, Modal, Campo, claseInput, Kpi } from '../barberias/ui';
import { ChipMembresia } from '../barberias/Membresia';
import {
  PLANES, estadoMembresia, aprobarPago, rechazarPago, activarManual, pausarMembresia, mensajeVencida, fechaLarga, usd,
  estadoBarbero, activarManualBarbero, pausarBarbero, PLAN_PRO, activarPrelanzamiento, CUPO_PRELANZAMIENTO,
} from '../barberias/membresia';
import { normalizar } from './datosAdmin';
import { Filtros } from './uiAdmin';

const pesos = (n) => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
const soloDigitos = (t = '') => String(t).replace(/\D/g, '');
const telefonoWa = (t) => { const d = soloDigitos(t); return d.length === 10 ? `57${d}` : d; };
const FILTROS = [['todas', 'Todas'], ['activas', 'Activas'], ['porVencer', 'Por vencer'], ['prueba', 'En prueba'], ['vencidas', 'Vencidas'], ['sin', 'Plan Gratis']];
const FILTROS_PRO = [['todos', 'Todos'], ['activos', 'Pro activo'], ['vencidos', 'Vencido'], ['sin', 'Gratis']];

// Membresías de las barberías: aprobar pagos, ver vencidas y recordarles el pago.
export default function MembresiasAdmin({ datos, onAviso }) {
  const [vista, setVista] = useState('aprobar');
  const [filtro, setFiltro] = useState('todas');
  const [buscar, setBuscar] = useState('');
  const [foto, setFoto] = useState(null);
  const [rechazo, setRechazo] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [manual, setManual] = useState(null);
  const [cargando, setCargando] = useState('');
  const [filtroPro, setFiltroPro] = useState('todos');
  const barberos = useMemo(() => (datos.profesionales || []).map((b) => ({ b, m: estadoBarbero(b) })), [datos.profesionales]);
  const barPorId = useMemo(() => Object.fromEntries((datos.profesionales || []).map((b) => [b.id, b])), [datos.profesionales]);
  const pagos = useMemo(() => [...(datos.pagosMembresia || [])].sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0)), [datos.pagosMembresia]);
  const porAprobar = pagos.filter((p) => p.estado === 'pendiente').reverse();
  const estPorId = useMemo(() => Object.fromEntries(datos.establecimientos.map((e) => [e.id, e])), [datos.establecimientos]);
  const filas = datos.establecimientos.map((e) => ({ e, m: estadoMembresia(e), pendiente: porAprobar.some((p) => p.establecimientoId === e.id) }));
  const activas = filas.filter((f) => f.m.activa);
  const vencidas = filas.filter((f) => f.m.vencida);
  const porVencer = filas.filter((f) => f.m.porVencer);
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  const ingresosMes = pagos.filter((p) => p.estado === 'aprobado' && (p.revisadoEn?.seconds || 0) * 1000 >= inicioMes.getTime()).reduce((a, p) => a + (p.cop || 0), 0);

  const t = normalizar(buscar.trim());
  const lista = filas
    .filter(({ m }) => filtro === 'todas' || (filtro === 'activas' && m.activa) || (filtro === 'porVencer' && m.porVencer) || (filtro === 'prueba' && m.enPrueba) || (filtro === 'vencidas' && m.vencida) || (filtro === 'sin' && m.gratis && !m.vencida))
    .filter(({ e }) => !t || normalizar([e.nombre, e.email, e.ciudad].join(' ')).includes(t))
    .sort((a, b) => (a.m.vencida === b.m.vencida ? (a.m.vence?.getTime() || Infinity) - (b.m.vence?.getTime() || Infinity) : a.m.vencida ? -1 : 1));

  const aprobar = async (p) => {
    setCargando(p.id);
    try {
      const r = await aprobarPago(p);
      // 10 % para quien lo refirió (no detiene la aprobación si falla).
      const com = await registrarComision(p).catch((e) => { console.warn('Comisión de referido', e?.code || e); return null; });
      onAviso(`Aprobado: ${p.nombre || (p.profesionalId ? 'profesional' : 'establecimiento')} · plan ${PLANES[p.plan]?.nombre || 'Pro'} hasta el ${fechaLarga(r.vence)}${r.referido ? ` · ${r.referido} gana 1 mes por referido` : ''}${com ? ` · ${com.nombre} gana ${usdTxt(com.usd)}` : ''}`);
    } catch (e) {
      console.error(e);
      onAviso(e.message === 'ya-revisado' ? 'Ese pago ya fue revisado' : e.code === 'sin-perfil' ? 'Ese profesional no tiene perfil de profesional' : `No se pudo aprobar el pago (${e.code || e.message || 'error'})`);
    } finally { setCargando(''); }
  };

  return (
    <div className="space-y-4">
      <Encabezado titulo="Membresías" texto="Pagos de establecimientos y profesionales a la llave de VISARKA. Primer pago: 2 meses (3 con la oferta de bienvenida); los siguientes: 1 mes." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi titulo="Por aprobar" valor={porAprobar.length} detalle="Capturas de pago" Icono={Clock3} color="bg-sky-50 text-sky-600" destacado={porAprobar.length > 0} />
        <Kpi titulo="Activas" valor={activas.length} detalle={`${activas.filter((f) => f.m.plan === 'total').length} Total · ${activas.filter((f) => f.m.plan === 'agenda').length} Agenda`} Icono={Crown} color="bg-amber-50 text-amber-600" />
        <Kpi titulo="Vencidas (plan Gratis)" valor={vencidas.length} detalle={`${porVencer.length} por vencer · ${filas.filter((f) => f.m.enPrueba).length} en prueba · ${barberos.filter((x) => x.m.activa).length} profesionales Pro`} Icono={AlertTriangle} color="bg-rose-50 text-rose-600" />
        <Kpi titulo="Ingresos del mes" valor={pesos(ingresosMes)} detalle="Pagos aprobados" Icono={Receipt} color="bg-emerald-50 text-emerald-600" />
      </div>
      <Filtros etiqueta="Vista" opciones={[['aprobar', `Por aprobar (${porAprobar.length})`], ['prelanzamiento', 'Prelanzamiento'], ['barberias', 'Establecimientos'], ['barberos', 'Profesionales Pro'], ['historial', 'Historial']]} valor={vista} onCambiar={setVista} />

      {vista === 'aprobar' && (porAprobar.length === 0 ? <Vacio Icono={Check} titulo="No hay pagos por aprobar" texto="Cuando un establecimiento o un profesional envíe su captura aparecerá aquí." /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {porAprobar.map((p) => {
            const e = (p.profesionalId ? barPorId[p.profesionalId] : estPorId[p.establecimientoId]) || {};
            const m = p.profesionalId ? estadoBarbero(e) : estadoMembresia(e);
            return (
              <article key={p.id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden shadow-sm flex flex-col">
                <button type="button" onClick={() => setFoto(p.foto)} className="block bg-slate-100 cursor-zoom-in"><img src={p.foto} alt={`Pago de ${p.nombre}`} className="w-full h-48 object-cover" /></button>
                <div className="p-4 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="font-extrabold text-slate-900 truncate">{e.nombre || p.nombre || 'Establecimiento'}{p.profesionalId ? ' · profesional' : ''}</p><p className="text-[11px] text-slate-500 truncate">{e.email || '—'}</p></div>
                    <span className={`text-[10px] font-black px-2 py-1 rounded-full ${p.plan === 'total' ? 'bg-slate-900 text-white' : 'bg-blue-50 text-blue-700'}`}>Plan {PLANES[p.plan]?.nombre}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-50 rounded-xl px-2.5 py-1.5"><p className="text-[10px] text-slate-500 font-bold">Valor</p><p className="font-black tabular-nums">{p.cop ? pesos(p.cop) : '—'}</p><p className="text-[10px] text-slate-500">{usd(p.usd)}{p.tasa ? ` · tasa ${pesos(p.tasa)}` : ''}</p></div>
                    <div className="bg-slate-50 rounded-xl px-2.5 py-1.5"><p className="text-[10px] text-slate-500 font-bold">Activa</p><p className="font-black">{(e.membresiaPagos || 0) === 0 ? '2 meses' : '1 mes'}</p><p className="text-[10px] text-slate-500">{m.activa ? `se suma al ${fechaLarga(m.vence)}` : (e.membresiaPagos ? 'renovación' : 'primer pago')}</p></div>
                  </div>
                  <p className="text-[11px] text-slate-500">Enviado {p.creadoEn?.toDate ? `${fechaLarga(p.creadoEn.toDate())} ${p.creadoEn.toDate().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}` : ''}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 mt-auto">
                    <Boton variante="peligro" onClick={() => { setRechazo(p); setMotivo(''); }}><X size={15} /> Rechazar</Boton>
                    <Boton variante="exito" disabled={cargando === p.id} onClick={() => aprobar(p)}><Check size={15} /> Aprobar</Boton>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ))}

      {vista === 'prelanzamiento' && <Prelanzamiento datos={datos} onAviso={onAviso} />}

      {vista === 'barberias' && (
        <>
          <div className="flex flex-col lg:flex-row gap-2">
            <label className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar establecimiento" className={`${claseInput} pl-9`} aria-label="Buscar establecimiento" />
            </label>
            <Filtros etiqueta="Filtrar membresías" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />
          </div>
          {lista.length === 0 ? <Vacio Icono={Store} titulo="No hay establecimientos con ese filtro" /> : (
            <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden divide-y divide-slate-100">
              {lista.map(({ e, m, pendiente }) => {
                const tel = e.whatsapp || e.telefono;
                return (
                  <div key={e.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap"><p className="font-extrabold text-slate-900 truncate">{e.nombre || 'Sin nombre'}</p><ChipMembresia estado={m} pendiente={pendiente} /></div>
                      <p className="text-[11px] text-slate-500 truncate">{m.vence ? `${m.activa ? 'Vence' : 'Venció'} el ${fechaLarga(m.vence)}` : 'Nunca ha pagado'} · {e.membresiaPagos || 0} pago{e.membresiaPagos === 1 ? '' : 's'} · {e.email || 'sin correo'}</p>
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {(m.vencida || m.porVencer || !m.activa) && tel && (
                        <a href={`https://wa.me/${telefonoWa(tel)}?text=${encodeURIComponent(m.vencida || !m.activa ? mensajeVencida(e) : `Hola ${e.nombre || ''}, tu membresía VISARKA vence el ${fechaLarga(m.vence)}. Renuévala desde tu panel → Membresía para no pausar tu agenda.`)}`}
                          target="_blank" rel="noreferrer" className="vk-presion inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-2 rounded-xl bg-emerald-500 text-white"><MessageCircle size={14} /> Recordar pago</a>
                      )}
                      <Boton variante="borde" className="!text-xs !px-3 !py-2" onClick={() => setManual({ e, plan: m.planGuardado || 'agenda', meses: 1 })}><Crown size={14} /> Activar</Boton>
                      {m.activa && <Boton variante="peligro" className="!text-xs !px-3 !py-2" onClick={async () => { await pausarMembresia(e.id); onAviso(`Membresía pausada: ${e.nombre}`); }}><Pause size={14} /> Pausar</Boton>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-[11px] text-slate-500">Los establecimientos sin pago usan el plan Gratis (10 citas al día, 2 profesionales, 15 servicios). Las nuevas tienen 14 días de prueba del plan Total. Al vencer, vuelven solas al plan Gratis.</p>
        </>
      )}

      {vista === 'barberos' && (
        <>
          <Filtros etiqueta="Filtrar profesionales" opciones={FILTROS_PRO} valor={filtroPro} onCambiar={setFiltroPro} />
          <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden divide-y divide-slate-100">
            {barberos
              .filter(({ m }) => filtroPro === 'todos' || (filtroPro === 'activos' && m.activa) || (filtroPro === 'vencidos' && m.vencida) || (filtroPro === 'sin' && !m.activa && !m.vencida))
              .filter(({ b }) => !t || normalizar([b.nombre, b.email, b.ciudad].join(' ')).includes(t))
              .sort((a, b) => Number(b.m.activa) - Number(a.m.activa))
              .map(({ b, m }) => (
                <div key={b.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-extrabold text-slate-900 truncate">{b.nombre || 'Profesional'}</p>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full ${m.activa ? 'bg-amber-100 text-amber-800' : m.vencida ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}`}><Crown size={12} /> {m.activa ? `Pro · ${m.dias} días` : m.vencida ? 'Pro vencido' : 'Gratis'}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{m.vence ? `${m.activa ? 'Vence' : 'Venció'} el ${fechaLarga(m.vence)}` : 'Nunca ha pagado'} · {b.membresiaPagos || 0} pago{b.membresiaPagos === 1 ? '' : 's'} · {b.email || 'sin correo'}</p>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    <Boton variante="borde" className="!text-xs !px-3 !py-2" onClick={() => setManual({ e: b, barbero: true, plan: 'pro', meses: 1 })}><Crown size={14} /> Activar Pro</Boton>
                    {m.activa && <Boton variante="peligro" className="!text-xs !px-3 !py-2" onClick={async () => { await pausarBarbero(b.id); onAviso(`Pro pausado: ${b.nombre}`); }}><Pause size={14} /> Pausar</Boton>}
                  </div>
                </div>
              ))}
            {!barberos.length && <Vacio Icono={Scissors} titulo="No hay profesionales" />}
          </div>
          <p className="text-[11px] text-slate-500">VISARKA Pro ({usd(PLAN_PRO.usd)}/mes) activa domicilios, link de reservas, servicios externos y asesoría visagista. Sin Pro, el profesional usa Finanzas y sus servicios internos.</p>
        </>
      )}

      {vista === 'historial' && (pagos.filter((p) => p.estado !== 'pendiente').length === 0 ? <Vacio Icono={Receipt} titulo="Aún no hay pagos revisados" /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl overflow-hidden divide-y divide-slate-100">
          {pagos.filter((p) => p.estado !== 'pendiente').map((p) => (
            <div key={p.id} className="px-4 py-3 flex items-center gap-3">
              <button type="button" onClick={() => setFoto(p.foto)} className="w-11 h-11 rounded-xl overflow-hidden bg-slate-100 shrink-0 cursor-zoom-in"><img src={p.foto} alt="" className="w-full h-full object-cover" /></button>
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-slate-900 truncate">{(p.profesionalId ? barPorId[p.profesionalId] : estPorId[p.establecimientoId])?.nombre || p.nombre} · Plan {PLANES[p.plan]?.nombre}</p>
                <p className="text-[11px] text-slate-500 truncate">{p.revisadoEn?.toDate ? fechaLarga(p.revisadoEn.toDate()) : ''}{p.estado === 'aprobado' && p.venceHasta?.toDate ? ` · ${p.meses} mes${p.meses > 1 ? 'es' : ''}, hasta el ${fechaLarga(p.venceHasta.toDate())}` : ''}{p.motivo ? ` · ${p.motivo}` : ''}</p>
              </div>
              <p className="font-black tabular-nums text-sm">{p.cop ? pesos(p.cop) : usd(p.usd)}</p>
              <span className={`text-[10px] font-black px-2 py-1 rounded-full ${p.estado === 'aprobado' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{p.estado === 'aprobado' ? 'Aprobado' : 'Rechazado'}</span>
            </div>
          ))}
        </div>
      ))}

      {foto && (
        <div className="vk-capa fixed inset-0 z-[95] bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setFoto(null)}>
          <img src={foto} alt="Captura del pago" className="max-w-full max-h-full rounded-xl" />
        </div>
      )}
      {rechazo && (
        <Modal titulo="Rechazar pago" subtitulo={rechazo.nombre} onCerrar={() => setRechazo(null)}
          pie={<Boton variante="oscuro" className="w-full" onClick={async () => { await rechazarPago(rechazo.id, motivo.trim()); onAviso('Pago rechazado'); setRechazo(null); }}>Rechazar pago</Boton>}>
          <Campo etiqueta="Motivo (lo ve el establecimiento)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: el valor no coincide o no llegó el depósito" className={claseInput} /></Campo>
        </Modal>
      )}
      {manual && (
        <Modal titulo="Activar membresía" subtitulo={`${manual.e.nombre || 'Establecimiento'} · sin pago (cortesía o corrección)`} onCerrar={() => setManual(null)}
          pie={<Boton className="w-full" onClick={async () => { await (manual.barbero ? activarManualBarbero(manual.e.id, manual.meses) : activarManual(manual.e.id, manual.plan, manual.meses)); onAviso(`Membresía ${PLANES[manual.plan].nombre} activada: ${manual.e.nombre}`); setManual(null); }}><Crown size={15} /> Activar {manual.meses} mes{manual.meses > 1 ? 'es' : ''}</Boton>}>
          <div className="space-y-3">
            {!manual.barbero && <Campo etiqueta="Plan" grupo><Filtros etiqueta="Plan" opciones={[['agenda', `Agenda ${usd(10)}`], ['total', `Total ${usd(25)}`]]} valor={manual.plan} onCambiar={(plan) => setManual({ ...manual, plan })} /></Campo>}
            <Campo etiqueta="Meses" grupo><Filtros etiqueta="Meses" opciones={[[1, '1 mes'], [2, '2 meses'], [3, '3 meses'], [6, '6 meses']]} valor={manual.meses} onCambiar={(meses) => setManual({ ...manual, meses })} /></Campo>
            <p className="text-xs text-slate-500">Si la membresía sigue vigente, los meses se suman a su vencimiento.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}

// Prelanzamiento: 1 año gratis para los establecimientos y profesionales elegidos.
// Se buscan por correo; no crea pagos, así que no suma a ingresos ni a comisiones.
function Prelanzamiento({ datos, onAviso }) {
  const [correo, setCorreo] = useState('');
  const [tipo, setTipo] = useState('barberia');
  const [cargando, setCargando] = useState('');
  const [confirmar, setConfirmar] = useState(null);
  const estabs = datos.establecimientos || [];
  const pros = datos.profesionales || [];
  const conCortesia = (l) => l.filter((x) => x.membresiaCortesia === 'prelanzamiento');
  const usadosE = conCortesia(estabs).length;
  const usadosP = conCortesia(pros).length;
  const q = normalizar(correo.trim());
  const fuente = tipo === 'barberia' ? estabs : pros;
  const resultados = q.length < 3 ? [] : fuente.filter((x) => normalizar([x.email, x.correo, x.nombre, x.apellido].filter(Boolean).join(' ')).includes(q)).slice(0, 12);
  const nombre = (x) => (tipo === 'barberia' ? x.nombre : [x.nombre, x.apellido].filter(Boolean).join(' ')) || x.email || 'Sin nombre';

  const [postulaciones, setPostulaciones] = useState([]);
  const [rechazo, setRechazo] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  useEffect(() => onSnapshot(collection(dbAdminMemb, 'postulacionesPrelanzamiento'), (s) => {
    const l = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    l.sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0));
    setPostulaciones(l);
  }, (e) => console.error(e)), []);
  const pendientesP = postulaciones.filter((x) => x.estado === 'pendiente');
  const aprobarPost = async (x) => {
    if (x.tipo === 'barberia' && usadosE >= CUPO_PRELANZAMIENTO) { onAviso(`Ya se usaron los ${CUPO_PRELANZAMIENTO} cupos de establecimientos`); return; }
    setCargando(x.id);
    try {
      await activarPrelanzamiento(x.tipo, x.uid);
      await updateDoc(doc(dbAdminMemb, 'postulacionesPrelanzamiento', x.id), { estado: 'aprobada', revisadoEn: serverTimestamp() });
      onAviso(`${x.nombre}: postulación aprobada, 1 año gratis activo`);
    } catch (e) { console.error(e); onAviso(`No se pudo aprobar (${e.code || e.message || 'error'})`); } finally { setCargando(''); }
  };
  const rechazarPost = async () => {
    const x = rechazo; setRechazo(null);
    try {
      await updateDoc(doc(dbAdminMemb, 'postulacionesPrelanzamiento', x.id), { estado: 'rechazada', motivoRechazo: motivoRechazo.trim().slice(0, 300), revisadoEn: serverTimestamp() });
      onAviso(`${x.nombre}: postulación rechazada`);
    } catch (e) { console.error(e); onAviso(`No se pudo rechazar (${e.code || 'error'})`); }
    setMotivoRechazo('');
  };

  const activar = async (x) => {
    setConfirmar(null);
    setCargando(x.id);
    try {
      await activarPrelanzamiento(tipo, x.id);
      onAviso(`${nombre(x)}: ${tipo === 'barberia' ? 'plan Total' : 'VISARKA Pro'} gratis por 1 año`);
    } catch (e) { console.error(e); onAviso(`No se pudo activar (${e.code || e.message || 'error'})`); } finally { setCargando(''); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl p-5 text-white bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 shadow-lg shadow-blue-600/20">
        <p className="text-xs font-extrabold uppercase tracking-widest text-white/80 flex items-center gap-1.5"><Rocket size={14} /> Prelanzamiento oficial</p>
        <h2 className="text-xl font-black mt-1">1 año gratis con todos los beneficios</h2>
        <p className="text-sm text-white/85 mt-1">Busca por correo y activa. No se registra ningún pago: no suma a los ingresos ni a las estadísticas.</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <div className="bg-white/15 rounded-2xl p-3"><p className="text-[11px] font-bold text-white/80">Establecimientos</p><p className="text-2xl font-black tabular-nums">{usadosE}<span className="text-sm font-bold text-white/70"> / {CUPO_PRELANZAMIENTO}</span></p></div>
          <div className="bg-white/15 rounded-2xl p-3"><p className="text-[11px] font-bold text-white/80">Profesionales</p><p className="text-2xl font-black tabular-nums">{usadosP}</p></div>
        </div>
      </div>

      <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4">
        <h3 className="font-black text-slate-900 flex items-center gap-2">Postulaciones por revisar {pendientesP.length > 0 && <span className="text-xs font-black text-white bg-rose-500 rounded-full px-2 py-0.5">{pendientesP.length}</span>}</h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-3">Establecimientos y profesionales que pidieron entrar al programa desde su panel.</p>
        {pendientesP.length === 0 ? <p className="text-sm text-slate-400 text-center py-3">No hay postulaciones pendientes.</p> : (
          <div className="space-y-2.5">
            {pendientesP.map((x) => (
              <div key={x.id} className="bg-slate-50 rounded-2xl p-3.5">
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white ring-1 ring-slate-200 flex items-center justify-center text-blue-600 shrink-0">{x.tipo === 'barberia' ? <Store size={18} /> : <Scissors size={18} />}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-extrabold text-slate-900 text-sm">{x.nombre} <span className="text-[11px] font-bold text-slate-400">· {x.tipo === 'barberia' ? 'Establecimiento' : 'Profesional'}</span></span>
                    <span className="block text-xs text-slate-500 break-words">{[x.email, x.whatsapp, x.ciudad, x.tamano && (x.tipo === 'barberia' ? `${x.tamano} profesionales` : `${x.tamano} años`), x.instagram].filter(Boolean).join(' · ')}</span>
                  </span>
                </div>
                <p className="text-sm text-slate-700 mt-2 bg-white rounded-xl px-3 py-2 ring-1 ring-slate-200/70">“{x.motivo}”</p>
                <div className="flex gap-2 mt-2.5">
                  {x.whatsapp && <a href={`https://wa.me/${x.whatsapp.replace(/\D/g, '').length === 10 ? '57' + x.whatsapp.replace(/\D/g, '') : x.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="shrink-0 w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center" aria-label="WhatsApp"><MessageCircle size={17} /></a>}
                  <Boton variante="secundario" className="!text-xs flex-1" onClick={() => setRechazo(x)}><X size={14} /> Rechazar</Boton>
                  <Boton className="!text-xs flex-[2]" disabled={cargando === x.id} onClick={() => aprobarPost(x)}><Check size={14} /> Aprobar · 1 año gratis</Boton>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 space-y-3">
        <h3 className="font-black text-slate-900">Activar directamente por correo</h3>
        <Filtros etiqueta="Tipo" opciones={[['barberia', 'Establecimientos'], ['profesional', 'Profesionales']]} valor={tipo} onCambiar={setTipo} />
        <label className="relative block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="Correo electrónico" className={`${claseInput} pl-9`} />
        </label>
        {q.length >= 3 && resultados.length === 0 && <p className="text-sm text-slate-500 text-center py-3">Ningún {tipo === 'barberia' ? 'establecimiento' : 'profesional'} con ese correo.</p>}
        <div className="space-y-2">
          {resultados.map((x) => {
            const m = tipo === 'barberia' ? estadoMembresia(x) : estadoBarbero(x);
            const ya = x.membresiaCortesia === 'prelanzamiento';
            return (
              <div key={x.id} className="flex items-center gap-3 bg-slate-50 rounded-2xl p-3">
                <span className="w-10 h-10 rounded-xl bg-white ring-1 ring-slate-200 flex items-center justify-center text-blue-600 shrink-0">{tipo === 'barberia' ? <Store size={18} /> : <Scissors size={18} />}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-slate-900 text-sm truncate">{nombre(x)}</span>
                  <span className="block text-xs text-slate-500 truncate">{x.email || x.correo || 'Sin correo'} · {m.activa ? `activa hasta el ${fechaLarga(m.vence)}` : 'sin membresía'}</span>
                </span>
                {ya ? <span className="shrink-0 text-xs font-extrabold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200 rounded-full px-3 py-1.5 flex items-center gap-1"><Gift size={13} /> Activada</span> : (
                  <Boton className="!text-xs !px-3 !py-2 shrink-0" disabled={cargando === x.id || (tipo === 'barberia' && usadosE >= CUPO_PRELANZAMIENTO)} onClick={() => setConfirmar(x)}><Gift size={14} /> 1 año gratis</Boton>
                )}
              </div>
            );
          })}
        </div>
        {tipo === 'barberia' && usadosE >= CUPO_PRELANZAMIENTO && <p className="text-xs font-bold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-3 py-2">Ya activaste los {CUPO_PRELANZAMIENTO} establecimientos del prelanzamiento.</p>}
      </div>

      {(conCortesia(estabs).length + conCortesia(pros).length) > 0 && (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4">
          <h3 className="font-black text-slate-900 mb-2">Activados en el prelanzamiento</h3>
          <div className="divide-y divide-slate-100 text-sm">
            {[...conCortesia(estabs).map((x) => ['Establecimiento', x.nombre || x.email, estadoMembresia(x)]), ...conCortesia(pros).map((x) => ['Profesional', [x.nombre, x.apellido].filter(Boolean).join(' ') || x.email, estadoBarbero(x)])].map(([t, n, m], i) => (
              <p key={i} className="flex justify-between gap-2 py-2"><span className="truncate"><b>{n}</b> <span className="text-slate-400">· {t}</span></span><span className="text-slate-500 shrink-0">hasta {fechaLarga(m.vence)}</span></p>
            ))}
          </div>
        </div>
      )}

      {rechazo && (
        <Modal titulo="Rechazar postulación" subtitulo={rechazo.nombre} onCerrar={() => setRechazo(null)}
          pie={<Boton className="w-full" onClick={rechazarPost}><X size={16} /> Rechazar</Boton>}>
          <Campo etiqueta="Motivo (lo verá en su panel)"><input className={claseInput} value={motivoRechazo} onChange={(e) => setMotivoRechazo(e.target.value)} placeholder="Ej: completa la foto y la ubicación de tu establecimiento" /></Campo>
        </Modal>
      )}

      {confirmar && (
        <Modal titulo="Activar 1 año gratis" subtitulo={nombre(confirmar)} onCerrar={() => setConfirmar(null)}
          pie={<Boton className="w-full" onClick={() => activar(confirmar)}><Gift size={16} /> Activar {tipo === 'barberia' ? 'plan Total' : 'VISARKA Pro'} por 12 meses</Boton>}>
          <p className="text-sm text-slate-600">{tipo === 'barberia' ? 'El establecimiento tendrá todo el plan Total (agenda, finanzas, inventario y Marketplace)' : 'El profesional tendrá VISARKA Pro (domicilios, link de reservas, servicios externos y visagismo)'} durante 12 meses, sin pago. Si ya tenía membresía activa, el año se suma al final.</p>
        </Modal>
      )}
    </div>
  );
}
