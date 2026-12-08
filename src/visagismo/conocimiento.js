// Conocimiento del asesor visagista de VISARKA.
//
// El visagismo busca la armonía entre el rostro, la personalidad y la vida de la persona:
// se corrigen visualmente las proporciones (alargar lo corto, suavizar lo anguloso,
// equilibrar frente y mandíbula) y se tiene en cuenta el tipo de cabello, el perfil,
// la edad, el trabajo y cómo quiere verse el cliente.

export const FORMAS = {
  ovalado: {
    nombre: 'Ovalado',
    resumen: 'Rostro equilibrado: frente algo más ancha que el mentón, pómulos marcados y largo moderado.',
    objetivo: 'Mantener el equilibrio natural. Admite casi cualquier corte, así que se elige por estilo, cabello y trabajo.',
    claves: ['Puede llevar volumen o no en la parte superior', 'Laterales a gusto (fade, taper o tijera)', 'Se puede despejar la frente'],
    evitar: ['Flequillos muy pesados que tapen la frente y oculten el equilibrio'],
    barba: 'Cualquier estilo le favorece: barba corta perfilada, candado o barba completa media.',
    pref: { volumen: 0, laterales: 0, flequillo: 0, textura: 0 },
  },
  redondo: {
    nombre: 'Redondo',
    resumen: 'Largo y ancho parecidos, mandíbula suave y pómulos llenos.',
    objetivo: 'Alargar visualmente el rostro: altura en la parte superior y laterales cortos para afinar.',
    claves: ['Volumen vertical arriba (5–9 cm)', 'Laterales y patillas cortas: fade medio o alto', 'Líneas y ángulos en el contorno para dar estructura'],
    evitar: ['Cortes redondeados tipo "casco"', 'Flequillo recto que acorta el rostro', 'Volumen a los lados'],
    barba: 'Barba en ángulo, más larga en el mentón y corta en las mejillas (candado o "boxed beard" afilada) para alargar.',
    pref: { volumen: 2, laterales: -2, flequillo: -1, textura: 1 },
  },
  cuadrado: {
    nombre: 'Cuadrado',
    resumen: 'Frente, pómulos y mandíbula de anchos similares; mandíbula marcada y angulosa.',
    objetivo: 'Aprovechar la mandíbula fuerte y suavizar un poco los ángulos con textura arriba.',
    claves: ['Altura media con textura en la parte superior', 'Laterales cortos y limpios', 'Raya lateral o peinado con movimiento'],
    evitar: ['Cortes muy cuadrados y rígidos arriba', 'Laterales voluminosos que ensanchan'],
    barba: 'Barba corta y redondeada en la mandíbula, o barba de pocos días, para suavizar las esquinas.',
    pref: { volumen: 1, laterales: -1, flequillo: 0, textura: 2 },
  },
  rectangular: {
    nombre: 'Rectangular',
    resumen: 'Rostro largo con mandíbula marcada y frente amplia.',
    objetivo: 'Acortar visualmente: poco volumen arriba, algo de lleno a los lados y frente parcialmente cubierta.',
    claves: ['Altura baja o media arriba', 'Laterales con algo de largo (taper o tijera), sin rapar alto', 'Flequillo o textura hacia adelante'],
    evitar: ['Tupés altos y pompadours', 'Fades altos que alargan aún más'],
    barba: 'Barba con laterales llenos y mentón corto, para ensanchar y no alargar.',
    pref: { volumen: -2, laterales: 2, flequillo: 2, textura: 1 },
  },
  alargado: {
    nombre: 'Alargado',
    resumen: 'El largo supera claramente al ancho; facciones finas y mandíbula estrecha.',
    objetivo: 'Dar anchura y acortar: volumen lateral moderado, nada de altura y frente cubierta.',
    claves: ['Flequillo o crop con textura hacia adelante', 'Laterales medios: taper bajo o tijera', 'Volumen controlado arriba'],
    evitar: ['Volumen vertical (tupé, pompadour)', 'Laterales rapados altos'],
    barba: 'Barba completa con mejillas llenas y mentón corto; evitar perillas largas.',
    pref: { volumen: -2, laterales: 2, flequillo: 2, textura: 1 },
  },
  corazon: {
    nombre: 'Corazón',
    resumen: 'Frente ancha, pómulos altos y mentón estrecho o en punta.',
    objetivo: 'Reducir la frente y dar volumen a la parte baja del rostro.',
    claves: ['Flequillo ligero o mechones hacia el lado que cubran parte de la frente', 'Laterales medios, no muy cortos', 'Peinados con movimiento lateral'],
    evitar: ['Mucho volumen arriba que ensancha la frente', 'Despejar por completo la frente'],
    barba: 'Barba completa o media que dé cuerpo al mentón y la mandíbula.',
    pref: { volumen: -1, laterales: 1, flequillo: 2, textura: 1 },
  },
  diamante: {
    nombre: 'Diamante',
    resumen: 'Pómulos anchos con frente y mentón más estrechos.',
    objetivo: 'Llenar la zona de la frente y el mentón y no ensanchar los pómulos.',
    claves: ['Textura y algo de volumen en la frente', 'Laterales medios (taper), sin rapar a la altura de los pómulos', 'Flequillo texturizado o peinado hacia adelante'],
    evitar: ['Laterales rapados que resaltan los pómulos', 'Peinados muy pegados arriba'],
    barba: 'Barba completa que dé anchura al mentón.',
    pref: { volumen: 0, laterales: 1, flequillo: 1, textura: 2 },
  },
  triangulo: {
    nombre: 'Triángulo',
    resumen: 'Mandíbula más ancha que la frente.',
    objetivo: 'Ampliar la parte superior y no recargar la mandíbula.',
    claves: ['Volumen y anchura en la parte superior', 'Laterales con algo de largo arriba y degradado abajo', 'Textura en la frente'],
    evitar: ['Laterales muy rapados arriba', 'Barba voluminosa en la mandíbula'],
    barba: 'Barba corta y perfilada, o solo bigote; nada de volumen en la mandíbula.',
    pref: { volumen: 2, laterales: 0, flequillo: 0, textura: 1 },
  },
};

