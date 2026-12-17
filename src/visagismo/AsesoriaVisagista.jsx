import { numeroWhatsApp } from '../components/ubicacion/moneda';
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, ArrowLeft, ScanFace, Sparkles, Loader2, CheckCircle2, Plus, Star, User, Save, Pencil, MessageCircle, ShieldCheck, ChevronRight,
} from 'lucide-react';
import { auth } from '../components/firebase';
import EscanerFacial from './EscanerFacial';
import FichaTecnica, { fechaFicha } from './FichaTecnica';
import {
  FORMAS, PERFILES, TIPOS_CABELLO, PIEL, HALLAZGOS_PIEL, OCUPACIONES, ESTILOS, CAMPOS_ESPECIFICACION, DENSIDADES, GROSORES,
  detectarOcupacion, recomendar,
} from './conocimiento';
import {
  datosProfesional, guardarAsesoria, escucharAsesoriasProfesional, actualizarEspecificaciones, normalizarCorreo, normalizarCelular,
} from './datosAsesoria';

const PASOS = [['datos', 'Cliente'], ['frente', 'Rostro'], ['perfil', 'Perfil'], ['revision', 'Cabello y piel'], ['ficha', 'Ficha']];
const CLIENTE_VACIO = { nombre: '', apellido: '', edad: '', ocupacion: '', ocupacionTipo: '', estilos: [], estiloNota: '', telefono: '', email: '', consentimiento: false };
const COLORES_CABELLO = ['negro', 'castaño oscuro', 'castaño', 'rubio', 'pelirrojo', 'gris o canoso', 'teñido'];
const campo = 'w-full bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-sky-500 rounded-xl px-3.5 py-3 text-[16px] sm:text-sm text-slate-900 outline-none transition placeholder:text-slate-400';

function Etiqueta({ texto, children, ayuda }) {
  return (
    <label className="block">
      <span className="block text-[12px] font-bold text-slate-700 mb-1.5">{texto}</span>
      {children}
      {ayuda && <span className="block text-[11px] text-slate-500 mt-1">{ayuda}</span>}
    </label>
  );
}

function Chips({ opciones, valor, onCambiar, multiple = false }) {
  const activo = (k) => (multiple ? valor.includes(k) : valor === k);
  const tocar = (k) => {
    if (!multiple) return onCambiar(k);
    return onCambiar(activo(k) ? valor.filter((x) => x !== k) : [...valor, k]);
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(opciones).map(([k, v]) => (
        <button key={k} type="button" onClick={() => tocar(k)} aria-pressed={activo(k)}
          className={`vk-presion px-3 py-2 rounded-xl text-xs font-extrabold ring-1 transition cursor-pointer ${activo(k) ? 'bg-slate-950 text-white ring-slate-950' : 'bg-white text-slate-700 ring-slate-200 hover:ring-slate-300'}`}>
          {typeof v === 'string' ? v : v.nombre}
        </button>
      ))}
    </div>
  );
}

function Tarjeta({ titulo, subtitulo, children }) {
  return (
    <section className="bg-white text-slate-900 rounded-[1.75rem] p-4 sm:p-6 shadow-xl shadow-black/20">
      {titulo && <h2 className="text-lg sm:text-xl font-black">{titulo}</h2>}
      {subtitulo && <p className="text-sm text-slate-500 mt-0.5">{subtitulo}</p>}
      <div className={titulo ? 'mt-4' : ''}>{children}</div>
    </section>
  );
}

