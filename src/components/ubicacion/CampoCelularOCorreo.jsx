import { Mail, Phone } from 'lucide-react';
import { paisDe, ejemploCelular } from './moneda';

// Primer paso del link de reserva: el cliente escribe su celular o su correo.
// Con números muestra el indicativo fijo del país del negocio; con letras o «@» pasa a modo correo.
// Windows no dibuja banderas emoji (muestra «VE»): ahí va una etiqueta con el código del país.
const sinBanderas = typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent || '');

export default function CampoCelularOCorreo({ valor = '', onChange, pais, soloCelular = false }) {
  const esTexto = !soloCelular && /[@a-z]/i.test(valor);
  const p = paisDe(pais);
  const cambiar = (v) => {
    if (soloCelular) return onChange(v.replace(/[^\d\s]/g, '').slice(0, 14));
    onChange(/[@a-z]/i.test(v) ? v.replace(/\s/g, '').slice(0, 120) : v.replace(/[^\d\s]/g, '').slice(0, 14));
  };
  return (
    <label className="block">
      <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5">
        {esTexto ? <Mail size={13} className="text-blue-600" /> : <Phone size={13} className="text-blue-600" />}
        {soloCelular ? 'Celular' : esTexto ? 'Correo' : 'Celular o correo'}
      </span>
      <div className="flex items-center gap-2 bg-slate-50 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500 focus-within:bg-white rounded-2xl px-3.5 transition-shadow">
        {!esTexto && <span className="vk-aparecer text-base font-bold text-slate-500 shrink-0" title="Indicativo del país de este negocio">{sinBanderas ? <span className="inline-block text-[10px] font-black text-blue-700 bg-blue-50 ring-1 ring-blue-200 rounded-md px-1.5 py-0.5 mr-1 align-middle">{p.iso}</span> : `${p.bandera} `}+{p.indicativo}</span>}
        <input autoFocus={!soloCelular} name="telefono" type={soloCelular ? 'tel' : 'text'} inputMode={soloCelular ? 'numeric' : esTexto ? 'email' : 'text'}
          autoComplete={esTexto ? 'email' : 'tel-national'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          value={valor} onChange={(e) => cambiar(e.target.value)}
          placeholder={soloCelular ? ejemploCelular(pais) : `${ejemploCelular(pais)} o tucorreo@gmail.com`}
          className={`flex-1 min-w-0 bg-transparent py-3.5 font-black text-slate-900 outline-none placeholder:text-slate-300 placeholder:font-bold placeholder:text-sm ${esTexto ? 'text-base' : 'text-lg tracking-wide'}`} />
      </div>
    </label>
  );
}
