// Android: cuando un toque abre una ventana, el navegador manda después un "click" al punto
// donde estaba el dedo. Ese click cae sobre el fondo oscuro de la ventana recién abierta y la
// cierra al instante. Un click real siempre cae sobre el elemento donde empezó el toque (o sobre
// uno que lo contiene); si no es así, es un click fantasma y se descarta.
export function evitarClicFantasma() {
  if (typeof document === 'undefined' || window.__vkClicFantasma) return;
  window.__vkClicFantasma = true;
  let inicio = null;
  let tipo = '';
  let fin = 0;
  document.addEventListener('pointerdown', (e) => { inicio = e.target; tipo = e.pointerType; }, true);
  document.addEventListener('pointerup', () => { fin = Date.now(); }, true);
  document.addEventListener('click', (e) => {
    const desde = inicio;
    inicio = null;
    if (!desde || tipo === 'mouse' || !e.isTrusted || Date.now() - fin > 700) return;
    const destino = e.target;
    if (!(destino instanceof Node) || destino === desde || destino.contains(desde)) return;
    // Tocar el texto de una etiqueta activa su casilla: eso sí es válido.
    const etiqueta = desde.closest?.('label');
    if (etiqueta && (etiqueta.control === destino || etiqueta.contains(destino))) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
}
