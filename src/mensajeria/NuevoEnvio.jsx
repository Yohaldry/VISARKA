import React, { useMemo, useState } from 'react';
import { User, MapPin, Package, Banknote, Send, Link2, CheckCircle2, Timer, Route, KeyRound, MessageCircle, Plus } from 'lucide-react';
import { Campo, claseCampo, BotonMx, Hoja } from './ui';
import { CIUDADES, TAMANOS, coordsZona, coordsDeEnlace, kmRuta, calcularTarifa, tramoDe, minutosEstimados, cop, soloDigitos, linkWhatsApp } from './mx';
import { crearPedido } from './datosMx';
import { linkSeguimiento } from './PedidoDetalle';

const vacio = (ciudad, zona) => ({ clienteNombre: '', clienteTelefono: '', ciudad, zona, barrio: '', direccion: '', indicaciones: '', enlace: '', tamano: 'pequeno', descripcion: '', valorDeclarado: '', cobrar: false, recaudo: '' });

function Bloque({ icono: Icono, titulo, children }) {
  return (
    <section className="bg-white rounded-3xl ring-1 ring-slate-200/70 p-4 sm:p-5 shadow-sm space-y-3.5">
      <h3 className="font-black flex items-center gap-2"><span className="w-8 h-8 rounded-xl bg-mx-suave text-orange-600 flex items-center justify-center"><Icono size={16} /></span>{titulo}</h3>
      {children}
    </section>
  );
}

