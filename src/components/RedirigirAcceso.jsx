import { Navigate, useSearchParams } from 'react-router-dom';
import { accesoCliente } from '../clientes/pasarRol';

// La web tiene un solo inicio de sesión: el del cliente. Los enlaces viejos a /login
// (registro de barbero o barbería, invitaciones con ?ref=) llevan allí con su destino.
export default function RedirigirAcceso() {
  const [params] = useSearchParams();
  const ref = params.get('ref');
  if (ref) { try { sessionStorage.setItem('vk_ref', ref); localStorage.setItem('vk_ref', ref); } catch { /* sin almacenamiento */ } }
  const tipo = params.get('tipo');
  const destino = tipo === 'barbero' ? 'barbero' : tipo === 'establecimiento' ? 'establecimiento' : '';
  return <Navigate to={accesoCliente(destino, params.get('register') === 'true' || !!ref)} replace />;
}
