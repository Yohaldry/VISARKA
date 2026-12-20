import React, { useRef, useState } from 'react';
import {
  Crown, Check, Copy, CalendarDays, Sparkles, Lock, Upload, Clock3, ShieldCheck, AlertTriangle, Camera, Loader2, Zap, Receipt, Gift, Share2, Users, X,
} from 'lucide-react';
import { Modal, Boton } from './ui';
import PostulacionPrelanzamiento from '../components/PostulacionPrelanzamiento';
import {
  PLANES, LLAVE_PAGO, WHATSAPP_SOPORTE, estadoMembresia, useTasaDolar, aPesos, usd, fechaLarga, enviarPago, usePagosBarberia,
  LIMITES_GRATIS, DIAS_PRUEBA, useReferidos, enlaceReferido,
} from './membresia';

const L = LIMITES_GRATIS;
export const INCLUYE_GRATIS = [`${L.citasDia} citas al día`, `${L.barberos} barberos`, `${L.servicios} servicios`, 'Enlace de reservas', `Tus últimos ${L.clientes} clientes`];

// Cuenta regresiva corta: «1 d 5 h», «3 h 20 min».
export function falta(hasta, ahora = Date.now()) {
  const m = Math.max(0, Math.floor((hasta.getTime() - ahora) / 6e4));
  const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`;
}

const pesos = (n) => (n ? `$${Math.round(n).toLocaleString('es-CO')}` : '—');

// Reduce la captura del pago para guardarla en Firestore (menos de ~700 KB).
function comprimir(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let lado = 1400;
      let calidad = 0.78;
      for (let i = 0; i < 6; i += 1) {
        const k = Math.min(1, lado / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const dato = c.toDataURL('image/jpeg', calidad);
        if (dato.length < 700000) { ok(dato); return; }
        lado *= 0.8; calidad -= 0.08;
      }
      mal(new Error('grande'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('imagen')); };
    img.src = url;
  });
}

export function ChipMembresia({ estado, pendiente, oscuro = false }) {
  if (estado.enPrueba) return <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-violet-100 text-violet-800"><Sparkles size={12} /> Prueba Total · {estado.diasPrueba} día{estado.diasPrueba === 1 ? '' : 's'}</span>;
  if (estado.activa) return <span className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full ${estado.porVencer ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}><Crown size={12} /> {PLANES[estado.plan].nombre} · {estado.porVencer ? `vence en ${estado.dias} día${estado.dias === 1 ? '' : 's'}` : 'activa'}</span>;
  if (pendiente) return <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-sky-100 text-sky-800"><Clock3 size={12} /> Pago en revisión</span>;
  if (estado.vencida) return <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-rose-100 text-rose-800"><AlertTriangle size={12} /> Vencida · plan Gratis</span>;
  return <span className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full ${oscuro ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-700'}`}><Lock size={12} /> Plan Gratis</span>;
}

