import React from 'react';

const LOGO = 'https://res.cloudinary.com/dtkirmtfq/image/upload/v1791241981/Visarka/mxmsobksbvrii384mlja.png';

// Pantalla breve mientras se descarga el código de una vista.
export default function CargandoVista({ texto = 'Cargando…' }) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 bg-slate-50" role="status" aria-live="polite">
      <img src={LOGO} alt="VISARKA" className="h-12 w-auto object-contain animate-pulse" />
      <div className="w-32 h-1 rounded-full bg-slate-200 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-blue-600 animate-pulse" />
      </div>
      <span className="text-xs font-bold tracking-widest text-slate-500 uppercase">{texto}</span>
    </div>
  );
}
