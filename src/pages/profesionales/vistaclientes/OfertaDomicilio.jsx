import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, ChevronRight, Clock, HandCoins, Home, Loader2, MapPin, PencilLine, Scissors, Sparkles, Store, Zap, Navigation } from 'lucide-react';
import { dbCliente as db } from '../../../components/firebase';
import { PERFIL_VACIO, CAMPOS_DIRECCION, camposFaltantesDe, datosClienteParaCita, useClienteSesion } from '../../../clientes/cuentaCliente';
import ModalAccesoCliente from '../../../clientes/ModalAccesoCliente';
import FormularioDatosCliente from '../../../clientes/FormularioDatosCliente';
import BarraCliente from '../../../clientes/BarraCliente';
import { fmtCOP } from '../../../clientes/servicios';
import { moneda } from '../../../components/ubicacion/moneda';
import { iniciales } from '../../../clientes/profesionalesInfo';
import { useProfesionalesPublicos } from '../../../clientes/profesionalesDisponibles';
import { TIPO_OFERTA, aceptarContraoferta, limitesOferta, probabilidad, useBarberiasDomicilio, useRangosPrecios } from '../../../clientes/ofertas';

const CLAVE = 'visarka_oferta_domicilio';
const DATOS_BASICOS = ['nombre', 'apellido', 'telefono'];

