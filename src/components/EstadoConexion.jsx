import { useEffect, useState } from 'react';
import { waitForPendingWrites } from 'firebase/firestore';
import { WifiOff, RefreshCw, CloudCheck } from 'lucide-react';

/*
  Etiqueta fija con el estado de la conexión del panel.
  Sin internet: «Sin conexión a internet · En línea local» (todo se guarda en el dispositivo).
  Al volver: sube lo pendiente a la nube y avisa cuando todo quedó sincronizado.
*/
export default function EstadoConexion({ db }) {
  const [estado, setEstado] = useState(() => (navigator.onLine === false ? 'local' : 'ok'));

  useEffect(() => {
    let vivo = true;
    let t;
    const caer = () => { clearTimeout(t); setEstado('local'); };
    const volver = () => {
      setEstado('sincronizando');
      waitForPendingWrites(db).catch(() => {}).then(() => {
        if (!vivo || navigator.onLine === false) return;
        setEstado('listo');
        t = setTimeout(() => vivo && setEstado('ok'), 4000);
      });
    };
    window.addEventListener('offline', caer);
    window.addEventListener('online', volver);
    // Guarda toda la app en el dispositivo para poder abrirla después sin internet.
    navigator.serviceWorker?.ready?.then((r) => r.active?.postMessage({ tipo: 'guardar-todo' })).catch(() => {});
    return () => { vivo = false; clearTimeout(t); window.removeEventListener('offline', caer); window.removeEventListener('online', volver); };
  }, [db]);

  if (estado === 'ok') return null;
  const vistas = {
    local: ['bg-amber-500 text-white shadow-amber-500/30', WifiOff, 'Sin conexión a internet · En línea local', 'Tus cambios se guardan en este dispositivo y se suben solos cuando vuelva el internet.'],
    sincronizando: ['bg-sky-600 text-white shadow-sky-600/30', RefreshCw, 'Conexión restablecida · Sincronizando…', 'Subiendo a la nube lo que hiciste sin conexión.'],
    listo: ['bg-emerald-600 text-white shadow-emerald-600/30', CloudCheck, 'Todo sincronizado con la nube', ''],
  };
  const [clase, Icono, texto, detalle] = vistas[estado];
  return (
    <div role="status" aria-live="polite" title={detalle} className={`fixed z-[120] left-1/2 -translate-x-1/2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5 max-w-[94vw] rounded-full px-3.5 py-2 shadow-lg flex items-center gap-2 text-xs font-extrabold ${clase}`}>
      <Icono size={15} className={estado === 'sincronizando' ? 'animate-spin shrink-0' : 'shrink-0'} />
      <span className="truncate">{texto}</span>
    </div>
  );
}
