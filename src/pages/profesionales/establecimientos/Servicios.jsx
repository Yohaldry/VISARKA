import React, { useState, useEffect } from 'react';
import { Scissors, X, CheckCircle2, AlertCircle, Edit3, Trash2, Palette, Plus, CheckSquare, Square, Star, ImagePlus } from 'lucide-react';
import { errorPrecio, precioBajo, monedaBarberia } from '../../../components/precios';
import { comprimirFoto } from '../../../clientes/solicitudesRol';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from '../../../components/firebase';
import CombosEditor from '../../../barberias/CombosEditor';

const coloresDisponibles = [
  { nombre: 'Azul', hex: '#3b82f6' },
  { nombre: 'Esmeralda', hex: '#10b981' },
  { nombre: 'Violeta', hex: '#8b5cf6' },
  { nombre: 'Ámbar', hex: '#f59e0b' },
  { nombre: 'Rosa', hex: '#f43f5e' },
  { nombre: 'Cian', hex: '#06b6d4' },
  { nombre: 'Índigo', hex: '#6366f1' },
  { nombre: 'Gris', hex: '#475569' }
];

export default function Servicios({ authUser, limite = null, onLimite }) {
  const [servicios, setServicios] = useState([]);
  
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombreServicio, setNombreServicio] = useState('');
  const [descripcionServicio, setDescripcionServicio] = useState('');
  const [precioServicio, setPrecioServicio] = useState('');
  const [duracionServicio, setDuracionServicio] = useState('30');
  const [colorServicio, setColorServicio] = useState('#3b82f6');
  const [editandoIndex, setEditandoIndex] = useState(null);
  const [fotoServicio, setFotoServicio] = useState('');
  const [recomendado, setRecomendado] = useState(false);
  const [limpieza, setLimpieza] = useState('0');
  const [conAnticipo, setConAnticipo] = useState(false);
  const [tipoConteo, setTipoConteo] = useState('independiente');
  const [conReposo, setConReposo] = useState(false);
  const [reposoDesde, setReposoDesde] = useState('15');
  const [reposoMin, setReposoMin] = useState('20');
  const [errorForm, setErrorForm] = useState('');
  const [moneda, setMoneda] = useState('COP');

  const [seleccionados, setSeleccionados] = useState([]);
  const [modalConfirmacionMultiple, setModalConfirmacionMultiple] = useState(false);
  const [modalConfirmacionIndividual, setModalConfirmacionIndividual] = useState(null);

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [combos, setCombos] = useState([]);

  const userId = authUser?.uid || auth.currentUser?.uid;

  useEffect(() => {
    if (!userId) return;
    cargarServiciosEstablecimiento();
  }, [userId]);

  const cargarServiciosEstablecimiento = async () => {
    try {
      const docRef = doc(db, 'establecimientos', userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setMoneda(monedaBarberia(data));
        if (Array.isArray(data.combos)) setCombos(data.combos);
        if (data.servicios && Array.isArray(data.servicios)) {
          setServicios(data.servicios);
        }
      }
    } catch (err) {
      console.error("Error al cargar servicios:", err);
    }
  };

  const guardarEnFirestore = async (nuevaListaServicios) => {
    if (!userId) {
      throw new Error("No hay usuario autenticado.");
    }
    const docRef = doc(db, 'establecimientos', userId);
    await setDoc(docRef, {
      servicios: nuevaListaServicios
    }, { merge: true });
    
    setServicios(nuevaListaServicios);
  };

  const abrirModalCrear = () => {
    if (limite && servicios.length >= limite) { onLimite?.(`El plan Gratis permite ${limite} servicios. Con el plan Agenda agregas todos los que quieras.`); return; }
    setNombreServicio('');
    setDescripcionServicio('');
    setPrecioServicio('');
    setDuracionServicio('30');
    setColorServicio('#3b82f6');
    setFotoServicio(''); setRecomendado(false); setErrorForm('');
    setLimpieza('0'); setConAnticipo(false); setConReposo(false); setReposoDesde('15'); setReposoMin('20');
    setTipoConteo('independiente');
    setEditandoIndex(null);
    setModalAbierto(true);
  };

  const iniciarEdicion = (index) => {
    const serv = servicios[index];
    setNombreServicio(serv.nombre || '');
    setDescripcionServicio(serv.descripcion || '');
    setPrecioServicio(serv.precio || '');
    setDuracionServicio(String(serv.duracion || 30));
    setColorServicio(serv.color || '#3b82f6');
    setFotoServicio(serv.foto || ''); setRecomendado(Boolean(serv.recomendado)); setErrorForm(errorPrecio(serv.precio, moneda));
    setConAnticipo(Boolean(serv.anticipoObligatorio));
    setTipoConteo(serv.tipoConteo || '');
    setLimpieza(String(serv.limpieza || 0)); setConReposo(Boolean(serv.espera?.min)); setReposoDesde(String(serv.espera?.desde ?? 15)); setReposoMin(String(serv.espera?.min ?? 20));
    setEditandoIndex(index);
    setModalAbierto(true);
  };

  const handleGuardarServicio = async (e) => {
    e.preventDefault();
    if (!nombreServicio || !precioServicio) return;
    if (!tipoConteo) { setErrorForm('Elige si el servicio es independiente o complementario.'); return; }
    const errP = errorPrecio(precioServicio, moneda);
    if (errP) { setErrorForm(errP); return; }
    if (conReposo && Number(reposoDesde) + Number(reposoMin) >= (Number(duracionServicio) || 30)) { setErrorForm('El reposo debe terminar antes de que acabe el servicio. Aumenta la duración o acorta el reposo.'); return; }

    setLoading(true);
    setErrorMsg('');
    try {
      let nuevaLista = [...servicios];
      const objetoServicio = {
        id: editandoIndex !== null && servicios[editandoIndex]?.id ? servicios[editandoIndex].id : Date.now().toString(),
        nombre: nombreServicio.trim(),
        descripcion: descripcionServicio.trim(),
        precio: Number(precioServicio),
        duracion: Number(duracionServicio) || 30,
        color: colorServicio || '#3b82f6',
        foto: fotoServicio || '',
        recomendado: Boolean(recomendado),
        limpieza: Number(limpieza) || 0,
        espera: conReposo ? { desde: Number(reposoDesde) || 0, min: Number(reposoMin) || 0 } : null,
        anticipoObligatorio: Boolean(conAnticipo),
        tipoConteo,
        activo: editandoIndex !== null ? servicios[editandoIndex]?.activo !== false : true,
      };

      if (editandoIndex !== null) {
        nuevaLista[editandoIndex] = objetoServicio;
        setSuccessMsg('¡Servicio actualizado exitosamente!');
      } else {
        nuevaLista.push(objetoServicio);
        setSuccessMsg('¡Servicio guardado exitosamente!');
      }

      await guardarEnFirestore(nuevaLista);
      
      setModalAbierto(false);
      setNombreServicio('');
      setDescripcionServicio('');
      setPrecioServicio('');
      setDuracionServicio('30');
      setColorServicio('#3b82f6');
      setEditandoIndex(null);

      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      console.error(err);
      setErrorMsg('No se pudo guardar el servicio. Revisa tu conexión.');
      setTimeout(() => setErrorMsg(''), 3500);
    } finally {
      setLoading(false);
    }
  };

  // Habilitar o inhabilitar un servicio: los inhabilitados no salen en el enlace de reservas.
  const alternarActivo = async (index) => {
    const nueva = servicios.map((x, i) => (i === index ? { ...x, activo: x.activo === false } : x));
    try {
      await guardarEnFirestore(nueva);
      setSuccessMsg(nueva[index].activo ? 'Servicio habilitado' : 'Servicio inhabilitado: ya no sale en tu enlace');
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (err) {
      console.error(err);
      setErrorMsg('No se pudo cambiar el servicio.');
      setTimeout(() => setErrorMsg(''), 3000);
    }
  };

  const ejecutarEliminarUno = async () => {
    if (modalConfirmacionIndividual === null) return;
    try {
      const nuevaLista = servicios.filter((_, i) => i !== modalConfirmacionIndividual);
      await guardarEnFirestore(nuevaLista);
      setSeleccionados(seleccionados.filter(i => i !== modalConfirmacionIndividual));
      setSuccessMsg('Servicio eliminado correctamente.');
      setModalConfirmacionIndividual(null);
      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      setErrorMsg('No se pudo eliminar el servicio.');
      setTimeout(() => setErrorMsg(''), 3500);
    }
  };

  const toggleSeleccion = (index) => {
    if (seleccionados.includes(index)) {
      setSeleccionados(seleccionados.filter(i => i !== index));
    } else {
      setSeleccionados([...seleccionados, index]);
    }
  };

  const seleccionarTodos = () => {
    if (seleccionados.length === servicios.length) {
      setSeleccionados([]);
    } else {
      setSeleccionados(servicios.map((_, i) => i));
    }
  };

  const ejecutarEliminarSeleccionados = async () => {
    try {
      const nuevaLista = servicios.filter((_, index) => !seleccionados.includes(index));
      await guardarEnFirestore(nuevaLista);
      setSeleccionados([]);
      setModalConfirmacionMultiple(false);
      setSuccessMsg('Servicios seleccionados eliminados correctamente.');
      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      setErrorMsg('No se pudieron eliminar los servicios seleccionados.');
      setTimeout(() => setErrorMsg(''), 3500);
    }
  };

  return (
    <div className="space-y-3 animate-in fade-in duration-200 max-w-7xl mx-auto text-sm">
      
      {successMsg && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] flex gap-2 items-center shadow-xs"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />{successMsg}</div>}
      {errorMsg && <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[10px] flex gap-2 items-center shadow-xs"><AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />{errorMsg}</div>}

      {/* Cabecera de la Sección */}
      <div className="bg-white border border-blue-200/80 rounded-xl p-3 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-blue-600">Paso 1 · Servicios</p>
          <h3 className="text-base font-black text-blue-950 leading-tight">Tus servicios uno por uno</h3>
          <p className="text-xs text-slate-500 mt-0.5 max-w-md">Crea cada servicio con su precio, su tiempo y su color. Después, en el paso 2, puedes juntarlos en combos con precio especial.</p>
        </div>

        <div className="flex items-center gap-2">
          {seleccionados.length > 0 && (
            <button
              onClick={() => setModalConfirmacionMultiple(true)}
              className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 shadow-xs active:scale-95"
            >
              <Trash2 className="w-3 h-3" /> Eliminar ({seleccionados.length})
            </button>
          )}

          <button
            onClick={abrirModalCrear}
            className="bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-black px-3.5 py-1.5 rounded-lg text-[9px] uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-blue-500/20 active:scale-95 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Registrar Servicio
          </button>
        </div>
      </div>

      {/* Listado de Servicios Existentes */}
      <div className="bg-white border border-blue-200/80 rounded-xl p-3 sm:p-4 shadow-xs space-y-2">
        <div className="flex items-center justify-between pb-1.5 border-b border-blue-100">
          <div className="flex items-center gap-2">
            {servicios.length > 0 && (
              <button 
                onClick={seleccionarTodos}
                className="text-[9px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer flex items-center gap-1"
              >
                {seleccionados.length === servicios.length ? <CheckSquare className="w-3.5 h-3.5 text-blue-600" /> : <Square className="w-3.5 h-3.5 text-slate-400" />}
                <span>Seleccionar Todos</span>
              </button>
            )}
          </div>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{limite ? `${servicios.length} de ${limite} (plan Gratis)` : `Total: ${servicios.length}`}</span>
        </div>
        
        {servicios.length === 0 ? (
          <div className="text-center py-8 text-slate-400 space-y-1">
            <Scissors className="w-6 h-6 mx-auto opacity-30 text-blue-500" />
            <p className="font-bold text-slate-600 text-[10px]">No hay servicios registrados todavía.</p>
          </div>
        ) : (
          /* GRID ULTRA COMPACTO: 2 COLUMNAS EN TLFN, 5 EN PC */
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
            {servicios.map((serv, index) => {
              const seleccionado = seleccionados.includes(index);
              return (
                <div 
                  key={serv.id || index} 
                  className={`p-2 rounded-lg border transition-all flex flex-col justify-between gap-1.5 relative overflow-hidden shadow-2xs ${serv.activo === false ? 'opacity-60 grayscale-[.4] ' : ''}${
                    seleccionado ? 'bg-blue-50/70 border-blue-300' : 'bg-gradient-to-br from-blue-50/20 to-white border-blue-100 hover:border-blue-200'
                  }`}
                >
                  <div 
                    style={{ backgroundColor: serv.color || '#3b82f6' }} 
                    className="absolute left-0 top-0 bottom-0 w-1" 
                  />

                  <div className="space-y-0.5 pl-1">
                    <div className="flex items-start justify-between gap-1">
                      <p className="font-black text-slate-900 text-[11px] leading-tight truncate">{serv.nombre}</p>
                      <button 
                        type="button" 
                        onClick={() => toggleSeleccion(index)}
                        className="text-blue-600 cursor-pointer shrink-0"
                      >
                        {seleccionado ? <CheckSquare className="w-3.5 h-3.5 text-blue-600" /> : <Square className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />}
                      </button>
                    </div>

                    {serv.foto && <img src={serv.foto} alt="" className="w-full h-16 object-cover rounded-md" />}
                    {serv.recomendado && <span className="inline-flex items-center gap-0.5 text-[8px] font-black text-amber-700 bg-amber-100 rounded-full px-1.5 py-0.5"><Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" /> Recomendado</span>}
                    {serv.tipoConteo === 'independiente' && <span className="inline-flex items-center text-[8px] font-black text-blue-800 bg-blue-100 rounded-full px-1.5 py-0.5 mr-0.5">Independiente</span>}
                    {serv.tipoConteo === 'complementario' && <span className="inline-flex items-center text-[8px] font-black text-fuchsia-800 bg-fuchsia-100 rounded-full px-1.5 py-0.5 mr-0.5">Complementario</span>}
                    {!serv.tipoConteo && <span className="inline-flex items-center text-[8px] font-black text-slate-600 bg-slate-100 ring-1 ring-dashed ring-slate-300 rounded-full px-1.5 py-0.5 mr-0.5">Sin clasificar</span>}
                    {serv.anticipoObligatorio && <span className="inline-flex items-center text-[8px] font-black text-orange-800 bg-orange-100 rounded-full px-1.5 py-0.5 ml-0.5">Anticipo obligatorio</span>}
                    {serv.activo === false && <span className="inline-flex items-center text-[8px] font-black text-slate-600 bg-slate-200 rounded-full px-1.5 py-0.5 ml-0.5">Oculto para clientes</span>}
                    {serv.descripcion && (
                      <p className="text-[8px] text-slate-500 leading-tight line-clamp-1">{serv.descripcion}</p>
                    )}
                    {precioBajo(serv, moneda) && (
                      <button type="button" onClick={() => iniciarEdicion(index)} className="w-full text-left text-[8.5px] font-black text-red-700 bg-red-50 ring-1 ring-red-200 rounded-md px-1.5 py-1 cursor-pointer">⚠ Precio incorrecto en {moneda}: corrígelo</button>
                    )}
                  </div>

                  <div className="pt-1 border-t border-slate-100/80 flex items-center justify-between pl-1 gap-1">
                    <div className="flex flex-col text-[9px] font-black leading-tight text-blue-700">
                      <span>${Number(serv.precio)?.toLocaleString()}</span>
                      <span className="text-[7.5px] font-normal text-slate-400">⏱️ {serv.duracion}m</span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => alternarActivo(index)}
                        role="switch" aria-checked={serv.activo !== false}
                        title={serv.activo === false ? 'Habilitar servicio' : 'Inhabilitar servicio'}
                        aria-label={serv.activo === false ? `Habilitar ${serv.nombre}` : `Inhabilitar ${serv.nombre}`}
                        className={`w-7 h-4 rounded-full relative cursor-pointer transition mr-0.5 ${serv.activo === false ? 'bg-slate-300' : 'bg-emerald-500'}`}
                      ><span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${serv.activo === false ? 'left-0.5' : 'left-3.5'}`} /></button>
                      <button
                        onClick={() => iniciarEdicion(index)}
                        className="bg-sky-50 hover:bg-sky-100 text-sky-600 border border-sky-200 p-1 rounded-md cursor-pointer transition-all"
                        title="Editar"
                      >
                        <Edit3 className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={() => setModalConfirmacionIndividual(index)}
                        className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 p-1 rounded-md cursor-pointer transition-all"
                        title="Eliminar"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CombosEditor userId={userId} servicios={servicios} combos={combos} onCambio={setCombos} />

      {/* MODAL: GUARDAR / EDITAR SERVICIO */}
      {modalAbierto && (
        <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-blue-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="px-4 py-3 border-b border-blue-100 bg-blue-50 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-blue-600" />
                <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs">
                  {editandoIndex !== null ? 'Editar Servicio' : 'Nuevo Servicio'}
                </h3>
              </div>
              <button 
                onClick={() => setModalAbierto(false)}
                className="w-6 h-6 rounded-lg bg-white border border-blue-200 text-slate-500 hover:text-red-600 flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleGuardarServicio} className="p-4 space-y-3">
              <div className="space-y-1">
                <label className="block text-[9px] font-bold text-slate-600 uppercase">Nombre</label>
                <input 
                  type="text"
                  required
                  placeholder="Ej. Corte Clásico & Barba"
                  value={nombreServicio}
                  onChange={(e) => setNombreServicio(e.target.value)}
                  className="w-full bg-blue-50/50 border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-600 uppercase">Precio ({moneda})</label>
                  <input 
                    type="number"
                    required
                    placeholder="Ej. 35000"
                    value={precioServicio}
                    onChange={(e) => { setPrecioServicio(e.target.value); setErrorForm(''); }}
                    className="w-full bg-blue-50/50 border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-600 uppercase">Duración</label>
                  <select
                    value={duracionServicio}
                    onChange={(e) => setDuracionServicio(e.target.value)}
                    className="w-full bg-blue-50/50 border border-blue-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value="15">15 Min</option>
                    <option value="30">30 Min</option>
                    <option value="45">45 Min</option>
                    <option value="60">60 Min</option>
                    <option value="70">70 Min</option>
                    <option value="80">80 Min</option>
                    <option value="90">90 Min</option>
                    <option value="100">100 Min</option>
                    <option value="120">120 Min</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 ring-1 ring-slate-200 p-2.5 space-y-2">
                <p className="text-[9px] font-bold text-slate-600 uppercase">Tiempos de la agenda</p>
                <div className="grid grid-cols-2 gap-2 items-end">
                  <label className="space-y-1 block">
                    <span className="block text-[9px] font-bold text-slate-500">Limpieza después</span>
                    <select value={limpieza} onChange={(e) => setLimpieza(e.target.value)} aria-label="Tiempo de limpieza" className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-600 cursor-pointer">
                      {[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={String(m)}>{m ? `${m} min` : 'Sin limpieza'}</option>)}
                    </select>
                  </label>
                  <button type="button" onClick={() => setConReposo((v) => !v)} className={`h-[30px] rounded-lg text-[10px] font-black cursor-pointer ${conReposo ? 'bg-violet-600 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>{conReposo ? '✓ Tiene reposo' : 'Tiene reposo (tinte…)'}</button>
                </div>
                {conReposo && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 block"><span className="block text-[9px] font-bold text-slate-500">Reposo empieza a los</span>
                      <select value={reposoDesde} onChange={(e) => setReposoDesde(e.target.value)} aria-label="Inicio del reposo" className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none cursor-pointer">{[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={String(m)}>{m} min</option>)}</select></label>
                    <label className="space-y-1 block"><span className="block text-[9px] font-bold text-slate-500">Reposo dura</span>
                      <select value={reposoMin} onChange={(e) => setReposoMin(e.target.value)} aria-label="Duración del reposo" className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none cursor-pointer">{[10, 15, 20, 25, 30, 40, 45, 60].map((m) => <option key={m} value={String(m)}>{m} min</option>)}</select></label>
                  </div>
                )}
                <p className="text-[9px] text-slate-500 leading-snug">La limpieza bloquea al profesional después del servicio sin cobrarse. En el reposo queda libre para atender otra cita corta.</p>
              </div>

              <div className="rounded-xl p-2.5 ring-1 ring-slate-200 bg-white space-y-1.5">
                <span className="block text-[11px] font-black text-slate-900">¿Cómo se cuenta este servicio?</span>
                <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Tipo de servicio">
                  {[
                    ['independiente', 'Independiente', 'Cada uno suma 1 servicio (ej. 3 cortes = 3)', 'bg-blue-600 ring-blue-600'],
                    ['complementario', 'Complementario', 'Acompaña a otro y no suma al conteo', 'bg-fuchsia-600 ring-fuchsia-600'],
                  ].map(([id, t, d, c]) => (
                    <button key={id} type="button" role="radio" aria-checked={tipoConteo === id} onClick={() => { setTipoConteo(id); setErrorForm(''); }}
                      className={`text-left rounded-lg px-2 py-1.5 ring-1 cursor-pointer transition ${tipoConteo === id ? `${c} text-white` : 'bg-slate-50 ring-slate-200 text-slate-800'}`}>
                      <span className="block text-[11px] font-black">{t}</span>
                      <span className={`block text-[9px] leading-snug ${tipoConteo === id ? 'text-white/85' : 'text-slate-500'}`}>{d}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" onClick={() => setConAnticipo((v) => !v)} className={`w-full text-left rounded-xl p-2.5 ring-1 flex items-start gap-2 cursor-pointer ${conAnticipo ? 'bg-amber-50 ring-amber-300' : 'bg-white ring-slate-200'}`}>
                <span className={`mt-0.5 w-8 h-4.5 rounded-full relative shrink-0 transition ${conAnticipo ? 'bg-amber-500' : 'bg-slate-300'}`}><span className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-all ${conAnticipo ? 'left-4' : 'left-0.5'}`} /></span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-black text-slate-900">Anticipo obligatorio</span>
                  <span className="block text-[9px] text-slate-500 leading-snug">Este servicio solo se reserva pagando el anticipo de tu perfil (Ajustes) y subiendo el comprobante.</span>
                </span>
              </button>

              {errorForm && <p className="text-[11px] font-bold text-red-700 bg-red-50 ring-1 ring-red-200 rounded-lg px-2.5 py-2">{errorForm}</p>}

              <div className="grid grid-cols-[auto_1fr] gap-2.5 items-center">
                <label className="relative w-20 h-20 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 flex flex-col items-center justify-center text-[8px] font-bold text-blue-700 cursor-pointer overflow-hidden">
                  {fotoServicio ? <img src={fotoServicio} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <><ImagePlus className="w-5 h-5 mb-0.5" /> Foto</>}
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFotoServicio(await comprimirFoto(f, 420, 0.62)); }} />
                </label>
                <div className="space-y-1.5">
                  <p className="text-[9px] text-slate-500 leading-snug">Foto opcional: los servicios con foto se ven en el catálogo de tus clientes.</p>
                  {fotoServicio && <button type="button" onClick={() => setFotoServicio('')} className="text-[9px] font-bold text-red-600 cursor-pointer">Quitar foto</button>}
                  <button type="button" onClick={() => setRecomendado((v) => !v)} className={`flex items-center gap-1.5 text-[10px] font-black rounded-lg px-2.5 py-1.5 cursor-pointer ${recomendado ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300' : 'bg-slate-100 text-slate-600'}`}>
                    <Star className={`w-3.5 h-3.5 ${recomendado ? 'fill-amber-500 text-amber-500' : ''}`} /> {recomendado ? 'Recomendado: sale primero' : 'Marcar como recomendado'}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-bold text-slate-600 uppercase">Descripción</label>
                <textarea 
                  rows="2"
                  placeholder="Ej. Incluye lavado, corte y perfilado."
                  value={descripcionServicio}
                  onChange={(e) => setDescripcionServicio(e.target.value)}
                  className="w-full bg-blue-50/50 border border-blue-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <Palette className="w-3 h-3 text-blue-600" /> Color Distintivo
                </label>
                <div className="flex items-center gap-1.5 pt-0.5">
                  {coloresDisponibles.map((col) => (
                    <button
                      key={col.hex}
                      type="button"
                      onClick={() => setColorServicio(col.hex)}
                      style={{ backgroundColor: col.hex }}
                      className={`w-6 h-6 rounded-full transition-all cursor-pointer shadow-xs ${
                        colorServicio === col.hex ? 'ring-2 ring-offset-2 ring-blue-600 scale-105' : 'opacity-80 hover:opacity-100'
                      }`}
                      title={col.nombre}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-xs uppercase cursor-pointer border border-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-black px-4 py-1.5 rounded-lg text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-blue-500/20 active:scale-95"
                >
                  {loading ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ALERTA CONFIRMACIÓN INDIVIDUAL */}
      {modalConfirmacionIndividual !== null && (
        <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-red-200 rounded-xl w-full max-w-xs overflow-hidden shadow-2xl p-4 text-center space-y-3">
            <div className="w-10 h-10 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="space-y-1">
              <h3 className="font-black text-slate-900 uppercase text-xs">Eliminar Servicio</h3>
              <p className="text-[10px] text-slate-600 leading-relaxed">
                ¿Eliminar <strong className="text-slate-900">{servicios[modalConfirmacionIndividual]?.nombre}</strong>?
              </p>
            </div>

            <div className="flex gap-1.5 pt-1">
              <button 
                onClick={() => setModalConfirmacionIndividual(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-1.5 rounded-lg text-[9px] uppercase transition-all cursor-pointer border border-slate-200"
              >
                Cancelar
              </button>
              <button 
                onClick={ejecutarEliminarUno}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-black py-1.5 rounded-lg text-[9px] uppercase transition-all cursor-pointer shadow-md active:scale-95"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ALERTA CONFIRMACIÓN MÚLTIPLE */}
      {modalConfirmacionMultiple && (
        <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-red-200 rounded-xl w-full max-w-xs overflow-hidden shadow-2xl p-4 text-center space-y-3">
            <div className="w-10 h-10 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="space-y-1">
              <h3 className="font-black text-slate-900 uppercase text-xs">Eliminar Selección</h3>
              <p className="text-[10px] text-slate-600 leading-relaxed">
                ¿Eliminar los <strong className="text-slate-900">{seleccionados.length} servicios</strong> seleccionados?
              </p>
            </div>

            <div className="flex gap-1.5 pt-1">
              <button 
                onClick={() => setModalConfirmacionMultiple(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-1.5 rounded-lg text-[9px] uppercase transition-all cursor-pointer border border-slate-200"
              >
                Cancelar
              </button>
              <button 
                onClick={ejecutarEliminarSeleccionados}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-black py-1.5 rounded-lg text-[9px] uppercase transition-all cursor-pointer shadow-md active:scale-95"
              >
                Eliminar Todo
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}