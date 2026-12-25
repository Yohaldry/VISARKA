import React from 'react';
import { PAISES, paisActivo, paisDe, paisDelTelefono, ejemploCelular } from './moneda';

/*
  Celular con indicativo para formularios internos del establecimiento.
  Por defecto es el país del establecimiento (se guarda el número local, como siempre).
  Si eligen otro país, se guarda completo con su indicativo (+58 412…), así WhatsApp
  y las búsquedas lo reconocen.
*/
export default function CampoCelularPais({ valor, onChange, paisBase, className = '', placeholder }) {
  const base = paisDe(paisBase || paisActivo());
  const pais = paisDelTelefono(valor, base.id);
  const crudo = String(valor || '');
  const local = crudo.trim().startsWith('+') || pais.id !== base.id ? crudo.replace(/\D/g, '').slice(pais.indicativo.length) : crudo;
  const emitir = (p, digitos) => {
    const limpio = String(digitos || '').replace(/[^\d\s]/g, '').slice(0, 14);
    onChange(p.id === base.id ? limpio : (limpio ? `+${p.indicativo} ${limpio.replace(/\s/g, '')}` : `+${p.indicativo} `));
  };
  return (
    <div className="flex items-stretch gap-1.5">
      <select value={pais.id} onChange={(e) => emitir(paisDe(e.target.value), local)} aria-label="Indicativo del país"
        className={`${className} w-auto! shrink-0 pr-1 font-bold cursor-pointer`}>
        {PAISES.map((p) => <option key={p.id} value={p.id}>{p.bandera} +{p.indicativo}</option>)}
      </select>
      <input inputMode="tel" value={local} onChange={(e) => emitir(pais, e.target.value)}
        placeholder={placeholder || ejemploCelular(pais.id)} className={`${className} flex-1 min-w-0`} />
    </div>
  );
}
