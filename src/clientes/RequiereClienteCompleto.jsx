import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, AlertTriangle, Loader2 } from 'lucide-react';
import { LOGO_VISARKA, useClienteSesion, perfilCompleto, camposFaltantes, PERFIL_VACIO } from './cuentaCliente';
import ModalAccesoCliente from './ModalAccesoCliente';

/*
  Solo deja pedir profesionales a domicilio a clientes con sesión y con todos sus datos de
  dirección (dirección, torre/apto, referencia, parqueadero...). Si falta algo, lo indica y
  ofrece completarlo ahí mismo.
*/
export default function RequiereClienteCompleto({ children, titulo = 'Pide tu profesional' }) {
  const navigate = useNavigate();
  const { usuario, perfil, cargando } = useClienteSesion();
  const [acceso, setAcceso] = useState(null);

  if (cargando) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50">
        <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (usuario && perfilCompleto(perfil)) return children({ uid: usuario.uid, perfil });

  const faltan = camposFaltantes(perfil || PERFIL_VACIO);

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50 flex flex-col">
      <div className="bg-vk-intenso text-white px-6 pt-8 pb-16 rounded-b-[2.5rem] relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10" />
        <button type="button" onClick={() => navigate('/')} className="relative flex items-center gap-2 cursor-pointer">
          <span className="w-10 h-10 rounded-2xl bg-white p-1.5"><img src={LOGO_VISARKA} alt="" className="w-full h-full object-contain" /></span>
          <span className="font-black tracking-widest">VISARKA</span>
        </button>
        <h1 className="relative text-3xl font-black mt-8 max-w-md">{titulo}</h1>
        <p className="relative text-sky-100 mt-1 max-w-md">
          {usuario ? 'Antes de pedir necesitamos tus datos completos para que el profesional llegue sin problema.' : 'Entra o crea tu cuenta para que el profesional sepa a dónde llegar.'}
        </p>
      </div>

      <div className="max-w-md w-full mx-auto px-5 -mt-8 relative space-y-3">
        {usuario ? (
          <div className="bg-white ring-1 ring-amber-200 rounded-3xl p-5 shadow-xl">
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><AlertTriangle size={20} /></span>
              <div className="min-w-0">
                <p className="font-extrabold text-slate-900">Aún no puedes solicitar</p>
                <p className="text-sm text-slate-600 mt-0.5">Te falta: <b>{faltan.map((c) => c.etiqueta).join(', ')}</b>.</p>
              </div>
            </div>
            <button type="button" onClick={() => setAcceso('completar')} className="vk-presion w-full mt-4 bg-vk text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 cursor-pointer flex items-center justify-center gap-2">
              <MapPin size={17} /> Completar mis datos
            </button>
          </div>
        ) : (
          <div className="bg-white ring-1 ring-slate-200 rounded-3xl p-5 shadow-xl space-y-2.5">
            <button type="button" onClick={() => setAcceso('registro')} className="vk-presion w-full bg-vk text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-sky-500/25 cursor-pointer">Crear mi cuenta</button>
            <button type="button" onClick={() => setAcceso('entrar')} className="vk-presion w-full bg-slate-100 text-slate-900 font-extrabold py-3.5 rounded-2xl cursor-pointer">Ya tengo cuenta</button>
          </div>
        )}
        <button type="button" onClick={() => navigate('/')} className="w-full text-sm font-bold text-slate-500 py-2 cursor-pointer">Volver al inicio</button>
      </div>

      <ModalAccesoCliente abierto={!!acceso} modoInicial={acceso || 'entrar'} perfilActual={perfil} onCerrar={() => setAcceso(null)} onListo={() => setAcceso(null)} />
    </div>
  );
}
