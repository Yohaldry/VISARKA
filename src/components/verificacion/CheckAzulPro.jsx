import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { BadgeCheck, Check, ChevronDown, ChevronRight, Loader2, Lock } from 'lucide-react';
import { auth, db } from '../firebase';
import { requisitosPro } from './requisitos';
import VerificarCelular from './VerificarCelular';
import MetodosPagoPro from './MetodosPagoPro';

// ¿Cuántas cuentas (profesionales o establecimientos) se registraron con su link de referido?
function useReferidos(uid, email) {
  const [n, setN] = useState(null);
  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    const claves = [uid, email].filter(Boolean);
    Promise.all(['profesionales', 'establecimientos'].flatMap((col) => claves.map((k) => getDocs(query(collection(db, col), where('ref', '==', k), limit(3))).then((s) => s.docs.map((d) => `${col}/${d.id}`)).catch(() => []))))
      .then((l) => vivo && setN(new Set(l.flat()).size));
    return () => { vivo = false; };
  }, [uid, email]);
  return n;
}

/*
  Tarjeta «Tu check azul» del profesional: muestra los 8 requisitos y, cuando se cumplen todos,
  pide al servidor que revise y ponga el check (el servidor vuelve a comprobar cada requisito).
*/
export default function CheckAzulPro({ uid, perfil, verif, onIr, onEditarPerfil, onAviso }) {
  const usuario = auth.currentUser;
  const referidos = useReferidos(uid, usuario?.email);
  const [, refrescar] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const [celular, setCelular] = useState(false);
  const [pagos, setPagos] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const pedido = useRef(false);

  const lista = useMemo(() => requisitosPro({
    correo: Boolean(usuario?.emailVerified || perfil?.correoVerificado),
    celular: Boolean(usuario?.phoneNumber || perfil?.telefonoVerificado),
    perfil: { ...perfil, email: perfil?.email || usuario?.email },
    registros: verif?.registros || 0,
    domicilios: verif?.domicilios || 0,
    clientes: verif?.clientes || 0,
    referidos: referidos || 0,
  }), [usuario?.emailVerified, usuario?.phoneNumber, perfil, verif, referidos]);
  const hechos = lista.filter((r) => r.ok).length;
  const completo = hechos === lista.length;

  useEffect(() => {
    if (!completo || perfil?.verificado || pedido.current || !usuario) return;
    pedido.current = true;
    setRevisando(true);
    usuario.getIdToken().then((t) => fetch('/api/verificar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ accion: 'sello' }) }))
      .then((r) => r.json().catch(() => ({})))
      .then((d) => { if (d.verificado) onAviso?.('¡Ya tienes el check azul de VISARKA! ✓'); })
      .catch(() => {})
      .finally(() => setRevisando(false));
  }, [completo, perfil?.verificado, usuario, onAviso]);

  if (!perfil || perfil.verificado || !verif || referidos === null) return null;

  const accion = {
    celular: () => setCelular(true),
    pagos: () => setPagos(true),
    actividad: () => onIr?.('facturacion'),
    foto: () => onEditarPerfil?.(),
    perfil: () => onEditarPerfil?.(),
    clientes: () => onIr?.('clientes'),
    referidos: () => onIr?.('comunidad'),
  };

  return (
    <section className="vk-aparecer relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/25">
      <span aria-hidden className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/10" />
      <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="relative w-full flex items-center gap-3 p-3.5 text-left cursor-pointer">
        <span className="relative w-12 h-12 shrink-0">
          <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="24" cy="24" r="21" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="4" />
            <circle cx="24" cy="24" r="21" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray={2 * Math.PI * 21} strokeDashoffset={2 * Math.PI * 21 * (1 - hechos / lista.length)} className="transition-[stroke-dashoffset] duration-700" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center"><BadgeCheck size={22} /></span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-black uppercase tracking-[0.18em] text-white/80">Tu check azul</span>
          <span className="block font-black leading-tight">{revisando ? 'Revisando tu cuenta…' : completo ? '¡Cumples todo! Activando tu check…' : `${hechos} de ${lista.length} requisitos listos`}</span>
          <span className="block text-[11px] text-white/85">Las cuentas verificadas generan más confianza a los clientes.</span>
        </span>
        {revisando ? <Loader2 size={18} className="animate-spin shrink-0" /> : <ChevronDown size={18} className={`shrink-0 transition-transform ${abierto ? 'rotate-180' : ''}`} />}
      </button>
      {abierto && (
        <ul className="relative px-2.5 pb-2.5 space-y-1.5">
          {lista.map((r) => (
            <li key={r.id}>
              <button type="button" disabled={r.ok || !accion[r.id]} onClick={accion[r.id]}
                className={`w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left ${r.ok ? 'bg-white/15' : 'bg-white text-slate-900 vk-presion cursor-pointer'}`}>
                <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${r.ok ? 'bg-emerald-400 text-white' : 'bg-slate-100 text-slate-400'}`}>{r.ok ? <Check size={15} strokeWidth={3} /> : <Lock size={13} />}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13px] font-black ${r.ok ? 'text-white' : 'text-slate-900'}`}>{r.titulo}</span>
                  <span className={`block text-[11px] truncate ${r.ok ? 'text-white/80' : 'text-slate-500'}`}>{r.detalle}</span>
                </span>
                {!r.ok && accion[r.id] && <ChevronRight size={16} className="text-slate-400 shrink-0" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {celular && createPortal(<VerificarCelular telefono={perfil.telefono} pais={perfil.pais} onCerrar={() => setCelular(false)} onListo={() => { setCelular(false); refrescar((x) => x + 1); onAviso?.('Celular verificado ✓'); }} />, document.body)}
      {pagos && createPortal(<MetodosPagoPro uid={uid} perfil={perfil} onCerrar={() => setPagos(false)} onAviso={onAviso} />, document.body)}
    </section>
  );
}
