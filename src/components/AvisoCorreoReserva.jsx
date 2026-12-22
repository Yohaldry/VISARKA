import React from 'react';
import { MailCheck } from 'lucide-react';

// Aviso en la pantalla de reserva exitosa: la confirmación llegó al correo (y puede caer en SPAM).
export default function AvisoCorreoReserva({ email }) {
  const correo = String(email || '').includes('@') ? String(email).trim() : '';
  return (
    <div className="vk-aparecer relative mt-4 mx-auto max-w-sm rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur px-3.5 py-3 text-left flex items-start gap-2.5" role="status">
      <span className="w-9 h-9 rounded-xl bg-white text-blue-700 flex items-center justify-center shrink-0 shadow"><MailCheck size={18} /></span>
      <p className="text-[12.5px] leading-snug text-white/95">
        {correo ? <>Te enviamos la confirmación de tu cita a <b className="text-white break-all">{correo}</b>.</> : <>Te enviamos la confirmación de tu cita a tu correo.</>}
        {' '}Si no la ves en unos minutos, <b className="text-white">revisa la carpeta de SPAM o correo no deseado</b>. 12 horas antes te escribiremos para que confirmes tu asistencia.
      </p>
    </div>
  );
}
