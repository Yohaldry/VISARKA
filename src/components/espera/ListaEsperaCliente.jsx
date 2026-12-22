import { useState } from 'react';
import { BellRing, CalendarDays, Check, Clock3, Hourglass, Loader2, X } from 'lucide-react';
import { FRANJAS, HORAS_PREFERIDAS, agregarAEspera, textoHora } from '../../barberias/listaEspera';
import { avisarEspera } from '../correosCitas';

// Lista de espera desde los enlaces de reserva (establecimiento o profesional).
// El cliente que no ve una hora que le sirva se anota con las horas que prefiere;
// el negocio recibe un correo y lo ve en su agenda para llamarlo y asignarle una hora.

const fechaLarga = (f) => {
  const [y, m, d] = String(f || '').split('-').map(Number);
  if (!y) return '';
  const t = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const soloDigitos = (t) => String(t || '').replace(/\D/g, '');
const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c || '').trim());

// Tarjeta informativa con un botón pequeño que llama la atención.
export function AvisoListaEspera({ onAbrir, sinHoras = false }) {
  return (
    <div className="vk-aparecer relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-rose-50 ring-1 ring-amber-200/80 p-3 flex items-center gap-3">
      <span className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-500/30">
        <Hourglass size={18} />
      </span>
      <p className="flex-1 min-w-0 text-[12.5px] leading-snug text-amber-950">
        <b className="font-black">{sinHoras ? 'Este día ya no tiene horas libres.' : '¿No ves una hora que te sirva?'}</b>{' '}
        Anótate en la lista de espera con las horas que prefieras y te contactamos si se libera una.
      </p>
      <button type="button" onClick={onAbrir}
        className="vk-presion relative shrink-0 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 text-white text-[11px] font-black px-3 py-1.5 shadow-md shadow-rose-500/30 cursor-pointer">
        <span className="absolute -top-0.5 -right-0.5 flex w-2.5 h-2.5"><span className="absolute inline-flex w-full h-full rounded-full bg-rose-400 opacity-75 animate-ping" /><span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" /></span>
        <BellRing size={12} /> Anotarme
      </button>
    </div>
  );
}

