// Carta de precios de VISARKA para los servicios internos de los barberos.
// Une las cartas Élite, VIP, Original, Essential y los combos especiales: un servicio que
// aparece en varias cartas con el mismo nombre y precio se carga una sola vez.

// Grupos de servicios, cada uno con su color.
export const GRUPOS_SERVICIO = [
  { id: 'asesoria', nombre: 'Asesoría y visagismo', color: '#8b5cf6' },
  { id: 'corte', nombre: 'Corte', color: '#0ea5e9' },
  { id: 'barba', nombre: 'Barba y bigote', color: '#f59e0b' },
  { id: 'paquetes', nombre: 'Corte, barba y paquetes', color: '#10b981' },
  { id: 'rituales', nombre: 'Rituales y faciales', color: '#ec4899' },
  { id: 'color', nombre: 'Color y transformación', color: '#ef4444' },
  { id: 'manos', nombre: 'Manos y pies', color: '#14b8a6' },
  { id: 'combos', nombre: 'Combos especiales', color: '#6366f1' },
];
export const grupoServicio = (id) => GRUPOS_SERVICIO.find((g) => g.id === id) || null;

// [grupo, nombre, precio]. "a / b / c" en el nombre y en el precio = variantes.
const CARTA = [
  // ── Carta Élite ──
  ['asesoria', 'Consultoría Visagista Capilar Élite', 150000],
  ['asesoria', 'Consultoría Visagista de Barba Élite', 120000],
  ['corte', 'Corte Signature Élite', 250000],
  ['corte', 'Spa Capilar Avanzado', 31000],
  ['corte', 'Peinado Élite', 26000],
  ['barba', 'Barba Signature Élite', 150000],
  ['barba', 'Spa de Barba Avanzado', 24000],
  ['barba', 'Pigmentación Barba Corta/Media', 72000],
  ['barba', 'Pigmentación Barba Media/Larga', 108000],
  ['barba', 'Pigmentación de Bigote', 39000],
  ['paquetes', 'Corte y Barba Signature Élite', 400000],
  ['paquetes', 'Honor Skin Care Élite', 73000],
  ['paquetes', 'Honor Skin Care Superior', 94000],
  ['paquetes', 'Honor Skin Care VIP', 162000],
  ['rituales', 'Limpieza facial', 24000],
  ['rituales', 'Black Mask', 42000],
  ['rituales', 'Golden Mask', 42000],
  ['rituales', 'Hidroplástica Sea Mud', 52000],
  ['rituales', 'Hidroplástica Cucumber', 52000],
  ['rituales', 'Black Mask Vapor Ozono', 52000],
  ['rituales', 'Golden Mask Vapor Ozono', 52000],
  ['rituales', 'Mascarilla LED', 78000],
  ['rituales', 'Diseño de cejas', 17000],
  ['rituales', 'Depilación de orejas con cera', 17000],
  ['rituales', 'Depilación de cejas con cera', 24000],
  ['rituales', 'Depilación de nariz con cera', 17000],
  ['rituales', 'Magnetic Signature (Casmara Lords)', 185000],
  ['rituales', 'Spa Signature de 6 pasos (Casmara Lords)', 382000],
  ['color', 'Color sin decoloración (Corto / Medio / Largo)', [146000, 220000, 292000]],
  ['color', 'Color con decoloración (Corto / Medio / Largo)', [329000, 460000, 591000]],
  ['color', 'Shampoo matizante (Corto / Medio / Largo)', [46000, 46000, 46000]],
  ['color', 'Keratina importada Lords+ (Corto / Medio / Largo)', [264000, 329000, 395000]],
  ['color', 'Alisado rápido Lords (Corto / Medio / Largo)', [80000, 106000, 158000]],
  ['color', 'Ondulado permanente (Corto / Medio / Largo)', [264000, 329000, 395000]],
  ['color', 'Trenzado 30 min', 60000],
  ['color', 'Trenzado 1 h', 120000],
  ['color', 'Trenzado 2 h', 240000],
  ['color', 'Trenzado 3 h', 360000],
  ['manos', 'Manos Express', 25000],
  ['manos', 'Pies Express', 30000],
  ['manos', 'Manos y pies Express', 55000],
  ['manos', 'Manos Lords', 30000],
  ['manos', 'Pies Lords', 39000],
  ['manos', 'Manos y pies Lords', 62000],
  ['manos', 'Spa manos Superior', 40000],
  ['manos', 'Spa pies Superior', 50000],
  ['manos', 'Spa manos y pies Superior', 80000],
  ['manos', 'Manos semipermanente', 70000],
  ['manos', 'Pies semipermanente', 80000],
  ['manos', 'Manos y pies semipermanente', 135000],
  ['manos', 'Retiro semipermanente (gratis con semipermanente)', 21000],

  // ── Carta VIP ──
  ['asesoria', 'Consultoría Visagista Signature', 80000],
  ['corte', 'Corte VIP', 77000],
  ['corte', 'Corte Signature', 121000],
  ['corte', 'Corte Superior seccionado para donación', 121000],
  ['corte', 'Peinado blower básico', 57000],
  ['corte', 'Peinado blower superior', 87000],
  ['corte', 'Freestyle', 59000],
  ['corte', 'Freestyle superior', 118000],
  ['corte', 'Peinado', 26000],
  ['corte', 'Spa capilar avanzado', 31000],
  ['barba', 'Barba VIP', 70000],
  ['barba', 'Barba Signature', 97000],
  ['barba', 'Rasurada', 54000],
  ['barba', 'Spa de barba', 24000],
  ['barba', 'Moustache', 24000],
  ['barba', 'Pigmentación barba corta/media', 72000],
  ['barba', 'Pigmentación barba media/larga', 108000],
  ['barba', 'Pigmentación de moustache', 39000],
  ['paquetes', 'C&B VIP', 132000],
  ['paquetes', 'C&B Signature', 218000],
  ['paquetes', 'Corte Especial VIP', 103000],
  ['paquetes', 'Corte Honor VIP', 138000],
  ['paquetes', 'Corte y Barba Supremo VIP', 184000],
  ['paquetes', 'Honor Skin Care VIP', 162000],
  ['paquetes', 'Boda VIP', 184000],

  // ── Carta Original ──
  ['asesoria', 'Asesoría de imagen con barbero VIP', 0],
  ['asesoria', 'Asesoría de barba con barbero VIP', 0],
  ['corte', 'Corte Lords', 53000],
  ['corte', 'Corte Superior', 60000],
  ['corte', 'Corte Express', 39000],
  ['corte', 'Corte 1 grado', 24000],
  ['barba', 'Barba Lords', 46000],
  ['barba', 'Barba Superior', 55000],
  ['barba', 'Barba 1 grado', 19000],
  ['barba', 'Barba Express', 32000],
  ['paquetes', 'C&B Lords', 91000],
  ['paquetes', 'C&B Superior', 102000],
  ['paquetes', 'Corte y barba express', 71000],
  ['paquetes', 'Corte Especial (Lords / Superior / VIP)', [83000, 89000, 103000]],
  ['paquetes', 'Corte Honor (Lords / Superior / VIP)', [117000, 122000, 138000]],
  ['paquetes', 'Corte y Barba Supremo (Lords / Superior / VIP)', [145000, 158000, 184000]],
  ['paquetes', 'Honor Skin Care (Lords / Superior / VIP)', [73000, 94000, 162000]],

  // ── Carta Essential ──
  ['paquetes', 'C&B Express', 71000],

  // ── Combos especiales ──
  ['combos', 'Tu Primera Vez · Corte Lords', 77000],
  ['combos', 'Tu Primera Vez · Corte Superior', 77000],
  ['combos', 'Tu Primera Vez · Corte VIP', 76000],
  ['combos', 'Tu Primera Vez · Barba Lords', 78000],
  ['combos', 'Tu Primera Vez · Barba Superior', 78000],
  ['combos', 'Tu Primera Vez · Barba VIP', 76000],
  ['combos', 'Tu Primera Vez · C&B Lords', 100000],
  ['combos', 'Tu Primera Vez · C&B Superior', 113000],
  ['combos', 'Tu Primera Vez · C&B VIP', 144000],
  ['combos', 'Lealtad · Corte Lords', 77000],
  ['combos', 'Lealtad · Corte Superior', 77000],
  ['combos', 'Lealtad · Corte VIP', 76000],
  ['combos', 'Lealtad · Barba Lords', 71000],
  ['combos', 'Lealtad · Barba Superior', 71000],
  ['combos', 'Lealtad · Barba VIP', 69000],
  ['combos', 'Lealtad · C&B Lords', 98000],
  ['combos', 'Lealtad · C&B Superior', 96000],
  ['combos', 'Lealtad · C&B VIP', 95000],
  ['combos', 'Tu Primer Signature · Corte Signature', 133000],
  ['combos', 'Tu Primer Signature · Barba Signature', 107000],
  ['combos', 'Tu Primer Signature · C&B Signature', 240000],
  ['combos', 'Lealtad Signature · Corte Signature', 133000],
  ['combos', 'Lealtad Signature · Barba Signature', 107000],
  ['combos', 'Lealtad Signature · C&B Signature', 240000],
];