// Franja superior del panel: plan Gratis (con contador de citas), prueba o membresía por vencer.
export function BannerMembresia({ estado, pendiente, onIr, citasHoy = 0, perdidas = 0 }) {
  if (estado.activa && !estado.porVencer) return null;
  let titulo; let texto; let fondo; let Icono; let boton = 'Mejorar';
  if (pendiente) {
    [titulo, texto, fondo, Icono] = ['Tu pago está en revisión', 'Te avisamos aquí apenas VISARKA lo apruebe.', 'bg-gradient-to-r from-sky-600 to-cyan-500', Clock3];
  } else if (estado.enPrueba) {
    [titulo, texto, fondo, Icono] = [`Prueba del plan Total · te quedan ${estado.diasPrueba} día${estado.diasPrueba === 1 ? '' : 's'}`, 'Paga durante la prueba y tu primer pago cubre 3 meses.', 'bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600', Sparkles];
    boton = 'Activar';
  } else if (estado.activa) {
    [titulo, texto, fondo, Icono] = [`Tu membresía vence en ${estado.dias} día${estado.dias === 1 ? '' : 's'}`, 'Renuévala para no volver al plan Gratis.', 'bg-gradient-to-r from-amber-500 to-orange-500', Clock3];
    boton = 'Renovar';
  } else {
    titulo = `Plan Gratis · ${citasHoy} de ${L.citasDia} citas hoy`;
    texto = perdidas > 0
      ? `Esta semana dejaste de agendar ${perdidas} cita${perdidas === 1 ? '' : 's'} por el límite.`
      : estado.oferta ? `Activa en las próximas ${falta(estado.ofertaHasta)} y te damos 1 mes extra.` : 'Con el plan Agenda tienes citas, barberos y servicios ilimitados.';
    [fondo, Icono] = [perdidas > 0 || citasHoy >= L.citasDia ? 'bg-gradient-to-r from-rose-600 to-orange-500' : 'bg-gradient-to-r from-[#1e3a8a] via-blue-600 to-cyan-500', Crown];
  }
  const lleno = !pendiente && estado.gratis ? Math.min(100, (citasHoy / L.citasDia) * 100) : 0;
  return (
    <div className={`vk-aparecer mb-4 rounded-2xl ${fondo} text-white px-4 py-3 shadow-lg shadow-blue-900/15 relative overflow-hidden`}>
      <span className="absolute -right-6 -top-8 w-28 h-28 rounded-full bg-white/10" />
      <div className="flex items-center gap-3 relative">
        <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0"><Icono size={19} /></span>
        <div className="flex-1 min-w-0">
          <p className="font-black leading-tight">{titulo}</p>
          <p className="text-xs text-white/85">{texto}</p>
        </div>
        {!pendiente && <button type="button" data-libre onClick={onIr} className="vk-presion relative shrink-0 bg-white text-slate-900 font-extrabold text-sm px-3.5 py-2 rounded-xl cursor-pointer">{boton}</button>}
      </div>
      {estado.gratis && !pendiente && (
        <div className="relative mt-2.5 h-1.5 rounded-full bg-white/20 overflow-hidden" role="progressbar" aria-label="Citas de hoy" aria-valuemin={0} aria-valuemax={L.citasDia} aria-valuenow={citasHoy}>
          <div className="h-full rounded-full bg-white transition-all" style={{ width: `${lleno}%` }} />
        </div>
      )}
    </div>
  );
}

// Ventana cuando llegan a un límite del plan Gratis.
export function ModalLimite({ texto, estado, onIr, onCerrar }) {
  return (
    <Modal titulo="Llegaste al límite del plan Gratis" onCerrar={onCerrar}
      pie={<Boton className="w-full py-3" onClick={onIr}><Crown size={16} /> Ver planes</Boton>}>
      <div className="text-center space-y-3">
        <span className="w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-900 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30"><Crown size={28} /></span>
        <p className="text-sm text-slate-700">{texto}</p>
        {estado?.oferta && <p className="text-xs font-bold text-violet-700 bg-violet-50 ring-1 ring-violet-200 rounded-xl px-3 py-2">🎁 Activa en {falta(estado.ofertaHasta)} y tu primer pago cubre 3 meses.</p>}
      </div>
    </Modal>
  );
}

// Aparece cuando intentan usar algo que su plan no incluye.
export function ModalBloqueo({ requerido, estado, pendiente, onIr, onCerrar }) {
  const plan = PLANES[requerido] || PLANES.total;
  const actual = estado.activa ? PLANES[estado.plan].nombre : 'Gratis';
  return (
    <Modal titulo={`Disponible en el plan ${plan.nombre}`} onCerrar={onCerrar}
      pie={pendiente ? <Boton variante="suave" className="w-full" onClick={onCerrar}>Entendido</Boton> : <Boton className="w-full py-3" onClick={onIr}><Crown size={16} /> Pasar al plan {plan.nombre}</Boton>}>
      <div className="text-center space-y-3">
        <span className="w-16 h-16 rounded-3xl bg-vk text-white flex items-center justify-center mx-auto shadow-lg shadow-sky-500/30"><Lock size={28} /></span>
        <p className="text-sm text-slate-600">
          {pendiente ? 'Tu pago está en revisión. Apenas VISARKA lo apruebe se activan las funciones de tu plan.'
            : `Tu plan ${actual} no incluye esta herramienta. Con el plan ${plan.nombre} (${usd(plan.usd)} al mes) se activa todo.`}
        </p>
        {estado.oferta && !pendiente && <p className="text-xs font-bold text-violet-700 bg-violet-50 ring-1 ring-violet-200 rounded-xl px-3 py-2">🎁 Activa en {falta(estado.ofertaHasta)} y tu primer pago cubre 3 meses.</p>}
      </div>
    </Modal>
  );
}

