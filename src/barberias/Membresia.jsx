import React, { useRef, useState } from 'react';
import {
  Crown, Check, Copy, CalendarDays, Sparkles, Lock, Upload, Clock3, ShieldCheck, AlertTriangle, Camera, Loader2, Zap, Receipt,
} from 'lucide-react';
import { Modal, Boton } from './ui';
import {
  PLANES, LLAVE_PAGO, WHATSAPP_SOPORTE, estadoMembresia, useTasaDolar, aPesos, usd, fechaLarga, enviarPago, usePagosBarberia, planPermite,
} from './membresia';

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
  if (estado.activa) return <span className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full ${estado.porVencer ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}><Crown size={12} /> {PLANES[estado.plan].nombre} · {estado.porVencer ? `vence en ${estado.dias} día${estado.dias === 1 ? '' : 's'}` : 'activa'}</span>;
  if (pendiente) return <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-sky-100 text-sky-800"><Clock3 size={12} /> Pago en revisión</span>;
  if (estado.vencida) return <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-rose-100 text-rose-800"><AlertTriangle size={12} /> Membresía vencida</span>;
  return <span className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full ${oscuro ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-700'}`}><Lock size={12} /> Sin membresía</span>;
}

// Franja superior del panel cuando la membresía no está activa (o está por vencer).
export function BannerMembresia({ estado, pendiente, onIr }) {
  if (estado.activa && !estado.porVencer) return null;
  const t = pendiente
    ? ['Tu pago está en revisión', 'Te avisamos aquí apenas VISARKA lo apruebe.', 'bg-gradient-to-r from-sky-600 to-cyan-500', Clock3]
    : estado.vencida
      ? ['Tu operación está en pausa', 'Realiza el pago para continuar con la operación.', 'bg-gradient-to-r from-rose-600 to-orange-500', AlertTriangle]
      : estado.activa
        ? [`Tu membresía vence en ${estado.dias} día${estado.dias === 1 ? '' : 's'}`, 'Renuévala para no pausar tu agenda.', 'bg-gradient-to-r from-amber-500 to-orange-500', Clock3]
        : ['Activa tu membresía', 'Explora todo el panel. Para usarlo, activa tu plan desde USD 10.', 'bg-gradient-to-r from-[#1e3a8a] via-blue-600 to-cyan-500', Crown];
  const [titulo, texto, fondo, Icono] = t;
  return (
    <div className={`vk-aparecer mb-4 rounded-2xl ${fondo} text-white px-4 py-3 flex items-center gap-3 shadow-lg shadow-blue-900/15 relative overflow-hidden`}>
      <span className="absolute -right-6 -top-8 w-28 h-28 rounded-full bg-white/10" />
      <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0"><Icono size={19} /></span>
      <div className="flex-1 min-w-0 relative">
        <p className="font-black leading-tight">{titulo}</p>
        <p className="text-xs text-white/85">{texto}</p>
      </div>
      {!pendiente && <button type="button" data-libre onClick={onIr} className="vk-presion relative shrink-0 bg-white text-slate-900 font-extrabold text-sm px-3.5 py-2 rounded-xl cursor-pointer">{estado.activa ? 'Renovar' : estado.vencida ? 'Pagar' : 'Activar'}</button>}
    </div>
  );
}

// Aparece cuando intentan usar algo que su plan no incluye.
export function ModalBloqueo({ requerido, estado, pendiente, onIr, onCerrar }) {
  const subir = estado.activa && !planPermite(estado.plan, requerido);
  const plan = PLANES[requerido];
  return (
    <Modal titulo={subir ? `Disponible en el plan ${plan.nombre}` : estado.vencida ? 'Tu operación está en pausa' : 'Activa tu membresía'} onCerrar={onCerrar}
      pie={pendiente ? <Boton variante="suave" className="w-full" onClick={onCerrar}>Entendido</Boton> : <Boton className="w-full py-3" onClick={onIr}><Crown size={16} /> {subir ? `Pasar al plan ${plan.nombre}` : 'Ver membresías'}</Boton>}>
      <div className="text-center space-y-3">
        <span className="w-16 h-16 rounded-3xl bg-vk text-white flex items-center justify-center mx-auto shadow-lg shadow-sky-500/30"><Lock size={28} /></span>
        <p className="text-sm text-slate-600">
          {pendiente ? 'Tu pago está en revisión. Apenas VISARKA lo apruebe se activan las funciones de tu plan.'
            : estado.vencida ? 'Tu membresía venció. Realiza el pago para continuar con la operación.'
              : subir ? `Tu plan ${PLANES[estado.plan].nombre} no incluye esta herramienta. Con el plan ${plan.nombre} (${usd(plan.usd)} al mes) se activa todo.`
                : `Puedes recorrer todo el panel, pero para usarlo necesitas una membresía. Desde ${usd(PLANES.agenda.usd)} al mes.`}
        </p>
      </div>
    </Modal>
  );
}

