import React from 'react';
import {
  ArrowLeft, Scissors, Store, Bike, ShoppingBag, UserRound, BadgeCheck, ShieldCheck, Lock,
  CalendarDays, Wallet, Link2, Users, Gift, MapPin, Sparkles, Package, Clock, Briefcase, FileText,
} from 'lucide-react';
import ModalAccesoCliente from './ModalAccesoCliente';
import { LOGO_VISARKA } from './cuentaCliente';

/*
  Pantalla completa de acceso: es el único inicio de sesión de la web.
  Explica, según el botón que tocó la persona (destino / pedir), que primero
  crea su cuenta de cliente y desde ella entra a su panel al instante.
*/

const CONTEXTOS = {
  establecimiento: {
    Icono: Store,
    etiqueta: 'Sistema para barberías',
    titulo: 'Para registrar tu barbería, primero inicia sesión',
    texto: 'Con tu cuenta VISARKA entras de una vez al panel de tu barbería, con la misma cuenta.',
    solicitud: 'Toca «Pasar a establecimiento» y entras a tu panel de inmediato.',
    beneficios: [
      { Icono: CalendarDays, texto: 'Agenda de todo tu equipo en una sola pantalla' },
      { Icono: Link2, texto: 'Link de reservas para que tus clientes agenden solos' },
      { Icono: Users, texto: 'Vincula a tus barberos y lleva tus clientes' },
      { Icono: Wallet, texto: 'Finanzas, inventario y venta en el Marketplace' },
      { Icono: Gift, texto: 'Tu primera membresía te cubre 2 meses' },
    ],
  },
  barbero: {
    Icono: Scissors,
    etiqueta: 'Panel para barberos',
    titulo: 'Para tener tu panel de barbero, primero inicia sesión',
    texto: 'Con tu cuenta VISARKA entras de una vez a tu panel de profesional, con la misma cuenta.',
    solicitud: 'Toca «Pasar a profesional» y entras a tu panel de inmediato.',
    beneficios: [
      { Icono: CalendarDays, texto: 'Tu agenda por día, 3 días o semana' },
      { Icono: Wallet, texto: 'Finanzas y quincena siempre al día' },
      { Icono: MapPin, texto: 'Recibe servicios a domicilio en tu zona' },
      { Icono: Store, texto: 'Vincúlate a una barbería sin perder tus números' },
    ],
  },
  tienda: {
    Icono: ShoppingBag,
    etiqueta: 'Mensajería para tiendas',
    titulo: 'Para enviar pedidos con tu tienda, primero inicia sesión',
    texto: 'Con tu cuenta VISARKA registras tu tienda. Cuando la aprobemos, lanzas pedidos con domiciliarios cerca de ti.',
    solicitud: 'Registra tu tienda con sus datos y su dirección de recogida.',
    beneficios: [
      { Icono: Bike, texto: 'Domiciliarios cerca de tu tienda en minutos' },
      { Icono: MapPin, texto: 'Sigue cada pedido en el mapa' },
      { Icono: ShieldCheck, texto: 'Foto y código de entrega como soporte' },
    ],
  },
  domiciliario: {
    Icono: Bike,
    etiqueta: 'Trabaja como domiciliario',
    titulo: 'Para ser domiciliario, primero inicia sesión',
    texto: 'Con tu cuenta VISARKA envías tu registro de domiciliario. Cuando lo aprobemos, empiezas a recibir pedidos.',
    solicitud: 'Envía tu registro con tu foto, tu documento y tu vehículo.',
    beneficios: [
      { Icono: Package, texto: 'Pedidos de tiendas cerca de ti' },
      { Icono: Wallet, texto: 'Tus ganancias de cada entrega, claras' },
      { Icono: Clock, texto: 'Te conectas cuando quieras' },
    ],
  },
  pedir: {
    Icono: Scissors,
    etiqueta: 'Barbero a domicilio',
    titulo: 'Para pedir tu barbero, primero inicia sesión',
    texto: 'Así sabemos a dónde llegar y puedes seguir tu servicio en tiempo real.',
  },
  vacante: {
    Icono: Briefcase,
    etiqueta: 'Vacantes VISARKA',
    titulo: 'Para postularte a esta vacante, primero inicia sesión',
    texto: 'Con tu cuenta VISARKA te postulas con tu hoja de vida y tus certificados. La barbería la recibe al instante.',
    beneficios: [
      { Icono: FileText, texto: 'Tu hoja de vida con foto, experiencia y certificados' },
      { Icono: Briefcase, texto: 'Postúlate a varias barberías con la misma hoja' },
      { Icono: BadgeCheck, texto: 'Sigue en qué va cada postulación' },
    ],
  },
  cliente: {
    Icono: Sparkles,
    etiqueta: 'Tu cuenta VISARKA',
    titulo: 'Una sola cuenta para todo VISARKA',
    texto: 'Entra para pedir tu barbero a domicilio o agendar. Desde la misma cuenta solicitas tu panel de barbero, de barbería, de tienda o de domiciliario.',
  },
};

