// Página del link de invitación: la administradora crea su acceso (o entra con su cuenta)
// y queda lista para el panel del local con los permisos que le dio el dueño.
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { AlertCircle, Building2, CheckCircle2, Eye, EyeOff, Loader2, Lock, ShieldCheck, User, UserCog } from 'lucide-react';
import { auth, authCliente } from '../components/firebase';
import { continuarConCuentaCliente } from '../clientes/pasarRol';
import { mensajeErrorAuth } from '../clientes/cuentaCliente';
import { PERMISOS_ADMIN, aceptarInvitacion, leerInvitacion } from './administradoras';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

export default function AccesoAdministradora() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const codigo = (params.get('codigo') || '').toUpperCase();
  const [inv, setInv] = useState(undefined);
  const [nombre, setNombre] = useState('');
  const [clave, setClave] = useState('');
  const [ver, setVer] = useState(false);
  const [modo, setModo] = useState('crear');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    let vivo = true;
    leerInvitacion(codigo).then((x) => { if (vivo) { setInv(x); setNombre(x?.nombre || ''); } });
    return () => { vivo = false; };
  }, [codigo]);

  const enviar = async (e) => {
    e.preventDefault();
    if (cargando) return;
    if (!nombre.trim()) return setError('Escribe tu nombre.');
    if (clave.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    setCargando(true); setError('');
    try {
      try {
        if (modo === 'crear') await createUserWithEmailAndPassword(authCliente, inv.email, clave);
        else await signInWithEmailAndPassword(authCliente, inv.email, clave);
      } catch (err) {
        if (String(err?.code).includes('email-already-in-use')) {
          setModo('entrar');
          throw Object.assign(new Error('existe'), { mensaje: 'Ese correo ya tiene cuenta en VISARKA. Escribe su contraseña para entrar.' });
        }
        throw err;
      }
      await continuarConCuentaCliente();
      await aceptarInvitacion(inv, auth.currentUser, nombre);
      setListo(true);
      setTimeout(() => navigate('/panelestablecimientos', { replace: true }), 1600);
    } catch (err) {
      console.error(err);
      const c = String(err?.code || '');
      if (c.includes('permission')) setError('Esta invitación ya se usó o fue anulada. Pídele al dueño una nueva.');
      else if (c.includes('invalid-credential') || c.includes('wrong-password')) setError('Contraseña incorrecta.');
      else setError(err.mensaje || mensajeErrorAuth(err));
    } finally { setCargando(false); }
  };

  return (
    <div className="min-h-dvh bg-gradient-to-br from-violet-50 via-white to-sky-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-5">
          <img src={LOGO} alt="VISARKA" className="w-14 h-14 mx-auto object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <p className="text-[11px] font-black tracking-[0.25em] text-violet-600 mt-2">VISARKA · ADMINISTRADORAS</p>
        </div>
        <div className="vk-aparecer rounded-3xl bg-white shadow-xl shadow-violet-500/10 ring-1 ring-slate-200 overflow-hidden">
          {inv === undefined ? (
            <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-violet-600" /></div>
          ) : !inv || inv.estado !== 'pendiente' ? (
            <div className="p-6 text-center space-y-2">
              <span className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto"><AlertCircle size={26} /></span>
              <h1 className="text-lg font-black text-slate-900">{inv ? 'Esta invitación ya se usó' : 'Invitación no encontrada'}</h1>
              <p className="text-sm text-slate-500">{inv ? 'Si ya creaste tu acceso, entra desde el acceso de establecimientos.' : 'Revisa el link o pídele al dueño del local una nueva invitación.'}</p>
              <a href="/acceso/establecimiento" className="inline-block mt-3 bg-vk text-white font-extrabold text-sm px-5 py-3 rounded-full">Ir al acceso</a>
            </div>
          ) : listo ? (
            <div className="p-8 text-center space-y-2">
              <span className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto vk-pop"><CheckCircle2 size={32} /></span>
              <h1 className="text-xl font-black text-slate-900">¡Acceso listo!</h1>
              <p className="text-sm text-slate-500">Abriendo el panel de {inv.sedeNombre || 'tu local'}…</p>
            </div>
          ) : (
            <>
              <div className="bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 text-white px-5 py-4">
                <p className="text-[10px] font-black tracking-[0.2em] text-white/70 flex items-center gap-1"><UserCog size={12} /> TE INVITARON A ADMINISTRAR</p>
                <p className="text-xl font-black flex items-center gap-2 mt-0.5"><Building2 size={18} /> {inv.sedeNombre || 'El local'}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  <span className="text-[10px] font-bold bg-white/20 rounded-full px-2 py-0.5">Resumen</span>
                  {(inv.permisos || []).map((p) => <span key={p} className="text-[10px] font-bold bg-white/20 rounded-full px-2 py-0.5">{PERMISOS_ADMIN.find((x) => x.id === p)?.texto || p}</span>)}
                </div>
              </div>
              <form onSubmit={enviar} className="p-5 space-y-3">
                <div>
                  <label htmlFor="adm-correo" className="block mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Correo</label>
                  <input id="adm-correo" value={inv.email} readOnly className="w-full bg-slate-100 rounded-xl px-3 py-3 text-[16px] text-slate-600 outline-none" />
                </div>
                {modo === 'crear' && (
                  <div>
                    <label htmlFor="adm-nombre" className="block mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Tu nombre</label>
                    <div className="relative"><User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input id="adm-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-violet-500 rounded-xl pl-9 pr-3 py-3 text-[16px] outline-none" /></div>
                  </div>
                )}
                <div>
                  <label htmlFor="adm-clave" className="block mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{modo === 'crear' ? 'Crea tu contraseña' : 'Contraseña de tu cuenta'}</label>
                  <div className="relative"><Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input id="adm-clave" type={ver ? 'text' : 'password'} value={clave} onChange={(e) => setClave(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
                      className="w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-violet-500 rounded-xl pl-9 pr-10 py-3 text-[16px] outline-none" />
                    <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 cursor-pointer">{ver ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </div>
                </div>
                {error && <p className="text-[13px] font-bold text-rose-600 flex items-start gap-1.5"><AlertCircle size={15} className="shrink-0 mt-0.5" /> {error}</p>}
                <button type="submit" disabled={cargando} className="vk-presion w-full py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg shadow-violet-500/25">
                  {cargando ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />} {modo === 'crear' ? 'Crear mi acceso' : 'Entrar y aceptar'}
                </button>
                <button type="button" onClick={() => { setModo(modo === 'crear' ? 'entrar' : 'crear'); setError(''); }} className="w-full text-[13px] font-bold text-violet-700 cursor-pointer">
                  {modo === 'crear' ? 'Ya tengo cuenta en VISARKA con este correo' : 'Crear un acceso nuevo'}
                </button>
                <p className="text-[11px] text-slate-400 text-center">Por privacidad, las administradoras no ven el teléfono ni el correo de los clientes.</p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
