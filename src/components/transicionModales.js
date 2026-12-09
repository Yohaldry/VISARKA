import { useEffect } from 'react';

// Ventanas del panel profesional y la Wallet: al montarse entran de izquierda a derecha
// (CSS en index.css, con body.vk-pro). Al cerrarse React las quita del DOM de golpe, así
// que aquí se pone en su lugar una copia que sale de derecha a izquierda y luego se borra.
const SELECTOR = '.vk-capa, .vk-capa2';
const DURACION = 320;

function animarSalida(nodo, padre, siguiente) {
  if (!padre?.isConnected) return;
  const copia = nodo.cloneNode(true);
  copia.classList.add('vk-saliendo');
  copia.setAttribute('aria-hidden', 'true');
  copia.removeAttribute('role');
  copia.dataset.vkCopia = '1';
  padre.insertBefore(copia, siguiente && siguiente.parentNode === padre ? siguiente : null);
  setTimeout(() => copia.remove(), DURACION);
}

export function useTransicionModales() {
  useEffect(() => {
    document.body.classList.add('vk-pro');
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return () => document.body.classList.remove('vk-pro');
    }
    const observador = new MutationObserver((cambios) => {
      cambios.forEach((c) => {
        c.removedNodes.forEach((n) => {
          if (n.nodeType !== 1 || n.dataset?.vkCopia || !n.matches?.(SELECTOR)) return;
          animarSalida(n, c.target, c.nextSibling);
        });
      });
    });
    observador.observe(document.body, { childList: true, subtree: true });
    return () => {
      observador.disconnect();
      document.body.classList.remove('vk-pro');
      document.querySelectorAll('[data-vk-copia]').forEach((n) => n.remove());
    };
  }, []);
}