// Contenido de una sección bloqueada: se ve difuminado con la invitación a mejorar el plan.
export function SeccionBloqueada({ requerido, onIr, children }) {
  const plan = PLANES[requerido] || PLANES.total;
  return (
    <div className="relative">
      <div aria-hidden="true" className="blur-[5px] opacity-70 pointer-events-none select-none max-h-[75vh] overflow-hidden">{children}</div>
      <div className="absolute inset-x-0 top-10 sm:top-24 flex justify-center px-4">
        <div className="vk-aparecer w-full max-w-sm bg-white/95 backdrop-blur rounded-[1.75rem] shadow-2xl ring-1 ring-slate-200 p-6 text-center">
          <span className="w-14 h-14 rounded-2xl bg-[#0a1124] text-cyan-300 flex items-center justify-center mx-auto"><Lock size={24} /></span>
          <p className="font-black text-slate-900 text-lg mt-3">Desbloquea esta sección</p>
          <p className="text-sm text-slate-600 mt-1">Está incluida en el plan {plan.nombre} · {usd(plan.usd)} al mes.</p>
          <button type="button" data-libre onClick={onIr} className="vk-presion mt-4 w-full bg-vk text-white font-extrabold text-sm py-3 rounded-2xl flex items-center justify-center gap-2 cursor-pointer"><Crown size={16} /> Ver con el plan {plan.nombre}</button>
        </div>
      </div>
    </div>
  );
}

// Aviso al entrar cuando la membresía venció o terminó la prueba: la barbería pasó al plan Gratis.
export function AlertaVencida({ estado, onIr, onCerrar }) {
  const prueba = !estado.vencida;
  return (
    <div className="vk-capa fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div role="alertdialog" aria-modal="true" aria-label={prueba ? 'Terminó tu prueba' : 'Tu membresía venció'} className="vk-aparecer w-full max-w-sm bg-white rounded-[1.75rem] overflow-hidden shadow-2xl">
        <div className={`${prueba ? 'bg-gradient-to-br from-violet-600 to-blue-600' : 'bg-gradient-to-br from-rose-600 to-orange-500'} text-white p-6 text-center`}>
          <span className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mx-auto">{prueba ? <Gift size={26} /> : <AlertTriangle size={26} />}</span>
          <p className="text-xl font-black mt-3">{prueba ? 'Terminó tu prueba del plan Total' : 'Tu membresía venció'}</p>
          <p className="text-sm text-white/85 mt-1">Tu barbería pasó al plan Gratis.</p>
        </div>
        <div className="p-5 space-y-3 text-center">
          <p className="text-sm text-slate-600">Ahora tienes {L.citasDia} citas al día, {L.barberos} barberos y {L.servicios} servicios. Finanzas, inventario y Marketplace quedan con candado.</p>
          {estado.oferta && <p className="text-sm font-black text-violet-700 bg-violet-50 ring-1 ring-violet-200 rounded-2xl px-3 py-2.5">🎁 Activa hoy y te damos 1 mes extra<br /><span className="text-xs font-bold">Quedan {falta(estado.ofertaHasta)}</span></p>}
          <Boton className="w-full py-3" onClick={onIr}><Crown size={16} /> {prueba ? 'Activar mi plan' : 'Renovar membresía'}</Boton>
          <button type="button" onClick={onCerrar} className="text-sm font-bold text-slate-500 cursor-pointer">Seguir con el plan Gratis</button>
        </div>
      </div>
    </div>
  );
}

