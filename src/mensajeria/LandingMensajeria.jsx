import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Radar, Route, BellRing, PackageCheck, MapPinned, Timer, Store, Bike, LayoutDashboard, CheckCircle2 } from 'lucide-react';
import { LogoMx } from './ui';
import BannersMx from './BannersMx';

const PASOS = [
  { Icono: Store, t: 'La tienda crea el envío', d: 'Datos del cliente, dirección y tamaño del paquete. La tarifa se calcula al instante.' },
  { Icono: ShieldCheck, t: 'VISARKA lo aprueba', d: 'Nuestro centro de control revisa cada pedido antes de despacharlo.' },
  { Icono: Radar, t: 'Buscamos al más cercano', d: 'El pedido suena en los domiciliarios cerca de la tienda y el radio crece hasta que alguien acepta.' },
  { Icono: PackageCheck, t: 'Entrega con código', d: 'El cliente recibe con un código de 4 dígitos o foto de entrega. Todo queda registrado.' },
];
const VENTAJAS = [
  { Icono: Route, t: 'Rutas agrupadas', d: 'Hasta 3 pedidos pequeños o medianos de la misma zona en una sola ruta.' },
  { Icono: BellRing, t: 'Alertas sonoras', d: 'Los domiciliarios no se pierden un pedido: la alarma suena hasta que responden.' },
  { Icono: MapPinned, t: 'Seguimiento en vivo', d: 'Link de seguimiento para compartir con el cliente final por WhatsApp.' },
  { Icono: Timer, t: 'Tiempos medidos', d: 'Cada paso queda con hora: aprobado, aceptado, recogido y entregado.' },
];

