// Redes sociales de un establecimiento o profesional: se guardan en `redes` como enlaces
// completos y se muestran como botones pequeños solo las que tienen enlace.
const BASE = {
  instagram: 'https://instagram.com/',
  facebook: 'https://facebook.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://youtube.com/@',
  x: 'https://x.com/',
};

const Icono = ({ d, ...p }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" {...p}><path d={d} /></svg>
);

export const REDES = [
  { id: 'instagram', nombre: 'Instagram', ejemplo: 'instagram.com/tunegocio', color: 'from-fuchsia-500 via-rose-500 to-amber-400',
    d: 'M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 4.7a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2zm0 8.4a3.3 3.3 0 1 1 0-6.6 3.3 3.3 0 0 1 0 6.6zm5.3-9.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z' },
  { id: 'facebook', nombre: 'Facebook', ejemplo: 'facebook.com/tunegocio', color: 'from-blue-600 to-blue-500',
    d: 'M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z' },
  { id: 'tiktok', nombre: 'TikTok', ejemplo: 'tiktok.com/@tunegocio', color: 'from-slate-900 to-slate-700',
    d: 'M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.3 6.3 0 1 0 5.3 6.2V8.6a8 8 0 0 0 4.7 1.5V6.8a4.7 4.7 0 0 1-4.7-4.8z' },
  { id: 'youtube', nombre: 'YouTube', ejemplo: 'youtube.com/@tunegocio', color: 'from-red-600 to-red-500',
    d: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.4 3.1-5.4 3.1z' },
  { id: 'x', nombre: 'X', ejemplo: 'x.com/tunegocio', color: 'from-slate-900 to-black',
    d: 'M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z' },
];

// Acepta "@usuario", "usuario" o un enlace; devuelve un enlace https o ''.
export function normalizarRed(id, valor) {
  let v = String(valor || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v.slice(0, 200);
  if (/^(www\.)?[a-z0-9-]+\.[a-z]{2,}\//i.test(v)) return `https://${v}`.slice(0, 200);
  v = v.replace(/^@/, '').replace(/[^\w.\-]/g, '');
  return v ? `${BASE[id] || 'https://'}${v}`.slice(0, 200) : '';
}

export const redesConEnlace = (redes = {}) => REDES.filter((r) => /^https:\/\//i.test(redes?.[r.id] || ''));

// Botones redondos pequeños; no muestra nada si no hay redes con enlace.
export function BotonesRedes({ redes, claro = false }) {
  const lista = redesConEnlace(redes);
  if (!lista.length) return null;
  return (
    <div className="flex items-center gap-1.5">
      {lista.map((r) => (
        <a key={r.id} href={redes[r.id]} target="_blank" rel="noreferrer noopener" aria-label={r.nombre} title={r.nombre}
          className={`vk-presion w-8 h-8 rounded-full flex items-center justify-center text-white shadow-md bg-gradient-to-br ${r.color} ${claro ? '' : 'ring-2 ring-white/40'}`}>
          <Icono d={r.d} />
        </a>
      ))}
    </div>
  );
}
