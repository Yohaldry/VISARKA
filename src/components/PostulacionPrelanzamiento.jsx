import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { Rocket, Clock3, CheckCircle2, XCircle, Send, AlertTriangle, ChevronRight } from 'lucide-react';
import { faltantesBarberia, faltantesBarbero } from './perfilCompleto';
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

// Sin formulario: la postulación toma los datos del perfil. Si el perfil está incompleto,
// primero hay que completarlo (se dice exactamente qué falta y se lleva a donde se llena).
export default function PostulacionPrelanzamiento({ tipo, uid, perfil = {}, vinculados = 0, compacto = false, onCompletar }) {
  const post = usePostulacion(tipo, uid);
  const esBarberia = tipo === 'barberia';
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [verFaltan, setVerFaltan] = useState(false);

  if (!uid || post === undefined || perfil.membresiaCortesia === 'prelanzamiento') return null;
  const faltan = esBarberia ? faltantesBarberia(perfil, vinculados) : faltantesBarbero(perfil);

  const enviar = async () => {
    setError('');
    if (faltan.length) { setVerFaltan(true); return; }
    const nombre = esBarberia ? perfil.nombre : [perfil.nombre, perfil.apellido].filter(Boolean).join(' ');
    const datos = {
      uid, tipo, estado: 'pendiente',
      nombre: String(nombre || '').trim().slice(0, 120),
      email: String(perfil.email || perfil.correo || '').slice(0, 160),
      whatsapp: String(perfil.whatsapp || perfil.telefono || '').replace(/[^\d+]/g, '').slice(0, 20),
      ciudad: String(perfil.ciudad || '').trim().slice(0, 80),
      tamano: String(esBarberia ? vinculados : (perfil.experiencia || '')).trim().slice(0, 40),
      instagram: String(perfil.instagram || '').trim().slice(0, 80),
      motivo: '',
      creadoEn: serverTimestamp(),
    };
    setEnviando(true);
    try {
      await setDoc(doc(db, 'postulacionesPrelanzamiento', idPostulacion(tipo, uid)), datos);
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
              ? `Elegiremos ${CUPO_PRELANZAMIENTO} establecimientos para usar el plan Total sin pagar durante 12 meses. Postúlate con tu perfil y te avisamos aquí.`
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
          <p className="text-white/85 mt-1">Puedes mejorar tu perfil y volver a postularte.</p>
        </div>
      )}

      {(!post || estado === 'rechazada') && (verFaltan && faltan.length > 0 ? (
        <div className="relative mt-4 bg-white text-slate-800 rounded-3xl p-4">
          <p className="font-black text-slate-900 flex items-center gap-2"><AlertTriangle size={18} className="text-amber-500 shrink-0" /> Completa tu perfil para postularte</p>
          <p className="text-sm text-slate-500 mt-1">Usamos los datos de tu perfil para la postulación. Te falta:</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {faltan.map((t) => <li key={t} className="text-xs font-bold text-amber-900 bg-amber-50 ring-1 ring-amber-200 rounded-full px-2.5 py-1">{t}</li>)}
          </ul>
          <div className="flex gap-2 mt-4">
            <button type="button" onClick={() => setVerFaltan(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 font-bold text-sm py-3 rounded-2xl cursor-pointer">Cerrar</button>
            {onCompletar && <button type="button" onClick={onCompletar} className="vk-presion flex-[2] bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black text-sm py-3 rounded-2xl cursor-pointer flex items-center justify-center gap-1">Completar mi perfil <ChevronRight size={16} /></button>}
          </div>
        </div>
      ) : (
        <button type="button" onClick={enviar} disabled={enviando} className="vk-presion relative mt-4 w-full sm:w-auto bg-white text-blue-700 font-black text-sm px-5 py-3 rounded-2xl shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60">
          <Send size={16} /> {enviando ? 'Enviando…' : estado === 'rechazada' ? 'Volver a postularme' : 'Postularme al año gratis'}
        </button>
      ))}
      {error && <p className="relative mt-2 text-xs font-bold text-white bg-rose-500/80 rounded-xl px-3 py-2">{error}</p>}
    </section>
  );
}
