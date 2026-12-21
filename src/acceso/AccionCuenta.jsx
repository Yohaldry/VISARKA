import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applyActionCode, confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react';
import FondoAcceso from './FondoAcceso';
import { authCliente } from '../components/firebase';
import { LOGO_VISARKA } from '../clientes/cuentaCliente';
import './acceso.css';

// Página de VISARKA a la que llegan los enlaces de los correos de Firebase Auth
// (Authentication → Plantillas → URL de acción personalizada: https://visarka.com/cuenta/accion).
const GRADIENTE = 'linear-gradient(135deg,#2563eb,#7c3aed 55%,#06b6d4)';

const errorCodigo = (e) => {
  const c = String(e?.code || '');
  if (c.includes('expired')) return 'Este enlace ya venció. Pide uno nuevo desde «¿Olvidaste tu contraseña?».';
  if (c.includes('invalid-action-code')) return 'Este enlace ya se usó o no es válido. Pide uno nuevo.';
  if (c.includes('weak-password')) return 'La contraseña es muy débil. Usa al menos 6 caracteres.';
  if (c.includes('network')) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return 'No pudimos completar la acción. Pide un enlace nuevo.';
};

// Solo se sigue la URL de continuación si es de VISARKA.
const destinoSeguro = (url) => {
  try {
    const u = new URL(url);
    if (u.origin === window.location.origin) return u.pathname + u.search;
  } catch { /* sin url */ }
  return '/acceso';
};

export default function AccionCuenta() {
  const [params] = useSearchParams();
  const modo = params.get('mode');
  const codigo = params.get('oobCode') || '';
  const volver = destinoSeguro(params.get('continueUrl'));

  const [estado, setEstado] = useState('cargando'); // cargando | formulario | listo | error
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [ver, setVer] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    if (!codigo) { setEstado('error'); setError('El enlace está incompleto. Ábrelo de nuevo desde tu correo.'); return; }
    if (modo === 'resetPassword') {
      verifyPasswordResetCode(authCliente, codigo)
        .then((e) => { if (vivo) { setEmail(e); setEstado('formulario'); } })
        .catch((e) => { if (vivo) { setError(errorCodigo(e)); setEstado('error'); } });
    } else if (modo === 'verifyEmail' || modo === 'recoverEmail') {
      applyActionCode(authCliente, codigo)
        .then(() => vivo && setEstado('listo'))
        .catch((e) => { if (vivo) { setError(errorCodigo(e)); setEstado('error'); } });
    } else { setEstado('error'); setError('Este enlace no es válido.'); }
    return () => { vivo = false; };
  }, [modo, codigo]);

  const guardar = async (ev) => {
    ev.preventDefault();
    if (pass.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    if (pass !== pass2) return setError('Las dos contraseñas no coinciden.');
    setGuardando(true); setError('');
    try {
      await confirmPasswordReset(authCliente, codigo, pass);
      setEstado('listo');
    } catch (e) { setError(errorCodigo(e)); }
    finally { setGuardando(false); }
  };

  const titulo = modo === 'resetPassword' ? 'Crea tu nueva contraseña' : 'Verificación de tu cuenta';

  return (
    <div className="relative min-h-[100dvh] grid place-items-center px-4 py-10 overflow-hidden">
      <FondoAcceso />
      <div className="ac-entra relative w-full max-w-md">
        <div className="text-center mb-5">
          <img src={LOGO_VISARKA} alt="VISARKA" className="mx-auto w-14 h-14 rounded-2xl bg-white shadow-lg object-contain" />
          <p className="mt-2 text-[13px] font-black tracking-[0.35em] text-slate-900">VISARKA</p>
        </div>
        <div className="rounded-3xl bg-white/90 backdrop-blur-xl ring-1 ring-white shadow-[0_30px_60px_-30px_rgba(30,41,59,.45)] overflow-hidden">
          <div className="h-1.5" style={{ background: GRADIENTE }} />
          <div className="p-6 sm:p-8">
            {estado === 'cargando' && (
              <div className="py-10 text-center text-slate-500"><Loader2 className="mx-auto animate-spin" size={28} /><p className="mt-3 text-sm font-semibold">Revisando tu enlace…</p></div>
            )}

            {estado === 'error' && (
              <div className="text-center">
                <span className="mx-auto w-14 h-14 rounded-2xl grid place-items-center bg-rose-50 text-rose-600"><AlertCircle size={26} /></span>
                <h1 className="mt-4 text-xl font-black text-slate-900">No pudimos abrir el enlace</h1>
                <p className="mt-2 text-sm text-slate-500">{error}</p>
                <Link to={volver} className="vk-presion mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg" style={{ background: GRADIENTE }}>Ir a iniciar sesión <ArrowRight size={16} /></Link>
              </div>
            )}

            {estado === 'formulario' && (
              <form onSubmit={guardar} noValidate>
                <span className="w-12 h-12 rounded-2xl grid place-items-center text-white" style={{ background: GRADIENTE }}><KeyRound size={22} /></span>
                <h1 className="mt-4 text-2xl font-black text-slate-900">{titulo}</h1>
                <p className="mt-1 text-sm text-slate-500">Para la cuenta <b className="text-slate-700 break-all">{email}</b></p>
                <div className="mt-5 space-y-3">
                  {[['ac-nueva', 'Nueva contraseña', pass, setPass], ['ac-nueva2', 'Repite la contraseña', pass2, setPass2]].map(([id, et, v, set]) => (
                    <div key={id}>
                      <label htmlFor={id} className="block mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{et}</label>
                      <div className="ac-campo flex items-center gap-2 rounded-2xl bg-slate-50 ring-1 ring-slate-200 px-3.5">
                        <Lock size={17} className="text-slate-400" />
                        <input id={id} type={ver ? 'text' : 'password'} value={v} onChange={(e) => { set(e.target.value); setError(''); }} autoComplete="new-password" placeholder="Mínimo 6 caracteres"
                          className="min-w-0 flex-1 bg-transparent py-3 text-[16px] sm:text-[15px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none" />
                        {id === 'ac-nueva' && <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'} className="text-slate-400 hover:text-slate-700 cursor-pointer">{ver ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
                      </div>
                    </div>
                  ))}
                </div>
                {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] font-bold text-rose-700 flex items-center gap-1.5"><AlertCircle size={15} /> {error}</p>}
                <button type="submit" disabled={guardando} className="vk-presion mt-5 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg disabled:opacity-60 cursor-pointer" style={{ background: GRADIENTE }}>
                  {guardando && <Loader2 size={16} className="animate-spin" />} Guardar contraseña
                </button>
              </form>
            )}

            {estado === 'listo' && (
              <div className="text-center">
                <span className="mx-auto w-14 h-14 rounded-2xl grid place-items-center bg-emerald-50 text-emerald-600"><CheckCircle2 size={28} /></span>
                <h1 className="mt-4 text-xl font-black text-slate-900">{modo === 'resetPassword' ? '¡Contraseña actualizada!' : '¡Listo, cuenta verificada!'}</h1>
                <p className="mt-2 text-sm text-slate-500">{modo === 'resetPassword' ? 'Ya puedes entrar a VISARKA con tu nueva contraseña.' : 'Ya puedes seguir usando VISARKA.'}</p>
                <Link to={volver} className="vk-presion mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg" style={{ background: GRADIENTE }}>Iniciar sesión <ArrowRight size={16} /></Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
