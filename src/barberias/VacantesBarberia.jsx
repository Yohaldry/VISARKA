import { numeroWhatsApp } from '../components/ubicacion/moneda';
import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase, Plus, Users, Pencil, Trash2, Eye, EyeOff, MessageCircle, Award, Loader2, ExternalLink, CheckCircle2, XCircle, Clock,
} from 'lucide-react';
import { db } from '../components/firebase';
import { Encabezado, Modal, Campo, claseInput, Boton, Vacio } from './ui';
import {
  CARGOS, MODALIDADES, JORNADAS, EXPERIENCIAS, crearVacante, editarVacante, borrarVacante, escucharVacantesDe,
  escucharPostulacionesDe, marcarPostulacion, leerHoja, haceCuanto,
} from '../vacantes/vacantes';

const VACIA = { cargo: 'Barbero', modalidad: 'Porcentaje', pago: '', jornada: 'Tiempo completo', experienciaMin: '1 a 3 años', horario: '', requisitos: '', descripcion: '', cupos: 1 };

const ESTADO_BARBERIA = {
  nueva: ['Nueva', 'bg-sky-100 text-sky-800'],
  vista: ['Vista', 'bg-indigo-100 text-indigo-800'],
  contactado: ['Contactado', 'bg-emerald-100 text-emerald-800'],
  descartado: ['Descartado', 'bg-slate-200 text-slate-600'],
};

function FormVacante({ inicial, onCerrar, onGuardar }) {
  const [f, setF] = useState({ ...VACIA, ...inicial });
  const [guardando, setGuardando] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const guardar = async () => {
    setGuardando(true);
    try { await onGuardar({ ...f, cupos: Math.max(1, Number(f.cupos) || 1), descripcion: f.descripcion.trim(), requisitos: f.requisitos.trim(), pago: f.pago.trim(), horario: f.horario.trim() }); }
    finally { setGuardando(false); }
  };
  const Opciones = ({ lista, k }) => (
    <div className="flex flex-wrap gap-1.5">
      {lista.map((o) => (
        <button key={o} type="button" onClick={() => setF((x) => ({ ...x, [k]: o }))} aria-pressed={f[k] === o}
          className={`vk-presion px-3 py-1.5 rounded-full text-xs font-bold ring-1 cursor-pointer ${f[k] === o ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-slate-700 ring-slate-200'}`}>{o}</button>
      ))}
    </div>
  );
  return (
    <Modal titulo={inicial?.id ? 'Editar vacante' : 'Publicar vacante'} subtitulo="Sale en la sección Vacantes de la página principal de VISARKA." onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={guardando} className="w-full">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Briefcase size={16} />} {inicial?.id ? 'Guardar cambios' : 'Publicar vacante'}</Boton>}>
      <div className="space-y-3.5">
        <Campo etiqueta="Cargo" grupo><Opciones lista={CARGOS} k="cargo" /></Campo>
        <Campo etiqueta="Forma de pago" grupo><Opciones lista={MODALIDADES} k="modalidad" /></Campo>
        <Campo etiqueta="Detalle del pago" ayuda="Ej: 50% por servicio, o $1.500.000 mensuales + 20%.">
          <input value={f.pago} onChange={set('pago')} placeholder="Ej: 50% por servicio" className={claseInput} />
        </Campo>
        <Campo etiqueta="Jornada" grupo><Opciones lista={JORNADAS} k="jornada" /></Campo>
        <Campo etiqueta="Experiencia mínima" grupo><Opciones lista={EXPERIENCIAS} k="experienciaMin" /></Campo>
        <div className="grid grid-cols-[1fr_6rem] gap-2.5">
          <Campo etiqueta="Horario"><input value={f.horario} onChange={set('horario')} placeholder="Lun a sáb, 9 a. m. – 8 p. m." className={claseInput} /></Campo>
          <Campo etiqueta="Cupos"><input type="number" inputMode="numeric" min={1} value={f.cupos} onChange={set('cupos')} className={claseInput} /></Campo>
        </div>
        <Campo etiqueta="Requisitos"><textarea rows={2} value={f.requisitos} onChange={set('requisitos')} placeholder="Ej: dominar degradados y barba, puntualidad, herramientas propias" className={`${claseInput} resize-none`} /></Campo>
        <Campo etiqueta="Descripción"><textarea rows={3} value={f.descripcion} onChange={set('descripcion')} placeholder="Cuéntales cómo es trabajar en tu barbería" className={`${claseInput} resize-none`} /></Campo>
      </div>
    </Modal>
  );
}

