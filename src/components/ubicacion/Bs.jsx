import React from 'react';
import { fmtBs, tasaBsFija } from './moneda';

// Monto en bolívares según la tasa del día del establecimiento (solo si la fijó).
export default function Bs({ n, className = '' }) {
  const t = tasaBsFija();
  if (!t || !n) return null;
  return <span className={`block text-[11px] font-bold tabular-nums ${className}`}>{fmtBs(n, t)}</span>;
}
