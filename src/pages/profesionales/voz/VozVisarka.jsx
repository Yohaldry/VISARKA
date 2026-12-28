import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDoc, collection, deleteDoc, doc, getDocs, getDocsFromCache, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { Mic, X, Check, Undo2, RotateCcw, User, Scissors, Wallet, CalendarDays, Clock, Percent, Trash2, PencilLine, ArrowRight } from 'lucide-react';
import { db, auth } from '../../../components/firebase';
import { despuesDeActivacion, entenderDictado, entenderLocal, fechaISO, leerValor, leerCantidad, leerCliente, normalizar } from './entenderVoz';
import { entenderGestionLocal, buscarRegistros, leerCambios, escogerDeLista } from './gestionVoz';
import './voz.css';

const Reconocedor = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const vozDisponible = Boolean(Reconocedor);
// En iPhone/iPad cualquier sonido de la página corta la grabación del micrófono.
// Navegador del iPhone que no es Safari (Chrome, Firefox, Edge, app de Google…): no deja usar el reconocimiento de voz.
const NAVEGADOR = typeof navigator === 'undefined' ? '' : (/CriOS/.test(navigator.userAgent) ? 'Chrome' : /FxiOS/.test(navigator.userAgent) ? 'Firefox' : /EdgiOS/.test(navigator.userAgent) ? 'Edge' : /GSA\//.test(navigator.userAgent) ? 'la app de Google' : /OPiOS|OPT\//.test(navigator.userAgent) ? 'Opera' : '');
const ES_IPHONE = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const CLAVE_HEY = 'vk-hey-visarka';
const SILENCIO_MS = 800; // pausa al hablar para dar por terminado el dictado
const SILENCIO_FINAL_MS = 450; // si el teléfono ya cerró la frase

// ---------- Voz de Visa (respuestas habladas) ----------
const SINTESIS = typeof window !== 'undefined' ? window.speechSynthesis : null;
const CLAVE_VOZ = 'vk-voz-visa';
function elegirVoz() {
  const es = (SINTESIS?.getVoices?.() || []).filter((v) => /^es/i.test(v.lang));
  for (const re of [/paulina/i, /m[oó]nica/i, /marisol/i, /sabina/i, /helena/i, /elvira/i, /dalia/i, /google español de estados unidos/i, /google español/i]) {
    const v = es.find((x) => re.test(x.name));
    if (v) return v;
  }
  return es.find((v) => /CO|MX|US|419/i.test(v.lang)) || es[0] || null;
}
if (SINTESIS) { try { SINTESIS.getVoices(); SINTESIS.addEventListener?.('voiceschanged', () => SINTESIS.getVoices()); } catch { /* */ } }
const dineroHablado = (n) => {
  const v = Math.round(Number(n) || 0);
  if (v >= 1000 && v % 1000 === 0) return `${(v / 1000).toLocaleString('es-CO')} mil pesos`;
  return `${v.toLocaleString('es-CO')} pesos`;
};
const horaHablada = (h) => {
  if (!h) return '';
  const [a, b] = h.split(':').map(Number);
  const h12 = ((a + 11) % 12) + 1;
  return `${h12 === 1 ? 'la 1' : `las ${h12}`}${b ? ` y ${b}` : ''} de la ${a < 12 ? 'mañana' : a < 19 ? 'tarde' : 'noche'}`;
};
const paraVoz = (t) => String(t || '').split(/\s+Ej\.?:/)[0].replace(/[«»]/g, '').replace(/\s+/g, ' ').trim();

const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
const hora12 = (h) => {
  if (!h) return '';
  const [a, b] = h.split(':').map(Number);
  return `${((a + 11) % 12) + 1}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`;
};
const fechaBonita = (f) => {
  const hoy = fechaISO(new Date());
  const ayer = fechaISO(new Date(Date.now() - 864e5));
  if (f === hoy) return 'Hoy';
  if (f === ayer) return 'Ayer';
  const [y, m, d] = f.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
};

// Tonos cortos de activación y de guardado (sin archivos de audio).
function tono(frecuencias, dur = 0.12) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = tono.ctx || (tono.ctx = new Ctx());
    frecuencias.forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t0 = ctx.currentTime + i * dur;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    });
  } catch { /* sin audio */ }
}
const vibrar = (p) => { try { navigator.vibrate?.(p); } catch { /* */ } };

