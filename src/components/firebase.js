// src/components/firebase.js
import { initializeApp, getApps } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";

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
const app = yaInicializada ? getApps()[0] : initializeApp(firebaseConfig);

// Caché local persistente (IndexedDB), compartida entre pestañas: las vistas muestran
// al instante los últimos datos conocidos y luego solo se descargan los cambios.
// Si el navegador no permite IndexedDB, Firestore sigue funcionando con caché en memoria.
const crearFirestore = () => {
  if (yaInicializada) return getFirestore(app);
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch (err) {
    console.warn("Caché persistente de Firestore no disponible:", err);
    return getFirestore(app);
  }
};

export const db = crearFirestore();
export const auth = getAuth(app);

// Desarrollo local: con VITE_FIREBASE_EMULADOR=true la app usa los emuladores de
// Firebase (Firestore en :8080 y Auth en :9099) en lugar de la base de datos real.
if (import.meta.env.VITE_FIREBASE_EMULADOR === "true" && !yaInicializada) {
  connectFirestoreEmulator(db, "localhost", 8080);
  connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
}
