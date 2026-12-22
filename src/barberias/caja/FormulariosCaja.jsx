// Formularios de la Caja: abrir caja, configuración, gasto, compra, movimientos de dinero,
// repartir un cobro entre cuentas, cierre de caja e insumos por servicio.
import React, { useMemo, useState } from 'react';
import {
  Check, Loader2, Plus, Trash2, Search, Package, PenLine, Landmark, ArrowLeftRight, ArrowDownCircle, ArrowUpCircle, HandCoins, Banknote, PiggyBank,
  AlertTriangle, Sparkles,
} from 'lucide-react';
import { Boton, Campo, Modal, claseInput } from '../ui';
import { hoyISO, nombreBarbero, pesos } from '../utilBarberia';
import {
  BOLSILLOS_INICIALES, CATEGORIAS_GASTO_CAJA, LIBRE, METODOS_CITA, SIN_CUENTA, bolsilloSugerido, norm, num,
} from './finanzasCaja';
import {
  abrirCaja, asignarPagos, cerrarCaja, crearAjuste, guardarCompra, guardarConfig, guardarGasto,
} from './datosCaja';

const soloNum = (v) => String(v ?? '').replace(/\D/g, '');
const MensajeError = ({ texto }) => (texto ? <p role="alert" className="text-sm font-bold text-rose-600">{texto}</p> : null);

