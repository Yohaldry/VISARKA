// Finanzas propias de VISARKA (método de los jarrones) y control de los servicios que la mantienen en línea.
// Solo el administrador lee y escribe estas colecciones (regla general de admin en firestore.rules).
import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../components/firebase';

export const COL_MOVIMIENTOS = 'visarkaMovimientos';
export const COL_SERVICIOS = 'visarkaServicios';
const REF_CONFIG = () => doc(db, 'visarkaConfig', 'finanzas');

// Reparto «Para empresa». Editable desde Finanzas VISARKA.
export const JARRONES_EMPRESA = [
  { id: 'operacion', nombre: 'Operación y servicios', pct: 40, color: '#2563eb' },
  { id: 'reinversion', nombre: 'Reinversión', pct: 20, color: '#7c3aed' },
  { id: 'ahorro', nombre: 'Ahorro', pct: 15, color: '#059669' },
  { id: 'publicidad', nombre: 'Publicidad', pct: 10, color: '#db2777' },
  { id: 'impuestos', nombre: 'Impuestos', pct: 10, color: '#d97706' },
  { id: 'donaciones', nombre: 'Donaciones', pct: 5, color: '#0891b2' },
];

export const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const aIso = (v) => {
  if (!v) return '';
  const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function useColeccion(nombre, activo = true) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!activo) return undefined;
    return onSnapshot(collection(db, nombre), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { console.error(nombre, e); setLista([]); });
  }, [nombre, activo]);
  return lista;
}

export function useConfigFinanzas() {
  const [config, setConfig] = useState(null);
  useEffect(() => onSnapshot(REF_CONFIG(), (s) => setConfig(s.exists() ? s.data() : {}), () => setConfig({})), []);
  if (!config) return null;
  const jarrones = Array.isArray(config.jarrones) && config.jarrones.length ? config.jarrones : JARRONES_EMPRESA;
  return { ...config, jarrones };
}
export const guardarJarrones = (jarrones) => setDoc(REF_CONFIG(), { jarrones, actualizadoEn: serverTimestamp() }, { merge: true });

export const useMovimientosVisarka = () => useColeccion(COL_MOVIMIENTOS);
export const useServiciosVisarka = (activo = true) => useColeccion(COL_SERVICIOS, activo);

export const crearMovimiento = (m) => addDoc(collection(db, COL_MOVIMIENTOS), { ...m, monto: Math.round(Number(m.monto) || 0), creadoEn: serverTimestamp() });
export const borrarMovimiento = (id) => deleteDoc(doc(db, COL_MOVIMIENTOS, id));

// Ingresos de VISARKA: las membresías aprobadas (automático) + los ingresos que el admin anota.
export function ingresosVisarka(pagosMembresia = [], movimientos = []) {
  const membresias = pagosMembresia
    .filter((p) => p.estado === 'aprobado' && Number(p.cop) > 0)
    .map((p) => ({
      id: `m-${p.id}`, tipo: 'ingreso', auto: true, monto: Math.round(Number(p.cop)),
      fecha: aIso(p.revisadoEn || p.creadoEn || p.createdAt) || hoyIso(),
      concepto: `Membresía ${p.plan || 'Pro'}${p.meses ? ` · ${p.meses} mes${p.meses === 1 ? '' : 'es'}` : ''}`,
      detalle: p.nombre || '',
    }));
  return [...membresias, ...movimientos.filter((m) => m.tipo === 'ingreso')];
}

