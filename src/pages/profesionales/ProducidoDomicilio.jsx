// Pestaña Domicilios: barra de lo generado solo en domicilios y botón para sumar
// el producido que no se anotó (solo el monto).
import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, query, where } from 'firebase/firestore';
import { Home, Plus, TrendingUp, TrendingDown } from 'lucide-react';
import { esDomicilio, esFinalizada, totalDeCita } from './agenda/agendaUtils';
import { cantidadServicios } from '../../barberias/utilBarberia';
import { auth, db } from '../../components/firebase';
import { moneda, fmtDinero } from '../../components/ubicacion/moneda';
import { HojaProducidoDomicilio } from './RegistroPro';

const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fechaDe = (v) => {
  if (!v) return '';
  if (typeof v === 'string') return v.slice(0, 10);
  const d = v?.toDate ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? '' : iso(d);
};

// Rango del período elegido y del período anterior del mismo largo.
function rangos(periodo) {
  const hoy = new Date();
  const d = (y, m, dia) => new Date(y, m, dia);
  if (periodo === 'hoy') {
    const ayer = d(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
    return { act: [iso(hoy), iso(hoy)], ant: [iso(ayer), iso(ayer)], txt: 'ayer' };
  }
  if (periodo === '30') {
    const ini = d(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 29);
    const antFin = d(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 30);
    const antIni = d(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 59);
    return { act: [iso(ini), iso(hoy)], ant: [iso(antIni), iso(antFin)], txt: 'los 30 días anteriores' };
  }
  const y = hoy.getFullYear(); const m = hoy.getMonth();
  if (hoy.getDate() <= 15) {
    return { act: [iso(d(y, m, 1)), iso(d(y, m, 15))], ant: [iso(d(y, m - 1, 16)), iso(d(y, m, 0))], txt: 'la quincena anterior' };
  }
  return { act: [iso(d(y, m, 16)), iso(d(y, m + 1, 0))], ant: [iso(d(y, m, 1)), iso(d(y, m, 15))], txt: 'la quincena anterior' };
}

const PERIODOS = [['hoy', 'Hoy'], ['quincena', 'Quincena'], ['30', '30 días']];

export default function ProducidoDomicilio() {
  const uid = auth.currentUser?.uid;
  const [hoja, setHoja] = useState(null);
  const [ok, setOk] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [periodo, setPeriodo] = useState('quincena');
  const [manuales, setManuales] = useState([]);
  const [citas, setCitas] = useState([]);

  // Producido anotado a mano en la pestaña Domicilios.
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, 'wallet'), where('barberId', '==', uid)), (s) => {
      setManuales(s.docs.map((d) => d.data()).filter((w) => w.esProducidoDomicilio)
        .map((w) => ({ fecha: fechaDe(w.fecha), total: Number(w.total) || 0, servicios: Number(w.cantidadServicios) || 0 })));
    }, (e) => console.error('Producido a domicilio:', e));
  }, [uid]);

  // Citas a domicilio finalizadas.
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, 'citas'), where('barberoId', '==', uid)), (s) => {
      setCitas(s.docs.map((d) => d.data()).filter((c) => esDomicilio(c) && esFinalizada(c))
        .map((c) => ({ fecha: fechaDe(c.fecha), total: totalDeCita(c) || 0, servicios: cantidadServicios(c) })));
    }, (e) => console.error('Citas a domicilio:', e));
  }, [uid]);

  const { act, ant, txt } = rangos(periodo);
  const dentro = (f, [a, b]) => f && f >= a && f <= b;
  const sumar = (lista, r) => lista.reduce((t, x) => (dentro(x.fecha, r) ? { total: t.total + x.total, servicios: t.servicios + x.servicios } : t), { total: 0, servicios: 0 });
  const deCitas = sumar(citas, act);
  const aMano = sumar(manuales, act);
  const total = deCitas.total + aMano.total;
  const servicios = deCitas.servicios + aMano.servicios;
  const anterior = sumar(citas, ant).total + sumar(manuales, ant).total;
  const tope = Math.max(total, anterior, 1);
  const cambio = anterior > 0 ? Math.round(((total - anterior) / anterior) * 100) : null;
  const pctCitas = total > 0 ? (deCitas.total / total) * 100 : 0;
  const ticket = servicios > 0 ? Math.round(total / servicios) : 0;

  const guardar = async (e) => {
    e?.preventDefault?.();
    const user = auth.currentUser;
    if (!user || !hoja) return;
    const total = Number(String(hoja.total).replace(/[^0-9]/g, '')) || 0;
    const cantidad = parseInt(hoja.cantidad, 10) || 0;
    if (total <= 0 || cantidad <= 0) return;
    setGuardando(true);
    const ahora = new Date();
    try {
      await addDoc(collection(db, 'wallet'), {
        barberId: user.uid,
        barberEmail: user.email || '',
        cliente: 'Producido a domicilio',
        servicio: `Producido a domicilio · ${cantidad} ${cantidad === 1 ? 'servicio' : 'servicios'}`,
        total,
        ganancias: total,
        porcentaje: true,
        porcentajeValor: 100,
        cantidadServicios: cantidad,
        esDomicilio: true,
        esProducidoDomicilio: true,
        esProducidoDia: true,
        estado: 'finalizado',
        fecha: hoja.fecha || hoyIso(),
        hora: ahora.toTimeString().slice(0, 5),
        createdAt: ahora.toISOString(),
      });
      setOk(true);
      setTimeout(() => { setHoja(null); setOk(false); }, 1400);
    } catch (error) {
      console.error('Error al guardar el producido a domicilio:', error);
      alert('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-amber-500 to-orange-400 text-white px-4 py-3.5 shadow-lg shadow-orange-500/25 mb-3">
        <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-8 -bottom-16 w-40 h-40 rounded-full bg-yellow-200/20 pointer-events-none" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-white/90 flex items-center gap-1"><Home size={12} /> Generado en domicilios</p>
            <p className="text-[1.65rem] leading-tight font-black tracking-tight mt-0.5 truncate tabular-nums">
              {fmtDinero(total)}
            </p>
            <p className="text-[11px] font-semibold text-white/85">
              {servicios} {servicios === 1 ? 'servicio' : 'servicios'}{ticket > 0 ? ` · ticket ${fmtDinero(ticket)}` : ''}
            </p>
          </div>
          <div className="flex bg-white/15 ring-1 ring-white/25 rounded-full p-0.5 shrink-0">
            {PERIODOS.map(([id, t]) => (
              <button key={id} type="button" onClick={() => setPeriodo(id)}
                className={`text-[10px] font-black px-2 py-1 rounded-full cursor-pointer transition-colors ${periodo === id ? 'bg-white text-orange-600' : 'text-white/90'}`}>{t}</button>
            ))}
          </div>
        </div>

        {/* Barra: de dónde viene lo generado */}
        <div className="relative mt-2.5">
          <div className="h-2 rounded-full bg-white/20 overflow-hidden flex" title="Citas a domicilio y producido anotado">
            <div className="h-full bg-white transition-[width] duration-700" style={{ width: `${(total / tope) * pctCitas}%` }} />
            <div className="h-full bg-yellow-200/80 transition-[width] duration-700" style={{ width: `${(total / tope) * (100 - pctCitas)}%` }} />
          </div>
          <div className="flex justify-between gap-2 text-[10px] font-semibold text-white/90 mt-1">
            <span className="flex items-center gap-1 truncate"><span className="w-1.5 h-1.5 rounded-full bg-white" /> Citas {fmtDinero(deCitas.total)}</span>
            <span className="flex items-center gap-1 truncate"><span className="w-1.5 h-1.5 rounded-full bg-yellow-200" /> Anotado {fmtDinero(aMano.total)}</span>
          </div>
        </div>

        <div className="relative mt-2.5 pt-2 border-t border-white/20 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-white/90 flex items-center gap-1 min-w-0 truncate">
            {cambio === null ? (anterior === 0 && total > 0 ? '¡Primer registro del período!' : `Sin datos de ${txt}`) : (
              <>{cambio >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {cambio >= 0 ? '+' : ''}{cambio}% frente a {txt}</>
            )}
          </span>
          <button type="button" onClick={() => { setOk(false); setHoja({ total: '', cantidad: '1', fecha: hoyIso() }); }}
            className="vk-presion shrink-0 bg-white text-orange-600 text-[11px] font-black px-2.5 py-1.5 rounded-full cursor-pointer flex items-center gap-1 shadow-sm">
            <Plus size={13} strokeWidth={3} /> Sumar producido
          </button>
        </div>
      </div>
      {hoja && (
        <HojaProducidoDomicilio
          valor={hoja}
          cambiar={(c) => setHoja((h) => ({ ...h, ...c }))}
          moneda={moneda()}
          onGuardar={guardar}
          onCerrar={() => { if (!ok) setHoja(null); }}
          guardando={guardando}
          ok={ok}
        />
      )}
    </>
  );
}