// Aviso al entrar cuando la membresía venció.
export function AlertaVencida({ estado, onIr, onCerrar }) {
  return (
    <div className="vk-capa fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div role="alertdialog" aria-modal="true" aria-label="Realiza el pago para continuar" className="vk-aparecer w-full max-w-sm bg-white rounded-[1.75rem] overflow-hidden shadow-2xl">
        <div className="bg-gradient-to-br from-rose-600 to-orange-500 text-white p-6 text-center">
          <span className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mx-auto"><AlertTriangle size={26} /></span>
          <p className="text-xl font-black mt-3">Realiza el pago para continuar con la operación</p>
        </div>
        <div className="p-5 space-y-3 text-center">
          <p className="text-sm text-slate-600">Tu membresía {PLANES[estado.planGuardado]?.nombre} venció el <b>{fechaLarga(estado.vence)}</b>. Tu panel y tu enlace de reservas quedaron en pausa hasta que VISARKA apruebe tu pago.</p>
          <Boton className="w-full py-3" onClick={onIr}><Crown size={16} /> Pagar membresía</Boton>
          <button type="button" onClick={onCerrar} className="text-sm font-bold text-slate-500 cursor-pointer">Ahora no</button>
        </div>
      </div>
    </div>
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

function ModalPago({ uid, establecimiento, plan, onCerrar, onAviso }) {
  const p = PLANES[plan];
  const { tasa, fecha, error } = useTasaDolar();
  const [copiado, setCopiado] = useState(false);
  const [foto, setFoto] = useState('');
  const [paso, setPaso] = useState('pagar');
  const [enviando, setEnviando] = useState(false);
  const [err, setErr] = useState('');
  const archivo = useRef(null);
  const valorCop = aPesos(p.usd, tasa);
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
      await enviarPago({ uid, nombre: establecimiento.nombre, plan, tasa, foto });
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
              <p className="text-2xl font-black text-slate-900 tabular-nums">{usd(p.usd)}</p>
            </div>
            <div className="rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-3.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">En pesos (COP)</p>
              <p className="text-2xl font-black text-slate-900 tabular-nums">{valorCop ? pesos(valorCop) : error ? '—' : <Loader2 size={20} className="animate-spin mt-1" />}</p>
            </div>
          </div>
          <p className="text-xs text-slate-500 text-center">{tasa ? `Tasa del día ${new Date(`${fecha}T12:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}: US$1 = ${pesos(tasa)} COP` : error ? 'No pudimos consultar la tasa de hoy. Paga el equivalente en pesos de la tasa del día o escríbenos.' : 'Consultando la tasa del día…'}</p>
          <ul className="space-y-1.5 text-sm text-slate-600">
            {['Haz la transferencia a la llave por el valor en pesos.', 'Toma una captura del comprobante.', 'Toca «Enviar evidencia de pago» y súbela.'].map((x, i) => (
              <li key={x} className="flex gap-2.5"><span className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-xs font-black flex items-center justify-center shrink-0">{i + 1}</span>{x}</li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-600" /> {establecimiento.membresiaPagos ? 'Cada pago activa 1 mes más.' : 'Tu primer pago activa 2 meses.'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Sube la captura del depósito de <b>{valorCop ? pesos(valorCop) : usd(p.usd)}</b> a la llave <b>{LLAVE_PAGO}</b>.</p>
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
export default function VistaMembresia({ uid, establecimiento, onAviso }) {
  const estado = estadoMembresia(establecimiento);
  const pagos = usePagosBarberia(uid);
  const pendiente = pagos.find((p) => p.estado === 'pendiente');
  const [comprar, setComprar] = useState(null);
  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[2rem] bg-[#0a1124] text-white p-6 sm:p-8">
        <span className="absolute -right-20 -top-24 w-80 h-80 rounded-full bg-gradient-to-br from-blue-600/50 to-cyan-400/30 blur-3xl" />
        <span className="absolute left-1/3 -bottom-24 w-72 h-72 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
          <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-900 flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0"><Crown size={26} /></span>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">Membresía VISARKA</p>
            <h1 className="text-2xl sm:text-3xl font-black mt-0.5">
              {estado.activa ? `Plan ${PLANES[estado.plan].nombre} activo` : estado.vencida ? 'Tu membresía venció' : 'Activa todo tu panel'}
            </h1>
            <p className="text-sm text-white/70 mt-1">
              {estado.activa ? `Vigente hasta el ${fechaLarga(estado.vence)} (${estado.dias} día${estado.dias === 1 ? '' : 's'}).`
                : estado.vencida ? `Venció el ${fechaLarga(estado.vence)}. Realiza el pago para continuar con la operación.`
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

      <div className="grid md:grid-cols-2 gap-4 max-w-4xl">
        <TarjetaPlan plan="agenda" actual={estado.plan} onComprar={(plan) => setComprar({ plan, enRevision: Boolean(pendiente) })} />
        <TarjetaPlan plan="total" actual={estado.plan} destacado onComprar={(plan) => setComprar({ plan, enRevision: Boolean(pendiente) })} />
      </div>
      <p className="text-xs text-slate-500 flex items-center gap-1.5"><Sparkles size={14} className="text-amber-500" /> Clientes nuevos: el primer pago cubre 2 meses. Después, cada pago cubre 1 mes. Si no se renueva a tiempo, el panel y el enlace de reservas quedan en pausa.</p>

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
        : <ModalPago uid={uid} establecimiento={establecimiento} plan={comprar.plan} onCerrar={() => setComprar(null)} onAviso={onAviso} />)}
    </div>
  );
}

