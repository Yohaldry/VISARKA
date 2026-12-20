// Pestaña Domicilios: sumar el producido de domicilios que no se anotaron (solo el monto).
import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, query, where } from 'firebase/firestore';
import { Home, Plus } from 'lucide-react';
import { auth, db } from '../../components/firebase';
import { moneda, fmtDinero } from '../../components/ubicacion/moneda';
import { HojaProducidoDomicilio } from './RegistroPro';

const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ProducidoDomicilio() {
  const uid = auth.currentUser?.uid;
  const [hoja, setHoja] = useState(null);
  const [ok, setOk] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mes, setMes] = useState({ total: 0, servicios: 0 });

  // Lo sumado a mano este mes.
  useEffect(() => {
    if (!uid) return undefined;
    const prefijo = hoyIso().slice(0, 7);
    return onSnapshot(query(collection(db, 'wallet'), where('barberId', '==', uid)), (s) => {
      let total = 0; let servicios = 0;
      s.docs.forEach((d) => {
        const w = d.data();
        if (!w.esProducidoDomicilio || !String(w.fecha || '').startsWith(prefijo)) return;
        total += Number(w.total) || 0;
        servicios += Number(w.cantidadServicios) || 0;
      });
      setMes({ total, servicios });
    }, (e) => console.error('Producido a domicilio:', e));
  }, [uid]);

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
      <button type="button" onClick={() => { setOk(false); setHoja({ total: '', cantidad: '1', fecha: hoyIso() }); }}
        className="vk-presion w-full flex items-center gap-3 rounded-2xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400 text-white pl-2 pr-3.5 py-2.5 shadow-md shadow-orange-500/25 cursor-pointer text-left mb-3">
        <span className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><Home size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-black leading-tight">Sumar producido a domicilio</span>
          <span className="block text-[11px] font-semibold text-white/85 truncate">
            {mes.total > 0 ? `Este mes sumaste ${fmtDinero(mes.total)} · ${mes.servicios} ${mes.servicios === 1 ? 'servicio' : 'servicios'}` : 'Solo el monto, sin cliente. Fecha y hora automáticas.'}
          </span>
        </span>
        <Plus size={18} strokeWidth={3} className="shrink-0" />
      </button>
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