// Saldo de cada jarrón en el periodo [desde, hasta] (ISO). Sin rango: desde siempre.
export function calcularJarrones({ jarrones, pagosMembresia = [], movimientos = [], rango = null }) {
  const dentro = (f) => !rango || (f >= rango[0] && f <= rango[1]);
  const todos = [...ingresosVisarka(pagosMembresia, movimientos), ...movimientos.filter((m) => m.tipo !== 'ingreso')]
    .filter((m) => dentro(String(m.fecha || '')))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0));
  const total = jarrones.reduce((a, j) => a + (Number(j.pct) || 0), 0) || 100;
  const saldo = Object.fromEntries(jarrones.map((j) => [j.id, { entra: 0, sale: 0 }]));
  let ingresos = 0; let gastos = 0;
  for (const m of todos) {
    const v = Number(m.monto) || 0;
    if (m.tipo === 'ingreso') {
      ingresos += v;
      if (m.jarron && saldo[m.jarron]) saldo[m.jarron].entra += v;
      else jarrones.forEach((j) => { saldo[j.id].entra += (v * (Number(j.pct) || 0)) / total; });
    } else if (m.tipo === 'gasto') {
      gastos += v;
      (saldo[m.jarron] || saldo[jarrones[0].id]).sale += v;
    } else if (m.tipo === 'traslado') {
      if (saldo[m.desde]) saldo[m.desde].sale += v;
      if (saldo[m.hacia]) saldo[m.hacia].entra += v;
    }
  }
  const lista = jarrones.map((j) => ({ ...j, entra: Math.round(saldo[j.id].entra), sale: Math.round(saldo[j.id].sale), saldo: Math.round(saldo[j.id].entra - saldo[j.id].sale) }));
  return { jarrones: lista, ingresos, gastos, neto: ingresos - gastos, movimientos: todos };
}

// ───────── Servicios ─────────
// revisar: clave que el servidor sabe comprobar en vivo (api/admin → estado).
export const SERVICIOS_BASE = [
  { id: 'firebase', nombre: 'Firebase (Google Cloud)', uso: 'Base de datos, cuentas de usuario y archivos', plan: 'Blaze · pago por uso', ciclo: 'mensual', moneda: 'USD', costo: 0, enlace: 'https://console.firebase.google.com/project/yianna-arkana/usage/details', revisar: 'firebase', esencial: true },
  { id: 'vercel', nombre: 'Vercel', uso: 'Publica www.visarka.com y las funciones del servidor', plan: 'Hobby (gratis)', ciclo: 'gratis', moneda: 'USD', costo: 0, enlace: 'https://vercel.com/dashboard', revisar: 'vercel', esencial: true },
  { id: 'dominio', nombre: 'Dominio visarka.com', uso: 'La dirección de la página', plan: 'Renovación anual', ciclo: 'anual', moneda: 'USD', costo: 0, enlace: '', nota: 'Escribe el enlace de donde compraste el dominio y la fecha en que vence.', esencial: true },
  { id: 'emailjs', nombre: 'EmailJS', uso: 'Todos los correos de VISARKA (citas, calificaciones, contraseña)', plan: 'Free · 200 correos al mes', ciclo: 'mensual', moneda: 'USD', costo: 0, enlace: 'https://dashboard.emailjs.com/admin/account', revisar: 'emailjs', esencial: true },
  { id: 'whatsapp', nombre: 'WhatsApp Cloud API (Meta)', uso: 'Bot de citas, recordatorios y confirmaciones', plan: 'Pago por conversación', ciclo: 'mensual', moneda: 'USD', costo: 0, enlace: 'https://business.facebook.com/billing_hub', revisar: 'whatsapp' },
  { id: 'anthropic', nombre: 'Anthropic (Claude)', uso: 'Asistente con IA dentro de VISARKA', plan: 'Créditos prepagados', ciclo: 'creditos', moneda: 'USD', costo: 0, enlace: 'https://console.anthropic.com/settings/billing', revisar: 'anthropic' },
  { id: 'cloudinary', nombre: 'Cloudinary', uso: 'Logo e imágenes de VISARKA', plan: 'Free', ciclo: 'gratis', moneda: 'USD', costo: 0, enlace: 'https://console.cloudinary.com/' },
  { id: 'github', nombre: 'GitHub', uso: 'Código de VISARKA y recordatorios programados', plan: 'Free', ciclo: 'gratis', moneda: 'USD', costo: 0, enlace: 'https://github.com/settings/billing' },
  { id: 'telegram', nombre: 'Telegram', uso: 'Alertas de la Mesa de Oro', plan: 'Gratis', ciclo: 'gratis', moneda: 'USD', costo: 0, enlace: 'https://t.me/BotFather' },
  { id: 'tasas', nombre: 'Tasas de cambio (open.er-api.com)', uso: 'Conversión de monedas en el ranking y precios', plan: 'Gratis', ciclo: 'gratis', moneda: 'USD', costo: 0, enlace: 'https://www.exchangerate-api.com/' },
  { id: 'mapas', nombre: 'Mapas (OpenFreeMap / OpenStreetMap)', uso: 'Mapas de profesionales y establecimientos cerca', plan: 'Gratis', ciclo: 'gratis', moneda: 'USD', costo: 0, enlace: 'https://openfreemap.org/' },
];
export const CICLOS = [['mensual', 'Mensual'], ['anual', 'Anual'], ['creditos', 'Créditos'], ['gratis', 'Gratis']];

