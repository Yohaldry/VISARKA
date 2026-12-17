import { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Clock3, ImagePlus, Loader2, Lock, MessageCircle, Scissors, Send, Store, X, XCircle } from 'lucide-react';
import { comprimirFoto, enviarSolicitud } from './solicitudesRol';
import { nombreCompleto } from './cuentaCliente';
import ElegirPais from '../components/ubicacion/ElegirPais';
import { paisDe } from '../components/ubicacion/moneda';

const WHATSAPP_SOPORTE = '573332548430';
const claseCampo = 'w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3.5 py-3 text-[16px] sm:text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white';
const Campo = ({ etiqueta, children }) => <label className="block"><span className="block text-xs font-bold text-slate-600 mb-1">{etiqueta}</span>{children}</label>;

const TITULOS = { barbero: 'Ser barbero en VISARKA', establecimiento: 'Registrar mi barbería' };

// Ventana del cliente para pedir un rol (barbero o barbería) y ver en qué va su solicitud.
export default function SolicitudRol({ rol, estado = 'ninguna', motivo = '', usuario, perfil, onCerrar, onEnviada }) {
  const [enviada, setEnviada] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState(() => ({
    nombre: nombreCompleto(perfil) || '', telefono: perfil?.telefono || '', pais: perfil?.pais ? paisDe(perfil.pais).id : '', ciudad: 'Bogotá D.C.',
    fotos: ['', '', ''], logo: '', nombreBarberia: '', whatsapp: perfil?.telefono || '', direccion: '', zona: '',
  }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  // Si sus datos de cliente llegan después de abrir la ventana, se completan los vacíos.
  useEffect(() => {
    if (!perfil) return;
    setF((x) => ({ ...x, pais: x.pais || (perfil.pais ? paisDe(perfil.pais).id : ''), nombre: x.nombre || nombreCompleto(perfil), telefono: x.telefono || perfil.telefono || '', whatsapp: x.whatsapp || perfil.telefono || '' }));
  }, [perfil]);
  const Icono = rol === 'barbero' ? Scissors : Store;

  const elegir = async (ev, guardar) => {
    const archivo = ev.target.files?.[0];
    ev.target.value = '';
    if (!archivo) return;
    try { guardar(await comprimirFoto(archivo, 800, 0.66)); } catch { setError('No pudimos leer esa foto. Prueba con otra.'); }
  };

  const enviar = async () => {
    setError('');
    const faltan = [];
    if (!f.nombre.trim()) faltan.push('tu nombre');
    if (f.telefono.replace(/\D/g, '').length < 7) faltan.push('tu celular');
    if (!f.pais) faltan.push('tu país (verificado con GPS)');
    if (rol === 'barbero' && f.fotos.some((x) => !x)) faltan.push('las 3 fotos de tus cortes');
    if (rol === 'establecimiento') {
      if (!f.logo) faltan.push('el logo');
      if (!f.nombreBarberia.trim()) faltan.push('el nombre de la barbería');
      if (f.whatsapp.replace(/\D/g, '').length < 7) faltan.push('el WhatsApp');
      if (!f.direccion.trim()) faltan.push('la dirección');
      if (!f.ciudad.trim()) faltan.push('la ciudad');
    }
    if (faltan.length) return setError(`Te falta: ${faltan.join(', ')}.`);
    const moneda = paisDe(f.pais).moneda;
    const comunes = { nombre: f.nombre.trim(), telefono: f.telefono.replace(/\D/g, ''), pais: f.pais, moneda, ciudad: f.ciudad.trim() };
    const datos = rol === 'barbero'
      ? { ...comunes, fotos: f.fotos }
      : { ...comunes, logo: f.logo, nombreBarberia: f.nombreBarberia.trim(), whatsapp: f.whatsapp.replace(/\D/g, ''), direccion: f.direccion.trim(), zona: f.zona.trim() };
    if (JSON.stringify(datos).length > 900000) return setError('Las fotos pesan demasiado. Elige fotos más livianas.');
    setCargando(true);
    try {
      await enviarSolicitud(usuario, rol, datos);
      setEnviada(true);
      onEnviada?.();
    } catch (e) {
      console.error(e);
      setError('No pudimos enviar tu solicitud. Revisa tu internet e inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const vista = enviada || estado === 'pendiente' ? 'pendiente' : estado === 'inhabilitado' ? 'inhabilitado' : 'form';

  return (
    <div className="vk-capa fixed inset-0 z-[90] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-label={TITULOS[rol]} className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl">
        <div className="sticky top-0 z-10 bg-vk-intenso text-white px-5 pt-5 pb-4 rounded-t-[2rem] sm:rounded-t-[2rem]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center shrink-0"><Icono size={21} /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-cyan-200">Solicitud</p>
                <h2 className="text-lg font-black leading-tight">{TITULOS[rol]}</h2>
              </div>
            </div>
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer shrink-0"><X size={17} /></button>
          </div>
        </div>

        {vista === 'pendiente' && (
          <div className="p-6 text-center">
            <span className="w-16 h-16 rounded-full bg-amber-50 ring-8 ring-amber-50/60 text-amber-600 flex items-center justify-center mx-auto"><Clock3 size={30} /></span>
            <p className="text-xl font-black text-slate-900 mt-4">{enviada ? '¡Solicitud enviada!' : 'Pendiente por aprobar'}</p>
            <p className="text-sm text-slate-500 mt-1.5 max-w-xs mx-auto">VISARKA está revisando tu solicitud. Cuando la aprueben, aquí mismo verás <b>Aprobado</b> y podrás pasar a tu panel.</p>
            <button type="button" onClick={onCerrar} className="vk-presion w-full mt-6 bg-slate-900 text-white font-extrabold py-3.5 rounded-2xl cursor-pointer">Entendido</button>
          </div>
        )}

        {vista === 'inhabilitado' && (
          <div className="p-6 text-center">
            <span className="w-16 h-16 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center mx-auto"><Lock size={28} /></span>
            <p className="text-xl font-black text-slate-900 mt-4">Cuenta inhabilitada</p>
            <p className="text-sm text-slate-500 mt-1.5">{motivo || 'VISARKA inhabilitó esta cuenta.'} Escríbele a soporte para revisarlo.</p>
            <a href={`https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent('Hola VISARKA, mi cuenta está inhabilitada. ¿Me ayudan?')}`} target="_blank" rel="noreferrer" className="vk-presion w-full mt-6 bg-emerald-500 text-white font-extrabold py-3.5 rounded-2xl flex items-center justify-center gap-2"><MessageCircle size={17} /> Soporte por WhatsApp</a>
          </div>
        )}

        {vista === 'form' && (
          <div className="p-5 space-y-4">
            {estado === 'rechazado' && (
              <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-3.5 flex gap-2.5">
                <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <div><p className="text-sm font-extrabold text-rose-800">Tu solicitud anterior no fue aprobada</p>{motivo && <p className="text-xs text-rose-700 mt-0.5">Motivo: {motivo}</p>}<p className="text-xs text-rose-700 mt-0.5">Corrígela y envíala de nuevo.</p></div>
              </div>
            )}
            <p className="text-sm text-slate-600">
              {rol === 'barbero'
                ? 'Sube 3 fotos de cortes que hayas hecho tú. VISARKA las revisa y, al aprobarte, tu panel de barbero se activa con esta misma cuenta.'
                : 'Cuéntanos de tu barbería. VISARKA revisa los datos y, al aprobarla, el panel de tu barbería se activa con esta misma cuenta.'}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <Campo etiqueta="Tu nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseCampo} /></Campo>
              <Campo etiqueta="Tu celular"><input inputMode="tel" value={f.telefono} onChange={(e) => set('telefono', e.target.value)} className={claseCampo} /></Campo>
            </div>

            {rol === 'barbero' && (
              <div>
                <span className="block text-xs font-bold text-slate-600 mb-1.5">Fotos de 3 cortes tuyos</span>
                <div className="grid grid-cols-3 gap-2">
                  {f.fotos.map((foto, i) => (
                    <label key={i} aria-label={`Foto del corte ${i + 1}`} className={`relative aspect-[3/4] rounded-2xl overflow-hidden cursor-pointer flex flex-col items-center justify-center text-center ${foto ? 'ring-2 ring-emerald-400' : 'bg-slate-50 ring-1 ring-dashed ring-slate-300 hover:ring-sky-400'}`}>
                      {foto ? <img src={foto} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <><Camera size={22} className="text-slate-400" /><span className="text-[11px] font-bold text-slate-500 mt-1">Corte {i + 1}</span></>}
                      {foto && <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center"><CheckCircle2 size={14} /></span>}
                      <input type="file" accept="image/*" className="sr-only" onChange={(e) => elegir(e, (x) => setF((v) => ({ ...v, fotos: v.fotos.map((y, j) => (j === i ? x : y)) })))} />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {rol === 'establecimiento' && (
              <>
                <label className="flex items-center gap-3.5 cursor-pointer">
                  <span className={`w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 ${f.logo ? 'ring-2 ring-emerald-400' : 'bg-slate-50 ring-1 ring-dashed ring-slate-300'}`}>
                    {f.logo ? <img src={f.logo} alt="Logo" className="w-full h-full object-cover" /> : <ImagePlus size={24} className="text-slate-400" />}
                  </span>
                  <span><span className="block text-sm font-extrabold text-slate-900">Logo o foto de la barbería</span><span className="block text-xs text-slate-500">{f.logo ? 'Toca para cambiarlo' : 'Toca para subirlo'}</span></span>
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => elegir(e, (x) => set('logo', x))} />
                </label>
                <Campo etiqueta="Nombre de la barbería"><input value={f.nombreBarberia} onChange={(e) => set('nombreBarberia', e.target.value)} placeholder="Ej: Barbería Lords" className={claseCampo} /></Campo>
                <Campo etiqueta="WhatsApp de la barbería"><input inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="300 123 4567" className={claseCampo} /></Campo>
                <Campo etiqueta="Dirección"><input value={f.direccion} onChange={(e) => set('direccion', e.target.value)} placeholder="Ej: Calle 85 # 15-20" className={claseCampo} /></Campo>
                <div className="grid grid-cols-2 gap-2.5">
                  <Campo etiqueta="Barrio"><input value={f.zona} onChange={(e) => set('zona', e.target.value)} placeholder="Ej: Chapinero" className={claseCampo} /></Campo>
                  <Campo etiqueta="Ciudad"><input value={f.ciudad} onChange={(e) => set('ciudad', e.target.value)} className={claseCampo} /></Campo>
                </div>
              </>
            )}

            <div className={rol === 'barbero' ? 'grid grid-cols-2 gap-2.5' : 'space-y-2.5'}>
              <div className={rol === 'barbero' ? 'col-span-2' : ''}><ElegirPais valor={f.pais} titulo="País y moneda" onCambiar={(p) => set('pais', p.id)} /></div>
              {rol === 'barbero' && <Campo etiqueta="Ciudad"><input value={f.ciudad} onChange={(e) => set('ciudad', e.target.value)} className={claseCampo} /></Campo>}
            </div>

            {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
            <button type="button" onClick={enviar} disabled={cargando} className="vk-presion w-full bg-vk text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
              {cargando ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />} Enviar solicitud
            </button>
            <p className="text-[11px] text-slate-400 text-center pb-[env(safe-area-inset-bottom)]">Usas tu misma cuenta de cliente: {usuario?.email}</p>
          </div>
        )}
      </div>
    </div>
  );
}
