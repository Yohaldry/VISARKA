import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Landmark, Loader2, Plus, Trash2 } from 'lucide-react';
import { db } from '../firebase';
import { Boton, Campo, Modal, claseInput } from '../../barberias/ui';
import { TIPOS_CUENTA, metodoDe, metodosDePais } from '../../barberias/metodosPago';

// Métodos de pago del profesional (Nequi, Daviplata, cuenta bancaria, Zelle, pago móvil…).
export default function MetodosPagoPro({ uid, perfil = {}, onCerrar, onAviso }) {
  const pais = perfil.pais || 'Colombia';
  const [metodos, setMetodos] = useState(() => (Array.isArray(perfil.metodosPago) && perfil.metodosPago.length ? perfil.metodosPago : [{ tipo: '', dato: '' }]));
  const [guardando, setGuardando] = useState(false);
  const setMetodo = (i, k, v) => setMetodos((l) => l.map((m, j) => (j === i ? { ...m, [k]: v } : m)));

  const guardar = async () => {
    setGuardando(true);
    try {
      const limpios = metodos.filter((m) => m.tipo && String(m.dato || '').trim())
        .map((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, String(v || '').trim().slice(0, 120)]).filter(([, v]) => v)));
      await updateDoc(doc(db, 'profesionales', uid), { metodosPago: limpios });
      onAviso?.(limpios.length ? 'Métodos de pago guardados ✓' : 'Quitaste tus métodos de pago');
      onCerrar();
    } catch (e) {
      console.error(e);
      onAviso?.('No se pudieron guardar los métodos de pago');
    }
    setGuardando(false);
  };

  return (
    <Modal titulo="Tus métodos de pago" subtitulo={`Donde tus clientes te pagan · ${pais}`} onCerrar={onCerrar}
      pie={<Boton onClick={guardar} disabled={guardando} className="w-full">{guardando ? <Loader2 size={16} className="animate-spin" /> : <Landmark size={16} />} Guardar</Boton>}>
      <div className="space-y-3">
        {metodos.map((m, i) => {
          const def = metodoDe(pais, m.tipo);
          return (
            <div key={i} className="rounded-2xl ring-1 ring-slate-200 p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <select value={m.tipo} onChange={(e) => setMetodo(i, 'tipo', e.target.value)} aria-label="Método de pago" className={`${claseInput} flex-1`}>
                  <option value="">Elige el método…</option>
                  {metodosDePais(pais).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                </select>
                <button type="button" onClick={() => setMetodos((l) => l.filter((_, j) => j !== i))} aria-label="Quitar método" className="vk-presion w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"><Trash2 size={16} /></button>
              </div>
              {def && (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {def.banco && <Campo etiqueta="Banco"><input value={m.banco || ''} onChange={(e) => setMetodo(i, 'banco', e.target.value)} className={claseInput} /></Campo>}
                  {def.tipoCuenta && (
                    <Campo etiqueta="Tipo de cuenta">
                      <select value={m.tipoCuenta || ''} onChange={(e) => setMetodo(i, 'tipoCuenta', e.target.value)} className={claseInput}><option value="">—</option>{TIPOS_CUENTA.map((t) => <option key={t} value={t}>{t}</option>)}</select>
                    </Campo>
                  )}
                  <Campo etiqueta={def.dato.etiqueta}><input inputMode={def.dato.teclado} value={m.dato || ''} onChange={(e) => setMetodo(i, 'dato', e.target.value)} className={claseInput} /></Campo>
                  {def.routing && <Campo etiqueta="Routing number"><input inputMode="numeric" value={m.routing || ''} onChange={(e) => setMetodo(i, 'routing', e.target.value)} className={claseInput} /></Campo>}
                  <Campo etiqueta="Titular"><input value={m.titular || ''} onChange={(e) => setMetodo(i, 'titular', e.target.value)} className={claseInput} /></Campo>
                  {def.documento && <Campo etiqueta={def.documento}><input value={m.documento || ''} onChange={(e) => setMetodo(i, 'documento', e.target.value)} className={claseInput} /></Campo>}
                </div>
              )}
            </div>
          );
        })}
        <Boton variante="borde" onClick={() => setMetodos((l) => [...l, { tipo: '', dato: '' }])} className="w-full"><Plus size={16} /> Agregar método de pago</Boton>
      </div>
    </Modal>
  );
}