// Carga la lista inicial una sola vez (ids fijos: repetirla no duplica nada).
export async function cargarServiciosBase() {
  await Promise.all(SERVICIOS_BASE.map((s) => setDoc(doc(db, COL_SERVICIOS, s.id), { ...s, vence: '', creadoEn: serverTimestamp() })));
}
export const guardarServicio = (id, datos) => (id
  ? updateDoc(doc(db, COL_SERVICIOS, id), { ...datos, actualizadoEn: serverTimestamp() })
  : addDoc(collection(db, COL_SERVICIOS), { ...datos, creadoEn: serverTimestamp() }));
export const borrarServicio = (id) => deleteDoc(doc(db, COL_SERVICIOS, id));

export const diasPara = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - hoy) / 864e5);
};
export const DIAS_AVISO = 15;
// estado: 'vencido' | 'porVencer' | 'alDia' | 'sinFecha' | 'gratis'
export function estadoServicio(s) {
  if (s.ciclo === 'gratis' && !s.vence) return 'gratis';
  const d = diasPara(s.vence);
  if (d === null) return 'sinFecha';
  if (d < 0) return 'vencido';
  if (d <= DIAS_AVISO) return 'porVencer';
  return 'alDia';
}
export const serviciosPorAtender = (lista = []) => lista.filter((s) => ['vencido', 'porVencer'].includes(estadoServicio(s)));

// Siguiente vencimiento tras pagar: un mes o un año más (desde la fecha actual o desde hoy si ya venció).
export function siguienteVence(s) {
  const base = s.vence && diasPara(s.vence) >= 0 ? s.vence : hoyIso();
  const [y, m, d] = base.split('-').map(Number);
  const f = s.ciclo === 'anual' ? new Date(y + 1, m - 1, d) : new Date(y, m, d);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

// Estado en vivo desde el servidor (solo responde si la sesión es del administrador).
export async function revisarEnVivo(usuario) {
  const token = await (usuario?.getIdToken ? usuario : auth.currentUser)?.getIdToken();
  if (!token) throw new Error('Vuelve a iniciar sesión');
  const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ accion: 'estado' }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `El servidor respondió ${r.status}`);
  return d;
}

// Borrado completo de una cuenta (servidor). Devuelve el resumen de lo borrado.
export async function eliminarCuentaAdmin(usuario, tipo, id) {
  const token = await (usuario?.getIdToken ? usuario : auth.currentUser)?.getIdToken();
  if (!token) throw new Error('Vuelve a iniciar sesión');
  const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ accion: 'eliminar', tipo, id }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `El servidor respondió ${r.status}`);
  return d;
}

// Da por verificado el correo de una cuenta (servidor: Firebase Authentication + su ficha).
export async function marcarCorreoVerificado(tipo, id) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Vuelve a iniciar sesión');
  const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ accion: 'correoVerificado', tipo, id }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `El servidor respondió ${r.status}`);
  return d;
}