export const PERFILES = {
  recto: { nombre: 'Recto', resumen: 'Frente, nariz y mentón alineados: perfil equilibrado.', consejo: 'Admite peinados hacia atrás, hacia adelante o laterales sin problema.' },
  convexo: { nombre: 'Convexo', resumen: 'La zona media (nariz y labios) se proyecta hacia adelante; frente y mentón más atrás.', consejo: 'Conviene volumen en la parte superior y la nuca para equilibrar, y una barba más larga en el mentón para proyectarlo. Evitar peinados planos hacia atrás.' },
  concavo: { nombre: 'Cóncavo', resumen: 'Frente y mentón más adelantados que la zona media.', consejo: 'Conviene volumen en la parte superior delantera (tupé suave o quiff) y barba corta en el mentón para no acentuarlo.' },
};

export const TIPOS_CABELLO = {
  liso: { nombre: 'Liso', consejo: 'Cae y se pega con facilidad: necesita textura (tijera de entresacar o navaja) y productos mate para tener volumen.' },
  ondulado: { nombre: 'Ondulado', consejo: 'Tiene movimiento natural: aprovecharlo con largo medio arriba y no rapar demasiado.' },
  rizado: { nombre: 'Rizado', consejo: 'Dejar largo suficiente arriba para que el rizo se forme (4 cm o más) y cortar en seco con tijera para ver la caída real.' },
  afro: { nombre: 'Afro / crespo', consejo: 'Cortar en seco, definir la forma con máquina y tijera, e hidratar mucho. Ideal con taper o temple fade.' },
};

export const DENSIDADES = { baja: 'Baja', media: 'Media', alta: 'Alta' };
export const GROSORES = { fino: 'Fino', medio: 'Medio', grueso: 'Grueso' };

export const PIEL = {
  normal: 'Normal',
  mixta: 'Mixta (grasa en la zona T)',
  grasa: 'Grasa',
  seca: 'Seca',
};