// Texto sin tildes, en minúscula y sin espacios dobles (para buscar y para no repetir).
export const normalizarServicio = (t = '') => String(t)
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();

// Expande variantes: "Color (Corto / Medio / Largo)" con 3 precios → 3 servicios.
function expandir([grupo, nombre, precio]) {
  if (!Array.isArray(precio)) return [{ grupo, nombre, precio }];
  const m = nombre.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  const base = m ? m[1] : nombre;
  const variantes = m ? m[2].split('/').map((x) => x.trim()) : precio.map((_, i) => String(i + 1));
  return precio.map((p, i) => ({ grupo, nombre: `${base} ${variantes[i] || i + 1}`, precio: p }));
}

// Lista final de servicios internos: sin repetidos, ordenada por grupo como en la carta.
export const SERVICIOS_CARTA = (() => {
  const vistos = new Set();
  const lista = [];
  CARTA.flatMap(expandir).forEach((s) => {
    const clave = normalizarServicio(s.nombre);
    if (vistos.has(clave)) return;
    vistos.add(clave);
    lista.push(s);
  });
  const orden = Object.fromEntries(GRUPOS_SERVICIO.map((g, i) => [g.id, i]));
  return lista
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => orden[a.grupo] - orden[b.grupo] || a.i - b.i)
    .map(({ grupo, nombre, precio }, orden2) => ({ grupo, nombre, precio, color: grupoServicio(grupo).color, orden: orden2 }));
})();

// Documento de Firestore para un servicio interno de la carta.
export const docServicioInterno = (barberoId, s) => ({
  barberoId,
  nombre: s.nombre,
  descripcion: '',
  precio: String(s.precio),
  duracion: 'interno',
  categoria: 'servicio',
  color: s.color,
  grupo: s.grupo,
  orden: s.orden,
  deCarta: true,
});
