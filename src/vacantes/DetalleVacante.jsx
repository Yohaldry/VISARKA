import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft, Briefcase, Clock, MapPin, Wallet, Users, Award, CheckCircle2, Loader2, Send, FileText, CalendarDays, ListChecks, Share2,
} from 'lucide-react';
import { authCliente, dbCliente } from '../components/firebase';
import { abrirPerfilRol } from '../clientes/solicitudesRol';
import HojaDeVida from './HojaDeVida';
import {
  ESTADOS_POSTULACION, escucharMiPostulacion, faltantesPostulacion, haceCuanto, leerHoja, leerVacante, postular, retirarPostulacion,
} from './vacantes';

const Dato = ({ Icono, titulo, valor }) => valor ? (
  <div className="flex items-start gap-3 bg-slate-50 rounded-2xl p-3">
    <span className="w-9 h-9 rounded-xl bg-white ring-1 ring-slate-200 text-blue-600 flex items-center justify-center shrink-0"><Icono size={16} /></span>
    <div className="min-w-0">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{titulo}</p>
      <p className="text-sm font-bold text-slate-900 whitespace-pre-line">{valor}</p>
    </div>
  </div>
) : null;

// Detalle público de una vacante y postulación (con la cuenta de cliente de VISARKA).
export default function DetalleVacante() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [v, setV] = useState(undefined);
  const [usuario, setUsuario] = useState(undefined);
  const [mia, setMia] = useState(null);
  const [paso, setPaso] = useState(''); // '', 'cargando', 'hoja', 'confirmar'
  const [perfil, setPerfil] = useState(null);
  const [hoja, setHoja] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');

  useEffect(() => { leerVacante(dbCliente, id).then(setV).catch(() => setV(null)); }, [id]);
  useEffect(() => onAuthStateChanged(authCliente, (u) => setUsuario(u || null)), []);
  useEffect(() => {
    if (!usuario) { setMia(null); return undefined; }
    return escucharMiPostulacion(dbCliente, id, usuario.uid, setMia);
  }, [usuario, id]);

  // Prepara el perfil de profesional (se crea al instante si no existe) y revisa la hoja de vida.
  const empezar = useCallback(async () => {
    if (!usuario) { navigate(`/cliente?acceso=entrar&vacante=${id}`); return; }
    setPaso('cargando');
    setAviso('');
    try {
      const ref = doc(dbCliente, 'profesionales', usuario.uid);
      let s = await getDoc(ref);
      if (!s.exists()) {
        const cli = await getDoc(doc(dbCliente, 'clientes', usuario.uid)).then((d) => d.data() || {}).catch(() => ({}));
        await abrirPerfilRol(usuario, cli, 'barbero', dbCliente);
        s = await getDoc(ref);
      }
      const p = s.data() || {};
      const h = await leerHoja(dbCliente, usuario.uid);
      setPerfil(p);
      setHoja(h);
      setPaso(faltantesPostulacion(p, h).length ? 'hoja' : 'confirmar');
    } catch (e) {
      console.error(e);
      setAviso('No pudimos preparar tu postulación. Intenta de nuevo.');
      setPaso('');
    }
  }, [usuario, id, navigate]);

  // Al volver del inicio de sesión (?postular=1) se sigue con la postulación.
  useEffect(() => {
    if (params.get('postular') === '1' && usuario && v && v.estado === 'abierta' && mia === null && !paso) {
      setParams({}, { replace: true });
      empezar();
    }
  }, [params, usuario, v, mia, paso, empezar, setParams]);

  const enviar = async () => {
    setEnviando(true);
    try {
      await postular(dbCliente, { vacante: v, uid: usuario.uid, perfil, hoja, mensaje });
      setV((x) => ({ ...x, postulados: (x.postulados || 0) + 1 }));
      setPaso('');
      setAviso('¡Listo! Tu postulación llegó a la barbería.');
    } catch (e) {
      console.error(e);
      setAviso('No se pudo enviar la postulación. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  if (v === undefined) return <div className="min-h-dvh flex items-center justify-center"><Loader2 className="animate-spin text-blue-600" /></div>;
  if (v === null) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center text-center p-6 gap-3">
        <Briefcase size={40} className="text-slate-300" />
        <p className="font-black text-slate-900 text-lg">Esta vacante ya no existe</p>
        <a href="/vacantes" className="text-blue-700 font-bold">Ver otras vacantes</a>
      </div>
    );
  }

  const esDueno = usuario?.uid === v.establecimientoId;
  const cerrada = v.estado !== 'abierta';
  const [txtEstado, claseEstado] = mia ? (ESTADOS_POSTULACION[mia.estado] || ESTADOS_POSTULACION.nueva) : [];
  const compartir = () => {
    const url = window.location.href.split('?')[0];
    if (navigator.share) navigator.share({ title: `Vacante de ${v.cargo} en ${v.barberiaNombre}`, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => setAviso('Enlace copiado'));
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-sky-50/60 pb-28">
      <header className="bg-vk-intenso text-white relative overflow-hidden">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10" />
        <div className="max-w-3xl mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-16 relative">
          <div className="flex items-center justify-between">
            <a href="/vacantes" className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-100"><ArrowLeft size={16} /> Vacantes</a>
            <button type="button" onClick={compartir} aria-label="Compartir vacante" className="vk-presion w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><Share2 size={16} /></button>
          </div>
          <p className="mt-5 text-xs font-extrabold tracking-widest uppercase text-cyan-200">Se busca</p>
          <h1 className="text-3xl font-black leading-tight">{v.cargo}</h1>
          <p className="text-sm text-sky-100 mt-1">{haceCuanto(v.creadoEn)} · {v.postulados || 0} {v.postulados === 1 ? 'postulado' : 'postulados'}{cerrada ? ' · Pausada' : ''}</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 -mt-10 relative space-y-3">
        <section className="bg-white rounded-3xl ring-1 ring-slate-200/80 shadow-lg p-4 flex items-center gap-3">
          {v.barberiaFoto ? <img src={v.barberiaFoto} alt="" className="w-16 h-16 rounded-2xl object-cover ring-1 ring-slate-200" /> : <span className="w-16 h-16 rounded-2xl bg-vk text-white flex items-center justify-center"><Briefcase /></span>}
          <div className="min-w-0">
            <p className="text-lg font-black text-slate-900 truncate">{v.barberiaNombre}</p>
            <p className="text-xs text-slate-500 flex items-center gap-1"><MapPin size={12} className="text-blue-600" />{[v.barberiaDireccion, v.barberiaBarrio, v.ciudad].filter(Boolean).join(', ')}</p>
          </div>
        </section>

        <section className="bg-white rounded-3xl ring-1 ring-slate-200/80 shadow-sm p-4 grid sm:grid-cols-2 gap-2">
          <Dato Icono={Wallet} titulo="Pago" valor={[v.modalidad, v.pago].filter(Boolean).join(' · ')} />
          <Dato Icono={Clock} titulo="Jornada" valor={v.jornada} />
          <Dato Icono={CalendarDays} titulo="Horario" valor={v.horario} />
          <Dato Icono={Award} titulo="Experiencia mínima" valor={v.experienciaMin} />
          <Dato Icono={Users} titulo="Cupos" valor={v.cupos ? String(v.cupos) : ''} />
        </section>

        {(v.requisitos || v.descripcion) && (
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/80 shadow-sm p-4 space-y-3">
            {v.requisitos && <div><p className="text-sm font-black text-slate-900 flex items-center gap-1.5"><ListChecks size={16} className="text-blue-600" /> Requisitos</p><p className="text-sm text-slate-700 mt-1 whitespace-pre-line">{v.requisitos}</p></div>}
            {v.descripcion && <div><p className="text-sm font-black text-slate-900 flex items-center gap-1.5"><FileText size={16} className="text-blue-600" /> Sobre la barbería</p><p className="text-sm text-slate-700 mt-1 whitespace-pre-line">{v.descripcion}</p></div>}
          </section>
        )}

        <section className="rounded-3xl bg-vk-suave ring-1 ring-sky-200 p-4 text-sm text-slate-700">
          <p className="font-black text-slate-900">¿Cómo me postulo?</p>
          <p className="mt-1">Entras con tu cuenta VISARKA, completas tu hoja de vida (foto, experiencia y tus certificados) y la barbería la recibe al instante. Te contactan por WhatsApp.</p>
        </section>
        {aviso && <p className="text-center text-sm font-bold text-blue-800 bg-white rounded-2xl py-3 ring-1 ring-sky-200">{aviso}</p>}
      </main>

      <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-30">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          {esDueno ? (
            <a href="/panelestablecimientos" className="flex-1 text-center bg-slate-900 text-white rounded-2xl py-3.5 font-extrabold text-sm">Es tu vacante · Ver postulados</a>
          ) : mia ? (
            <>
              <span className={`flex-1 text-center rounded-2xl py-3.5 font-extrabold text-sm flex items-center justify-center gap-1.5 ${claseEstado}`}><CheckCircle2 size={16} /> {txtEstado}</span>
              {mia.estado === 'nueva' && <button type="button" onClick={() => retirarPostulacion(dbCliente, id, usuario.uid).then(() => setAviso('Retiraste tu postulación'))} className="vk-presion px-4 py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer">Retirar</button>}
            </>
          ) : cerrada ? (
            <span className="flex-1 text-center rounded-2xl py-3.5 font-extrabold text-sm bg-slate-100 text-slate-500">Esta vacante no recibe postulaciones por ahora</span>
          ) : (
            <button type="button" onClick={empezar} disabled={paso === 'cargando' || usuario === undefined}
              className="vk-presion flex-1 bg-vk text-white rounded-2xl py-3.5 font-extrabold text-sm shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
              {paso === 'cargando' ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />} {usuario ? 'Postularme' : 'Inicia sesión para postularte'}
            </button>
          )}
        </div>
      </div>

      {paso === 'hoja' && usuario && (
        <HojaDeVida abierto db={dbCliente} uid={usuario.uid} perfil={perfil || {}} textoBoton="Guardar y continuar"
          onCerrar={() => setPaso('')}
          onGuardado={async () => {
            const [s, h] = await Promise.all([getDoc(doc(dbCliente, 'profesionales', usuario.uid)), leerHoja(dbCliente, usuario.uid)]);
            const p = s.data() || {};
            setPerfil(p); setHoja(h);
            const f = faltantesPostulacion(p, h);
            if (f.length) setAviso(`Aún te falta: ${f.join(', ')}.`);
            setPaso(f.length ? 'hoja' : 'confirmar');
          }} />
      )}

      {paso === 'confirmar' && perfil && (
        <div className="vk-capa fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Confirmar postulación"
          onClick={(e) => e.target === e.currentTarget && setPaso('')}>
          <div className="w-full sm:max-w-md bg-white rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 space-y-3 shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <p className="text-lg font-black text-slate-900">Postularte a {v.cargo}</p>
            <div className="flex items-center gap-3 bg-slate-50 rounded-2xl p-3">
              {perfil.foto ? <img src={perfil.foto} alt="" className="w-12 h-12 rounded-2xl object-cover" /> : null}
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-900 truncate">{perfil.nombre}</p>
                <p className="text-xs text-slate-500 truncate">{[hoja?.experiencia || perfil.experiencia, perfil.ciudad].filter(Boolean).join(' · ')}</p>
                <p className="text-[11px] text-slate-500">{hoja?.certificados?.length || 0} certificados · {hoja?.trabajos?.length || 0} fotos de trabajos</p>
              </div>
              <button type="button" onClick={() => setPaso('hoja')} className="ml-auto text-xs font-bold text-blue-700 cursor-pointer shrink-0">Editar</button>
            </div>
            <label className="block">
              <span className="text-xs font-bold text-slate-600">Mensaje para la barbería (opcional)</span>
              <textarea rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={600} placeholder="Ej: Tengo 4 años de experiencia en fade y barba, disponible desde ya."
                className="mt-1 w-full bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 rounded-2xl px-3.5 py-2.5 text-[16px] sm:text-sm outline-none resize-none" />
            </label>
            <p className="text-[11px] text-slate-500">La barbería verá tu hoja de vida, tus certificados y tu teléfono para contactarte.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPaso('')} className="vk-presion px-5 py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer">Cancelar</button>
              <button type="button" onClick={enviar} disabled={enviando} className="vk-presion flex-1 bg-vk text-white rounded-2xl py-3.5 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
                {enviando ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />} Enviar postulación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
