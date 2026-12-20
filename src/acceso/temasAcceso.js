import {
  Store, Scissors, UserRound, CalendarDays, Link2, Users, Wallet, QrCode, MapPin, Home, Star, Clock, BadgeCheck, Sparkles,
} from 'lucide-react';

// Cada panel tiene su propio login y registro, con su color e identidad.
export const TEMAS_ACCESO = {
  establecimiento: {
    id: 'establecimiento',
    rol: 'establecimiento',
    Icono: Store,
    nombre: 'Establecimiento',
    etiqueta: 'Panel de establecimiento',
    para: 'Barberías, peluquerías, spa y centros de estética',
    tituloEntrar: 'Bienvenido a tu negocio',
    tituloRegistro: 'Registra tu establecimiento',
    lema: 'Agenda, equipo y finanzas de tu negocio en un solo lugar.',
    c1: '#7c3aed', c2: '#4f46e5', c3: '#06b6d4',
    claro: '#f5f3ff',
    panel: '/panelestablecimientos',
    beneficios: [
      { Icono: CalendarDays, texto: 'Agenda de todo tu equipo' },
      { Icono: QrCode, texto: 'Link de reservas y código QR' },
      { Icono: Users, texto: 'Profesionales y comisiones' },
      { Icono: Wallet, texto: 'Finanzas, metas e inventario' },
    ],
  },
  profesional: {
    id: 'profesional',
    rol: 'barbero',
    Icono: Scissors,
    nombre: 'Profesional',
    etiqueta: 'Panel de profesional',
    para: 'Barberos, estilistas, manicuristas y más',
    tituloEntrar: 'Hola de nuevo, profesional',
    tituloRegistro: 'Crea tu panel de profesional',
    lema: 'Tu agenda, tus clientes y tu producido siempre al día.',
    c1: '#0ea5e9', c2: '#2563eb', c3: '#22d3ee',
    claro: '#f0f9ff',
    panel: '/panelprofesionales',
    beneficios: [
      { Icono: CalendarDays, texto: 'Tu agenda por día o semana' },
      { Icono: Wallet, texto: 'Finanzas y quincena al día' },
      { Icono: MapPin, texto: 'Servicios a domicilio en tu zona' },
      { Icono: Link2, texto: 'Tu propio link de reservas' },
    ],
  },
  cliente: {
    id: 'cliente',
    rol: 'cliente',
    Icono: UserRound,
    nombre: 'Cliente',
    etiqueta: 'Cuenta de cliente',
    para: 'Agenda en barberías o pide un profesional a domicilio',
    tituloEntrar: 'Qué bueno verte',
    tituloRegistro: 'Crea tu cuenta de cliente',
    lema: 'Reserva tu próximo servicio en segundos.',
    c1: '#10b981', c2: '#0891b2', c3: '#a3e635',
    claro: '#ecfdf5',
    panel: '/cliente',
    beneficios: [
      { Icono: Home, texto: 'Profesionales a domicilio' },
      { Icono: Clock, texto: 'Citas en minutos, sin llamar' },
      { Icono: Star, texto: 'Califica y repite con tus favoritos' },
      { Icono: BadgeCheck, texto: 'Perfiles verificados' },
    ],
  },
};

export const ORDEN_ACCESO = ['establecimiento', 'profesional', 'cliente'];
export const IconoMarca = Sparkles;
