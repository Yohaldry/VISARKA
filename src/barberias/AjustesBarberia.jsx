import React, { useState } from 'react';
import SelectorUbicacion from '../components/ubicacion/SelectorUbicacion';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { Camera, Check, Copy, ExternalLink, Loader2, Store, Clock3, Link2, LocateFixed, UserRound, ShieldCheck, Landmark, Plus, Trash2 } from 'lucide-react';
import { TIPOS_CUENTA, metodoDe, metodosDePais } from './metodosPago';
import { OPCIONES_ANTICIPACION, OPCIONES_CANCELAR, OPCIONES_DIAS, OPCIONES_INTERVALO, reglasDe } from './agendaPro';
import { faltantesBarberia } from '../components/perfilCompleto';
import { CATEGORIAS } from './categorias';
import { urlBarberia } from './enlaceBarberia';
import { db } from '../components/firebase';
import { DIAS, HORARIO_DEFECTO } from './utilBarberia';
import { Boton, Campo, Encabezado, claseInput } from './ui';
import { REDES, normalizarRed } from '../components/redesSociales';

export default function AjustesBarberia({ uid, establecimiento, activos = [], onAviso, onSalir }) {
  const [f, setF] = useState(() => ({
    nombre: establecimiento.nombre || '', whatsapp: establecimiento.whatsapp || establecimiento.telefono || '',
    direccion: establecimiento.direccion || '', ciudad: establecimiento.ciudad || 'Bogotá', pais: establecimiento.pais || 'Colombia', estado: establecimiento.estado || '',
    categoria: establecimiento.categoria || 'barberia',
  }));
  const [horario, setHorario] = useState(() => ({ ...HORARIO_DEFECTO, ...(establecimiento.horarioBarberia || {}) }));
  const [guardando, setGuardando] = useState(false);
  const [ubicacion, setUbicacion] = useState(establecimiento.ubicacion || null);
  const [ubicando, setUbicando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [foto, setFoto] = useState(establecimiento.foto || '');
  const [redes, setRedes] = useState(() => ({ ...(establecimiento.redes || {}) }));
  const [reglas, setReglas] = useState(() => reglasDe(establecimiento));
  const setRegla = (k, v) => setReglas((r) => ({ ...r, [k]: v }));
  const setAnticipo = (k, v) => setReglas((r) => ({ ...r, anticipo: { ...r.anticipo, [k]: v } }));
  const [metodos, setMetodos] = useState(() => (Array.isArray(establecimiento.metodosPago) ? establecimiento.metodosPago : []));
  const setMetodo = (i, k, v) => setMetodos((l) => l.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  // Foto o logo: se reduce a 480 px para que cargue rápido.
  const elegirFoto = (ev) => {
    const archivo = ev.target.files?.[0];
    if (!archivo) return;
    const img = new Image();
    img.onload = () => {
      const lado = 480;
      const k = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      setFoto(c.toDataURL('image/jpeg', 0.82));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(archivo);
  };
  const faltan = faltantesBarberia({ ...establecimiento, ...f, foto, horarioBarberia: horario, ubicacion }, activos.length);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setDia = (id, k, v) => setHorario((h) => ({ ...h, [id]: { ...h[id], [k]: v } }));
  const enlace = urlBarberia({ ...establecimiento, id: uid });

  const guardar = async () => {
    if (!f.nombre.trim()) return onAviso('Escribe el nombre de la barbería.');
    setGuardando(true);
    try {
      await updateDoc(doc(db, 'establecimientos', uid), {
        nombre: f.nombre.trim(), whatsapp: f.whatsapp.replace(/\D/g, ''), direccion: f.direccion.trim(), ciudad: f.ciudad.trim(), estado: f.estado || '', pais: f.pais, categoria: f.categoria, foto,
        horarioBarberia: horario, ...(ubicacion ? { ubicacion } : {}),
        reglasReserva: { anticipacionMin: Number(reglas.anticipacionMin) || 0, diasMax: Number(reglas.diasMax) || 60, intervalo: Number(reglas.intervalo) || 30, cancelarHoras: Number(reglas.cancelarHoras) || 0, anticipo: { activo: Boolean(reglas.anticipo.activo), porcentaje: Number(reglas.anticipo.porcentaje) || 30, desde: Number(reglas.anticipo.desde) || 0 } },
        metodosPago: metodos.filter((m) => m.tipo && String(m.dato || '').trim()).map((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, String(v || '').trim().slice(0, 120)]).filter(([, v]) => v))),
        redes: Object.fromEntries(REDES.map((r) => [r.id, normalizarRed(r.id, redes[r.id])]).filter(([, v]) => v)),
      });
      // Los productos ya publicados toman el nombre y el WhatsApp nuevos.
      const productos = await getDocs(query(collection(db, 'marketplace'), where('establecimientoId', '==', uid)));
      await Promise.all(productos.docs.map((d) => updateDoc(d.ref, { establecimientoNombre: f.nombre.trim(), whatsapp: f.whatsapp.replace(/\D/g, '') })));
      onAviso('Ajustes guardados');
    } catch (e) { console.error(e); onAviso('No se pudieron guardar los ajustes.'); } finally { setGuardando(false); }
  };

  // Ubicación exacta para que los clientes cercanos encuentren la barbería.
  const tomarUbicacion = () => {
    if (!navigator.geolocation) return onAviso('Este dispositivo no permite obtener la ubicación.');
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const u = { lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) };
        setUbicacion(u);
        try { await updateDoc(doc(db, 'establecimientos', uid), { ubicacion: u }); onAviso('Ubicación guardada: los clientes cercanos ya te ven'); } catch (e) { console.error(e); onAviso('No se pudo guardar la ubicación.'); }
        setUbicando(false);
      },
      () => { setUbicando(false); onAviso('Activa el permiso de ubicación del navegador.'); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const copiar = async () => {
    try { await navigator.clipboard.writeText(enlace); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* sin portapapeles */ }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <Encabezado titulo="Ajustes" texto="Datos de tu barbería, horario de atención y enlace de reservas.">
        <Boton onClick={guardar} disabled={guardando}>{guardando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton>
      </Encabezado>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Store size={16} className="text-blue-600" /> Tu barbería</h2>
        <div className="flex items-center gap-3">
          <label className="vk-presion relative w-20 h-20 rounded-2xl bg-slate-100 ring-1 ring-slate-200 overflow-hidden flex items-center justify-center cursor-pointer shrink-0">
            {foto ? <img src={foto} alt="Foto de la barbería" className="w-full h-full object-cover" /> : <Camera size={22} className="text-slate-400" />}
            <input type="file" accept="image/*" onChange={elegirFoto} className="sr-only" />
          </label>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900">Foto o logo</p>
            <p className="text-xs text-slate-500">Toca el recuadro para {foto ? 'cambiarla' : 'subirla'}. Así te ven los clientes en la página principal.</p>
          </div>
        </div>
        <p className={`text-xs font-semibold rounded-2xl px-3 py-2 ${faltan.length ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'}`}>
          {faltan.length ? `Para que tu link de reserva funcione y salgas en la web de VISARKA te falta: ${faltan.join(', ')}.` : '✓ Tu perfil está completo: sales en la web de VISARKA y tu link de reserva funciona (recuerda tocar Guardar).'}
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} className={claseInput} /></Campo>
          <Campo etiqueta="Categoría" ayuda="Los clientes filtran por categoría al buscar establecimientos."><select value={f.categoria} onChange={(e) => set('categoria', e.target.value)} className={claseInput}>{CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}</select></Campo>
          <Campo etiqueta="WhatsApp" ayuda="Lo usan los clientes para pedir tus productos."><input inputMode="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="300 123 4567" className={claseInput} /></Campo>
          <Campo etiqueta="Dirección"><input value={f.direccion} onChange={(e) => set('direccion', e.target.value)} className={claseInput} /></Campo>
          <div className="sm:col-span-2">
            <SelectorUbicacion valor={{ pais: f.pais, estado: f.estado, ciudad: f.ciudad }} onCambiar={(u) => setF((x) => ({ ...x, pais: u.pais, estado: u.estado, ciudad: u.ciudad }))} />
            <p className="text-[11px] text-slate-500 mt-1">El país define la moneda de tus precios y tus métodos de pago.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-slate-50 rounded-2xl px-3 py-2.5">
          <span className="text-xs text-slate-600 flex-1 min-w-[12rem]">
            {ubicacion ? <>Ubicación en el mapa guardada <b>({ubicacion.lat.toFixed(4)}, {ubicacion.lng.toFixed(4)})</b>. Apareces en “Barberías cerca de ti”.</> : <b className="text-amber-800">Obligatorio: estando dentro de tu barbería, toca “Usar mi ubicación”. Sin ella no sales en el mapa ni en la web.</b>}
          </span>
          <Boton variante="borde" onClick={tomarUbicacion} disabled={ubicando}>{ubicando ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />} {ubicacion ? 'Actualizar ubicación' : 'Usar mi ubicación'}</Boton>
        </div>
        <p className="text-xs text-slate-500">Correo de acceso: <b>{establecimiento.email || '—'}</b></p>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900">Redes sociales</h2>
        <p className="text-xs text-slate-500 mt-0.5">Pega el enlace o tu @usuario. Aparecen como botones en tu página de reservas; las que dejes vacías no se muestran.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          {REDES.map((r) => (
            <Campo key={r.id} etiqueta={r.nombre}>
              <input value={redes[r.id] || ''} onChange={(e) => setRedes((x) => ({ ...x, [r.id]: e.target.value }))} placeholder={r.ejemplo} inputMode="url" autoCapitalize="none" className={claseInput} />
            </Campo>
          ))}
        </div>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Clock3 size={16} className="text-blue-600" /> Horario de atención</h2>
        <p className="text-xs text-slate-500 mt-0.5">Es el horario base. Los turnos de cada barbero se ajustan en Equipo.</p>
        <div className="space-y-1.5 mt-3">
          {DIAS.map((d) => {
            const h = horario[d.id];
            return (
              <div key={d.id} className={`flex items-center gap-2 rounded-2xl px-2.5 py-2 ${h.abierto !== false ? 'bg-blue-50/50 ring-1 ring-blue-100' : 'bg-slate-50 ring-1 ring-slate-200'}`}>
                <button type="button" role="switch" aria-checked={h.abierto !== false} aria-label={`Abierto el ${d.id}`} onClick={() => setDia(d.id, 'abierto', h.abierto === false)} className={`w-10 h-6 rounded-full p-1 flex items-center shrink-0 cursor-pointer transition-colors ${h.abierto !== false ? 'bg-blue-600' : 'bg-slate-300'}`}>
                  <span className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${h.abierto !== false ? 'translate-x-4' : ''}`} />
                </button>
                <span className="w-10 text-sm font-extrabold text-slate-800">{d.corto}</span>
                {h.abierto !== false ? (
                  <span className="flex items-center gap-1.5 ml-auto">
                    <input type="time" value={h.inicio} onChange={(e) => setDia(d.id, 'inicio', e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-lg px-2 py-1 text-[16px] sm:text-sm w-[6.5rem]" aria-label={`Abre ${d.id}`} />
                    <span className="text-slate-400 text-xs">a</span>
                    <input type="time" value={h.fin} onChange={(e) => setDia(d.id, 'fin', e.target.value)} className="bg-white ring-1 ring-slate-200 rounded-lg px-2 py-1 text-[16px] sm:text-sm w-[6.5rem]" aria-label={`Cierra ${d.id}`} />
                  </span>
                ) : <span className="ml-auto text-xs font-bold text-slate-400">Cerrado</span>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><ShieldCheck size={16} className="text-blue-600" /> Reservas en línea y cancelaciones</h2>
        <p className="text-xs text-slate-500 mt-0.5">Reglas de tu enlace de reservas. Protegen tu tiempo de las reservas de última hora y de las inasistencias.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          <Campo etiqueta="Reservar con al menos">
            <select value={reglas.anticipacionMin} onChange={(e) => setRegla('anticipacionMin', Number(e.target.value))} className={claseInput}>{OPCIONES_ANTICIPACION.map(([v, t]) => <option key={v} value={v}>{t} de anticipación</option>)}</select>
          </Campo>
          <Campo etiqueta="Reservar hasta">
            <select value={reglas.diasMax} onChange={(e) => setRegla('diasMax', Number(e.target.value))} className={claseInput}>{OPCIONES_DIAS.map(([v, t]) => <option key={v} value={v}>{t} adelante</option>)}</select>
          </Campo>
          <Campo etiqueta="Horas que se ofrecen">
            <select value={reglas.intervalo} onChange={(e) => setRegla('intervalo', Number(e.target.value))} className={claseInput}>{OPCIONES_INTERVALO.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          </Campo>
          <Campo etiqueta="El cliente cancela o cambia">
            <select value={reglas.cancelarHoras} onChange={(e) => setRegla('cancelarHoras', Number(e.target.value))} className={claseInput}>{OPCIONES_CANCELAR.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          </Campo>
        </div>
        <div className="mt-3 rounded-2xl p-3 ring-1 bg-amber-50/60 ring-amber-200 space-y-3">
          <div>
            <p className="text-sm font-extrabold text-slate-900">Anticipo</p>
            <p className="text-xs text-slate-500">Se cobra en los servicios marcados con «Anticipo obligatorio» (en Servicios). El cliente paga a tus métodos de pago y sube el comprobante; tú lo apruebas en la Agenda.</p>
          </div>
          <Campo etiqueta="Porcentaje del anticipo">
            <select value={reglas.anticipo.porcentaje} onChange={(e) => setAnticipo('porcentaje', Number(e.target.value))} className={claseInput}>{[10, 20, 30, 40, 50, 100].map((v) => <option key={v} value={v}>{v} %{v === 100 ? ' (pago total)' : ''}</option>)}</select>
          </Campo>
          <div className="flex items-center gap-3">
            <button type="button" role="switch" aria-checked={reglas.anticipo.activo} aria-label="Pedir anticipo en todas las reservas" onClick={() => setAnticipo('activo', !reglas.anticipo.activo)} className={`w-10 h-6 rounded-full p-1 flex items-center shrink-0 cursor-pointer transition-colors ${reglas.anticipo.activo ? 'bg-emerald-600' : 'bg-slate-300'}`}>
              <span className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${reglas.anticipo.activo ? 'translate-x-4' : ''}`} />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900">Pedirlo también en todas las reservas</p>
              <p className="text-xs text-slate-500">Aunque el servicio no lo tenga marcado, a partir del valor que elijas.</p>
            </div>
          </div>
          {reglas.anticipo.activo && (
            <Campo etiqueta="Para reservas desde">
              <input inputMode="numeric" value={reglas.anticipo.desde || ''} onChange={(e) => setAnticipo('desde', Number(e.target.value.replace(/\D/g, '')) || 0)} placeholder="Todas" className={claseInput} />
            </Campo>
          )}
        </div>
      </section>

      <section id="metodos-pago" className={`scroll-mt-24 bg-white ring-1 rounded-3xl p-4 sm:p-5 shadow-sm ${establecimiento?.metodosPago?.some?.((m) => m?.tipo && String(m.dato || '').trim()) ? 'ring-slate-200/80' : 'ring-2 ring-amber-400'}`}>
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Landmark size={16} className="text-blue-600" /> Métodos de pago</h2>
        <p className="text-xs text-slate-500 mt-0.5">Cuentas donde tus clientes te pagan al reservar en línea (anticipos o pago total). Métodos de {f.pais}.</p>
        <div className="space-y-3 mt-3">
          {metodos.map((m, i) => {
            const def = metodoDe(f.pais, m.tipo);
            return (
              <div key={i} className="rounded-2xl ring-1 ring-slate-200 p-3 space-y-2.5">
                <div className="flex items-center gap-2">
                  <select value={m.tipo} onChange={(e) => setMetodo(i, 'tipo', e.target.value)} aria-label="Método de pago" className={`${claseInput} flex-1`}>
                    <option value="">Elige el método…</option>
                    {metodosDePais(f.pais).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                  </select>
                  <button type="button" onClick={() => setMetodos((l) => l.filter((_, j) => j !== i))} aria-label="Quitar método" className="vk-presion w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"><Trash2 size={16} /></button>
                </div>
                {def && (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {def.banco && <Campo etiqueta="Banco"><input value={m.banco || ''} onChange={(e) => setMetodo(i, 'banco', e.target.value)} className={claseInput} /></Campo>}
                    {def.tipoCuenta && (
                      <Campo etiqueta="Tipo de cuenta">
                        <select value={m.tipoCuenta || ''} onChange={(e) => setMetodo(i, 'tipoCuenta', e.target.value)} className={claseInput}><option value="">—</option>{TIPOS_CUENTA.map((t) => <option key={t} value={t}>{t}</option>)}</select>
                      </Campo>
                    )}
                    <Campo etiqueta={def.dato.etiqueta}><input inputMode={def.dato.teclado} value={m.dato || ''} onChange={(e) => setMetodo(i, 'dato', e.target.value)} className={claseInput} /></Campo>
                    {def.routing && <Campo etiqueta="Routing number"><input inputMode="numeric" value={m.routing || ''} onChange={(e) => setMetodo(i, 'routing', e.target.value)} className={claseInput} /></Campo>}
                    <Campo etiqueta="Titular"><input value={m.titular || ''} onChange={(e) => setMetodo(i, 'titular', e.target.value)} className={claseInput} /></Campo>
                    {def.documento && <Campo etiqueta={def.documento}><input value={m.documento || ''} onChange={(e) => setMetodo(i, 'documento', e.target.value)} className={claseInput} /></Campo>}
                  </div>
                )}
              </div>
            );
          })}
          <Boton variante="borde" onClick={() => setMetodos((l) => [...l, { tipo: '', dato: '' }])} className="w-full"><Plus size={16} /> Agregar método de pago</Boton>
          {!metodos.length && <p className="text-xs font-semibold text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Sin métodos de pago tus clientes solo podrán pagar en el establecimiento, y los servicios con anticipo obligatorio no se podrán reservar en línea.</p>}
        </div>
      </section>

      <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm">
        <h2 className="font-black text-slate-900 flex items-center gap-2"><Link2 size={16} className="text-blue-600" /> Enlace de reservas</h2>
        <p className="text-xs text-slate-500 mt-0.5">Compártelo en Instagram o WhatsApp para que tus clientes agenden.</p>
        <div className="flex gap-2 mt-3">
          <input readOnly value={enlace} className={`${claseInput} flex-1 text-xs`} aria-label="Enlace de reservas" />
          <Boton variante="borde" onClick={copiar} aria-label="Copiar enlace">{copiado ? <Check size={16} /> : <Copy size={16} />}</Boton>
          <a href={enlace} target="_blank" rel="noreferrer" className="vk-presion inline-flex items-center justify-center px-3 rounded-xl bg-slate-100 text-slate-700" aria-label="Abrir enlace"><ExternalLink size={16} /></a>
        </div>
      </section>

      <Boton variante="borde" onClick={onSalir} className="w-full sm:w-auto"><UserRound size={16} /> Pasar a cliente</Boton>
    </div>
  );
}
