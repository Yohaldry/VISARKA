import { numeroWhatsApp, telefonoLocal } from '../../components/ubicacion/moneda';
import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { Search, Phone, Mail, MapPin, Building2, Landmark, Car, X, MessageCircle, CalendarDays, Users, Scissors, Pencil, Trash2, Loader2, FileSpreadsheet } from 'lucide-react';
import { exportarExcel, fechaExcel } from '../../components/exportarClientes';
import { db } from '../../components/firebase';
import { iniciales } from '../../clientes/profesionalesInfo';
import { sincronizarFichas } from '../../clientes/fichasReserva';

const CAMPOS_BARBERO = ['barberId', 'barberoId', 'barberoid'];
const soloDigitos = (t) => String(t || '').replace(/\D/g, '');
const telLocal = (t) => telefonoLocal(t);
const normTexto = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const finalizada = (c) => ['finalizada', 'completada'].includes(String(c.estado || '').toLowerCase()) || c.etapa === 'finalizada';
const fechaBonita = (f) => {
  if (!f) return '—';
  const [y, m, d] = String(f).split('-').map(Number);
  return y ? new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : String(f);
};
const servicioTexto = (x) => (Array.isArray(x.servicios) && x.servicios.length
  ? x.servicios.map((s) => (typeof s === 'string' ? s : s.nombre)).join(', ')
  : x.servicio || 'Servicio');

// Ajustes del barbero sobre sus clientes (nombre, contacto, notas o eliminado).
const COL_AJUSTES = 'clientesProfesional';
const idAjuste = (uid, clave) => `${uid}__${String(clave).replace(/\//g, '_')}`;

// Escucha una colección por los tres nombres de campo con que se guarda el id del profesional.
function useDocsDelProfesional(coleccion, uid) {
  const [docs, setDocs] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    const fuentes = {};
    const subs = CAMPOS_BARBERO.map((campo) => onSnapshot(
      query(collection(db, coleccion), where(campo, '==', uid)),
      (s) => {
        fuentes[campo] = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (Object.keys(fuentes).length === CAMPOS_BARBERO.length) {
          const m = new Map();
          Object.values(fuentes).forEach((l) => l.forEach((d) => m.set(d.id, d)));
          setDocs([...m.values()]);
        }
      },
      () => { fuentes[campo] = fuentes[campo] || []; }
    ));
    return () => subs.forEach((u) => u());
  }, [coleccion, uid]);
  return docs;
}