// Formulario. negocio: { tipo: 'establecimiento' | 'profesional', id, nombre }.
export function FormListaEspera({ negocio, fecha, barberoId = '', inicial = {}, servicio = '', onCerrar }) {
  const [v, setV] = useState(() => ({
    nombre: inicial.nombre || '', telefono: inicial.telefono || '', email: inicial.email || '',
    diaFijo: Boolean(fecha), franjas: [], horas: [], notas: '',
  }));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const set = (k, x) => setV((p) => ({ ...p, [k]: x }));
  const alternar = (k, x) => setV((p) => ({ ...p, [k]: p[k].includes(x) ? p[k].filter((y) => y !== x) : [...p[k], x] }));

  const enviar = async () => {
    const tel = soloDigitos(v.telefono);
    if (!v.nombre.trim()) return setError('Escribe tu nombre.');
    if (tel.length < 10) return setError('Escribe tu celular de 10 dígitos para poder llamarte.');
    if (v.email.trim() && !esCorreo(v.email)) return setError('El correo no es válido (o déjalo vacío).');
    if (!v.franjas.length && !v.horas.length) return setError('Elige al menos una franja o una hora que te sirva.');
    setEnviando(true); setError('');
    const entrada = {
      ...(negocio.tipo === 'establecimiento' ? { establecimientoId: negocio.id } : { profesionalId: negocio.id }),
      clienteNombre: v.nombre, telefono: tel, email: v.email.trim(), servicio: [servicio, v.notas.trim()].filter(Boolean).join(' · '),
      barberoId, fecha: v.diaFijo ? fecha : '', franjas: v.franjas.length ? v.franjas : ['cualquiera'], horas: [...v.horas].sort(), origen: 'enlace',
    };
    try {
      await agregarAEspera(entrada);
      avisarEspera(entrada);
      setListo(true);
    } catch (e) {
      console.error('lista de espera', e);
      setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
    } finally { setEnviando(false); }
  };

  if (listo) {
    return (
      <div className="vk-aparecer mt-4 rounded-3xl bg-emerald-50 ring-1 ring-emerald-200 p-5 text-center">
        <span className="mx-auto w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30"><Check size={24} strokeWidth={3} /></span>
        <p className="mt-2 font-black text-emerald-900">¡Listo! Estás en la lista de espera</p>
        <p className="text-xs text-emerald-800 mt-1 max-w-xs mx-auto">{negocio.nombre || 'El negocio'} ya sabe qué horas te sirven. Te llamará o te escribirá para acordar tu cita.</p>
        <button type="button" onClick={onCerrar} className="vk-presion mt-3 text-xs font-extrabold text-emerald-800 underline cursor-pointer">Cerrar</button>
      </div>
    );
  }

  const campo = 'w-full bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-orange-400 rounded-xl px-3 py-2.5 text-[16px] font-bold text-slate-900 outline-none';
  const chip = (activo) => `vk-presion rounded-full text-xs font-extrabold ring-1 cursor-pointer transition-colors ${activo ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white ring-transparent shadow-sm' : 'bg-white text-slate-700 ring-slate-200 hover:ring-orange-300'}`;
  return (
    <div className="vk-aparecer mt-4 rounded-3xl bg-white ring-1 ring-orange-200 shadow-lg shadow-orange-500/10 overflow-hidden">
      <div className="bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white px-4 py-3 flex items-center gap-2.5">
        <Hourglass size={18} />
        <div className="flex-1 min-w-0">
          <p className="font-black leading-tight">Lista de espera</p>
          <p className="text-[11px] text-white/90 truncate">{negocio.nombre ? `${negocio.nombre} te contactará` : 'Te contactaremos'} cuando haya un espacio</p>
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="vk-presion w-8 h-8 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"><X size={16} /></button>
      </div>
      <div className="p-4 space-y-3">
        <div className="grid sm:grid-cols-2 gap-2">
          <input value={v.nombre} onChange={(e) => set('nombre', e.target.value.slice(0, 80))} placeholder="Tu nombre" aria-label="Tu nombre" className={campo} />
          <input value={v.telefono} onChange={(e) => set('telefono', e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16))} inputMode="tel" placeholder="Celular (WhatsApp)" aria-label="Celular" className={campo} />
        </div>
        <input value={v.email} onChange={(e) => set('email', e.target.value.slice(0, 120))} inputMode="email" placeholder="Correo (opcional)" aria-label="Correo" className={campo} />

        {fecha && (
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1"><CalendarDays size={12} /> Día</p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => set('diaFijo', true)} className={`${chip(v.diaFijo)} px-3 py-1.5`}>{fechaLarga(fecha)}</button>
              <button type="button" onClick={() => set('diaFijo', false)} className={`${chip(!v.diaFijo)} px-3 py-1.5`}>Cualquier día</button>
            </div>
          </div>
        )}
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1"><Clock3 size={12} /> ¿En qué momento te sirve?</p>
          <div className="flex flex-wrap gap-1.5">
            {FRANJAS.filter(([id]) => id !== 'cualquiera').map(([id, t]) => <button key={id} type="button" onClick={() => alternar('franjas', id)} className={`${chip(v.franjas.includes(id))} px-3 py-1.5`}>{t}</button>)}
          </div>
        </div>
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Horas que más te sirven <span className="normal-case font-semibold tracking-normal">(elige las que quieras)</span></p>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {HORAS_PREFERIDAS.map((h) => <button key={h} type="button" onClick={() => alternar('horas', h)} className={`${chip(v.horas.includes(h))} py-2 tabular-nums whitespace-nowrap`}>{textoHora(h)}</button>)}
          </div>
        </div>
        <input value={v.notas} onChange={(e) => set('notas', e.target.value.slice(0, 120))} placeholder="¿Algo más? (opcional)" aria-label="Notas" className={campo} />
        {error && <p role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
        <button type="button" onClick={enviar} disabled={enviando}
          className="vk-presion w-full rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 text-white py-3 text-sm font-black flex items-center justify-center gap-2 shadow-lg shadow-rose-500/25 cursor-pointer disabled:opacity-60">
          {enviando ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />} Anotarme en la lista de espera
        </button>
      </div>
    </div>
  );
}
