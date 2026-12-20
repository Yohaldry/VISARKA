import React from 'react';

// Evita la pantalla en blanco: si una vista falla al dibujarse, muestra un aviso con
// opción de recargar. Si el fallo es porque el navegador tiene abierta una versión
// anterior de la página (código que ya no existe tras publicar), recarga sola una vez.
const esErrorDeVersion = (e) => /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|error loading dynamically imported|Unable to preload CSS/i.test(String(e?.message || e));
const CLAVE = 'visarka_recarga_version';

// Borra la copia guardada de la app (service worker y caché) y recarga desde el servidor.
export async function recargarLimpio() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
    await Promise.all(regs.map((r) => r.update().catch(() => {})));
  } catch { /* sin service worker */ }
  try {
    const ks = (await window.caches?.keys?.()) || [];
    await Promise.all(ks.filter((k) => k.startsWith('visarka-')).map((k) => caches.delete(k)));
  } catch { /* sin caché */ }
  const u = new URL(window.location.href);
  u.searchParams.set('v', Date.now().toString(36));
  window.location.replace(u.toString());
}

export default class ErrorPantalla extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Error en la vista:', error, info?.componentStack);
    if (esErrorDeVersion(error)) {
      let ya = 0;
      try { ya = Number(sessionStorage.getItem(CLAVE) || 0); } catch { /* sin almacenamiento */ }
      if (Date.now() - ya > 30000) {
        try { sessionStorage.setItem(CLAVE, String(Date.now())); } catch { /* sin almacenamiento */ }
        recargarLimpio();
      }
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const version = esErrorDeVersion(error);
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-6 text-center">
        <div className="max-w-sm">
          <p className="text-4xl">⚠️</p>
          <h1 className="text-xl font-black text-slate-900 mt-3">{version ? 'Hay una versión nueva' : 'Algo salió mal'}</h1>
          <p className="text-sm text-slate-500 mt-1.5">{version ? 'Recarga la página para continuar.' : 'No pudimos mostrar esta pantalla. Recarga e intenta de nuevo.'}</p>
          <button type="button" onClick={() => (version ? recargarLimpio() : window.location.reload())} className="mt-5 w-full bg-slate-900 text-white font-extrabold text-sm py-3.5 rounded-xl cursor-pointer">Recargar</button>
          <a href="/" className="block mt-3 text-sm font-bold text-slate-500">Ir al inicio</a>
          {!version && <p className="mt-6 text-[11px] text-slate-400 break-words">Detalle: {String(error?.message || error).slice(0, 220)}</p>}
        </div>
      </div>
    );
  }
}
