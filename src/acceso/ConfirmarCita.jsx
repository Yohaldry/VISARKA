import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, CalendarCheck2, CalendarDays, CalendarX2, Clock3, Home, Loader2, MapPin, Scissors, Store } from 'lucide-react';
import FondoAcceso from './FondoAcceso';
import { LOGO_VISARKA } from '../clientes/cuentaCliente';
import './acceso.css';

// Página pública a la que llega el cliente desde el correo de recordatorio (12 horas antes).
// Confirma que asistirá (o avisa que no podrá) sin iniciar sesión: el enlace lleva una firma del servidor.
const GRADIENTE = 'linear-gradient(135deg,#2563eb,#7c3aed 55%,#06b6d4)';
const iniciales = (n) => String(n || 'V').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export default function ConfirmarCita() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const t = params.get('t') || '';
  const pideNo = params.get('r') === 'no';
  const [estado, setEstado] = useState('cargando'); // cargando | pregunta | listo | error
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState('');

  const responder = async (respuesta) => {
    setEnviando(respuesta); setError('');
    try {
      const r = await fetch('/api/confirmar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, t, respuesta }) });
      const d = await r.json().catch(() => ({}));
      if (d.estado) setDatos(d);
      if (!r.ok && r.status !== 409) throw new Error(d.error || 'No pudimos guardar tu respuesta.');
      setEstado('listo');
    } catch (e) { setError(e.message || 'Sin conexión. Inténtalo de nuevo.'); }
    setEnviando('');
  };

  useEffect(() => {
    let vivo = true;
    if (!id || !t) { setError('El enlace está incompleto. Ábrelo de nuevo desde tu correo.'); setEstado('error'); return undefined; }
    fetch(`/api/confirmar?id=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) { setError(r.status === 403 ? 'Este enlace no es válido. Ábrelo de nuevo desde tu correo.' : r.status === 404 ? 'No encontramos esta cita.' : 'No pudimos abrir tu cita. Inténtalo más tarde.'); setEstado('error'); return; }
        setDatos(d);
        setEstado(d.estado === 'pendiente' ? 'pregunta' : 'listo');
      })
      .catch(() => { if (vivo) { setError('Sin conexión. Revisa tu internet e inténtalo de nuevo.'); setEstado('error'); } });
    return () => { vivo = false; };
  }, [id, t]);

  const si = datos?.estado === 'confirmada';
  const no = datos?.estado === 'noAsistira';
  return (
    <div className="relative min-h-[100dvh] grid place-items-center px-4 py-10 overflow-hidden">
      <FondoAcceso />
      <div className="ac-entra relative w-full max-w-md">
        <div className="text-center mb-5">
          <img src={LOGO_VISARKA} alt="VISARKA" className="mx-auto w-14 h-14 rounded-2xl bg-white shadow-lg object-contain" />
          <p className="mt-2 text-[13px] font-black tracking-[0.35em] text-slate-900">VISARKA</p>
        </div>
        <div className="rounded-3xl bg-white/90 backdrop-blur-xl ring-1 ring-white shadow-[0_30px_60px_-30px_rgba(30,41,59,.45)] overflow-hidden">
          <div className="h-1.5" style={{ background: GRADIENTE }} />
          <div className="p-5 sm:p-7">
            {estado === 'cargando' && <div className="py-10 text-center text-slate-500"><Loader2 className="mx-auto animate-spin" size={28} /><p className="mt-3 text-sm font-semibold">Cargando tu cita…</p></div>}
            {estado === 'error' && (
              <div className="py-6 text-center">
                <span className="mx-auto w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center"><AlertCircle size={26} /></span>
                <p className="mt-3 font-black text-slate-900">{error}</p>
                <Link to="/" className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-blue-700"><Home size={15} /> Ir a VISARKA</Link>
              </div>
            )}
            {datos && estado !== 'cargando' && estado !== 'error' && (
              <>
                <div className="flex items-center gap-3">
                  <span className="w-14 h-14 rounded-2xl overflow-hidden text-white font-black flex items-center justify-center shrink-0 shadow-lg" style={{ background: GRADIENTE }}>
                    {datos.foto ? <img src={datos.foto} alt="" className="w-full h-full object-cover" /> : iniciales(datos.negocio)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">{datos.tipo === 'establecimiento' ? <Store size={12} /> : <Scissors size={12} />} {datos.tipo === 'establecimiento' ? 'Tu cita en' : 'Tu cita a domicilio con'}</p>
                    <p className="text-lg font-black text-slate-900 truncate">{datos.negocio}</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <p className="rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 p-3"><span className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><CalendarDays size={12} /> Día</span><span className="block text-sm font-black text-slate-900 mt-0.5">{datos.fecha}</span></p>
                  <p className="rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 p-3"><span className="text-[11px] font-bold text-slate-500 flex items-center gap-1"><Clock3 size={12} /> Hora</span><span className="block text-sm font-black text-slate-900 mt-0.5">{datos.hora}</span></p>
                </div>
                <p className="mt-2 text-xs text-slate-600"><b>Servicios:</b> {datos.servicios}</p>
                {datos.direccion && datos.tipo === 'establecimiento' && <p className="mt-1 text-xs text-slate-600 flex items-start gap-1"><MapPin size={13} className="shrink-0 mt-px" /> {datos.direccion}</p>}

                {estado === 'pregunta' && (
                  <div className="mt-5">
                    <p className="text-center font-black text-slate-900 text-lg">{datos.cliente ? `${datos.cliente}, ¿` : '¿'}asistirás a tu cita?</p>
                    <button type="button" onClick={() => responder('si')} disabled={!!enviando} autoFocus={!pideNo}
                      className="vk-presion mt-3 w-full py-3.5 rounded-2xl text-white font-black text-base shadow-lg shadow-blue-600/25 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60" style={{ background: GRADIENTE }}>
                      {enviando === 'si' ? <Loader2 size={18} className="animate-spin" /> : <CalendarCheck2 size={19} />} Sí, asistiré
                    </button>
                    <button type="button" onClick={() => responder('no')} disabled={!!enviando} autoFocus={pideNo}
                      className={`vk-presion mt-2 w-full py-3 rounded-2xl font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${pideNo ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {enviando === 'no' ? <Loader2 size={16} className="animate-spin" /> : <CalendarX2 size={16} />} No podré asistir
                    </button>
                    {error && <p role="alert" className="mt-2 text-center text-xs font-bold text-rose-700">{error}</p>}
                  </div>
                )}
                {estado === 'listo' && (
                  <div className="mt-5 text-center">
                    <span className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${si ? 'bg-emerald-50 text-emerald-600' : no ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-600'}`}>
                      {si ? <CalendarCheck2 size={30} /> : no ? <CalendarX2 size={30} /> : <AlertCircle size={30} />}
                    </span>
                    <p className="mt-3 text-xl font-black text-slate-900">{si ? '¡Asistencia confirmada!' : no ? 'Gracias por avisar' : datos.estado === 'finalizada' ? 'Esta cita ya fue atendida' : 'Esta cita fue cancelada'}</p>
                    <p className="mt-1 text-sm text-slate-600">{si ? `${datos.negocio} ya sabe que vas. ¡Te esperamos!` : no ? `Le avisamos a ${datos.negocio}. Cuando quieras, agenda otra hora en VISARKA.` : 'Puedes agendar una nueva cita cuando quieras.'}</p>
                    {si && <button type="button" onClick={() => setEstado('pregunta')} className="mt-3 text-xs font-bold text-slate-400 underline cursor-pointer">Me equivoqué, no podré ir</button>}
                    <Link to="/" className="mt-4 flex items-center justify-center gap-1.5 text-sm font-extrabold text-blue-700"><Home size={15} /> Ir a VISARKA</Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
