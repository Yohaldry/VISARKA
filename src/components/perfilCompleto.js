import { monedaBarberia, serviciosPrecioBajo } from './precios';

// Qué datos necesita un perfil para salir en la página principal de VISARKA.
const lleno = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');

const CAMPOS_BARBERO = [
  ['foto', 'Foto de perfil'], ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['ciudad', 'Ciudad'],
  ['especialidad', 'Especialidad'], ['descripcion', 'Descripción'], ['experiencia', 'Experiencia'],
];
// El mapa de zonas existe solo para Bogotá: a quien trabaja en otra ciudad no se le pide.
export const trabajaEnBogota = (p = {}) => /^bogot/i.test(String(p.ciudad || '').trim()) && (!p.pais || p.pais === 'Colombia');
export const faltantesBarbero = (p = {}) => [
  ...CAMPOS_BARBERO.filter(([k]) => !lleno(p[k])).map(([, t]) => t),
  ...(trabajaEnBogota(p) && !lleno(p.zonasTrabajo) ? ['Zonas de trabajo'] : []),
  ...(lleno(p.correo) || lleno(p.email) ? [] : ['Correo']),
];
export const perfilBarberoCompleto = (p) => !p.inhabilitado && faltantesBarbero(p).length === 0;

// Una barbería sale en VISARKA (página principal, vista del cliente y link de reservas) solo
// con el perfil completo, al menos un servicio, al menos un barbero vinculado y su horario.
const DIAS_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
export const horarioConfigurado = (e = {}) => {
  const h = e.horarioBarberia;
  return !!h && DIAS_SEMANA.some((d) => h[d] && h[d].abierto !== false && h[d].inicio && h[d].fin);
};
export const barberoVinculadoA = (p = {}, estId) => !!estId && p.establecimientoId === estId
  && !['pendiente', 'rechazado'].includes(p.estadoVinculacion) && !p.inhabilitado;
export const contarVinculados = (profesionales = [], estId) => profesionales.filter((p) => barberoVinculadoA(p, estId)).length;

// "barberos": cuántos barberos tiene vinculados (aceptados).
export const faltantesBarberia = (e = {}, barberos = 0) => [
  ...(lleno(e.foto) ? [] : ['Foto o logo']),
  ...(lleno(e.nombre) ? [] : ['Nombre']),
  ...(lleno(e.whatsapp) || lleno(e.telefono) ? [] : ['WhatsApp']),
  ...(lleno(e.direccion) ? [] : ['Dirección']),
  ...(lleno(e.ciudad) ? [] : ['Ciudad']),
  ...(Array.isArray(e.servicios) && e.servicios.length ? [] : ['Al menos un servicio']),
  ...(barberos > 0 ? [] : ['Al menos un barbero vinculado']),
  ...(horarioConfigurado(e) ? [] : ['Horario de atención']),
  ...(Number.isFinite(e.ubicacion?.lat) && Number.isFinite(e.ubicacion?.lng) ? [] : ['Ubicación en el mapa']),
  ...(serviciosPrecioBajo(e.servicios, monedaBarberia(e)).length ? ['Corregir precios de servicios'] : []),
];
export const perfilBarberiaCompleto = (e, barberos = 0) => !e.inhabilitado && faltantesBarberia(e, barberos).length === 0;
