import { useState } from 'react';
import {
  ArrowDownToLine, Check, CheckCircle2, Clock, Copy, Gift, ImageIcon, Loader2, Scissors, Share2, Store, TrendingUp, Users, Wallet, X, XCircle,
} from 'lucide-react';
import {
  PORCENTAJE_REFERIDO, RETIRO_MINIMO, TIPOS_REFERIDO, fechaCorta, linkReferido, solicitarRetiro, useBilleteraReferidos, useMisReferidos, usdTxt,
} from './referidos';
import EtiquetaMembresia, { conMembresia } from './EtiquetaMembresia';
import TarjetaMiCodigo from '../equipo/TarjetaMiCodigo';

const METODOS = ['Nequi', 'Bancolombia', 'Daviplata', 'Llave Bre-B', 'Binance (USDT)', 'Zelle', 'PayPal', 'Pago Móvil', 'Otro'];

const Fondo = ({ children, onCerrar }) => (
  <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
    onPointerDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.dataset.fondo = '1'; }}
    onClick={(e) => { if (e.target === e.currentTarget && e.currentTarget.dataset.fondo) onCerrar(); e.currentTarget.dataset.fondo = ''; }}>
    <div className="vk-aparecer w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">{children}</div>
  </div>
);

// Billetera de referidos: invitar por tipo, ver lo ganado y pedir retiros (paneles de profesional y de establecimiento).
export default function BilleteraReferidos({ uid, nombre, correo, tipos = ['establecimiento', 'profesional'], tituloRed = 'Tu red de referidos' }) {
  const b = useBilleteraReferidos(uid);
  const todos = useMisReferidos(uid, correo);
  const referidos = todos.filter((r) => tipos.includes(r.tipo)).map((r) => ({ ...r, conMemb: conMembresia(r) })).sort((x, y) => Number(y.conMemb) - Number(x.conMemb));
  const [elegir, setElegir] = useState(''); // 'copiar' | 'compartir'
  const [copiado, setCopiado] = useState('');
  const [retiro, setRetiro] = useState(false);
  const [comprobante, setComprobante] = useState(null);
  const [ver, setVer] = useState('todo');

  const usar = async (tipo) => {
    const url = linkReferido(uid, tipo);
    const texto = TIPOS_REFERIDO[tipo].mensaje(nombre || 'un colega de VISARKA', url);
    if (elegir === 'compartir' && navigator.share) {
      setElegir('');
      navigator.share({ title: 'Te invito a VISARKA', text: texto }).catch(() => {});
      return;
    }
    try { await navigator.clipboard?.writeText(texto); } catch { /* sin portapapeles */ }
    setCopiado(tipo);
    setTimeout(() => setCopiado(''), 2600);
  };

  const movimientos = [
    ...(b.comisiones || []).map((c) => ({ ...c, clase: 'comision' })),
    ...(b.retiros || []).map((r) => ({ ...r, clase: 'retiro' })),
  ].sort((x, y) => (y.creadoEn?.seconds || 9e12) - (x.creadoEn?.seconds || 9e12))
    .filter((m) => ver === 'todo' || m.clase === ver);
  const establecimientos = todos.filter((r) => r.tipo === 'establecimiento').length;

  return (
    <div className="space-y-4">
      <TarjetaMiCodigo uid={uid} />
      {/* Saldo */}
      <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white p-5 shadow-xl shadow-emerald-500/20">
        <span className="absolute -right-12 -top-14 w-44 h-44 rounded-full bg-white/10" />
        <span className="absolute -left-10 -bottom-16 w-40 h-40 rounded-full bg-white/10" />
        <div className="relative flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/80"><Wallet size={14} /> Ganancias por referidos</div>
        <p className="relative mt-1 text-4xl font-black tracking-tight">{b.cargando ? '…' : usdTxt(b.saldo)}</p>
        <p className="relative text-xs text-white/80">Disponible para retirar</p>
        <div className="relative grid grid-cols-3 gap-2 mt-4">
          {[['Este mes', b.esteMes], ['Total ganado', b.ganado], ['En proceso', b.enProceso]].map(([t, v]) => (
            <div key={t} className="rounded-2xl bg-white/15 ring-1 ring-white/20 px-2.5 py-2">
              <p className="text-[10px] font-bold text-white/75">{t}</p>
              <p className="text-sm font-black">{usdTxt(v)}</p>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setRetiro(true)} disabled={b.saldo < RETIRO_MINIMO}
          className="vk-presion relative mt-4 w-full bg-white text-emerald-700 font-extrabold rounded-2xl py-3 flex items-center justify-center gap-2 disabled:opacity-70">
          <ArrowDownToLine size={17} /> {b.saldo >= RETIRO_MINIMO ? 'Solicitar retiro' : `Retiros desde ${usdTxt(RETIRO_MINIMO)}`}
        </button>
      </section>

      {/* Invitar */}
      <section className="rounded-3xl bg-white ring-1 ring-emerald-100 p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><Gift size={19} /></span>
          <div className="min-w-0">
            <p className="font-black text-slate-900 leading-tight">Invita y gana el {PORCENTAJE_REFERIDO} % de cada membresía</p>
            <p className="text-xs text-slate-500 mt-0.5">Refiere establecimientos (barberías, peluquerías, uñas, estética) o profesionales. Cada vez que paguen su membresía, el {PORCENTAJE_REFERIDO} % es tuyo, todos los meses.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button type="button" onClick={() => setElegir('copiar')} className="vk-presion bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 font-extrabold text-sm rounded-2xl py-3 flex items-center justify-center gap-1.5"><Copy size={15} /> Copiar link</button>
          <button type="button" onClick={() => setElegir('compartir')} className="vk-presion bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold text-sm rounded-2xl py-3 flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/25"><Share2 size={15} /> Compartir</button>
        </div>
        <div className="flex gap-2 mt-3 text-xs">
          <span className="flex-1 rounded-xl bg-slate-50 px-2.5 py-2 flex items-center gap-1.5"><Store size={14} className="text-violet-600" /><b>{establecimientos}</b> establecimientos</span>
          <span className="flex-1 rounded-xl bg-slate-50 px-2.5 py-2 flex items-center gap-1.5"><Scissors size={14} className="text-sky-600" /><b>{todos.length - establecimientos}</b> profesionales</span>
        </div>
      </section>

      {/* Red de referidos en forma de árbol */}
      {referidos.length > 0 && (
        <section className="rounded-3xl bg-white ring-1 ring-slate-200/80 p-4 shadow-sm">
          <p className="font-black text-slate-900 flex items-center gap-2"><Users size={17} className="text-emerald-600" /> {tituloRed}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{referidos.filter((r) => r.conMemb).length} con membresía · {referidos.filter((r) => !r.conMemb).length} sin membresía</p>
          <div className="mt-3 flex items-center gap-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl p-2.5 shadow-md shadow-emerald-500/20">
            <span className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center"><Gift size={17} /></span>
            <p className="font-black text-sm">Tú · {referidos.length} referido{referidos.length === 1 ? '' : 's'}</p>
          </div>
          <ul className="ml-4">
            {referidos.slice(0, 60).map((r, i, arr) => {
              const ganado = (b.comisiones || []).filter((c) => c.referidoId === r.id).reduce((t, c) => t + Number(c.usd || 0), 0);
              const ultimo = i === arr.length - 1;
              return (
                <li key={`${r.tipo}-${r.id}`} className="relative pl-4">
                  <span className={`absolute left-0 top-0 w-px bg-emerald-200 ${ultimo ? 'h-7' : 'h-full'}`} />
                  <span className="absolute left-0 top-7 w-3 h-px bg-emerald-200" />
                  <div className="py-1.5">
                    <div className={`flex items-center gap-2.5 rounded-2xl p-2 ring-1 ${r.conMemb ? 'ring-emerald-200 bg-emerald-50/40' : 'ring-slate-200 bg-white'}`}>
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${r.tipo === 'establecimiento' ? 'bg-violet-50 text-violet-600' : 'bg-sky-50 text-sky-600'}`}>{r.tipo === 'establecimiento' ? <Store size={16} /> : <Scissors size={16} />}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">{[r.nombre, r.apellido].filter(Boolean).join(' ') || 'Sin nombre aún'}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">{TIPOS_REFERIDO[r.tipo].nombre}</p>
                        <EtiquetaMembresia r={r} ganado={ganado} />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Movimientos */}
      <section className="rounded-3xl bg-white ring-1 ring-slate-200/80 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <p className="font-black text-slate-900 flex items-center gap-2"><TrendingUp size={17} className="text-emerald-600" /> Movimientos</p>
          <div className="flex gap-1 text-[11px] font-bold">
            {[['todo', 'Todo'], ['comision', 'Ganancias'], ['retiro', 'Retiros']].map(([k, t]) => (
              <button key={k} type="button" onClick={() => setVer(k)} className={`px-2.5 py-1 rounded-full ${ver === k ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{t}</button>
            ))}
          </div>
        </div>
        {b.cargando ? <div className="vk-esqueleto h-16 rounded-2xl mt-3" /> : movimientos.length === 0 ? (
          <p className="text-sm text-slate-500 mt-3">Cuando tus referidos paguen su membresía, aquí verás tus ganancias.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {movimientos.map((m) => m.clase === 'comision' ? (
              <li key={`c-${m.id}`} className="py-2.5 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><TrendingUp size={16} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{m.referidoNombre || 'Referido'} pagó su membresía</p>
                  <p className="text-[11px] text-slate-500">{m.porcentaje} % de {usdTxt(m.usdPago)} · {fechaCorta(m.creadoEn)}</p>
                </div>
                <span className="text-sm font-black text-emerald-700">+{usdTxt(m.usd)}</span>
              </li>
            ) : (
              <li key={`r-${m.id}`} className="py-2.5 flex items-center gap-2.5">
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${m.estado === 'pagado' ? 'bg-blue-50 text-blue-600' : m.estado === 'rechazado' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}>
                  {m.estado === 'pagado' ? <CheckCircle2 size={16} /> : m.estado === 'rechazado' ? <XCircle size={16} /> : <Clock size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">Retiro {m.estado === 'pagado' ? 'pagado' : m.estado === 'rechazado' ? 'rechazado' : 'en proceso'}</p>
                  <p className="text-[11px] text-slate-500 truncate">{m.metodo} · {fechaCorta(m.pagadoEn || m.creadoEn)}{m.nota ? ` · ${m.nota}` : ''}</p>
                  {m.estado === 'pagado' && m.comprobante && (
                    <button type="button" onClick={() => setComprobante(m)} className="mt-1 text-[11px] font-extrabold text-blue-700 inline-flex items-center gap-1"><ImageIcon size={12} /> Ver comprobante</button>
                  )}
                </div>
                <span className={`text-sm font-black ${m.estado === 'rechazado' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>-{usdTxt(m.usd)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {elegir && (
        <Fondo onCerrar={() => setElegir('')}>
          <div className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-black text-slate-900">¿A quién vas a referir?</p>
                <p className="text-xs text-slate-500">El mensaje y el link se adaptan a quien invitas.</p>
              </div>
              <button type="button" onClick={() => setElegir('')} className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0" aria-label="Cerrar"><X size={17} /></button>
            </div>
            <div className="mt-4 grid gap-2.5">
              {[['establecimiento', Store, 'from-violet-500 to-fuchsia-600'], ['profesional', Scissors, 'from-sky-500 to-blue-600']].map(([tipo, I, color]) => (
                <button key={tipo} type="button" onClick={() => usar(tipo)}
                  className="vk-presion text-left rounded-2xl ring-1 ring-slate-200 hover:ring-emerald-300 p-3.5 flex items-center gap-3">
                  <span className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${color} text-white flex items-center justify-center shrink-0`}><I size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-black text-slate-900">Un {TIPOS_REFERIDO[tipo].nombre.toLowerCase()}</span>
                    <span className="block text-[11px] text-slate-500">{TIPOS_REFERIDO[tipo].ejemplos}</span>
                  </span>
                  {copiado === tipo
                    ? <span className="text-[11px] font-extrabold text-emerald-700 flex items-center gap-1"><Check size={14} /> Copiado</span>
                    : elegir === 'copiar' ? <Copy size={16} className="text-slate-400" /> : <Share2 size={16} className="text-slate-400" />}
                </button>
              ))}
            </div>
            {copiado && <p className="mt-3 text-xs text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2">Copiamos el mensaje con tu link. Pégalo en WhatsApp o donde quieras.</p>}
          </div>
        </Fondo>
      )}

      {retiro && <Retiro uid={uid} nombre={nombre} saldo={b.saldo} onCerrar={() => setRetiro(false)} />}

      {comprobante && (
        <Fondo onCerrar={() => setComprobante(null)}>
          <div className="p-4">
            <div className="flex items-center justify-between">
              <p className="font-black text-slate-900">Comprobante · {usdTxt(comprobante.usd)}</p>
              <button type="button" onClick={() => setComprobante(null)} className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center" aria-label="Cerrar"><X size={17} /></button>
            </div>
            <p className="text-xs text-slate-500">Pagado el {fechaCorta(comprobante.pagadoEn)} por {comprobante.metodo}</p>
            <img src={comprobante.comprobante} alt="Comprobante de pago" className="mt-3 w-full rounded-2xl ring-1 ring-slate-200" />
          </div>
        </Fondo>
      )}
    </div>
  );
}

function Retiro({ uid, nombre, saldo, onCerrar }) {
  const [monto, setMonto] = useState(String(Math.floor(saldo * 100) / 100));
  const [metodo, setMetodo] = useState('Nequi');
  const [cuenta, setCuenta] = useState('');
  const [titular, setTitular] = useState(nombre || '');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');
  const valor = Number(String(monto).replace(',', '.'));
  const valido = valor >= RETIRO_MINIMO && valor <= saldo + 0.001 && cuenta.trim().length >= 4 && titular.trim().length >= 3;

  const enviar = async () => {
    if (!valido) return;
    setEnviando(true); setError('');
    try { await solicitarRetiro({ uid, nombre, usd: valor, metodo, cuenta, titular }); setListo(true); }
    catch (e) { console.error(e); setError('No pudimos enviar la solicitud. Intenta de nuevo.'); }
    finally { setEnviando(false); }
  };
  const campo = 'w-full rounded-xl ring-1 ring-slate-200 focus:ring-2 focus:ring-emerald-400 outline-none px-3 py-2.5 text-base bg-white';

  return (
    <Fondo onCerrar={onCerrar}>
      {listo ? (
        <div className="p-6 text-center">
          <span className="mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center"><CheckCircle2 size={28} /></span>
          <p className="mt-3 text-lg font-black text-slate-900">Solicitud enviada</p>
          <p className="text-sm text-slate-600 mt-1">VISARKA te pagará {usdTxt(valor)} por {metodo}. Cuando esté pagado verás aquí el comprobante.</p>
          <button type="button" onClick={onCerrar} className="vk-presion mt-4 w-full bg-emerald-600 text-white font-extrabold rounded-2xl py-3">Listo</button>
        </div>
      ) : (
        <div className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-lg font-black text-slate-900">Solicitar retiro</p>
              <p className="text-xs text-slate-500">Disponible: <b>{usdTxt(saldo)}</b> · mínimo {usdTxt(RETIRO_MINIMO)}</p>
            </div>
            <button type="button" onClick={onCerrar} className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0" aria-label="Cerrar"><X size={17} /></button>
          </div>
          <label className="block text-xs font-bold text-slate-600">Monto en dólares
            <input inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} className={`${campo} mt-1`} />
          </label>
          <div>
            <p className="text-xs font-bold text-slate-600">¿Cómo quieres recibirlo?</p>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {METODOS.map((m) => (
                <button key={m} type="button" onClick={() => setMetodo(m)} className={`px-2.5 py-1.5 rounded-full text-xs font-bold ${metodo === m ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{m}</button>
              ))}
            </div>
          </div>
          <label className="block text-xs font-bold text-slate-600">Número, cuenta o correo
            <input value={cuenta} onChange={(e) => setCuenta(e.target.value)} placeholder="Ej: 300 123 4567" className={`${campo} mt-1`} />
          </label>
          <label className="block text-xs font-bold text-slate-600">Titular
            <input value={titular} onChange={(e) => setTitular(e.target.value)} className={`${campo} mt-1`} />
          </label>
          {valor > saldo + 0.001 && <p className="text-xs text-rose-600">No puedes retirar más de tu saldo disponible.</p>}
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <button type="button" onClick={enviar} disabled={!valido || enviando}
            className="vk-presion w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold rounded-2xl py-3.5 flex items-center justify-center gap-2 disabled:opacity-50">
            {enviando ? <Loader2 size={17} className="animate-spin" /> : <ArrowDownToLine size={17} />} Enviar solicitud
          </button>
        </div>
      )}
    </Fondo>
  );
}
