import React, { useEffect, useRef, useState } from 'react';
import { RecaptchaVerifier, linkWithPhoneNumber } from 'firebase/auth';
import { CheckCircle2, Loader2, MessageSquareText, Smartphone, X } from 'lucide-react';
import { auth } from '../firebase';
import { paisDe } from '../ubicacion/moneda';

const INDICATIVOS = { Colombia: '57', Venezuela: '58', 'Estados Unidos': '1', México: '52', Mexico: '52' };
const indicativo = (pais) => INDICATIVOS[pais] || INDICATIVOS[paisDe(pais)?.nombre] || '57';

const MENSAJES = {
  'auth/invalid-phone-number': 'Ese número no es válido. Revisa el indicativo y los dígitos.',
  'auth/too-many-requests': 'Hiciste muchos intentos. Espera unos minutos e intenta de nuevo.',
  'auth/invalid-verification-code': 'El código no coincide. Revísalo e intenta de nuevo.',
  'auth/code-expired': 'El código venció. Pide uno nuevo.',
  'auth/credential-already-in-use': 'Ese celular ya está verificado en otra cuenta de VISARKA.',
  'auth/account-exists-with-different-credential': 'Ese celular ya está verificado en otra cuenta de VISARKA.',
  'auth/provider-already-linked': 'Tu cuenta ya tiene un celular verificado.',
  'auth/operation-not-allowed': 'La verificación por SMS todavía no está activada en VISARKA. Avísale al administrador.',
  'auth/quota-exceeded': 'Se agotó el cupo de SMS por hoy. Intenta mañana.',
  'auth/captcha-check-failed': 'No pudimos comprobar que no eres un robot. Recarga la página e intenta de nuevo.',
};

/*
  Verificación del celular con un código por SMS (Firebase Authentication).
  El número queda unido a la cuenta: el servidor lo lee para dar el check azul.
*/
export default function VerificarCelular({ telefono = '', pais = 'Colombia', onCerrar, onListo }) {
  const limpio = String(telefono || '').replace(/\D/g, '');
  const ind = indicativo(pais);
  const [numero, setNumero] = useState(limpio.startsWith(ind) && limpio.length > 10 ? limpio.slice(ind.length) : limpio);
  const [paso, setPaso] = useState('numero');
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const confirmacion = useRef(null);
  const verificador = useRef(null);

  useEffect(() => {
    if (import.meta.env.VITE_FIREBASE_EMULADOR === 'true') auth.settings.appVerificationDisabledForTesting = true;
    return () => { try { verificador.current?.clear(); } catch { /* ya limpio */ } };
  }, []);

  const enviar = async (e) => {
    e?.preventDefault();
    setError('');
    const digitos = numero.replace(/\D/g, '');
    if (digitos.length < 7) { setError('Escribe tu número completo.'); return; }
    setCargando(true);
    try {
      if (!verificador.current) verificador.current = new RecaptchaVerifier(auth, 'vk-recaptcha', { size: 'invisible' });
      confirmacion.current = await linkWithPhoneNumber(auth.currentUser, `+${ind}${digitos}`, verificador.current);
      setPaso('codigo');
    } catch (err) {
      setError(MENSAJES[err?.code] || 'No pudimos enviar el SMS. Intenta de nuevo.');
      try { verificador.current?.clear(); } catch { /* nada */ }
      verificador.current = null;
    }
    setCargando(false);
  };

  const confirmar = async (e) => {
    e.preventDefault();
    setError('');
    if (codigo.replace(/\D/g, '').length < 6) { setError('El código tiene 6 dígitos.'); return; }
    setCargando(true);
    try {
      await confirmacion.current.confirm(codigo.replace(/\D/g, ''));
      await auth.currentUser?.reload();
      setPaso('listo');
      setTimeout(() => onListo?.(), 1300);
    } catch (err) {
      setError(MENSAJES[err?.code] || 'No pudimos confirmar el código.');
    }
    setCargando(false);
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Verificar celular">
      <button type="button" aria-label="Cerrar" onClick={onCerrar} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm cursor-default" />
      <div className="vk-aparecer relative w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        <div className="relative bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white px-5 pt-5 pb-4">
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion absolute right-3 top-3 w-9 h-9 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"><X size={18} /></button>
          <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center"><Smartphone size={22} /></span>
          <p className="mt-2 text-lg font-black">Verifica tu celular</p>
          <p className="text-xs text-white/85">Te mandamos un código por SMS. Es uno de los requisitos del check azul.</p>
        </div>
        <div className="p-5">
          {paso === 'numero' && (
            <form onSubmit={enviar} className="space-y-3">
              <label className="block text-xs font-bold text-slate-600" htmlFor="vc-numero">Tu celular</label>
              <div className="flex items-center gap-2 rounded-2xl ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 px-3 h-12">
                <span className="text-sm font-black text-slate-700">+{ind}</span>
                <input id="vc-numero" inputMode="tel" autoComplete="tel-national" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="300 000 0000" className="flex-1 min-w-0 bg-transparent outline-none text-base text-slate-900" />
              </div>
              {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
              <button type="submit" disabled={cargando} className="vk-presion w-full h-12 rounded-2xl bg-vk text-white font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {cargando ? <Loader2 size={16} className="animate-spin" /> : <MessageSquareText size={16} />} Enviarme el código
              </button>
            </form>
          )}
          {paso === 'codigo' && (
            <form onSubmit={confirmar} className="space-y-3">
              <p className="text-sm text-slate-600">Escribe el código que llegó a <b>+{ind} {numero}</b>.</p>
              <input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} aria-label="Código de 6 dígitos" placeholder="••••••"
                className="w-full h-14 rounded-2xl ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 outline-none text-center text-2xl font-black tracking-[0.5em] text-slate-900" />
              {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
              <button type="submit" disabled={cargando} className="vk-presion w-full h-12 rounded-2xl bg-vk text-white font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {cargando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Confirmar
              </button>
              <button type="button" onClick={() => { setPaso('numero'); setCodigo(''); setError(''); }} className="w-full text-xs font-bold text-blue-700 cursor-pointer">Cambiar número o pedir otro código</button>
            </form>
          )}
          {paso === 'listo' && (
            <div className="text-center py-4">
              <span className="vk-nivel-pop inline-flex w-14 h-14 rounded-full bg-emerald-500 text-white items-center justify-center"><CheckCircle2 size={28} /></span>
              <p className="mt-2 font-black text-slate-900">¡Celular verificado!</p>
            </div>
          )}
          <div id="vk-recaptcha" />
        </div>
      </div>
    </div>
  );
}
