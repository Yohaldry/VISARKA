// Requisitos del check azul de VISARKA para profesionales.
// Archivo puro (sin navegador ni Firebase): lo usan la app y el servidor (/api/verificar).

const lleno = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');

// Datos de perfil que deben estar llenos.
export const CAMPOS_PERFIL = [
  ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['pais', 'País'], ['ciudad', 'Ciudad'],
  ['especialidad', 'Especialidad'], ['descripcion', 'Descripción'], ['experiencia', 'Experiencia'],
];
export const faltantesPerfil = (p = {}) => [
  ...CAMPOS_PERFIL.filter(([k]) => !lleno(p[k])).map(([, t]) => t),
  ...(lleno(p.email) || lleno(p.correo) ? [] : ['Correo']),
];

export const metodosValidos = (p = {}) => (Array.isArray(p.metodosPago) ? p.metodosPago : []).filter((m) => m?.tipo && String(m.dato || '').trim());

const esProducido = (x) => /^producido/i.test(String(x?.cliente || '')) || x?.producido === true || x?.esProducidoDia === true || x?.tipo === 'producido';
const cancelada = (x) => /cancel|rechaz|no.?asisti/i.test(String(x?.estado || ''));
const finalizada = (x) => /finaliz|complet|termin|pagad/i.test(String(x?.estado || ''));
const esDomicilio = (c) => c?.esDomicilio === true || c?.tipo === 'domicilio' || c?.origen === 'serviciosenlinea' || Boolean(c?.solicitudId) || !c?.establecimientoId;

// Registros manuales: lo que el profesional anotó en su billetera (sin los producidos sumados).
export const contarRegistros = (wallet = []) => wallet.filter((x) => !esProducido(x) && !cancelada(x)).length;
export const contarDomiciliosFinalizados = (citas = []) => citas.filter((c) => esDomicilio(c) && finalizada(c)).length;

// Clientes distintos (por celular o, si no hay, por nombre) entre registros y citas.
export function contarClientes(wallet = [], citas = []) {
  const claves = new Set();
  for (const x of [...wallet, ...citas]) {
    if (esProducido(x) || cancelada(x)) continue;
    const tel = String(x.clienteTelefono || x.telefonoCliente || x.telefono || '').replace(/\D/g, '').slice(-10);
    const nom = String(x.clienteNombre || x.cliente || x.nombreCliente || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const k = tel.length >= 7 ? `t${tel}` : nom ? `n${nom}` : '';
    if (k) claves.add(k);
  }
  return claves.size;
}

export const MINIMOS = { registros: 10, domicilios: 2, clientes: 2, referidos: 1 };

// d: { correo, celular, perfil, registros, domicilios, clientes, referidos, certificados: { aprobados, pendientes } }
export function requisitosPro(d = {}) {
  const p = d.perfil || {};
  const faltan = faltantesPerfil(p);
  return [
    { id: 'correo', titulo: 'Correo verificado', ok: Boolean(d.correo), detalle: d.correo ? 'Listo' : 'Abre el enlace que te enviamos a tu correo' },
    { id: 'celular', titulo: 'Celular verificado', ok: Boolean(d.celular), detalle: d.celular ? 'Listo' : 'Confírmalo con un código por SMS' },
    { id: 'pagos', titulo: 'Método de pago registrado', ok: metodosValidos(p).length > 0, detalle: metodosValidos(p).length ? `${metodosValidos(p).length} registrado${metodosValidos(p).length === 1 ? '' : 's'}` : 'Agrega Nequi, Daviplata, cuenta bancaria…' },
    {
      id: 'actividad', titulo: `${MINIMOS.registros} registros o ${MINIMOS.domicilios} domicilios finalizados`,
      ok: (d.registros || 0) >= MINIMOS.registros || (d.domicilios || 0) >= MINIMOS.domicilios,
      detalle: `${Math.min(d.registros || 0, MINIMOS.registros)}/${MINIMOS.registros} registros · ${Math.min(d.domicilios || 0, MINIMOS.domicilios)}/${MINIMOS.domicilios} domicilios`,
    },
    { id: 'foto', titulo: 'Foto de perfil', ok: lleno(p.foto), detalle: lleno(p.foto) ? 'Listo' : 'Sube una foto donde se vea tu cara' },
    { id: 'perfil', titulo: 'Perfil completo', ok: faltan.length === 0, detalle: faltan.length ? `Falta: ${faltan.join(', ')}` : 'Listo' },
    { id: 'clientes', titulo: `${MINIMOS.clientes} clientes en tu lista`, ok: (d.clientes || 0) >= MINIMOS.clientes, detalle: `${Math.min(d.clientes || 0, MINIMOS.clientes)}/${MINIMOS.clientes} clientes` },
    (() => {
      const c = d.certificados || {};
      const ok = (c.aprobados || 0) >= 1;
      return { id: 'certificado', titulo: 'Certificado aprobado por VISARKA', ok,
        detalle: ok ? `${c.aprobados} aprobado${c.aprobados === 1 ? '' : 's'}` : c.pendientes ? 'En revisión por VISARKA' : 'Sube un certificado en PDF o foto' };
    })(),
    { id: 'referidos', titulo: 'Referir a un profesional o establecimiento', ok: (d.referidos || 0) >= MINIMOS.referidos, detalle: (d.referidos || 0) >= 1 ? `${d.referidos} referido${d.referidos === 1 ? '' : 's'}` : 'Comparte tu link de referido' },
  ];
}
