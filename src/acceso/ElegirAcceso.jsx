import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bike } from 'lucide-react';
import FondoAcceso from './FondoAcceso';
import { ORDEN_ACCESO, TEMAS_ACCESO } from './temasAcceso';
import { LOGO_VISARKA } from '../clientes/cuentaCliente';
import './acceso.css';

// Única puerta de entrada: la persona elige si entra como establecimiento, profesional o cliente.
export default function ElegirAcceso() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [cortina, setCortina] = useState(null);
  const sufijo = params.get('modo') === 'registro' ? '?modo=registro' : '';

  const elegir = (id, e) => {
    if (cortina) return;
    const t = TEMAS_ACCESO[id];
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || r.left + r.width / 2;
    const y = e.clientY || r.top + r.height / 2;
    const lado = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 2.1;
    setCortina({ x, y, lado, fondo: `linear-gradient(135deg, ${t.c1}, ${t.c2})` });
    setTimeout(() => navigate(`/acceso/${id}${sufijo}`), 520);
  };

  return (
    <div className="relative min-h-dvh overflow-x-hidden text-slate-900">
      <FondoAcceso />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-5 pb-10 min-h-dvh flex flex-col">
        <header className="flex items-center justify-between">
          <button type="button" onClick={() => navigate('/')} className="vk-presion inline-flex items-center gap-1.5 rounded-full bg-white/80 backdrop-blur ring-1 ring-slate-200 px-3.5 py-2 text-sm font-bold text-slate-700 shadow-sm cursor-pointer"><ArrowLeft size={16} /> Inicio</button>
          <span className="text-[11px] font-black tracking-[0.3em] text-slate-500">VISARKA</span>
        </header>

        <div className="flex-1 flex flex-col justify-center">
          <div className="text-center ac-entra">
            <div className="relative mx-auto w-20 h-20 sm:w-24 sm:h-24">
              <span className="absolute inset-0 rounded-[1.8rem] bg-gradient-to-br from-blue-500 via-violet-500 to-cyan-400 ac-anillo" />
              <span className="absolute inset-0 rounded-[1.8rem] bg-gradient-to-br from-blue-500 via-violet-500 to-cyan-400 ac-anillo [animation-delay:1.2s]" />
              <span className="relative w-full h-full rounded-[1.8rem] bg-white shadow-xl shadow-blue-500/20 ring-1 ring-white grid place-items-center overflow-hidden">
                <img src={LOGO_VISARKA} alt="VISARKA" className="w-[78%] h-[78%] object-contain" />
              </span>
            </div>
            <p className="mt-5 text-[11px] sm:text-xs font-black tracking-[0.32em] text-blue-600">INICIAR SESIÓN</p>
            <h1 className="mt-2 text-[2rem] leading-[1.05] sm:text-5xl font-black tracking-tight">
              ¿Cómo quieres <span className="bg-gradient-to-r from-blue-600 via-violet-600 to-cyan-500 bg-clip-text text-transparent">entrar</span>?
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-500 max-w-md mx-auto">Elige tu panel. Cada uno tiene su propio acceso y su registro para cuentas nuevas.</p>
          </div>

          <div className="mt-8 sm:mt-12 grid gap-3.5 sm:gap-5 md:grid-cols-3 max-w-md md:max-w-none mx-auto w-full">
            {ORDEN_ACCESO.map((id, n) => <TarjetaPanel key={id} t={TEMAS_ACCESO[id]} indice={n} onElegir={(e) => elegir(id, e)} />)}
          </div>

          <a href="/mensajeria/acceso" className="ac-entra [animation-delay:.6s] mx-auto mt-7 inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur ring-1 ring-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900">
            <Bike size={14} className="text-orange-500" /> ¿Tienda o domiciliario? Entra a Mensajería Express
          </a>
        </div>
      </div>

      {cortina && (
        <span className="ac-cortina" style={{ left: cortina.x, top: cortina.y, width: cortina.lado, height: cortina.lado, background: cortina.fondo }} />
      )}
    </div>
  );
}

function TarjetaPanel({ t, indice, onElegir }) {
  const ref = useRef(null);
  const { Icono } = t;
  const inclinar = (e) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${px * 10}deg) rotateX(${-py * 10}deg) translateY(-4px)`;
    el.style.setProperty('--mx', `${(px + 0.5) * 100}%`);
    el.style.setProperty('--my', `${(py + 0.5) * 100}%`);
  };
  const soltar = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <div className="ac-entra" style={{ animationDelay: `${0.15 + indice * 0.12}s` }}>
      <button
        ref={ref}
        type="button"
        onClick={onElegir}
        onPointerMove={inclinar}
        onPointerLeave={soltar}
        aria-label={`Entrar como ${t.nombre.toLowerCase()}`}
        className="ac-borde group w-full text-left rounded-[1.75rem] bg-white/85 backdrop-blur-xl shadow-[0_18px_40px_-22px_rgba(15,23,42,.45)] transition-[transform,box-shadow] duration-200 ease-out hover:shadow-[0_28px_60px_-24px_rgba(15,23,42,.5)] cursor-pointer outline-none"
        style={{ '--c1': t.c1, '--c2': t.c2 }}
      >
        <span className="absolute inset-0 rounded-[inherit] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{ background: `radial-gradient(320px circle at var(--mx,50%) var(--my,50%), ${t.c1}1f, transparent 60%)` }} />
        <span className="relative flex md:flex-col items-center md:items-start gap-4 p-4 sm:p-5 md:p-6">
          <span className="relative shrink-0">
            <span className="absolute inset-0 rounded-2xl ac-anillo" style={{ background: t.c1, animationDelay: `${indice * 0.5}s` }} />
            <span className="ac-brillo ac-icono relative w-14 h-14 md:w-16 md:h-16 rounded-2xl grid place-items-center text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${t.c1}, ${t.c2})`, boxShadow: `0 14px 30px -12px ${t.c1}`, animationDelay: `${indice * 0.6}s` }}>
              <Icono size={28} strokeWidth={2.2} />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-black tracking-[0.22em]" style={{ color: t.c1 }}>ENTRAR COMO</span>
            <span className="block text-xl md:text-2xl font-black text-slate-900 leading-tight">{t.nombre}</span>
            <span className="block mt-0.5 text-[12.5px] md:text-sm text-slate-500 leading-snug">{t.para}</span>
            <span className="hidden md:flex mt-4 flex-wrap gap-1.5">
              {t.beneficios.slice(0, 3).map(({ texto }) => <span key={texto} className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: `${t.c1}12`, color: t.c2 }}>{texto}</span>)}
            </span>
          </span>
          <span className="shrink-0 md:self-stretch md:mt-1 md:w-full">
            <span className="w-10 h-10 md:w-full md:h-12 rounded-full md:rounded-2xl grid md:flex place-items-center md:items-center md:justify-center md:gap-2 text-white font-extrabold text-sm transition-transform duration-300 group-hover:translate-x-1 md:group-hover:translate-x-0" style={{ background: `linear-gradient(135deg, ${t.c1}, ${t.c2})` }}>
              <span className="hidden md:inline">Continuar</span><ArrowRight size={18} />
            </span>
          </span>
        </span>
      </button>
    </div>
  );
}
