// Borrado completo de una cuenta de profesional o de establecimiento (solo el administrador).
//
// Establecimiento: se borran su perfil, sucursales, clientes, existencia, caja, gastos, vacantes,
// productos y citas sin atender. Las citas FINALIZADAS se conservan (marcadas) porque son la
// facturación de los profesionales que trabajaron allí; también el historial de vinculaciones.
// Los profesionales vinculados quedan libres, con todos sus números intactos.
//
// Profesional: se borran su perfil, servicios, agenda, clientes propios, sus citas propias y sus
// registros manuales propios. Lo que hizo dentro de un establecimiento (citas y registros con
// establecimientoId) se conserva: son los números de ese establecimiento.
//
// Si el mismo usuario también tiene la otra cuenta (dueño que también es profesional), su acceso
// (Firebase Auth) se conserva y solo se borra la parte pedida. Si no, se borra el acceso y el correo
// queda libre para registrarse de nuevo.

import { borrarRutas, consultar, escribir, leer, listar } from './_firestoreRest.js';

const FINALIZADAS = ['finalizada', 'finalizado', 'completada', 'completado'];
const finalizada = (c) => FINALIZADAS.includes(String(c.estado || '').toLowerCase()) || c.etapa === 'finalizada';

// Colecciones que son solo del establecimiento (campo establecimientoId).
const DEL_ESTABLECIMIENTO = [
  'existencias', 'movimientosExistencia', 'conteosInventario', 'pedidosProducto', 'cajaMovimientos', 'egresos', 'marketplace',
  'vacantes', 'postulaciones', 'listaEspera', 'citasPerdidas', 'clientesBarberia', 'clientesestablecimiento', 'enlacesBarberia',
  'administradorasLocal', 'invitacionesAdmin', 'comprobantesCita', 'comprobantesPedido', 'calificacionesEstablecimientos', 'tokensCalificar',
];
// Documentos con el id del usuario.
const POR_ID_ESTABLECIMIENTO = ['establecimientos', 'cajaConfig', 'popularidad', 'busquedas'];
const POR_ID_PROFESIONAL = ['profesionales', 'profesionalesactivos', 'popularidad', 'busquedas', 'embajadores', 'jefesOperacion'];

async function rutasDe(coleccion, campo, valor, filtro = () => true) {
  try { return (await consultar(coleccion, campo, valor)).filter((d) => filtro(d.datos)).map((d) => d.ruta); }
  catch (e) { if (e.code === 400 || e.code === 404) return []; throw e; }
}

async function borrarEstablecimiento(id, resumen) {
  const rutas = [];
  for (const c of DEL_ESTABLECIMIENTO) rutas.push(...await rutasDe(c, 'establecimientoId', id));
  rutas.push(...await rutasDe('fichasReserva', 'negocioId', id));
  // Agenda: lo que no se atendió se borra; lo finalizado se conserva para los profesionales.
  const citas = await consultar('citas', 'establecimientoId', id, 5000).catch(() => []);
  const conservar = [];
  for (const c of citas) (finalizada(c.datos) ? conservar : rutas).push(c.ruta);
  rutas.push(...await rutasDe('calendarioprofesionales', 'establecimientoId', id, (d) => !finalizada(d)));
  for (const c of POR_ID_ESTABLECIMIENTO) rutas.push(`${c}/${id}`);
  resumen.borrados += await borrarRutas(rutas);
  resumen.citasConservadas += conservar.length;

  const est = resumen.nombres[id] || '';
  for (let i = 0; i < conservar.length; i += 400) {
    await escribir(conservar.slice(i, i + 400).map((ruta) => ({ actualizar: ruta, datos: { establecimientoEliminado: true, establecimientoEliminadoNombre: est } })));
  }
  // Profesionales vinculados: quedan libres, sin perder nada.
  const vinculados = await consultar('profesionales', 'establecimientoId', id).catch(() => []);
  const hoy = new Date().toISOString().slice(0, 10);
  for (const p of vinculados) {
    if (p.ruta === `profesionales/${id}`) continue;
    await escribir([{ actualizar: p.ruta, datos: { establecimientoId: '', establecimientoNombre: '', estadoVinculacion: '', vinculadoDesde: '', desvinculadoEn: hoy } }]).catch(() => {});
    resumen.profesionalesLiberados++;
  }
}

