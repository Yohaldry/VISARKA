import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../../components/firebase';
import {
  Users, Copy, Check, Share2, ChevronRight, ChevronDown, X, GitBranch, Layers, Zap, Sprout, Network, Crown, Mail, CalendarDays,
} from 'lucide-react';

const clave = (t = '') => String(t).trim().toLowerCase();
const nombreDe = (p = {}) => [p.nombre, p.apellido].filter(Boolean).join(' ').trim() || p.displayName || (p.email || '').split('@')[0] || 'Colega';
const inicialesDe = (t = '') => t.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'V';
const conectado = (p) => p.activodomicilios === true || p.activoEnLinea === true;
const fechaUnion = (p) => {
  const f = p.createdAt?.toDate ? p.createdAt.toDate() : p.createdAt ? new Date(p.createdAt) : null;
  return f && !Number.isNaN(f.getTime()) ? f.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};
const TONOS = ['from-emerald-500 to-teal-500', 'from-teal-500 to-cyan-500', 'from-green-500 to-emerald-600', 'from-lime-500 to-green-600', 'from-cyan-500 to-sky-500'];

const Avatar = ({ p, tam = 'w-11 h-11', texto = 'text-sm', nivel = 0 }) => (
  <span className={`relative ${tam} shrink-0`}>
    <span className={`absolute inset-0 rounded-2xl overflow-hidden bg-gradient-to-br ${TONOS[nivel % TONOS.length]} text-white font-black ${texto} flex items-center justify-center`}>
      {p.foto ? <img src={p.foto} alt="" className="w-full h-full object-cover" loading="lazy" /> : inicialesDe(nombreDe(p))}
    </span>
    {conectado(p) && <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-white" title="Conectado" />}
  </span>
);

// Nodo del árbol con sus invitados (colapsable).
function Nodo({ nodo, nivel, abiertos, alternar, elegir, ultimo }) {
  const abierto = abiertos.has(nodo.id);
  const hijos = nodo.hijos;
  return (
    <li className="relative pl-3.5 sm:pl-6">
      {/* conectores */}
      <span className={`absolute left-0 top-0 w-px bg-emerald-200 ${ultimo ? 'h-7' : 'h-full'}`} />
      <span className="absolute left-0 top-7 w-3 sm:w-5 h-px bg-emerald-200" />
      <div className="vk-aparecer flex items-center gap-2 py-1.5">
        <button type="button" onClick={() => elegir(nodo)} className="vk-presion flex-1 min-w-0 flex items-center gap-2.5 bg-white ring-1 ring-emerald-100 hover:ring-emerald-300 rounded-2xl p-2 pr-3 text-left shadow-sm cursor-pointer">
          <Avatar p={nodo.p} tam="w-10 h-10" texto="text-xs" nivel={nivel} />
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-extrabold text-slate-900 truncate">{nombreDe(nodo.p)}</span>
            <span className="block text-[11px] text-slate-500 truncate">Nivel {nivel} · {nodo.total ? `${nodo.total} en su red` : 'Sin invitados'}</span>
          </span>
          {nodo.hijos.length > 0 && <span className="shrink-0 text-[11px] font-black text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">+{nodo.hijos.length}</span>}
        </button>
        {hijos.length > 0 && (
          <button type="button" onClick={() => alternar(nodo.id)} aria-label={abierto ? 'Ocultar invitados' : 'Ver invitados'} aria-expanded={abierto}
            className={`vk-presion w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-colors ${abierto ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-700'}`}>
            <ChevronDown size={17} className={`transition-transform duration-300 ${abierto ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
      {abierto && hijos.length > 0 && (
        <ul>
          {hijos.map((h, i) => <Nodo key={h.id} nodo={h} nivel={nivel + 1} abiertos={abiertos} alternar={alternar} elegir={elegir} ultimo={i === hijos.length - 1} />)}
        </ul>
      )}
    </li>
  );
}

export default function Comunidad() {
  const [miCorreo, setMiCorreo] = useState(auth.currentUser?.email || '');
  const [profesionales, setProfesionales] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [foco, setFoco] = useState([]); // camino de ids desde mí hasta la rama que estoy viendo
  const [abiertos, setAbiertos] = useState(() => new Set());
  const [detalle, setDetalle] = useState(null);

  useEffect(() => onAuthStateChanged(auth, (u) => setMiCorreo(u?.email || '')), []);
  useEffect(() => onSnapshot(collection(db, 'profesionales'), (s) => setProfesionales(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setProfesionales([])), []);

  const linkReferido = miCorreo ? `${window.location.origin}/panelprofesionales?register=true&ref=${encodeURIComponent(miCorreo)}` : '';

  // Árbol de referidos a partir del campo "ref" (correo de quien invitó).
  const { arbol, yo, porNivel, ramas } = useMemo(() => {
    const lista = profesionales || [];
    const porRef = new Map();
    lista.forEach((p) => {
      const r = clave(p.ref);
      if (!r) return;
      if (!porRef.has(r)) porRef.set(r, []);
      porRef.get(r).push(p);
    });
    const visto = new Set();
    const construir = (p, profundidad) => {
      visto.add(p.id);
      const hijos = profundidad > 8 ? [] : (porRef.get(clave(p.email)) || [])
        .filter((h) => !visto.has(h.id) && clave(h.email) !== clave(p.email))
        .map((h) => construir(h, profundidad + 1))
        .sort((a, b) => b.total - a.total || nombreDe(a.p).localeCompare(nombreDe(b.p)));
      return { id: p.id, p, hijos, total: hijos.reduce((a, h) => a + 1 + h.total, 0) };
    };
    const mio = lista.find((p) => clave(p.email) === clave(miCorreo)) || { id: 'yo', email: miCorreo, nombre: 'Tú' };
    const raiz = construir(mio, 0);
    const niveles = [];
    const recorrer = (n, nv) => n.hijos.forEach((h) => { niveles[nv] = (niveles[nv] || 0) + 1; recorrer(h, nv + 1); });
    recorrer(raiz, 0);
    return { arbol: raiz, yo: mio, porNivel: niveles, ramas: raiz.hijos };
  }, [profesionales, miCorreo]);

  // Rama que se está viendo (por defecto, la mía).
  const actual = foco.reduce((n, id) => n?.hijos.find((h) => h.id === id) || n, arbol);
  const camino = foco.reduce((acc, id) => { const ult = acc[acc.length - 1]; const s = ult.hijos.find((h) => h.id === id); return s ? [...acc, s] : acc; }, [arbol]);
  const nivelBase = camino.length - 1;
  const conectadosRed = (() => { let c = 0; const r = (n) => n.hijos.forEach((h) => { if (conectado(h.p)) c += 1; r(h); }); r(arbol); return c; })();
  const maxRama = Math.max(1, ...ramas.map((r) => r.total + 1));

  const alternar = (id) => setAbiertos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const verRama = (nodo) => {
    const ruta = [];
    const buscar = (n, path) => { if (n.id === nodo.id) { ruta.push(...path); return true; } return n.hijos.some((h) => buscar(h, [...path, h.id])); };
    buscar(arbol, []);
    setFoco(ruta);
    setDetalle(null);
    setAbiertos(new Set([nodo.id]));
    setTimeout(() => document.getElementById('arbol-red')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const copiar = () => {
    if (!linkReferido) return;
    navigator.clipboard?.writeText(linkReferido);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2200);
  };
  const compartir = () => {
    if (navigator.share) navigator.share({ title: 'Únete a VISARKA', text: 'Te invito a trabajar con VISARKA', url: linkReferido }).catch(() => {});
    else copiar();
  };

  const cargando = profesionales === null;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 space-y-4 text-slate-800">
      {/* Portada */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white p-5 shadow-xl shadow-emerald-900/15">
        <div className="absolute -right-14 -top-16 w-56 h-56 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-10 -bottom-20 w-52 h-52 rounded-full bg-lime-300/15 pointer-events-none" />
        <div className="relative flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center"><Network size={24} /></span>
          <div>
            <p className="text-[11px] font-extrabold tracking-widest uppercase text-emerald-100">Comunidad VISARKA</p>
            <h2 className="text-xl font-black leading-tight">Tu red de referidos</h2>
          </div>
        </div>
        <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          {[
            [Users, 'Toda tu red', arbol.total],
            [Sprout, 'Invitados directos', ramas.length],
            [Layers, 'Niveles', porNivel.length],
            [Zap, 'Conectados ahora', conectadosRed],
          ].map(([I, t, v]) => (
            <div key={t} className="bg-white/12 ring-1 ring-white/20 rounded-2xl px-3 py-2.5 backdrop-blur-sm">
              <p className="text-[10px] font-bold text-emerald-50 flex items-center gap-1"><I size={12} /> {t}</p>
              {cargando ? <span className="vk-esqueleto bg-white/25! block h-7 w-10 mt-1" /> : <p key={v} className="vk-aparecer text-2xl font-black tabular-nums">{v}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Invitar */}
      <section className="bg-white ring-1 ring-emerald-100 rounded-3xl p-4 shadow-sm">
        <p className="text-sm font-black text-slate-900">Invita y haz crecer tu red</p>
        <p className="text-xs text-slate-500 mt-0.5">Quien se registre con tu link queda en tu red, y sus invitados también.</p>
        <div className="mt-3 flex items-center gap-2 bg-emerald-50/70 ring-1 ring-emerald-200 rounded-2xl pl-3.5 pr-1.5 py-1.5">
          <span className="flex-1 min-w-0 text-xs font-semibold text-emerald-900 truncate">{linkReferido || 'Cargando tu link…'}</span>
          <button type="button" onClick={copiar} className={`vk-presion shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${copiado ? 'bg-emerald-600 text-white' : 'bg-white ring-1 ring-emerald-200 text-emerald-700'}`}>
            {copiado ? <><Check size={14} strokeWidth={3} /> Copiado</> : <><Copy size={14} /> Copiar</>}
          </button>
        </div>
        <button type="button" onClick={compartir} className="vk-presion w-full mt-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold text-sm py-3 rounded-2xl shadow-md shadow-emerald-500/25 cursor-pointer flex items-center justify-center gap-2"><Share2 size={16} /> Compartir invitación</button>
      </section>

      {/* Niveles */}
      {porNivel.length > 0 && (
        <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm">
          <p className="text-sm font-black text-slate-900 flex items-center gap-2"><Layers size={16} className="text-emerald-600" /> Tu red por niveles</p>
          <div className="mt-3 space-y-2">
            {porNivel.map((n, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-16 text-xs font-extrabold text-slate-600 shrink-0">Nivel {i + 1}</span>
                <div className="flex-1 h-7 bg-emerald-50 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full bg-gradient-to-r ${TONOS[i % TONOS.length]} flex items-center justify-end pr-2.5 text-[11px] font-black text-white transition-all duration-700`} style={{ width: `${Math.max(12, (n / Math.max(...porNivel)) * 100)}%` }}>{n}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Árbol */}
      <section id="arbol-red" className="scroll-mt-20 bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-black text-slate-900 flex items-center gap-2"><GitBranch size={16} className="text-emerald-600" /> {foco.length ? `Rama de ${nombreDe(actual.p).split(' ')[0]}` : 'Tus ramas'}</p>
          {arbol.total > 0 && (
            <button type="button" onClick={() => setAbiertos((s) => (s.size ? new Set() : new Set((function todos(n) { return [n.id, ...n.hijos.flatMap(todos)]; })(actual))))} className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full cursor-pointer">
              {abiertos.size ? 'Contraer todo' : 'Expandir todo'}
            </button>
          )}
        </div>

        {/* Migas de pan */}
        {foco.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap mt-2 text-xs font-bold">
            {camino.map((n, i) => (
              <React.Fragment key={n.id}>
                {i > 0 && <ChevronRight size={13} className="text-slate-300" />}
                <button type="button" onClick={() => setFoco(foco.slice(0, i))} disabled={i === camino.length - 1}
                  className={`px-2.5 py-1 rounded-full cursor-pointer ${i === camino.length - 1 ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {i === 0 ? 'Tú' : nombreDe(n.p).split(' ')[0]}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        {cargando ? (
          <div className="space-y-2 mt-4">{[0, 1, 2].map((i) => <div key={i} className="vk-esqueleto h-14 rounded-2xl" />)}</div>
        ) : (
          <>
            {/* Raíz */}
            <div className="mt-4 flex items-center gap-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl p-3 shadow-md shadow-emerald-500/20">
              <span className="relative">
                <span className="w-12 h-12 rounded-2xl overflow-hidden bg-white/20 ring-2 ring-white/40 font-black flex items-center justify-center">
                  {actual.p.foto ? <img src={actual.p.foto} alt="" className="w-full h-full object-cover" /> : inicialesDe(nombreDe(actual.p))}
                </span>
                {!foco.length && <Crown size={16} className="absolute -top-2 -right-2 text-amber-300 fill-amber-300" />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-black truncate">{foco.length ? nombreDe(actual.p) : `Tú · ${nombreDe(yo).split(' ')[0]}`}</p>
                <p className="text-xs text-emerald-50">{actual.hijos.length} directos · {actual.total} en toda la rama{foco.length ? ` · Nivel ${nivelBase}` : ''}</p>
              </div>
            </div>

            {actual.hijos.length === 0 ? (
              <div className="mt-3 py-8 text-center rounded-2xl border-2 border-dashed border-emerald-100">
                <Sprout size={28} className="mx-auto text-emerald-400" />
                <p className="text-sm font-bold text-slate-700 mt-2">{foco.length ? 'Esta rama aún no tiene invitados' : 'Aún no tienes invitados'}</p>
                <p className="text-xs text-slate-500">{foco.length ? 'Cuando invite colegas aparecerán aquí.' : 'Comparte tu link para empezar tu red.'}</p>
              </div>
            ) : (
              <ul className="mt-1 ml-3 sm:ml-5">
                {actual.hijos.map((h, i) => (
                  <Nodo key={h.id} nodo={h} nivel={nivelBase + 1} abiertos={abiertos} alternar={alternar} elegir={setDetalle} ultimo={i === actual.hijos.length - 1} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {/* Comparación de ramas */}
      {!foco.length && ramas.length > 1 && (
        <section className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm">
          <p className="text-sm font-black text-slate-900 flex items-center gap-2"><GitBranch size={16} className="text-emerald-600" /> Tus ramas más grandes</p>
          <div className="mt-3 space-y-2.5">
            {ramas.slice(0, 6).map((r, i) => (
              <button key={r.id} type="button" onClick={() => verRama(r)} className="vk-presion w-full flex items-center gap-3 text-left cursor-pointer">
                <Avatar p={r.p} tam="w-9 h-9" texto="text-xs" nivel={i} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center justify-between text-xs font-bold text-slate-700"><span className="truncate">{nombreDe(r.p)}</span><span className="tabular-nums text-emerald-700">{r.total + 1}</span></span>
                  <span className="block h-2 bg-emerald-50 rounded-full mt-1 overflow-hidden"><span className={`block h-full rounded-full bg-gradient-to-r ${TONOS[i % TONOS.length]}`} style={{ width: `${((r.total + 1) / maxRama) * 100}%` }} /></span>
                </span>
                <ChevronRight size={16} className="text-slate-300" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Detalle de un colega */}
      {detalle && (
        <div className="vk-capa fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setDetalle(null)} role="dialog" aria-modal="true" aria-label="Detalle del colega">
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-br from-emerald-600 to-teal-600 text-white p-5 relative">
              <button type="button" onClick={() => setDetalle(null)} aria-label="Cerrar" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"><X size={18} /></button>
              <span className="w-16 h-16 rounded-2xl overflow-hidden bg-white/20 ring-2 ring-white/40 text-xl font-black flex items-center justify-center">{detalle.p.foto ? <img src={detalle.p.foto} alt="" className="w-full h-full object-cover" /> : inicialesDe(nombreDe(detalle.p))}</span>
              <p className="text-lg font-black mt-3">{nombreDe(detalle.p)}</p>
              <p className="text-xs text-emerald-50 flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${conectado(detalle.p) ? 'bg-lime-300' : 'bg-white/50'}`} /> {conectado(detalle.p) ? 'Conectado ahora' : 'Miembro de tu red'}</p>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-emerald-50 rounded-2xl p-3"><p className="text-[10px] font-extrabold text-emerald-700 uppercase">Sus directos</p><p className="text-xl font-black text-emerald-900">{detalle.hijos.length}</p></div>
                <div className="bg-emerald-50 rounded-2xl p-3"><p className="text-[10px] font-extrabold text-emerald-700 uppercase">Toda su red</p><p className="text-xl font-black text-emerald-900">{detalle.total}</p></div>
              </div>
              <div className="text-sm text-slate-600 space-y-1.5">
                {detalle.p.email && <p className="flex items-center gap-2 min-w-0"><Mail size={14} className="text-emerald-600 shrink-0" /> <span className="truncate">{detalle.p.email}</span></p>}
                {fechaUnion(detalle.p) && <p className="flex items-center gap-2"><CalendarDays size={14} className="text-emerald-600" /> Se unió el {fechaUnion(detalle.p)}</p>}
              </div>
              <button type="button" onClick={() => verRama(detalle)} className="vk-presion w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-md shadow-emerald-500/25 cursor-pointer flex items-center justify-center gap-2">
                <GitBranch size={16} /> Ver su rama e invitados
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
