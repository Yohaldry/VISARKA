// Convierte cada escritura hecha desde un panel en una notificación legible y la guarda en
// «actividad». Solo anota cuando un panel de profesional o de establecimiento está abierto
// (fijarDuenoActividad) y deja fuera lo que el sistema guarda solo (conexión, nivel, etc.).
import { addDoc, collection, serverTimestamp } from '@firebase/firestore';

let ctx = null; // { dueno, panel: 'profesional' | 'establecimiento', actor, actorNombre }

export function fijarDuenoActividad(datos) {
  ctx = datos?.dueno ? { ...datos } : null;
  return () => { if (ctx && ctx.dueno === datos?.dueno) ctx = null; };
}

// Colecciones que no son movimientos del usuario (índices, presencia, conteos automáticos).
const NO_ANOTAR = new Set(['actividad', 'profesionalesactivos', 'telefonosClientes', 'tokensCalificar', 'popularidad', 'busquedas',
  'visitasVerificacion', 'configVisitas', 'citasPerdidas', 'privado', 'usuarios', 'enlacesBarberia', 'notificacionesLeidas']);

// Campos que el sistema actualiza solo: si una edición solo toca estos, no es un movimiento.
const AUTOMATICOS = new Set(['nivel', 'nivelEn', 'nivelActualizadoEn', 'ultimaConexion', 'ultimoAcceso', 'ultimaActividad', 'ultimoIngreso', 'enLinea',
  'actualizadoEn', 'updatedAt', 'vistoEn', 'ubicacionActual', 'ultimaUbicacion', 'fcmToken', 'sesionActiva', 'ultimaVez', 'conectado',
  'metaQuincena', 'metasCalculadas', 'rachaDias', 'ultimaRevision', 'revisadoEn', 'logros', 'logrosVistos', 'nivelVisto', 'subidaVista',
  'rankingVisto', 'ultimoPuesto', 'puestoVisto', 'avisosVistos', 'aviso', 'leido', 'leidoEn', 'visto']);

const COLECCIONES = {
  servicios: ['✂️', 'el servicio'], wallet: ['💰', 'el registro de Finanzas'], citas: ['📅', 'la cita'], bloqueos: ['⛔', 'el bloqueo de agenda'],
  egresos: ['💸', 'el gasto'], marketplace: ['🛍️', 'el producto'], clientes: ['👤', 'el cliente'], clientesBarberia: ['👤', 'el cliente'],
  clientesProfesional: ['👤', 'el cliente'], clientesestablecimiento: ['👤', 'el cliente'], fichasReserva: ['👤', 'la ficha del cliente'],
  calendarioprofesionales: ['🗓️', 'tu disponibilidad'], propinas: ['🪙', 'la propina'], comisiones: ['🤝', 'la comisión'],
  vacantes: ['📢', 'la vacante'], postulaciones: ['📄', 'la postulación'], cajaMovimientos: ['🏦', 'el movimiento de caja'],
  cajaConfig: ['🏦', 'la caja'], existencias: ['📦', 'el producto de existencia'], movimientosExistencia: ['📦', 'el movimiento de inventario'],
  conteosInventario: ['📋', 'el conteo de inventario'], pedidosProducto: ['🛒', 'el pedido'], listaEspera: ['⏳', 'la lista de espera'],
  serviciosenlinea: ['🛵', 'la solicitud a domicilio'], vinculaciones: ['🔗', 'la vinculación'], certificadosVerif: ['🎓', 'el certificado'],
  administradorasLocal: ['👥', 'la administradora'], invitacionesAdmin: ['✉️', 'la invitación'], comprobantesCita: ['🧾', 'el comprobante'],
  comprobantesPedido: ['🧾', 'el comprobante del pedido'], asesoriasvisagistas: ['🪞', 'la asesoría visagista'], calificaciones: ['⭐', 'la calificación'],
  pagosMembresia: ['👑', 'el pago de membresía'], solicitudesRol: ['📝', 'la solicitud'],
};

// Nombres amables de los campos del perfil y del establecimiento.
const CAMPOS = {
  nombre: 'nombre', apellido: 'apellido', foto: 'foto de perfil', fotoPerfil: 'foto de perfil', telefono: 'teléfono', whatsapp: 'WhatsApp',
  email: 'correo', descripcion: 'descripción', bio: 'descripción', especialidad: 'especialidad', especialidades: 'especialidades',
  zonasTrabajo: 'zonas de trabajo', zonas: 'zonas', horario: 'horario', horarioSemanal: 'horario semanal', horarioBarberia: 'horario',
  horarioDomicilios: 'horario a domicilio', porcentaje: 'porcentaje', combos: 'combos', servicios: 'servicios', modalidadTrabajo: 'cómo trabajas',
  pais: 'país', ciudad: 'ciudad', departamento: 'departamento', direccion: 'dirección', barrio: 'barrio', ubicacion: 'ubicación',
  instagram: 'Instagram', redes: 'redes sociales', certificados: 'certificados', fotos: 'fotos', galeria: 'galería', portada: 'portada',
  activodomicilios: 'domicilios activos', domiciliosActivos: 'domicilios activos', reglasReserva: 'reglas de reserva', metodosPago: 'métodos de pago',
  categoria: 'categoría', enlace: 'link de reserva', logo: 'logo', establecimientoId: 'vinculación', estadoVinculacion: 'vinculación',
  diasDescanso: 'días de descanso', descansos: 'días de descanso de la quincena', metas: 'metas', equipo: 'equipo', turnos: 'turnos', sucursales: 'sucursales', nombreSucursal: 'sucursal',
  verificado: 'verificación', insumos: 'insumos de cortesía', cajaAbierta: 'caja', tema: 'tema', precios: 'precios',
};