export const HALLAZGOS_PIEL = {
  grasa: {
    nombre: 'Brillo y grasa en la zona T',
    tratamiento: 'Limpieza facial profunda con extracción y mascarilla de arcilla; en casa, gel limpiador con ácido salicílico y crema hidratante libre de aceites.',
  },
  seca: {
    nombre: 'Piel deshidratada o seca',
    tratamiento: 'Hidratación facial con ácido hialurónico y mascarilla nutritiva; en casa, limpiador suave sin sulfatos e hidratante con ceramidas.',
  },
  rojeces: {
    nombre: 'Rojeces o sensibilidad',
    tratamiento: 'Tratamiento calmante (aloe, centella asiática o avena) y evitar alcohol en productos de afeitado; afeitar a favor del vello con hoja nueva.',
  },
  textura: {
    nombre: 'Textura irregular o poros visibles',
    tratamiento: 'Exfoliación suave (enzimática o con ácidos AHA/BHA) cada 15 días y limpieza facial mensual.',
  },
  manchas: {
    nombre: 'Tono disparejo o manchas',
    tratamiento: 'Sérum con vitamina C o niacinamida en la mañana y protector solar todos los días, incluso nublado.',
  },
  ojeras: {
    nombre: 'Ojeras marcadas',
    tratamiento: 'Contorno de ojos con cafeína y compresas frías; dormir bien e hidratarse.',
  },
};

// ───────── Ocupación ─────────
// formalidad 1 (muy libre) a 5 (muy formal); mantenimiento: semanas que aguanta bien el corte.
export const OCUPACIONES = {
  corporativo: { nombre: 'Oficina, finanzas o ejecutivo', formalidad: 5, palabras: ['abogad', 'banc', 'contad', 'ejecutiv', 'gerent', 'administr', 'financ', 'asesor', 'consult', 'oficina', 'notari', 'auditor', 'director', 'jefe', 'empresari', 'secretari'], consejo: 'Imagen pulcra y confiable: cortes clásicos con contornos limpios, nada extremo, que se vean bien con traje.' },
  salud: { nombre: 'Salud', formalidad: 4, palabras: ['médic', 'medic', 'enfermer', 'odont', 'doctor', 'terapeut', 'farmac', 'veterin', 'bacteri', 'salud', 'fisioter', 'psicolog'], consejo: 'Práctico e higiénico: corto en laterales y nuca, que no caiga sobre la cara y se peine en segundos.' },
  educacion: { nombre: 'Educación', formalidad: 3, palabras: ['profesor', 'docente', 'maestr', 'educad', 'rector', 'coordinad'], consejo: 'Cercano pero ordenado: estilos sobrios con algo de personalidad.' },
  seguridad: { nombre: 'Fuerza pública o seguridad', formalidad: 5, palabras: ['polic', 'militar', 'soldad', 'ejército', 'ejercito', 'vigilant', 'seguridad', 'escolta', 'bomber', 'armada', 'guardia'], consejo: 'Reglamentario: muy corto en laterales y nuca, arriba corto y sin diseños.' },
  creativo: { nombre: 'Creativo, artes o medios', formalidad: 1, palabras: ['diseñ', 'artist', 'músic', 'music', 'fotógraf', 'fotograf', 'actor', 'modelo', 'influenc', 'creador', 'publicis', 'tatu', 'dj', 'productor', 'bailar', 'estilist', 'barber'], consejo: 'Libertad para expresar estilo: texturas, tendencias y detalles distintivos.' },
  tecnologia: { nombre: 'Tecnología', formalidad: 2, palabras: ['program', 'desarroll', 'ingenier', 'sistem', 'software', 'técnic', 'tecnic', 'analista', 'datos'], consejo: 'Moderno y de bajo mantenimiento: que se vea bien sin peinarlo mucho.' },
  comercial: { nombre: 'Ventas y atención al cliente', formalidad: 4, palabras: ['vended', 'ventas', 'comercial', 'cajer', 'atención', 'atencion', 'recepcion', 'mesero', 'call', 'servicio al cliente', 'agente'], consejo: 'Buena primera impresión: moderno pero prolijo, fácil de mantener a diario.' },
  deporte: { nombre: 'Deporte y entrenamiento', formalidad: 2, palabras: ['deport', 'futbol', 'fútbol', 'entrenad', 'atleta', 'gimnas', 'ciclist', 'fitness', 'boxe'], consejo: 'Que aguante sudor y casco o gorra: corto y funcional, sin productos pesados.' },
  oficios: { nombre: 'Oficios, campo o trabajo físico', formalidad: 2, palabras: ['construc', 'obrer', 'mecánic', 'mecanic', 'conduct', 'domicili', 'mensajer', 'agricult', 'campesin', 'electric', 'soldador', 'carpinter', 'plomer', 'operari', 'taxist', 'chofer', 'cociner', 'chef', 'panader'], consejo: 'Práctico y resistente: poco mantenimiento, cómodo con casco o gorro.' },
  estudiante: { nombre: 'Estudiante', formalidad: 2, palabras: ['estudi', 'universit', 'colegi', 'bachill'], consejo: 'Actual y con personalidad, pero fácil de llevar día a día.' },
  general: { nombre: 'Otro', formalidad: 3, palabras: [], consejo: 'Equilibrio entre estilo y practicidad.' },
};

