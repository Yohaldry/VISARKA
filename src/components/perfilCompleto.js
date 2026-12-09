// Qué datos necesita un perfil para salir en la página principal de VISARKA.
const lleno = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');

const CAMPOS_BARBERO = [
  ['foto', 'Foto de perfil'], ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['ciudad', 'Ciudad'],
  ['especialidad', 'Especialidad'], ['descripcion', 'Descripción'], ['experiencia', 'Experiencia'], ['zonasTrabajo', 'Zonas de trabajo'],
];
export const faltantesBarbero = (p = {}) => [
  ...CAMPOS_BARBERO.filter(([k]) => !lleno(p[k])).map(([, t]) => t),
  ...(lleno(p.correo) || lleno(p.email) ? [] : ['Correo']),
];
export const perfilBarberoCompleto = (p) => !p.inhabilitado && faltantesBarbero(p).length === 0;

export const faltantesBarberia = (e = {}) => [
  ...(lleno(e.foto) ? [] : ['Foto o logo']),
  ...(lleno(e.nombre) ? [] : ['Nombre']),
  ...(lleno(e.whatsapp) || lleno(e.telefono) ? [] : ['WhatsApp']),
  ...(lleno(e.direccion) ? [] : ['Dirección']),
  ...(lleno(e.ciudad) ? [] : ['Ciudad']),
  ...(Array.isArray(e.servicios) && e.servicios.length ? [] : ['Servicios']),
];
export const perfilBarberiaCompleto = (e) => !e.inhabilitado && faltantesBarberia(e).length === 0;