/*
  «Hey VISARKA»: registro de servicios manuales por voz.
  - Botón de micrófono: toca y dicta.
  - Modo «Hey VISARKA»: mientras el panel está abierto escucha la frase de activación y luego el dictado.
  Lo que se dicta pasa por la IA (con respaldo local), se muestra cómo se asigna y se guarda en Finanzas.
*/
export default function VozVisarka({ servicios = [], porcentaje = 35, clientes = [], oculto = false }) {
  const [fase, setFase] = useState('cerrado'); // cerrado | escuchando | entendiendo | preguntando | asignando | guardando | listo | error
  // Escucha siempre por defecto; solo se apaga si el profesional lo apaga en el menú.
  // Ya no escucha siempre: el micrófono se abre al tocar el botón del asistente.
  const [hey, setHey] = useState(false);
  const [esperandoHey, setEsperandoHey] = useState(false);
  const [texto, setTexto] = useState('');
  const [datos, setDatos] = useState(null);
  const datosRef = useRef(null);
  datosRef.current = datos;
  const [pregunta, setPregunta] = useState('');
  const [aviso, setAviso] = useState('');
  const [avisoMic, setAvisoMic] = useState(''); // por qué no se puede escuchar (se muestra al tocar)
  const [progreso, setProgreso] = useState(0);
  const [guardadoId, setGuardadoId] = useState('');
  const [nivel, setNivel] = useState(0);

  const rec = useRef(null);
  const reinicios = useRef([]);
  const vivo = useRef(false); // el micrófono está escuchando de verdad
  const idioma = useRef('es-CO');
  const [oyendo, setOyendo] = useState(false);
  const [sinVoz, setSinVoz] = useState(false); // abierta la escucha pero no llega nada
  const modo = useRef('apagado'); // apagado | hey | dictado | respuesta
  const silencio = useRef(null);
  const dictado = useRef('');
  const pendiente = useRef(null);
  const faseRef = useRef(fase);
  faseRef.current = fase;
  const textoRef = useRef('');
  const procesando = useRef(false);
  textoRef.current = texto;
  const ctxRef = useRef({ servicios, porcentaje, clientes });
  ctxRef.current = { servicios, porcentaje, clientes };
  const heyRef = useRef(hey);
  heyRef.current = hey;

  // Diagnóstico: abre el panel con ?voz=diag para ver qué oye el teléfono.
  const diagActivo = useRef(typeof window !== 'undefined' && /[?&]voz=diag/.test(window.location.search));
  const [diag, setDiag] = useState([]);
  const anotar = useCallback((t) => {
    if (!diagActivo.current) return;
    const h = new Date().toTimeString().slice(0, 8);
    setDiag((d) => [`${h} ${t}`, ...d].slice(0, 14));
  }, []);
  const [oido, setOido] = useState(''); // lo último que oyó en espera (subtítulo en vivo)
  const [vozCerca, setVozCerca] = useState(false); // alguien habla cerca (brillo de borde)
  const vozT = useRef(null);
  const desde = useRef(0); // desde qué letra del texto oído cuenta el modo actual
  const todoTexto = useRef(''); // todo lo oído en la sesión de escucha actual
  const arrancando = useRef(0);
  const iaRef = useRef(null); // respuesta de la IA que llega mientras se asigna
  // Eliminar / editar por voz.
  const [gestion, setGestion] = useState(null); // { accion, lista, elegido, cambios, antes, despues, hechos, respaldo }
  const gestionRef = useRef(null);
  gestionRef.current = gestion;
  const decidirRef = useRef(() => {});
  const elegirVozRef = useRef(() => {});
  const elegirRef = useRef(() => {});
  const dispararRef = useRef(() => {});
  const revisarRef = useRef(() => {});
  const responderRevisionRef = useRef(() => {});
  const hablarYEscucharRef = useRef(() => {});
  const preguntaRef = useRef('');
  const maxPal = useRef(0);
  const ultimoCrece = useRef(0);
  const [vozOn, setVozOn] = useState(() => { try { return localStorage.getItem(CLAVE_VOZ) !== '0'; } catch { return true; } });
  const vozRef = useRef(vozOn);
  vozRef.current = vozOn;
  const [hablando, setHablando] = useState(false);
  const fijarPregunta = (p) => { preguntaRef.current = p; setPregunta(p); };
  // Visa habla; mientras habla no se toma en cuenta lo que oye el micrófono.
  const hablar = useCallback((texto, luego) => {
    const frase = paraVoz(texto);
    // En iPhone, cualquier sonido de la página apaga el micrófono: Visa responde en pantalla.
    if (!vozRef.current || !SINTESIS || !frase || ES_IPHONE) { if (luego) setTimeout(luego, 80); return; }
    modo.current = 'pausa';
    clearTimeout(silencio.current);
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; setHablando(false); setTimeout(() => luego?.(), 250); };
    try {
      SINTESIS.cancel();
      const u = new SpeechSynthesisUtterance(frase);
      const v = elegirVoz();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-CO';
      u.rate = 1.03; u.pitch = 1; u.volume = 0.9;
      u.onend = fin; u.onerror = fin;
      setHablando(true);
      SINTESIS.speak(u);
      setTimeout(fin, 1800 + frase.length * 90);
    } catch { fin(); }
  }, []);
  useEffect(() => {
    const cambio = (e) => { const v = Boolean(e.detail?.activo); setVozOn(v); if (!v) try { SINTESIS?.cancel(); } catch { /* */ } };
    window.addEventListener('vk-voz-visa', cambio);
    return () => window.removeEventListener('vk-voz-visa', cambio);
  }, []);

  // Apaga el micrófono del todo (al apagar Hey VISARKA, ocultar la app o salir).
  const detener = useCallback(() => {
    clearTimeout(silencio.current);
    modo.current = 'apagado';
    vivo.current = false; setOyendo(false);
    const r = rec.current;
    rec.current = null;
    try { r?.abort(); } catch { /* */ }
    setEsperandoHey(false);
  }, []);

  // Cambia lo que se hace con lo que se oye, sin cerrar el micrófono (el iPhone no deja reabrirlo sin un toque).
  const cambiarModo = useCallback((m) => {
    clearTimeout(silencio.current);
    modo.current = m;
    desde.current = todoTexto.current.length;
    dictado.current = '';
    maxPal.current = 0;
    ultimoCrece.current = Date.now();
    setEsperandoHey(m === 'hey');
  }, []);

  // ---------- Procesar lo dictado ----------
  const procesar = useCallback(async (frase) => {
    cambiarModo('pausa');
    const { servicios: sv, clientes: cl } = ctxRef.current;
    const gl = entenderGestionLocal(frase);
    if (gl) { gestionarRef.current(frase, gl); return; }
    // La IA entiende lo dicho (con respaldo local si tarda o no hay conexión); luego Visa confirma.
    const rapido = entenderLocal(frase, { servicios: sv });
    iaRef.current = null;
    setFase('entendiendo');
    const ia = await Promise.race([entenderDictado(frase, { servicios: sv, clientes: cl }).catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]);
    const listoProducido = rapido.tipo === 'producido' && rapido.total && rapido.cantidad;
    const listoLocal = listoProducido || (rapido.tipo !== 'producido' && rapido.cliente && rapido.total);
    const d = ia && ia.entendido && ia.accion !== 'eliminar' && ia.accion !== 'editar' ? ia : (listoLocal ? { ...rapido, entendido: true } : (ia || { ...rapido, entendido: false }));
    if (!d.entendido) {
      setAviso('No entendí un registro. Prueba: «registra a Pedro Gómez un corte de 30 mil a las 4 de la tarde», «el producido del día fue 350 mil en 6 servicios», «edita el servicio de Pedro» o «elimina los servicios de hoy».');
      setFase('error');
      return;
    }
    if (d.tipo === 'producido') {
      const base = { ...d, fecha: d.fecha || fechaISO(new Date()) };
      if (!base.total || !base.cantidad) {
        pendiente.current = base;
        setDatos(base);
        setTexto('');
        fijarPregunta(!base.total ? '¿Cuánto fue el producido del día?' : '¿Cuántos servicios o turnos fueron?');
        setFase('preguntando');
        hablarYEscucharRef.current('respuesta');
        return;
      }
      revisarRef.current(base);
      return;
    }
    const base = { ...d, servicio: d.servicio || 'Servicio general', fecha: d.fecha || fechaISO(new Date()) };
    if (!base.cliente || !base.total) {
      pendiente.current = base;
      setDatos(base);
      setTexto('');
      fijarPregunta(!base.cliente ? (d.pregunta && /client/i.test(d.pregunta) ? d.pregunta : '¿A qué cliente se lo registro?') : (d.pregunta || '¿Cuánto cobraste?'));
      setFase('preguntando');
      hablarYEscucharRef.current('respuesta');
      return;
    }
    revisarRef.current(base);
  }, [cambiarModo]); // eslint-disable-line react-hooks/exhaustive-deps

  const completarRespuesta = useCallback((frase) => {
    if (pendiente.current?.gestion) {
      pendiente.current = null;
      cambiarModo('pausa');
      const g = gestionRef.current;
      if (!g) return undefined;
      const local = leerCambios(frase);
      setFase('buscando');
      const { servicios: sv, clientes: cl } = ctxRef.current;
      Promise.race([entenderDictado(`edita el de ${g.elegido.cliente || ''}: ${frase}`, { servicios: sv, clientes: cl }), new Promise((r) => setTimeout(() => r(null), 3500))])
        .then((ia) => aplicarEdicion({ ...g, cambios: { ...local, ...(ia && ia.fuente === 'ia' && ia.accion === 'editar' ? ia.cambios : {}) } }));
      return undefined;
    }
    const base = { ...pendiente.current };
    if (base.tipo === 'producido') {
      if (!base.total) base.total = leerValor(frase) || leerValor(`${frase} mil`) || null;
      else if (!base.cantidad) {
        const n = leerCantidad(frase) || leerCantidad(`${frase} servicios`);
        if (n) base.cantidad = n;
      }
      cambiarModo('pausa');
      if (!base.total || !base.cantidad) { pendiente.current = base; return procesar(`producido del dia ${base.total ? `${base.total} pesos` : ''} ${base.cantidad ? `${base.cantidad} servicios` : ''} ${frase}`); }
      pendiente.current = null;
      revisarRef.current(base);
      return undefined;
    }
    if (!base.cliente) {
      base.cliente = leerCliente(`a ${frase}`) || frase.trim().replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).slice(0, 50);
    } else if (!base.total) {
      const v = leerValor(frase) || leerValor(`${frase} mil`);
      if (v) base.total = v;
    }
    cambiarModo('pausa');
    if (!base.cliente || !base.total) { pendiente.current = base; return procesar(`${Object.values(base).join(' ')} ${frase}`); }
    pendiente.current = null;
    revisarRef.current(base);
    return undefined;
  }, [cambiarModo, procesar]);

  // ---------- Eliminar y editar registros por voz ----------
  const gestionarRef = useRef(() => {});
  // Los registros del profesional se mantienen al día (como en el resto del panel), listos para editar o eliminar.
  const registrosRef = useRef(null);
  useEffect(() => {
    let quitar = null;
    const salir = onAuthStateChanged(auth, (u) => {
      quitar?.(); quitar = null; registrosRef.current = null;
      if (!u) return;
      quitar = onSnapshot(query(collection(db, 'wallet'), where('barberId', '==', u.uid)),
        (snap) => { registrosRef.current = snap.docs.map((d) => ({ id: d.id, ...d.data() })); },
        (e) => anotar(`registros: ${e?.code || e?.message}`));
    });
    return () => { quitar?.(); salir(); };
  }, [anotar]);
  const cargarRegistros = async () => {
    if (registrosRef.current) return registrosRef.current;
    const uid = auth.currentUser?.uid;
    if (!uid) throw Object.assign(new Error('sin sesión'), { code: 'sin-sesion' });
    const q = query(collection(db, 'wallet'), where('barberId', '==', uid));
    let snap;
    try { snap = await getDocs(q); } catch (e) { anotar(`getDocs: ${e?.code}`); snap = await getDocsFromCache(q); }
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  };
  const nombreDe = (r) => (r.esProducidoDia ? (r.esProducidoDomicilio ? 'Producido a domicilio' : 'Producido del día') : (r.cliente || 'Cliente'));
  gestionarRef.current = async (frase, gl) => {
    setGestion(null); setDatos(null); fijarPregunta('');
    setFase('buscando');
    const { servicios: sv, clientes: cl } = ctxRef.current;
    const iaP = entenderDictado(frase, { servicios: sv, clientes: cl });
    let regs = [];
    let ia = null;
    const iaCorta = Promise.race([iaP.catch(() => null), new Promise((r) => setTimeout(() => r(null), 3500))]);
    try {
      regs = await cargarRegistros();
    } catch (e) {
      anotar(`no leyó registros: ${e?.code || e?.message}`);
      setAviso(e?.code === 'sin-sesion' ? 'Tu sesión se cerró. Entra de nuevo.' : `No pude leer tus registros (${e?.code || 'sin conexión'}). Intenta de nuevo.`);
      setFase('error');
      return;
    }
    ia = await iaCorta;
    const usaIa = ia && ia.fuente === 'ia' && ia.accion === gl.accion;
    const objetivo = {
      ...gl.objetivo,
      cliente: (usaIa && ia.objetivo.cliente) || gl.objetivo.cliente,
      producido: gl.objetivo.producido || (usaIa && ia.objetivo.producido),
    };
    const cambios = { ...gl.cambios, ...(usaIa ? ia.cambios : {}) };
    const lista = buscarRegistros(regs, objetivo, gl.accion);
    const quien = objetivo.cliente ? ` de ${objetivo.cliente}` : objetivo.producido ? ' de producido' : '';
    const cuando = objetivo.fecha ? ` ${fechaBonita(objetivo.fecha).toLowerCase()}` : (gl.accion === 'eliminar' && !objetivo.cliente && !objetivo.producido ? ' hoy' : '');
    if (!lista.length) {
      setAviso(`No encontré registros${quien}${cuando}.`);
      setFase('error');
      return;
    }
    if (gl.accion === 'eliminar') {
      setGestion({ accion: 'eliminar', lista, titulo: `${lista.length} ${lista.length === 1 ? 'registro' : 'registros'}${quien}${cuando}` });
      fijarPregunta(`¿Elimino ${lista.length === 1 ? 'este registro' : `estos ${lista.length} registros`}? Di «sí» o «no».`);
      setTexto('');
      setFase('confirmar');
      const nombres = [...new Set(lista.map(nombreDe))];
      hablar(`Encontré ${lista.length === 1 ? 'un registro' : `${lista.length} registros`}${quien}${cuando}${nombres.length <= 3 ? `: ${nombres.join(', ').replace(/, ([^,]*)$/, ' y $1')}` : ''}. ¿${lista.length === 1 ? 'Lo' : 'Los'} elimino?`, () => escuchar('confirmar'));
      return;
    }
    // Editar: si no dijo el día, primero los de hoy, luego los de la última semana.
    let candidatos = lista;
    if (!objetivo.fecha && lista.length > 1) {
      const hoyS = fechaISO(new Date());
      const semana = fechaISO(new Date(Date.now() - 7 * 864e5));
      const deHoy = lista.filter((r) => String(r.fecha || '').slice(0, 10) === hoyS);
      const recientes = lista.filter((r) => String(r.fecha || '').slice(0, 10) >= semana);
      candidatos = deHoy.length ? deHoy : recientes.length ? recientes : lista;
    }
    candidatos = candidatos.slice(0, 6);
    const g = { accion: 'editar', lista: candidatos, elegido: candidatos[0], cambios };
    if (candidatos.length > 1) {
      // Varios posibles: Visa pregunta a cuál.
      const nombres = [...new Set(candidatos.map((r) => nombreDe(r)))];
      setGestion({ ...g, eligiendo: true });
      fijarPregunta(nombres.length > 1
        ? `Hay ${candidatos.length} clientes que coinciden: ${nombres.join(', ').replace(/, ([^,]*)$/, ' y $1')}. ¿A cuál edito?`
        : `Tienes ${candidatos.length} registros de ${nombres[0]}. ¿Cuál edito? Dime la hora, el valor o «el primero».`);
      setTexto('');
      setFase('preguntando');
      hablarYEscucharRef.current('elegir');
      return;
    }
    if (!Object.keys(cambios).length) {
      setGestion(g);
      pendiente.current = { gestion: true };
      fijarPregunta('¿Qué le cambio? Ej.: «el valor a 40 mil», «la hora a las 5», «el servicio a barba».');
      setTexto('');
      setFase('preguntando');
      hablarYEscucharRef.current('respuesta');
      return;
    }
    aplicarEdicion(g);
  };
  const aplicarEdicion = (g) => {
    const r = g.elegido;
    const c = g.cambios || {};
    const despues = { ...r };
    if (c.cliente && !r.esProducidoDia) despues.cliente = c.cliente;
    if (c.servicio && !r.esProducidoDia) despues.servicio = c.servicio;
    if (c.fecha) despues.fecha = c.fecha;
    if (c.hora) despues.hora = c.hora;
    if (c.total) {
      despues.total = Number(c.total);
      const pv = Number(r.porcentajeValor);
      const porcR = pv > 0 ? pv : (Number(r.total) > 0 ? (Number(r.ganancias) / Number(r.total)) * 100 : (Number(ctxRef.current.porcentaje) || 35));
      despues.ganancias = Math.round((despues.total * porcR) / 100);
    }
    if (c.cantidad && r.esProducidoDia) {
      despues.cantidadServicios = c.cantidad;
      despues.servicio = `${r.esProducidoDomicilio ? 'Producido a domicilio' : 'Producido total del día'} · ${c.cantidad} ${c.cantidad === 1 ? 'servicio' : 'servicios'}`;
    }
    const campos = ['cliente', 'servicio', 'total', 'ganancias', 'fecha', 'hora', 'cantidadServicios'].filter((k) => despues[k] !== r[k] && despues[k] !== undefined);
    if (!campos.length) {
      pendiente.current = { gestion: true };
      setGestion(g);
      fijarPregunta('No entendí qué cambiar. Dime, por ejemplo: «el valor a 40 mil».');
      setTexto('');
      setFase('preguntando');
      hablarYEscucharRef.current('respuesta');
      return;
    }
    setGestion({ ...g, antes: r, despues, campos });
    setFase('gestionando');
  };
  const ejecutarEliminacion = () => { setFase('gestionando'); };
  decidirRef.current = (frase) => {
    const n = normalizar(frase);
    if (/\b(no|cancela\w*|espera|detente|para|mejor no|nada)\b/.test(n)) { cerrarRef.current(); return; }
    if (/\b(si|dale|confirmo|confirma\w*|elimina\w*|borra\w*|hazlo|de una|ok|okey|listo|claro|correcto|adelante|todos)\b/.test(n)) { cambiarModo('pausa'); ejecutarEliminacion(); return; }
    // No entendió: sigue escuchando.
    cambiarModo('confirmar'); setTexto('');
  };
  elegirRef.current = (r) => {
    const g = gestionRef.current;
    if (!g) return;
    cambiarModo('pausa');
    const sig = { ...g, elegido: r, eligiendo: false };
    if (Object.keys(sig.cambios || {}).length) { aplicarEdicion(sig); return; }
    setGestion(sig);
    pendiente.current = { gestion: true };
    fijarPregunta(`¿Qué le cambio a ${nombreDe(r)}? Ej.: «el valor a 40 mil», «la hora a las 5», «el servicio a barba».`);
    setTexto('');
    setFase('preguntando');
    hablarYEscucharRef.current('respuesta');
  };
  elegirVozRef.current = (frase) => {
    const g = gestionRef.current;
    if (!g) return;
    if (/\b(cancela\w*|ninguno|olvidalo|dejalo)\b/.test(normalizar(frase))) { cerrarRef.current(); return; }
    const i = escogerDeLista(frase, g.lista);
    if (i >= 0) { elegirRef.current(g.lista[i]); return; }
    // No quedó claro: vuelve a preguntar.
    cambiarModo('pausa');
    setTexto('');
    fijarPregunta('No me quedó claro cuál. Dime «el primero», «el segundo», la hora o el valor, o tócalo.');
    hablarYEscucharRef.current('elegir');
  };
  // Revisión: Visa muestra lo que entendió y pregunta si lo guarda o se cambia algo.
  revisarRef.current = (base, otraVez = false) => {
    pendiente.current = null;
    setDatos(base);
    setTexto('');
    const resumen = base.tipo === 'producido'
      ? `Producido ${base.fecha === fechaISO(new Date()) ? 'de hoy' : `del ${fechaBonita(base.fecha).toLowerCase()}`}: ${dineroHablado(base.total)} en ${base.cantidad} ${Number(base.cantidad) === 1 ? 'servicio' : 'servicios'}.`
      : `${base.cliente}, ${base.servicio && base.servicio !== 'Servicio general' ? `${base.servicio}, ` : ''}${dineroHablado(base.total)}${base.hora ? `, a ${horaHablada(base.hora)}` : ''}.`;
    fijarPregunta(otraVez ? '¿Así está bien? Di «sí» para guardar o qué más cambio.' : '¿Lo guardo o quieres cambiar algo?');
    setFase('revisar');
    hablar(`${resumen} ${otraVez ? '¿Así está bien?' : '¿Lo guardo o quieres cambiar algo?'}`, () => { if (faseRef.current === 'revisar') escuchar('revisar'); });
  };
  const aplicarABorrador = (base, c) => {
    const nuevo = { ...base };
    if (c.cliente && nuevo.tipo !== 'producido') nuevo.cliente = c.cliente;
    if (c.servicio && nuevo.tipo !== 'producido') nuevo.servicio = c.servicio;
    if (c.total) nuevo.total = Number(c.total);
    if (c.fecha) nuevo.fecha = c.fecha;
    if (c.hora && nuevo.tipo !== 'producido') nuevo.hora = c.hora;
    if (c.cantidad && nuevo.tipo === 'producido') nuevo.cantidad = Number(c.cantidad);
    return nuevo;
  };
  responderRevisionRef.current = (frase) => {
    const base = datosRef.current;
    if (!base) return;
    cambiarModo('pausa');
    const n = normalizar(frase);
    if (/\b(cancela\w*|olvidalo|dejalo|mejor no|no lo guardes|borralo|nada)\b/.test(n)) { cerrarRef.current(); return; }
    const local = leerCambios(frase);
    const tieneCambio = Object.keys(local).length > 0 || /\b(cambi\w*|corrig\w*|pon\w*|no era|era|es|mejor|modific\w*|el cliente|la hora|el valor|el precio|el servicio|la fecha)\b/.test(n);
    const dijoSi = /\b(si|dale|guarda\w*|guardalo|registra\w*|listo|correcto|perfecto|ok|okey|eso|confirm\w*|de una|hazlo|claro|exacto|asi esta bien|esta bien|bien)\b/.test(n);
    if (dijoSi && !Object.keys(local).length && !/\b(cambi\w*|corrig\w*|no era)\b/.test(n)) { setFase('asignando'); return; }
    if (/^\s*no\s*$/.test(n)) {
      setTexto('');
      fijarPregunta('¿Qué quieres cambiar? Por ejemplo: «el valor a 60 mil» o «la hora a las 5».');
      hablar('¿Qué quieres cambiar?', () => { if (faseRef.current === 'revisar') escuchar('revisar'); });
      return;
    }
    if (!tieneCambio) {
      setTexto('');
      fijarPregunta('No te entendí. Di «sí» para guardar, o qué cambio: «el valor a 60 mil», «el cliente es Luis».');
      hablar('No te entendí. ¿Lo guardo o qué cambio?', () => { if (faseRef.current === 'revisar') escuchar('revisar'); });
      return;
    }
    // La IA interpreta el cambio pedido sobre el borrador.
    setFase('entendiendo');
    const { servicios: sv, clientes: cl } = ctxRef.current;
    const quien = base.tipo === 'producido' ? 'el producido del día' : `el registro de ${base.cliente}`;
    Promise.race([entenderDictado(`edita ${quien}: ${frase}`, { servicios: sv, clientes: cl }).catch(() => null), new Promise((r) => setTimeout(() => r(null), 3500))])
      .then((ia) => {
        const cambios = { ...local, ...(ia && ia.fuente === 'ia' && ia.accion === 'editar' ? ia.cambios : {}) };
        if (!Object.keys(cambios).length) {
          setDatos(base); setFase('revisar'); setTexto('');
          fijarPregunta('No entendí qué cambiar. Dime, por ejemplo: «el valor a 60 mil», o «sí» para guardar.');
          hablar('No entendí qué cambiar. ¿Me lo dices de otra forma?', () => { if (faseRef.current === 'revisar') escuchar('revisar'); });
          return;
        }
        revisarRef.current(aplicarABorrador(base, cambios), true);
      });
  };
  hablarYEscucharRef.current = (m) => hablar(preguntaRef.current, () => { if (faseRef.current !== 'cerrado') escuchar(m); });
  const cerrarRef = useRef(() => {});

  // ¡Lo llamaron! Reacción inmediata.
  const activar = useCallback((resto) => {
    modo.current = 'dictado';
    setEsperandoHey(false);
    setTexto(resto || '');
    setDatos(null); setAviso(''); fijarPregunta(''); setGuardadoId(''); setProgreso(0);
    setFase('escuchando');
    vibrar([15, 30, 15]); // sin sonido: en iPhone un sonido corta el micrófono
    anotar('¡ACTIVADO!');
  }, [anotar]);

  // ---------- Reconocimiento de voz: una sola sesión que se mantiene abierta ----------
  const escuchar = useCallback((nuevoModo, forzar = false) => {
    if (!Reconocedor) return;
    // Si ya está escuchando (o arrancando), solo se cambia el modo.
    if (!forzar && rec.current && (vivo.current || Date.now() - arrancando.current < 2500)) { cambiarModo(nuevoModo); return; }
    const viejo = rec.current;
    rec.current = null;
    try { viejo?.abort(); } catch { /* */ }
    const r = new Reconocedor();
    r.lang = idioma.current;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 3;
    rec.current = r;
    todoTexto.current = '';
    cambiarModo(nuevoModo);
    arrancando.current = Date.now();
    const conToque = Boolean(navigator.userActivation?.isActive);
    const esta = () => rec.current === r;

    const marcarVivo = () => { if (esta() && !vivo.current) { vivo.current = true; setOyendo(true); setAvisoMic(''); anotar('micrófono abierto'); } };
    r.onstart = marcarVivo;
    r.onaudiostart = marcarVivo;
    r.onspeechstart = () => { if (esta()) anotar('voz detectada'); };
    // El teléfono notó que se dejó de hablar: se actúa ya.
    r.onspeechend = () => {
      if (!esta()) return;
      anotar('dejó de hablar');
      if (!['dictado', 'respuesta', 'confirmar', 'elegir', 'revisar'].includes(modo.current) || !(dictado.current || '').trim()) return;
      clearTimeout(silencio.current);
      silencio.current = setTimeout(() => { silencio.current = null; dispararRef.current(); }, 300);
    };
    r.onresult = (e) => {
      if (!esta()) return;
      marcarVivo();
      // Todo lo que va oyendo esta sesión, como un solo texto (el iPhone a veces repite la frase en cada parte).
      const partes = []; const alternativas = [];
      for (let k = 0; k < e.results.length; k++) {
        partes.push(e.results[k][0]?.transcript || '');
        for (let a = 1; a < e.results[k].length; a++) alternativas.push(e.results[k][a].transcript);
      }
      const todo = partes.join(' ').replace(/\s+/g, ' ').trim();
      if (todo.length < desde.current) desde.current = 0; // el teléfono empezó un texto nuevo
      todoTexto.current = todo;
      const nuevo = todo.slice(desde.current).trim();
      anotar(`oye: «${nuevo.slice(-80)}»`);
      const cerrada = Boolean(e.results[e.results.length - 1]?.isFinal);

      if (modo.current === 'hey') {
        // Marco de luz: VISARKA está atento a lo que se dice.
        setVozCerca(true); setOido(nuevo.split(' ').slice(-9).join(' ')); clearTimeout(vozT.current); vozT.current = setTimeout(() => { setVozCerca(false); setOido(''); }, 1800);
        let resto = despuesDeActivacion(nuevo);
        if (resto == null) for (const alt of alternativas) { resto = despuesDeActivacion(alt); if (resto != null) break; }
        if (resto == null) {
          // Sin «Hey VISARKA»: lo que ya terminó se descarta para no crecer sin fin.
          if (cerrada && nuevo.length > 300) desde.current = todo.length;
          return;
        }
        activar(resto.trim());
      }
      if (['dictado', 'respuesta', 'confirmar', 'elegir', 'revisar'].includes(modo.current)) {
        let frase;
        if (modo.current === 'dictado') {
          frase = despuesDeActivacion(nuevo);
          if (frase == null) for (const alt of alternativas) { frase = despuesDeActivacion(alt); if (frase != null) break; }
          if (frase == null) frase = nuevo;
        } else frase = nuevo;
        frase = frase.trim();
        // El iPhone repite el mismo texto mientras hay silencio: solo cuenta como «sigue hablando» si cambió.
        const comparable = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        const cambio = comparable(frase) !== comparable(dictado.current);
        if (frase) dictado.current = frase;
        if (!frase) return;
        const np = frase.split(/\s+/).filter(Boolean).length;
        if (np > maxPal.current) { maxPal.current = np; ultimoCrece.current = Date.now(); }
        if (!cambio && silencio.current && !cerrada) return;
        setTexto(frase);
        setNivel((n) => (n + 1) % 1000);
        clearTimeout(silencio.current);
        silencio.current = setTimeout(() => { silencio.current = null; dispararRef.current(); }, cerrada ? SILENCIO_FINAL_MS : (modo.current === 'dictado' ? SILENCIO_MS : 650));
      }
    };
    r.onerror = (e) => {
      if (!esta()) return;
      anotar(`error: ${e.error}`);
      if (e.error === 'language-not-supported' && idioma.current !== 'es-ES') {
        idioma.current = 'es-ES';
        rec.current = null;
        const m = modo.current;
        setTimeout(() => escuchar(m), 100);
        return;
      }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        const m = modo.current;
        rec.current = null;
        vivo.current = false; setOyendo(false);
        modo.current = m === 'hey' ? 'apagado' : m;
        try {
          if (conToque) {
            if (ES_IPHONE && NAVEGADOR) setAvisoMic(`En iPhone, ${NAVEGADOR} no deja que las páginas usen la voz. Abre visarka.com en Safari para registrar por voz.`);
            else setAvisoMic(e.error === 'service-not-allowed'
              ? 'Activa el dictado del teléfono: Ajustes › General › Teclado › Activar Dictado. Luego toca la pantalla.'
              : 'El micrófono está bloqueado para visarka.com. En Safari toca «aA» › Configuración del sitio web › Micrófono › Permitir, y luego toca la pantalla.');
          }
        } catch { /* */ }
        if (m === 'dictado' || m === 'respuesta') {
          setAviso(e.error === 'service-not-allowed'
            ? 'Activa el dictado del teléfono (Ajustes › General › Teclado › Activar Dictado) y abre VISARKA en Safari.'
            : 'Permite el micrófono para VISARKA y vuelve a intentarlo.');
          setFase('error');
        }
      }
    };
    r.onend = () => {
      if (!esta()) return;
      anotar('el teléfono cerró la escucha');
      vivo.current = false; setOyendo(false);
      rec.current = null;
      // El teléfono cerró porque se dejó de hablar: lo oído se procesa ya (al reabrir se perdería).
      if (['dictado', 'respuesta', 'confirmar', 'elegir', 'revisar'].includes(modo.current) && (dictado.current || '').trim()) {
        clearTimeout(silencio.current); silencio.current = null;
        anotar('procesa al cerrar');
        dispararRef.current();
      }
      const m = modo.current;
      if (m === 'apagado') return;
      // Se intenta reabrir; si el teléfono no deja, el próximo toque la reabre.
      const ahora = Date.now();
      reinicios.current = reinicios.current.filter((t) => ahora - t < 10000).concat(ahora);
      const espera = reinicios.current.length > 6 ? 4000 : 150;
      setTimeout(() => {
        if (rec.current || modo.current === 'apagado' || (m === 'hey' && !heyRef.current)) return;
        escuchar(m === 'pausa' ? 'pausa' : m);
      }, espera);
    };
    try { r.start(); anotar(`escuchando (${r.lang})${conToque ? ' con toque' : ' sin toque'}`); } catch (err) { anotar(`no arrancó: ${err?.message || err}`); }
  }, [cambiarModo, activar, anotar, procesar, completarRespuesta]);

  // Modo «Hey VISARKA»: escucha en espera mientras el panel está abierto.
  useEffect(() => {
    if (!hey || oculto || !Reconocedor) { if (modo.current === 'hey') detener(); return undefined; }
    if (fase === 'cerrado' && modo.current !== 'hey') escuchar('hey');
    return undefined;
  }, [hey, fase, oculto, escuchar, detener]);
  useEffect(() => () => detener(), [detener]);
  // El iPhone solo deja abrir el micrófono con un toque: cada toque lo reabre si está cerrado.
  useEffect(() => {
    if (!hey || oculto || !Reconocedor) return undefined;
    const arrancar = () => {
      if (!heyRef.current || vivo.current) return;
      if (rec.current && Date.now() - arrancando.current < 2500) return;
      escuchar(faseRef.current === 'cerrado' ? 'hey' : (modo.current === 'apagado' ? 'pausa' : modo.current));
    };
    const eventos = ['touchend', 'click', 'mousedown', 'keydown'];
    eventos.forEach((ev) => window.addEventListener(ev, arrancar, true));
    return () => eventos.forEach((ev) => window.removeEventListener(ev, arrancar, true));
  }, [hey, oculto, escuchar]);
  // Encender o apagar desde el menú del panel.
  useEffect(() => {
    const cambio = (e) => {
      const v = false; void e;
      setHey(v);
      try { localStorage.setItem(CLAVE_HEY, v ? '1' : '0'); sessionStorage.removeItem('vk-hey-sin-permiso'); } catch { /* */ }
      if (!v) detener(); else if (faseRef.current === 'cerrado') escuchar('hey');
    };
    window.addEventListener('vk-hey-visarka', cambio);
    return () => window.removeEventListener('vk-hey-visarka', cambio);
  }, [detener, escuchar]);
  // Al ocultar la app se suelta el micrófono; al volver, se retoma.
  useEffect(() => {
    const vis = () => { if (document.hidden) detener(); else if (heyRef.current && faseRef.current === 'cerrado') escuchar('hey'); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [detener, escuchar]);

  // El botón flotante del asistente abre la escucha (es un toque: el iPhone deja abrir el micrófono).
  const abrirRef = useRef(() => {});
  useEffect(() => {
    window.__vozVisaLista = Boolean(Reconocedor);
    const abrir = () => abrirRef.current();
    window.addEventListener('vk-abrir-voz', abrir);
    return () => { window.__vozVisaLista = false; window.removeEventListener('vk-abrir-voz', abrir); };
  }, []);
  const abrirDictado = () => {
    setTexto(''); setDatos(null); setAviso(''); fijarPregunta(''); setGuardadoId(''); setProgreso(0);
    setFase('escuchando');
    vibrar(20);
    escuchar('dictado');
  };
  const cerrar = () => {
    pendiente.current = null;
    setGestion(null);
    try { SINTESIS?.cancel(); } catch { /* */ } setHablando(false);
    setFase('cerrado');
    if (heyRef.current) escuchar('hey'); else detener();
  };
  cerrarRef.current = cerrar;
  abrirRef.current = () => { if (faseRef.current === 'cerrado' || faseRef.current === 'listo' || faseRef.current === 'gestionado' || faseRef.current === 'error') abrirDictado(); else cerrar(); };
  // Lo dicho se procesa apenas se deja de hablar.
  // Lo dictado en la pantalla de escucha siempre se procesa (sin depender del modo del micrófono).
  const textoDictado = () => (dictado.current || despuesDeActivacion(textoRef.current) || textoRef.current || '').trim();
  const procesarSeguro = (frase) => {
    if (procesando.current) return;
    procesando.current = true;
    Promise.resolve().then(() => procesar(frase)).catch((err) => {
      setAviso(`No pude registrarlo (${err?.message || err}). Toca «Repetir» o regístralo a mano.`);
      setFase('error');
    }).finally(() => { procesando.current = false; });
  };
  dispararRef.current = () => {
    if (faseRef.current === 'escuchando') { const f = textoDictado(); if (f) procesarSeguro(f); return; }
    const final = (dictado.current || '').trim();
    if (!final) return;
    const m = modo.current;
    if (m === 'respuesta') completarRespuesta(final);
    else if (m === 'confirmar') decidirRef.current(final);
    else if (m === 'elegir') elegirVozRef.current(final);
    else if (m === 'revisar') responderRevisionRef.current(final);
    else if (m === 'dictado') procesar(final);
  };
  const terminarYa = () => {
    clearTimeout(silencio.current);
    if (faseRef.current === 'escuchando') { const f = textoDictado(); if (f) procesarSeguro(f); return; }
    const frase = (dictado.current || texto).trim();
    if (!frase) return;
    if (modo.current === 'confirmar') decidirRef.current(frase);
    else if (modo.current === 'elegir') elegirVozRef.current(frase);
    else if (modo.current === 'revisar') responderRevisionRef.current(frase);
    else if (modo.current === 'respuesta') completarRespuesta(frase); else procesar(frase);
  };

  // Vigía: si el teléfono sigue mandando el mismo texto (iPhone), se da por terminado
  // cuando no llegan palabras nuevas.
  useEffect(() => {
    if (fase !== 'escuchando' && fase !== 'preguntando' && fase !== 'confirmar' && fase !== 'revisar') return undefined;
    const id = setInterval(() => {
      const m = modo.current;
      // En la pantalla de escucha: si hay texto y no llegan palabras nuevas, se procesa.
      if (fase === 'escuchando') {
        if ((textoRef.current || dictado.current || '').trim() && Date.now() - ultimoCrece.current > SILENCIO_MS + 500) {
          clearTimeout(silencio.current); silencio.current = null;
          dispararRef.current();
        }
        return;
      }
      if (!['dictado', 'respuesta', 'confirmar', 'elegir', 'revisar'].includes(m) || !(dictado.current || '').trim()) return;
      if (Date.now() - ultimoCrece.current > (m === 'dictado' ? SILENCIO_MS + 500 : 1000)) {
        clearTimeout(silencio.current); silencio.current = null;
        dispararRef.current();
      }
    }, 200);
    return () => clearInterval(id);
  }, [fase]);

  // Visa confirma en voz alta lo que hizo.
  useEffect(() => {
    if (fase === 'listo' && datos) {
      hablar(datos.tipo === 'producido'
        ? `Listo. Registré el producido ${datos.fecha === fechaISO(new Date()) ? 'de hoy' : `del ${fechaBonita(datos.fecha).toLowerCase()}`}: ${dineroHablado(datos.total)} en ${datos.cantidad} ${Number(datos.cantidad) === 1 ? 'servicio' : 'servicios'}.`
        : `Listo. Registré a ${datos.cliente}, ${dineroHablado(datos.total)}${datos.hora ? `, a ${horaHablada(datos.hora)}` : ''}.`);
    } else if (fase === 'gestionado' && gestionRef.current) {
      const g = gestionRef.current;
      hablar(g.accion === 'eliminar' ? `Listo. Eliminé ${g.hechos === 1 ? 'el registro' : `${g.hechos} registros`}.` : `Listo. Actualicé el registro de ${nombreDe(g.antes)}.`);
    } else if (fase === 'error' && aviso) {
      hablar(/^No entendí un registro/.test(aviso) ? 'No te entendí. ¿Me lo repites?' : aviso);
    }
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si al abrir la escucha no llega nada en 4 s, se avisa (y un toque la reabre).
  useEffect(() => {
    setSinVoz(false);
    if ((fase !== 'escuchando' && fase !== 'preguntando' && fase !== 'confirmar' && fase !== 'revisar') || texto) return undefined;
    const t = setTimeout(() => { setSinVoz(true); anotar('sin voz en 4 s'); }, 4000);
    return () => clearTimeout(t);
  }, [fase, texto, anotar]);

  // ---------- Asignar (animación con porcentaje) y guardar ----------
  useEffect(() => {
    if (fase !== 'asignando') return undefined;
    setProgreso(0);
    const t0 = performance.now(); const dur = 1300;
    let id;
    const paso = (t) => {
      const p = Math.min(100, Math.round(((t - t0) / dur) * 100));
      setProgreso(p);
      if (p < 100) id = requestAnimationFrame(paso); else setFase('guardando');
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [fase]);

  useEffect(() => {
    if (fase !== 'guardando' || !datos) return;
    const user = auth.currentUser;
    if (!user) { setAviso('Tu sesión se cerró. Entra de nuevo.'); setFase('error'); return; }
    const pendienteIa = iaRef.current;
    if (pendienteIa) {
      // Se espera a la IA como máximo 2,5 s desde que se terminó de hablar; luego se guarda.
      iaRef.current = null;
      const tope = Math.max(0, 2500 - (Date.now() - pendienteIa.desde));
      Promise.race([pendienteIa.promesa, new Promise((r) => setTimeout(() => r(null), tope))]).then((ia) => {
        const mejor = ia && ia.entendido && ia.fuente === 'ia' && datos.tipo === 'producido' ? {
          ...datos,
          total: ia.tipo === 'producido' && Number(ia.total) > 0 ? Number(ia.total) : datos.total,
          cantidad: ia.tipo === 'producido' && Number(ia.cantidad) > 0 ? Number(ia.cantidad) : datos.cantidad,
          fecha: ia.fecha || datos.fecha,
        } : ia && ia.entendido && ia.fuente === 'ia' && ia.tipo !== 'producido' ? {
          ...datos,
          cliente: ia.cliente || datos.cliente,
          servicio: ia.servicio || datos.servicio,
          total: Number(ia.total) > 0 ? Number(ia.total) : datos.total,
          fecha: ia.fecha || datos.fecha,
          hora: ia.hora || datos.hora,
        } : { ...datos };
        setDatos(mejor);
      });
      return;
    }
    const { porcentaje: pct, servicios: sv } = ctxRef.current;
    const porc = Number(pct) > 0 ? Number(pct) : 35;
    const deCatalogo = sv.find((s) => normalizar(s.nombre) === normalizar(datos.servicio || ''));
    const cant = Number(datos.cantidad) || 1;
    const item = datos.tipo === 'producido' ? {
      barberId: user.uid,
      barberEmail: user.email || '',
      cliente: 'Producido del día',
      servicio: `Producido total del día · ${cant} ${cant === 1 ? 'servicio' : 'servicios'}`,
      total: Number(datos.total),
      ganancias: Math.round((Number(datos.total) * porc) / 100),
      porcentaje: true,
      porcentajeValor: porc,
      cantidadServicios: cant,
      esProducidoDia: true,
      fecha: datos.fecha,
      hora: new Date().toTimeString().slice(0, 5),
      registradoPorVoz: true,
      createdAt: new Date().toISOString(),
    } : {
      barberId: user.uid,
      barberEmail: user.email || '',
      cliente: datos.cliente,
      clienteTelefono: '',
      clienteEmail: '',
      servicio: datos.servicio,
      total: Number(datos.total),
      ganancias: Math.round((Number(datos.total) * porc) / 100),
      porcentaje: true,
      porcentajeValor: porc,
      fecha: datos.fecha,
      hora: datos.hora || new Date().toTimeString().slice(0, 5),
      duracion: Number(deCatalogo?.duracion) || 30,
      registradoPorVoz: true,
      createdAt: new Date().toISOString(),
    };
    // Si el mismo registro ya se guardó por voz hace un momento, no se duplica.
    const repetido = (registrosRef.current || []).find((r) => r.registradoPorVoz && r.cliente === item.cliente && Number(r.total) === item.total
      && r.fecha === item.fecha && (item.esProducidoDia || r.hora === item.hora) && Date.now() - Date.parse(r.createdAt || 0) < 120000);
    if (repetido) { setGuardadoId(''); setFase('listo'); anotar('ya estaba registrado'); return; }
    addDoc(collection(db, 'wallet'), item)
      .then((ref) => { setGuardadoId(ref.id); setFase('listo'); if (!ES_IPHONE) tono([659, 880, 1175], 0.1); vibrar([20, 40, 20]); })
      .catch(() => { setAviso('No se pudo guardar. Revisa tu conexión e intenta de nuevo.'); setFase('error'); });
  }, [fase, datos]);

  // Eliminar o editar: animación con porcentaje mientras se hace de verdad.
  useEffect(() => {
    if (fase !== 'gestionando') return undefined;
    const g = gestionRef.current;
    if (!g) return undefined;
    let vivoEf = true;
    setProgreso(0);
    (async () => {
      try {
        if (g.accion === 'eliminar') {
          const respaldo = [];
          for (let i = 0; i < g.lista.length; i++) {
            const { id, ...datosR } = g.lista[i];
            await deleteDoc(doc(db, 'wallet', id));
            respaldo.push({ id, datos: datosR });
            if (vivoEf) setProgreso(Math.round(((i + 1) / g.lista.length) * 100));
          }
          if (vivoEf) setGestion({ ...g, respaldo, hechos: respaldo.length });
        } else {
          const t0 = Date.now();
          const cambios = Object.fromEntries(g.campos.map((k) => [k, g.despues[k]]));
          const anim = setInterval(() => vivoEf && setProgreso((p) => Math.min(95, p + 9)), 60);
          await updateDoc(doc(db, 'wallet', g.antes.id), { ...cambios, editadoPorVoz: true, editadoEn: new Date().toISOString() });
          await new Promise((r) => setTimeout(r, Math.max(0, 700 - (Date.now() - t0))));
          clearInterval(anim);
          if (vivoEf) { setProgreso(100); setGestion({ ...g, hechos: 1 }); }
        }
        if (vivoEf) { setFase('gestionado'); vibrar([20, 40, 20]); }
      } catch {
        if (vivoEf) { setAviso('No se pudo completar. Revisa tu conexión e intenta de nuevo.'); setFase('error'); }
      }
    })();
    return () => { vivoEf = false; };
  }, [fase]);
  useEffect(() => {
    if (fase !== 'gestionado') return undefined;
    const t = setTimeout(() => cerrar(), 6500);
    return () => clearTimeout(t);
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps
  const deshacerGestion = async () => {
    const g = gestionRef.current;
    if (!g) return;
    try {
      if (g.accion === 'eliminar') await Promise.all((g.respaldo || []).map((x) => setDoc(doc(db, 'wallet', x.id), x.datos)));
      else {
        const { id, ...antes } = g.antes;
        await updateDoc(doc(db, 'wallet', id), Object.fromEntries(g.campos.map((k) => [k, antes[k] ?? null])));
      }
    } catch { /* */ }
    cerrar();
  };

  // Se cierra solo unos segundos después de guardar.
  useEffect(() => {
    if (fase !== 'listo') return undefined;
    const t = setTimeout(() => cerrar(), 5200);
    return () => clearTimeout(t);
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  const deshacer = async () => {
    if (!guardadoId) return;
    try { await deleteDoc(doc(db, 'wallet', guardadoId)); } catch { /* */ }
    setGuardadoId('');
    cerrar();
  };

  if (!Reconocedor || oculto) return null;

  const porc = Number(porcentaje) > 0 ? Number(porcentaje) : 35;
  const filas = datos && datos.tipo === 'producido' ? [
    { Icono: Wallet, et: 'Registro', v: 'Producido' },
    { Icono: Scissors, et: 'Servicios', v: datos.cantidad ? `${datos.cantidad} ${datos.cantidad === 1 ? 'servicio' : 'servicios'}` : null },
    { Icono: Wallet, et: 'Total del día', v: datos.total ? pesos(datos.total) : null },
    { Icono: CalendarDays, et: 'Fecha', v: fechaBonita(datos.fecha) },
    { Icono: Percent, et: `Tu ganancia (${porc}%)`, v: datos.total ? pesos((Number(datos.total) * porc) / 100) : null },
  ] : datos ? [
    { Icono: User, et: 'Cliente', v: datos.cliente },
    { Icono: Scissors, et: 'Servicio', v: datos.servicio },
    { Icono: Wallet, et: 'Valor', v: pesos(datos.total) },
    { Icono: CalendarDays, et: 'Fecha', v: fechaBonita(datos.fecha) },
    { Icono: Clock, et: 'Hora', v: datos.hora ? hora12(datos.hora) : 'Ahora' },
    { Icono: Percent, et: `Tu ganancia (${porc}%)`, v: pesos((Number(datos.total) * porc) / 100) },
  ] : [];
  const escuchando = fase === 'escuchando' || fase === 'preguntando' || fase === 'confirmar' || fase === 'revisar';
  const pocos = (r) => `${r.esProducidoDia ? `${r.cantidadServicios || ''} serv.` : (r.servicio || '')}`.trim();

  return (
    <>
      {hey && fase === 'cerrado' && oyendo && (
        <>
          <span aria-hidden className={`vz-aurora ${vozCerca ? 'vz-aurora-on' : ''}`}><i /><i /><i /><i /></span>
          {vozCerca && oido && (
            <p aria-live="polite" className="vz-sube fixed z-[62] left-24 right-4 md:left-6 md:right-6 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] text-center text-[15px] font-bold text-slate-900/80 dark:text-white/85 pointer-events-none truncate">
              «{oido}» <span className="text-[11px] font-black text-blue-700/70 dark:text-cyan-200/80 uppercase tracking-wider block">Di «Ey Visa» y lo que quieres registrar</span>
            </p>
          )}
        </>
      )}
      {diagActivo.current && (
        <div className="fixed z-[95] left-2 right-2 top-2 rounded-2xl bg-slate-950/90 text-[11px] font-mono text-emerald-200 p-2.5 max-h-56 overflow-auto pointer-events-none">
          <p className="font-bold text-white">VOZ · {Reconocedor ? 'soportado' : 'NO soportado'} · {oyendo ? 'ESCUCHANDO' : 'cerrado'} · modo {modo.current} · {idioma.current}{typeof navigator !== 'undefined' && navigator.standalone ? ' · acceso directo' : ''} · {NAVEGADOR || (ES_IPHONE ? 'Safari' : 'otro')}</p>
          {diag.map((l, k) => <p key={k} className="truncate">{l}</p>)}
        </div>
      )}
      {hey && fase === 'cerrado' && avisoMic && !oyendo && (
        <div role="status" className="vz-sube fixed z-[60] left-3 right-3 bottom-[calc(10.5rem+env(safe-area-inset-bottom))] md:left-auto md:w-96 rounded-2xl bg-slate-900/95 text-white p-3.5 shadow-2xl flex items-start gap-3">
          <span className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 via-blue-600 to-violet-600 flex items-center justify-center shrink-0"><Mic size={17} /></span>
          <p className="text-[13px] font-semibold leading-snug flex-1">{avisoMic}</p>
          <button type="button" onClick={(ev) => { ev.stopPropagation(); setAvisoMic(''); }} className="text-xs font-black text-cyan-300 px-1 py-1 cursor-pointer">OK</button>
        </div>
      )}
      {hey && fase === 'cerrado' && (
        <span aria-hidden title={oyendo ? 'Di «Ey Visa»: te escucho' : 'Toca la pantalla para que «Ey Visa» escuche'}
          className={`vz-punto fixed z-[59] right-2 bottom-[calc(4.4rem+env(safe-area-inset-bottom))] md:bottom-3 ${oyendo ? 'vz-punto-on' : ''}`} />
      )}

      {fase !== 'cerrado' && createPortal(
        <div className="vz-capa fixed inset-0 z-[90] flex flex-col items-center justify-between text-white px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]" role="dialog" aria-label="Registro por voz">
          <div className="vz-fondo" aria-hidden />
          <span aria-hidden className={`vz-aurora vz-aurora-on vz-aurora-capa ${escuchando ? '' : 'vz-aurora-calma'} ${fase === 'listo' || fase === 'gestionado' ? 'vz-aurora-listo' : ''} ${gestion?.accion === 'eliminar' && fase !== 'gestionado' ? 'vz-aurora-borra' : ''}`}><i /><i /><i /><i /></span>
          <div className="relative w-full max-w-md flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-black ring-1 bg-cyan-400/15 ring-cyan-300/40 text-cyan-100">
              <span className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse" /> Visa
            </span>
            <button type="button" onClick={cerrar} aria-label="Cerrar" className="vk-presion w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/20 grid place-items-center cursor-pointer"><X size={18} /></button>
          </div>

          {/* Orbe */}
          <div className="relative flex flex-col items-center">
            <div className={`vz-orbe ${escuchando ? 'vz-orbe-oye' : ''} ${fase === 'entendiendo' || fase === 'buscando' ? 'vz-orbe-piensa' : ''} ${fase === 'asignando' || fase === 'guardando' || fase === 'gestionando' ? 'vz-orbe-asigna' : ''} ${fase === 'listo' || fase === 'gestionado' ? 'vz-orbe-listo' : ''} ${fase === 'error' ? 'vz-orbe-error' : ''}`}>
              <span className="vz-onda" /><span className="vz-onda vz-onda-2" /><span className="vz-onda vz-onda-3" />
              <span className="vz-giro" />
              <span className="vz-nucleo">
                {fase === 'listo' || fase === 'gestionado' ? <Check size={46} strokeWidth={3} className="vz-check" /> : (
                  <span className="vz-barras" key={nivel % 2}>{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}</span>
                )}
              </span>
              {(fase === 'listo' || fase === 'gestionado') && <span className="vz-estallido" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${i * 30}deg` }} />)}</span>}
            </div>
            <p className="mt-7 text-[11px] font-black tracking-[0.35em] text-cyan-200/90">
              {hablando ? 'VISA TE RESPONDE' : fase === 'revisar' ? '¿LO GUARDO?' : fase === 'escuchando' ? 'TE ESCUCHO' : fase === 'preguntando' ? 'UN DATO MÁS' : fase === 'buscando' ? 'BUSCANDO' : fase === 'confirmar' ? '¿CONFIRMAS?' : fase === 'gestionando' ? (gestion?.accion === 'eliminar' ? 'ELIMINANDO' : 'EDITANDO') : fase === 'gestionado' ? (gestion?.accion === 'eliminar' ? 'ELIMINADO' : 'EDITADO') : fase === 'entendiendo' ? 'ENTENDIENDO' : fase === 'asignando' ? 'ASIGNANDO' : fase === 'guardando' ? 'GUARDANDO' : fase === 'listo' ? 'REGISTRADO' : 'UPS'}
            </p>
          </div>

          {/* Contenido según la fase */}
          <div className="relative w-full max-w-md min-h-[15rem] flex flex-col justify-end">
            {(fase === 'escuchando' || fase === 'preguntando' || fase === 'entendiendo') && (
              <div className="text-center vz-sube">
                {fase === 'preguntando' && <p className="text-lg font-black text-white mb-2">{pregunta}</p>}
                <p className={`text-xl sm:text-2xl font-bold leading-snug min-h-[4.5rem] ${texto ? 'text-white' : 'text-white/45'}`}>
                  {texto || (fase === 'preguntando' ? 'Responde en voz alta…' : 'Ej.: «Registra a Pedro Gómez un corte VIP de 77 mil a las 4 de la tarde»')}
                </p>
                {sinVoz && !texto && fase !== 'entendiendo' && (
                  <button type="button" onClick={() => { setSinVoz(false); escuchar(fase === 'preguntando' ? 'respuesta' : 'dictado', true); }}
                    className="vk-presion mt-4 h-12 px-6 rounded-2xl bg-white text-slate-900 font-black text-sm inline-flex items-center gap-2 cursor-pointer">
                    <Mic size={16} /> No te oigo · toca y habla
                  </button>
                )}
                {fase !== 'entendiendo' && texto && (
                  <button type="button" onClick={terminarYa} className="vk-presion mt-5 h-12 px-6 rounded-2xl bg-white text-slate-900 font-black text-sm cursor-pointer">Listo, registrar</button>
                )}
              </div>
            )}

            {(fase === 'revisar' || fase === 'asignando' || fase === 'guardando' || fase === 'listo') && datos && (
              <div className="vz-tarjeta vz-sube">
                {texto && fase !== 'revisar' && <p className="text-[13px] font-semibold text-cyan-100/85 italic leading-snug mb-3 line-clamp-2">«{texto}»</p>}
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-black">{fase === 'listo' ? '¡Guardado en tus Finanzas!' : fase === 'revisar' ? 'Esto entendí:' : 'Asignando el registro…'}</p>
                  {fase !== 'revisar' && <p className="text-2xl font-black tabular-nums vz-porc">{fase === 'asignando' ? progreso : 100}%</p>}
                </div>
                {fase !== 'revisar' && (
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
                    <div className="h-full rounded-full vz-barra" style={{ width: `${fase === 'asignando' ? progreso : 100}%` }} />
                  </div>
                )}
                <ul className="space-y-1.5">
                  {filas.map(({ Icono, et, v }, i) => {
                    const lista = fase !== 'asignando' || progreso >= ((i + 1) / filas.length) * 92;
                    return (
                      <li key={et} className={`vz-fila ${lista ? 'vz-fila-lista' : ''}`}>
                        <span className="vz-fila-icono"><Icono size={15} /></span>
                        <span className="text-[11px] font-bold text-white/60 w-28 shrink-0">{et}</span>
                        <span className="text-sm font-black truncate flex-1 text-right">{lista ? v : '···'}</span>
                        <span className={`vz-ok ${lista ? 'vz-ok-si' : ''}`}><Check size={12} strokeWidth={3.5} /></span>
                      </li>
                    );
                  })}
                </ul>
                {fase === 'revisar' && (
                  <div className="mt-3 text-center">
                    <p className="text-[13px] font-bold text-cyan-100">{pregunta}</p>
                    {texto && <p className="mt-1 text-sm font-black text-white">«{texto}»</p>}
                  </div>
                )}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {fase === 'revisar' ? (
                    <>
                      <button type="button" onClick={cerrar} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black cursor-pointer">Cancelar</button>
                      <button type="button" onClick={() => { cambiarModo('pausa'); setFase('asignando'); }} className="vk-presion h-11 rounded-2xl bg-white text-slate-900 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Check size={15} /> Sí, guardar</button>
                    </>
                  ) : fase === 'listo' ? (
                    <>
                      <button type="button" onClick={deshacer} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Undo2 size={15} /> Deshacer</button>
                      <button type="button" onClick={abrirDictado} className="vk-presion h-11 rounded-2xl bg-white text-slate-900 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Mic size={15} /> Otro registro</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={cerrar} disabled={fase === 'guardando'} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black cursor-pointer disabled:opacity-40">Cancelar</button>
                      <button type="button" onClick={abrirDictado} disabled={fase === 'guardando'} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"><RotateCcw size={14} /> Repetir</button>
                    </>
                  )}
                </div>
              </div>
            )}

            {fase === 'buscando' && (
              <div className="text-center vz-sube">
                {texto && <p className="text-[15px] font-semibold text-cyan-100/85 italic leading-snug mb-3 line-clamp-2">«{texto}»</p>}
                <p className="text-base font-bold text-white/80">Buscando en tus registros…</p>
              </div>
            )}

            {gestion && (fase === 'confirmar' || ((fase === 'gestionando' || fase === 'gestionado') && gestion.accion === 'eliminar')) && (
              <div className="vz-tarjeta vz-sube">
                <div className="flex items-center justify-between mb-3 gap-2">
                  <p className="text-sm font-black inline-flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-500 to-fuchsia-600 grid place-items-center"><Trash2 size={14} /></span>
                    {fase === 'gestionado' ? `¡${gestion.hechos} ${gestion.hechos === 1 ? 'registro eliminado' : 'registros eliminados'}!` : `Eliminar ${gestion.titulo}`}
                  </p>
                  {fase !== 'confirmar' && <p className="text-2xl font-black tabular-nums vz-porc">{fase === 'gestionado' ? 100 : progreso}%</p>}
                </div>
                {fase !== 'confirmar' && (
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
                    <div className="h-full rounded-full vz-barra vz-barra-borra" style={{ width: `${fase === 'gestionado' ? 100 : progreso}%` }} />
                  </div>
                )}
                <ul className="space-y-1.5 max-h-52 overflow-auto pr-0.5">
                  {gestion.lista.map((r, i) => {
                    const ido = fase !== 'confirmar' && progreso >= ((i + 1) / gestion.lista.length) * 100;
                    return (
                      <li key={r.id} className={`vz-fila vz-fila-lista ${ido ? 'vz-fila-ida' : ''}`}>
                        <span className="vz-fila-icono"><User size={14} /></span>
                        <span className="text-sm font-black truncate flex-1">{nombreDe(r)}</span>
                        <span className="text-[11px] font-bold text-white/55 truncate max-w-[6.5rem]">{pocos(r)}</span>
                        <span className="text-[12px] font-black tabular-nums">{pesos(r.total)}</span>
                      </li>
                    );
                  })}
                </ul>
                {fase === 'confirmar' && (
                  <>
                    <p className="mt-3 text-center text-[13px] font-bold text-cyan-100">{pregunta}</p>
                    {texto && <p className="mt-1 text-center text-sm font-black text-white">«{texto}»</p>}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button type="button" onClick={cerrar} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black cursor-pointer">No, cancelar</button>
                      <button type="button" onClick={() => { cambiarModo('pausa'); ejecutarEliminacion(); }} className="vk-presion h-11 rounded-2xl bg-gradient-to-r from-rose-500 to-fuchsia-600 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Trash2 size={15} /> Sí, eliminar</button>
                    </div>
                  </>
                )}
                {fase === 'gestionado' && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" onClick={deshacerGestion} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Undo2 size={15} /> Deshacer</button>
                    <button type="button" onClick={cerrar} className="vk-presion h-11 rounded-2xl bg-white text-slate-900 text-sm font-black cursor-pointer">Listo</button>
                  </div>
                )}
              </div>
            )}

            {gestion && gestion.accion === 'editar' && (fase === 'preguntando' || fase === 'gestionando' || fase === 'gestionado') && (
              <div className="vz-tarjeta vz-sube">
                <div className="flex items-center justify-between mb-3 gap-2">
                  <p className="text-sm font-black inline-flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 grid place-items-center"><PencilLine size={14} /></span>
                    {fase === 'gestionado' ? '¡Registro actualizado!' : fase === 'gestionando' ? 'Editando el registro…' : gestion.eligiendo ? '¿Cuál edito?' : `Editar a ${nombreDe(gestion.elegido)}`}
                  </p>
                  {fase !== 'preguntando' && <p className="text-2xl font-black tabular-nums vz-porc">{fase === 'gestionado' ? 100 : progreso}%</p>}
                </div>
                {fase !== 'preguntando' && (
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
                    <div className="h-full rounded-full vz-barra" style={{ width: `${fase === 'gestionado' ? 100 : progreso}%` }} />
                  </div>
                )}
                {fase === 'preguntando' ? (
                  <>
                    <p className="text-[12px] font-bold text-white/60 mb-1.5">{gestion.eligiendo ? 'Dímelo o toca el que quieres editar:' : 'Este es el registro:'}</p>
                    <ul className="space-y-1.5 max-h-40 overflow-auto">
                      {gestion.lista.slice(0, 6).map((r) => (
                        <li key={r.id}>
                          <button type="button" onClick={() => (gestion.eligiendo ? elegirRef.current(r) : setGestion({ ...gestion, elegido: r }))} className={`vz-fila vz-fila-lista w-full text-left cursor-pointer ${!gestion.eligiendo && gestion.elegido.id === r.id ? 'ring-2 ring-cyan-300/80' : ''}`}>
                            {gestion.eligiendo && <span className="w-6 h-6 rounded-full bg-white/15 grid place-items-center text-[11px] font-black shrink-0">{gestion.lista.indexOf(r) + 1}</span>}
                            <span className="text-sm font-black truncate flex-1">{nombreDe(r)}</span>
                            <span className="text-[11px] font-bold text-white/55">{fechaBonita(String(r.fecha || '').slice(0, 10))}{r.hora ? ` · ${hora12(r.hora)}` : ''}</span>
                            <span className="text-[12px] font-black tabular-nums">{pesos(r.total)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : gestion.antes && (
                  <ul className="space-y-1.5">
                    <li className="vz-fila vz-fila-lista"><span className="vz-fila-icono"><User size={14} /></span><span className="text-sm font-black truncate flex-1">{nombreDe(gestion.antes)}</span><span className="text-[11px] font-bold text-white/55">{fechaBonita(String(gestion.antes.fecha || '').slice(0, 10))}</span></li>
                    {gestion.campos.filter((k) => k !== 'ganancias').map((k) => {
                      const et = { cliente: 'Cliente', servicio: 'Servicio', total: 'Valor', fecha: 'Fecha', hora: 'Hora', cantidadServicios: 'Servicios' }[k];
                      const ver = (v) => (k === 'total' ? pesos(v) : k === 'hora' ? hora12(v) : k === 'fecha' ? fechaBonita(String(v).slice(0, 10)) : String(v ?? '—'));
                      return (
                        <li key={k} className="vz-fila vz-fila-lista">
                          <span className="text-[11px] font-bold text-white/60 w-16 shrink-0">{et}</span>
                          <span className="text-[12px] font-bold text-white/45 line-through truncate">{ver(gestion.antes[k])}</span>
                          <ArrowRight size={13} className="shrink-0 text-cyan-200" />
                          <span className="text-sm font-black truncate flex-1 text-right">{ver(gestion.despues[k])}</span>
                          <span className="vz-ok vz-ok-si"><Check size={12} strokeWidth={3.5} /></span>
                        </li>
                      );
                    })}
                    {gestion.campos.includes('ganancias') && (
                      <li className="vz-fila vz-fila-lista"><span className="vz-fila-icono"><Percent size={14} /></span><span className="text-[11px] font-bold text-white/60 flex-1">Tu ganancia</span><span className="text-sm font-black">{pesos(gestion.despues.ganancias)}</span></li>
                    )}
                  </ul>
                )}
                {fase === 'gestionado' && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" onClick={deshacerGestion} className="vk-presion h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"><Undo2 size={15} /> Deshacer</button>
                    <button type="button" onClick={cerrar} className="vk-presion h-11 rounded-2xl bg-white text-slate-900 text-sm font-black cursor-pointer">Listo</button>
                  </div>
                )}
              </div>
            )}

            {fase === 'error' && (
              <div className="text-center vz-sube">
                <p className="text-base font-bold text-white/90">{aviso}</p>
                <button type="button" onClick={abrirDictado} className="vk-presion mt-5 h-12 px-6 rounded-2xl bg-white text-slate-900 font-black text-sm inline-flex items-center gap-2 cursor-pointer"><Mic size={16} /> Intentar de nuevo</button>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

// Para pruebas: entender sin red.
export { entenderLocal };
