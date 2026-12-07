import React, { useEffect, useState } from 'react';
import AgendarInmediato from './AgendarInmediato';
import CitasAnticipacion from './CitasAnticipacion';
import RequiereClienteCompleto from '../../../clientes/RequiereClienteCompleto';

const obtenerModoInicial = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const qModo = params.get('modo');
    if (qModo === 'anticipacion' || qModo === 'inmediato') return qModo;
    if (window.history.state?.usr?.modo) return window.history.state.usr.modo;
    if (window.history.state?.modo) return window.history.state.modo;
    const saved = window.sessionStorage.getItem('visarka_modo_reserva');
    if (saved === 'anticipacion' || saved === 'inmediato') return saved;
  } catch (_) {}
  return 'inmediato';
};

export default function ProfesionalesActivos() {
  const [modo, setModo] = useState(obtenerModoInicial);

  useEffect(() => {
    const syncModo = () => setModo(obtenerModoInicial());
    window.addEventListener('popstate', syncModo);
    return () => window.removeEventListener('popstate', syncModo);
  }, []);

  // Solo clientes con sesión y con la dirección completa pueden pedir.
  return (
    <RequiereClienteCompleto titulo={modo === 'anticipacion' ? 'Agenda tu cita' : 'Pide tu profesional ya'}>
      {(cliente) => (modo === 'anticipacion' ? <CitasAnticipacion cliente={cliente} /> : <AgendarInmediato cliente={cliente} />)}
    </RequiereClienteCompleto>
  );
}