export default function NuevoEnvio({ uid, tienda, tarifas, onListo }) {
  const [f, setF] = useState(() => vacio(tienda.ciudad || 'Bogotá D.C.', tienda.zona || 'Chapinero'));
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const exacto = useMemo(() => coordsDeEnlace(f.enlace), [f.enlace]);
  const destino = exacto || coordsZona(f.ciudad, f.zona);
  const km = kmRuta(tienda.coords, destino) || 3;
  const tarifa = calcularTarifa(km, tarifas);
  const tramo = tramoDe(km, tarifas);

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    if (f.clienteNombre.trim().length < 2) return setError('Escribe el nombre de quien recibe.');
    if (soloDigitos(f.clienteTelefono).length < 7) return setError('Escribe el celular de quien recibe.');
    if (f.direccion.trim().length < 5) return setError('Escribe la dirección de entrega.');
    if (f.cobrar && !(Number(soloDigitos(f.recaudo)) > 0)) return setError('Escribe cuánto debe cobrar el domiciliario.');
    setEnviando(true);
    try {
      const r = await crearPedido({
        uid, tienda, tarifas,
        envio: { ...f, clienteTelefono: soloDigitos(f.clienteTelefono), destino, destinoExacto: !!exacto, km, tarifa, recaudo: f.cobrar ? Number(soloDigitos(f.recaudo)) : 0, valorDeclarado: Number(soloDigitos(f.valorDeclarado)) || 0 },
      });
      setCreado({ ...r, cliente: f.clienteNombre.trim(), telefono: soloDigitos(f.clienteTelefono) });
      setF(vacio(f.ciudad, f.zona));
    } catch (err) {
      console.error(err);
      setError('No pudimos crear el envío. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const msj = creado ? `Hola ${creado.cliente.split(' ')[0]}, tu pedido de ${tienda.nombreComercial} va en camino con VISARKA Mensajería Express.\nSíguelo aquí: ${linkSeguimiento(creado.id)}\nCódigo de entrega: ${creado.codigo} (dáselo al domiciliario al recibir).` : '';

  return (
    <form onSubmit={enviar} className="grid lg:grid-cols-[1fr_20rem] gap-4 items-start">
      <div className="space-y-4">
        <Bloque icono={User} titulo="¿Quién recibe?">
          <div className="grid sm:grid-cols-2 gap-3">
            <Campo etiqueta="Nombre"><input value={f.clienteNombre} onChange={set('clienteNombre')} placeholder="Laura Gómez" className={claseCampo} /></Campo>
            <Campo etiqueta="Celular"><input type="tel" inputMode="tel" value={f.clienteTelefono} onChange={set('clienteTelefono')} placeholder="300 000 0000" className={claseCampo} /></Campo>
          </div>
        </Bloque>

        <Bloque icono={MapPin} titulo="¿A dónde va?">
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Ciudad"><select value={f.ciudad} onChange={(e) => setF((x) => ({ ...x, ciudad: e.target.value, zona: Object.keys(CIUDADES[e.target.value].zonas)[0] }))} className={claseCampo}>{Object.keys(CIUDADES).map((c) => <option key={c}>{c}</option>)}</select></Campo>
            <Campo etiqueta="Localidad"><select value={f.zona} onChange={set('zona')} className={claseCampo}>{Object.keys(CIUDADES[f.ciudad].zonas).map((z) => <option key={z}>{z}</option>)}</select></Campo>
          </div>
          <div className="grid sm:grid-cols-[1fr_2fr] gap-3">
            <Campo etiqueta="Barrio"><input value={f.barrio} onChange={set('barrio')} placeholder="Chicó" className={claseCampo} /></Campo>
            <Campo etiqueta="Dirección"><input value={f.direccion} onChange={set('direccion')} placeholder="Carrera 11 # 93-40, apto 502" className={claseCampo} /></Campo>
          </div>
          <Campo etiqueta="Indicaciones para el domiciliario (opcional)"><input value={f.indicaciones} onChange={set('indicaciones')} placeholder="Dejar en portería, preguntar por Laura" className={claseCampo} /></Campo>
          <Campo etiqueta="Ubicación exacta (opcional)" ayuda={exacto ? '' : 'Pega aquí la ubicación que te envió tu cliente por WhatsApp o un enlace de Google Maps.'}>
            <div className="relative"><Link2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={f.enlace} onChange={set('enlace')} placeholder="https://maps.google.com/?q=4.67,-74.05" className={`${claseCampo} pl-10`} /></div>
            {exacto && <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700"><CheckCircle2 size={13} /> Ubicación exacta reconocida</span>}
          </Campo>
        </Bloque>

        <Bloque icono={Package} titulo="¿Qué envías?">
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(TAMANOS).map(([k, v]) => (
              <button key={k} type="button" onClick={() => setF((x) => ({ ...x, tamano: k }))} aria-pressed={f.tamano === k}
                className={`vk-presion text-left rounded-2xl p-3 ring-1 transition cursor-pointer ${f.tamano === k ? 'ring-2 ring-orange-500 bg-orange-50/70' : 'ring-slate-200 bg-white'}`}>
                <span className="text-2xl">{v.icono}</span>
                <span className="block font-extrabold text-sm mt-1">{v.txt}</span>
                <span className="block text-[10px] text-slate-500 leading-tight mt-0.5">{v.ayuda}</span>
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-[2fr_1fr] gap-3">
            <Campo etiqueta="Descripción (opcional)"><input value={f.descripcion} onChange={set('descripcion')} placeholder="2 camisetas talla M" className={claseCampo} /></Campo>
            <Campo etiqueta="Valor declarado"><input inputMode="numeric" value={f.valorDeclarado} onChange={set('valorDeclarado')} placeholder="$0" className={claseCampo} /></Campo>
          </div>
        </Bloque>

        <Bloque icono={Banknote} titulo="Cobro contraentrega">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-slate-600">El domiciliario cobra el producto al cliente</span>
            <span className="relative">
              <input type="checkbox" checked={f.cobrar} onChange={(e) => setF((x) => ({ ...x, cobrar: e.target.checked }))} className="peer sr-only" />
              <span className="block w-12 h-7 rounded-full bg-slate-200 peer-checked:bg-emerald-500 transition" />
              <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
            </span>
          </label>
          {f.cobrar && <Campo etiqueta="Valor a cobrar"><input inputMode="numeric" value={f.recaudo} onChange={set('recaudo')} placeholder="$85.000" className={claseCampo} /></Campo>}
        </Bloque>
      </div>

      {/* Resumen */}
      <aside className="lg:sticky lg:top-20 bg-mx-noche text-white rounded-3xl p-5 shadow-xl space-y-4">
        <p className="text-xs font-black tracking-[0.2em] uppercase text-orange-300">Resumen</p>
        <div>
          <p className="text-[11px] text-white/60">Valor del domicilio</p>
          <p key={tarifa} className="text-4xl font-black mx-entrar">{cop(tarifa)}</p>
          <p className="text-[11px] text-orange-200 font-bold mt-0.5">Tarifa {tramo.txt.toLowerCase()} desde tu tienda</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white/5 ring-1 ring-white/10 rounded-xl p-2.5"><Route size={15} className="text-orange-300" /><p className="text-sm font-black mt-1">{km.toFixed(1)} km</p><p className="text-[10px] text-white/50">aprox.</p></div>
          <div className="bg-white/5 ring-1 ring-white/10 rounded-xl p-2.5"><Timer size={15} className="text-orange-300" /><p className="text-sm font-black mt-1">{minutosEstimados(km)} min</p><p className="text-[10px] text-white/50">entrega estimada</p></div>
        </div>
        <ul className="text-xs text-white/70 space-y-1.5">
          <li className="flex justify-between"><span>Desde</span><span className="font-bold text-white text-right truncate ml-2">{tienda.zona}</span></li>
          <li className="flex justify-between"><span>Hasta</span><span className="font-bold text-white text-right truncate ml-2">{f.barrio ? `${f.barrio}, ` : ''}{f.zona}</span></li>
          <li className="flex justify-between"><span>Paquete</span><span className="font-bold text-white">{TAMANOS[f.tamano].txt}</span></li>
          {f.cobrar && <li className="flex justify-between"><span>Cobrar al cliente</span><span className="font-bold text-emerald-300">{cop(soloDigitos(f.recaudo))}</span></li>}
        </ul>
        {error && <p role="alert" className="text-sm font-bold text-rose-200 bg-rose-500/20 rounded-xl px-3 py-2">{error}</p>}
        <BotonMx type="submit" cargando={enviando} className="w-full py-4 text-base"><Send size={17} /> Enviar pedido</BotonMx>
        <p className="text-[11px] text-white/45 text-center">VISARKA revisa el pedido y busca al domiciliario más cercano.</p>
      </aside>

      <Hoja abierta={!!creado} onCerrar={() => setCreado(null)} titulo="¡Pedido enviado!" subtitulo="Está en revisión por VISARKA"
        pie={<div className="grid grid-cols-2 gap-2"><BotonMx variante="claro" onClick={() => setCreado(null)}><Plus size={16} /> Otro envío</BotonMx><BotonMx onClick={() => { setCreado(null); onListo?.(); }}>Ver mis envíos</BotonMx></div>}>
        {creado && (
          <div className="text-center space-y-4">
            <span className="w-16 h-16 rounded-3xl bg-mx text-white flex items-center justify-center mx-auto mx-entrar"><CheckCircle2 size={32} /></span>
            <div className="rounded-2xl bg-mx-suave ring-1 ring-orange-200 p-4">
              <p className="text-xs font-bold text-orange-800 flex items-center justify-center gap-1"><KeyRound size={13} /> Código de entrega</p>
              <p className="text-4xl font-black tracking-[0.4em] mt-1 pl-[0.4em]">{creado.codigo}</p>
              <p className="text-xs text-slate-600 mt-1">Compártelo con {creado.cliente}: se lo da al domiciliario al recibir.</p>
            </div>
            <a href={linkWhatsApp(creado.telefono, msj)} target="_blank" rel="noreferrer" className="vk-presion w-full bg-emerald-600 text-white font-extrabold text-sm py-3.5 rounded-xl flex items-center justify-center gap-2"><MessageCircle size={17} /> Enviar código y seguimiento por WhatsApp</a>
          </div>
        )}
      </Hoja>
    </form>
  );
}