function Pie({ onCerrar, onGuardar, ocupado, texto = 'Guardar', deshabilitado }) {
  return (
    <div className="flex gap-2">
      <Boton variante="suave" className="flex-1" onClick={onCerrar}>Cancelar</Boton>
      <Boton className="flex-[2]" onClick={onGuardar} disabled={ocupado || deshabilitado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {texto}</Boton>
    </div>
  );
}

export function SelectorCuenta({ cuentas, valor, onCambiar, etiqueta = 'Cuenta', permitirSin = false }) {
  return (
    <Campo etiqueta={etiqueta}>
      <select value={valor} onChange={(e) => onCambiar(e.target.value)} className={claseInput}>
        {permitirSin && <option value={SIN_CUENTA}>Sin asignar</option>}
        {cuentas.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </Campo>
  );
}

function SelectorBolsillo({ bolsillos, valor, onCambiar, etiqueta = 'Sale del bolsillo' }) {
  return (
    <Campo etiqueta={etiqueta} ayuda="Así sabes para qué se usó el dinero apartado.">
      <select value={valor} onChange={(e) => onCambiar(e.target.value)} className={claseInput}>
        <option value="">Dinero libre (sin bolsillo)</option>
        {bolsillos.map((b) => <option key={b.nombre} value={norm(b.nombre)}>{norm(b.nombre)}{b.disponible != null ? ` · ${pesos(b.disponible)}` : ''}</option>)}
      </select>
    </Campo>
  );
}

/* ─────────── Editor de bolsillos (porcentajes) ─────────── */
function EditorBolsillos({ lista, onCambiar }) {
  const total = lista.reduce((s, b) => s + num(b.porcentaje), 0);
  const cambiar = (i, k, v) => onCambiar(lista.map((b, n) => (n === i ? { ...b, [k]: v } : k === 'compras' && v ? { ...b, compras: false } : b)));
  return (
    <div className="space-y-2">
      {lista.map((b, i) => (
        <div key={i} className="flex items-center gap-2">
          <input value={b.nombre} onChange={(e) => cambiar(i, 'nombre', e.target.value.toUpperCase())} aria-label="Nombre del bolsillo" className={`${claseInput} flex-1 min-w-0`} />
          <div className="relative w-20 shrink-0">
            <input inputMode="numeric" value={b.porcentaje} onChange={(e) => cambiar(i, 'porcentaje', soloNum(e.target.value))} aria-label="Porcentaje" className={`${claseInput} pr-6 text-right`} />
            <span className="absolute right-2.5 top-2.5 text-sm text-slate-400">%</span>
          </div>
          <button type="button" title="Las compras de productos salen de este bolsillo" onClick={() => cambiar(i, 'compras', !b.compras)}
            className={`vk-presion w-9 h-9 shrink-0 rounded-xl flex items-center justify-center cursor-pointer ${b.compras ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}`} aria-label="Bolsillo de compras"><Package size={15} /></button>
          <button type="button" onClick={() => onCambiar(lista.filter((_, n) => n !== i))} aria-label="Quitar bolsillo" className="vk-presion w-9 h-9 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={15} /></button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        <Boton variante="borde" onClick={() => onCambiar([...lista, { nombre: 'NUEVO BOLSILLO', porcentaje: 0 }])}><Plus size={15} /> Bolsillo</Boton>
        <span className={`text-sm font-black tabular-nums ${total === 100 ? 'text-emerald-600' : 'text-rose-600'}`}>Total {total}%</span>
      </div>
      <p className="text-[11px] text-slate-500">De cada venta se reparte lo que le queda al establecimiento (servicio menos comisión, o el producto). El ícono <Package size={11} className="inline" /> marca el bolsillo del que salen las compras.</p>
    </div>
  );
}

function EditorCuentas({ cuentas, onCambiar }) {
  const [nueva, setNueva] = useState('');
  const agregar = () => { const n = norm(nueva); if (n && !cuentas.includes(n) && n !== SIN_CUENTA) onCambiar([...cuentas, n]); setNueva(''); };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {cuentas.map((c) => (
          <span key={c} className="inline-flex items-center gap-1 bg-slate-100 rounded-full pl-3 pr-1 py-1 text-xs font-extrabold text-slate-700">
            {c}
            <button type="button" onClick={() => cuentas.length > 1 && onCambiar(cuentas.filter((x) => x !== c))} aria-label={`Quitar ${c}`} className="w-5 h-5 rounded-full hover:bg-white flex items-center justify-center cursor-pointer"><Trash2 size={11} /></button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input value={nueva} onChange={(e) => setNueva(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), agregar())} placeholder="Ej: Daviplata, Caja menor, Bancolombia" className={`${claseInput} flex-1`} />
        <Boton variante="borde" onClick={agregar}><Plus size={15} /></Boton>
      </div>
    </div>
  );
}

function EditorMapa({ cuentas, mapa, onCambiar }) {
  return (
    <div className="grid sm:grid-cols-2 gap-2">
      {METODOS_CITA.map((m) => (
        <Campo key={m.id} etiqueta={m.texto}>
          <select value={mapa[m.id] || SIN_CUENTA} onChange={(e) => onCambiar({ ...mapa, [m.id]: e.target.value })} className={claseInput}>
            <option value={SIN_CUENTA}>Preguntar (sin asignar)</option>
            {cuentas.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Campo>
      ))}
    </div>
  );
}

/* ─────────── Abrir la caja (primera vez) ─────────── */
export function ModalAbrirCaja({ uid, config, onCerrar, onAviso }) {
  const [paso, setPaso] = useState(0);
  const [inicio, setInicio] = useState(hoyISO());
  const [cuentas, setCuentas] = useState(config.cuentas);
  const [mapa, setMapa] = useState(config.mapaMetodos);
  const [bolsillos, setBolsillos] = useState(config.bolsillos.length ? config.bolsillos : BOLSILLOS_INICIALES);
  const [saldos, setSaldos] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const total = bolsillos.reduce((s, b) => s + num(b.porcentaje), 0);
  const pasos = ['Cuentas', 'Saldos de hoy', 'Bolsillos'];
  const siguiente = async () => {
    setError('');
    if (paso === 0 && !cuentas.length) return setError('Agrega al menos una cuenta.');
    if (paso < 2) return setPaso(paso + 1);
    if (total !== 100) return setError('Los bolsillos deben sumar 100 %.');
    setOcupado(true);
    try {
      await abrirCaja(uid, { inicio, cuentas, mapaMetodos: mapa, bolsillos: bolsillos.map((b) => ({ ...b, nombre: norm(b.nombre), porcentaje: num(b.porcentaje) })), saldos });
      onAviso?.('Caja abierta: desde hoy cada peso queda registrado');
      onCerrar();
    } catch (e) { console.error(e); setError('No se pudo abrir la caja. Intenta de nuevo.'); setOcupado(false); }
    return undefined;
  };
  return (
    <Modal titulo="Abre la caja de tu establecimiento" subtitulo={`Paso ${paso + 1} de 3 · ${pasos[paso]}`} ancho="sm:max-w-xl" onCerrar={onCerrar}
      pie={<Pie onCerrar={paso ? () => setPaso(paso - 1) : onCerrar} onGuardar={siguiente} ocupado={ocupado} texto={paso < 2 ? 'Siguiente' : 'Abrir caja'} />}>
      <div className="space-y-4">
        <div className="flex gap-1.5">{pasos.map((p, i) => <span key={p} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= paso ? 'bg-vk' : 'bg-slate-200'}`} />)}</div>
        {paso === 0 && (
          <div key="p0" className="vk-aparecer space-y-4">
            <div className="rounded-2xl bg-vk-suave ring-1 ring-sky-200 p-3 text-xs text-sky-900 space-y-1">
              <p className="font-black text-sm flex items-center gap-1.5"><Sparkles size={15} /> Así funciona tu caja</p>
              <p>• Cada servicio finalizado y cada producto vendido entra solo a la cuenta con que se cobró.</p>
              <p>• Gastos, compras y pagos a tu equipo salen de su cuenta. Las compras suben solas tu existencia.</p>
              <p>• Al cerrar la caja cuentas el dinero y la diferencia queda registrada: no se pierde ni un peso.</p>
            </div>
            <Campo etiqueta="¿Dónde recibes y guardas tu dinero?" grupo><EditorCuentas cuentas={cuentas} onCambiar={(c) => { setCuentas(c); setMapa((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, c.includes(v) ? v : SIN_CUENTA]))); }} /></Campo>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">Cuando una cita se cobra con…, el dinero entra a:</p>
              <EditorMapa cuentas={cuentas} mapa={mapa} onCambiar={setMapa} />
            </div>
          </div>
        )}
        {paso === 1 && (
          <div key="p1" className="vk-aparecer space-y-3">
            <Campo etiqueta="Fecha de apertura" ayuda="Solo cuenta lo que pase desde este día. Lo anterior no altera tus saldos."><input type="date" value={inicio} max={hoyISO()} onChange={(e) => setInicio(e.target.value)} className={claseInput} /></Campo>
            <p className="text-sm font-black text-slate-900">¿Cuánto dinero hay hoy en cada cuenta?</p>
            {cuentas.map((c) => (
              <div key={c} className="flex items-center gap-3">
                <span className="flex-1 text-sm font-extrabold text-slate-700 truncate">{c}</span>
                <input inputMode="numeric" value={saldos[c] || ''} onChange={(e) => setSaldos((s) => ({ ...s, [c]: soloNum(e.target.value) }))} placeholder="0" aria-label={`Saldo de ${c}`} className={`${claseInput} w-40 text-right tabular-nums`} />
              </div>
            ))}
            <p className="text-right text-sm font-black text-slate-900 tabular-nums">Total {pesos(Object.values(saldos).reduce((s, v) => s + num(v), 0))}</p>
          </div>
        )}
        {paso === 2 && (
          <div key="p2" className="vk-aparecer space-y-3">
            <p className="text-sm text-slate-600">Aparta automáticamente el dinero de cada venta, como los bolsillos de un banco. Puedes cambiarlos cuando quieras.</p>
            <EditorBolsillos lista={bolsillos} onCambiar={setBolsillos} />
          </div>
        )}
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Configuración ─────────── */
export function ModalConfigCaja({ uid, config, onCerrar, onAviso }) {
  const [cuentas, setCuentas] = useState(config.cuentas);
  const [mapa, setMapa] = useState(config.mapaMetodos);
  const [bolsillos, setBolsillos] = useState(config.bolsillos.map((b) => ({ nombre: b.nombre, porcentaje: b.porcentaje, compras: Boolean(b.compras) })));
  const [inicio, setInicio] = useState(config.inicio);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const guardar = async () => {
    const total = bolsillos.reduce((s, b) => s + num(b.porcentaje), 0);
    if (total !== 100) return setError('Los bolsillos deben sumar 100 %.');
    if (!cuentas.length) return setError('Deja al menos una cuenta.');
    setOcupado(true);
    const limpios = bolsillos.map((b) => ({ nombre: norm(b.nombre), porcentaje: num(b.porcentaje), compras: Boolean(b.compras) }));
    const cambio = JSON.stringify(limpios) !== JSON.stringify(config.bolsillos.map((b) => ({ nombre: norm(b.nombre), porcentaje: num(b.porcentaje), compras: Boolean(b.compras) })));
    // Los porcentajes nuevos rigen desde hoy: las ventas anteriores conservan su reparto.
    const historial = cambio ? [...config.historialBolsillos.filter((h) => h.desde < hoyISO()), { desde: hoyISO(), bolsillos: limpios }] : config.historialBolsillos;
    try {
      await guardarConfig(uid, { cuentas, mapaMetodos: mapa, bolsillos: limpios, historialBolsillos: historial, inicio });
      onAviso?.('Configuración de la caja guardada');
      onCerrar();
    } catch (e) { console.error(e); setError('No se pudo guardar.'); setOcupado(false); }
    return undefined;
  };
  return (
    <Modal titulo="Configurar caja" subtitulo="Cuentas, métodos de cobro y bolsillos" ancho="sm:max-w-xl" onCerrar={onCerrar} pie={<Pie onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} />}>
      <div className="space-y-5">
        <Campo etiqueta="Cuentas" grupo><EditorCuentas cuentas={cuentas} onCambiar={setCuentas} /></Campo>
        <div><p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">Cobros de citas: a qué cuenta entra cada método</p><EditorMapa cuentas={cuentas} mapa={mapa} onCambiar={setMapa} /></div>
        <div><p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">Bolsillos</p><EditorBolsillos lista={bolsillos} onCambiar={setBolsillos} /></div>
        <Campo etiqueta="Fecha de apertura de la caja" ayuda="Los saldos se calculan desde este día."><input type="date" value={inicio} max={hoyISO()} onChange={(e) => setInicio(e.target.value)} className={claseInput} /></Campo>
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Gasto o pago a un profesional ─────────── */
export function ModalGasto({ uid, config, bolsillos, gasto, profesional, onCerrar, onAviso }) {
  const d = gasto?.doc;
  const [f, setF] = useState(() => ({
    categoria: d?.categoria || 'Arriendo', concepto: d?.concepto || (profesional ? `Pago a ${profesional.nombre}` : ''),
    monto: d ? String(d.monto || '') : profesional?.pendiente > 0 ? String(Math.round(profesional.pendiente)) : '',
    fecha: d?.fecha || hoyISO(), cuenta: gasto?.cuenta && gasto.cuenta !== SIN_CUENTA ? gasto.cuenta : config.cuentas[0],
    bolsillo: gasto ? gasto.bolsillo : bolsilloSugerido('Arriendo', config.bolsillos),
  }));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const pago = Boolean(profesional || d?.barberoId);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v, ...(k === 'categoria' && !gasto ? { bolsillo: bolsilloSugerido(v, config.bolsillos) } : {}) }));
  const guardar = async () => {
    if (!(num(f.monto) > 0)) return setError('Escribe el valor.');
    if (!f.concepto.trim()) return setError('Escribe el concepto.');
    setOcupado(true);
    try {
      await guardarGasto(uid, {
        ...f, bolsillo: pago ? '' : f.bolsillo, categoria: pago ? 'Pago a barberos' : f.categoria,
        ...(pago ? { barberoId: profesional?.id || d.barberoId, barberoNombre: profesional?.nombre || d.barberoNombre } : {}),
      }, d);
      onAviso?.(pago ? 'Pago al profesional registrado' : gasto ? 'Gasto actualizado' : 'Gasto registrado');
      onCerrar();
    } catch (e) { console.error(e); setError('No se pudo guardar.'); setOcupado(false); }
    return undefined;
  };
  return (
    <Modal titulo={pago ? `Pagar a ${profesional?.nombre || d?.barberoNombre || 'profesional'}` : gasto ? 'Editar gasto' : 'Registrar gasto'}
      subtitulo={pago && profesional ? `Comisión pendiente: ${pesos(profesional.pendiente)}` : 'Arriendo, servicios, nómina, publicidad…'} onCerrar={onCerrar}
      pie={<Pie onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} />}>
      <div className="space-y-3">
        {!pago && <Campo etiqueta="Categoría"><select value={f.categoria} onChange={(e) => set('categoria', e.target.value)} className={claseInput}>{CATEGORIAS_GASTO_CAJA.map((c) => <option key={c}>{c}</option>)}</select></Campo>}
        <Campo etiqueta="Concepto"><input value={f.concepto} onChange={(e) => set('concepto', e.target.value)} placeholder="Ej: Arriendo de diciembre" className={claseInput} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Valor"><input inputMode="numeric" value={f.monto} onChange={(e) => set('monto', soloNum(e.target.value))} className={`${claseInput} tabular-nums`} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} className={claseInput} /></Campo>
        </div>
        <SelectorCuenta cuentas={config.cuentas} valor={f.cuenta} onCambiar={(v) => set('cuenta', v)} etiqueta="Pagado con" />
        {!pago && <SelectorBolsillo bolsillos={bolsillos} valor={f.bolsillo} onCambiar={(v) => set('bolsillo', v)} />}
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Compra a un proveedor (factura con varios productos) ─────────── */
export function ModalCompra({ uid, config, bolsillos, productos, compra, onCerrar, onAviso }) {
  const recibida = compra?.estado === 'RECIBIDO';
  const [f, setF] = useState(() => ({
    proveedor: compra?.proveedor || '', factura: compra?.factura || '', fecha: compra?.fecha || hoyISO(), cuenta: compra?.cuenta || config.cuentas[0],
    bolsillo: compra?.bolsillo ?? norm(config.bolsillos.find((b) => b.compras)?.nombre || ''), nota: compra?.nota || '', recibida: !compra,
  }));
  const [items, setItems] = useState(() => (compra?.items || []).map((i, n) => ({ ...i, clave: n })));
  const [buscar, setBuscar] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const t = buscar.trim().toLowerCase();
  const sugeridos = t ? productos.filter((p) => p.nombre.toLowerCase().includes(t) && !items.some((i) => i.productoId === p.id)).slice(0, 6) : [];
  const agregar = (p) => { setItems((l) => [...l, { clave: Date.now(), productoId: p?.id || '', nombre: p?.nombre || buscar.trim(), cantidad: 1, costo: p?.costo || '' }]); setBuscar(''); };
  const cambiar = (clave, k, v) => setItems((l) => l.map((i) => (i.clave === clave ? { ...i, [k]: v } : i)));
  const total = items.reduce((s, i) => s + num(i.cantidad) * num(i.costo), 0);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const guardar = async () => {
    if (!items.length) return setError('Agrega al menos un producto.');
    if (items.some((i) => !(num(i.cantidad) > 0) || !(num(i.costo) > 0))) return setError('Cada producto necesita cantidad y costo.');
    setOcupado(true);
    try {
      await guardarCompra(uid, { ...f, items }, productos, compra);
      onAviso?.(f.recibida && !recibida ? 'Compra registrada: el stock ya subió' : 'Compra guardada');
      onCerrar();
    } catch (e) { console.error(e); setError('No se pudo guardar. Intenta de nuevo.'); setOcupado(false); }
    return undefined;
  };
  return (
    <Modal titulo={compra ? 'Compra' : 'Registrar compra'} subtitulo="Lo que compras a tus proveedores: sale de tu caja y entra a tu existencia" ancho="sm:max-w-2xl" onCerrar={onCerrar}
      pie={(
        <div className="flex items-center gap-2">
          <div className="mr-auto"><p className="text-[10px] font-extrabold uppercase text-slate-400">Total</p><p className="font-black text-slate-900 tabular-nums">{pesos(total)}</p></div>
          <Boton variante="suave" onClick={onCerrar}>Cancelar</Boton>
          <Boton onClick={guardar} disabled={ocupado}>{ocupado ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Guardar</Boton>
        </div>
      )}>
      <div className="space-y-3.5">
        <div className="grid sm:grid-cols-3 gap-3">
          <Campo etiqueta="Proveedor"><input value={f.proveedor} onChange={(e) => set('proveedor', e.target.value)} placeholder="Ej: Distribuidora Beauty" className={claseInput} /></Campo>
          <Campo etiqueta="N.º de factura"><input value={f.factura} onChange={(e) => set('factura', e.target.value)} placeholder="Opcional" className={claseInput} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} className={claseInput} /></Campo>
        </div>
        {!recibida && (
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar producto de tu existencia o escribir otro" className={`${claseInput} pl-9`} />
            {t && (
              <div className="vk-aparecer absolute z-10 left-0 right-0 mt-1 bg-white rounded-2xl shadow-xl ring-1 ring-slate-200 p-1">
                {sugeridos.map((p) => (
                  <button key={p.id} type="button" onClick={() => agregar(p)} className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer">
                    <span className="text-sm font-bold text-slate-800 truncate flex items-center gap-2"><Package size={14} className="text-sky-500" /> {p.nombre}</span>
                    <span className="text-[11px] font-bold text-slate-400 shrink-0">Stock {p.stock || 0} · costo {pesos(p.costo || 0)}</span>
                  </button>
                ))}
                <button type="button" onClick={() => agregar(null)} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer text-sm font-bold text-slate-600">
                  <PenLine size={14} /> Agregar «{buscar.trim()}» (no se guarda en la existencia)
                </button>
              </div>
            )}
          </div>
        )}
        {!items.length ? <p className="text-xs text-slate-400 text-center py-3">Busca los productos de la factura. Los de tu existencia suben su stock al recibir la compra.</p> : (
          <div className="space-y-2">
            {items.map((i) => (
              <div key={i.clave} className="vk-aparecer rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-2.5">
                <div className="flex items-center gap-2">
                  <p className="flex-1 min-w-0 text-sm font-extrabold text-slate-900 truncate">{i.nombre}</p>
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${i.productoId ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-600'}`}>{i.productoId ? (i.cargado ? 'En existencia ✓' : 'Existencia') : 'Otro'}</span>
                  {!recibida && <button type="button" onClick={() => setItems((l) => l.filter((x) => x.clave !== i.clave))} aria-label="Quitar" className="w-7 h-7 rounded-full hover:bg-white flex items-center justify-center text-slate-400 cursor-pointer"><Trash2 size={14} /></button>}
                </div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <label><span className="block text-[10px] font-bold text-slate-400">Cantidad</span><input disabled={recibida} inputMode="numeric" value={i.cantidad} onChange={(e) => cambiar(i.clave, 'cantidad', soloNum(e.target.value))} className="w-full bg-white ring-1 ring-slate-200 rounded-xl px-3 py-2 text-[16px] sm:text-sm outline-none focus:ring-2 focus:ring-blue-500 tabular-nums disabled:opacity-60" /></label>
                  <label><span className="block text-[10px] font-bold text-slate-400">Costo c/u</span><input disabled={recibida} inputMode="numeric" value={i.costo} onChange={(e) => cambiar(i.clave, 'costo', soloNum(e.target.value))} className="w-full bg-white ring-1 ring-slate-200 rounded-xl px-3 py-2 text-[16px] sm:text-sm outline-none focus:ring-2 focus:ring-blue-500 tabular-nums disabled:opacity-60" /></label>
                  <div className="text-right"><span className="block text-[10px] font-bold text-slate-400">Subtotal</span><p className="font-black text-slate-900 tabular-nums pt-2">{pesos(num(i.cantidad) * num(i.costo))}</p></div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <SelectorCuenta cuentas={config.cuentas} valor={f.cuenta} onCambiar={(v) => set('cuenta', v)} etiqueta="Pagado con" />
          <SelectorBolsillo bolsillos={bolsillos} valor={f.bolsillo} onCambiar={(v) => set('bolsillo', v)} />
        </div>
        <Campo etiqueta="Nota (opcional)"><input value={f.nota} onChange={(e) => set('nota', e.target.value)} className={claseInput} /></Campo>
        {!compra && (
          <label className="flex items-start gap-3 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-3 cursor-pointer">
            <input type="checkbox" checked={f.recibida} onChange={(e) => set('recibida', e.target.checked)} className="mt-0.5 w-5 h-5 accent-emerald-600" />
            <span className="text-sm"><b className="text-emerald-800">Ya llegó la mercancía</b><span className="block text-xs text-emerald-700">El stock de cada producto sube ahora y su costo se actualiza. Si aún no llega, queda pendiente y la recibes después.</span></span>
          </label>
        )}
        {recibida && <p className="text-xs font-bold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200 rounded-xl px-3 py-2">Esta compra ya entró a la existencia: los productos no se pueden cambiar. Si fue un error, cancélala y regístrala de nuevo.</p>}
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Movimientos de dinero ─────────── */
export const TIPOS_FORM_AJUSTE = [
  { id: 'traslado', texto: 'Traslado', ayuda: 'Mover dinero entre cuentas', Icono: ArrowLeftRight, color: 'from-sky-500 to-blue-600' },
  { id: 'ingreso', texto: 'Entrada', ayuda: 'Aporte del dueño, otro ingreso', Icono: ArrowDownCircle, color: 'from-emerald-500 to-teal-500' },
  { id: 'retiro', texto: 'Retiro', ayuda: 'El dueño saca dinero', Icono: ArrowUpCircle, color: 'from-orange-500 to-amber-500' },
  { id: 'prestamo', texto: 'Préstamo', ayuda: 'Dinero prestado que pagarás', Icono: HandCoins, color: 'from-violet-500 to-fuchsia-500' },
  { id: 'pago_prestamo', texto: 'Pagar préstamo', ayuda: 'Abono a un préstamo', Icono: Banknote, color: 'from-rose-500 to-pink-500' },
  { id: 'bolsillo', texto: 'Bolsillos', ayuda: 'Mover entre bolsillos', Icono: PiggyBank, color: 'from-cyan-500 to-sky-600' },
];

export function ModalAjuste({ uid, config, bolsillos, prestamos = [], tipoInicial = 'traslado', onCerrar, onAviso }) {
  const [f, setF] = useState({
    tipo: tipoInicial, cuenta: config.cuentas[0], cuentaDestino: config.cuentas[1] || config.cuentas[0], valor: '', concepto: '', prestamista: prestamos[0]?.prestamista || '',
    origen: LIBRE, destino: norm(bolsillos[0]?.nombre || ''), fecha: hoyISO(),
  });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const guardar = async () => {
    if (!(num(f.valor) > 0)) return setError('Escribe el valor.');
    if (f.tipo === 'traslado' && f.cuenta === f.cuentaDestino) return setError('Elige dos cuentas diferentes.');
    if (f.tipo === 'bolsillo' && f.origen === f.destino) return setError('Elige dos bolsillos diferentes.');
    if ((f.tipo === 'prestamo' || f.tipo === 'pago_prestamo') && !f.prestamista.trim()) return setError('Escribe quién te prestó.');
    if (!f.concepto.trim() && f.tipo !== 'pago_prestamo') return setError('Escribe el motivo.');
    setOcupado(true);
    const base = { tipo: f.tipo, valor: f.valor, fecha: f.fecha, concepto: f.concepto.trim().slice(0, 160) };
    const datos = f.tipo === 'traslado' ? { ...base, cuenta: f.cuenta, cuentaDestino: f.cuentaDestino }
      : f.tipo === 'bolsillo' ? { ...base, origen: f.origen, destino: f.destino }
        : { ...base, cuenta: f.cuenta, ...(f.tipo.includes('prestamo') ? { prestamista: norm(f.prestamista).slice(0, 60) } : {}) };
    try { await crearAjuste(uid, datos); onAviso?.('Movimiento registrado'); onCerrar(); } catch (e) { console.error(e); setError('No se pudo guardar.'); setOcupado(false); }
    return undefined;
  };
  const opcionesBolsillo = [{ k: LIBRE, t: 'Dinero libre' }, ...bolsillos.map((b) => ({ k: norm(b.nombre), t: `${norm(b.nombre)} · ${pesos(b.disponible || 0)}` }))];
  return (
    <Modal titulo="Movimiento de dinero" subtitulo="Traslados, entradas, retiros, préstamos y bolsillos" ancho="sm:max-w-xl" onCerrar={onCerrar} pie={<Pie onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} />}>
      <div className="space-y-3.5">
        <div className="grid grid-cols-3 gap-2">
          {TIPOS_FORM_AJUSTE.map(({ id, texto, ayuda, Icono, color }) => (
            <button key={id} type="button" onClick={() => { set('tipo', id); setError(''); }} className={`vk-presion relative overflow-hidden text-left rounded-2xl p-2.5 ring-1 cursor-pointer transition-all duration-300 ${f.tipo === id ? 'ring-transparent text-white shadow-lg' : 'ring-slate-200 bg-white text-slate-700'}`}>
              {f.tipo === id && <span className={`absolute inset-0 bg-gradient-to-br ${color}`} />}
              <span className="relative"><Icono size={17} /><span className="block text-sm font-black mt-1">{texto}</span><span className={`block text-[10px] leading-tight ${f.tipo === id ? 'text-white/85' : 'text-slate-400'}`}>{ayuda}</span></span>
            </button>
          ))}
        </div>
        {f.tipo === 'bolsillo' ? (
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Sale de"><select value={f.origen} onChange={(e) => set('origen', e.target.value)} className={claseInput}>{opcionesBolsillo.map((o) => <option key={o.k} value={o.k}>{o.t}</option>)}</select></Campo>
            <Campo etiqueta="Entra a"><select value={f.destino} onChange={(e) => set('destino', e.target.value)} className={claseInput}>{opcionesBolsillo.map((o) => <option key={o.k} value={o.k}>{o.t}</option>)}</select></Campo>
          </div>
        ) : f.tipo === 'traslado' ? (
          <div className="grid grid-cols-2 gap-3">
            <SelectorCuenta cuentas={config.cuentas} valor={f.cuenta} onCambiar={(v) => set('cuenta', v)} etiqueta="Sale de" />
            <SelectorCuenta cuentas={config.cuentas} valor={f.cuentaDestino} onCambiar={(v) => set('cuentaDestino', v)} etiqueta="Entra a" />
          </div>
        ) : (
          <SelectorCuenta cuentas={config.cuentas} valor={f.cuenta} onCambiar={(v) => set('cuenta', v)} etiqueta={['retiro', 'pago_prestamo'].includes(f.tipo) ? 'Sale de' : 'Entra a'} />
        )}
        {(f.tipo === 'prestamo' || f.tipo === 'pago_prestamo') && (
          <Campo etiqueta="¿Quién te prestó?">
            <input list="vk-prestamistas" value={f.prestamista} onChange={(e) => set('prestamista', e.target.value)} placeholder="Nombre o entidad" className={claseInput} />
            <datalist id="vk-prestamistas">{prestamos.map((p) => <option key={p.prestamista} value={p.prestamista}>{`Debes ${pesos(p.debe)}`}</option>)}</datalist>
          </Campo>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Valor"><input inputMode="numeric" value={f.valor} onChange={(e) => set('valor', soloNum(e.target.value))} className={`${claseInput} tabular-nums`} /></Campo>
          <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} className={claseInput} /></Campo>
        </div>
        <Campo etiqueta="Motivo"><input value={f.concepto} onChange={(e) => set('concepto', e.target.value)} placeholder={f.tipo === 'traslado' ? 'Ej: consignación del efectivo' : f.tipo === 'retiro' ? 'Ej: retiro del dueño' : ''} className={claseInput} /></Campo>
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Repartir un cobro entre cuentas ─────────── */
export function ModalAsignar({ uid, config, entrada, onCerrar, onAviso }) {
  const [pagos, setPagos] = useState(() => {
    const p = entrada.pagos.filter((x) => x.cuenta !== SIN_CUENTA);
    return p.length ? p.map((x) => ({ ...x, valor: String(x.valor) })) : [{ cuenta: config.cuentas[0], valor: String(entrada.valor) }];
  });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const suma = pagos.reduce((s, p) => s + num(p.valor), 0);
  const falta = entrada.valor - suma;
  const guardar = async () => {
    if (Math.abs(falta) > 0.5) return setError(falta > 0 ? `Faltan ${pesos(falta)} por asignar.` : `Sobran ${pesos(-falta)}.`);
    setOcupado(true);
    try { await asignarPagos(uid, entrada.id, pagos); onAviso?.('Cobro asignado'); onCerrar(); } catch (e) { console.error(e); setError('No se pudo guardar.'); setOcupado(false); }
    return undefined;
  };
  return (
    <Modal titulo="¿En qué cuenta entró?" subtitulo={`${entrada.lineas.map((l) => l.nombre).join(', ')} · ${entrada.cliente} · ${pesos(entrada.valor)}`} onCerrar={onCerrar} pie={<Pie onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} />}>
      <div className="space-y-3">
        <p className="text-xs text-slate-500">Si el cliente pagó una parte en efectivo y otra por transferencia, agrega las dos.</p>
        {pagos.map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <select value={p.cuenta} onChange={(e) => setPagos((l) => l.map((x, n) => (n === i ? { ...x, cuenta: e.target.value } : x)))} aria-label="Cuenta" className={`${claseInput} flex-1`}>
              {config.cuentas.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input inputMode="numeric" value={p.valor} onChange={(e) => setPagos((l) => l.map((x, n) => (n === i ? { ...x, valor: soloNum(e.target.value) } : x)))} aria-label="Valor" className={`${claseInput} w-32 text-right tabular-nums`} />
            {pagos.length > 1 && <button type="button" onClick={() => setPagos((l) => l.filter((_, n) => n !== i))} aria-label="Quitar" className="vk-presion w-9 h-9 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={15} /></button>}
          </div>
        ))}
        <div className="flex items-center justify-between">
          <Boton variante="borde" onClick={() => setPagos((l) => [...l, { cuenta: config.cuentas.find((c) => !l.some((x) => x.cuenta === c)) || config.cuentas[0], valor: String(Math.max(0, falta)) }])}><Plus size={15} /> Dividir pago</Boton>
          <span className={`text-sm font-black tabular-nums ${Math.abs(falta) < 1 ? 'text-emerald-600' : 'text-rose-600'}`}>{Math.abs(falta) < 1 ? 'Completo ✓' : `${falta > 0 ? 'Faltan' : 'Sobran'} ${pesos(Math.abs(falta))}`}</span>
        </div>
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Cierre de caja ─────────── */
export function ModalCierre({ uid, cuentas, onCerrar, onAviso }) {
  const [contado, setContado] = useState({});
  const [nota, setNota] = useState('');
  const [responsable, setResponsable] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const filas = cuentas.filter((c) => c.nombre !== SIN_CUENTA).map((c) => ({ cuenta: c.nombre, sistema: c.saldo, contado: contado[c.nombre] ?? '' }));
  const diferencia = filas.reduce((s, f) => s + (f.contado === '' ? 0 : num(f.contado) - f.sistema), 0);
  const guardar = async () => {
    if (filas.some((f) => f.contado === '')) return setError('Cuenta el dinero de todas las cuentas (si una está vacía escribe 0).');
    setOcupado(true);
    try {
      await cerrarCaja(uid, { fecha: hoyISO(), conteos: filas, nota, responsable });
      onAviso?.(Math.abs(diferencia) < 1 ? 'Caja cerrada: todo cuadra' : `Caja cerrada con ${diferencia < 0 ? 'faltante' : 'sobrante'} de ${pesos(Math.abs(diferencia))}`);
      onCerrar();
    } catch (e) { console.error(e); setError('No se pudo cerrar la caja.'); setOcupado(false); }
    return undefined;
  };
  return (
    <Modal titulo="Cerrar caja" subtitulo="Cuenta el dinero real de cada cuenta y compáralo con el sistema" ancho="sm:max-w-xl" onCerrar={onCerrar}
      pie={<Pie onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} texto="Cerrar caja" />}>
      <div className="space-y-3">
        {filas.map((f) => {
          const dif = f.contado === '' ? null : num(f.contado) - f.sistema;
          return (
            <div key={f.cuenta} className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-black text-slate-900 flex items-center gap-1.5"><Landmark size={15} className="text-sky-600" /> {f.cuenta}</p>
                <p className="text-xs text-slate-500">Sistema <b className="text-slate-800 tabular-nums">{pesos(f.sistema)}</b></p>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <input inputMode="numeric" value={f.contado} onChange={(e) => setContado((c) => ({ ...c, [f.cuenta]: soloNum(e.target.value) }))} placeholder="Dinero contado" aria-label={`Dinero contado en ${f.cuenta}`} className={`${claseInput} flex-1 tabular-nums`} />
                <button type="button" onClick={() => setContado((c) => ({ ...c, [f.cuenta]: String(Math.max(0, Math.round(f.sistema))) }))} className="vk-presion text-xs font-extrabold text-sky-700 bg-sky-50 ring-1 ring-sky-200 rounded-xl px-3 py-2.5 cursor-pointer">Cuadra</button>
              </div>
              {dif !== null && (
                <p className={`vk-aparecer text-xs font-black mt-1.5 ${Math.abs(dif) < 1 ? 'text-emerald-600' : dif < 0 ? 'text-rose-600' : 'text-amber-600'}`}>
                  {Math.abs(dif) < 1 ? 'Cuadra perfecto ✓' : `${dif < 0 ? 'Faltan' : 'Sobran'} ${pesos(Math.abs(dif))}`}
                </p>
              )}
            </div>
          );
        })}
        {Math.abs(diferencia) >= 1 && (
          <p className="flex items-start gap-2 text-xs font-bold text-amber-800 bg-amber-50 ring-1 ring-amber-200 rounded-xl px-3 py-2"><AlertTriangle size={15} className="shrink-0" /> La diferencia de {pesos(Math.abs(diferencia))} quedará registrada como ajuste de cierre para que tus saldos sean los reales.</p>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <Campo etiqueta="Responsable (opcional)"><input value={responsable} onChange={(e) => setResponsable(e.target.value)} className={claseInput} /></Campo>
          <Campo etiqueta="Nota (opcional)"><input value={nota} onChange={(e) => setNota(e.target.value)} className={claseInput} /></Campo>
        </div>
        <MensajeError texto={error} />
      </div>
    </Modal>
  );
}

/* ─────────── Costo de insumos por servicio ─────────── */
export function ModalInsumos({ uid, config, servicios, onCerrar, onAviso }) {
  const nombres = useMemo(() => [...new Set([...servicios, ...Object.keys(config.insumosServicio)])].sort((a, b) => a.localeCompare(b, 'es')), [servicios, config.insumosServicio]);
  const [valores, setValores] = useState(() => Object.fromEntries(nombres.map((n) => [n, config.insumosServicio[n] ? String(config.insumosServicio[n]) : ''])));
  const [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    setOcupado(true);
    const limpio = Object.fromEntries(Object.entries(valores).filter(([, v]) => num(v) > 0).map(([k, v]) => [k, num(v)]));
    try { await guardarConfig(uid, { insumosServicio: limpio }); onAviso?.('Costos de insumos guardados'); onCerrar(); } catch (e) { console.error(e); setOcupado(false); }
  };
  return (
    <Modal titulo="Insumos por servicio" subtitulo="Lo que gastas en material cada vez que haces el servicio" onCerrar={onCerrar} pie={<Pie onCerrar={onCerrar} onGuardar={guardar} ocupado={ocupado} />}>
      <div className="space-y-2.5">
        <p className="text-xs text-slate-500">Ej: cuchilla, talco, cuello desechable, tinte, cera… Las cortesías que eliges al finalizar el servicio se suman solas.</p>
        {!nombres.length && <p className="text-sm text-slate-400 text-center py-4">Aún no hay servicios finalizados.</p>}
        {nombres.map((n) => (
          <div key={n} className="flex items-center gap-3">
            <span className="flex-1 text-sm font-extrabold text-slate-700 truncate">{n}</span>
            <input inputMode="numeric" value={valores[n] || ''} onChange={(e) => setValores((v) => ({ ...v, [n]: soloNum(e.target.value) }))} placeholder="0" aria-label={`Insumos de ${n}`} className={`${claseInput} w-32 text-right tabular-nums`} />
          </div>
        ))}
      </div>
    </Modal>
  );
}

export { nombreBarbero };
