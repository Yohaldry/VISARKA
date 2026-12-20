import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { CalendarHeart, Check, Coffee, Loader2, Sparkles, X } from 'lucide-react';
import { db, auth } from '../../components/firebase';
import { datosQuincena, diasDeQuincena, indiceQuincena } from './metasAutomaticas';

const SEMANA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const CLAVE_LUEGO = 'vk-descansos-luego-';

// Días de descanso del profesional por quincena: { [indiceQuincena]: ['yyyy-mm-dd'] } en profesionales/{uid}.descansos
export function useDescansos() {
  const [uid, setUid] = useState(auth.currentUser?.uid || null);
  const [estado, setEstado] = useState({ cargado: false, descansos: {} });
  useEffect(() => auth.onAuthStateChanged((u) => setUid(u?.uid || null)), []);
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(doc(db, 'profesionales', uid),
      (s) => setEstado({ cargado: true, descansos: s.exists() ? (s.data().descansos || {}) : {} }),
      () => setEstado({ cargado: true, descansos: {} }));
  }, [uid]);
  const guardar = (idx, dias) => updateDoc(doc(db, 'profesionales', uid), { [`descansos.${idx}`]: [...dias].sort() });
  return { uid, ...estado, guardar };
}

// Ventana para elegir los días de descanso de una quincena.
export function ModalDescansos({ idx, inicial = [], inicio = false, onGuardar, onCerrar, onLuego }) {
  const q = useMemo(() => datosQuincena(idx), [idx]);
  const dias = useMemo(() => diasDeQuincena(q), [q]);
  const [elegidos, setElegidos] = useState(() => new Set(inicial));
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');
  const n = elegidos.size;
  const trabajo = Math.max(0, q.dias - n);
  const alternar = (f) => setElegidos((s) => { const x = new Set(s); if (x.has(f)) x.delete(f); else x.add(f); return x; });

  const guardar = async (lista) => {
    setGuardando(true); setError('');
    try {
      await onGuardar([...lista]);
      setListo(true);
      setTimeout(onCerrar, 1100);
    } catch (e) {
      console.error(e); setError('No se pudo guardar. Revisa tu conexión.'); setGuardando(false);
    }
  };

  return createPortal(
    <div className="vk-capa fixed inset-0 z-[110] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-descansos">
      <div className="vk-aparecer relative w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white px-5 pt-5 pb-6 shrink-0">
          <span aria-hidden className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 animate-pulse" />
          <span aria-hidden className="absolute right-10 bottom-[-30px] w-24 h-24 rounded-full bg-cyan-300/20 animate-pulse [animation-delay:.5s]" />
          {!inicio && <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"><X size={18} /></button>}
          <p className="relative text-[11px] font-extrabold uppercase tracking-widest text-sky-100 flex items-center gap-1.5">
            {inicio ? <><Sparkles size={13} /> Nueva quincena</> : <><CalendarHeart size={13} /> Días de descanso</>}
          </p>
          <h2 id="titulo-descansos" className="relative text-2xl font-black mt-1 leading-tight">
            {inicio ? '¿Cuántos días vas a descansar?' : `Quincena ${q.nombre}`}
          </h2>
          <p className="relative text-sm text-sky-50 mt-1">
            {inicio ? `Quincena ${q.nombre}. Toca los días que no vas a trabajar y tu meta se calcula solo con los días que sí trabajas.` : 'Toca los días que no trabajas. Tu meta se ajusta a los días que sí trabajas.'}
          </p>
        </div>

        {listo ? (
          <div className="p-8 flex flex-col items-center text-center">
            <span className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 vk-aparecer"><Check size={32} /></span>
            <p className="mt-3 text-lg font-black text-slate-900">¡Listo!</p>
            <p className="text-sm text-slate-500">Tu meta ahora cuenta {trabajo} días de trabajo.</p>
          </div>
        ) : (
          <>
            <div className="p-5 overflow-y-auto">
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                {dias.map((f, i) => {
                  const d = new Date(`${f}T12:00:00`);
                  const on = elegidos.has(f);
                  return (
                    <button key={f} type="button" onClick={() => alternar(f)} aria-pressed={on}
                      style={{ animationDelay: `${i * 18}ms` }}
                      className={`vk-aparecer vk-presion relative rounded-2xl py-2 flex flex-col items-center ring-1 transition-all duration-200 cursor-pointer ${on ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white ring-transparent shadow-md shadow-orange-500/30 scale-[1.04]' : 'bg-slate-50 text-slate-700 ring-slate-200 hover:ring-blue-300'}`}>
                      <span className={`text-[10px] font-bold ${on ? 'text-white/85' : 'text-slate-400'}`}>{SEMANA[d.getDay()]}</span>
                      <span className="text-base font-black leading-none mt-0.5">{d.getDate()}</span>
                      {on && <Coffee size={11} className="mt-0.5" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 px-3 py-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Descanso</p>
                  <p className="text-xl font-black text-amber-900 tabular-nums">{n} {n === 1 ? 'día' : 'días'}</p>
                </div>
                <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 px-3 py-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Trabajas</p>
                  <p className="text-xl font-black text-emerald-900 tabular-nums">{trabajo} {trabajo === 1 ? 'día' : 'días'}</p>
                </div>
              </div>
              {error && <p role="alert" className="mt-3 text-sm font-semibold text-rose-600">{error}</p>}
            </div>
            <div className="p-5 pt-3 border-t border-slate-100 shrink-0 space-y-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <button type="button" disabled={guardando || trabajo === 0} onClick={() => guardar(elegidos)}
                className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-3.5 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                {guardando ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />} {n ? `Guardar ${n} ${n === 1 ? 'día' : 'días'} de descanso` : 'Guardar'}
              </button>
              {inicio && (
                <div className="flex gap-2">
                  <button type="button" disabled={guardando} onClick={() => guardar([])} className="vk-presion flex-1 py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer">No voy a descansar</button>
                  <button type="button" disabled={guardando} onClick={onLuego} className="vk-presion flex-1 py-2.5 rounded-2xl text-slate-400 text-sm font-bold cursor-pointer">Después</button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

// Al iniciar cada quincena pregunta una vez los días de descanso.
export function AlertaDescansosQuincena({ descansos: d, hoy = new Date() }) {
  const idx = indiceQuincena(hoy);
  const [cerrada, setCerrada] = useState(() => sessionStorage.getItem(CLAVE_LUEGO + idx) === '1');
  if (!d.uid || !d.cargado || cerrada || Array.isArray(d.descansos?.[idx])) return null;
  return (
    <ModalDescansos idx={idx} inicio onGuardar={(l) => d.guardar(idx, l)} onCerrar={() => setCerrada(true)}
      onLuego={() => { sessionStorage.setItem(CLAVE_LUEGO + idx, '1'); setCerrada(true); }} />
  );
}
