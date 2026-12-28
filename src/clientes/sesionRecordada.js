// Marca local de "este dispositivo tiene una sesión de cliente abierta".
// Firebase Auth ya guarda la sesión en el dispositivo (persistencia local) hasta que el
// cliente cierre sesión; esta marca solo sirve para que la página principal lo lleve a su
// panel al instante, sin esperar a que Firebase cargue.
const CLAVE = 'visarka_cliente_sesion_v2';

export const recordarCliente = (uid) => { try { localStorage.setItem(CLAVE, uid); } catch { /* sin almacenamiento */ } };
export const olvidarCliente = () => { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
export const clienteRecordado = () => { try { return localStorage.getItem(CLAVE) || ''; } catch { return ''; } };

// ¿Esta cuenta tiene panel de cliente? Sí si entró como cliente; las cuentas anteriores
// (sin marca) solo si no tienen panel de profesional ni de establecimiento.
export const esCuentaCliente = (perfil, tieneOtroPanel) =>
  !!perfil && (perfil.panelCliente === true || (!perfil.origenRol && !tieneOtroPanel));
