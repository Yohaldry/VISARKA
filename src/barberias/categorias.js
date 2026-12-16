// Categorías de los establecimientos VISARKA. Los que se registraron antes de existir
// las categorías se muestran como barbería hasta que el dueño elija la suya.
export const CATEGORIAS = [
  { id: 'barberia', nombre: 'Barbería', plural: 'Barberías', emoji: '💈', texto: 'Cortes, barba y estilo masculino', color: 'from-sky-500 to-blue-600' },
  { id: 'peluqueria', nombre: 'Peluquería', plural: 'Peluquerías', emoji: '💇‍♀️', texto: 'Cortes, color, peinados y tratamientos', color: 'from-fuchsia-500 to-pink-600' },
  { id: 'manicura', nombre: 'Manicura', plural: 'Manicura', emoji: '💅', texto: 'Uñas, manicure y pedicure', color: 'from-rose-400 to-red-500' },
  { id: 'spa', nombre: 'Centro de spa', plural: 'Spa', emoji: '🧖', texto: 'Masajes, faciales y bienestar', color: 'from-emerald-500 to-teal-600' },
];

export const categoriaDe = (e) => CATEGORIAS.find((c) => c.id === e?.categoria) || CATEGORIAS[0];
export const tieneCategoria = (e) => CATEGORIAS.some((c) => c.id === e?.categoria);
// Filtra por categoría ('todas' deja pasar todo).
export const deCategoria = (e, filtro) => filtro === 'todas' || categoriaDe(e).id === filtro;
