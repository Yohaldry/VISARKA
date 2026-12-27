import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { BadgeCheck, Check, ChevronDown, ChevronRight, Loader2, Lock } from 'lucide-react';
import { auth, db } from '../firebase';
import { requisitosPro } from './requisitos';
import VerificarCelular from './VerificarCelular';
import MetodosPagoPro from './MetodosPagoPro';
import CertificadosPro from './CertificadosPro';
import { resumenCert, useMisCertificados } from './certificados';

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
  Tarjeta «Tu check azul» del profesional: muestra los 9 requisitos y, cuando se cumplen todos,
  pide al servidor que revise y ponga el check (el servidor vuelve a comprobar cada requisito).
*/
export default function CheckAzulPro({ uid, perfil, verif, onIr, onEditarPerfil, onAviso, abiertoInicial = false }) {
  const usuario = auth.currentUser;
  const referidos = useReferidos(uid, usuario?.email);
  const certs = useMisCertificados(uid);
  const [certAbierto, setCertAbierto] = useState(false);
  const [, refrescar] = useState(0);
  const [abierto, setAbierto] = useState(abiertoInicial);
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
    certificados: resumenCert(certs || []),
  }), [usuario?.emailVerified, usuario?.phoneNumber, perfil, verif, referidos, certs]);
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

  if (!perfil || perfil.verificado || !verif || referidos === null || certs === null) return null;

  const accion = {
    celular: () => setCelular(true),
    pagos: () => setPagos(true),
    actividad: () => onIr?.('facturacion'),
    foto: () => onEditarPerfil?.(),
    perfil: () => onEditarPerfil?.(),
    clientes: () => onIr?.('clientes'),
    referidos: () => onIr?.('comunidad'),
    certificado: () => setCertAbierto(true),
  };

  return (
    <section className="vk-aparecer relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/20">
      <span aria-hidden className="vk-nivel-brillo absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="relative w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer">
        <span className="relative w-8 h-8 shrink-0">
          <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="5" />
            <circle cx="24" cy="24" r="20" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray={2 * Math.PI * 20} strokeDashoffset={2 * Math.PI * 20 * (1 - hechos / lista.length)} className="transition-[stroke-dashoffset] duration-700" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center"><BadgeCheck size={15} /></span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-black leading-tight truncate">{revisando ? 'Revisando tu cuenta…' : completo ? '¡Cumples todo! Activando tu check…' : 'Consigue tu check azul'}</span>
          <span className="block text-[10.5px] text-white/85 truncate">{hechos} de {lista.length} requisitos listos · toca para ver</span>
        </span>
        {revisando ? <Loader2 size={16} className="animate-spin shrink-0" /> : <ChevronDown size={16} className={`shrink-0 transition-transform ${abierto ? 'rotate-180' : ''}`} />}
      </button>
      {abierto && (
        <ul className="relative px-2.5 pb-2.5 space-y-1.5">
          {lista.map((r) => (
            <li key={r.id}>
              <button type="button" disabled={(r.ok && r.id !== 'certificado') || !accion[r.id]} onClick={accion[r.id]}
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
      {certAbierto && createPortal(<CertificadosPro uid={uid} perfil={perfil} onCerrar={() => setCertAbierto(false)} onAviso={onAviso} />, document.body)}
      {pagos && createPortal(<MetodosPagoPro uid={uid} perfil={perfil} onCerrar={() => setPagos(false)} onAviso={onAviso} />, document.body)}
    </section>
  );
}