async function borrarProfesional(id, resumen) {
  const rutas = [];
  // Lo propio del profesional.
  for (const [c, campo] of [['servicios', 'barberoId'], ['bloqueos', 'barberoId'], ['clientesProfesional', 'profesionalId'], ['asesoriasvisagistas', 'profesionalId'], ['postulaciones', 'profesionalId'], ['codigosEmbajador', 'uid']]) {
    rutas.push(...await rutasDe(c, campo, id));
  }
  rutas.push(...await rutasDe('fichasReserva', 'negocioId', id));
  rutas.push(...await rutasDe('serviciosenlinea', 'profesionalId', id, (d) => !finalizada(d)));
  // Agenda y citas: solo las suyas (sin establecimiento). Las del establecimiento se quedan.
  const propia = (d) => !d.establecimientoId;
  rutas.push(...await rutasDe('calendarioprofesionales', 'barberoId', id, propia));
  rutas.push(...await rutasDe('listaEspera', 'barberoId', id, propia));
  rutas.push(...await rutasDe('listaEspera', 'profesionalId', id));
  for (const campo of ['barberoId', 'profesionalId']) rutas.push(...await rutasDe('citas', campo, id, propia));
  // Registros manuales: los propios se borran; los hechos para un establecimiento se quedan.
  for (const campo of ['barberId', 'barberoId', 'profesionalId']) rutas.push(...await rutasDe('wallet', campo, id, propia));
  for (const c of POR_ID_PROFESIONAL) rutas.push(`${c}/${id}`);
  rutas.push(...await listar(`profesionales/${id}/hojaVida`).catch(() => []));
  resumen.borrados += await borrarRutas(rutas);
}

/**
 * Borra la cuenta. borrarAcceso(uid) elimina el usuario de Firebase Auth (se inyecta para poder probar).
 * Devuelve { borrados, citasConservadas, profesionalesLiberados, sucursales, acceso: 'borrado'|'conservado'|'sin acceso' }.
 */
export async function eliminarCuenta({ tipo, id }, { borrarAcceso }) {
  const resumen = { borrados: 0, citasConservadas: 0, profesionalesLiberados: 0, sucursales: 0, acceso: 'conservado', nombres: {} };
  if (tipo === 'establecimiento') {
    const est = await leer(`establecimientos/${id}`);
    if (!est) throw Object.assign(new Error('No existe'), { code: 404 });
    resumen.nombres[id] = est.nombre || '';
    // Sucursales del mismo dueño: se van con él.
    const sucursales = (await consultar('establecimientos', 'duenoId', id).catch(() => [])).filter((s) => s.ruta !== `establecimientos/${id}`);
    for (const s of sucursales) {
      const sid = s.ruta.split('/')[1];
      resumen.nombres[sid] = s.datos.nombre || '';
      await borrarEstablecimiento(sid, resumen);
      resumen.sucursales++;
    }
    await borrarEstablecimiento(id, resumen);
    // Si es una sucursal, el dueño real conserva su acceso.
    const otra = (est.duenoId && est.duenoId !== id) || await leer(`profesionales/${id}`);
    if (!otra) resumen.acceso = await borrarAcceso(id);
  } else if (tipo === 'profesional') {
    if (!await leer(`profesionales/${id}`)) throw Object.assign(new Error('No existe'), { code: 404 });
    await borrarProfesional(id, resumen);
    if (!await leer(`establecimientos/${id}`)) resumen.acceso = await borrarAcceso(id);
  } else {
    throw Object.assign(new Error('Tipo no válido'), { code: 400 });
  }
  delete resumen.nombres;
  return resumen;
}