export function detectarOcupacion(texto = '') {
  const t = String(texto).toLowerCase();
  if (!t.trim()) return 'general';
  for (const [id, o] of Object.entries(OCUPACIONES)) if (o.palabras.some((p) => t.includes(p))) return id;
  return 'general';
}

export const ESTILOS = {
  elegante: { nombre: 'Elegante y profesional', formalidad: 5, tendencia: 1 },
  moderno: { nombre: 'Moderno y a la moda', formalidad: 3, tendencia: 3 },
  juvenil: { nombre: 'Juvenil y fresco', formalidad: 2, tendencia: 3 },
  natural: { nombre: 'Natural y fácil de llevar', formalidad: 3, tendencia: 1 },
  atrevido: { nombre: 'Atrevido y diferente', formalidad: 1, tendencia: 3 },
  rudo: { nombre: 'Masculino y rudo', formalidad: 3, tendencia: 2 },
};

// ───────── Catálogo de cortes ─────────
// volumen: altura arriba (-2 baja … 2 alta); laterales: -2 muy cortos … 2 con largo;
// flequillo: -1 despeja la frente … 2 la cubre; formalidad 1–5; tendencia 1–3.
export const CORTES = [
  {
    id: 'crew', nombre: 'Crew cut texturizado', volumen: 0, laterales: -1, flequillo: 0, formalidad: 4, tendencia: 1, mantenimiento: 3, cabellos: ['liso', 'ondulado', 'rizado'],
    descripcion: 'Clásico corto y ordenado: laterales con degradado bajo y parte superior corta con textura, un poco más larga adelante.',
    spec: { laterales: 'Máquina #1 abajo a #2 en la zona media', degradado: 'Low fade (bajo)', superior: '2–3 cm, adelante 3–4 cm, texturizado con tijera de entresacar', nuca: 'Degradada en piel a #1', contorno: 'Natural perfilado', patillas: 'Cortas, a la mitad de la oreja', tecnica: 'Máquina en laterales y tijera sobre peine arriba; punteado para textura', producto: 'Cera mate o arcilla, poca cantidad' },
  },
  {
    id: 'ivy', nombre: 'Ivy League (Harvard)', volumen: 0, laterales: 0, flequillo: -1, formalidad: 5, tendencia: 1, mantenimiento: 4, cabellos: ['liso', 'ondulado'],
    descripcion: 'Versión más larga del crew cut, con raya lateral marcada. Muy pulcro para entornos formales.',
    spec: { laterales: 'Tijera sobre peine o máquina #3 a #2', degradado: 'Taper clásico', superior: '4–5 cm, peinado hacia el lado con raya', nuca: 'Taper natural', contorno: 'Raya lateral marcada suave', patillas: 'Medias', tecnica: 'Corte en capas con tijera arriba; taper con máquina', producto: 'Pomada de brillo medio o crema de peinar' },
  },
  {
    id: 'raya', nombre: 'Caballero clásico con raya lateral', volumen: 1, laterales: 0, flequillo: -1, formalidad: 5, tendencia: 1, mantenimiento: 4, cabellos: ['liso', 'ondulado'],
    descripcion: 'Corte de caballero tradicional: laterales con taper y parte superior media peinada hacia el lado con algo de volumen en la frente.',
    spec: { laterales: 'Máquina #2 a #3 con taper bajo', degradado: 'Taper bajo', superior: '5–7 cm, más largo en la frente', nuca: 'Taper natural', contorno: 'Raya lateral (hard part opcional)', patillas: 'Medias', tecnica: 'Tijera sobre dedos arriba, capas largas; secado con cepillo hacia el lado', producto: 'Pomada a base de agua' },
  },
  {
    id: 'pompadour', nombre: 'Pompadour moderno con low fade', volumen: 2, laterales: -1, flequillo: -1, formalidad: 3, tendencia: 2, mantenimiento: 3, cabellos: ['liso', 'ondulado'],
    descripcion: 'Mucho volumen hacia arriba y atrás con laterales degradados. Alarga el rostro y da presencia.',
    spec: { laterales: 'Low fade de piel a #2', degradado: 'Low fade (bajo)', superior: '8–10 cm, más largo adelante', nuca: 'Degradado bajo', contorno: 'Definido', patillas: 'Cortas', tecnica: 'Capas largas con tijera; secado con cepillo redondo hacia atrás para volumen', producto: 'Pomada de fijación media-fuerte y spray térmico' },
  },
  {
    id: 'quiff', nombre: 'Quiff texturizado con mid fade', volumen: 2, laterales: -2, flequillo: 0, formalidad: 3, tendencia: 3, mantenimiento: 3, cabellos: ['liso', 'ondulado'],
    descripcion: 'Frente elevada con textura despeinada y laterales cortos. Moderno, versátil y alarga el rostro.',
    spec: { laterales: 'Mid fade de 0 a #2', degradado: 'Mid fade (medio)', superior: '6–8 cm adelante, 4–5 cm atrás', nuca: 'Degradada', contorno: 'Definido con navaja', patillas: 'Cortas en degradado', tecnica: 'Point cut y entresacado arriba para textura; fade con máquina y patillera', producto: 'Arcilla mate o polvo texturizante + secador' },
  },
  {
    id: 'crop', nombre: 'French crop texturizado', volumen: -1, laterales: -2, flequillo: 2, formalidad: 3, tendencia: 3, mantenimiento: 3, cabellos: ['liso', 'ondulado', 'rizado'],
    descripcion: 'Parte superior corta con textura hacia adelante y flequillo corto. Acorta el rostro y disimula entradas.',
    spec: { laterales: 'Mid o high fade de 0 a #2', degradado: 'Mid/high fade', superior: '3–5 cm con flequillo de 1–2 cm, textura marcada', nuca: 'Degradada en piel', contorno: 'Línea frontal recta o texturizada', patillas: 'En degradado', tecnica: 'Tijera de entresacar y point cut; flequillo recortado recto o desfilado', producto: 'Polvo texturizante o arcilla mate' },
  },
  {
    id: 'buzz', nombre: 'Buzz cut con fade', volumen: -2, laterales: -2, flequillo: 0, formalidad: 4, tendencia: 2, mantenimiento: 2, cabellos: ['liso', 'ondulado', 'rizado', 'afro'],
    descripcion: 'Muy corto y uniforme arriba con degradado a los lados. Sin peinar, ideal para la rutina diaria y entornos reglamentarios.',
    spec: { laterales: 'Skin fade de 0 a #1', degradado: 'Skin fade', superior: 'Máquina #2 o #3 uniforme', nuca: 'Degradada en piel', contorno: 'Definido con navaja', patillas: 'En degradado', tecnica: 'Solo máquina; transición limpia con peine y patillera', producto: 'No requiere; hidratante para el cuero cabelludo' },
  },
  {
    id: 'slick', nombre: 'Slick back con taper', volumen: 1, laterales: 0, flequillo: -1, formalidad: 4, tendencia: 2, mantenimiento: 4, cabellos: ['liso', 'ondulado'],
    descripcion: 'Cabello largo arriba peinado hacia atrás con brillo, laterales con taper. Sofisticado y con presencia.',
    spec: { laterales: 'Taper de #1 a #3', degradado: 'Taper medio', superior: '8–12 cm, capas largas', nuca: 'Taper natural', contorno: 'Natural', patillas: 'Medias', tecnica: 'Corte en capas largas con tijera; peinado hacia atrás con peine fino', producto: 'Pomada de brillo o gel de fijación media' },
  },
  {
    id: 'flow', nombre: 'Medio largo texturizado (flow)', volumen: 0, laterales: 2, flequillo: 1, formalidad: 2, tendencia: 2, mantenimiento: 6, cabellos: ['liso', 'ondulado', 'rizado'],
    descripcion: 'Largo medio con capas y movimiento natural. Da anchura y suaviza rostros largos o angulosos.',
    spec: { laterales: 'Tijera, largo hasta media oreja', degradado: 'Sin degradado (solo limpieza de nuca)', superior: '8–12 cm en capas', nuca: 'Limpia y natural', contorno: 'Suave, sin líneas', patillas: 'Largas naturales', tecnica: 'Tijera en capas y desfilado con navaja; corte en seco para ver la caída', producto: 'Crema de peinar ligera o spray de sal marina' },
  },
  {
    id: 'caesar', nombre: 'Caesar cut', volumen: -1, laterales: -1, flequillo: 2, formalidad: 4, tendencia: 1, mantenimiento: 3, cabellos: ['liso', 'ondulado', 'rizado'],
    descripcion: 'Corto parejo con flequillo corto horizontal hacia adelante. Disimula entradas y acorta la frente.',
    spec: { laterales: 'Máquina #2 con taper bajo', degradado: 'Taper bajo', superior: '2–4 cm peinado hacia adelante', nuca: 'Taper', contorno: 'Flequillo recto corto', patillas: 'Cortas', tecnica: 'Tijera sobre peine; flequillo recto con punteado ligero', producto: 'Cera mate suave' },
  },
  {
    id: 'fringe', nombre: 'Textured fringe con taper', volumen: -1, laterales: 1, flequillo: 2, formalidad: 3, tendencia: 3, mantenimiento: 4, cabellos: ['liso', 'ondulado'],
    descripcion: 'Flequillo texturizado que cae sobre la frente y laterales con taper. Acorta y equilibra rostros largos o de frente ancha.',
    spec: { laterales: 'Taper bajo de #1 a #3', degradado: 'Taper bajo', superior: '5–7 cm hacia adelante, flequillo a mitad de frente', nuca: 'Taper natural', contorno: 'Suave', patillas: 'Medias', tecnica: 'Point cut y entresacado; flequillo desfilado', producto: 'Arcilla mate o polvo texturizante' },
  },
  {
    id: 'fauxhawk', nombre: 'Faux hawk suave', volumen: 2, laterales: -2, flequillo: -1, formalidad: 2, tendencia: 3, mantenimiento: 3, cabellos: ['liso', 'ondulado', 'rizado'],
    descripcion: 'Centro más alto con puntas hacia el medio y laterales cortos. Alarga mucho el rostro; estilo atrevido.',
    spec: { laterales: 'Mid fade de 0 a #2', degradado: 'Mid fade', superior: '5–7 cm en el centro, más corto hacia los lados', nuca: 'Degradada', contorno: 'Definido', patillas: 'En degradado', tecnica: 'Tijera en V hacia el centro; texturizado con navaja', producto: 'Cera de fijación fuerte' },
  },
  {
    id: 'rizos', nombre: 'Rizos definidos con taper fade', volumen: 1, laterales: -1, flequillo: 1, formalidad: 3, tendencia: 3, mantenimiento: 4, cabellos: ['rizado', 'ondulado'],
    descripcion: 'Rizos con forma arriba y laterales degradados. Resalta la textura natural y da orden.',
    spec: { laterales: 'Taper o low fade de 0 a #2', degradado: 'Taper / low fade', superior: '5–8 cm de rizo, cortado en seco', nuca: 'Taper', contorno: 'Definido suave', patillas: 'En degradado', tecnica: 'Corte rizo a rizo en seco con tijera; difusor para definir', producto: 'Crema activadora de rizos o gel suave sin alcohol' },
  },
  {
    id: 'afro', nombre: 'Afro con temple fade', volumen: 1, laterales: -1, flequillo: 0, formalidad: 3, tendencia: 2, mantenimiento: 3, cabellos: ['afro', 'rizado'],
    descripcion: 'Volumen natural arriba con forma redondeada u ovalada y degradado en sienes y nuca.',
    spec: { laterales: 'Temple fade (sienes) de 0 a #2', degradado: 'Temple / taper fade', superior: '3–6 cm con forma (esponja o tijera)', nuca: 'Taper', contorno: 'Line up definido con navaja', patillas: 'En degradado', tecnica: 'Forma con tijera y máquina en seco; esponja para textura', producto: 'Manteca o aceite hidratante y crema para rizos' },
  },
  {
    id: 'undercut', nombre: 'Undercut desconectado', volumen: 1, laterales: -2, flequillo: 0, formalidad: 2, tendencia: 3, mantenimiento: 3, cabellos: ['liso', 'ondulado'],
    descripcion: 'Laterales rapados al mismo nivel y parte superior larga sin transición. Contraste marcado y moderno.',
    spec: { laterales: 'Máquina #0.5 a #1 uniforme', degradado: 'Sin degradado (desconectado)', superior: '7–10 cm hacia atrás o al lado', nuca: 'Rapada uniforme', contorno: 'Línea de desconexión marcada', patillas: 'Rapadas', tecnica: 'Sección superior separada; máquina en laterales, tijera arriba', producto: 'Pomada de fijación media' },
  },
];