export default function AsesoriaVisagista({ onCerrar }) {
  const uid = auth.currentUser?.uid;
  const [vista, setVista] = useState('inicio');
  const [lista, setLista] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [cliente, setCliente] = useState(CLIENTE_VACIO);
  const [frente, setFrente] = useState(null);
  const [perfilScan, setPerfilScan] = useState(null);
  const [rev, setRev] = useState(null);
  const [espec, setEspec] = useState({});
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [guardadaId, setGuardadaId] = useState('');
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (!uid) return undefined;
    return escucharAsesoriasProfesional(uid, setLista, () => setLista([]));
  }, [uid]);

  // Bloquea el scroll de la página de fondo mientras está abierta.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = antes; };
  }, []);

  const ir = (v) => { setError(''); setVista(v); document.getElementById('asesoria-scroll')?.scrollTo({ top: 0 }); };

  const nueva = () => {
    setCliente(CLIENTE_VACIO); setFrente(null); setPerfilScan(null); setRev(null); setEspec({}); setGuardadaId(''); setEditando(false);
    ir('datos');
  };

  const validarDatos = () => {
    const c = cliente;
    if (c.nombre.trim().length < 2) return 'Escribe el nombre del cliente.';
    if (c.apellido.trim().length < 2) return 'Escribe el apellido del cliente.';
    const e = Number(c.edad);
    if (!e || e < 8 || e > 100) return 'Escribe una edad válida.';
    if (c.ocupacion.trim().length < 3) return 'Escribe a qué se dedica el cliente.';
    if (normalizarCelular(c.telefono).length < 10) return 'Escribe el celular del cliente (10 dígitos).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) return 'Escribe un correo válido: con él el cliente verá su ficha.';
    if (!c.consentimiento) return 'El cliente debe autorizar el escaneo y el uso de sus fotos.';
    return '';
  };

  const alEscanearFrente = (r) => {
    setFrente(r);
    ir('perfil');
  };
  const alEscanearPerfil = (r) => {
    setPerfilScan(r);
    prepararRevision(r);
  };
  const prepararRevision = (pScan) => {
    const f = frente;
    setRev({
      forma: f?.forma?.forma || 'ovalado',
      perfil: pScan?.perfil?.tipo || 'recto',
      perfilManual: !pScan?.perfil,
      cabello: f?.cabello?.tipo || '',
      color: f?.cabello?.color || '',
      densidad: f?.cabello ? (f.cabello.cobertura < 55 ? 'baja' : 'media') : 'media',
      grosor: 'medio',
      entradas: !!f?.cabello?.entradas,
      piel: f?.piel?.tipo || 'normal',
      hallazgos: f?.piel?.hallazgos || [],
    });
    ir('revision');
  };

  const recomendacion = useMemo(() => {
    if (!rev) return null;
    return recomendar({
      forma: rev.forma, perfil: rev.perfil, cabello: { tipo: rev.cabello || 'liso' }, ocupacion: cliente.ocupacionTipo || detectarOcupacion(cliente.ocupacion),
      estilos: cliente.estilos, edad: cliente.edad, entradas: rev.entradas,
    });
  }, [rev, cliente]);

  const generarFicha = () => {
    if (!rev.cabello) { setError('Elige el tipo de cabello del cliente.'); return; }
    setEspec(recomendacion.especificaciones);
    ir('ficha');
  };

  const borrador = useMemo(() => {
    if (!rev || !recomendacion) return null;
    const { especificaciones: _e, ...resto } = recomendacion;
    void _e;
    return {
      cliente: { ...cliente, edad: Number(cliente.edad) || '', ocupacionTipo: cliente.ocupacionTipo || detectarOcupacion(cliente.ocupacion) },
      fotos: { frente: frente?.foto || '', perfil: perfilScan?.foto || '' },
      analisis: {
        rostro: { forma: rev.forma, confianza: frente?.forma?.confianza || null, segunda: frente?.forma?.segunda || null, relaciones: frente?.forma?.relaciones || null, ajustado: rev.forma !== frente?.forma?.forma },
        perfil: { tipo: rev.perfil, convexidad: perfilScan?.perfil && rev.perfil === perfilScan.perfil.tipo ? perfilScan.perfil.convexidad : null, manual: rev.perfilManual || rev.perfil !== perfilScan?.perfil?.tipo },
        cabello: { tipo: rev.cabello, color: rev.color, densidad: rev.densidad, grosor: rev.grosor, entradas: rev.entradas, cobertura: frente?.cabello?.cobertura ?? null },
        piel: { tipo: rev.piel, hallazgos: rev.hallazgos, medidas: frente?.piel?.medidas || null },
        tercios: frente?.tercios || null,
      },
      recomendacion: resto,
      especificaciones: espec,
    };
  }, [rev, recomendacion, cliente, frente, perfilScan, espec]);

  const guardar = async () => {
    setGuardando(true); setError('');
    try {
      const prof = await datosProfesional(uid);
      const datos = {
        ...prof,
        ...borrador,
        clienteNombre: `${cliente.nombre.trim()} ${cliente.apellido.trim()}`,
        clienteEmail: normalizarCorreo(cliente.email),
        clienteTelefono: normalizarCelular(cliente.telefono),
        consentimiento: { aceptado: true, fecha: new Date().toISOString() },
        cliente: { ...borrador.cliente, nombre: cliente.nombre.trim(), apellido: cliente.apellido.trim(), email: normalizarCorreo(cliente.email), telefono: normalizarCelular(cliente.telefono), consentimiento: true },
      };
      const id = await guardarAsesoria(datos);
      setGuardadaId(id);
      ir('guardado');
    } catch (e) {
      console.error('Guardar asesoría:', e);
      setError('No pudimos guardar la asesoría. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const pasoActual = PASOS.findIndex(([k]) => k === vista);
  const enFlujo = pasoActual >= 0;
  const atras = () => {
    if (vista === 'ver') { setAbierta(null); setEditando(false); ir('inicio'); return; }
    if (!enFlujo || pasoActual === 0) { ir('inicio'); return; }
    ir(PASOS[pasoActual - 1][0]);
  };

  const linkWhatsApp = () => {
    const tel = normalizarCelular(cliente.telefono);
    const texto = `Hola ${cliente.nombre.trim()}, ya está lista tu ficha técnica visagista de VISARKA con tu corte ideal. Inicia sesión con tu correo ${normalizarCorreo(cliente.email)} para verla: ${window.location.origin}/cliente?seccion=asesorias`;
    return `https://wa.me/${numeroWhatsApp(tel)}?text=${encodeURIComponent(texto)}`;
  };

  const editorEspecificaciones = (valores, cambiar) => (
    <div className="grid sm:grid-cols-2 gap-2.5">
      {CAMPOS_ESPECIFICACION.map(([k, t]) => (
        <Etiqueta key={k} texto={t}>
          <textarea rows={k === 'notas' ? 3 : 2} value={valores[k] || ''} onChange={(e) => cambiar({ ...valores, [k]: e.target.value })}
            placeholder={k === 'notas' ? 'Detalles para la próxima visita, remolinos, cicatrices…' : ''} className={`${campo} resize-none`} />
        </Etiqueta>
      ))}
    </div>
  );

  let cuerpo = null;
  if (vista === 'inicio') {
    cuerpo = (
      <div className="space-y-4">
        <section className="relative overflow-hidden rounded-[2rem] bg-vk-intenso p-6 sm:p-8">
          <div className="absolute -right-14 -bottom-16 w-64 h-64 rounded-full bg-white/10" />
          <svg className="absolute right-4 top-4 w-28 sm:w-36 opacity-80" viewBox="0 0 120 140" fill="none" aria-hidden="true">
            <ellipse cx="60" cy="70" rx="42" ry="56" stroke="#a5f3fc" strokeWidth="1.5" strokeDasharray="4 4" />
            {[[40, 50], [80, 50], [60, 74], [46, 96], [74, 96], [60, 116], [24, 70], [96, 70], [60, 20]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#67e8f9" />)}
            <path d="M40 50L60 74L80 50M46 96L60 116L74 96M24 70L46 96M96 70L74 96M60 20L40 50M60 20L80 50" stroke="#67e8f9" strokeOpacity=".55" strokeWidth="1" />
          </svg>
          <p className="relative text-[10px] font-black tracking-[0.25em] uppercase text-cyan-200">Exclusivo VISARKA</p>
          <h2 className="relative text-3xl sm:text-4xl font-black mt-2 leading-tight max-w-md">Asesoría Visagista</h2>
          <p className="relative text-white/80 mt-2 max-w-md text-sm sm:text-base">Escanea el rostro con malla facial, analiza el perfil, el cabello y la piel, y entrega una ficha técnica con el corte ideal para tu cliente.</p>
          <button type="button" onClick={nueva} className="relative vk-presion mt-5 bg-white text-slate-950 font-black px-5 py-3.5 rounded-2xl inline-flex items-center gap-2 shadow-xl cursor-pointer"><Plus size={18} /> Nueva asesoría</button>
        </section>
        <div>
          <h3 className="text-sm font-black text-white/80 mb-2 px-1">Asesorías realizadas</h3>
          {lista === null ? <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-20 rounded-2xl bg-white/5 animate-pulse" />)}</div>
            : !lista.length ? <p className="text-sm text-white/50 bg-white/5 rounded-2xl p-5 text-center">Todavía no has hecho asesorías. ¡Empieza con tu próximo cliente!</p>
              : (
                <ul className="space-y-2">
                  {lista.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => { setAbierta(a); ir('ver'); }} className="vk-presion w-full flex items-center gap-3 bg-white/[0.06] hover:bg-white/10 ring-1 ring-white/10 rounded-2xl p-3 text-left cursor-pointer">
                        {a.fotos?.frente ? <img src={a.fotos.frente} alt="" className="w-14 h-16 rounded-xl object-cover" /> : <span className="w-14 h-16 rounded-xl bg-white/10 flex items-center justify-center"><User size={20} /></span>}
                        <span className="flex-1 min-w-0">
                          <span className="block font-black truncate">{a.clienteNombre}</span>
                          <span className="block text-xs text-white/60 truncate">{a.recomendacion?.corte?.nombre} · {FORMAS[a.analisis?.rostro?.forma]?.nombre}</span>
                          <span className="block text-[11px] text-white/40 mt-0.5">{fechaFicha(a.creadoEn)}{a.calificacion ? ` · ${'★'.repeat(a.calificacion.estrellas)}` : ''}</span>
                        </span>
                        <ChevronRight size={18} className="text-white/40" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
        </div>
      </div>
    );
  } else if (vista === 'datos') {
    const tipo = cliente.ocupacionTipo || detectarOcupacion(cliente.ocupacion);
    cuerpo = (
      <Tarjeta titulo="Datos del cliente" subtitulo="Con esta información personalizamos la asesoría.">
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <Etiqueta texto="Nombre"><input value={cliente.nombre} onChange={(e) => setCliente({ ...cliente, nombre: e.target.value })} autoComplete="off" className={campo} /></Etiqueta>
            <Etiqueta texto="Apellido"><input value={cliente.apellido} onChange={(e) => setCliente({ ...cliente, apellido: e.target.value })} autoComplete="off" className={campo} /></Etiqueta>
          </div>
          <div className="grid grid-cols-[6.5rem_1fr] gap-2.5">
            <Etiqueta texto="Edad"><input type="number" inputMode="numeric" min="8" max="100" value={cliente.edad} onChange={(e) => setCliente({ ...cliente, edad: e.target.value })} className={campo} /></Etiqueta>
            <Etiqueta texto="¿A qué se dedica?"><input value={cliente.ocupacion} onChange={(e) => setCliente({ ...cliente, ocupacion: e.target.value, ocupacionTipo: '' })} placeholder="Ej: abogado, estudiante, mecánico" className={campo} /></Etiqueta>
          </div>
          {cliente.ocupacion.trim().length >= 3 && (
            <Etiqueta texto="Tipo de trabajo" ayuda="Lo detectamos solos; cámbialo si no corresponde.">
              <select value={tipo} onChange={(e) => setCliente({ ...cliente, ocupacionTipo: e.target.value })} className={campo}>
                {Object.entries(OCUPACIONES).map(([k, o]) => <option key={k} value={k}>{o.nombre}</option>)}
              </select>
            </Etiqueta>
          )}
          <div>
            <span className="block text-[12px] font-bold text-slate-700 mb-1.5">¿Cómo se quiere ver? <span className="font-medium text-slate-400">(opcional)</span></span>
            <Chips opciones={ESTILOS} valor={cliente.estilos} multiple onCambiar={(v) => setCliente({ ...cliente, estilos: v })} />
            <input value={cliente.estiloNota} onChange={(e) => setCliente({ ...cliente, estiloNota: e.target.value })} placeholder="Algo más que quiera (opcional)" className={`${campo} mt-2`} />
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            <Etiqueta texto="Celular"><input type="tel" inputMode="tel" value={cliente.telefono} onChange={(e) => setCliente({ ...cliente, telefono: e.target.value })} placeholder="300 000 0000" className={campo} /></Etiqueta>
            <Etiqueta texto="Correo electrónico" ayuda="Con este correo el cliente ve su ficha en VISARKA."><input type="email" inputMode="email" autoCapitalize="none" value={cliente.email} onChange={(e) => setCliente({ ...cliente, email: e.target.value })} placeholder="cliente@correo.com" className={campo} /></Etiqueta>
          </div>
          <label className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 rounded-2xl p-3 ring-1 ring-slate-100 cursor-pointer">
            <input type="checkbox" checked={cliente.consentimiento} onChange={(e) => setCliente({ ...cliente, consentimiento: e.target.checked })} className="mt-0.5 w-4 h-4 accent-sky-600" />
            <span>El cliente autoriza escanear su rostro y guardar sus fotos y su ficha en VISARKA para su asesoría (Ley 1581 de 2012). Puede pedir que se borren cuando quiera.</span>
          </label>
          {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
          <button type="button" onClick={() => { const e = validarDatos(); if (e) { setError(e); return; } ir('frente'); }}
            className="vk-presion w-full bg-vk text-white font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 cursor-pointer">
            <ScanFace size={18} /> Empezar el escaneo facial
          </button>
        </div>
      </Tarjeta>
    );
  } else if (vista === 'frente') {
    cuerpo = <EscanerFacial key="frente" modo="frente" onListo={alEscanearFrente} />;
  } else if (vista === 'perfil') {
    cuerpo = <EscanerFacial key="perfil" modo="perfil" onListo={alEscanearPerfil} onSaltar={() => { setPerfilScan(null); prepararRevision(null); }} />;
  } else if (vista === 'revision' && rev) {
    const F = frente?.forma;
    cuerpo = (
      <div className="space-y-3">
        <Tarjeta titulo="Resultado del escaneo" subtitulo="Revisa y confirma con tu criterio profesional antes de crear la ficha.">
          <div className="grid grid-cols-[5.5rem_1fr] gap-3 items-start">
            {frente?.foto ? <img src={frente.foto} alt="Rostro escaneado" className="w-[5.5rem] h-28 rounded-2xl object-cover" /> : <span className="w-[5.5rem] h-28 rounded-2xl bg-slate-100" />}
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">Forma del rostro</p>
              <p className="text-2xl font-black leading-tight">{FORMAS[rev.forma]?.nombre}</p>
              {F && <p className="text-xs text-slate-500 mt-0.5">Coincidencia {F.confianza}% · segunda opción: {FORMAS[F.segunda]?.nombre.toLowerCase()}</p>}
              {perfilScan?.perfil && <p className="text-xs text-slate-500 mt-1">Perfil medido: {PERFILES[perfilScan.perfil.tipo].nombre.toLowerCase()} ({perfilScan.perfil.convexidad}°)</p>}
            </div>
          </div>
          <div className="mt-4 space-y-3.5">
            <div><span className="block text-[12px] font-bold text-slate-700 mb-1.5">Forma del rostro</span><Chips opciones={FORMAS} valor={rev.forma} onCambiar={(v) => setRev({ ...rev, forma: v })} /></div>
            <div><span className="block text-[12px] font-bold text-slate-700 mb-1.5">Perfil {rev.perfilManual && <span className="text-amber-600">(elígelo tú)</span>}</span><Chips opciones={PERFILES} valor={rev.perfil} onCambiar={(v) => setRev({ ...rev, perfil: v })} /></div>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Cabello" subtitulo={frente?.cabello?.tipo ? `Detectado: ${TIPOS_CABELLO[frente.cabello.tipo].nombre.toLowerCase()}${frente.cabello.color ? `, ${frente.cabello.color}` : ''}.` : (frente?.cabello?.nota || 'Elige el tipo de cabello.')}>
          <div className="space-y-3.5">
            <div><span className="block text-[12px] font-bold text-slate-700 mb-1.5">Tipo</span><Chips opciones={TIPOS_CABELLO} valor={rev.cabello} onCambiar={(v) => setRev({ ...rev, cabello: v })} /></div>
            <div className="grid grid-cols-2 gap-2.5">
              <Etiqueta texto="Densidad"><select value={rev.densidad} onChange={(e) => setRev({ ...rev, densidad: e.target.value })} className={campo}>{Object.entries(DENSIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Etiqueta>
              <Etiqueta texto="Grosor"><select value={rev.grosor} onChange={(e) => setRev({ ...rev, grosor: e.target.value })} className={campo}>{Object.entries(GROSORES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Etiqueta>
            </div>
            <Etiqueta texto="Color"><select value={rev.color} onChange={(e) => setRev({ ...rev, color: e.target.value })} className={campo}><option value="">Sin indicar</option>{COLORES_CABELLO.map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}</select></Etiqueta>
            <label className="flex items-center gap-2.5 text-sm font-bold text-slate-700 cursor-pointer"><input type="checkbox" checked={rev.entradas} onChange={(e) => setRev({ ...rev, entradas: e.target.checked })} className="w-4 h-4 accent-sky-600" /> Tiene entradas o poca densidad en la frente</label>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Piel" subtitulo="Lo que detectamos en la piel. Marca o desmarca según lo que veas.">
          <div className="space-y-3.5">
            <Etiqueta texto="Tipo de piel"><select value={rev.piel} onChange={(e) => setRev({ ...rev, piel: e.target.value })} className={campo}>{Object.entries(PIEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Etiqueta>
            <div className="grid sm:grid-cols-2 gap-2">
              {Object.entries(HALLAZGOS_PIEL).map(([k, h]) => (
                <label key={k} className={`flex items-start gap-2.5 rounded-2xl p-3 ring-1 cursor-pointer transition ${rev.hallazgos.includes(k) ? 'bg-emerald-50 ring-emerald-200' : 'bg-white ring-slate-200'}`}>
                  <input type="checkbox" checked={rev.hallazgos.includes(k)} onChange={(e) => setRev({ ...rev, hallazgos: e.target.checked ? [...rev.hallazgos, k] : rev.hallazgos.filter((x) => x !== k) })} className="mt-0.5 w-4 h-4 accent-emerald-600" />
                  <span className="text-sm font-bold text-slate-800">{h.nombre}{frente?.piel?.hallazgos?.includes(k) && <span className="block text-[10px] font-black text-emerald-700 uppercase tracking-wider">Detectado</span>}</span>
                </label>
              ))}
            </div>
          </div>
        </Tarjeta>
        {error && <p role="alert" className="text-sm font-bold text-rose-300 px-1">{error}</p>}
        <button type="button" onClick={generarFicha} className="vk-presion w-full bg-white text-slate-950 font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-xl cursor-pointer"><Sparkles size={18} className="text-sky-600" /> Crear ficha técnica</button>
      </div>
    );
  } else if (vista === 'ficha' && borrador) {
    cuerpo = (
      <div className="space-y-3">
        <FichaTecnica a={{ ...borrador, profesionalNombre: 'Tú', profesionalApellido: '', profesionalFoto: '' }} />
        <Tarjeta titulo="Especificaciones técnicas" subtitulo="Ajusta las indicaciones para realizar el corte. Es lo que verá el cliente para mostrarle a su barbero.">
          {editorEspecificaciones(espec, setEspec)}
        </Tarjeta>
        {error && <p role="alert" className="text-sm font-bold text-rose-300 px-1">{error}</p>}
        <button type="button" onClick={guardar} disabled={guardando} className="vk-presion w-full bg-vk text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-sky-500/30 cursor-pointer disabled:opacity-60">
          {guardando ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} Guardar asesoría
        </button>
      </div>
    );
  } else if (vista === 'guardado') {
    cuerpo = (
      <Tarjeta>
        <div className="text-center py-4">
          <span className="w-16 h-16 rounded-3xl bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30"><CheckCircle2 size={32} /></span>
          <h2 className="text-2xl font-black mt-4">Asesoría guardada</h2>
          <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto">{cliente.nombre} verá su ficha técnica al iniciar sesión en VISARKA con el correo <b className="text-slate-800">{normalizarCorreo(cliente.email)}</b> o con su celular.</p>
          <div className="grid gap-2 mt-6">
            <a href={linkWhatsApp()} target="_blank" rel="noreferrer" className="vk-presion bg-emerald-600 text-white font-black py-3.5 rounded-2xl flex items-center justify-center gap-2"><MessageCircle size={18} /> Avisarle por WhatsApp</a>
            <button type="button" onClick={() => { const a = lista?.find((x) => x.id === guardadaId); if (a) { setAbierta(a); ir('ver'); } else ir('inicio'); }} className="vk-presion bg-slate-950 text-white font-black py-3.5 rounded-2xl cursor-pointer">Ver la ficha</button>
            <button type="button" onClick={nueva} className="vk-presion bg-slate-100 text-slate-800 font-black py-3.5 rounded-2xl cursor-pointer">Nueva asesoría</button>
          </div>
        </div>
      </Tarjeta>
    );
  } else if (vista === 'ver' && abierta) {
    const actual = lista?.find((x) => x.id === abierta.id) || abierta;
    cuerpo = (
      <FichaTecnica a={actual} pie={(
        editando ? (
          <Tarjeta titulo="Editar especificaciones">
            {editorEspecificaciones(espec, setEspec)}
            {error && <p role="alert" className="text-sm font-bold text-rose-600 mt-3">{error}</p>}
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button type="button" onClick={() => setEditando(false)} className="vk-presion bg-slate-100 text-slate-800 font-black py-3 rounded-2xl cursor-pointer">Cancelar</button>
              <button type="button" disabled={guardando} onClick={async () => {
                setGuardando(true);
                try { await actualizarEspecificaciones(actual.id, espec); setEditando(false); } catch { setError('No se pudo guardar.'); } finally { setGuardando(false); }
              }} className="vk-presion bg-vk text-white font-black py-3 rounded-2xl flex items-center justify-center gap-2 cursor-pointer">{guardando && <Loader2 size={16} className="animate-spin" />} Guardar</button>
            </div>
          </Tarjeta>
        ) : (
          <button type="button" onClick={() => { setEspec(actual.especificaciones || {}); setEditando(true); }} className="vk-presion w-full bg-white text-slate-900 font-black py-3.5 rounded-2xl flex items-center justify-center gap-2 cursor-pointer"><Pencil size={16} /> Editar especificaciones técnicas</button>
        )
      )} />
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-[#060b1a] text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Asesoría Visagista">
      <div className="absolute inset-0 pointer-events-none opacity-[0.06] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:26px_26px]" />
      <header className="relative px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3 flex items-center gap-3 border-b border-white/10">
        {vista !== 'inicio' && vista !== 'guardado'
          ? <button type="button" onClick={atras} aria-label="Atrás" className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer shrink-0"><ArrowLeft size={18} /></button>
          : <span className="w-10 h-10 rounded-2xl bg-vk flex items-center justify-center shrink-0"><ScanFace size={20} /></span>}
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black tracking-[0.22em] uppercase text-cyan-300">VISARKA</p>
          <p className="font-black leading-tight truncate">{vista === 'ver' ? `Ficha de ${abierta?.clienteNombre || ''}` : 'Asesoría Visagista'}</p>
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar asesoría" className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer shrink-0"><X size={18} /></button>
      </header>
      {enFlujo && (
        <nav aria-label="Pasos de la asesoría" className="relative px-4 pt-3">
          <ol className="max-w-2xl mx-auto grid grid-cols-5 gap-1.5">
            {PASOS.map(([k, t], i) => (
              <li key={k}>
                <span className={`block h-1.5 rounded-full transition-all duration-500 ${i <= pasoActual ? 'bg-gradient-to-r from-sky-400 to-cyan-300' : 'bg-white/10'}`} />
                <span className={`block text-[10px] font-bold mt-1 truncate ${i === pasoActual ? 'text-white' : 'text-white/40'}`}>{t}</span>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div id="asesoria-scroll" className="relative flex-1 overflow-y-auto overscroll-contain">
        <div key={vista} className={`max-w-2xl mx-auto px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] vk-aparecer ${vista === 'frente' || vista === 'perfil' ? 'h-full flex flex-col' : ''}`}>
          {vista === 'perfil' && <p className="text-sm text-white/70 mb-3 flex items-start gap-2"><ShieldCheck size={16} className="text-cyan-300 shrink-0 mt-0.5" /> Ahora el perfil: pide al cliente que gire la cabeza despacio hacia un lado hasta quedar de perfil.</p>}
          {cuerpo}
          {vista === 'inicio' && <p className="text-[11px] text-white/35 text-center mt-6 flex items-center justify-center gap-1.5"><Star size={12} /> Tus clientes podrán calificar cada asesoría desde su cuenta.</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
