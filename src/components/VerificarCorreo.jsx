import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { CheckCircle2, Loader2, MailCheck, MailWarning, RefreshCw, Send } from 'lucide-react';
import SalirBloqueo from '../clientes/SalirBloqueo';

const ESPERA = 60; // segundos antes de poder reenviar

// ¿Esta sesión todavía debe verificar su correo?
export const faltaVerificarCorreo = (u) => Boolean(u && u.email && !u.emailVerified);

async function enviarVerificacion(usuario) {
  const volver = window.location.pathname;
  try {
    const token = await usuario.getIdToken();
    const r = await fetch('/api/verificar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ volver }),
    });
    if (r.ok) return;
    if (r.status === 429) throw Object.assign(new Error('muchos'), { code: 'auth/too-many-requests' });
  } catch (e) {
    if (e?.code === 'auth/too-many-requests') throw e;
  }
  // Respaldo: el correo estándar de Firebase.
  await sendEmailVerification(usuario, { url: `${window.location.origin}${volver}` });
}

/*
  Verificación de correo obligatoria para profesionales y establecimientos.
  Cubre el panel y no se quita hasta que el correo quede verificado.
  Revisa sola cada pocos segundos, y al volver a la pestaña.
*/
export default function VerificarCorreo({ usuario, onVerificado }) {
  const [verificado, setVerificado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [espera, setEspera] = useState(0);
  const [revisando, setRevisando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  // El panel se vuelve a pintar seguido: el aviso se guarda en una referencia para que el reloj no se reinicie.
  const alVerificar = useRef(onVerificado);
  alVerificar.current = onVerificado;

  const revisar = useCallback(async (manual = false) => {
    if (!usuario) return false;
    if (manual) { setRevisando(true); setMensaje(''); setError(''); }
    try {
      await usuario.reload();
      if (usuario.emailVerified) {
        await usuario.getIdToken(true).catch(() => {});
        setVerificado(true);
        setTimeout(() => alVerificar.current?.(), 1400);
        return true;
      }
      if (manual) setMensaje('Todavía no aparece verificado. Abre el enlace del correo y vuelve aquí.');
    } catch {
      if (manual) setError('No pudimos revisar. Revisa tu conexión e intenta de nuevo.');
    } finally {
      if (manual) setRevisando(false);
    }
    return false;
  }, [usuario]);

  // Revisión automática: cada 6 s y al volver a la pestaña.
  useEffect(() => {
    if (verificado) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') revisar(); }, 6000);
    const alVolver = () => { if (document.visibilityState === 'visible') revisar(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', alVolver); window.removeEventListener('focus', alVolver); };
  }, [revisar, verificado]);

  useEffect(() => {
    if (espera <= 0) return undefined;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const enviar = async () => {
    if (enviando || espera > 0) return;
    setEnviando(true); setError(''); setMensaje('');
    try {
      await enviarVerificacion(usuario);
      setEnviado(true);
      setEspera(ESPERA);
    } catch (e) {
      setError(e?.code === 'auth/too-many-requests'
        ? 'Enviaste varios correos seguidos. Espera unos minutos y revisa tu bandeja y Spam.'
        : 'No se pudo enviar el correo. Revisa tu conexión e intenta de nuevo.');
    } finally { setEnviando(false); }
  };

  if (!usuario) return null;

  return (
    <div className="vk-capa fixed inset-0 z-[125] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Verifica tu correo">
      <div className="vk-aparecer w-full max-w-sm bg-white rounded-[2rem] shadow-2xl overflow-hidden">
        <div className={`${verificado ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-vk-intenso'} text-white px-5 pt-6 pb-11 text-center relative overflow-hidden transition-colors duration-500`}>
          <div className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/10" />
          <div className="absolute -left-8 -bottom-16 w-36 h-36 rounded-full bg-cyan-300/20" />
          <p className="relative text-[11px] font-extrabold uppercase tracking-widest text-sky-100">{verificado ? '¡Listo!' : 'Paso obligatorio'}</p>
          <h2 className="relative text-2xl font-black leading-tight mt-1">{verificado ? 'Correo verificado' : 'Verifica tu correo'}</h2>
          <p className="relative text-sm text-white/85 mt-1">{verificado ? 'Ya puedes usar tu panel.' : 'Así protegemos tu cuenta y te llegan los avisos de VISARKA.'}</p>
        </div>
        <div className="px-5 pb-5 -mt-8 relative space-y-4">
          <span className={`mx-auto w-16 h-16 rounded-2xl ring-4 ring-white shadow-xl flex items-center justify-center ${verificado ? 'bg-emerald-500 text-white' : 'bg-white text-sky-600'}`}>
            {verificado ? <CheckCircle2 size={30} /> : enviado ? <MailCheck size={30} /> : <MailWarning size={30} />}
          </span>

          {!verificado && (
            <>
              <div className="text-center">
                <p className="text-xs text-slate-500">{enviado ? 'Te enviamos el enlace a' : 'Enviaremos un enlace de verificación a'}</p>
                <p className="text-sm font-black text-slate-900 break-all">{usuario.email}</p>
              </div>

              <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 px-3.5 py-3 text-[12px] leading-snug text-amber-900">
                <p className="font-extrabold">📬 Revisa también la carpeta de Spam o Correo no deseado</p>
                <p className="mt-0.5">Es posible que el correo de verificación llegue allí. Si lo encuentras, márcalo como «No es spam».</p>
              </div>

              {error && <p className="text-sm text-rose-600 font-semibold text-center">{error}</p>}
              {mensaje && <p className="text-sm text-slate-600 font-semibold text-center">{mensaje}</p>}

              <button type="button" onClick={enviar} disabled={enviando || espera > 0}
                className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-4 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2">
                {enviando ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                {enviado ? (espera > 0 ? `Reenviar en ${espera}s` : 'Reenviar correo') : 'Verificar correo'}
              </button>
              {enviado && (
                <button type="button" onClick={() => revisar(true)} disabled={revisando}
                  className="vk-presion w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm py-3.5 rounded-2xl cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60">
                  {revisando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Ya lo verifiqué
                </button>
              )}
              <p className="text-[11px] text-slate-400 text-center">Esta ventana se cierra sola cuando abras el enlace del correo.</p>
              <SalirBloqueo />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
