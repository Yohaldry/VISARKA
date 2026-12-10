import React, { useMemo, useState } from 'react';
import { Wallet, PiggyBank, Clock3, Store, Bike, Check, Plus, Trash2, TrendingUp } from 'lucide-react';
import { Kpi, BotonMx, Campo, claseCampo } from './ui';
import { cop, ms, esHoy, fechaCorta } from './mx';
import { montosPedido, useCanalesPago, guardarCanalesPago, marcarPagoCliente, liquidar, TIPOS_CANAL } from './pagos';

const RANGOS = [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días']];
const enRango = (t, r) => (r === 'hoy' ? esHoy(t) : ms(t) >= Date.now() - Number(r) * 864e5);

// Agrupa los pedidos entregados que VISARKA aún no ha liquidado, por tienda o por domiciliario.
function agrupar(pedidos, clave, nombre, monto) {
  const m = new Map();
  pedidos.forEach((p) => {
    const k = p[clave];
    if (!k) return;
    const g = m.get(k) || { id: k, nombre: p[nombre] || 'Sin nombre', ids: [], total: 0, sinPago: 0 };
    g.ids.push(p.id);
    g.total += monto(p);
    if (montosPedido(p).pagoCliente === 'pendiente') g.sinPago += 1;
    m.set(k, g);
  });
  return [...m.values()].sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
}

function EditorCanales({ onAviso }) {
  const actual = useCanalesPago();
  const [borrador, setBorrador] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const v = borrador || { canales: actual?.canales || [], nota: actual?.nota || '' };
  const cambiar = (i, k, x) => setBorrador({ ...v, canales: v.canales.map((c, j) => (j === i ? { ...c, [k]: x } : c)) });
  return (
    <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5 space-y-3">
      <h2 className="font-black flex items-center gap-2"><Wallet size={16} className="text-sky-600" /> Canales de pago de VISARKA</h2>
      <p className="text-xs text-slate-500">Las tiendas los ven antes de lanzar cada pedido y el cliente en su enlace de seguimiento.</p>
      {v.canales.map((c, i) => (
        <div key={i} className="rounded-2xl ring-1 ring-slate-200 p-3 grid grid-cols-2 gap-2">
          <select value={c.tipo} onChange={(e) => cambiar(i, 'tipo', e.target.value)} className={claseCampo} aria-label="Tipo de canal">
            {TIPOS_CANAL.map((t) => <option key={t}>{t}</option>)}
          </select>
          <input value={c.numero} onChange={(e) => cambiar(i, 'numero', e.target.value)} placeholder="Número o llave" className={claseCampo} aria-label="Número" />
          <input value={c.titular || ''} onChange={(e) => cambiar(i, 'titular', e.target.value)} placeholder="Titular (opcional)" className={`${claseCampo} col-span-2 sm:col-span-1`} aria-label="Titular" />
          <button type="button" onClick={() => setBorrador({ ...v, canales: v.canales.filter((_, j) => j !== i) })} className="text-xs font-bold text-rose-600 flex items-center justify-center gap-1 cursor-pointer col-span-2 sm:col-span-1"><Trash2 size={14} /> Quitar</button>
        </div>
      ))}
      <BotonMx variante="claro" className="w-full" onClick={() => setBorrador({ ...v, canales: [...v.canales, { tipo: 'Nequi', numero: '', titular: '' }] })}><Plus size={15} /> Agregar canal</BotonMx>
      <Campo etiqueta="Nota para el cliente (opcional)"><input value={v.nota} onChange={(e) => setBorrador({ ...v, nota: e.target.value })} placeholder="Ej.: envía el comprobante al WhatsApp de soporte" className={claseCampo} /></Campo>
      <BotonMx className="w-full" disabled={!borrador} cargando={guardando} onClick={async () => {
        setGuardando(true);
        try {
          await guardarCanalesPago({ canales: v.canales.filter((c) => String(c.numero).trim()).map((c) => ({ tipo: c.tipo, numero: String(c.numero).trim(), titular: (c.titular || '').trim() })), nota: v.nota.trim() });
          setBorrador(null);
          onAviso({ texto: 'Canales de pago guardados', tipo: 'ok' });
        } catch (e) {
          console.error(e);
          onAviso({ texto: 'No se pudieron guardar los canales', tipo: 'error' });
        } finally { setGuardando(false); }
      }}>Guardar canales</BotonMx>
    </section>
  );
}

// Finanzas de Mensajería Express: lo que pagan los clientes, lo que VISARKA les debe a tiendas y
// domiciliarios, y la ganancia de VISARKA en los domicilios (tarifa − pago del domiciliario).
export default function FinanzasMx({ pedidos, onAbrir, onAviso }) {
  const [rango, setRango] = useState('hoy');
  const [cargando, setCargando] = useState('');
  const entregados = useMemo(() => pedidos.filter((p) => p.estado === 'entregado'), [pedidos]);
  const delRango = entregados.filter((p) => enRango(p.entregadoEn, rango));
  const ganancia = delRango.reduce((a, p) => a + montosPedido(p).gananciaVisarka, 0);
  const tarifas = delRango.reduce((a, p) => a + (p.tarifa || 0), 0);
  const recibido = pedidos.filter((p) => montosPedido(p).pagoCliente === 'recibido' && enRango(p.pagoClienteEn || p.entregadoEn, rango)).reduce((a, p) => a + montosPedido(p).totalCliente, 0);
  const porConfirmar = pedidos.filter((p) => !['cancelado', 'rechazado'].includes(p.estado) && montosPedido(p).pagoCliente === 'pendiente' && montosPedido(p).totalCliente > 0)
    .sort((a, b) => ms(a.creadoEn) - ms(b.creadoEn));
  const porCobrar = porConfirmar.filter((p) => p.estado === 'entregado').reduce((a, p) => a + montosPedido(p).totalCliente, 0);
  const tiendas = agrupar(entregados.filter((p) => !p.liquidadoTienda && montosPedido(p).pagoTienda !== 0), 'tiendaId', 'tiendaNombre', (p) => montosPedido(p).pagoTienda);
  const domis = agrupar(entregados.filter((p) => !p.liquidadoDomi && (p.ganancia || 0) > 0), 'domiciliarioId', 'domiciliarioNombre', (p) => p.ganancia || 0);
  const aTiendas = tiendas.reduce((a, g) => a + Math.max(0, g.total), 0);
  const aDomis = domis.reduce((a, g) => a + g.total, 0);

  const pagar = async (g, campo, txt) => {
    setCargando(`${campo}-${g.id}`);
    try {
      await liquidar(g.ids, campo);
      onAviso({ texto: `${txt} ${g.nombre}: ${cop(Math.abs(g.total))}`, tipo: 'ok' });
    } catch (e) {
      console.error(e);
      onAviso({ texto: 'No se pudo marcar el pago', tipo: 'error' });
    } finally { setCargando(''); }
  };

  const bloqueGrupo = (titulo, Icono, grupos, campo, vacio) => (
    <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2"><Icono size={16} className="text-sky-600" /><h2 className="font-black">{titulo}</h2></div>
      {grupos.length ? (
        <ul className="divide-y divide-slate-100">
          {grupos.map((g) => (
            <li key={g.id} className="px-4 py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-extrabold truncate">{g.nombre}</p>
                <p className="text-[11px] text-slate-500">{g.ids.length} entrega{g.ids.length > 1 ? 's' : ''}{g.sinPago ? ` · ${g.sinPago} sin pago del cliente` : ''}</p>
              </div>
              <div className="text-right">
                <p className={`font-black tabular-nums ${g.total < 0 ? 'text-rose-600' : ''}`}>{cop(Math.abs(g.total))}</p>
                {g.total < 0 && <p className="text-[10px] font-bold text-rose-600">Le debe a VISARKA</p>}
              </div>
              <BotonMx variante="claro" cargando={cargando === `${campo}-${g.id}`} onClick={() => pagar(g, campo, g.total < 0 ? 'Cobrado a' : 'Pagado a')}><Check size={14} /> {g.total < 0 ? 'Cobrado' : 'Pagado'}</BotonMx>
            </li>
          ))}
        </ul>
      ) : <p className="text-center text-sm text-slate-500 py-8">{vacio}</p>}
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        {RANGOS.map(([id, txt]) => (
          <button key={id} type="button" onClick={() => setRango(id)} className={`px-3.5 py-2 rounded-xl text-sm font-extrabold cursor-pointer ${rango === id ? 'bg-slate-950 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-700'}`}>{txt}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Kpi icono={TrendingUp} etiqueta="Ganancia VISARKA" valor={cop(ganancia)} tono="verde" detalle={`${delRango.length} domicilios · ${cop(tarifas)} en tarifas`} />
        <Kpi icono={PiggyBank} etiqueta="Recibido de clientes" valor={cop(recibido)} tono="azul" detalle="Pagos confirmados" />
        <Kpi icono={Clock3} etiqueta="Por cobrar a clientes" valor={cop(porCobrar)} tono="naranja" detalle="Entregados sin pago" />
        <Kpi icono={Store} etiqueta="Por pagar a tiendas" valor={cop(aTiendas)} tono="violeta" detalle={`${tiendas.length} tienda${tiendas.length === 1 ? '' : 's'}`} />
        <Kpi icono={Bike} etiqueta="Por pagar a domiciliarios" valor={cop(aDomis)} tono="violeta" detalle={`${domis.length} domiciliario${domis.length === 1 ? '' : 's'}`} />
      </div>
      <p className="text-[11px] text-slate-500">Ganancia de VISARKA = tarifa del domicilio − pago al domiciliario, en los pedidos entregados. Los pendientes cubren los últimos 30 días.</p>

      <div className="grid xl:grid-cols-2 gap-4 items-start">
        <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between"><h2 className="font-black">Pagos de clientes por confirmar</h2><span className="text-xs text-slate-500">{porConfirmar.length}</span></div>
          {porConfirmar.length ? (
            <ul className="divide-y divide-slate-100">
              {porConfirmar.map((p) => (
                <li key={p.id} className="px-4 py-3 flex items-center gap-3">
                  <button type="button" onClick={() => onAbrir(p.id)} className="flex-1 min-w-0 text-left cursor-pointer">
                    <p className="font-extrabold truncate">{p.guia} · {p.tiendaNombre}</p>
                    <p className="text-[11px] text-slate-500">{p.estado === 'entregado' ? `Entregado ${fechaCorta(p.entregadoEn)}` : 'En curso'} · {p.destinoZona}</p>
                  </button>
                  <p className="font-black tabular-nums">{cop(montosPedido(p).totalCliente)}</p>
                  <BotonMx cargando={cargando === `pago-${p.id}`} onClick={async () => {
                    setCargando(`pago-${p.id}`);
                    try { await marcarPagoCliente(p.id, true); onAviso({ texto: `Pago recibido: ${p.guia}`, tipo: 'ok' }); } catch (e) { console.error(e); onAviso({ texto: 'No se pudo marcar el pago', tipo: 'error' }); } finally { setCargando(''); }
                  }}><Check size={14} /> Recibido</BotonMx>
                </li>
              ))}
            </ul>
          ) : <p className="text-center text-sm text-slate-500 py-8">No hay pagos de clientes pendientes.</p>}
        </section>
        <EditorCanales onAviso={onAviso} />
        {bloqueGrupo('Por pagar a tiendas', Store, tiendas, 'liquidadoTienda', 'Las tiendas están al día.')}
        {bloqueGrupo('Por pagar a domiciliarios', Bike, domis, 'liquidadoDomi', 'Los domiciliarios están al día.')}
      </div>
    </div>
  );
}
