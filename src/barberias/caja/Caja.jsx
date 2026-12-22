// Caja del establecimiento: cada peso que entra y sale, unido a la existencia.
// Pestañas: Arqueo · Ingresos · Rentabilidad · Compras · Gastos · Movimientos · Cierres · Finanzas · Existencia.
import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  Landmark, PieChart, TrendingUp, Gem, ShoppingCart, Receipt, ArrowLeftRight, Lock, Package, Plus, Settings2, Download, Banknote, CreditCard,
  Smartphone, Wallet, PiggyBank, HandCoins, AlertTriangle, CheckCircle2, Truck, Ban, PackageCheck, Pencil, Trash2, Scissors, Sparkles, ChevronRight,
  Users, Calculator, Loader2,
} from 'lucide-react';
import { Boton, Kpi, Modal, Vacio } from '../ui';
import { fechaCorta, hoyISO, pesos, rangoPeriodo, sumarDias } from '../utilBarberia';
import Existencia from '../existencia/Existencia';
const FinanzasBarberia = lazy(() => import('../FinanzasBarberia'));
import {
  SIN_CUENTA, TIPOS_AJUSTE, calcularArqueo, calcularRentabilidad, construirEntradas, construirSalidas, flujoMensual, libroDeCaja, norm, num,
} from './finanzasCaja';
import { anularDoc, cancelarCompra, cuentaPorNombre, eliminarGasto, recibirCompra, useCaja } from './datosCaja';
import {
  ModalAbrirCaja, ModalAjuste, ModalAsignar, ModalCierre, ModalCompra, ModalConfigCaja, ModalGasto, ModalInsumos, TIPOS_FORM_AJUSTE,
} from './FormulariosCaja';

const PESTANAS = [
  { id: 'arqueo', texto: 'Arqueo', Icono: PieChart },
  { id: 'ingresos', texto: 'Ingresos', Icono: TrendingUp },
  { id: 'rentabilidad', texto: 'Rentabilidad', Icono: Gem },
  { id: 'compras', texto: 'Compras', Icono: ShoppingCart },
  { id: 'gastos', texto: 'Gastos', Icono: Receipt },
  { id: 'movimientos', texto: 'Movimientos', Icono: ArrowLeftRight },
  { id: 'cierres', texto: 'Cierres', Icono: Lock },
  { id: 'finanzas', texto: 'Finanzas', Icono: Calculator },
  { id: 'existencia', texto: 'Existencia', Icono: Package },
];
// Pestañas que sirven aunque la caja todavía no se haya abierto.
const SIN_ABRIR = ['finanzas', 'existencia'];

const PERIODOS = [['hoy', 'Hoy'], ['semana', 'Semana'], ['quincena', 'Quincena'], ['mes', 'Mes'], ['anterior', 'Mes anterior'], ['anio', 'Año'], ['todo', 'Todo']];
function rangoDe(periodo) {
  const hoy = hoyISO();
  if (periodo === 'todo') return ['', ''];
  if (periodo === 'anio') return [`${hoy.slice(0, 4)}-01-01`, `${hoy.slice(0, 4)}-12-31`];
  if (periodo === 'anterior') {
    const d = new Date(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 2, 1);
    const fin = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const f = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    return [f(d), f(fin)];
  }
  return rangoPeriodo(periodo, sumarDias(hoy, -6), hoy);
}

const iconoCuenta = (c) => (c.includes('EFECTIVO') || c.includes('CAJA') ? Banknote : c.includes('DATÁFONO') || c.includes('TARJETA') ? CreditCard : c === SIN_CUENTA ? AlertTriangle : Smartphone);
const fecha = (iso) => (iso ? fechaCorta(iso) : '');
const porcentaje = (v) => `${Math.round(v * 100)}%`;

