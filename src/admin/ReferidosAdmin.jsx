import { useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, CheckCircle2, Clock3, ImageIcon, Receipt, TrendingUp, Upload, X, XCircle } from 'lucide-react';
import { Boton, Campo, Encabezado, Kpi, Modal, Vacio, claseInput } from '../barberias/ui';
import { comprimirFoto } from '../clientes/solicitudesRol';
import { Filtros } from './uiAdmin';
import {
  PORCENTAJE_REFERIDO, fechaCorta, marcarRetiroPagado, rechazarRetiro, useComisionesAdmin, useRetirosAdmin, usdTxt,
} from '../referidos/referidos';

// Solicitudes de retiro de las ganancias por referidos: VISARKA paga y sube el comprobante.
export default function ReferidosAdmin({ datos, onAviso }) {
  const retiros = useRetirosAdmin();
  const comisiones = useComisionesAdmin();
  const [filtro, setFiltro] = useState('pendiente');
  const [pagar, setPagar] = useState(null);
  const [rechazar, setRechazar] = useState(null);
  const [ver, setVer] = useState(null);

  const nombres = useMemo(() => {
    const m = {};
    (datos.profesionales || []).forEach((p) => { m[p.id] = [p.nombre, p.apellido].filter(Boolean).join(' ') || p.email; });
    (datos.establecimientos || []).forEach((e) => { m[e.id] = m[e.id] ? `${m[e.id]} · ${e.nombre}` : e.nombre || e.email; });
    return m;
  }, [datos]);
  const saldoDe = (uid) => {
    const g = (comisiones || []).filter((c) => c.beneficiarioId === uid).reduce((t, c) => t + Number(c.usd || 0), 0);
    const r = (retiros || []).filter((x) => x.beneficiarioId === uid && x.estado === 'pagado').reduce((t, x) => t + Number(x.usd || 0), 0);
    return { ganado: g, pagado: r, disponible: Math.round((g - r) * 100) / 100 };
  };

  const total = (comisiones || []).reduce((t, c) => t + Number(c.usd || 0), 0);
  const pendientes = (retiros || []).filter((r) => r.estado === 'pendiente');
  const porPagar = pendientes.reduce((t, r) => t + Number(r.usd || 0), 0);
  const pagado = (retiros || []).filter((r) => r.estado === 'pagado').reduce((t, r) => t + Number(r.usd || 0), 0);
  const lista = (retiros || []).filter((r) => filtro === 'todos' || r.estado === filtro);

  return (
    <div className="space-y-4">
      <Encabezado titulo="Referidos" texto={`Quien refiere gana el ${PORCENTAJE_REFERIDO} % de cada membresía que pague su referido. Aquí pagas sus retiros y subes el comprobante.`} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi titulo="Retiros por pagar" valor={pendientes.length} detalle={usdTxt(porPagar)} Icono={Clock3} color="bg-amber-50 text-amber-600" destacado={pendientes.length > 0} />
        <Kpi titulo="Comisiones generadas" valor={usdTxt(total)} detalle={`${(comisiones || []).length} pagos referidos`} Icono={TrendingUp} color="bg-emerald-50 text-emerald-600" />
        <Kpi titulo="Ya pagado" valor={usdTxt(pagado)} Icono={CheckCircle2} color="bg-blue-50 text-blue-600" />
        <Kpi titulo="Saldo de referidores" valor={usdTxt(Math.max(0, total - pagado))} detalle="Ganado y aún sin pagar" Icono={Receipt} color="bg-violet-50 text-violet-600" />
      </div>

      <Filtros valor={filtro} onCambiar={setFiltro} opciones={[['pendiente', `Por pagar (${pendientes.length})`], ['pagado', 'Pagados'], ['rechazado', 'Rechazados'], ['todos', 'Todos']]} />

      {retiros === null ? <div className="vk-esqueleto h-40 rounded-3xl" /> : lista.length === 0 ? (
        <Vacio Icono={ArrowDownToLine} titulo={filtro === 'pendiente' ? 'No hay retiros por pagar' : 'Sin retiros aquí'} texto="Cuando alguien pida retirar sus ganancias por referidos, aparecerá aquí." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {lista.map((r) => {
            const s = saldoDe(r.beneficiarioId);
            return (
              <div key={r.id} className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 truncate">{r.nombre || nombres[r.beneficiarioId] || 'Referidor'}</p>
                    <p className="text-xs text-slate-500">Pidió el {fechaCorta(r.creadoEn)}</p>
                  </div>
                  <p className="text-2xl font-black text-slate-900">{usdTxt(r.usd)}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3 text-sm space-y-1">
                  <p><span className="text-slate-500">Método:</span> <b>{r.metodo}</b></p>
                  <p className="break-all"><span className="text-slate-500">Cuenta:</span> <b>{r.cuenta}</b></p>
                  <p><span className="text-slate-500">Titular:</span> <b>{r.titular}</b></p>
                </div>
                <p className="text-xs text-slate-500">Ganado en total {usdTxt(s.ganado)} · pagado {usdTxt(s.pagado)} · <b className={s.disponible + 0.001 < Number(r.usd) && r.estado === 'pendiente' ? 'text-rose-600' : 'text-slate-700'}>disponible {usdTxt(s.disponible)}</b></p>
                {r.estado === 'pendiente' ? (
                  <div className="flex gap-2">
                    <Boton onClick={() => setRechazar(r)} variante="suave" className="flex-1"><X size={15} /> Rechazar</Boton>
                    <Boton onClick={() => setPagar(r)} className="flex-[2]"><Upload size={15} /> Pagado · subir comprobante</Boton>
                  </div>
                ) : r.estado === 'pagado' ? (
                  <button type="button" onClick={() => setVer(r)} className="w-full text-sm font-extrabold text-emerald-700 bg-emerald-50 rounded-xl py-2.5 flex items-center justify-center gap-1.5"><CheckCircle2 size={15} /> Pagado el {fechaCorta(r.pagadoEn)} · ver comprobante</button>
                ) : (
                  <p className="text-sm font-bold text-rose-700 bg-rose-50 rounded-xl px-3 py-2 flex items-center gap-1.5"><XCircle size={15} /> Rechazado{r.nota ? `: ${r.nota}` : ''}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {pagar && <ModalPagar retiro={pagar} onCerrar={() => setPagar(null)} onListo={() => { onAviso(`Retiro de ${usdTxt(pagar.usd)} marcado como pagado`); setPagar(null); }} />}
      {rechazar && <ModalRechazar retiro={rechazar} onCerrar={() => setRechazar(null)} onListo={() => { onAviso('Retiro rechazado'); setRechazar(null); }} />}
      {ver && (
        <Modal titulo={`Comprobante · ${usdTxt(ver.usd)}`} subtitulo={`${ver.nombre} · ${ver.metodo}`} onCerrar={() => setVer(null)}>
          {ver.comprobante ? <img src={ver.comprobante} alt="Comprobante" className="w-full rounded-2xl ring-1 ring-slate-200" /> : <p className="text-sm text-slate-500">Sin imagen.</p>}
          {ver.nota && <p className="text-sm text-slate-600 mt-2">{ver.nota}</p>}
        </Modal>
      )}
    </div>
  );
}

function ModalPagar({ retiro, onCerrar, onListo }) {
  const [foto, setFoto] = useState('');
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);
  const subir = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { setFoto(await comprimirFoto(f, 1100, 0.7)); } catch { setError('No pudimos leer esa imagen.'); }
  };
  const guardar = async () => {
    setEnviando(true); setError('');
    try { await marcarRetiroPagado(retiro.id, foto, nota); onListo(); }
    catch (e) { console.error(e); setError(`No se pudo guardar (${e.code || e.message})`); setEnviando(false); }
  };
  return (
    <Modal titulo={`Pagar ${usdTxt(retiro.usd)}`} subtitulo={`${retiro.nombre} · ${retiro.metodo} ${retiro.cuenta}`} onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={!foto || enviando} className="w-full"><CheckCircle2 size={16} /> {enviando ? 'Guardando…' : 'Marcar como pagado'}</Boton>}>
      <div className="space-y-3">
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={subir} />
        <button type="button" onClick={() => input.current?.click()} className="w-full rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-400 p-3 flex flex-col items-center gap-2 text-sm font-bold text-slate-600">
          {foto ? <img src={foto} alt="Comprobante" className="max-h-72 rounded-xl" /> : <><ImageIcon size={26} className="text-slate-400" /> Subir la captura del pago</>}
        </button>
        <Campo etiqueta="Nota (opcional)"><input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej: transferencia Nequi #12345" className={claseInput} /></Campo>
        {error && <p className="text-sm text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

function ModalRechazar({ retiro, onCerrar, onListo }) {
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const guardar = async () => { setEnviando(true); try { await rechazarRetiro(retiro.id, nota); onListo(); } catch { setEnviando(false); } };
  return (
    <Modal titulo="Rechazar retiro" subtitulo={`${retiro.nombre} · ${usdTxt(retiro.usd)}`} onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={enviando || nota.trim().length < 3} variante="oscuro" className="w-full">Rechazar</Boton>}>
      <Campo etiqueta="Motivo (lo verá quien pidió el retiro)"><input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej: la cuenta no coincide con el titular" className={claseInput} /></Campo>
    </Modal>
  );
}