const CUENTAS = [
  { id: 'cliente', Icono: UserRound, nombre: 'Cliente', texto: 'Pide y agenda', libre: true },
  { id: 'barbero', Icono: Scissors, nombre: 'Profesional', texto: 'Para barberos', libre: true },
  { id: 'establecimiento', Icono: Store, nombre: 'Establecimiento', texto: 'Para barberías', libre: true },
  { id: 'tienda', Icono: ShoppingBag, nombre: 'Tienda', texto: 'Con datos de la tienda' },
  { id: 'domiciliario', Icono: Bike, nombre: 'Domiciliario', texto: 'Con documento y vehículo' },
];

export default function AccesoCompleto({ modo, onModo, destino, pedir, onVolver, onListo }) {
  const clave = destino || (pedir ? 'pedir' : 'cliente');
  const ctx = CONTEXTOS[clave] || CONTEXTOS.cliente;
  const esRol = !!destino;

  const pasos = destino === 'vacante'
    ? [
        { titulo: 'Crea tu cuenta o inicia sesión', texto: 'Gratis y en un minuto.' },
        { titulo: 'Completa tu hoja de vida', texto: 'Foto, experiencia y tus certificados.' },
        { titulo: 'Envía tu postulación', texto: 'La barbería te contacta por WhatsApp.' },
      ]
    : esRol
    ? [
        { titulo: 'Crea tu cuenta de cliente', texto: 'Gratis y en un minuto. Si ya la tienes, solo inicia sesión.' },
        { titulo: 'Pasa a tu panel', texto: ctx.solicitud },
        { titulo: 'Completa tu perfil', texto: destino === 'barbero' || destino === 'establecimiento' ? 'Agrega tu foto, servicios y horario para salir en VISARKA.' : 'VISARKA revisa tus datos y te activa.' },
      ]
    : [
        { titulo: 'Crea tu cuenta', texto: 'Gratis y en un minuto. Si ya la tienes, solo inicia sesión.' },
        { titulo: 'Agrega tu dirección', texto: 'Para que el barbero llegue a donde estás.' },
        { titulo: 'Pide o agenda', texto: 'Sigue tu servicio en tiempo real desde tu cuenta.' },
      ];

  const pestaña = (id, texto) => (
    <button
      type="button"
      onClick={() => onModo(id)}
      aria-pressed={modo === id}
      className={`flex-1 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer transition ${modo === id ? 'bg-white text-slate-900 shadow' : 'text-slate-500'}`}
    >
      {texto}
    </button>
  );

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Información */}
      <section className="bg-vk-intenso text-white relative overflow-hidden px-5 sm:px-8 lg:px-12 pt-6 pb-10 lg:py-12 lg:min-h-dvh lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-20 bottom-0 w-64 h-64 rounded-full bg-cyan-300/10 pointer-events-none" />

        <div className="relative flex items-center justify-between gap-3">
          <button type="button" onClick={onVolver} className="flex items-center gap-2 cursor-pointer min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white p-1.5 shrink-0"><img src={LOGO_VISARKA} alt="" className="w-full h-full object-contain" /></span>
            <span className="font-black tracking-widest">VISARKA</span>
          </button>
          <button type="button" onClick={onVolver} className="vk-presion flex items-center gap-1.5 text-sm font-bold bg-white/15 rounded-full pl-2.5 pr-3.5 py-2 cursor-pointer shrink-0">
            <ArrowLeft size={16} /> Inicio
          </button>
        </div>

        <div className="relative mt-7 lg:mt-14 max-w-xl">
          <span className="inline-flex items-center gap-1.5 bg-white/15 ring-1 ring-white/25 rounded-full px-3 py-1 text-xs font-extrabold">
            <ctx.Icono size={14} /> {ctx.etiqueta}
          </span>
          <h1 className="text-[1.7rem] sm:text-4xl font-black leading-tight mt-3">{ctx.titulo}</h1>
          <p className="text-sky-100 mt-2.5 text-[15px] leading-relaxed">{ctx.texto}</p>
        </div>

        <ol className="relative mt-6 space-y-2.5 max-w-xl">
          {pasos.map((p, i) => (
            <li key={p.titulo} className="flex gap-3 bg-white/10 ring-1 ring-white/15 rounded-2xl p-3.5">
              <span className="w-8 h-8 rounded-full bg-white text-blue-700 font-black flex items-center justify-center shrink-0">{i + 1}</span>
              <div className="min-w-0">
                <p className="font-extrabold leading-snug">{p.titulo}</p>
                <p className="text-sm text-sky-100 leading-snug mt-0.5">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>

        {ctx.beneficios && (
          <div className="relative mt-6 max-w-xl hidden lg:block">
            <p className="text-xs font-extrabold tracking-widest text-sky-200 uppercase">Lo que obtienes</p>
            <ul className="mt-2.5 grid grid-cols-2 gap-2">
              {ctx.beneficios.map(({ Icono, texto }) => (
                <li key={texto} className="flex items-start gap-2 text-sm leading-snug"><Icono size={16} className="text-cyan-200 shrink-0 mt-0.5" /> {texto}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="relative mt-auto pt-8 text-xs text-sky-200 hidden lg:flex items-center gap-1.5"><Lock size={13} /> Un solo inicio de sesión para todos los paneles de VISARKA.</p>
      </section>

      {/* Formulario */}
      <section className="px-4 sm:px-8 -mt-5 lg:mt-0 pb-10 lg:py-12 relative lg:flex lg:flex-col lg:justify-center lg:min-h-dvh lg:overflow-y-auto">
        <div className="w-full max-w-md mx-auto space-y-3">
          <div className="flex gap-1 bg-slate-200/70 p-1 rounded-2xl" role="group" aria-label="Elige cómo entrar">
            {pestaña('entrar', 'Ya tengo cuenta')}
            {pestaña('registro', 'Crear cuenta')}
          </div>
          <ModalAccesoCliente abierto enLinea modoInicial={modo} onModo={onModo} sinDireccion={esRol} onCerrar={onVolver} onListo={onListo} />

          {ctx.beneficios && (
            <div className="lg:hidden bg-white rounded-3xl ring-1 ring-slate-200/70 p-4">
              <p className="text-xs font-extrabold tracking-widest text-slate-500 uppercase">Lo que obtienes</p>
              <ul className="mt-2.5 space-y-2">
                {ctx.beneficios.map(({ Icono, texto }) => (
                  <li key={texto} className="flex items-start gap-2.5 text-sm text-slate-700 leading-snug"><Icono size={16} className="text-blue-600 shrink-0 mt-0.5" /> {texto}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-4">
            <p className="font-black text-slate-900">Una cuenta, todos los paneles</p>
            <p className="text-sm text-slate-600 mt-0.5">Todos empiezan como cliente. Desde tu cuenta pasas al panel que necesitas con la misma sesión.</p>
            <ul className="mt-3 grid grid-cols-1 gap-2">
              {CUENTAS.map(({ id, Icono, nombre, texto, libre }) => {
                const activo = id === (destino || 'cliente');
                return (
                  <li key={id} className={`flex items-center gap-2.5 rounded-2xl p-2.5 ring-1 ${activo ? 'bg-vk-suave ring-sky-300' : 'bg-slate-50 ring-slate-200'}`}>
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${activo ? 'bg-vk text-white' : 'bg-white text-blue-700 ring-1 ring-slate-200'}`}><Icono size={17} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-slate-900 leading-tight">{nombre}</p>
                      <p className="text-xs text-slate-500 leading-tight">{texto}</p>
                    </div>
                    {libre
                      ? <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5 shrink-0">Inmediato</span>
                      : <BadgeCheck size={16} className="text-slate-400 shrink-0" aria-label="Requiere aprobación" />}
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-slate-500 mt-3 flex items-center gap-1.5"><BadgeCheck size={13} className="text-blue-600 shrink-0" /> Tienda y domiciliario requieren aprobación de VISARKA.</p>
          </div>

          <p className="text-center text-xs text-slate-400 flex items-center justify-center gap-1.5 pt-1"><Lock size={12} /> Tus datos están protegidos.</p>
        </div>
      </section>
    </div>
  );
}