export default function LandingMensajeria() {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="absolute top-0 inset-x-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          <Link to="/mensajeria" aria-label="Inicio de Mensajería Express"><span className="sm:hidden"><LogoMx claro compacto /></span><span className="hidden sm:block"><LogoMx claro /></span></Link>
          <div className="flex items-center gap-2">
            <Link to="/" className="hidden sm:inline text-sm font-bold text-white/70 hover:text-white px-3 py-2">VISARKA Barbería</Link>
            <Link to="/cliente?acceso=entrar&destino=tienda" className="vk-presion bg-white text-slate-950 text-sm font-extrabold px-3.5 sm:px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"><Store size={15} /> Tiendas</Link>
            <Link to="/cliente?acceso=entrar&destino=domiciliario" className="vk-presion bg-amber-400 text-slate-950 text-sm font-extrabold px-3.5 sm:px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"><Bike size={15} /> Domiciliarios</Link>
          </div>
        </div>
      </header>

      {/* Portada */}
      <section className="bg-mx-noche text-white relative overflow-hidden">
        <div className="absolute inset-0 mx-rejilla pointer-events-none [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-16 sm:pt-36 sm:pb-24 grid lg:grid-cols-[1.15fr_1fr] gap-10 items-center">
          <div className="mx-entrar">
            <span className="inline-flex items-center gap-2 bg-white/10 ring-1 ring-white/15 px-3 py-1.5 rounded-full text-xs font-bold text-white/85">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" /> Operando en Bogotá y Soacha · pronto en todo Colombia
            </span>
            <h1 className="text-[2.35rem] leading-[1.05] sm:text-6xl font-black tracking-tight mt-5">
              Envíos el mismo día, <span className="text-mx">sin complicaciones.</span>
            </h1>
            <p className="text-white/70 text-base sm:text-lg mt-4 max-w-xl">
              La red de mensajería de VISARKA conecta tiendas y emprendimientos con domiciliarios verificados, con despacho inteligente y seguimiento en vivo.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link to="/cliente?acceso=registro&destino=tienda" className="vk-presion inline-flex items-center gap-2 bg-mx text-white font-extrabold px-5 py-3.5 rounded-2xl shadow-xl shadow-orange-600/30">Quiero enviar pedidos <ArrowRight size={18} /></Link>
              <Link to="/cliente?acceso=registro&destino=domiciliario" className="vk-presion inline-flex items-center gap-2 bg-white/10 ring-1 ring-white/20 text-white font-extrabold px-5 py-3.5 rounded-2xl hover:bg-white/15">Quiero ser domiciliario</Link>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-8 text-sm text-white/65">
              {['Domiciliarios verificados', 'Tarifa clara antes de enviar', 'Pago contraentrega'].map((t) => (
                <span key={t} className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-orange-400" /> {t}</span>
              ))}
            </div>
          </div>

          {/* Ilustración: ruta animada tienda → moto → cliente */}
          <div className="relative mx-entrar" style={{ animationDelay: '120ms' }}>
            <div className="relative rounded-[2rem] bg-white/[0.04] ring-1 ring-white/10 p-5 backdrop-blur-sm">
              <svg viewBox="0 0 400 300" className="w-full h-auto" fill="none" aria-hidden="true">
                <path d="M40 250 C 120 250, 90 120, 190 140 S 300 60, 360 50" stroke="white" strokeOpacity=".12" strokeWidth="18" strokeLinecap="round" />
                <path className="mx-ruta" d="M40 250 C 120 250, 90 120, 190 140 S 300 60, 360 50" stroke="url(#gR)" strokeWidth="4" strokeLinecap="round" />
                <circle cx="40" cy="250" r="16" fill="#0a1024" stroke="#ff8a00" strokeWidth="3" />
                <path d="M33 246h14v10H33zM36 246v-3a4 4 0 018 0v3" stroke="#ff8a00" strokeWidth="2" />
                <circle cx="360" cy="50" r="16" fill="#e11d74" />
                <path d="M360 42c-4 0-7 3-7 7 0 5 7 11 7 11s7-6 7-11c0-4-3-7-7-7z" fill="white" />
                <g>
                  <circle r="13" fill="#ff4d2e" stroke="white" strokeWidth="3">
                    <animateMotion dur="5s" repeatCount="indefinite" path="M40 250 C 120 250, 90 120, 190 140 S 300 60, 360 50" />
                  </circle>
                </g>
                <defs><linearGradient id="gR" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#ff8a00" /><stop offset=".55" stopColor="#ff4d2e" /><stop offset="1" stopColor="#e11d74" /></linearGradient></defs>
              </svg>
              <div className="absolute left-4 top-4 bg-white text-slate-900 rounded-2xl px-3 py-2 shadow-2xl mx-flotar">
                <p className="text-[10px] font-bold text-slate-500">Pedido MX4K2Q</p>
                <p className="text-sm font-black flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" /> En camino · 12 min</p>
              </div>
              <div className="absolute right-4 bottom-4 bg-slate-950 ring-1 ring-white/10 rounded-2xl px-3 py-2 shadow-2xl mx-flotar" style={{ animationDelay: '1.2s' }}>
                <p className="text-[10px] font-bold text-white/50">Ruta agrupada</p>
                <p className="text-sm font-black text-white">3 entregas · Chapinero</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-14 sm:space-y-20">
        <section className="-mt-24 sm:-mt-32 relative">
          <BannersMx />
        </section>

        <section>
          <p className="text-xs font-black tracking-[0.2em] uppercase text-orange-600">Cómo funciona</p>
          <h2 className="text-2xl sm:text-4xl font-black mt-2 tracking-tight">Del mostrador a la puerta del cliente</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
            {PASOS.map(({ Icono, t, d }, i) => (
              <div key={t} className="bg-white rounded-3xl ring-1 ring-slate-200/80 p-5 shadow-sm mx-entrar" style={{ animationDelay: `${i * 70}ms` }}>
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-mx text-white flex items-center justify-center shadow-lg shadow-orange-600/20"><Icono size={20} /></span>
                  <span className="text-3xl font-black text-slate-200">0{i + 1}</span>
                </div>
                <p className="font-black mt-4">{t}</p>
                <p className="text-sm text-slate-500 mt-1">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid lg:grid-cols-[1fr_1.1fr] gap-6 items-center">
          <div>
            <p className="text-xs font-black tracking-[0.2em] uppercase text-orange-600">Despacho inteligente</p>
            <h2 className="text-2xl sm:text-4xl font-black mt-2 tracking-tight">Pensado para mover cientos de pedidos al día</h2>
            <p className="text-slate-500 mt-3">Un centro de control recibe los pedidos de todas las tiendas, los aprueba y los reparte entre los domiciliarios más cercanos, agrupando los que van a la misma zona.</p>
            <Link to="/mensajeria/acceso" className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-900 mt-5 hover:text-orange-600"><LayoutDashboard size={16} /> Acceso al panel VISARKA</Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {VENTAJAS.map(({ Icono, t, d }) => (
              <div key={t} className="bg-white rounded-3xl ring-1 ring-slate-200/80 p-4 sm:p-5">
                <span className="w-10 h-10 rounded-xl bg-mx-suave text-orange-600 flex items-center justify-center"><Icono size={19} /></span>
                <p className="font-black mt-3 text-sm sm:text-base">{t}</p>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] bg-mx-noche text-white p-6 sm:p-10 relative overflow-hidden">
          <div className="absolute inset-0 mx-rejilla opacity-50 pointer-events-none" />
          <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black">Empieza hoy, sin contratos.</h2>
              <p className="text-white/65 mt-1.5">Regístrate, sube tus documentos y nuestro equipo habilita tu cuenta.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/cliente?acceso=registro&destino=tienda" className="vk-presion inline-flex items-center gap-2 bg-mx font-extrabold px-5 py-3 rounded-xl"><Store size={17} /> Soy tienda</Link>
              <Link to="/cliente?acceso=registro&destino=domiciliario" className="vk-presion inline-flex items-center gap-2 bg-white text-slate-950 font-extrabold px-5 py-3 rounded-xl"><Bike size={17} /> Soy domiciliario</Link>
            </div>
          </div>
        </section>
      </div>

      <footer className="border-t border-slate-200 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <LogoMx />
          <p>© {new Date().getFullYear()} VISARKA · Mensajería Express</p>
        </div>
      </footer>
    </div>
  );
}
