import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, PlusCircle, Package, UserRound, Send, PackageCheck, Clock3, Wallet, Search, ChevronRight, Store, MapPin, Phone, Mail, ShieldCheck, Star, XCircle } from 'lucide-react';
import MarcoPanel from './MarcoPanel';
import NuevoEnvio from './NuevoEnvio';
import PedidoDetalle, { ReputacionDomi } from './PedidoDetalle';
import { InsigniaEstado, Kpi, Vacio, BotonMx, Aviso, Avatar } from './ui';
import { ACTIVOS, EN_RUTA, ESTADOS, TAMANOS, tramosTarifa, cop, hace, esHoy, ms, horaCorta, fechaCorta } from './mx';
import { useConsulta, useTarifas, qPedidosTienda, cancelarPedidoTienda } from './datosMx';
import { sonarExito } from './sonidos';
import { montosPedido, useCanalesPago, mensajeCanales } from './pagos';
import { TarjetaPagoCliente } from './PagoVisarka';

export function FilaPedido({ p, onAbrir, extra }) {
  return (
    <button type="button" onClick={() => onAbrir(p)} className="vk-presion w-full text-left bg-white rounded-2xl ring-1 ring-slate-200/70 p-3.5 sm:p-4 flex items-center gap-3 hover:ring-orange-300 hover:shadow-md transition cursor-pointer">
      <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0 ${p.estado === 'entregado' ? 'bg-emerald-50' : ACTIVOS.includes(p.estado) ? 'bg-mx-suave' : 'bg-slate-100'}`}>{TAMANOS[p.tamano]?.icono || '📦'}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-extrabold text-sm truncate">{p.destinoBarrio ? `${p.destinoBarrio}, ` : ''}{p.destinoZona}</p>
          <span className="text-[10px] font-bold text-slate-400">{p.guia}</span>
        </div>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <InsigniaEstado estado={p.estado} />
          <span className="text-[11px] text-slate-500">{hace(p.creadoEn)}</span>
          {extra}
        </div>
        {p.domiciliarioId && EN_RUTA.includes(p.estado) && (
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500"><span className="font-bold text-slate-700 truncate">{p.domiciliarioNombre?.split(' ')[0]}</span><ReputacionDomi uid={p.domiciliarioId} /></div>
        )}
      </div>
      <div className="text-right shrink-0">
        <p className="font-black text-sm">{cop(p.tarifa)}</p>
        {montosPedido(p).totalCliente > 0 && <p className="text-[10px] font-bold text-sky-700">Cliente paga {cop(montosPedido(p).totalCliente)}</p>}
      </div>
      <ChevronRight size={17} className="text-slate-300 shrink-0 hidden sm:block" />
    </button>
  );
}

export default function PanelTienda({ usuario, tienda, selector }) {
  const [pestana, setPestana] = useState('inicio');
  const [abierto, setAbierto] = useState(null);
  const [filtro, setFiltro] = useState('curso');
  const [buscar, setBuscar] = useState('');
  const [aviso, setAviso] = useState(null);
  const tarifas = useTarifas();
  const [pedidos] = useConsulta(() => qPedidosTienda(usuario.uid), [usuario.uid]);
  const lista = useMemo(() => pedidos || [], [pedidos]);

  // Aviso cuando un pedido cambia de estado.
  const previos = useRef(null);
  useEffect(() => {
    if (!pedidos) return;
    const mapa = Object.fromEntries(pedidos.map((p) => [p.id, p.estado]));
    if (previos.current) {
      const cambio = pedidos.find((p) => previos.current[p.id] && previos.current[p.id] !== p.estado);
      if (cambio) {
        const txt = {
          buscando: `VISARKA aprobó el pedido ${cambio.guia}. Buscando domiciliario…`,
          asignado: `${cambio.domiciliarioNombre?.split(' ')[0] || 'Un domiciliario'} aceptó el pedido ${cambio.guia}`,
          en_tienda: `El domiciliario llegó por el pedido ${cambio.guia}`,
          recogido: `El pedido ${cambio.guia} va en camino`,
          entregado: `¡Pedido ${cambio.guia} entregado!`,
          rechazado: `El pedido ${cambio.guia} fue rechazado`,
        }[cambio.estado];
        if (txt) { setAviso({ texto: txt, tipo: cambio.estado === 'rechazado' ? 'error' : 'ok' }); sonarExito(); }
        // Al entregarse, se abre el pedido para calificar al domiciliario.
        if (cambio.estado === 'entregado' && cambio.domiciliarioId && !cambio.calificacion) setAbierto(cambio.id);
      }
    }
    previos.current = mapa;
  }, [pedidos]);

  const enCurso = lista.filter((p) => ACTIVOS.includes(p.estado));
  const hoy = lista.filter((p) => esHoy(p.creadoEn));
  const entregadosHoy = hoy.filter((p) => p.estado === 'entregado');
  const gastoMes = lista.filter((p) => p.estado === 'entregado' && new Date(ms(p.creadoEn)).getMonth() === new Date().getMonth()).reduce((a, p) => a + (p.tarifa || 0), 0);
  const recaudoHoy = entregadosHoy.reduce((a, p) => a + Math.max(0, montosPedido(p).pagoTienda), 0);
  const canales = useCanalesPago();
  const calif = lista.filter((p) => p.calificacion);

  const filtrados = lista.filter((p) => {
    if (filtro === 'curso' && !ACTIVOS.includes(p.estado)) return false;
    if (filtro === 'entregados' && p.estado !== 'entregado') return false;
    if (filtro === 'cancelados' && !['cancelado', 'rechazado'].includes(p.estado)) return false;
    const b = buscar.trim().toLowerCase();
    return !b || [p.guia, p.destinoBarrio, p.destinoZona, p.descripcion, p.domiciliarioNombre].some((x) => String(x || '').toLowerCase().includes(b));
  });

  const pestanas = [
    { id: 'inicio', txt: 'Inicio', Icono: Home },
    { id: 'nuevo', txt: 'Enviar', Icono: PlusCircle },
    { id: 'envios', txt: 'Envíos', Icono: Package, insignia: enCurso.length },
    { id: 'perfil', txt: 'Mi tienda', Icono: UserRound },
  ];
  const sel = abierto ? lista.find((p) => p.id === abierto) : null;

  return (
    <MarcoPanel titulo={pestana === 'nuevo' ? 'Nuevo envío' : pestana === 'envios' ? 'Mis envíos' : pestana === 'perfil' ? 'Mi tienda' : `Hola, ${tienda.nombreComercial}`}
      subtitulo={pestana === 'inicio' ? 'Tú vendes, nosotros entregamos' : tienda.zona} pestanas={pestanas} actual={pestana} onPestana={setPestana}
      rolTxt="Tienda" nombre={tienda.nombreComercial} soporte="tienda"
      acciones={<>{selector}{pestana !== 'nuevo' && <BotonMx onClick={() => setPestana('nuevo')} className="hidden sm:inline-flex"><Send size={15} /> Nuevo envío</BotonMx>}</>}>

      {pestana === 'inicio' && (
        <div className="space-y-5">
          <button type="button" onClick={() => setPestana('nuevo')} className="vk-presion group w-full text-left relative overflow-hidden rounded-3xl bg-mx text-white p-5 sm:p-7 shadow-xl shadow-orange-600/25 cursor-pointer">
            <div className="absolute inset-0 mx-rejilla opacity-40" />
            <div className="absolute -right-8 -bottom-10 w-48 h-48 rounded-full bg-white/15" />
            <div className="relative flex items-center gap-4">
              <span className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition"><Send size={26} /></span>
              <div className="flex-1"><p className="text-xl sm:text-2xl font-black">Enviar un pedido</p><p className="text-sm text-white/85">Tarifa al instante y domiciliario cerca de tu tienda.</p></div>
              <ChevronRight size={24} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi icono={Clock3} etiqueta="En curso" valor={enCurso.length} tono="naranja" />
            <Kpi icono={PackageCheck} etiqueta="Entregados hoy" valor={entregadosHoy.length} tono="verde" detalle={`${hoy.length} pedidos hoy`} />
            <Kpi icono={Wallet} etiqueta="Por recibir hoy" valor={cop(recaudoHoy)} tono="azul" detalle="VISARKA te lo paga" />
            <Kpi icono={Star} etiqueta="Gasto del mes" valor={cop(gastoMes)} tono="violeta" detalle={calif.length ? `Calificas ${(calif.reduce((a, p) => a + p.calificacion, 0) / calif.length).toFixed(1)}★` : 'En domicilios'} />
          </div>

          <section>
            <div className="flex items-center justify-between mb-2.5"><h2 className="font-black text-lg">En curso</h2>{enCurso.length > 0 && <button type="button" onClick={() => { setFiltro('curso'); setPestana('envios'); }} className="text-sm font-bold text-orange-600 cursor-pointer">Ver todos</button>}</div>
            {pedidos === null ? <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="vk-esqueleto h-20" />)}</div>
              : enCurso.length ? <div className="space-y-2">{enCurso.slice(0, 6).map((p) => <FilaPedido key={p.id} p={p} onAbrir={(x) => setAbierto(x.id)} />)}</div>
                : <Vacio icono={Package} titulo="No tienes envíos en curso" texto="Cuando envíes un pedido lo verás aquí con su estado en vivo." />}
          </section>
        </div>
      )}

      {pestana === 'nuevo' && <NuevoEnvio uid={usuario.uid} tienda={tienda} tarifas={tarifas} onListo={() => { setFiltro('curso'); setPestana('envios'); }} />}

      {pestana === 'envios' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex bg-white ring-1 ring-slate-200 rounded-xl p-1 overflow-x-auto">
              {[['curso', 'En curso'], ['entregados', 'Entregados'], ['cancelados', 'Cancelados'], ['todos', 'Todos']].map(([k, v]) => (
                <button key={k} type="button" onClick={() => setFiltro(k)} className={`px-3.5 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${filtro === k ? 'bg-slate-950 text-white' : 'text-slate-500'}`}>{v}</button>
              ))}
            </div>
            <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por guía, barrio o domiciliario" aria-label="Buscar envíos" className="w-full bg-white ring-1 ring-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-orange-500" /></div>
          </div>
          {filtrados.length ? <div className="space-y-2">{filtrados.map((p) => <FilaPedido key={p.id} p={p} onAbrir={(x) => setAbierto(x.id)} />)}</div>
            : <Vacio icono={Package} titulo="Sin envíos aquí" texto="Prueba con otro filtro o crea un nuevo envío." />}
        </div>
      )}

      {pestana === 'perfil' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <section className="lg:col-span-2 space-y-2">
            <h2 className="font-black text-lg">Canales de pago de VISARKA</h2>
            <p className="text-sm text-slate-600">Muéstraselos a tus clientes: pagan aquí, nunca al domiciliario. VISARKA te paga el valor de tus productos.</p>
            <TarjetaPagoCliente soloCanales canales={canales?.canales || []} nota={canales?.nota} />
            <BotonMx variante="claro" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(mensajeCanales({ canales: canales?.canales || [], nota: canales?.nota }))}`, '_blank')}>Compartir por WhatsApp</BotonMx>
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 overflow-hidden">
            <div className="bg-mx-noche text-white p-5 flex items-center gap-3">
              <Avatar nombre={tienda.nombreComercial} className="w-14 h-14" redondo="rounded-2xl" />
              <div><p className="text-lg font-black">{tienda.nombreComercial}</p><p className="text-xs text-white/60">{tienda.categoria}{tienda.nit ? ` · NIT ${tienda.nit}` : ''}</p></div>
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {[[MapPin, 'Recogida', `${tienda.direccion} · ${tienda.zona}, ${tienda.ciudad}`], [Phone, 'Teléfono', tienda.telefono], [Mail, 'Correo', tienda.email], [ShieldCheck, 'Representante', `${tienda.representante?.nombre || ''} · ${tienda.representante?.tipoDoc || ''} ${tienda.representante?.documento || ''}`], [Store, 'Estado', 'Cuenta habilitada']].map(([I, k, v]) => (
                <li key={k} className="flex items-start gap-3 px-5 py-3"><I size={16} className="text-orange-600 mt-0.5 shrink-0" /><div><p className="text-[11px] font-bold text-slate-500">{k}</p><p className="font-semibold text-slate-900">{v}</p></div></li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-500 px-5 pb-4">Para cambiar la dirección de recogida o los datos legales, escribe al equipo de VISARKA.</p>
          </section>
          <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-5">
            <h3 className="font-black">Tarifas vigentes</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {tramosTarifa(tarifas).map((t) => <li key={t.id} className="flex justify-between"><span className="text-slate-500">{t.txt}</span><b>{cop(t.cobro)}</b></li>)}
              <li className="text-[11px] text-slate-400">Distancia de la entrega desde tu tienda.</li>
            </ul>
            <h3 className="font-black mt-6">Resumen</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {Object.entries(ESTADOS).filter(([k]) => lista.some((p) => p.estado === k)).map(([k, e]) => <li key={k} className="flex justify-between"><span className="text-slate-500">{e.txt}</span><b>{lista.filter((p) => p.estado === k).length}</b></li>)}
            </ul>
          </section>
        </div>
      )}

      <PedidoDetalle pedido={sel} abierto={!!sel} onCerrar={() => setAbierto(null)} vista="tienda"
        acciones={sel && ['pendiente', 'buscando'].includes(sel.estado) ? (
          <BotonMx variante="claro" className="w-full text-rose-600" onClick={async () => { if (window.confirm('¿Cancelar este envío?')) { await cancelarPedidoTienda(sel.id); setAviso({ texto: 'Envío cancelado', tipo: 'info' }); } }}><XCircle size={16} /> Cancelar envío</BotonMx>
        ) : sel ? <p className="text-[11px] text-slate-500 text-center">{sel.estado === 'entregado' ? `Entregado el ${fechaCorta(sel.entregadoEn)} a las ${horaCorta(sel.entregadoEn)}` : 'Para cancelar un envío que ya tiene domiciliario, comunícate con VISARKA.'}</p> : null} />
      <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
    </MarcoPanel>
  );
}
