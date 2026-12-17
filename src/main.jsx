import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import { evitarClicFantasma } from './components/clicFantasma'

// Si un traductor automático o el navegador cambian el texto de la página por dentro,
// React puede intentar mover o quitar un nodo que ya no está donde lo dejó y la vista
// se cae ("El objeto no se encuentra aquí" en iPhone). Con esto, en lugar de caerse, sigue.
if (typeof Node === 'function' && Node.prototype) {
  const quitar = Node.prototype.removeChild
  Node.prototype.removeChild = function (hijo) {
    if (hijo.parentNode !== this) return hijo
    return quitar.call(this, hijo)
  }
  const insertar = Node.prototype.insertBefore
  Node.prototype.insertBefore = function (nuevo, referencia) {
    if (referencia && referencia.parentNode !== this) return insertar.call(this, nuevo, null)
    return insertar.call(this, nuevo, referencia)
  }
}


evitarClicFantasma()

// Service worker: permite abrir los paneles sin internet (solo en producción).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}

window.__vkMontado = true
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)