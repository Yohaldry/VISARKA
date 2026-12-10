// src/components/firebase.js
import { initializeApp, getApps } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signOut } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBIJ14VkfBMYwDDlSWxAAGRj08AVEipFP4",
  authDomain: "yianna-arkana.firebaseapp.com",
  databaseURL: "https://yianna-arkana-default-rtdb.firebaseio.com",
  projectId: "yianna-arkana",
  storageBucket: "yianna-arkana.firebasestorage.app",
  messagingSenderId: "940551831496",
  appId: "1:940551831496:web:a46fa19dd7c6125054cafd"
};

const yaInicializada = getApps().length > 0;
const app = yaInicializada ? getApps().find((a) => a.name === "[DEFAULT]") : initializeApp(firebaseConfig);

// Los clientes usan una instancia propia de Firebase: su sesión es totalmente independiente
// de la de barberos, barberías, tiendas o el administrador en el mismo dispositivo.
const appCliente = getApps().find((a) => a.name === "clientes") || initializeApp(firebaseConfig, "clientes");

// Caché local persistente (IndexedDB), compartida entre pestañas: las vistas muestran
// al instante los últimos datos conocidos y luego solo se descargan los cambios.
// Si el navegador no permite IndexedDB, Firestore sigue funcionando con caché en memoria.
const crearFirestore = (instancia) => {
  if (yaInicializada) return getFirestore(instancia);
  try {
    return initializeFirestore(instancia, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch (err) {
    console.warn("Caché persistente de Firestore no disponible:", err);
    return getFirestore(instancia);
  }
};

export const db = crearFirestore(app);
export const auth = getAuth(app);
export const dbCliente = crearFirestore(appCliente);
export const authCliente = getAuth(appCliente);

// Cuentas que VISARKA crea para otra persona (p. ej. un domiciliario): se crean en una
// instancia aparte para no cerrar la sesión del administrador.
let authAltas = null;
export async function crearCuentaAparte(email, clave) {
  if (!authAltas) {
    const appAltas = getApps().find((a) => a.name === "altas") || initializeApp(firebaseConfig, "altas");
    authAltas = getAuth(appAltas);
    if (import.meta.env.VITE_FIREBASE_EMULADOR === "true") connectAuthEmulator(authAltas, "http://localhost:9099", { disableWarnings: true });
  }
  const cred = await createUserWithEmailAndPassword(authAltas, email, clave);
  const uid = cred.user.uid;
  await signOut(authAltas);
  return uid;
}

// Desarrollo local: con VITE_FIREBASE_EMULADOR=true la app usa los emuladores de
// Firebase (Firestore en :8080 y Auth en :9099) en lugar de la base de datos real.
if (import.meta.env.VITE_FIREBASE_EMULADOR === "true" && !yaInicializada) {
  connectFirestoreEmulator(db, "localhost", 8080);
  connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
  connectFirestoreEmulator(dbCliente, "localhost", 8080);
  connectAuthEmulator(authCliente, "http://localhost:9099", { disableWarnings: true });
}
