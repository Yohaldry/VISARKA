// Canjear un código de embajador desde Membresía: activa 1 año gratis al momento, sin solicitudes.
import { useState } from 'react';
import { Gift, Loader2, PartyPopper } from 'lucide-react';
import { activarAnioGratis, mensajeErrorAnio, normalizarCodigo, tieneMasDeUnAnio, validarCodigoEmbajador } from './equipoVisarka';

export default function CanjearCodigo({ tipo, id, perfil = {}, compacto = false }) {
  const [codigo, setCodigo] = useState('');
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  if (!id || (estado !== 'listo' && (perfil.membresiaCortesia === 'embajador' || tieneMasDeUnAnio(perfil)))) return null;
  const plan = tipo === 'barberia' ? 'Plan Total' : 'VISARKA Pro';

  const canjear = async (e) => {
    e.preventDefault();
    setError('');
    if (normalizarCodigo(codigo).length < 4) { setError('Escribe el código que te dio tu embajador.'); return; }
    setEstado('cargando');
    try {
      const c = await validarCodigoEmbajador(codigo);
      if (!c) { setError('Ese código no existe o ya no está activo.'); setEstado(''); return; }
      if (c.embajadorId === id) { setError('No puedes usar tu propio código.'); setEstado(''); return; }
      await activarAnioGratis({ tipo, id, codigo: c });
      setEstado('listo');
    } catch (err) { console.error(err); setError(mensajeErrorAnio(err)); setEstado(''); }
  };

  if (estado === 'listo') {
    return (
      <section className="vk-aparecer rounded-3xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white p-4 text-center shadow-lg shadow-emerald-500/25">
        <PartyPopper size={28} className="mx-auto vk-pop" />
        <p className="font-black text-lg mt-1">¡Tu año gratis está activo!</p>
        <p className="text-sm text-white/90">{plan} sin pagar durante 12 meses.</p>
      </section>
    );
  }

  return (
    <form onSubmit={canjear} className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-fuchsia-600 via-violet-600 to-blue-600 text-white shadow-lg shadow-violet-600/25 ${compacto ? 'p-3.5' : 'p-4 sm:p-5'}`}>
      <span className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
      <p className="relative text-[10px] font-black tracking-[0.22em] text-white/75 flex items-center gap-1"><Gift size={12} /> CÓDIGO DE EMBAJADOR</p>
      <p className="relative font-black text-lg leading-tight mt-0.5">¿Tienes un código? Activa 1 año gratis</p>
      <p className="relative text-[13px] text-white/85">{plan} sin pagar durante 12 meses. Se activa al momento.</p>
      <div className="relative mt-3 flex gap-2">
        <input value={codigo} onChange={(e) => { setCodigo(normalizarCodigo(e.target.value)); setError(''); }} placeholder="Ej. AN7K4" maxLength={12} autoComplete="off" aria-label="Código de embajador"
          className="flex-1 min-w-0 h-11 rounded-xl bg-white text-slate-900 font-mono font-black tracking-[0.2em] uppercase px-3 text-base outline-none ring-2 ring-transparent focus:ring-white/60" />
        <button type="submit" disabled={estado === 'cargando'} className="vk-presion h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
          {estado === 'cargando' ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />} Activar
        </button>
      </div>
      {error && <p className="relative mt-2 text-[13px] font-bold bg-white/15 ring-1 ring-white/30 rounded-xl px-3 py-2">{error}</p>}
    </form>
  );
}
