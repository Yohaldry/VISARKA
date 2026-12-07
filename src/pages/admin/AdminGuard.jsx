import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../components/firebase';
import CargandoVista from '../../components/CargandoVista.jsx';

const AdminPanel = lazy(() => import('./AdminPanel.jsx'));

// Acceso al panel admin: requiere sesión iniciada y que exista el documento
// admins/{uid} en Firestore (se crea a mano desde la consola de Firebase).
// Las reglas de Firestore (firestore.rules) aplican la misma condición en el servidor.
export default function AdminGuard() {
  const [estado, setEstado] = useState('verificando'); // verificando | sinSesion | denegado | autorizado
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setEstado('sinSesion');
        return;
      }
      setEstado('verificando');
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        setEstado(adminSnap.exists() ? 'autorizado' : 'denegado');
      } catch (err) {
        console.error('No se pudo verificar el rol de administrador:', err);
        setEstado('denegado');
      }
    });
    return () => unsub();
  }, []);

  const iniciarSesion = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setError('Correo o contraseña incorrectos.');
    } finally {
      setEnviando(false);
    }
  };

  if (estado === 'verificando') return <CargandoVista texto="Verificando acceso…" />;

  if (estado === 'autorizado') {
    return (
      <Suspense fallback={<CargandoVista />}>
        <AdminPanel />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4">
        <h1 className="text-lg font-black tracking-widest text-slate-900 text-center">VISARKA ADMIN</h1>

        {estado === 'denegado' ? (
          <>
            <p className="text-sm text-slate-600 text-center">
              Esta cuenta no tiene permisos de administrador.
            </p>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5 rounded-xl transition"
            >
              Cerrar sesión y usar otra cuenta
            </button>
          </>
        ) : (
          <form onSubmit={iniciarSesion} className="space-y-3">
            <p className="text-xs text-slate-500 text-center">Inicia sesión con una cuenta de administrador.</p>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={enviando}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-bold text-sm py-2.5 rounded-xl transition"
            >
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>
        )}

        <a href="/" className="block text-center text-xs font-bold text-slate-500 hover:text-slate-800">Volver al inicio</a>
      </div>
    </div>
  );
}