// Tarjeta de felicitación para quien ya tiene su membresía activa: beneficios y vigencia.
export function Felicitacion({ titulo, subtitulo, beneficios, vence, dias, pendiente, onRenovar, renovarTexto = 'Renovar', onCerrar, claseExtra = '' }) {
  return (
    <section className={`relative overflow-hidden bg-gradient-to-br from-[#0b0a05] via-[#16120a] to-[#0a1124] text-white p-6 sm:p-8 ${claseExtra}`}>
      <span className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-gradient-to-br from-amber-400/40 to-yellow-200/10 blur-3xl" />
      <span className="absolute -left-16 -bottom-24 w-72 h-72 rounded-full bg-blue-600/25 blur-3xl" />
      {['top-6 left-[22%]', 'top-14 right-[30%]', 'top-24 left-[60%]', 'top-4 right-[12%]'].map((c, i) => (
        <Sparkles key={c} size={i % 2 ? 12 : 16} className={`vk-destello absolute ${c} text-amber-300/80`} style={{ animationDelay: `${i * 0.6}s` }} />
      ))}
      {onCerrar && <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"><X size={18} /></button>}
      <span className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 text-slate-900 flex items-center justify-center shadow-lg shadow-amber-500/40"><Crown size={30} strokeWidth={2.4} /></span>
      <p className="relative text-[11px] font-black uppercase tracking-[0.22em] mt-4 bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent">¡Felicidades!</p>
      <h2 className="relative text-2xl sm:text-3xl font-black mt-0.5">{titulo}</h2>
      <p className="relative text-sm text-white/75 mt-1">{subtitulo}</p>
      <ul className="relative mt-5 space-y-2.5">
        {beneficios.map((x) => (
          <li key={x} className="flex items-start gap-2.5 text-sm text-white/90">
            <span className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-200 to-amber-500 text-slate-900 flex items-center justify-center shrink-0 mt-0.5"><Check size={13} strokeWidth={3} /></span>{x}
          </li>
        ))}
      </ul>
      <div className="relative mt-5 rounded-2xl bg-white/[0.07] ring-1 ring-amber-200/25 p-3.5 flex items-center gap-3">
        <CalendarDays size={20} className="text-amber-300 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Vigente hasta</p>
          <p className="font-black">{fechaLarga(vence)} <span className="text-white/60 font-bold">· {dias} día{dias === 1 ? '' : 's'}</span></p>
        </div>
        {onRenovar && (
          <button type="button" data-libre disabled={Boolean(pendiente)} onClick={onRenovar}
            className="vk-presion shrink-0 text-xs font-extrabold px-3.5 py-2 rounded-xl bg-white/10 ring-1 ring-white/20 text-white cursor-pointer disabled:opacity-50">{pendiente ? 'Pago en revisión' : renovarTexto}</button>
        )}
      </div>
      {pendiente && <p className="relative mt-3 text-xs text-white/70 flex items-center gap-1.5"><Clock3 size={14} className="text-amber-300" /> Tu renovación está en revisión.</p>}
    </section>
  );
}

function TarjetaPlan({ plan, actual, destacado, onComprar }) {
  const p = PLANES[plan];
  const { tasa } = useTasaDolar();
  const esActual = actual === plan;
  return (
    <article className={`relative rounded-[1.75rem] p-5 sm:p-6 flex flex-col overflow-hidden ${destacado ? 'bg-[#0a1124] text-white shadow-2xl shadow-blue-900/30 ring-1 ring-white/10' : 'bg-white ring-1 ring-slate-200 shadow-sm'}`}>
      {destacado && <><span className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-gradient-to-br from-blue-600/40 to-cyan-400/30 blur-2xl" /><span className="absolute -left-10 bottom-0 w-40 h-40 rounded-full bg-indigo-500/20 blur-2xl" /></>}
      <div className="relative flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest ${destacado ? 'text-cyan-300' : 'text-blue-700'}`}>{destacado ? <Zap size={14} /> : <CalendarDays size={14} />} Plan {p.nombre}</span>
        {destacado && <span className="text-[10px] font-black bg-gradient-to-r from-amber-300 to-yellow-200 text-slate-900 px-2.5 py-1 rounded-full">RECOMENDADO</span>}
        {esActual && !destacado && <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">TU PLAN</span>}
      </div>
      <p className={`relative text-sm mt-1 ${destacado ? 'text-white/70' : 'text-slate-500'}`}>{p.lema}</p>
      <div className="relative mt-4 flex items-end gap-1.5">
        <span className="text-5xl font-black tracking-tight tabular-nums">{usd(p.usd)}</span>
        <span className={`text-sm font-bold mb-1.5 ${destacado ? 'text-white/60' : 'text-slate-500'}`}>/ mes</span>
      </div>
      <p className={`relative text-xs font-bold mt-1 ${destacado ? 'text-cyan-200' : 'text-slate-500'}`}>{tasa ? `≈ ${pesos(aPesos(p.usd, tasa))} COP hoy` : 'Calculando en pesos…'}</p>
      <ul className="relative mt-5 space-y-2.5 flex-1">
        {p.incluye.map((x) => (
          <li key={x} className="flex items-start gap-2.5 text-sm">
            <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${destacado ? 'bg-cyan-400/20 text-cyan-300' : 'bg-blue-50 text-blue-600'}`}><Check size={13} strokeWidth={3} /></span>
            <span className={destacado ? 'text-white/90' : 'text-slate-700'}>{x}</span>
          </li>
        ))}
      </ul>
      <button type="button" data-libre onClick={() => onComprar(plan)}
        className={`vk-presion relative mt-6 w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer ${destacado ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/30' : 'bg-vk text-white shadow-md shadow-sky-500/25'}`}>
        <Crown size={16} /> {esActual ? 'Renovar membresía' : 'Comprar membresía'}
      </button>
    </article>
  );
}

// Pago a la llave de VISARKA con captura. `enviar(tasa, foto)` guarda el pago.
export function ModalPago({ plan, primero, descuento = 0, enviar: guardarPago, onCerrar, onAviso }) {
  const p = PLANES[plan];
  // Descuento de embajador: solo en el primer pago.
  const dcto = primero ? Number(descuento) || 0 : 0;
  const valorUsd = dcto ? Math.round(p.usd * (100 - dcto)) / 100 : p.usd;
  const { tasa, fecha, error } = useTasaDolar();
  const [copiado, setCopiado] = useState(false);
  const [foto, setFoto] = useState('');
  const [paso, setPaso] = useState('pagar');
  const [enviando, setEnviando] = useState(false);
  const [err, setErr] = useState('');
  const archivo = useRef(null);
  const valorCop = aPesos(valorUsd, tasa);
  const elegir = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    setErr('');
    try { setFoto(await comprimir(f)); } catch { setErr('No pudimos leer esa imagen. Prueba con otra captura.'); }
  };
  const enviar = async () => {
    setEnviando(true); setErr('');
    try {
      await guardarPago(tasa, foto);
      setPaso('enviado');
      onAviso?.('Evidencia enviada: pendiente por aprobación');
    } catch (e) {
      console.error(e);
      setErr('No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.');
    } finally { setEnviando(false); }
  };

  if (paso === 'enviado') {
    return (
      <Modal titulo="Pendiente por aprobación" onCerrar={onCerrar} pie={<Boton className="w-full py-3" onClick={onCerrar}>Listo</Boton>}>
        <div className="text-center space-y-3 py-2">
          <span className="w-16 h-16 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center mx-auto"><Clock3 size={30} /></span>
          <p className="font-black text-slate-900 text-lg">Recibimos tu evidencia de pago</p>
          <p className="text-sm text-slate-600">VISARKA la revisa y activa tu plan {p.nombre}. Verás el cambio aquí mismo, sin cerrar sesión.</p>
        </div>
      </Modal>
    );
  }
  return (
    <Modal titulo={`Membresía ${p.nombre}`} subtitulo="Paga con tu banco y envía la captura" onCerrar={onCerrar}
      pie={paso === 'pagar'
        ? <Boton className="w-full py-3" onClick={() => setPaso('evidencia')}><Upload size={16} /> Enviar evidencia de pago</Boton>
        : <div className="flex gap-2"><Boton variante="suave" onClick={() => setPaso('pagar')}>Atrás</Boton><Boton className="flex-1 py-3" disabled={!foto || enviando} onClick={enviar}>{enviando ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Enviar</Boton></div>}>
      {paso === 'pagar' ? (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#0a1124] text-white p-5 relative overflow-hidden">
            <span className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-2xl" />
            <p className="relative text-[11px] font-black uppercase tracking-widest text-cyan-300">Deposita a esta llave</p>
            <div className="relative mt-2 flex items-center gap-3">
              <p className="flex-1 text-3xl sm:text-4xl font-black tracking-wider">{LLAVE_PAGO}</p>
              <button type="button" aria-label="Copiar llave" onClick={() => navigator.clipboard?.writeText(LLAVE_PAGO).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500); }).catch(() => {})}
                className="vk-presion h-11 px-3.5 rounded-xl bg-white/10 ring-1 ring-white/20 text-sm font-extrabold flex items-center gap-1.5 cursor-pointer">{copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiada' : 'Copiar'}</button>
            </div>
            <p className="relative text-xs text-white/60 mt-1">Llave Bre-B de VISARKA · desde Nequi, Daviplata o tu banco</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-3.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">En dólares</p>
              <p className="text-2xl font-black text-slate-900 tabular-nums">{usd(valorUsd)}</p>
              {dcto > 0 && <p className="text-[11px] font-bold text-slate-400 line-through tabular-nums">{usd(p.usd)}</p>}
            </div>
            <div className="rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-3.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">En pesos (COP)</p>
              <p className="text-2xl font-black text-slate-900 tabular-nums">{valorCop ? pesos(valorCop) : error ? '—' : <Loader2 size={20} className="animate-spin mt-1" />}</p>
            </div>
          </div>
          {dcto > 0 && <p className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 text-emerald-800 text-[13px] font-bold px-3 py-2 text-center">🎁 Código de embajador: {dcto}% de descuento en tu primer pago</p>}
          <p className="text-xs text-slate-500 text-center">{tasa ? `Tasa del día ${new Date(`${fecha}T12:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}: US$1 = ${pesos(tasa)} COP` : error ? 'No pudimos consultar la tasa de hoy. Paga el equivalente en pesos de la tasa del día o escríbenos.' : 'Consultando la tasa del día…'}</p>
          <ul className="space-y-1.5 text-sm text-slate-600">
            {['Haz la transferencia a la llave por el valor en pesos.', 'Toma una captura del comprobante.', 'Toca «Enviar evidencia de pago» y súbela.'].map((x, i) => (
              <li key={x} className="flex gap-2.5"><span className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-xs font-black flex items-center justify-center shrink-0">{i + 1}</span>{x}</li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-600" /> {primero ? 'Tu primer pago activa 2 meses.' : 'Cada pago activa 1 mes más.'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Sube la captura del depósito de <b>{valorCop ? pesos(valorCop) : usd(valorUsd)}</b> a la llave <b>{LLAVE_PAGO}</b>.</p>
          <input ref={archivo} type="file" accept="image/*" className="hidden" onChange={elegir} aria-label="Captura del pago" />
          {foto ? (
            <div className="relative">
              <img src={foto} alt="Captura del pago" className="w-full max-h-80 object-contain rounded-2xl ring-1 ring-slate-200 bg-slate-50" />
              <button type="button" onClick={() => archivo.current?.click()} className="vk-presion absolute bottom-2 right-2 bg-white/95 ring-1 ring-slate-200 text-xs font-extrabold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"><Camera size={14} /> Cambiar</button>
            </div>
          ) : (
            <button type="button" onClick={() => archivo.current?.click()} className="vk-presion w-full rounded-2xl border-2 border-dashed border-sky-300 bg-vk-suave py-10 flex flex-col items-center gap-2 text-blue-700 cursor-pointer">
              <Upload size={26} /><span className="font-extrabold text-sm">Subir captura del depósito</span><span className="text-xs text-slate-500">Foto o captura de pantalla</span>
            </button>
          )}
          {err && <p role="alert" className="text-sm font-bold text-rose-600">{err}</p>}
        </div>
      )}
    </Modal>
  );
}

const ESTADO_PAGO = {
  pendiente: ['Pendiente por aprobación', 'bg-sky-100 text-sky-800'],
  aprobado: ['Aprobado', 'bg-emerald-100 text-emerald-800'],
  rechazado: ['Rechazado', 'bg-rose-100 text-rose-800'],
};

// Sección «Membresía» del panel de la barbería.
export default function VistaMembresia({ uid, duenoUid, establecimiento, onAviso, vinculados = 0, onIrAjustes }) {
  const estado = estadoMembresia(establecimiento);
  const pagos = usePagosBarberia(uid);
  const pendiente = pagos.find((p) => p.estado === 'pendiente');
  const [comprar, setComprar] = useState(null);
  const referidos = useReferidos(uid);
  const [copiado, setCopiado] = useState(false);
  const enlace = enlaceReferido(uid);
  return (
    <div className="space-y-5">
      {(!duenoUid || duenoUid === uid) && <div className="max-w-4xl"><PostulacionPrelanzamiento tipo="barberia" uid={uid} perfil={establecimiento} vinculados={vinculados} onCompletar={onIrAjustes} /></div>}
      {duenoUid && duenoUid !== uid && <p className="max-w-4xl text-sm font-semibold text-blue-900 bg-blue-50 ring-1 ring-blue-200 rounded-2xl px-4 py-3">Membresía de la sucursal <b>{establecimiento?.nombreSucursal || establecimiento?.nombre}</b>. Cada sucursal paga la suya por aparte desde tu misma cuenta.</p>}
      {estado.activa ? (
        <Felicitacion claseExtra="rounded-[2rem] max-w-4xl"
          titulo={`Tu barbería tiene el plan ${PLANES[estado.plan].nombre}`}
          subtitulo="Gozas de los siguientes beneficios:"
          beneficios={estado.plan === 'total' ? [...PLANES.agenda.incluye, ...PLANES.total.incluye.filter((x) => x !== 'Todo lo del plan Agenda')] : PLANES[estado.plan].incluye}
          vence={estado.vence} dias={estado.dias} pendiente={pendiente}
          onRenovar={() => setComprar({ plan: estado.plan, enRevision: Boolean(pendiente) })} renovarTexto="Renovar 1 mes" />
      ) : (
      <section className="relative overflow-hidden rounded-[2rem] bg-[#0a1124] text-white p-6 sm:p-8">
        <span className="absolute -right-20 -top-24 w-80 h-80 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-3xl" />
        <span className="absolute left-1/3 -bottom-24 w-72 h-72 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
          <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-900 flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0"><Crown size={26} /></span>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">Membresía VISARKA</p>
            <h1 className="text-2xl sm:text-3xl font-black mt-0.5">
              {estado.activa ? `Plan ${PLANES[estado.plan].nombre} activo` : estado.enPrueba ? 'Estás probando el plan Total' : 'Estás en el plan Gratis'}
            </h1>
            <p className="text-sm text-white/70 mt-1">
              {estado.activa ? `Vigente hasta el ${fechaLarga(estado.vence)} (${estado.dias} día${estado.dias === 1 ? '' : 's'}).`
                : estado.enPrueba ? `Todo abierto por ${DIAS_PRUEBA} días: te quedan ${estado.diasPrueba}. Al terminar pasas al plan Gratis.`
                  : estado.vencida ? `Tu membresía venció el ${fechaLarga(estado.vence)}. Renueva para recuperar todo.`
                    : 'Elige tu plan, paga a la llave de VISARKA y envía la captura. Tu primer pago incluye 2 meses.'}
            </p>
          </div>
          <ChipMembresia estado={estado} pendiente={pendiente} oscuro />
        </div>
        {pendiente && (
          <div className="relative mt-5 rounded-2xl bg-white/10 ring-1 ring-white/15 p-3.5 flex items-center gap-3">
            <Clock3 size={20} className="text-cyan-300 shrink-0" />
            <p className="text-sm"><b>Pago en revisión</b> · Plan {PLANES[pendiente.plan]?.nombre} · {pendiente.cop ? pesos(pendiente.cop) : usd(pendiente.usd)}. Te avisamos aquí cuando se apruebe.</p>
          </div>
        )}
      </section>
      )}

      {estado.oferta && !pendiente && (
        <div className="max-w-4xl rounded-3xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-white p-4 sm:p-5 flex items-center gap-3 shadow-lg shadow-indigo-900/20">
          <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0"><Gift size={22} /></span>
          <div className="flex-1 min-w-0">
            <p className="font-black">Activa {estado.enPrueba ? 'antes de que termine tu prueba' : 'hoy'} y te damos 1 mes extra</p>
            <p className="text-xs text-white/85">Tu primer pago cubre 3 meses en lugar de 2. Quedan {falta(estado.ofertaHasta)}.</p>
          </div>
        </div>
      )}

      {estado.activa ? (estado.plan === 'agenda' && (
        <div className="max-w-md">
          <p className="text-sm font-black text-slate-900 mb-2">¿Quieres todo? Mejora al plan Total</p>
          <TarjetaPlan plan="total" actual={estado.plan} destacado onComprar={(plan) => setComprar({ plan, enRevision: Boolean(pendiente) })} />
        </div>
      )) : (<>
      <div className="max-w-4xl bg-white rounded-3xl ring-1 ring-slate-200/80 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="font-black text-slate-900 flex items-center gap-2"><Lock size={16} className="text-slate-500" /> Plan Gratis</p>
          {estado.gratis && <span className="text-[10px] font-black bg-slate-900 text-white px-2.5 py-1 rounded-full">TU PLAN</span>}
        </div>
        <p className="text-xs text-slate-500 mt-0.5">Para empezar sin pagar. No vence.</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {INCLUYE_GRATIS.map((x) => <li key={x} className="text-xs font-bold text-slate-700 bg-slate-100 rounded-full px-2.5 py-1">{x}</li>)}
          {['Finanzas', 'Existencia', 'Marketplace'].map((x) => <li key={x} className="text-xs font-bold text-slate-400 bg-slate-50 ring-1 ring-slate-200 rounded-full px-2.5 py-1 flex items-center gap-1"><Lock size={11} /> {x}</li>)}
        </ul>
      </div>

      <div className="grid md:grid-cols-2 gap-4 max-w-4xl">
        <TarjetaPlan plan="agenda" actual={estado.plan} onComprar={(plan) => setComprar({ plan, enRevision: Boolean(pendiente) })} />
        <TarjetaPlan plan="total" actual={estado.plan} destacado onComprar={(plan) => setComprar({ plan, enRevision: Boolean(pendiente) })} />
      </div>
      <p className="text-xs text-slate-500 flex items-center gap-1.5"><Sparkles size={14} className="text-amber-500" /> Clientes nuevos: el primer pago cubre 2 meses (3 si pagas durante la prueba o hasta 48 h después). Después, cada pago cubre 1 mes. Si no se renueva a tiempo, la barbería vuelve al plan Gratis.</p>
      </>)}

      <section className="max-w-4xl rounded-3xl bg-white ring-1 ring-slate-200/80 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><Users size={20} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-black text-slate-900">Invita a otra barbería y gana 1 mes gratis</h2>
            <p className="text-sm text-slate-600">Cuando la barbería que invitaste pague su primera membresía, te sumamos 1 mes.</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <input readOnly value={enlace} aria-label="Tu enlace de invitación" className="flex-1 min-w-0 bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600" />
          <button type="button" data-libre onClick={() => navigator.clipboard?.writeText(enlace).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500); }).catch(() => {})}
            className="vk-presion shrink-0 bg-slate-900 text-white text-xs font-extrabold px-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer">{copiado ? <Check size={14} /> : <Copy size={14} />} {copiado ? 'Copiado' : 'Copiar'}</button>
          <a data-libre href={`https://wa.me/?text=${encodeURIComponent(`Te recomiendo VISARKA para manejar la agenda de tu barbería. Regístrate aquí: ${enlace}`)}`} target="_blank" rel="noreferrer"
            className="vk-presion shrink-0 bg-emerald-500 text-white text-xs font-extrabold px-3.5 rounded-xl flex items-center gap-1.5"><Share2 size={14} /> <span className="hidden sm:inline">WhatsApp</span></a>
        </div>
        <p className="text-xs text-slate-500 mt-2">{referidos.length ? `${referidos.length} barbería${referidos.length === 1 ? '' : 's'} se registr${referidos.length === 1 ? 'ó' : 'aron'} con tu enlace · ${establecimiento.membresiaReferidos || 0} mes${establecimiento.membresiaReferidos === 1 ? '' : 'es'} ganado${establecimiento.membresiaReferidos === 1 ? '' : 's'}` : 'Aún nadie se ha registrado con tu enlace.'}</p>
      </section>

      <section className="bg-white rounded-3xl ring-1 ring-slate-200/80 overflow-hidden max-w-4xl">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2"><Receipt size={16} className="text-blue-600" /><h2 className="font-black text-slate-900">Tus pagos</h2></div>
        {pagos.length ? (
          <ul className="divide-y divide-slate-100">
            {pagos.map((p) => (
              <li key={p.id} className="px-4 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-slate-900">Plan {PLANES[p.plan]?.nombre} · {p.cop ? pesos(p.cop) : usd(p.usd)}</p>
                  <p className="text-[11px] text-slate-500">{p.creadoEn?.toDate ? fechaLarga(p.creadoEn.toDate()) : 'Ahora'}{p.estado === 'aprobado' && p.meses ? ` · ${p.meses} mes${p.meses > 1 ? 'es' : ''}` : ''}{p.estado === 'rechazado' && p.motivo ? ` · ${p.motivo}` : ''}</p>
                </div>
                <span className={`text-[11px] font-black px-2.5 py-1 rounded-full ${ESTADO_PAGO[p.estado]?.[1]}`}>{ESTADO_PAGO[p.estado]?.[0]}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-500 text-center py-8">Aún no has enviado pagos.</p>}
      </section>
      <a href={`https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent(`Hola, tengo una pregunta sobre la membresía de ${establecimiento.nombre || 'mi barbería'}.`)}`} target="_blank" rel="noreferrer" data-libre className="inline-flex text-sm font-bold text-blue-700">¿Dudas con tu pago? Escríbenos por WhatsApp</a>

      {comprar && (comprar.enRevision
        ? <Modal titulo="Ya tienes un pago en revisión" onCerrar={() => setComprar(null)} pie={<Boton className="w-full" onClick={() => setComprar(null)}>Entendido</Boton>}><p className="text-sm text-slate-600">Espera a que VISARKA apruebe tu pago del plan {PLANES[pendiente?.plan]?.nombre || ""}. Si te equivocaste, escríbenos por WhatsApp.</p></Modal>
        : <ModalPago plan={comprar.plan} primero={!establecimiento.membresiaPagos} descuento={establecimiento.embajadorDescuento} enviar={(tasa, foto) => enviarPago({ uid, nombre: establecimiento.nombre, plan: comprar.plan, tasa, foto, descuento: !establecimiento.membresiaPagos ? establecimiento.embajadorDescuento : 0, embajadorId: establecimiento.embajadorId })} onCerrar={() => setComprar(null)} onAviso={onAviso} />)}
    </div>
  );
}

