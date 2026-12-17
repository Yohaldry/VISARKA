// Marketplace VISARKA: productos que publican las barberías (colección "marketplace").
import { numeroWhatsApp } from '../components/ubicacion/moneda';
import {
  addDoc, collection, deleteDoc, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../components/firebase';

export const COLECCION_MARKET = 'marketplace';

export const CATEGORIAS_MARKET = ['Cuidado de barba', 'Cabello', 'Ceras y pomadas', 'Piel', 'Perfumes', 'Accesorios', 'Herramientas', 'Otros'];

export const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;

const ordenar = (l) => l.sort((a, b) => (b.creadoEn?.toMillis?.() || 0) - (a.creadoEn?.toMillis?.() || 0));

// Productos visibles en la página principal.
export function escucharMarketplace(alCambiar, alFallar, max = 24) {
  return onSnapshot(query(collection(db, COLECCION_MARKET), where('activo', '==', true), limit(max)),
    (s) => alCambiar(ordenar(s.docs.map((d) => ({ id: d.id, ...d.data() })))), alFallar);
}

// Productos publicados por una barbería.
export function escucharProductosBarberia(establecimientoId, alCambiar, alFallar) {
  return onSnapshot(query(collection(db, COLECCION_MARKET), where('establecimientoId', '==', establecimientoId), limit(100)),
    (s) => alCambiar(ordenar(s.docs.map((d) => ({ id: d.id, ...d.data() })))), alFallar);
}

export const crearProducto = (datos) => addDoc(collection(db, COLECCION_MARKET), { ...datos, creadoEn: serverTimestamp(), actualizadoEn: serverTimestamp() });
export const editarProducto = (id, datos) => updateDoc(doc(db, COLECCION_MARKET, id), { ...datos, actualizadoEn: serverTimestamp() });
export const borrarProducto = (id) => deleteDoc(doc(db, COLECCION_MARKET, id));

// Reduce una foto a un JPEG pequeño (máx. 720 px) para guardarla con el producto.
export function comprimirFoto(archivo, lado = 720, calidad = 0.72) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = reject;
    lector.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, lado / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', calidad));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}

export const enlaceWhatsapp = (telefono, texto, pais) => {
  const d = numeroWhatsApp(telefono, pais);
  if (!d) return '';
  return `https://wa.me/${d}?text=${encodeURIComponent(texto)}`;
};