/*
  «Haz tu oferta»: el cliente elige qué se quiere hacer, ve el rango de precios real de quienes
  atienden a domicilio, propone cuánto pagar y la oferta llega a todos a la vez. El primero que
  la acepta va en camino; los demás pueden contraofertar y el cliente elige.
*/
export default function OfertaDomicilio({ onVolver }) {
  const navigate = useNavigate();
  const sesion = useClienteSesion();
  const perfil = sesion.usuario ? sesion.perfil : null;
  const { activos } = useProfesionalesPublicos();
  const barberias = useBarberiasDomicilio(db);
  const ids = useMemo(() => [...(activos || []).map((p) => p.id), ...(barberias || []).map((b) => b.id)], [activos, barberias]);
  const rangos = useRangosPrecios(db, ids);
  const receptores = (activos?.length || 0) + (barberias?.length || 0);

  const [paso, setPaso] = useState('servicio'); // servicio | precio | direccion
  const [elegidos, setElegidos] = useState([]);
  const [oferta, setOferta] = useState(0);
  const [nota, setNota] = useState('');
  const [usarRegistrada, setUsarRegistrada] = useState(true);
  const [datosDir, setDatosDir] = useState(null);
  const [mostrarErrores, setMostrarErrores] = useState(false);
  const [acceso, setAcceso] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [solId, setSolId] = useState(() => { try { return sessionStorage.getItem(CLAVE) || ''; } catch { return ''; } });
  const [sol, setSol] = useState(null);
  const [subir, setSubir] = useState(false);

  const seleccion = rangos.filter((r) => elegidos.includes(r.clave));
  const lim = limitesOferta(seleccion);
  const prob = probabilidad(oferta, lim);

  useEffect(() => { if (paso === 'precio' && seleccion.length && !oferta) setOferta(lim.tipico); }, [paso]); // eslint-disable-line react-hooks/exhaustive-deps

  // Seguimiento de la oferta enviada.
  useEffect(() => {
    if (!solId) return undefined;
    return onSnapshot(doc(db, 'serviciosenlinea', solId), (s) => {
      if (!s.exists() && s.metadata.fromCache) return;
      const d = s.exists() ? { id: s.id, ...s.data() } : null;
      if (!d || d.estado === 'cancelada') { try { sessionStorage.removeItem(CLAVE); } catch { /* */ } setSolId(''); setSol(null); return; }
      setSol(d);
    }, () => {});
  }, [solId]);

  const tieneDireccion = !!perfil && camposFaltantesDe(perfil, CAMPOS_DIRECCION).length === 0;
  const faltanBasicos = !!perfil && camposFaltantesDe(perfil, DATOS_BASICOS).length > 0;
  const usaRegistrada = usarRegistrada && tieneDireccion;
  const formDir = datosDir ?? { ...PERFIL_VACIO, ...(tieneDireccion ? {} : perfil || {}) };

  const alternar = (k) => setElegidos((l) => (l.includes(k) ? l.filter((x) => x !== k) : l.length >= 3 ? l : [...l, k]));
  const irPrecio = () => { setOferta(0); setPaso('precio'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const irDireccion = () => {
    setError('');
    if (!sesion.usuario) return setAcceso('telefono');
    if (faltanBasicos) return setAcceso('completar');
    setPaso('direccion');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enviar = async () => {
    if (enviando || !perfil) return;
    setMostrarErrores(true);
    if (!usaRegistrada) {
      const f = camposFaltantesDe(formDir, CAMPOS_DIRECCION);
      if (f.length) return setError(`Completa: ${f.map((c) => c.etiqueta).join(', ')}.`);
    }
    setEnviando(true); setError('');
    try {
      const direccion = usaRegistrada ? {} : {
        direccion: formDir.direccion.trim(), zona: formDir.zona.trim(), torreApto: formDir.torreApto.trim(),
        referencia: formDir.referencia.trim(), parqueadero: formDir.parqueadero, parqueaderoMoto: formDir.parqueadero === 'si',
      };
      const reparto = seleccion.map((r) => Math.round((oferta * r.tipico) / Math.max(1, lim.tipico)));
      const servicios = seleccion.map((r, i) => ({ nombre: r.nombre, cantidad: 1, precioUnitario: reparto[i], precioNum: reparto[i], precio: `${fmtCOP(reparto[i])} ${moneda()}` }));
      const ref = await addDoc(collection(db, 'serviciosenlinea'), {
        ...datosClienteParaCita(sesion.usuario.uid, perfil),
        ...direccion,
        servicios, serviciosDetalle: servicios,
        ofertaCliente: oferta,
        rangoReferencia: { min: lim.min, tipico: lim.tipico, max: lim.max },
        precioTotal: `${fmtCOP(oferta)} ${moneda()}`,
        descripcion: nota.trim(),
        tipoSolicitud: TIPO_OFERTA,
        estado: 'pendiente',
        contraofertas: {},
        creadoEn: serverTimestamp(),
      });
      try { sessionStorage.setItem(CLAVE, ref.id); } catch { /* */ }
      setSolId(ref.id);
      window.scrollTo({ top: 0 });
    } catch (e) {
      console.error(e);
      setError('No se pudo enviar tu oferta. Intenta de nuevo.');
    } finally { setEnviando(false); }
  };

  const cancelar = async () => {
    try { await updateDoc(doc(db, 'serviciosenlinea', solId), { estado: 'cancelada', motivoCancelacion: 'Cliente canceló la oferta', canceladoEn: serverTimestamp() }); } catch (e) { console.error(e); }
  };
  const subirOferta = async (nueva) => {
    try { await updateDoc(doc(db, 'serviciosenlinea', solId), { ofertaCliente: nueva, precioTotal: `${fmtCOP(nueva)} ${moneda()}`, ofertaSubidaEn: new Date().toISOString() }); setSubir(false); } catch (e) { console.error(e); }
  };

  // ---------- Oferta enviada ----------
  if (solId) {
    const estado = String(sol?.estado || '').toLowerCase();
    const aceptada = estado === 'aceptada';
    const confirmando = estado === 'contraoferta_aceptada';
    const contras = Object.entries(sol?.contraofertas || {}).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.precio - b.precio);
    const quien = aceptada ? (sol?.profesionalNombre || sol?.establecimientoNombre || 'Tu profesional') : '';
    return (
      <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60 pb-10">
        <header className={`${aceptada ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-vk-intenso'} text-white rounded-b-[2.5rem] relative overflow-hidden transition-colors duration-500`}>
          <div className="relative max-w-xl mx-auto px-4 pt-4 pb-10">
            <BarraCliente sesion={sesion} onEntrar={() => setAcceso('entrar')} onVolver={aceptada ? undefined : onVolver} />
            <div className="relative mx-auto mt-6 w-44 h-44 flex items-center justify-center">
              {!aceptada && [0, 1, 2].map((n) => <span key={n} className="vk-radar-onda absolute inset-0 rounded-full ring-2 ring-white/50" style={{ animationDelay: `${n * 0.85}s` }} />)}
              <span className="relative w-24 h-24 rounded-[2rem] bg-white/20 ring-4 ring-white/40 flex items-center justify-center">{aceptada ? <Check size={44} strokeWidth={3} /> : <HandCoins size={40} />}</span>
            </div>
            <div className="text-center mt-2">
              <p className="text-xs font-extrabold uppercase tracking-widest text-white/80">Tu oferta</p>
              <p className="text-4xl font-black tabular-nums">{fmtCOP(sol?.precioAcordado || sol?.ofertaCliente || 0)}</p>
              <h1 className="text-xl font-black leading-tight mt-2">
                {aceptada ? `¡${quien.split(' ')[0]} aceptó y va en camino!` : confirmando ? 'Confirmando con el profesional…' : `Enviada a ${receptores || 'los'} ${receptores === 1 ? 'profesional' : 'profesionales'} cerca`}
              </h1>
              <p className="text-sm text-white/85 mt-1 max-w-xs mx-auto">{aceptada ? `Llega en unos ${sol?.minutosLlegada || 30} minutos.` : 'El primero que la acepte va en camino. Si alguien propone otro precio, lo verás aquí.'}</p>
            </div>
          </div>
        </header>
        <main className="max-w-xl mx-auto px-4 -mt-5 relative space-y-3">
          <div className="bg-white rounded-3xl ring-1 ring-slate-200/80 shadow-lg shadow-slate-900/5 p-4 space-y-2 text-sm">
            <p className="flex items-start gap-2"><Scissors size={15} className="text-blue-600 mt-0.5 shrink-0" /> {(sol?.servicios || []).map((s) => s.nombre).join(', ') || '…'}</p>
            <p className="flex items-start gap-2"><MapPin size={15} className="text-blue-600 mt-0.5 shrink-0" /> {[sol?.direccion, sol?.torreApto].filter(Boolean).join(' · ') || '…'}</p>
          </div>

          {!aceptada && !confirmando && contras.length > 0 && (
            <section className="bg-white rounded-3xl ring-1 ring-amber-200 shadow-lg shadow-amber-500/10 p-4 space-y-2.5">
              <h2 className="font-black text-slate-900 flex items-center gap-2"><Sparkles size={16} className="text-amber-500" /> Contraofertas</h2>
              {contras.map((c) => (
                <div key={c.id} className="vk-aparecer flex items-center gap-3 bg-slate-50 rounded-2xl p-3">
                  <span className="w-12 h-12 rounded-2xl overflow-hidden bg-vk text-white font-black flex items-center justify-center shrink-0">{c.foto ? <img src={c.foto} alt="" className="w-full h-full object-cover" /> : c.tipo === 'barberia' ? <Store size={20} /> : iniciales(c.nombre)}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-extrabold text-slate-900 truncate">{c.nombre}</span>
                    <span className="block text-xs text-slate-500 flex items-center gap-1"><Clock size={11} /> Llega en {c.minutos} min{c.tipo === 'barberia' ? ' · Barbería' : ''}</span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block font-black text-slate-900 tabular-nums">{fmtCOP(c.precio)}</span>
                    <button type="button" onClick={() => aceptarContraoferta(db, solId, c.id)} className="vk-presion mt-1 bg-emerald-600 text-white text-xs font-extrabold px-3 py-1.5 rounded-full cursor-pointer">Aceptar</button>
                  </span>
                </div>
              ))}
            </section>
          )}

          {aceptada ? (
            <button type="button" onClick={() => { try { sessionStorage.removeItem(CLAVE); } catch { /* */ } navigate('/cliente?seccion=servicios'); }} className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-4 rounded-2xl shadow-lg shadow-sky-500/25 cursor-pointer flex items-center justify-center gap-2"><Navigation size={17} /> Seguir mi servicio</button>
          ) : !confirmando && (
            <>
              {subir ? (
                <div className="bg-white rounded-3xl ring-1 ring-slate-200 p-4">
                  <p className="text-sm font-black text-slate-900 mb-2">¿Cuánto quieres subir?</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[2000, 5000, 10000].map((m) => (
                      <button key={m} type="button" onClick={() => subirOferta((sol?.ofertaCliente || 0) + m)} className="vk-presion bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 font-extrabold text-sm py-2.5 rounded-2xl cursor-pointer">+{fmtCOP(m)}</button>
                    ))}
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setSubir(true)} className="vk-presion w-full bg-white ring-1 ring-emerald-200 text-emerald-700 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer flex items-center justify-center gap-2"><Zap size={16} /> Subir mi oferta para que la tomen más rápido</button>
              )}
              <button type="button" onClick={cancelar} className="vk-presion w-full bg-white ring-1 ring-rose-200 text-rose-600 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer">Cancelar oferta</button>
            </>
          )}
        </main>
      </div>
    );
  }

  // ---------- Pasos ----------
  const cargando = activos === null || barberias === null;
  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60 pb-28">
      <header className="bg-vk-intenso text-white rounded-b-[2.5rem] relative overflow-hidden">
        <div className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-white/10 pointer-events-none" />
        <div className="relative max-w-xl mx-auto px-4 pt-4 pb-9">
          <BarraCliente sesion={sesion} onEntrar={() => setAcceso('entrar')} onVolver={() => (paso === 'servicio' ? onVolver?.() : setPaso(paso === 'direccion' ? 'precio' : 'servicio'))} />
          <p className="text-xs font-extrabold tracking-widest text-sky-100 uppercase flex items-center gap-1.5 mt-5"><HandCoins size={14} /> Haz tu oferta</p>
          <h1 className="text-2xl font-black leading-tight mt-1">{paso === 'servicio' ? '¿Qué te quieres hacer?' : paso === 'precio' ? '¿Cuánto quieres pagar?' : '¿A dónde vamos?'}</h1>
          <p className="text-sm text-sky-100 mt-1">Tú pones el precio. El primero que acepte va en camino.</p>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-3 sm:px-4 -mt-5 relative">
        <div className="bg-white rounded-[2rem] ring-1 ring-slate-200/80 shadow-xl shadow-slate-900/5 p-4 sm:p-5">
          <div className="grid grid-cols-3 gap-1.5 mb-4" aria-hidden="true">
            {['servicio', 'precio', 'direccion'].map((p, i) => <span key={p} className={`h-1.5 rounded-full ${['servicio', 'precio', 'direccion'].indexOf(paso) >= i ? 'bg-vk' : 'bg-slate-200'}`} />)}
          </div>

          {paso === 'servicio' && (
            cargando ? <div className="space-y-2">{[0, 1, 2].map((n) => <div key={n} className="vk-esqueleto h-16 rounded-2xl" />)}</div>
              : rangos.length === 0 ? <p className="text-sm text-slate-500 text-center py-6">Aún no hay profesionales con servicios a domicilio conectados. Intenta en unos minutos.</p>
                : (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 font-semibold">Precios reales de {receptores} {receptores === 1 ? 'profesional y barbería' : 'profesionales y barberías'} a domicilio. Elige hasta 3.</p>
                    {rangos.slice(0, 14).map((r) => {
                      const sel = elegidos.includes(r.clave);
                      return (
                        <button key={r.clave} type="button" onClick={() => alternar(r.clave)} className={`vk-presion w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${sel ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                          <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sel ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}>{sel ? <Check size={18} strokeWidth={3} /> : <Scissors size={17} />}</span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-extrabold text-slate-900 text-sm truncate">{r.nombre}</span>
                            <span className="block text-xs text-slate-500">{r.min === r.max ? fmtCOP(r.min) : `${fmtCOP(r.min)} – ${fmtCOP(r.max)}`} · normalmente {fmtCOP(r.tipico)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
          )}

          {paso === 'precio' && (
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-xs font-bold text-slate-500">{seleccion.map((r) => r.nombre).join(' + ')}</p>
                <p className="text-5xl font-black text-slate-900 tabular-nums mt-1">{fmtCOP(oferta)}</p>
              </div>
              <input type="range" min={lim.piso} max={lim.techo} step={1000} value={oferta || lim.tipico} onChange={(e) => setOferta(Number(e.target.value))} aria-label="Tu oferta" className="w-full accent-blue-600" />
              <div className="flex justify-between text-[11px] font-bold text-slate-500 tabular-nums"><span>{fmtCOP(lim.piso)}</span><span>Típico {fmtCOP(lim.tipico)}</span><span>{fmtCOP(lim.techo)}</span></div>
              <div className="grid grid-cols-3 gap-2">
                {[['Ahorro', lim.min], ['Justo', lim.tipico], ['Rápido', Math.round((lim.tipico + lim.max) / 2000) * 1000]].map(([t, v]) => (
                  <button key={t} type="button" onClick={() => setOferta(v)} className={`vk-presion rounded-2xl py-2.5 text-xs font-extrabold cursor-pointer ${oferta === v ? 'bg-vk text-white' : 'bg-slate-50 ring-1 ring-slate-200 text-slate-700'}`}>{t}<span className="block tabular-nums font-black text-sm">{fmtCOP(v)}</span></button>
                ))}
              </div>
              <p className={`text-sm font-bold rounded-2xl ring-1 px-3.5 py-2.5 ${prob.clase}`}>Probabilidad de que la acepten: {prob.texto}</p>
              <label className="block">
                <span className="text-xs font-bold text-slate-600 mb-1 block">¿Algo que deba saber? (opcional)</span>
                <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="Ej: degradado bajo, somos 2 personas…" className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
            </div>
          )}

          {paso === 'direccion' && (sesion.cargando || !perfil ? <div className="vk-esqueleto h-24 rounded-2xl" /> : (
            <div className="space-y-3">
              {tieneDireccion ? [
                [true, Home, 'A mi dirección registrada', [perfil.direccion, perfil.torreApto, perfil.zona].filter(Boolean).join(' · ')],
                [false, PencilLine, 'Cambiar a otra dirección', 'Escribe dónde te atendemos esta vez'],
              ].map(([v, I, t, sub]) => {
                const sel = usarRegistrada === v;
                return (
                  <button key={String(v)} type="button" onClick={() => { setUsarRegistrada(v); setError(''); }} className={`vk-presion w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer ${sel ? 'bg-vk-suave ring-2 ring-blue-500' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${sel ? 'bg-vk text-white' : 'bg-white text-blue-600 ring-1 ring-slate-200'}`}><I size={18} /></span>
                    <span className="flex-1 min-w-0"><span className="block font-extrabold text-slate-900 text-sm">{t}</span><span className="block text-xs text-slate-500 truncate">{sub}</span></span>
                  </button>
                );
              }) : <p className="text-sm font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-2xl p-3">Escribe tu dirección para que el profesional pueda llegar.</p>}
              {!usaRegistrada && <FormularioDatosCliente valores={formDir} onCambiar={setDatosDir} mostrarErrores={mostrarErrores} conNombre={false} conTelefono={false} conEmail={false} />}
              {error && <p className="text-sm text-rose-600 font-semibold">{error}</p>}
            </div>
          ))}
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/70 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-xl mx-auto flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 font-semibold">{paso === 'servicio' ? (seleccion.length ? `${seleccion.length} ${seleccion.length === 1 ? 'servicio' : 'servicios'}` : 'Elige qué te quieres hacer') : 'Tu oferta'}</p>
            <p className="text-xl font-black text-slate-900 tabular-nums">{paso === 'servicio' ? (seleccion.length ? `${fmtCOP(lim.min)} – ${fmtCOP(lim.max)}` : '—') : fmtCOP(oferta)}</p>
          </div>
          {paso === 'servicio' && <button type="button" disabled={!seleccion.length} onClick={irPrecio} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:bg-none disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none">Continuar <ChevronRight size={16} /></button>}
          {paso === 'precio' && <button type="button" disabled={!oferta} onClick={irDireccion} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:opacity-50">Continuar <ChevronRight size={16} /></button>}
          {paso === 'direccion' && (
            <button type="button" disabled={enviando || !perfil} onClick={faltanBasicos ? () => setAcceso('completar') : enviar} className="vk-presion px-6 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-1.5 cursor-pointer bg-vk text-white shadow-lg shadow-sky-500/30 disabled:opacity-60">
              {enviando ? <Loader2 size={16} className="animate-spin" /> : <HandCoins size={16} />} Enviar oferta
            </button>
          )}
        </div>
      </div>

      <ModalAccesoCliente abierto={!!acceso} modoInicial={acceso || 'entrar'} perfilActual={perfil} titulo="Inicia sesión para ofertar" onCerrar={() => setAcceso(null)}
        onListo={() => { setAcceso(null); setPaso('direccion'); window.scrollTo({ top: 0 }); }} />
    </div>
  );
}
