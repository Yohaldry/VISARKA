import React from 'react';
import { User, Phone, Mail, MapPin, Building2, Landmark, Car } from 'lucide-react';
import { camposFaltantes, correoValido } from './cuentaCliente';

const Campo = ({ icono: Icono, etiqueta, error, children }) => (
  <label className="block">
    <span className="text-xs font-bold text-slate-600 mb-1 flex items-center gap-1.5">
      <Icono size={13} className="text-blue-600" /> {etiqueta}
    </span>
    {children}
    {error && <span className="text-[11px] text-rose-600 font-semibold mt-0.5 block">Falta este dato</span>}
  </label>
);

export const claseInput =
  'w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 focus:bg-white rounded-2xl px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400';

// Formulario con todos los datos que necesita un profesional para llegar al domicilio.
export default function FormularioDatosCliente({ valores, onCambiar, mostrarErrores = false, conEmail = true, emailBloqueado = false, conNombre = true, conTelefono = true, emailObligatorio = false, conDireccion = true }) {
  const faltan = new Set(camposFaltantes(valores).map((c) => c.id));
  if (emailObligatorio && !correoValido(valores.email)) faltan.add('email');
  const err = (id) => mostrarErrores && faltan.has(id);
  const set = (id) => (e) => onCambiar({ ...valores, [id]: e.target.value });
  const ring = (id) => (err(id) ? ' ring-rose-300 bg-rose-50/50' : '');

  return (
    <div className="space-y-3">
      {conNombre && <div className="grid grid-cols-2 gap-2.5">
        <Campo icono={User} etiqueta="Nombre" error={err('nombre')}>
          <input name="nombre" autoComplete="given-name" value={valores.nombre} onChange={set('nombre')} placeholder="Ej: Laura" className={claseInput + ring('nombre')} />
        </Campo>
        <Campo icono={User} etiqueta="Apellido" error={err('apellido')}>
          <input name="apellido" autoComplete="family-name" value={valores.apellido} onChange={set('apellido')} placeholder="Ej: Gómez" className={claseInput + ring('apellido')} />
        </Campo>
      </div>}
      {(conTelefono || conEmail) && <div className={`grid gap-2.5 ${conEmail && conTelefono ? 'sm:grid-cols-2' : ''}`}>
        {conTelefono && <Campo icono={Phone} etiqueta="Celular" error={err('telefono')}>
          <input name="telefono" type="tel" inputMode="tel" autoComplete="tel" value={valores.telefono} onChange={set('telefono')} placeholder="300 000 0000" className={claseInput + ring('telefono')} />
        </Campo>}
        {conEmail && (
          <Campo icono={Mail} etiqueta="Correo" error={err('email')}>
            <input name="email" type="email" autoComplete="email" value={valores.email} onChange={set('email')} disabled={emailBloqueado} placeholder="tucorreo@ejemplo.com" className={claseInput + ring('email') + (emailBloqueado ? ' opacity-60' : '')} />
          </Campo>
        )}
      </div>}
      {conDireccion && <>
      <Campo icono={MapPin} etiqueta="Dirección" error={err('direccion')}>
        <input name="direccion" autoComplete="street-address" value={valores.direccion} onChange={set('direccion')} placeholder="Ej: Calle 123 # 45-67" className={claseInput + ring('direccion')} />
      </Campo>
      <div className="grid grid-cols-2 gap-2.5">
        <Campo icono={MapPin} etiqueta="Barrio o localidad" error={err('zona')}>
          <input name="zona" value={valores.zona} onChange={set('zona')} placeholder="Ej: Chapinero" className={claseInput + ring('zona')} />
        </Campo>
        <Campo icono={Building2} etiqueta="Torre / apto / casa" error={err('torreApto')}>
          <input name="torreApto" value={valores.torreApto} onChange={set('torreApto')} placeholder="Ej: Torre 2 apto 501" className={claseInput + ring('torreApto')} />
        </Campo>
      </div>
      <Campo icono={Landmark} etiqueta="Punto de referencia" error={err('referencia')}>
        <input name="referencia" value={valores.referencia} onChange={set('referencia')} placeholder="Ej: Frente al parque, portería blanca" className={claseInput + ring('referencia')} />
      </Campo>
      <div>
        <span className="text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1.5">
          <Car size={13} className="text-blue-600" /> ¿Hay parqueadero para el profesional?
        </span>
        <div className="grid grid-cols-2 gap-2">
          {[['si', 'Sí, hay'], ['no', 'No hay']].map(([v, t]) => (
            <button
              key={v}
              type="button"
              onClick={() => onCambiar({ ...valores, parqueadero: v })}
              className={`vk-presion py-2.5 rounded-2xl text-sm font-bold cursor-pointer ${
                valores.parqueadero === v ? 'bg-vk text-white shadow-md shadow-sky-500/25' : `bg-slate-50 text-slate-700 ring-1 ${err('parqueadero') ? 'ring-rose-300' : 'ring-slate-200'}`
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        {err('parqueadero') && <span className="text-[11px] text-rose-600 font-semibold mt-0.5 block">Elige una opción</span>}
      </div>
      </>}
    </div>
  );
}
