// Diagnóstico temporal del bot: mide si el servidor llega a Firestore. No devuelve datos ni claves.
import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { db } from './_whatsapp.js';

const conTiempo = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(Object.assign(new Error('tiempo agotado'), { code: 'TIMEOUT' })), ms))]);
async function paso(nombre, fn, ms = 9000) {
  const t = Date.now();
  try { const v = await conTiempo(fn(), ms); return { paso: nombre, ok: true, ms: Date.now() - t, v }; }
  catch (e) { return { paso: nombre, ok: false, ms: Date.now() - t, codigo: String(e?.code || ''), mensaje: String(e?.message || e).slice(0, 160) }; }
}

export default async function handler(req, res) {
  const r = [];
  let sa = {};
  try { sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}'); } catch { r.push({ paso: 'json', ok: false }); }
  r.push({ paso: 'cuenta', proyecto: sa.project_id || '', correoTermina: String(sa.client_email || '').split('@')[1] || '', llave: Boolean(sa.private_key), saltos: String(sa.private_key || '').includes('\n') });
  const app = getApps()[0] || initializeApp({ credential: cert(sa) });
  let token = '';
  r.push(await paso('token', async () => { token = (await app.options.credential.getAccessToken()).access_token; return Boolean(token); }));
  if (token) {
    r.push(await paso('rest', async () => {
      const x = await fetch(`https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/diagnostico/x`, { headers: { Authorization: `Bearer ${token}` } });
      return x.status;
    }));
  }
  r.push(await paso('sdk', async () => (await db().doc('diagnostico/x').get()).exists));
  res.status(200).json(r);
}
