import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Camera, Loader2, ShieldCheck, UserRound, Store } from 'lucide-react';
import { comprimirFoto } from '../clientes/solicitudesRol';
import SalirBloqueo from '../clientes/SalirBloqueo';

/*
  Foto de perfil obligatoria: mientras el profesional (o la barbería) no tenga foto, esta
  ventana cubre el panel y no se puede cerrar. Se sube y se guarda aquí mismo.
*/
export default function FotoObligatoria({ db, coleccion, id, tipo = 'profesional', onGuardada }) {
  const [foto, setFoto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const barberia = tipo === 'barberia';

  const elegir = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError('');
    try { setFoto(await comprimirFoto(f, 480, 0.72)); } catch { setError('No pudimos leer esa imagen. Prueba con otra.'); }
  };
  const guardar = async () => {
    if (!foto || guardando) return;
    setGuardando(true); setError('');
    try {
      await setDoc(doc(db, coleccion, id), { foto, fotoActualizadaEn: new Date().toISOString() }, { merge: true });
      onGuardada?.(foto);
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
      setGuardando(false);
    }
  };

  return (
    <div className="vk-capa fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Sube tu foto de perfil">
      <div className="vk-aparecer w-full max-w-sm bg-white rounded-[2rem] shadow-2xl overflow-hidden">
        <div className="bg-vk-intenso text-white px-5 pt-6 pb-10 text-center relative">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-sky-100">Paso obligatorio</p>
          <h2 className="text-2xl font-black leading-tight mt-1">{barberia ? 'Sube la foto o el logo de tu barbería' : 'Sube tu foto de perfil'}</h2>
          <p className="text-sm text-white/85 mt-1">{barberia ? 'Así te reconocen los clientes en VISARKA.' : 'Los clientes confían más cuando ven quién los atiende.'}</p>
        </div>
        <div className="px-5 pb-5 -mt-8 relative space-y-4">
          <label className="relative mx-auto block w-32 h-32 rounded-[2rem] overflow-hidden bg-slate-100 ring-4 ring-white shadow-xl cursor-pointer group">
            {foto ? <img src={foto} alt="Vista previa" className="w-full h-full object-cover" /> : (
              <span className="w-full h-full flex flex-col items-center justify-center text-slate-400">{barberia ? <Store size={34} /> : <UserRound size={38} />}</span>
            )}
            <span className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-vk text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform"><Camera size={17} /></span>
            <input type="file" accept="image/*" className="sr-only" onChange={elegir} />
          </label>
          <p className="text-center text-xs text-slate-500">{foto ? 'Toca la foto para cambiarla.' : 'Toca el recuadro para tomarla o elegirla de tu galería.'}</p>
          {error && <p className="text-sm text-rose-600 font-semibold text-center">{error}</p>}
          <button type="button" onClick={guardar} disabled={!foto || guardando} className="vk-presion w-full bg-vk text-white font-extrabold text-sm py-4 rounded-2xl shadow-lg shadow-sky-500/25 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2">
            {guardando ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={17} />} Guardar y continuar
          </button>
          <p className="text-[11px] text-slate-400 text-center">Debes guardar una foto para seguir usando tu panel.</p>
          <SalirBloqueo />
        </div>
      </div>
    </div>
  );
}