export const nombreCorte = (id) => CORTES.find((c) => c.id === id)?.nombre || '';

// ───────── Recomendación ─────────
export function recomendar({ forma, perfil, cabello, ocupacion, estilos = [], edad, entradas }) {
  const F = FORMAS[forma] || FORMAS.ovalado;
  const O = OCUPACIONES[ocupacion] || OCUPACIONES.general;
  const est = estilos.map((e) => ESTILOS[e]).filter(Boolean);
  const formalDeseada = est.length ? Math.max(O.formalidad, est.reduce((a, e) => a + e.formalidad, 0) / est.length) * 0.5 + O.formalidad * 0.5 : O.formalidad;
  const tendenciaDeseada = est.length ? est.reduce((a, e) => a + e.tendencia, 0) / est.length : (Number(edad) && Number(edad) < 28 ? 2.5 : 1.5);
  const tipo = cabello?.tipo || 'liso';

  const puntaje = CORTES.map((c) => {
    let p = 0;
    const r = [];
    // Forma del rostro: cuánto se acerca el corte a lo que la forma necesita.
    p -= Math.abs(c.volumen - F.pref.volumen) * 1.6;
    p -= Math.abs(c.laterales - F.pref.laterales) * 1.3;
    p -= Math.abs(c.flequillo - F.pref.flequillo) * 1.1;
    if (Math.abs(c.volumen - F.pref.volumen) <= 1 && Math.abs(c.laterales - F.pref.laterales) <= 1) r.push(`Equilibra el rostro ${F.nombre.toLowerCase()}: ${F.objetivo.charAt(0).toLowerCase()}${F.objetivo.slice(1)}`);
    // Cabello
    if (!c.cabellos.includes(tipo)) p -= 6; else r.push(`Funciona con cabello ${TIPOS_CABELLO[tipo]?.nombre.toLowerCase() || tipo}.`);
    if (tipo === 'afro' && c.id === 'afro') p += 3;
    if (tipo === 'rizado' && c.id === 'rizos') p += 3;
    // Perfil
    if (perfil === 'convexo' && c.volumen >= 1) { p += 1; r.push('El volumen superior equilibra el perfil convexo.'); }
    if (perfil === 'convexo' && c.id === 'slick') p -= 1;
    if (perfil === 'concavo' && c.volumen >= 1 && c.flequillo <= 0) { p += 1; r.push('El volumen al frente compensa el perfil cóncavo.'); }
    // Trabajo y estilo
    p -= Math.abs(c.formalidad - formalDeseada) * 1.2;
    p -= Math.abs(c.tendencia - tendenciaDeseada) * 0.8;
    if (Math.abs(c.formalidad - O.formalidad) <= 1) r.push(`Adecuado para ${O.nombre.toLowerCase()}: ${O.consejo.charAt(0).toLowerCase()}${O.consejo.slice(1)}`);
    if (ocupacion === 'seguridad' && c.laterales > -1) p -= 4;
    if (['deporte', 'oficios', 'salud'].includes(ocupacion) && c.mantenimiento >= 5) p -= 2;
    // Entradas: flequillo o corto texturizado las disimula.
    if (entradas && c.flequillo >= 1) { p += 1.5; r.push('El flequillo disimula las entradas.'); }
    if (entradas && c.id === 'slick') p -= 2;
    if (Number(edad) >= 45 && c.tendencia === 3) p -= 1;
    return { corte: c, p, razones: r };
  }).sort((a, b) => b.p - a.p);

  const [ideal, ...resto] = puntaje;
  const alternativas = resto.slice(0, 2).map((x) => ({ id: x.corte.id, nombre: x.corte.nombre, descripcion: x.corte.descripcion }));
  const evitar = [...F.evitar];
  if (perfil === 'convexo') evitar.push('Peinados totalmente planos hacia atrás');
  if (tipo === 'liso') evitar.push('Cortes sin textura que dejan el cabello pegado');
  if (tipo === 'rizado' || tipo === 'afro') evitar.push('Cortar el rizo en mojado o demasiado corto arriba (se encoge)');

  let barba = F.barba;
  if (perfil === 'convexo') barba += ' Por el perfil convexo, dejar el mentón un poco más largo para proyectarlo.';
  if (perfil === 'concavo') barba += ' Por el perfil cóncavo, mantener el mentón corto.';
  if (ocupacion === 'seguridad') barba = 'Rostro afeitado o barba muy corta y perfilada, según el reglamento.';

  const PRODUCTO_CABELLO = {
    liso: 'Arcilla o cera mate para dar cuerpo; polvo texturizante si es fino.',
    ondulado: 'Spray de sal marina antes de secar y crema de peinar ligera.',
    rizado: 'Crema activadora de rizos y gel suave sin alcohol; secar con difusor.',
    afro: 'Manteca o aceite hidratante (karité, argán) y crema para rizos; esponja para textura.',
  };
  const semanas = Math.max(2, Math.min(6, ideal.corte.mantenimiento));
  return {
    corte: { id: ideal.corte.id, nombre: ideal.corte.nombre, descripcion: ideal.corte.descripcion, razones: [...new Set(ideal.razones)].slice(0, 4) },
    alternativas,
    evitar,
    barba,
    productos: PRODUCTO_CABELLO[tipo] || PRODUCTO_CABELLO.liso,
    mantenimiento: `Volver cada ${semanas} semanas${semanas <= 3 ? ' para mantener el degradado limpio' : ''}.`,
    especificaciones: { ...ideal.corte.spec, barba: barba.split('.')[0], frecuencia: `Cada ${semanas} semanas`, notas: '' },
  };
}

export const CAMPOS_ESPECIFICACION = [
  ['laterales', 'Laterales (máquina / guarda)'],
  ['degradado', 'Tipo de degradado'],
  ['superior', 'Parte superior (largo y forma)'],
  ['nuca', 'Nuca'],
  ['contorno', 'Contorno y línea'],
  ['patillas', 'Patillas'],
  ['tecnica', 'Técnica de corte'],
  ['barba', 'Barba'],
  ['producto', 'Producto y peinado'],
  ['frecuencia', 'Frecuencia de mantenimiento'],
  ['notas', 'Notas del barbero'],
];
