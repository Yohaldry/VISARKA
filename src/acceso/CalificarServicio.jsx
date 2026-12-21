import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Home, Loader2, Scissors, Star, Store } from 'lucide-react';
import FondoAcceso from './FondoAcceso';
import { LOGO_VISARKA } from '../clientes/cuentaCliente';
import './acceso.css';

// Página pública a la que llega el cliente desde el correo de «servicio finalizado».
// Califica con estrellas y comentario sin iniciar sesión: el enlace lleva una firma del servidor.
// En los establecimientos califica el lugar y al profesional que lo atendió.
const GRADIENTE = 'linear-gradient(135deg,#2563eb,#7c3aed 55%,#06b6d4)';
const TEXTOS = ['', 'Muy malo', 'Malo', 'Bueno', 'Muy bueno', '¡Excelente!'];

const fechaBonita = (f) => {
  const [y, m, d] = String(f || '').slice(0, 10).split('-').map(Number);
  if (!y) return '';
  const t = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const iniciales = (n) => String(n || 'V').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

function Estrellas({ valor, onElegir, etiqueta }) {
  const [sobre, setSobre] = useState(0);
  const ver = sobre || valor;
  return (
    <div>
      <div className="flex justify-center gap-1.5" role="radiogroup" aria-label={etiqueta} onMouseLeave={() => setSobre(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} estrella${n > 1 ? 's' : ''}`}
            onClick={() => onElegir(n)} onMouseEnter={() => setSobre(n)}
            className="vk-presion p-0.5 cursor-pointer transition-transform duration-150 hover:scale-110"
            style={{ transform: n <= valor ? 'scale(1.08)' : undefined }}>
            <Star size={38} strokeWidth={1.6} className={`transition-colors duration-150 ${n <= ver ? 'fill-amber-400 text-amber-400 drop-shadow-[0_4px_10px_rgba(245,158,11,.45)]' : 'text-slate-300'}`} />
          </button>
        ))}
      </div>
      <p className="h-5 mt-1 text-center text-sm font-extrabold text-amber-600">{TEXTOS[ver]}</p>
    </div>
  );
}

function Bloque({ icono: Icono, titulo, sub, foto, nombre, valor, setValor, comentario, setComentario, placeholder, hecho }) {
  return (
    <section className="rounded-3xl bg-white ring-1 ring-slate-200/80 p-4 sm:p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 grid place-items-center text-white font-black text-lg ring-4 ring-sky-50" style={{ background: foto ? '#fff' : GRADIENTE }}>
          {foto ? <img src={foto} alt={nombre} className="w-full h-full object-cover" /> : iniciales(nombre)}
        </span>
        <div className="min-w-0">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1"><Icono size={12} /> {titulo}</p>
          <p className="text-[17px] font-black text-slate-900 truncate">{nombre}</p>
          {sub && <p className="text-xs text-slate-500 truncate">{sub}</p>}
        </div>
      </div>
      {hecho ? (
        <p className="mt-4 rounded-2xl bg-emerald-50 px-3 py-2.5 text-[13px] font-bold text-emerald-700 flex items-center gap-1.5"><CheckCircle2 size={16} /> Ya lo calificaste. ¡Gracias!</p>
      ) : (
        <>
          <div className="mt-4"><Estrellas valor={valor} onElegir={setValor} etiqueta={`Calificación de ${nombre}`} /></div>
          <textarea rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={280} placeholder={placeholder}
            className="mt-2 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-2xl px-3.5 py-2.5 text-[16px] sm:text-sm outline-none resize-none" />
        </>
      )}
    </section>
  );
}

export default function CalificarServicio() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const t = params.get('t') || '';
  const k = params.get('k') || '';
  const pre = Number(params.get('e')) || 0;

  const [estado, setEstado] = useState('cargando'); // cargando | formulario | listo | error
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [prof, setProf] = useState(pre >= 1 && pre <= 5 ? pre : 0);
  const [est, setEst] = useState(pre >= 1 && pre <= 5 ? pre : 0);
  const [comProf, setComProf] = useState('');
  const [comEst, setComEst] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    if (!id || (!t && !k)) { setError('El enlace está incompleto. Ábrelo de nuevo desde tu correo.'); setEstado('error'); return undefined; }
    fetch(`/api/calificar?id=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}&k=${encodeURIComponent(k)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setError(r.status === 403 ? 'Este enlace no es válido. Ábrelo de nuevo desde tu correo.' : r.status === 404 ? 'No encontramos este servicio.' : 'No pudimos abrir la calificación. Inténtalo más tarde.');
          setEstado('error');
          return;
        }
        setDatos(d);
        const sinProf = !d.profesional || d.calificado;
        const sinEst = !d.establecimiento || d.calificadoEst;
        setEstado(sinProf && sinEst ? 'listo' : 'formulario');
      })
      .catch(() => { if (vivo) { setError('Sin conexión. Revisa tu internet e inténtalo de nuevo.'); setEstado('error'); } });
    return () => { vivo = false; };
  }, [id, t]);

  const pideProf = Boolean(datos?.profesional && !datos.calificado);
  const pideEst = Boolean(datos?.establecimiento && !datos.calificadoEst);

  const enviar = async () => {
    if ((pideProf && !prof) || (pideEst && !est)) {
      setError(pideProf && pideEst ? 'Elige las estrellas para el establecimiento y para el profesional.' : 'Elige de 1 a 5 estrellas.');
      return;
    }
    setEnviando(true); setError('');
    try {
      const r = await fetch('/api/calificar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'calificar', id, t, k,
          estrellas: pideProf ? prof : 0, comentario: comProf,
          estrellasEst: pideEst ? est : 0, comentarioEst: comEst,
        }),
      });
      if (r.ok || r.status === 409) { setEstado('listo'); return; }
      setError('No se pudo guardar tu calificación. Inténtalo de nuevo.');
    } catch {
      setError('Sin conexión. Revisa tu internet e inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const nombreProf = datos?.profesional?.nombre || 'Tu profesional';
  const primerProf = nombreProf.split(' ')[0];
  const cuando = [fechaBonita(datos?.fecha), datos?.hora].filter(Boolean).join(' · ');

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
            {estado === 'cargando' && (
              <div className="py-10 text-center text-slate-500"><Loader2 className="mx-auto animate-spin" size={28} /><p className="mt-3 text-sm font-semibold">Cargando tu servicio…</p></div>
            )}

            {estado === 'error' && (
              <div className="text-center">
                <span className="mx-auto w-14 h-14 rounded-2xl grid place-items-center bg-rose-50 text-rose-600"><AlertCircle size={26} /></span>
                <h1 className="mt-4 text-xl font-black text-slate-900">No pudimos abrir la calificación</h1>
                <p className="mt-2 text-sm text-slate-500">{error}</p>
                <Link to="/" className="vk-presion mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg" style={{ background: GRADIENTE }}>Ir a VISARKA <ArrowRight size={16} /></Link>
              </div>
            )}

            {estado === 'formulario' && datos && (
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-violet-600 flex items-center gap-1">
                  {datos.domicilio ? <><Home size={13} /> Servicio a domicilio</> : <><Store size={13} /> Tu visita</>}
                </p>
                <h1 className="mt-1 text-2xl font-black text-slate-900 leading-tight">
                  {datos.cliente ? `${datos.cliente}, ¿cómo te fue?` : '¿Cómo te fue?'}
                </h1>
                <p className="mt-1 text-sm text-slate-500">Tu opinión ayuda a otros clientes y a {datos.establecimiento ? 'este equipo' : primerProf} a mejorar.</p>
                {(datos.servicios || cuando) && (
                  <div className="mt-3 rounded-2xl bg-slate-50 ring-1 ring-slate-200 px-3.5 py-2.5 text-[13px]">
                    {datos.servicios && <p className="font-bold text-slate-800 flex items-center gap-1.5"><Scissors size={14} className="text-slate-400" /> {datos.servicios}</p>}
                    {cuando && <p className="text-slate-500 mt-0.5">{cuando}</p>}
                  </div>
                )}

                <div className="mt-4 space-y-3">
                  {datos.establecimiento && (
                    <Bloque icono={Store} titulo="El establecimiento" nombre={datos.establecimiento.nombre} sub={datos.establecimiento.ciudad}
                      foto={datos.establecimiento.foto} valor={est} setValor={(n) => { setEst(n); setError(''); }}
                      comentario={comEst} setComentario={setComEst} hecho={datos.calificadoEst}
                      placeholder="¿Qué tal el lugar, la atención y el ambiente? (opcional)" />
                  )}
                  {datos.profesional && (
                    <Bloque icono={Scissors} titulo={datos.establecimiento ? 'Te atendió' : 'Tu profesional'} nombre={nombreProf}
                      foto={datos.profesional.foto} valor={prof} setValor={(n) => { setProf(n); setError(''); }}
                      comentario={comProf} setComentario={setComProf} hecho={datos.calificado}
                      placeholder={`Cuéntanos qué te gustó del trabajo de ${primerProf} (opcional)`} />
                  )}
                </div>

                {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] font-bold text-rose-700 flex items-center gap-1.5"><AlertCircle size={15} /> {error}</p>}
                <button type="button" onClick={enviar} disabled={enviando}
                  className="vk-presion mt-4 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg shadow-violet-500/25 disabled:opacity-60 cursor-pointer" style={{ background: GRADIENTE }}>
                  {enviando ? <Loader2 size={16} className="animate-spin" /> : <Star size={16} className="fill-white" />} Enviar calificación
                </button>
                <p className="mt-2 text-center text-[11px] text-slate-400">No necesitas iniciar sesión. Solo puedes calificar una vez.</p>
              </div>
            )}

            {estado === 'listo' && (
              <div className="text-center py-2">
                <div className="relative mx-auto w-20 h-20">
                  <span className="absolute inset-0 rounded-full animate-ping opacity-30" style={{ background: GRADIENTE }} />
                  <span className="relative w-20 h-20 rounded-full grid place-items-center text-white shadow-xl" style={{ background: GRADIENTE }}><CheckCircle2 size={40} /></span>
                </div>
                <div className="mt-4 flex justify-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={22} className="fill-amber-400 text-amber-400 ac-entra" style={{ animationDelay: `${n * 80}ms` }} />)}
                </div>
                <h1 className="mt-3 text-2xl font-black text-slate-900">¡Gracias por tu calificación!</h1>
                <p className="mt-2 text-sm text-slate-500">Tu opinión ya quedó guardada en VISARKA y ayuda a otros clientes a elegir.</p>
                <Link to="/" className="vk-presion mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg" style={{ background: GRADIENTE }}>Ir a VISARKA <ArrowRight size={16} /></Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