function descargarCSV(nombre, filas) {
  const csv = filas.map((f) => f.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Tarjeta({ titulo, Icono, accion, children, className = '' }) {
  return (
    <section className={`bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-sm ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-black text-slate-900 flex items-center gap-2">{Icono && <span className="w-8 h-8 rounded-xl bg-vk-suave text-blue-600 flex items-center justify-center"><Icono size={16} /></span>}{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

const Fila = ({ izquierda, derecha, onClick, className = '' }) => {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick} className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-2xl ${onClick ? 'vk-presion hover:bg-slate-50 cursor-pointer' : ''} ${className}`}>
      <div className="flex-1 min-w-0">{izquierda}</div><div className="shrink-0 text-right">{derecha}</div>
    </Comp>
  );
};

/* ─────────────────────────── Pestañas ─────────────────────────── */

function PestanaArqueo({ arqueo, rent, flujo, onPagar, onIr, onAjuste }) {
  const t = arqueo.totales;
  const max = Math.max(1, ...flujo.flatMap((m) => [m.entradas, m.salidas]));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <Kpi titulo="Entró" valor={pesos(arqueo.entradasPeriodo)} detalle={`Servicios ${pesos(t.servicios)} · Productos ${pesos(t.productos)}`} Icono={TrendingUp} color="bg-emerald-50 text-emerald-600" />
        <Kpi titulo="Salió" valor={pesos(arqueo.salidasPeriodo)} detalle={`Gastos ${pesos(t.gastos)} · Compras ${pesos(t.compras)}`} Icono={Receipt} color="bg-rose-50 text-rose-600" />
        <Kpi titulo="Flujo de caja" valor={pesos(arqueo.flujo)} detalle="Lo que entró menos lo que salió" Icono={Wallet} color={arqueo.flujo >= 0 ? 'bg-sky-50 text-sky-600' : 'bg-rose-50 text-rose-600'} />
        <Kpi titulo="Utilidad real" valor={pesos(rent.utilidad)} detalle="Después de comisiones, insumos y gastos" Icono={Gem} destacado />
      </div>

      {t.porAsignar > 0 && (
        <button type="button" onClick={() => onIr('ingresos', 'sin')} className="vk-presion vk-aparecer w-full flex items-center gap-3 text-left bg-amber-50 ring-1 ring-amber-200 rounded-2xl px-4 py-3 cursor-pointer">
          <AlertTriangle size={20} className="text-amber-600 shrink-0" />
          <span className="flex-1 text-sm text-amber-900"><b>{pesos(t.porAsignar)} sin cuenta</b> en {t.porAsignarN} cobro{t.porAsignarN === 1 ? '' : 's'}. Dinos en qué cuenta entró para que el saldo cuadre.</span>
          <ChevronRight size={18} className="text-amber-600" />
        </button>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Tarjeta titulo="Cuentas" Icono={Landmark} accion={<Boton variante="borde" className="!px-3 !py-1.5 text-xs" onClick={() => onAjuste('traslado')}><ArrowLeftRight size={13} /> Trasladar</Boton>}>
          <div className="space-y-1">
            {arqueo.cuentas.map((c) => {
              const Icono = iconoCuenta(c.nombre);
              return (
                <Fila key={c.nombre} izquierda={(
                  <div className="flex items-center gap-3">
                    <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${c.nombre === SIN_CUENTA ? 'bg-amber-100 text-amber-600' : 'bg-vk-suave text-blue-600'}`}><Icono size={18} /></span>
                    <div className="min-w-0"><p className="font-extrabold text-slate-900 truncate">{c.nombre}</p><p className="text-[11px] text-slate-500 tabular-nums">Periodo: +{pesos(c.periodoEntradas)} · −{pesos(c.periodoSalidas)}</p></div>
                  </div>
                )} derecha={<p className={`font-black tabular-nums ${c.saldo < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{pesos(c.saldo)}</p>} />
              );
            })}
          </div>
          <div className="mt-2 pt-3 border-t border-slate-100 flex items-center justify-between px-3"><span className="text-sm font-extrabold text-slate-500">Total real</span><span className="text-lg font-black text-slate-900 tabular-nums">{pesos(arqueo.saldo)}</span></div>
        </Tarjeta>

        <Tarjeta titulo="Bolsillos" Icono={PiggyBank} accion={<Boton variante="borde" className="!px-3 !py-1.5 text-xs" onClick={() => onAjuste('bolsillo')}><ArrowLeftRight size={13} /> Mover</Boton>}>
          <div className="space-y-3">
            {arqueo.bolsillos.map((b, i) => {
              const tope = Math.max(b.asignado + Math.max(0, b.movido), 1);
              const pct = Math.max(0, Math.min(100, (b.disponible / tope) * 100));
              return (
                <div key={b.nombre} className="vk-aparecer" style={{ animationDelay: `${i * 50}ms` }}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <p className="font-extrabold text-slate-800 truncate flex items-center gap-1.5">{b.compras && <Package size={13} className="text-emerald-600" />}{b.nombre} <span className="text-[11px] font-bold text-slate-400">{b.porcentaje}%</span></p>
                    <p className={`font-black tabular-nums ${b.disponible < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{pesos(b.disponible)}</p>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 mt-1 overflow-hidden"><div className={`h-full rounded-full transition-all duration-700 ${b.disponible < 0 ? 'bg-rose-400' : 'bg-vk'}`} style={{ width: `${b.disponible < 0 ? 100 : pct}%` }} /></div>
                  <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">Apartado {pesos(b.asignado)}{b.movido ? ` · movido ${pesos(b.movido)}` : ''} · usado {pesos(b.usado)}</p>
                </div>
              );
            })}
          </div>
        </Tarjeta>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Tarjeta titulo="Comisiones del equipo" Icono={Users}>
          {!arqueo.profesionales.length ? <p className="text-sm text-slate-400 text-center py-4">Aún no hay servicios del equipo desde que abriste la caja.</p> : (
            <div className="space-y-1">
              {arqueo.profesionales.map((p) => (
                <Fila key={p.id} izquierda={(
                  <div className="min-w-0"><p className="font-extrabold text-slate-900 truncate">{p.nombre}</p><p className="text-[11px] text-slate-500 tabular-nums">{p.servicios} servicios · produjo {pesos(p.producido)} · ganó {pesos(p.comision)} · pagado {pesos(p.pagado)}</p></div>
                )} derecha={p.pendiente > 0
                  ? <Boton className="!px-3 !py-1.5 text-xs" onClick={() => onPagar(p)}><HandCoins size={13} /> Pagar {pesos(p.pendiente)}</Boton>
                  : <span className="text-xs font-black text-emerald-600 flex items-center gap-1"><CheckCircle2 size={14} /> Al día</span>} />
              ))}
              <p className="text-[11px] text-slate-500 px-3 pt-2">Por pagar en total: <b className="text-slate-800">{pesos(arqueo.comisionesPorPagar)}</b>. Las propinas ({pesos(arqueo.profesionales.reduce((s, p) => s + p.propinas, 0))}) son de cada profesional y no entran a la caja.</p>
            </div>
          )}
        </Tarjeta>

        <Tarjeta titulo="Últimos 6 meses" Icono={TrendingUp}>
          <div className="flex items-center gap-4 text-[11px] font-bold text-slate-500 mb-2">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Entradas</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> Salidas</span>
          </div>
          <div className="flex items-end gap-2 sm:gap-3 h-40" role="img" aria-label="Entradas y salidas de los últimos seis meses">
            {flujo.map((m) => (
              <div key={m.clave} className="flex-1 h-full flex flex-col justify-end items-center gap-1 group">
                <div className="w-full flex-1 flex items-end justify-center gap-[2px]">
                  <div title={`Entradas ${m.etiqueta}: ${pesos(m.entradas)}`} className="w-1/2 max-w-5 rounded-t-[4px] bg-emerald-500 transition-all duration-700 group-hover:opacity-80" style={{ height: `${(m.entradas / max) * 100}%`, minHeight: m.entradas ? 3 : 0 }} />
                  <div title={`Salidas ${m.etiqueta}: ${pesos(m.salidas)}`} className="w-1/2 max-w-5 rounded-t-[4px] bg-rose-400 transition-all duration-700 group-hover:opacity-80" style={{ height: `${(m.salidas / max) * 100}%`, minHeight: m.salidas ? 3 : 0 }} />
                </div>
                <span className="text-[10px] font-bold text-slate-400 capitalize">{m.etiqueta}</span>
              </div>
            ))}
          </div>
          <table className="sr-only"><tbody>{flujo.map((m) => <tr key={m.clave}><td>{m.etiqueta}</td><td>{m.entradas}</td><td>{m.salidas}</td></tr>)}</tbody></table>
        </Tarjeta>
      </div>

      {arqueo.prestamos.length > 0 && (
        <Tarjeta titulo="Préstamos" Icono={HandCoins} accion={<Boton variante="borde" className="!px-3 !py-1.5 text-xs" onClick={() => onAjuste('pago_prestamo')}>Abonar</Boton>}>
          {arqueo.prestamos.map((p) => (
            <Fila key={p.prestamista} izquierda={<div><p className="font-extrabold text-slate-900">{p.prestamista}</p><p className="text-[11px] text-slate-500 tabular-nums">Prestado {pesos(p.prestado)} · pagado {pesos(p.pagado)}</p></div>}
              derecha={<p className={`font-black tabular-nums ${p.debe > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{p.debe > 0 ? `Debes ${pesos(p.debe)}` : 'Pagado ✓'}</p>} />
          ))}
        </Tarjeta>
      )}
    </div>
  );
}

function PestanaIngresos({ entradas, filtro, onFiltro, onAsignar }) {
  const lista = entradas.filter((e) => (filtro === 'servicios' ? e.origen === 'servicio' : filtro === 'productos' ? e.origen === 'producto' : filtro === 'sin' ? e.pagos.some((p) => p.cuenta === SIN_CUENTA) : true));
  const total = lista.reduce((s, e) => s + e.valor, 0);
  const [ver, setVer] = useState(60);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {[['', 'Todo'], ['servicios', 'Servicios'], ['productos', 'Productos'], ['sin', 'Sin cuenta']].map(([id, texto]) => (
          <button key={id} type="button" onClick={() => onFiltro(id)} className={`vk-presion px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${filtro === id ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600'}`}>{texto}</button>
        ))}
        <span className="ml-auto text-sm font-black text-slate-900 tabular-nums">{lista.length} · {pesos(total)}</span>
      </div>
      {!lista.length ? <Vacio Icono={TrendingUp} titulo="Sin ingresos en este periodo" texto="Los servicios finalizados y los productos vendidos aparecen aquí solos." /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-2 shadow-sm divide-y divide-slate-100">
          {lista.slice(0, ver).map((e) => {
            const sin = e.pagos.some((p) => p.cuenta === SIN_CUENTA);
            return (
              <Fila key={e.id} onClick={() => onAsignar(e)} izquierda={(
                <div className="flex items-start gap-3">
                  <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${e.origen === 'servicio' ? 'bg-vk-suave text-blue-600' : 'bg-violet-50 text-violet-600'}`}>{e.origen === 'servicio' ? <Scissors size={17} /> : <Package size={17} />}</span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">{e.lineas.map((l) => (l.cantidad > 1 ? `${l.cantidad}× ${l.nombre}` : l.nombre)).join(', ')}</p>
                    <p className="text-[11px] text-slate-500 truncate">{fecha(e.fecha)} · {e.cliente}{e.profesional ? ` · ${e.profesional}` : ''}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {e.pagos.map((p, i) => <span key={i} className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${p.cuenta === SIN_CUENTA ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{p.cuenta === SIN_CUENTA ? 'Sin cuenta · asignar' : p.cuenta}{e.pagos.length > 1 ? ` ${pesos(p.valor)}` : ''}</span>)}
                    </div>
                  </div>
                </div>
              )} derecha={(
                <div>
                  <p className="font-black text-slate-900 tabular-nums">{pesos(e.valor)}</p>
                  {e.comision > 0 && <p className="text-[10px] text-slate-400 tabular-nums">Comisión {pesos(e.comision)}</p>}
                  {e.costo > 0 && <p className="text-[10px] text-slate-400 tabular-nums">Costo {pesos(e.costo)}</p>}
                  {sin && <p className="text-[10px] font-black text-amber-600">Asignar</p>}
                </div>
              )} />
            );
          })}
          {lista.length > ver && <div className="p-2"><Boton variante="suave" className="w-full" onClick={() => setVer((v) => v + 60)}>Ver más ({lista.length - ver})</Boton></div>}
        </div>
      )}
    </div>
  );
}

function PestanaRentabilidad({ rent, onInsumos }) {
  const maxU = Math.max(1, ...rent.servicios.map((s) => Math.abs(s.utilidad)));
  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-sky-900 text-white p-4 sm:p-5 shadow-lg">
        <Gem size={120} className="absolute -right-6 -bottom-8 opacity-10 rotate-12" />
        <p className="text-xs font-extrabold uppercase tracking-wider text-sky-200">Lo que de verdad te deja cada servicio</p>
        <p className="text-sm text-white/85 mt-1 max-w-xl">Ingreso − comisión del profesional − insumos (cortesías que se usaron + material que configuras). Los gastos fijos se muestran aparte.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          {[['Margen servicios', rent.margenServicios], ['Margen productos', rent.margenProductos], ['Insumos usados', rent.insumos], ['Gastos fijos', rent.gastos]].map(([t, v]) => (
            <div key={t} className="bg-white/10 ring-1 ring-white/15 rounded-2xl p-3"><p className="text-[10px] font-extrabold uppercase text-sky-200">{t}</p><p className="font-black text-lg tabular-nums">{pesos(v)}</p></div>
          ))}
        </div>
        {rent.gastoPorServicio > 0 && <p className="text-xs text-sky-100 mt-3">Cada servicio debe cubrir <b>{pesos(rent.gastoPorServicio)}</b> de gastos fijos. Un servicio que deja menos que eso no alcanza a pagar el local.</p>}
      </div>

      <Tarjeta titulo="Servicios" Icono={Scissors} accion={<Boton variante="borde" className="!px-3 !py-1.5 text-xs" onClick={onInsumos}><Calculator size={13} /> Insumos por servicio</Boton>}>
        {!rent.servicios.length ? <p className="text-sm text-slate-400 text-center py-4">Sin servicios finalizados en este periodo.</p> : (
          <div className="space-y-2">
            {rent.servicios.map((s, i) => {
              const bajo = rent.gastoPorServicio > 0 && s.porUnidad < rent.gastoPorServicio;
              return (
                <div key={s.nombre} className="vk-aparecer rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 p-3" style={{ animationDelay: `${i * 35}ms` }}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-extrabold text-slate-900 truncate">{s.nombre} <span className="text-xs font-bold text-slate-400">×{s.cantidad}</span></p>
                    <p className={`font-black tabular-nums ${s.utilidad < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{pesos(s.utilidad)}</p>
                  </div>
                  <div className="h-1.5 rounded-full bg-white mt-1.5 overflow-hidden"><div className={`h-full rounded-full ${s.utilidad < 0 ? 'bg-rose-400' : 'bg-vk'}`} style={{ width: `${(Math.abs(s.utilidad) / maxU) * 100}%` }} /></div>
                  <p className="text-[11px] text-slate-500 mt-1 tabular-nums">Ingresó {pesos(s.ingresos)} · comisión {pesos(s.comision)} · insumos {pesos(s.insumos)} · margen <b className="text-slate-700">{porcentaje(s.margen)}</b> · deja <b className="text-slate-700">{pesos(s.porUnidad)}</b> c/u</p>
                  {bajo && <p className="text-[11px] font-bold text-amber-700 mt-1">Deja menos de lo que cuesta mantener el local por servicio ({pesos(rent.gastoPorServicio)}). Revisa su precio.</p>}
                </div>
              );
            })}
          </div>
        )}
      </Tarjeta>

      <Tarjeta titulo="Productos vendidos" Icono={Package}>
        {!rent.productos.length ? <p className="text-sm text-slate-400 text-center py-4">Sin ventas de productos en este periodo.</p> : (
          <div className="divide-y divide-slate-100">
            {rent.productos.map((p) => (
              <Fila key={p.nombre} izquierda={<div className="min-w-0"><p className="font-extrabold text-slate-900 truncate">{p.nombre} <span className="text-xs font-bold text-slate-400">×{p.cantidad}</span></p><p className="text-[11px] text-slate-500 tabular-nums">Vendido {pesos(p.ingresos)} · costo {pesos(p.costo)} · margen {porcentaje(p.margen)}</p></div>}
                derecha={<p className={`font-black tabular-nums ${p.utilidad < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{pesos(p.utilidad)}</p>} />
            ))}
          </div>
        )}
      </Tarjeta>
    </div>
  );
}

const ESTADO_COMPRA = {
  PENDIENTE: { texto: 'Por recibir', clase: 'bg-amber-100 text-amber-800' },
  RECIBIDO: { texto: 'Recibida', clase: 'bg-emerald-100 text-emerald-800' },
  CANCELADO: { texto: 'Cancelada', clase: 'bg-slate-200 text-slate-600' },
};

function PestanaCompras({ compras, directas, onNueva, onAbrir, onRecibir, onCancelar, ocupado }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Boton onClick={onNueva}><Truck size={15} /> Registrar compra</Boton></div>
      {!compras.length && !directas.length ? <Vacio Icono={ShoppingCart} titulo="Sin compras en este periodo" texto="Registra lo que compras a tus proveedores: sale de la caja y sube tu existencia." accion={<Boton onClick={onNueva}><Plus size={16} /> Primera compra</Boton>} /> : (
        <div className="space-y-2">
          {compras.map((c, i) => {
            const e = ESTADO_COMPRA[c.estado] || ESTADO_COMPRA.PENDIENTE;
            return (
              <div key={c.id} className="vk-aparecer bg-white ring-1 ring-slate-200/80 rounded-2xl p-3 shadow-sm" style={{ animationDelay: `${i * 30}ms` }}>
                <button type="button" onClick={() => onAbrir(c)} className="w-full text-left flex items-start gap-3 cursor-pointer">
                  <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><Truck size={17} /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">{c.proveedor || 'Proveedor'}{c.factura ? <span className="text-xs font-bold text-slate-400"> · Fact. {c.factura}</span> : null}</p>
                    <p className="text-[11px] text-slate-500 truncate">{fecha(c.fecha)} · {c.items.length} producto{c.items.length === 1 ? '' : 's'}: {c.items.map((x) => x.nombre).join(', ')}</p>
                    <p className="text-[11px] text-slate-500">{c.cuenta || 'Sin cuenta'}{c.bolsillo ? ` · ${c.bolsillo}` : ''}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`font-black tabular-nums ${c.estado === 'CANCELADO' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{pesos(c.total)}</p>
                    <span className={`inline-block mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${e.clase}`}>{e.texto}</span>
                  </div>
                </button>
                {c.estado !== 'CANCELADO' && (
                  <div className="flex gap-2 mt-2.5 justify-end">
                    {c.estado === 'PENDIENTE' && <Boton variante="exito" className="!px-3 !py-1.5 text-xs" disabled={ocupado === c.id} onClick={() => onRecibir(c)}>{ocupado === c.id ? <Loader2 size={13} className="animate-spin" /> : <PackageCheck size={13} />} Llegó: subir stock</Boton>}
                    <Boton variante="peligro" className="!px-3 !py-1.5 text-xs" onClick={() => onCancelar(c)}><Ban size={13} /> Cancelar</Boton>
                  </div>
                )}
                {c.estado === 'CANCELADO' && c.motivoCancelado && <p className="text-[11px] text-slate-400 mt-1">Motivo: {c.motivoCancelado}</p>}
              </div>
            );
          })}
          {directas.length > 0 && (
            <div className="bg-white ring-1 ring-slate-200/80 rounded-2xl p-2 shadow-sm">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-3 pt-1.5">Compras registradas desde Existencia</p>
              {directas.map((s) => <Fila key={s.id} izquierda={<div className="min-w-0"><p className="text-sm font-extrabold text-slate-800 truncate">{s.concepto}</p><p className="text-[11px] text-slate-500">{fecha(s.fecha)} · {s.cuenta === SIN_CUENTA ? 'Sin cuenta' : s.cuenta}</p></div>} derecha={<p className="font-black text-slate-900 tabular-nums">{pesos(s.valor)}</p>} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PestanaGastos({ salidas, onNuevo, onEditar, onEliminar }) {
  const lista = salidas.filter((s) => s.origen === 'gasto' || s.origen === 'pago_profesional');
  const porCategoria = useMemo(() => {
    const m = new Map();
    lista.forEach((s) => m.set(s.categoria, (m.get(s.categoria) || 0) + s.valor));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [lista]);
  const total = lista.reduce((s, g) => s + g.valor, 0);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-slate-900 tabular-nums">{lista.length} gastos · {pesos(total)}</p>
        <Boton onClick={onNuevo}><Plus size={16} /> Registrar gasto</Boton>
      </div>
      {porCategoria.length > 0 && (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-4 shadow-sm space-y-2">
          {porCategoria.map(([c, v]) => (
            <div key={c}>
              <div className="flex justify-between text-sm"><span className="font-extrabold text-slate-700">{c}</span><span className="font-black tabular-nums text-slate-900">{pesos(v)}</span></div>
              <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden"><div className="h-full rounded-full bg-rose-400 transition-all duration-700" style={{ width: `${(v / Math.max(total, 1)) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
      {!lista.length ? <Vacio Icono={Receipt} titulo="Sin gastos en este periodo" texto="Arriendo, servicios, nómina, publicidad y pagos a tu equipo." /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-2 shadow-sm divide-y divide-slate-100">
          {lista.map((g) => (
            <Fila key={g.id} izquierda={(
              <div className="min-w-0"><p className="font-extrabold text-slate-900 truncate">{g.concepto}</p><p className="text-[11px] text-slate-500 truncate">{fecha(g.fecha)} · {g.categoria} · {g.cuenta === SIN_CUENTA ? 'Sin cuenta' : g.cuenta}{g.bolsillo ? ` · ${g.bolsillo}` : ''}</p></div>
            )} derecha={(
              <div className="flex items-center gap-1">
                <p className="font-black text-slate-900 tabular-nums mr-1">{pesos(g.valor)}</p>
                <button type="button" onClick={() => onEditar(g)} aria-label="Editar" className="vk-presion w-8 h-8 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"><Pencil size={14} /></button>
                <button type="button" onClick={() => onEliminar(g)} aria-label="Eliminar" className="vk-presion w-8 h-8 rounded-full hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer"><Trash2 size={14} /></button>
              </div>
            )} />
          ))}
        </div>
      )}
    </div>
  );
}

function PestanaMovimientos({ ajustes, onNuevo, onAnular }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {TIPOS_FORM_AJUSTE.map(({ id, texto, Icono, color }) => (
          <button key={id} type="button" onClick={() => onNuevo(id)} className="vk-presion group relative overflow-hidden rounded-2xl p-3 text-white text-left cursor-pointer shadow-sm">
            <span className={`absolute inset-0 bg-gradient-to-br ${color} transition-transform duration-500 group-hover:scale-110`} />
            <span className="relative"><Icono size={18} /><span className="block text-xs font-black mt-1.5">{texto}</span></span>
          </button>
        ))}
      </div>
      {!ajustes.length ? <Vacio Icono={ArrowLeftRight} titulo="Sin movimientos en este periodo" texto="Traslados entre cuentas, aportes, retiros del dueño, préstamos y ajustes de cierre." /> : (
        <div className="bg-white ring-1 ring-slate-200/80 rounded-3xl p-2 shadow-sm divide-y divide-slate-100">
          {ajustes.map((a) => {
            const v = num(a.valor);
            const signo = a.tipo === 'ajuste_cierre' ? Math.sign(v) : (TIPOS_AJUSTE[a.tipo]?.signo ?? 0);
            const detalle = a.tipo === 'traslado' ? `${norm(a.cuenta)} → ${norm(a.cuentaDestino)}` : a.tipo === 'bolsillo' ? `${a.origen} → ${a.destino}` : norm(a.cuenta);
            return (
              <Fila key={a.id} izquierda={(
                <div className="min-w-0"><p className="font-extrabold text-slate-900 truncate">{TIPOS_AJUSTE[a.tipo]?.texto || 'Movimiento'}{a.prestamista ? ` · ${a.prestamista}` : ''}</p><p className="text-[11px] text-slate-500 truncate">{fecha(a.fecha)} · {detalle}{a.concepto ? ` · ${a.concepto}` : ''}</p></div>
              )} derecha={(
                <div className="flex items-center gap-1">
                  <p className={`font-black tabular-nums mr-1 ${signo > 0 ? 'text-emerald-600' : signo < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{signo > 0 ? '+' : signo < 0 ? '−' : ''}{pesos(Math.abs(v))}</p>
                  {a.tipo !== 'ajuste_cierre' && <button type="button" onClick={() => onAnular(a)} aria-label="Anular" className="vk-presion w-8 h-8 rounded-full hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer"><Ban size={14} /></button>}
                </div>
              )} />
            );
          })}
        </div>
      )}
    </div>
  );
}

function PestanaCierres({ cierres, onCerrar }) {
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl bg-vk-intenso text-white p-4 sm:p-5 shadow-lg shadow-blue-800/20">
        <Lock size={110} className="absolute -right-5 -bottom-6 opacity-10 rotate-12" />
        <p className="text-lg font-black">Cierra la caja al final del día</p>
        <p className="text-sm text-sky-100 max-w-lg mt-1">Cuenta el dinero real de cada cuenta. Si algo no cuadra, la diferencia queda registrada con fecha y responsable.</p>
        <Boton variante="borde" className="mt-3 !bg-white !text-blue-700" onClick={onCerrar}><Lock size={15} /> Cerrar caja ahora</Boton>
      </div>
      {!cierres.length ? <Vacio Icono={Lock} titulo="Aún no has cerrado la caja" texto="Tu historial de cierres aparecerá aquí." /> : (
        <div className="space-y-2">
          {cierres.map((c) => {
            const dif = c.sobrante - c.faltante;
            return (
              <details key={c.id} className="group bg-white ring-1 ring-slate-200/80 rounded-2xl shadow-sm">
                <summary className="list-none flex items-center gap-3 p-3 cursor-pointer">
                  <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${dif === 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>{dif === 0 ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}</span>
                  <div className="flex-1 min-w-0"><p className="font-extrabold text-slate-900">{fecha(c.fecha)}{c.responsable ? ` · ${c.responsable}` : ''}</p><p className="text-[11px] text-slate-500">{c.conteos.length} cuentas{c.nota ? ` · ${c.nota}` : ''}</p></div>
                  <p className={`text-sm font-black tabular-nums ${dif === 0 ? 'text-emerald-600' : dif < 0 ? 'text-rose-600' : 'text-amber-600'}`}>{dif === 0 ? 'Cuadró ✓' : `${dif < 0 ? 'Faltó' : 'Sobró'} ${pesos(Math.abs(dif))}`}</p>
                  <ChevronRight size={16} className="text-slate-400 transition-transform group-open:rotate-90" />
                </summary>
                <div className="px-3 pb-3 space-y-1">
                  {c.conteos.map((f) => (
                    <div key={f.cuenta} className="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2">
                      <span className="font-extrabold text-slate-700">{f.cuenta}</span>
                      <span className="tabular-nums text-slate-500">Sistema {pesos(f.sistema)} · contado {pesos(f.contado)} · <b className={f.diferencia === 0 ? 'text-emerald-600' : f.diferencia < 0 ? 'text-rose-600' : 'text-amber-600'}>{f.diferencia === 0 ? 'ok' : pesos(f.diferencia)}</b></span>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ModalConfirmar({ titulo, texto, pedirMotivo, accion = 'Confirmar', onConfirmar, onCerrar }) {
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  return (
    <Modal titulo={titulo} onCerrar={onCerrar} pie={(
      <div className="flex gap-2">
        <Boton variante="suave" className="flex-1" onClick={onCerrar}>Volver</Boton>
        <Boton variante="peligro" className="flex-1" disabled={ocupado} onClick={async () => { setOcupado(true); try { await onConfirmar(motivo); onCerrar(); } catch (e) { console.error(e); setOcupado(false); } }}>{ocupado ? <Loader2 size={15} className="animate-spin" /> : null} {accion}</Boton>
      </div>
    )}>
      <p className="text-sm text-slate-600">{texto}</p>
      {pedirMotivo && <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)" className="mt-3 w-full bg-slate-50 ring-1 ring-slate-200 rounded-xl px-3 py-2.5 text-[16px] sm:text-sm outline-none focus:ring-2 focus:ring-blue-500" />}
    </Modal>
  );
}

/* ─────────────────────────── Vista principal ─────────────────────────── */

export default function Caja({ uid, establecimiento, activos = [], exBarberos = [], citas = [], registros = [], gastos = [], onAviso, pestanaInicial = 'arqueo' }) {
  const caja = useCaja(uid, establecimiento);
  const { config, compras, ajustes, cierres, asignaciones, movimientos, pedidos, productos } = caja;
  const [pestana, setPestana] = useState(pestanaInicial);
  // Sin abrir la caja solo hay Finanzas y Existencia.
  const pestanaVista = config.abierta || SIN_ABRIR.includes(pestana) ? pestana : 'finanzas';
  const [periodo, setPeriodo] = useState('mes');
  const [filtroIngresos, setFiltroIngresos] = useState('');
  const [modal, setModal] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [desde, hasta] = useMemo(() => rangoDe(periodo), [periodo]);
  const equipo = useMemo(() => [...activos, ...exBarberos], [activos, exBarberos]);

  const entradas = useMemo(() => construirEntradas({
    citas, registros, equipo, movimientos, pedidos, asignaciones, config, cuentaDePedido: (m) => cuentaPorNombre(config.cuentas, m),
  }), [citas, registros, equipo, movimientos, pedidos, asignaciones, config]);
  const salidas = useMemo(() => construirSalidas({ gastos, compras, movimientos, config }), [gastos, compras, movimientos, config]);
  const arqueo = useMemo(() => calcularArqueo({ entradas, salidas, ajustes, config, desde, hasta }), [entradas, salidas, ajustes, config, desde, hasta]);
  const rent = useMemo(() => calcularRentabilidad({ entradas, salidas, movimientos, config, desde, hasta }), [entradas, salidas, movimientos, config, desde, hasta]);
  const flujo = useMemo(() => flujoMensual({
    entradas: entradas.filter((e) => !config.inicio || e.fecha >= config.inicio), salidas: salidas.filter((s) => !config.inicio || s.fecha >= config.inicio),
  }), [entradas, salidas, config.inicio]);

  const inicio = config.inicio || '';
  const enPeriodo = (f) => (!inicio || f >= inicio) && (!desde || f >= desde) && (!hasta || f <= hasta);
  const entradasP = entradas.filter((e) => enPeriodo(e.fecha));
  const salidasP = salidas.filter((s) => enPeriodo(s.fecha));
  const comprasP = compras.filter((c) => enPeriodo(c.fecha || ''));
  const directasP = salidasP.filter((s) => s.id.startsWith('mcom_'));
  const ajustesP = ajustes.filter((a) => enPeriodo(a.fecha || ''));
  const nombresServicio = useMemo(() => [...new Set(entradas.filter((e) => e.origen === 'servicio').flatMap((e) => e.lineas.map((l) => l.nombre)))], [entradas]);

  const exportar = () => {
    const filas = libroDeCaja({ entradas, salidas, ajustes, config, desde, hasta });
    descargarCSV(`caja-${establecimiento?.nombre || 'visarka'}-${desde || 'inicio'}-${hasta || hoyISO()}.csv`.replace(/\s+/g, '-'), [
      ['Fecha', 'Tipo', 'Concepto', 'Cuenta', 'Entrada', 'Salida'], ...filas.map((f) => [f.fecha, f.tipo, f.concepto, f.cuenta, f.entrada || '', f.salida || '']),
      [], ['', '', 'TOTAL', '', filas.reduce((s, f) => s + f.entrada, 0), filas.reduce((s, f) => s + f.salida, 0)],
    ]);
    onAviso?.('Libro de caja descargado');
  };
  const ir = (id, filtro) => { setPestana(id); if (filtro !== undefined) setFiltroIngresos(filtro); };
  const recibir = async (c) => {
    setOcupado(c.id);
    try { await recibirCompra(uid, c, productos); onAviso?.('Mercancía recibida: el stock ya subió'); } catch (e) { console.error(e); onAviso?.('No se pudo recibir la compra'); } finally { setOcupado(''); }
  };
  const bolsillos = arqueo.bolsillos;
  const props = { uid, config, onCerrar: () => setModal(null), onAviso };

  if (caja.cargando) {
    return <div className="space-y-4"><div className="vk-esqueleto h-40 rounded-3xl" /><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((n) => <div key={n} className="vk-esqueleto h-24 rounded-2xl" />)}</div></div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[1.75rem] font-black text-slate-900 tracking-tight">Caja y finanzas</h1>
          <p className="text-sm text-slate-500 mt-0.5">Cada peso de tu establecimiento: servicios, comisiones, productos, compras, gastos y existencia.</p>
        </div>
        {config.abierta && (
          <div className="flex flex-wrap gap-2 shrink-0">
            <Boton variante="borde" onClick={() => setModal({ tipo: 'config' })} aria-label="Configurar caja"><Settings2 size={15} /> <span className="hidden sm:inline">Configurar</span></Boton>
            <Boton variante="borde" onClick={exportar}><Download size={15} /> <span className="hidden sm:inline">Libro de caja</span></Boton>
            <Boton variante="oscuro" onClick={() => setModal({ tipo: 'cierre' })}><Lock size={15} /> Cerrar caja</Boton>
          </div>
        )}
      </div>

      {!config.abierta ? (
        <div className="vk-aparecer relative overflow-hidden rounded-[2rem] bg-vk-intenso text-white p-6 sm:p-8 shadow-xl shadow-blue-800/25">
          <Landmark size={180} className="absolute -right-10 -bottom-12 opacity-10" />
          <span className="inline-flex items-center gap-1.5 bg-white/15 ring-1 ring-white/25 rounded-full px-3 py-1 text-xs font-extrabold"><Sparkles size={13} /> Nuevo en VISARKA</span>
          <h2 className="text-2xl sm:text-3xl font-black mt-3 max-w-xl leading-tight">Controla cada peso de tu establecimiento</h2>
          <div className="grid sm:grid-cols-3 gap-3 mt-5 max-w-3xl">
            {[[Scissors, 'Servicios y comisiones', 'Lo que entra por cada servicio y lo que le debes a tu equipo.'], [Package, 'Compras y existencia', 'Lo que compras sube tu stock solo y sale de la cuenta que elijas.'], [Gem, 'Rentabilidad real', 'Cuánto te deja de verdad cada servicio y cada producto.']].map(([Icono, t, d]) => (
              <div key={t} className="bg-white/10 ring-1 ring-white/15 rounded-2xl p-3"><Icono size={18} className="text-cyan-200" /><p className="font-black mt-1.5">{t}</p><p className="text-xs text-sky-100 mt-0.5">{d}</p></div>
            ))}
          </div>
          <Boton variante="borde" className="mt-6 !bg-white !text-blue-700 !px-6 !py-3" onClick={() => setModal({ tipo: 'abrir' })}><Landmark size={17} /> Abrir mi caja</Boton>
        </div>
      ) : (
        <>
          <div className="vk-aparecer relative overflow-hidden rounded-[2rem] bg-vk-intenso text-white p-5 sm:p-6 shadow-xl shadow-blue-800/25">
            <Landmark size={160} className="absolute -right-8 -bottom-10 opacity-10" />
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-200">Dinero real hoy</p>
                <p className="text-3xl sm:text-4xl font-black tabular-nums mt-1">{pesos(arqueo.saldo)}</p>
                <p className="text-xs text-sky-100 mt-1">Caja abierta desde el {fecha(config.inicio)}</p>
              </div>
              <div className="flex gap-2 sm:gap-3">
                <div className="bg-white/10 ring-1 ring-white/15 rounded-2xl px-3 py-2"><p className="text-[10px] font-extrabold uppercase text-sky-200">Comisiones por pagar</p><p className="font-black tabular-nums">{pesos(arqueo.comisionesPorPagar)}</p></div>
                <div className="bg-white/10 ring-1 ring-white/15 rounded-2xl px-3 py-2"><p className="text-[10px] font-extrabold uppercase text-sky-200">En bolsillos</p><p className="font-black tabular-nums">{pesos(arqueo.enBolsillos)}</p></div>
                <div className={`rounded-2xl px-3 py-2 ring-1 ${arqueo.libre < 0 ? 'bg-rose-500/30 ring-rose-300/40' : 'bg-emerald-400/20 ring-emerald-200/30'}`}><p className="text-[10px] font-extrabold uppercase text-sky-200">Libre para usar</p><p className="font-black tabular-nums">{pesos(arqueo.libre)}</p></div>
              </div>
            </div>
            <div className="flex gap-2 mt-4 overflow-x-auto [scrollbar-width:none] -mx-1 px-1">
              {arqueo.cuentas.map((c) => {
                const Icono = iconoCuenta(c.nombre);
                return (
                  <div key={c.nombre} className={`shrink-0 rounded-2xl px-3 py-2 flex items-center gap-2 ring-1 ${c.nombre === SIN_CUENTA ? 'bg-amber-400/25 ring-amber-200/40' : 'bg-white/10 ring-white/15'}`}>
                    <Icono size={16} className="text-cyan-200" />
                    <div><p className="text-[10px] font-extrabold uppercase text-sky-200 leading-none">{c.nombre}</p><p className="text-sm font-black tabular-nums">{pesos(c.saldo)}</p></div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="-mx-1 px-1 overflow-x-auto [scrollbar-width:none] w-full sm:flex-1 min-w-0">
              <div className="inline-flex gap-1 p-1 rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm">
                {PERIODOS.map(([id, texto]) => (
                  <button key={id} type="button" onClick={() => setPeriodo(id)} aria-pressed={periodo === id}
                    className={`vk-presion shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all duration-300 ${periodo === id ? 'bg-slate-900 text-white shadow' : 'text-slate-500 hover:text-slate-800'}`}>{texto}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 sm:flex gap-2">
              <Boton variante="borde" className="!px-3 !py-2 text-xs" onClick={() => setModal({ tipo: 'gasto' })}><Receipt size={14} /> Gasto</Boton>
              <Boton variante="borde" className="!px-3 !py-2 text-xs" onClick={() => setModal({ tipo: 'compra' })}><Truck size={14} /> Compra</Boton>
              <Boton className="!px-3 !py-2 text-xs" onClick={() => setModal({ tipo: 'ajuste', inicial: 'traslado' })}><Plus size={14} /> Movimiento</Boton>
            </div>
          </div>
        </>
      )}

      <div className="-mx-1 px-1 overflow-x-auto [scrollbar-width:none]">
        <div role="tablist" className="inline-flex gap-1 p-1 rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm min-w-full sm:min-w-0">
          {PESTANAS.filter((p) => config.abierta || SIN_ABRIR.includes(p.id)).map(({ id, texto, Icono }) => {
            const activa = pestanaVista === id;
            return (
              <button key={id} type="button" role="tab" aria-selected={activa} onClick={() => setPestana(id)}
                className={`vk-presion relative shrink-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-all duration-300 ${activa ? 'bg-vk text-white shadow-md shadow-sky-500/25' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}>
                <Icono size={15} /> {texto}
                {id === 'ingresos' && arqueo.totales.porAsignarN > 0 && <span className={`min-w-5 h-5 px-1 rounded-full text-[10px] font-black flex items-center justify-center ${activa ? 'bg-white text-blue-700' : 'bg-amber-500 text-white'}`}>{arqueo.totales.porAsignarN}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div key={pestanaVista} className="vk-aparecer">
        {pestanaVista === 'finanzas' ? (
          <Suspense fallback={<div className="flex justify-center py-16"><Loader2 className="animate-spin text-blue-600" /></div>}>
            <FinanzasBarberia uid={uid} establecimiento={establecimiento} activos={activos} exBarberos={exBarberos} citas={citas} registros={registros} gastos={gastos} onAviso={onAviso} embebido />
          </Suspense>
        ) : pestanaVista === 'existencia' ? (
          <Existencia uid={uid} establecimiento={establecimiento} onAviso={onAviso} embebido cuentas={config.cuentas} onCompra={config.abierta ? () => setModal({ tipo: 'compra' }) : undefined} />
        ) : pestana === 'arqueo' ? (
          <PestanaArqueo arqueo={arqueo} rent={rent} flujo={flujo} onIr={ir} onAjuste={(t) => setModal({ tipo: 'ajuste', inicial: t })}
            onPagar={(p) => setModal({ tipo: 'gasto', profesional: p })} />
        ) : pestana === 'ingresos' ? (
          <PestanaIngresos entradas={entradasP} filtro={filtroIngresos} onFiltro={setFiltroIngresos} onAsignar={(e) => setModal({ tipo: 'asignar', entrada: e })} />
        ) : pestana === 'rentabilidad' ? (
          <PestanaRentabilidad rent={rent} onInsumos={() => setModal({ tipo: 'insumos' })} />
        ) : pestana === 'compras' ? (
          <PestanaCompras compras={comprasP} directas={directasP} ocupado={ocupado} onNueva={() => setModal({ tipo: 'compra' })} onAbrir={(c) => setModal({ tipo: 'compra', compra: c })}
            onRecibir={recibir} onCancelar={(c) => setModal({ tipo: 'confirmar', titulo: 'Cancelar compra', accion: 'Cancelar compra', pedirMotivo: true,
              texto: `El dinero (${pesos(c.total)}) vuelve a ${c.cuenta || 'la cuenta'}${c.estado === 'RECIBIDO' ? ' y las unidades que entraron se descuentan de la existencia' : ''}.`,
              onConfirmar: (m) => cancelarCompra(uid, c, productos, m).then(() => onAviso?.('Compra cancelada')) })} />
        ) : pestana === 'gastos' ? (
          <PestanaGastos salidas={salidasP} onNuevo={() => setModal({ tipo: 'gasto' })} onEditar={(g) => setModal({ tipo: 'gasto', gasto: g })}
            onEliminar={(g) => setModal({ tipo: 'confirmar', titulo: 'Eliminar gasto', accion: 'Eliminar', texto: `«${g.concepto}» por ${pesos(g.valor)} se borra y el dinero vuelve a ${g.cuenta}.`, onConfirmar: () => eliminarGasto(g.doc).then(() => onAviso?.('Gasto eliminado')) })} />
        ) : pestana === 'movimientos' ? (
          <PestanaMovimientos ajustes={ajustesP} onNuevo={(t) => setModal({ tipo: 'ajuste', inicial: t })}
            onAnular={(a) => setModal({ tipo: 'confirmar', titulo: 'Anular movimiento', accion: 'Anular', pedirMotivo: true, texto: 'El movimiento deja de contar en los saldos, pero queda guardado como anulado.', onConfirmar: (m) => anularDoc(a, m).then(() => onAviso?.('Movimiento anulado')) })} />
        ) : (
          <PestanaCierres cierres={cierres} onCerrar={() => setModal({ tipo: 'cierre' })} />
        )}
      </div>

      {modal?.tipo === 'abrir' && <ModalAbrirCaja {...props} />}
      {modal?.tipo === 'config' && <ModalConfigCaja {...props} />}
      {modal?.tipo === 'gasto' && <ModalGasto {...props} bolsillos={bolsillos} gasto={modal.gasto} profesional={modal.profesional} />}
      {modal?.tipo === 'compra' && <ModalCompra {...props} bolsillos={bolsillos} productos={productos} compra={modal.compra} />}
      {modal?.tipo === 'ajuste' && <ModalAjuste {...props} bolsillos={bolsillos} prestamos={arqueo.prestamos} tipoInicial={modal.inicial} />}
      {modal?.tipo === 'asignar' && <ModalAsignar {...props} entrada={modal.entrada} />}
      {modal?.tipo === 'cierre' && <ModalCierre uid={uid} cuentas={arqueo.cuentas} onCerrar={() => setModal(null)} onAviso={onAviso} />}
      {modal?.tipo === 'insumos' && <ModalInsumos {...props} servicios={nombresServicio} />}
      {modal?.tipo === 'confirmar' && <ModalConfirmar {...modal} onCerrar={() => setModal(null)} />}
    </div>
  );
}