function Postulante({ p, onEstado, pais }) {
  const [hoja, setHoja] = useState(null);
  const [abierta, setAbierta] = useState(false);
  const [texto, clase] = ESTADO_BARBERIA[p.estado] || ESTADO_BARBERIA.nueva;
  const abrir = async () => {
    setAbierta(true);
    if (p.estado === 'nueva') onEstado(p.id, 'vista');
    if (!hoja) setHoja(await leerHoja(db, p.profesionalId).catch(() => ({})));
  };
  const tel = String(p.telefono || '').replace(/\D/g, '');
  const wa = tel ? `https://wa.me/${numeroWhatsApp(tel, pais)}?text=${encodeURIComponent(`Hola ${p.nombre?.split(' ')[0] || ''}, te escribimos de ${p.barberiaNombre} por tu postulación a la vacante de ${p.vacanteCargo} en VISARKA.`)}` : '';
  return (
    <li className="rounded-2xl ring-1 ring-slate-200 bg-white overflow-hidden">
      <button type="button" onClick={() => (abierta ? setAbierta(false) : abrir())} className="w-full flex items-center gap-3 p-3 text-left cursor-pointer">
        {p.foto ? <img src={p.foto} alt="" className="w-12 h-12 rounded-2xl object-cover shrink-0" /> : <span className="w-12 h-12 rounded-2xl bg-vk text-white flex items-center justify-center font-black shrink-0">{(p.nombre || '?')[0]}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold text-slate-900 truncate">{p.nombre || 'Profesional'}</span>
          <span className="block text-xs text-slate-500 truncate">{[p.experiencia, p.ciudad].filter(Boolean).join(' · ')}</span>
          <span className="block text-[11px] text-slate-400">{haceCuanto(p.creadoEn)} · {p.certificados} {p.certificados === 1 ? 'certificado' : 'certificados'}</span>
        </span>
        <span className={`text-[10px] font-extrabold px-2 py-1 rounded-full shrink-0 ${clase}`}>{texto}</span>
      </button>
      {abierta && (
        <div className="px-3 pb-3 space-y-2.5 border-t border-slate-100 pt-3">
          {p.especialidad && <p className="text-xs text-slate-700"><b>Especialidad:</b> {p.especialidad}</p>}
          {p.habilidades?.length > 0 && <div className="flex flex-wrap gap-1">{p.habilidades.map((h) => <span key={h} className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">{h}</span>)}</div>}
          {p.jornada?.length > 0 && <p className="text-xs text-slate-700"><b>Disponibilidad:</b> {p.jornada.join(', ')}</p>}
          {p.mensaje && <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5">“{p.mensaje}”</p>}
          {!hoja ? <p className="text-xs text-slate-400 flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" /> Cargando hoja de vida…</p> : (
            <>
              {hoja.certificados?.length > 0 && (
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Certificados</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {hoja.certificados.map((c, i) => (
                      <a key={i} href={c.foto} target="_blank" rel="noreferrer" className="shrink-0 w-32">
                        <img src={c.foto} alt="" className="w-32 h-24 rounded-xl object-cover ring-1 ring-slate-200" />
                        <span className="block text-[11px] font-bold text-slate-800 truncate mt-1 flex items-center gap-1"><Award size={11} className="text-amber-500" />{c.titulo || 'Certificado'}</span>
                        {c.entidad && <span className="block text-[10px] text-slate-500 truncate">{c.entidad}</span>}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {hoja.trabajos?.length > 0 && (
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Trabajos</p>
                  <div className="grid grid-cols-4 gap-1.5">{hoja.trabajos.map((f, i) => <a key={i} href={f} target="_blank" rel="noreferrer"><img src={f} alt="" className="aspect-square w-full rounded-xl object-cover" /></a>)}</div>
                </div>
              )}
            </>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {wa && <a href={wa} target="_blank" rel="noreferrer" onClick={() => onEstado(p.id, 'contactado')} className="vk-presion flex-1 min-w-[8rem] bg-emerald-500 text-white rounded-xl py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5"><MessageCircle size={15} /> WhatsApp</a>}
            <button type="button" onClick={() => onEstado(p.id, 'contactado')} className="vk-presion bg-emerald-50 text-emerald-800 rounded-xl px-3 py-2.5 text-xs font-extrabold flex items-center gap-1 cursor-pointer"><CheckCircle2 size={14} /> Contactado</button>
            <button type="button" onClick={() => onEstado(p.id, 'descartado')} className="vk-presion bg-slate-100 text-slate-600 rounded-xl px-3 py-2.5 text-xs font-extrabold flex items-center gap-1 cursor-pointer"><XCircle size={14} /> Descartar</button>
          </div>
        </div>
      )}
    </li>
  );
}

// Sección «Vacantes» del panel de la barbería: publica vacantes y revisa a quién se postuló.
export default function VacantesBarberia({ uid, establecimiento, onAviso }) {
  const [vacantes, setVacantes] = useState(null);
  const [postulaciones, setPostulaciones] = useState([]);
  const [form, setForm] = useState(null);
  const [verDe, setVerDe] = useState(null);

  useEffect(() => {
    if (!uid) return undefined;
    const a = escucharVacantesDe(db, uid, setVacantes);
    const b = escucharPostulacionesDe(db, uid, setPostulaciones);
    return () => { a(); b(); };
  }, [uid]);

  const porVacante = useMemo(() => {
    const m = {};
    for (const p of postulaciones) (m[p.vacanteId] ||= []).push(p);
    return m;
  }, [postulaciones]);
  const nuevas = postulaciones.filter((p) => p.estado === 'nueva').length;

  const guardar = async (datos) => {
    try {
      const { id, ...resto } = datos;
      if (id) await editarVacante(db, id, resto);
      else await crearVacante(db, { id: uid, ...establecimiento }, resto);
      setForm(null);
      onAviso?.(id ? 'Vacante actualizada' : 'Vacante publicada en VISARKA');
    } catch (e) {
      console.error(e);
      onAviso?.('No se pudo guardar la vacante');
    }
  };
  const alternar = (v) => editarVacante(db, v.id, { estado: v.estado === 'abierta' ? 'cerrada' : 'abierta' })
    .then(() => onAviso?.(v.estado === 'abierta' ? 'Vacante pausada: ya no sale en VISARKA' : 'Vacante publicada de nuevo'));
  const borrar = (v) => { if (window.confirm(`¿Eliminar la vacante de ${v.cargo}?`)) borrarVacante(db, v.id).then(() => onAviso?.('Vacante eliminada')); };
  const estado = (id, e) => marcarPostulacion(db, id, e).catch(() => {});
  const vacanteVista = vacantes?.find((v) => v.id === verDe);

  return (
    <div className="space-y-4">
      <Encabezado titulo="Vacantes" texto="Publica tus vacantes en VISARKA y recibe hojas de vida de barberos.">
        <Boton onClick={() => setForm({})}><Plus size={16} /> Publicar vacante</Boton>
      </Encabezado>

      <div className="grid grid-cols-3 gap-2.5">
        {[['Publicadas', vacantes?.filter((v) => v.estado === 'abierta').length || 0, Briefcase], ['Postulados', postulaciones.length, Users], ['Sin revisar', nuevas, Clock]].map(([t, n, I]) => (
          <div key={t} className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-3 shadow-sm">
            <I size={16} className="text-blue-600" />
            <p className="text-xl font-black text-slate-900 mt-1">{n}</p>
            <p className="text-[11px] font-bold text-slate-500">{t}</p>
          </div>
        ))}
      </div>

      {vacantes === null ? <div className="vk-esqueleto h-40 rounded-3xl" /> : vacantes.length === 0 ? (
        <Vacio Icono={Briefcase} titulo="Aún no tienes vacantes" texto="Publica una y aparecerá en la sección Vacantes de la página principal de VISARKA." accion={<Boton onClick={() => setForm({})}><Plus size={16} /> Publicar vacante</Boton>} />
      ) : (
        <ul className="grid sm:grid-cols-2 gap-3">
          {vacantes.map((v) => {
            const lista = porVacante[v.id] || [];
            const sinVer = lista.filter((p) => p.estado === 'nueva').length;
            return (
              <li key={v.id} className={`bg-white ring-1 rounded-3xl p-4 shadow-sm ${v.estado === 'abierta' ? 'ring-slate-200/80' : 'ring-slate-200 opacity-75'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-base font-black text-slate-900">{v.cargo}</p>
                    <p className="text-xs text-slate-500">{[v.modalidad, v.pago].filter(Boolean).join(' · ')}</p>
                    <p className="text-xs text-slate-500">{v.jornada} · {v.cupos} {Number(v.cupos) === 1 ? 'cupo' : 'cupos'}</p>
                  </div>
                  <span className={`text-[10px] font-extrabold px-2 py-1 rounded-full shrink-0 ${v.estado === 'abierta' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{v.estado === 'abierta' ? 'Publicada' : 'Pausada'}</span>
                </div>
                <button type="button" onClick={() => setVerDe(v.id)} className="vk-presion mt-3 w-full rounded-2xl bg-vk-suave ring-1 ring-sky-200 px-3 py-2.5 flex items-center justify-between text-sm font-extrabold text-blue-800 cursor-pointer">
                  <span className="flex items-center gap-2"><Users size={16} /> {lista.length} {lista.length === 1 ? 'postulado' : 'postulados'}</span>
                  {sinVer > 0 && <span className="text-[10px] bg-rose-500 text-white rounded-full px-2 py-0.5">{sinVer} nuevos</span>}
                </button>
                <div className="flex gap-1.5 mt-2">
                  <button type="button" onClick={() => setForm(v)} className="vk-presion flex-1 bg-slate-100 text-slate-700 rounded-xl py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"><Pencil size={13} /> Editar</button>
                  <button type="button" onClick={() => alternar(v)} className="vk-presion flex-1 bg-slate-100 text-slate-700 rounded-xl py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">{v.estado === 'abierta' ? <><EyeOff size={13} /> Pausar</> : <><Eye size={13} /> Publicar</>}</button>
                  <a href={`/vacantes/${v.id}`} target="_blank" rel="noreferrer" aria-label="Ver como la ven los barberos" className="vk-presion bg-slate-100 text-slate-700 rounded-xl px-3 py-2 flex items-center cursor-pointer"><ExternalLink size={13} /></a>
                  <button type="button" onClick={() => borrar(v)} aria-label="Eliminar vacante" className="vk-presion bg-rose-50 text-rose-600 rounded-xl px-3 py-2 flex items-center cursor-pointer"><Trash2 size={13} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {form && <FormVacante inicial={form} onCerrar={() => setForm(null)} onGuardar={guardar} />}
      {vacanteVista && (
        <Modal titulo={`Postulados · ${vacanteVista.cargo}`} subtitulo="Toca a cada persona para ver su hoja de vida y sus certificados." onCerrar={() => setVerDe(null)} ancho="sm:max-w-xl">
          {(porVacante[vacanteVista.id] || []).length === 0
            ? <p className="text-sm text-slate-500 text-center py-6">Todavía nadie se ha postulado a esta vacante.</p>
            : <ul className="space-y-2">{porVacante[vacanteVista.id].map((p) => <Postulante pais={establecimiento?.pais} key={p.id} p={p} onEstado={estado} />)}</ul>}
        </Modal>
      )}
    </div>
  );
}

