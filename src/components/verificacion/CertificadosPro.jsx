import React, { useRef, useState } from 'react';
import { CheckCircle2, Clock, Eye, FileText, Loader2, Trash2, Upload, XCircle } from 'lucide-react';
import { Modal, claseInput } from '../../barberias/ui';
import { MAX_CERT, abrirArchivo, prepararArchivo, quitarCertificado, subirCertificado, useMisCertificados } from './certificados';

const ESTADO = {
  pendiente: { txt: 'En revisión', Icono: Clock, cls: 'bg-amber-50 text-amber-700 ring-amber-200' },
  aprobado: { txt: 'Aprobado', Icono: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  rechazado: { txt: 'Rechazado', Icono: XCircle, cls: 'bg-rose-50 text-rose-700 ring-rose-200' },
};

// Certificados del profesional para el check azul: subir PDF o foto y ver si VISARKA los aprobó.
export default function CertificadosPro({ uid, perfil = {}, onCerrar, onAviso }) {
  const lista = useMisCertificados(uid);
  const [nombre, setNombre] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  const elegir = async (e) => {
    const a = e.target.files?.[0];
    e.target.value = '';
    if (!a) return;
    if (!nombre.trim()) { setError('Escribe primero el nombre del certificado.'); return; }
    setError(''); setSubiendo(true);
    try {
      const datos = await prepararArchivo(a);
      await subirCertificado(uid, perfil.nombre, nombre, datos);
      setNombre('');
      onAviso?.('Certificado enviado. VISARKA lo revisará pronto ✓');
    } catch (err) {
      console.error(err);
      setError(err?.message && !/firebase|permission/i.test(err.message) ? err.message : 'No se pudo subir. Intenta con un archivo más liviano.');
    }
    setSubiendo(false);
  };

  const lleno = (lista?.length || 0) >= MAX_CERT;
  return (
    <Modal titulo="Tus certificados" subtitulo="PDF o foto · VISARKA los revisa y aprueba" onCerrar={onCerrar}>
      <div className="space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 ring-1 ring-sky-100 p-3 space-y-2">
          <p className="text-xs font-bold text-slate-700">Sube un certificado de un curso o academia de barbería o belleza. Para el check azul necesitas al menos uno aprobado.</p>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} placeholder="Nombre del certificado (ej. Barbería profesional – Academia X)" aria-label="Nombre del certificado" className={claseInput} disabled={lleno} />
          <input ref={input} type="file" accept="application/pdf,image/*" onChange={elegir} className="hidden" />
          <button type="button" disabled={subiendo || lleno} onClick={() => input.current?.click()}
            className="vk-presion w-full h-11 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
            {subiendo ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} {lleno ? `Máximo ${MAX_CERT} certificados` : 'Subir PDF o foto'}
          </button>
          {error && <p role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
          <p className="text-[10.5px] text-slate-500">PDF de hasta 650 KB. Las fotos se ajustan solas.</p>
        </div>

        {lista === null ? <div className="h-16 rounded-2xl bg-slate-100 animate-pulse" /> : lista.length === 0 ? (
          <p className="text-center text-xs text-slate-500 py-3">Aún no has subido certificados.</p>
        ) : (
          <ul className="space-y-2">
            {lista.map((c) => {
              const e = ESTADO[c.estado] || ESTADO.pendiente;
              return (
                <li key={c.id} className="rounded-2xl ring-1 ring-slate-200 p-2.5 flex items-center gap-2.5">
                  {c.tipo === 'imagen'
                    ? <img src={c.archivo} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0 ring-1 ring-slate-200" />
                    : <span className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0"><FileText size={20} /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-slate-900 truncate">{c.nombre || 'Certificado'}</p>
                    <span className={`mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-black rounded-full px-2 py-0.5 ring-1 ${e.cls}`}><e.Icono size={11} /> {e.txt}</span>
                    {c.estado === 'rechazado' && c.motivo && <p className="text-[11px] text-rose-600 mt-0.5">{c.motivo}</p>}
                  </div>
                  <button type="button" onClick={() => abrirArchivo(c)} aria-label={`Ver ${c.nombre || 'certificado'}`} className="vk-presion w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"><Eye size={15} /></button>
                  {c.estado !== 'aprobado' && (
                    <button type="button" onClick={() => quitarCertificado(c.id).catch(() => onAviso?.('No se pudo quitar'))} aria-label={`Quitar ${c.nombre || 'certificado'}`} className="vk-presion w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 size={15} /></button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
