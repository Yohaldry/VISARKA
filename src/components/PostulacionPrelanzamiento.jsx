import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { Rocket, Clock3, CheckCircle2, XCircle, Send } from 'lucide-react';
import { db } from './firebase';
import { CUPO_PRELANZAMIENTO } from '../barberias/membresia';

// Postulación al programa de prelanzamiento: 50 establecimientos (y profesionales
// seleccionados) reciben 1 año gratis. La persona envía su solicitud y VISARKA la aprueba.
export const idPostulacion = (tipo, uid) => `${tipo}_${uid}`;

export function usePostulacion(tipo, uid) {
  const [p, setP] = useState(undefined);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(doc(db, 'postulacionesPrelanzamiento', idPostulacion(tipo, uid)),
      (s) => setP(s.exists() ? { id: s.id, ...s.data() } : null), () => setP(null));
  }, [tipo, uid]);
  return p;
}

const claseCampo = 'w-full bg-white border border-slate-200 rounded-2xl px-3.5 py-3 text-[16px] sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';

export default function PostulacionPrelanzamiento({ tipo, uid, perfil = {}, compacto = false }) {
  const post = usePostulacion(tipo, uid);
  const esBarberia = tipo === 'barberia';
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  if (!uid || post === undefined || perfil.membresiaCortesia === 'prelanzamiento') return null;

  const val = (k, def = '') => (f[k] !== undefined ? f[k] : def);
  const nombrePerfil = esBarberia ? perfil.nombre : [perfil.nombre, perfil.apellido].filter(Boolean).join(' ');

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    const datos = {
      uid, tipo, estado: 'pendiente',
      nombre: String(val('nombre', nombrePerfil || '')).trim().slice(0, 120),
      email: String(perfil.email || perfil.correo || '').slice(0, 160),
      whatsapp: String(val('whatsapp', perfil.whatsapp || perfil.telefono || '')).replace(/[^\d+]/g, '').slice(0, 20),
      ciudad: String(val('ciudad', perfil.ciudad || '')).trim().slice(0, 80),
      tamano: String(val('tamano', '')).trim().slice(0, 40),
      instagram: String(val('instagram', perfil.instagram || '')).trim().slice(0, 80),
      motivo: String(val('motivo', '')).trim().slice(0, 600),
      creadoEn: serverTimestamp(),
    };
    if (!datos.nombre || datos.whatsapp.length < 7 || !datos.ciudad || datos.motivo.length < 20) {
      setError('Completa nombre, WhatsApp, ciudad y cuéntanos en al menos 20 caracteres por qué quieres participar.');
      return;
    }
    setEnviando(true);
    try {
      await setDoc(doc(db, 'postulacionesPrelanzamiento', idPostulacion(tipo, uid)), datos);
      setAbierto(false);
    } catch (err) {
      console.error(err);
      setError(`No se pudo enviar (${err.code || 'error'}). Intenta de nuevo.`);
    } finally { setEnviando(false); }
  };

  const estado = post?.estado;
  return (
    <section className={`relative overflow-hidden rounded-[2rem] text-white bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 shadow-lg shadow-blue-600/20 ${compacto ? 'p-5' : 'p-6 sm:p-7'}`}>
      <span className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
      <div className="relative flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0"><Rocket size={24} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-white/80">Prelanzamiento VISARKA</p>
          <h2 className="text-xl font-black leading-tight mt-0.5">1 año gratis con todos los beneficios</h2>
          <p className="text-sm text-white/85 mt-1">
            {esBarberia
              ? `Elegiremos ${CUPO_PRELANZAMIENTO} establecimientos para usar el plan Total sin pagar durante 12 meses. Postúlate y te avisamos aquí.`
              : 'Elegiremos profesionales para usar VISARKA Pro sin pagar durante 12 meses: domicilios, servicios externos, asesoría visagista y tu link de reservas.'}
          </p>
        </div>
      </div>

      {estado === 'pendiente' && (
        <p className="relative mt-4 rounded-2xl bg-white/15 ring-1 ring-white/20 p-3 text-sm font-semibold flex items-center gap-2"><Clock3 size={18} className="shrink-0" /> Tu postulación está en revisión. Te avisamos aquí cuando VISARKA la apruebe.</p>
      )}
      {estado === 'aprobada' && (
        <p className="relative mt-4 rounded-2xl bg-emerald-400/25 ring-1 ring-white/25 p-3 text-sm font-semibold flex items-center gap-2"><CheckCircle2 size={18} className="shrink-0" /> ¡Fuiste seleccionado! Tu año gratis ya está activo.</p>
      )}
      {estado === 'rechazada' && (
        <div className="relative mt-4 rounded-2xl bg-white/15 ring-1 ring-white/20 p-3 text-sm">
          <p className="font-bold flex items-center gap-2"><XCircle size={18} className="shrink-0" /> Esta vez no quedaste seleccionado.</p>
          {post.motivoRechazo && <p className="text-white/85 mt-1">Motivo: {post.motivoRechazo}</p>}
          <p className="text-white/85 mt-1">Puedes corregir tus datos y volver a postularte.</p>
        </div>
      )}

      {(!post || estado === 'rechazada') && !abierto && (
        <button type="button" onClick={() => setAbierto(true)} className="vk-presion relative mt-4 w-full sm:w-auto bg-white text-blue-700 font-black text-sm px-5 py-3 rounded-2xl shadow-md cursor-pointer flex items-center justify-center gap-2">
          <Send size={16} /> {estado === 'rechazada' ? 'Volver a postularme' : 'Postularme al año gratis'}
        </button>
      )}

      {abierto && (
        <form onSubmit={enviar} className="relative mt-4 bg-white text-slate-800 rounded-3xl p-4 space-y-3">
          <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase">{esBarberia ? 'Nombre del establecimiento' : 'Tu nombre'}</span>
            <input className={claseCampo} value={val('nombre', nombrePerfil || '')} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase">WhatsApp</span>
              <input className={claseCampo} inputMode="tel" value={val('whatsapp', perfil.whatsapp || perfil.telefono || '')} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></label>
            <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase">Ciudad</span>
              <input className={claseCampo} value={val('ciudad', perfil.ciudad || '')} onChange={(e) => setF({ ...f, ciudad: e.target.value })} /></label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase">{esBarberia ? 'Barberos en tu equipo' : 'Años de experiencia'}</span>
              <input className={claseCampo} inputMode="numeric" value={val('tamano')} onChange={(e) => setF({ ...f, tamano: e.target.value })} placeholder={esBarberia ? 'Ej: 4' : 'Ej: 6'} /></label>
            <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase">Instagram (opcional)</span>
              <input className={claseCampo} value={val('instagram', perfil.instagram || '')} onChange={(e) => setF({ ...f, instagram: e.target.value })} placeholder="@tucuenta" /></label>
          </div>
          <label className="block"><span className="text-[11px] font-bold text-slate-500 uppercase">¿Por qué quieres ser parte del lanzamiento?</span>
            <textarea rows={3} className={claseCampo} value={val('motivo')} onChange={(e) => setF({ ...f, motivo: e.target.value })} placeholder={esBarberia ? 'Cuéntanos de tu barbería, tus clientes y cómo usarías VISARKA' : 'Cuéntanos de tu trabajo y cómo usarías VISARKA'} /></label>
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setAbierto(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 font-bold text-sm py-3 rounded-2xl cursor-pointer">Cancelar</button>
            <button type="submit" disabled={enviando} className="vk-presion flex-[2] bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black text-sm py-3 rounded-2xl cursor-pointer disabled:opacity-60">{enviando ? 'Enviando…' : 'Enviar postulación'}</button>
          </div>
        </form>
      )}
    </section>
  );
}