const texto = (v) => (v === undefined || v === null ? '' : typeof v === 'object' ? '' : String(v));
const numero = (v) => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
const plata = (v) => (numero(v) ? `$${Math.round(numero(v)).toLocaleString('es-CO')}` : '');
const humano = (k) => CAMPOS[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
const fechaHora = (d) => [texto(d?.fechaStr || d?.fecha), texto(d?.hora)].filter(Boolean).join(' · ');

function nombreDe(d = {}) {
  const n = d.nombre || d.clienteNombre || d.nombreCliente || d.cliente || d.productoNombre || d.concepto || d.titulo || d.servicio || d.descripcion;
  return typeof n === 'string' ? n.trim().slice(0, 60) : '';
}
function montoDe(d = {}) {
  return plata(d.total ?? d.monto ?? d.valor ?? d.precioTotal ?? d.precio ?? d.precioNum);
}

// Las claves de una edición (sin las automáticas); ignora rutas con punto ("a.b") como su raíz.
function clavesEditadas(datos = {}) {
  return [...new Set(Object.keys(datos).map((k) => k.split('.')[0]))].filter((k) => !AUTOMATICOS.has(k));
}

function describir({ op, coleccion, id, datos = {}, antes }) {
  const d = { ...(antes || {}), ...(datos || {}) };
  const [icono, que] = COLECCIONES[coleccion] || ['📝', coleccion.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()];
  const nombre = nombreDe(d);
  const monto = montoDe(d);
  const filas = [['Qué', que.replace(/^(el|la|tu|tus) /, '')], ['Nombre', nombre], ['Valor', monto], ['Fecha', fechaHora(d)]];

  // El perfil del profesional y la ficha del establecimiento.
  if (coleccion === 'profesionales' || coleccion === 'establecimientos') {
    if (op !== 'editar') return null;
    const claves = clavesEditadas(datos);
    if (!claves.length) return null;
    const propio = coleccion === 'profesionales' ? 'tu perfil' : 'tu establecimiento';
    if (claves.length === 1 && claves[0] === 'combos') return { icono: '🎁', texto: 'Guardaste tus combos con descuento', titulo: 'Combos', filas: [['Combos', (datos.combos || []).map((c) => c?.nombre).filter(Boolean).join(', ')]] };
    if (claves.length === 1 && claves[0] === 'servicios') return { icono: '✂️', texto: 'Actualizaste tus servicios', titulo: 'Servicios', filas: [['Servicios', (datos.servicios || []).length ? `${datos.servicios.length} en total` : '']] };
    if (claves.includes('estadoVinculacion')) {
      const e = datos.estadoVinculacion;
      return { icono: '🔗', texto: e === 'aceptado' ? 'Aceptaste la vinculación' : e === 'pendiente' ? 'Se envió una solicitud de vinculación' : 'Cambió tu vinculación', titulo: 'Vinculación', filas: [['Establecimiento', d.establecimientoNombre]] };
    }
    const lista = claves.map(humano);
    return { icono: coleccion === 'profesionales' ? '👤' : '🏪', texto: `Actualizaste ${propio}: ${lista.slice(0, 4).join(', ')}${lista.length > 4 ? '…' : ''}`, titulo: 'Cambios guardados', filas: [['Cambios', lista.join(', ')]] };
  }

  // Citas: lo que ya cuenta la campana (nueva, finalizada, cancelada, en camino) no se repite.
  if (coleccion === 'citas') {
    if (op === 'crear') return null;
    const quien = d.clienteNombre || d.nombreCliente || 'un cliente';
    const filasCita = [['Cliente', quien], ['Servicio', texto(d.servicio)], ['Fecha', fechaHora(d)], ['Profesional', texto(d.barberoName)], ['Estado', texto(d.estado)]];
    if (op === 'eliminar') return { icono: '🗑️', texto: `Eliminaste la cita de ${quien}`, titulo: 'Cita', filas: filasCita };
    const claves = clavesEditadas(datos);
    if (!claves.length || claves.some((k) => ['finalizadaEn', 'canceladoEn', 'etapa', 'etapaActualizadaEn'].includes(k))) return null;
    if (claves.includes('fecha') || claves.includes('hora') || claves.includes('fechaStr')) return { icono: '🔁', texto: `Moviste la cita de ${quien} a ${fechaHora(d)}`, titulo: 'Cita reprogramada', filas: filasCita };
    if (claves.includes('estado')) {
      const e = String(datos.estado || '').toLowerCase();
      const t = { confirmada: 'Confirmaste', pendiente: 'Dejaste pendiente', inasistente: 'Marcaste que no asistió', en_curso: 'Iniciaste', encurso: 'Iniciaste' }[e];
      return { icono: e === 'confirmada' ? '✔️' : '🔄', texto: t ? `${t} la cita de ${quien}` : `La cita de ${quien} pasó a ${e}`, titulo: 'Cita', filas: filasCita };
    }
    if (claves.includes('anticipo') || claves.includes('pago')) return { icono: '🧾', texto: `Actualizaste el pago de la cita de ${quien}`, titulo: 'Cita', filas: filasCita };
    return { icono: '✏️', texto: `Editaste la cita de ${quien}: ${claves.map(humano).slice(0, 3).join(', ')}`, titulo: 'Cita', filas: filasCita };
  }

  // Finanzas y bloqueos nuevos ya salen en la campana del profesional.
  if (op === 'crear' && ctx?.panel === 'profesional' && (coleccion === 'wallet' || coleccion === 'bloqueos')) return null;
  if (coleccion === 'bloqueos' && op === 'eliminar') return { icono: '🔓', texto: `Quitaste el bloqueo del ${fechaHora(d) || 'día'}`, titulo: 'Agenda', filas };

  if (op === 'editar') {
    const claves = clavesEditadas(datos);
    if (!claves.length) return null;
    if (coleccion === 'serviciosenlinea' && datos.estado) return { icono, texto: `La solicitud de ${d.clienteNombre || 'un cliente'} quedó ${datos.estado}`, titulo: 'Domicilio', filas };
    if (coleccion === 'servicios' && 'activo' in datos && claves.length === 1) return { icono, texto: `${datos.activo ? 'Activaste' : 'Pausaste'} el servicio ${nombre}`, titulo: 'Servicios', filas };
    return { icono: '✏️', texto: `Editaste ${que}${nombre ? ` ${nombre}` : ''}${monto ? ` · ${monto}` : ''}`, titulo: 'Cambio guardado', filas: [...filas, ['Cambios', claves.map(humano).join(', ')]] };
  }
  if (op === 'eliminar') return { icono: '🗑️', texto: `Eliminaste ${que}${nombre ? ` ${nombre}` : ''}${monto ? ` · ${monto}` : ''}`, titulo: 'Eliminado', filas };
  // crear
  const verbo = { egresos: 'Registraste', cajaMovimientos: 'Registraste', propinas: 'Registraste', comisiones: 'Registraste', movimientosExistencia: 'Registraste', wallet: 'Registraste', conteosInventario: 'Hiciste' }[coleccion] || (coleccion === 'calendarioprofesionales' ? 'Actualizaste' : 'Creaste');
  if (!id) return null;
  return { icono, texto: `${verbo} ${que}${nombre ? ` ${nombre}` : ''}${monto ? ` · ${monto}` : ''}`, titulo: 'Nuevo', filas };
}

function guardar(fs, n) {
  if (!fs || !ctx || !n) return;
  const filas = (n.filas || []).filter(([, v]) => texto(v).trim()).slice(0, 12).map(([k, v]) => ({ k: String(k).slice(0, 40), v: texto(v).slice(0, 300) }));
  addDoc(collection(fs, 'actividad'), {
    duenoId: ctx.dueno, panel: ctx.panel, porUid: ctx.actor || '', porNombre: ctx.actorNombre || '',
    icono: n.icono, texto: n.texto.slice(0, 220), titulo: n.titulo || '', filas, creadoEn: serverTimestamp(),
  }).catch(() => {});
}

export function anotar({ fs, op, ruta, datos, antes }) {
  if (!ctx || !ruta) return;
  const [coleccion, id] = String(ruta).split('/');
  if (NO_ANOTAR.has(coleccion) || String(ruta).split('/').length > 2) return;
  try { guardar(fs, describir({ op, coleccion, id, datos, antes })); } catch { /* una notificación nunca rompe una escritura */ }
}
anotar.activo = () => Boolean(ctx);
anotar.lote = (fs, ops) => {
  if (!ctx || !ops?.length) return;
  const utiles = ops.filter((o) => { const c = String(o.ruta).split('/')[0]; return !NO_ANOTAR.has(c); });
  if (utiles.length <= 3) { utiles.forEach((o) => anotar({ fs, ...o })); return; }
  // Muchos cambios juntos: una sola notificación por colección y operación.
  const grupos = {};
  utiles.forEach((o) => { const c = String(o.ruta).split('/')[0]; const k = `${o.op}|${c}`; grupos[k] = (grupos[k] || 0) + 1; });
  Object.entries(grupos).forEach(([k, n]) => {
    const [op, c] = k.split('|');
    const [icono, que] = COLECCIONES[c] || ['📝', c];
    const verbo = { crear: 'Creaste', editar: 'Editaste', eliminar: 'Eliminaste' }[op];
    guardar(fs, { icono, texto: `${verbo} ${n} ${n === 1 ? que : `registros de ${que.replace(/^(el|la|tu|tus) /, '')}`}`, titulo: 'Cambios en lote', filas: [['Cantidad', String(n)]] });
  });
};
