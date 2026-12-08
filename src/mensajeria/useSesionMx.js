import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../components/firebase';
import { esCorreoAdminMx } from './mx';

export const CLAVE_ROL = 'visarka_mx_rol';
export const leerRolPreferido = () => { try { return localStorage.getItem(CLAVE_ROL) || ''; } catch { return ''; } };
export const guardarRolPreferido = (r) => { try { localStorage.setItem(CLAVE_ROL, r); } catch { /* sin almacenamiento */ } };

// Sesión de Mensajería Express: usuario, si es administrador y sus perfiles de tienda y
// domiciliario (en vivo, para enterarse al instante si lo habilitan o inhabilitan).
export default function useSesionMx() {
  const [s, setS] = useState({ cargando: true, user: null, esAdmin: false, tienda: null, domiciliario: null });

  useEffect(() => {
    let cerrar = [];
    const limpiar = () => { cerrar.forEach((f) => f()); cerrar = []; };
    const unsub = onAuthStateChanged(auth, async (user) => {
      limpiar();
      if (!user) { setS({ cargando: false, user: null, esAdmin: false, tienda: null, domiciliario: null }); return; }
      const esAdmin = await esCorreoAdminMx(user.email);
      const listos = { tienda: false, domiciliario: false };
      const base = { user, esAdmin, tienda: null, domiciliario: null };
      setS({ ...base, cargando: true });
      const escuchar = (col, clave) => onSnapshot(doc(db, col, user.uid), (d) => {
        listos[clave] = true;
        setS((p) => ({ ...p, user, esAdmin, [clave]: d.exists() ? { id: d.id, ...d.data() } : null, cargando: !(listos.tienda && listos.domiciliario) }));
      }, () => {
        listos[clave] = true;
        setS((p) => ({ ...p, user, esAdmin, [clave]: null, cargando: !(listos.tienda && listos.domiciliario) }));
      });
      cerrar = [escuchar('mxTiendas', 'tienda'), escuchar('mxDomiciliarios', 'domiciliario')];
    });
    return () => { unsub(); limpiar(); };
  }, []);

  return s;
}

// Página de inicio de sesión de cada perfil.
export const URL_ACCESO = { tienda: '/mensajeria/tiendas', domiciliario: '/mensajeria/domiciliarios', admin: '/mensajeria/acceso' };