/*
  Clientes de este profesional (nadie más los ve):
  - quienes tienen servicios finalizados con él;
  - quienes él registró en Wallet con teléfono o correo ("Más info").
*/
export default function ClientesProfesional({ uid, abrir = null, onAbierto }) {
  const citas = useDocsDelProfesional('citas', uid);
  const wallet = useDocsDelProfesional('wallet', uid);
  const [busqueda, setBusqueda] = useState('');
  const [abierto, setAbierto] = useState(null);
  const [perfilCuenta, setPerfilCuenta] = useState(null);
  const [ajustes, setAjustes] = useState(null);
  const [edicion, setEdicion] = useState(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, COL_AJUSTES), where('profesionalId', '==', uid)),
      (s) => setAjustes(new Map(s.docs.map((d) => [d.data().clave, d.data()]))),
      () => setAjustes(new Map()));
  }, [uid]);

  const guardarAjuste = async (c, cambios) => {
    setGuardando(true);
    try {
      await setDoc(doc(db, COL_AJUSTES, idAjuste(uid, c.clave)), { profesionalId: uid, clave: c.clave, ...cambios, actualizadoEn: new Date().toISOString() }, { merge: true });
      return true;
    } catch (e) {
      console.error(e);
      return false;
    } finally { setGuardando(false); }
  };
  const guardarEdicion = async () => {
    if (!edicion.nombre.trim()) return;
    const ok = await guardarAjuste(abierto, { nombre: edicion.nombre.trim(), telefono: telLocal(edicion.telefono), email: edicion.email.trim().toLowerCase(), notas: edicion.notas.trim(), eliminado: false });
    if (ok) { setAbierto((a) => ({ ...a, nombre: edicion.nombre.trim(), telefono: telLocal(edicion.telefono), email: edicion.email.trim().toLowerCase(), notas: edicion.notas.trim() })); setEdicion(null); }
  };
  const eliminar = async () => {
    const ok = await guardarAjuste(abierto, { eliminado: true, eliminadoEn: new Date().toISOString() });
    if (ok) { setConfirmarBorrar(false); setAbierto(null); }
  };

  const clientes = useMemo(() => {
    if (!citas || !wallet || !ajustes) return null;
    const mapa = new Map();
    const alias = new Map();
    const agregar = (x, origen) => {
      const tel = telLocal(x.clienteTelefono || x.telefono);
      const email = normTexto(x.clienteEmail || x.email);
      const nombre = String(x.clienteNombre || x.nombreCliente || x.cliente || '').trim();
      const claves = [x.clienteId && `id:${x.clienteId}`, tel.length >= 7 && `tel:${tel}`, email && `mail:${email}`].filter(Boolean);
      if (!claves.length) return;
      const clave = claves.map((k) => alias.get(k)).find(Boolean) || claves[0];
      claves.forEach((k) => alias.set(k, clave));
      const c = mapa.get(clave) || { clave, nombre: '', telefono: '', email: '', clienteId: '', direccion: '', zona: '', torreApto: '', referencia: '', parqueadero: null, visitas: [], ultima: '' };
      c.nombre = c.nombre || nombre;
      c.telefono = c.telefono || tel;
      c.email = c.email || email;
      c.clienteId = c.clienteId || x.clienteId || '';
      ['direccion', 'zona', 'torreApto', 'referencia'].forEach((k) => { if (x[k]) c[k] = x[k]; });
      if (x.parqueadero) c.parqueadero = x.parqueadero === 'si';
      else if (typeof x.parqueaderoMoto === 'boolean' && origen === 'cita') c.parqueadero = x.parqueaderoMoto;
      if (origen !== 'reserva') {
        c.visitas.push({ id: x.id, solicitudId: x.solicitudId || '', fecha: x.fecha || '', hora: x.hora || '', servicio: servicioTexto(x), origen });
        if ((x.fecha || '') > c.ultima) c.ultima = x.fecha || '';
      }
      mapa.set(clave, c);
    };
    // Los clientes que agenda una barbería son de la barbería, no del barbero.
    citas.filter((c) => finalizada(c) && c.origen !== 'barberia').forEach((c) => agregar(c, 'cita'));
    // Quien agenda por el link del profesional queda como su cliente desde que reserva.
    citas.filter((c) => !finalizada(c) && c.origen !== 'barberia' && c.tipoReserva === 'link_profesional' && c.estado !== 'cancelada').forEach((c) => agregar(c, 'reserva'));
    wallet.filter((w) => soloDigitos(w.clienteTelefono).length >= 7 || w.clienteEmail).forEach((w) => agregar(w, 'wallet'));
    return [...mapa.values()]
      .map((c) => {
        const a = ajustes.get(c.clave) || {};
        return {
          ...c,
          nombre: a.nombre || c.nombre || 'Cliente', telefono: a.telefono ?? c.telefono, email: a.email ?? c.email, notas: a.notas || '',
          eliminado: Boolean(a.eliminado), eliminadoEn: a.eliminadoEn || '',
          visitas: c.visitas.sort((x, y) => `${y.fecha}${y.hora}`.localeCompare(`${x.fecha}${x.hora}`)),
        };
      })
      // Un cliente eliminado vuelve solo si regresa después de eliminarlo.
      .filter((c) => !c.eliminado || c.ultima > c.eliminadoEn.slice(0, 10))
      .sort((a, b) => b.ultima.localeCompare(a.ultima) || a.nombre.localeCompare(b.nombre));
  }, [citas, wallet, ajustes]);

  // Abrir el perfil pedido desde las calificaciones del Inicio (por su cita o su solicitud a domicilio).
  const [avisoAbrir, setAvisoAbrir] = useState('');
  useEffect(() => {
    if (!abrir || !clientes) return;
    const c = clientes.find((x) => x.visitas.some((v) => v.origen === 'cita'
      && ((abrir.citaId && v.id === abrir.citaId) || (abrir.solicitudId && (v.solicitudId === abrir.solicitudId || v.id === abrir.solicitudId)))));
    if (c) { setPerfilCuenta(null); setAbierto(c); setAvisoAbrir(''); }
    else setAvisoAbrir('No encontramos el perfil de este cliente: puede que no dejara teléfono ni correo, o que lo hayas eliminado de tu lista.');
    onAbierto?.();
  }, [abrir, clientes]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fichas para que el link de reservas reconozca a estos clientes por su celular.
  useEffect(() => { if (uid && clientes?.length) sincronizarFichas(db, uid, 'profesional', clientes.filter((c) => !c.eliminado)); }, [uid, clientes]);

  const filtrados = useMemo(() => {
    if (!clientes) return null;
    const q = normTexto(busqueda);
    const qTel = soloDigitos(busqueda);
    if (!q) return clientes;
    return clientes.filter((c) => normTexto(c.nombre).includes(q) || (qTel && c.telefono.includes(qTel)) || c.email.includes(q));
  }, [clientes, busqueda]);

  // Datos completos de la cuenta del cliente (si se registró en VISARKA).
  useEffect(() => {
    if (!abierto?.clienteId) return undefined;
    let vivo = true;
    getDoc(doc(db, 'clientes', abierto.clienteId)).then((s) => { if (vivo) setPerfilCuenta(s.exists() ? s.data() : null); }).catch(() => {});
    return () => { vivo = false; };
  }, [abierto]);

  const detalle = abierto && { ...abierto, ...(perfilCuenta && abierto.clienteId ? Object.fromEntries(Object.entries(perfilCuenta).filter(([, v]) => v)) : {}) };
  const parqueaderoDetalle = detalle && (detalle.parqueadero === 'si' || detalle.parqueadero === true ? true : detalle.parqueadero === 'no' || detalle.parqueadero === false ? false : null);
  const recurrentes = (clientes || []).filter((c) => c.visitas.length > 1).length;
  const [exportando, setExportando] = useState(false);
  const [avisoExcel, setAvisoExcel] = useState('');
  const exportar = async () => {
    if (!clientes?.length) { setAvisoExcel('Aún no tienes clientes para exportar.'); return; }
    setExportando(true); setAvisoExcel('');
    try {
      await exportarExcel({
        nombre: 'mis-clientes-visarka',
        filas: [...clientes].sort((a, b) => a.nombre.localeCompare(b.nombre)),
        columnas: [
          { titulo: 'Nombre', valor: (c) => c.nombre, ancho: 26 },
          { titulo: 'Teléfono', valor: (c) => c.telefono, ancho: 16 },
          { titulo: 'Correo', valor: (c) => c.email, ancho: 28 },
          { titulo: 'Servicios', valor: (c) => c.visitas.length, tipo: 'numero', ancho: 11 },
          { titulo: 'Última visita', valor: (c) => fechaExcel(c.ultima), ancho: 14 },
          { titulo: 'Último servicio', valor: (c) => c.visitas[0]?.servicio || '', ancho: 26 },
          { titulo: 'Dirección', valor: (c) => [c.direccion, c.torreApto].filter(Boolean).join(' · '), ancho: 30 },
          { titulo: 'Barrio', valor: (c) => c.zona, ancho: 16 },
          { titulo: 'Notas', valor: (c) => c.notas, ancho: 36 },
        ],
      });
      setAvisoExcel(`Exportados ${clientes.length} clientes a Excel.`);
    } catch (e) { console.error(e); setAvisoExcel('No se pudo exportar.'); } finally { setExportando(false); }
  };

  return (
    <div className="space-y-4 pb-4">
      <section className="bg-vk-intenso text-white rounded-3xl p-5 relative overflow-hidden shadow-xl shadow-blue-800/20">
        <div className="absolute -right-12 -top-14 w-48 h-48 rounded-full bg-white/10 pointer-events-none" />
        <div className="relative flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-sky-100 font-semibold">Tu cartera</p>
            <h1 className="text-2xl font-black">Clientes</h1>
          </div>
          <button type="button" onClick={exportar} disabled={exportando} aria-label="Exportar clientes a Excel" className="vk-presion h-11 px-3.5 rounded-2xl bg-white text-emerald-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-70 shadow-md">
            {exportando ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />} Excel
          </button>
        </div>
        {avisoExcel && <p className="relative text-xs font-bold text-sky-50 mt-2">{avisoExcel}</p>}
        <div className="relative grid grid-cols-2 gap-2 mt-4">
          <div className="bg-white/12 ring-1 ring-white/20 rounded-2xl p-3">
            <p className="text-2xl font-black tabular-nums">{clientes ? clientes.length : '—'}</p>
            <p className="text-[11px] text-sky-100 font-semibold">clientes</p>
          </div>
          <div className="bg-white/12 ring-1 ring-white/20 rounded-2xl p-3">
            <p className="text-2xl font-black tabular-nums">{clientes ? recurrentes : '—'}</p>
            <p className="text-[11px] text-sky-100 font-semibold">recurrentes</p>
          </div>
        </div>
      </section>

      {avisoAbrir && (
        <p className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-2.5 text-[13px] font-semibold text-amber-800 flex items-start gap-2">
          <span className="flex-1">{avisoAbrir}</span>
          <button type="button" onClick={() => setAvisoAbrir('')} aria-label="Cerrar aviso" className="shrink-0 cursor-pointer"><X size={15} /></button>
        </p>
      )}

      <label className="sticky top-[68px] z-20 flex items-center gap-2 bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 rounded-2xl px-3.5 py-3 shadow-sm">
        <Search size={18} className="text-slate-400 shrink-0" />
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o teléfono" className="flex-1 min-w-0 bg-transparent outline-none text-[16px] text-slate-900 placeholder:text-slate-400" aria-label="Buscar cliente" />
        {busqueda && <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda" className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X size={14} /></button>}
      </label>

      {filtrados === null ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="vk-esqueleto h-[72px] rounded-2xl" />)}</div>
      ) : filtrados.length === 0 ? (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-8 text-center">
          <p className="text-3xl">👥</p>
          <p className="font-extrabold text-slate-900 mt-1">{busqueda ? 'Sin resultados' : 'Aún no tienes clientes guardados'}</p>
          <p className="text-sm text-slate-500 mt-1">{busqueda ? 'Prueba con otro nombre o número.' : 'Aparecen al finalizar servicios o al registrar en Finanzas con “Más info” (teléfono o correo).'}</p>
        </div>
      ) : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-sm">
          {filtrados.map((c, i) => (
            <button key={c.clave} type="button" onClick={() => { setPerfilCuenta(null); setAbierto(c); }} style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
              className="vk-aparecer w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-50 cursor-pointer">
              <span className="w-11 h-11 rounded-full bg-vk text-white text-sm font-black flex items-center justify-center shrink-0">{iniciales(c.nombre)}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-extrabold text-slate-900 truncate">{c.nombre}</span>
                <span className="block text-xs text-slate-500 truncate tabular-nums">{c.telefono || c.email || 'Sin contacto'}{c.zona ? ` · ${c.zona}` : ''}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-xs font-extrabold text-slate-800">{c.visitas.length} {c.visitas.length === 1 ? 'servicio' : 'servicios'}</span>
                <span className="block text-[11px] text-slate-400">{fechaBonita(c.ultima)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {detalle && (
        <div className="vk-capa fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) { setAbierto(null); setEdicion(null); setConfirmarBorrar(false); } }} role="dialog" aria-modal="true" aria-label={detalle.nombre}>
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[88dvh] overflow-y-auto">
            <div className="bg-vk-intenso text-white p-5 relative">
              <button type="button" onClick={() => { setAbierto(null); setEdicion(null); setConfirmarBorrar(false); }} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={17} /></button>
              <span className="w-16 h-16 rounded-full bg-white text-blue-700 text-xl font-black flex items-center justify-center ring-4 ring-white/30">{iniciales(detalle.nombre)}</span>
              <h2 className="text-xl font-black mt-3">{[detalle.nombre, perfilCuenta?.apellido && !detalle.nombre.includes(perfilCuenta.apellido) ? perfilCuenta.apellido : ''].filter(Boolean).join(' ')}</h2>
              <p className="text-sm text-sky-100">{detalle.visitas.length} {detalle.visitas.length === 1 ? 'servicio' : 'servicios'} contigo · último {fechaBonita(detalle.ultima)}</p>
              <div className="grid grid-cols-3 gap-2 mt-4">
                {detalle.telefono && <a href={`tel:${detalle.telefono}`} className="vk-presion bg-white/15 ring-1 ring-white/25 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><Phone size={16} /> Llamar</a>}
                {detalle.telefono && <a href={`https://wa.me/${numeroWhatsApp(detalle.telefono)}`} target="_blank" rel="noreferrer" className="vk-presion bg-white/15 ring-1 ring-white/25 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><MessageCircle size={16} /> WhatsApp</a>}
                {detalle.email && <a href={`mailto:${detalle.email}`} className="vk-presion bg-white/15 ring-1 ring-white/25 rounded-2xl py-2.5 flex flex-col items-center gap-1 text-xs font-bold"><Mail size={16} /> Correo</a>}
              </div>
            </div>
            <div className="p-5 space-y-4">
              {edicion ? (
                <div className="space-y-2.5">
                  {[['nombre', 'Nombre', 'text'], ['telefono', 'Celular', 'tel'], ['email', 'Correo', 'email']].map(([k, et, tipo]) => (
                    <label key={k} className="block text-xs font-bold text-slate-500">{et}
                      <input type={tipo} value={edicion[k]} onChange={(e) => setEdicion((x) => ({ ...x, [k]: e.target.value }))} className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2.5 text-[16px] text-slate-900 outline-none" />
                    </label>
                  ))}
                  <label className="block text-xs font-bold text-slate-500">Notas
                    <textarea rows={2} value={edicion.notas} onChange={(e) => setEdicion((x) => ({ ...x, notas: e.target.value }))} className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2.5 text-[16px] text-slate-900 outline-none resize-none" />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setEdicion(null)} className="py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer">Cancelar</button>
                    <button type="button" onClick={guardarEdicion} disabled={guardando || !edicion.nombre.trim()} className="py-2.5 rounded-xl bg-vk text-white text-sm font-extrabold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5">{guardando && <Loader2 size={14} className="animate-spin" />} Guardar</button>
                  </div>
                </div>
              ) : confirmarBorrar ? (
                <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-4 space-y-3">
                  <p className="text-sm font-extrabold text-rose-900">¿Eliminar a {detalle.nombre} de tus clientes?</p>
                  <p className="text-xs text-rose-800">Tus servicios registrados no se borran. Si vuelve a atenderse contigo, aparece de nuevo.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setConfirmarBorrar(false)} className="py-2.5 rounded-xl bg-white ring-1 ring-slate-200 text-sm font-bold cursor-pointer">Volver</button>
                    <button type="button" onClick={eliminar} disabled={guardando} className="py-2.5 rounded-xl bg-rose-600 text-white text-sm font-extrabold cursor-pointer flex items-center justify-center gap-1.5">{guardando && <Loader2 size={14} className="animate-spin" />} Eliminar</button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setEdicion({ nombre: detalle.nombre || '', telefono: detalle.telefono || '', email: detalle.email || '', notas: detalle.notas || '' })} className="vk-presion py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-bold cursor-pointer flex items-center justify-center gap-1.5"><Pencil size={14} /> Editar</button>
                  <button type="button" onClick={() => setConfirmarBorrar(true)} className="vk-presion py-2.5 rounded-xl bg-rose-50 text-rose-700 text-sm font-bold cursor-pointer flex items-center justify-center gap-1.5"><Trash2 size={14} /> Eliminar</button>
                </div>
              )}
              {detalle.notas && !edicion && <p className="text-sm text-slate-700 bg-amber-50/70 rounded-2xl px-3 py-2">📝 {detalle.notas}</p>}
              <div className="space-y-2 text-sm">
                {[
                  [Phone, detalle.telefono],
                  [Mail, detalle.email],
                  [MapPin, [detalle.direccion, detalle.zona].filter(Boolean).join(' · ')],
                  [Building2, detalle.torreApto],
                  [Landmark, detalle.referencia],
                  [Car, parqueaderoDetalle === null ? '' : parqueaderoDetalle ? 'Hay parqueadero' : 'No hay parqueadero'],
                ].filter(([, t]) => t).map(([I, t], i) => (
                  <p key={i} className="flex items-start gap-2.5 text-slate-800"><I size={16} className="text-blue-600 mt-0.5 shrink-0" /> <span className="break-words min-w-0">{t}</span></p>
                ))}
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 mb-2">Historial</h3>
                <div className="space-y-1.5">
                  {detalle.visitas.map((v) => (
                    <div key={`${v.origen}-${v.id}`} className="bg-slate-50 rounded-2xl px-3 py-2.5 flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-xl bg-white text-blue-600 ring-1 ring-slate-200 flex items-center justify-center shrink-0"><Scissors size={14} /></span>
                      <span className="flex-1 min-w-0 text-sm font-semibold text-slate-800 truncate">{v.servicio}</span>
                      <span className="text-[11px] text-slate-500 shrink-0 flex items-center gap-1"><CalendarDays size={11} /> {fechaBonita(v.fecha)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
