// El embajador ve su código corto (1 año gratis), los links para invitar y puede activar el año gratis a una cuenta.
import { useState } from 'react';
import { Check, Copy, Gift, Scissors, Share2, Store } from 'lucide-react';
import { useRolEquipo } from './equipoVisarka';
import { ModalActivarAnio, useCuentasVisarka } from './GestionEmbajadores';

const enlace = (codigo, tipo) => `https://visarka.com/acceso/${tipo}?modo=registro&codigo=${codigo}`;

export default function TarjetaMiCodigo({ uid }) {
  const { embajador } = useRolEquipo(uid);
  const [copiado, setCopiado] = useState('');
  const [activar, setActivar] = useState(false);
  const [cuentas] = useCuentasVisarka(activar);
  if (!embajador?.codigo) return null;
  const copiar = (t, k) => navigator.clipboard?.writeText(t).then(() => { setCopiado(k); setTimeout(() => setCopiado(''), 1500); }).catch(() => {});
  const compartir = () => {
    const texto = `Únete a VISARKA con mi código ${embajador.codigo} y obtén 1 año gratis de membresía: ${enlace(embajador.codigo, 'establecimiento')}`;
    if (navigator.share) navigator.share({ text: texto }).catch(() => {}); else copiar(texto, 'txt');
  };
  return (
    <section className="vk-aparecer relative overflow-hidden rounded-3xl bg-gradient-to-br from-fuchsia-600 via-violet-600 to-blue-600 text-white p-4 shadow-lg shadow-violet-600/25">
      <span className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
      <p className="relative text-[10px] font-black tracking-[0.22em] text-white/75 flex items-center gap-1"><Gift size={12} /> EMBAJADOR VISARKA</p>
      <p className="relative text-sm font-semibold text-white/90 mt-1">Quien se registre con tu código obtiene <b>1 año gratis</b>: plan Total si es establecimiento, VISARKA Pro si es profesional.</p>
      <div className="relative mt-3 flex items-center gap-2 bg-white/15 ring-1 ring-white/25 rounded-2xl px-3 py-2">
        <span className="flex-1 font-mono font-black text-xl tracking-wider truncate">{embajador.codigo}</span>
        <button type="button" onClick={() => copiar(embajador.codigo, 'c')} className="vk-presion h-9 px-3 rounded-xl bg-white text-violet-700 text-xs font-black flex items-center gap-1 cursor-pointer">
          {copiado === 'c' ? <Check size={14} /> : <Copy size={14} />} {copiado === 'c' ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <div className="relative mt-2 grid grid-cols-3 gap-2">
        <button type="button" onClick={() => copiar(enlace(embajador.codigo, 'establecimiento'), 'e')} className="vk-presion h-9 rounded-xl bg-white/15 ring-1 ring-white/25 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer">{copiado === 'e' ? <Check size={13} /> : <Store size={13} />} Link local</button>
        <button type="button" onClick={() => copiar(enlace(embajador.codigo, 'profesional'), 'p')} className="vk-presion h-9 rounded-xl bg-white/15 ring-1 ring-white/25 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer">{copiado === 'p' ? <Check size={13} /> : <Scissors size={13} />} Link pro</button>
        <button type="button" onClick={compartir} className="vk-presion h-9 rounded-xl bg-white/15 ring-1 ring-white/25 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer">{copiado === 'txt' ? <Check size={13} /> : <Share2 size={13} />} Compartir</button>
      </div>
      <button type="button" onClick={() => setActivar(true)} className="vk-presion relative mt-2 w-full h-10 rounded-xl bg-white text-violet-700 text-[13px] font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md">
        <Gift size={15} /> Activar año gratis a una cuenta
      </button>
      {activar && <ModalActivarAnio porUid={uid} cuentas={cuentas} onCerrar={() => setActivar(false)} />}
    </section>
  );
}
