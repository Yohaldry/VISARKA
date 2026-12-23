import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Motor de malla facial (Asesoría Visagista): sus archivos WebAssembly se sirven desde
// el propio sitio en /mediapipe/<versión>/, copiados del paquete instalado.
const raizMp = fileURLToPath(new URL('./node_modules/@mediapipe/tasks-vision/', import.meta.url))
const paqueteMp = JSON.parse(readFileSync(join(raizMp, 'package.json'), 'utf8'))
const carpetaMp = join(raizMp, 'wasm')
const ARCHIVOS_MP = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']
const RUTA_MP = `mediapipe/${paqueteMp.version}`

function motorFacial() {
  return {
    name: 'visarka-motor-facial',
    config: () => ({ define: { __RUTA_MEDIAPIPE__: JSON.stringify(`/${RUTA_MP}`) } }),
    configureServer(server) {
      server.middlewares.use(`/${RUTA_MP}`, (req, res, next) => {
        const archivo = (req.url || '').split('?')[0].replace(/^\//, '')
        if (!ARCHIVOS_MP.includes(archivo)) return next()
        res.setHeader('Content-Type', archivo.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')
        res.end(readFileSync(join(carpetaMp, archivo)))
      })
    },
    generateBundle() {
      for (const archivo of ARCHIVOS_MP) {
        this.emitFile({ type: 'asset', fileName: `${RUTA_MP}/${archivo}`, source: readFileSync(join(carpetaMp, archivo)) })
      }
    },
  }
}

// Service worker con la lista de archivos de cada build (uso sin conexión de los paneles).
function trabajoSinConexion() {
  return {
    name: 'visarka-sin-conexion',
    apply: 'build',
    generateBundle(_, bundle) {
      const archivos = Object.keys(bundle).filter((f) => f.startsWith('assets/') && /\.(js|css)$/.test(f)).map((f) => `/${f}`)
      const version = Date.now().toString(36)
      const fuente = readFileSync(fileURLToPath(new URL('./src/sw-plantilla.js', import.meta.url)), 'utf8')
        .replace("'__VERSION__'", JSON.stringify(version)).replace('__ARCHIVOS__', JSON.stringify(archivos))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: fuente })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), motorFacial(), trabajoSinConexion()],
  // Cada escritura en Firestore pasa por el registro de actividad (campana de notificaciones).
  resolve: {
    alias: [{ find: /^firebase\/firestore$/, replacement: fileURLToPath(new URL('./src/components/registroActividad/firestoreConActividad.js', import.meta.url)) }],
  },
})
