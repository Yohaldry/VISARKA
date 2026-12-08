import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { renameSync } from 'node:fs'

// App de domiciliarios para Android (Capacitor): solo acceso y panel del domiciliario.
// Sale en dist-domiciliario/index.html, la carpeta que empaqueta capacitor.config.json.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'visarka-index-domiciliario',
      writeBundle(opciones) {
        renameSync(`${opciones.dir}/app-domiciliario.html`, `${opciones.dir}/index.html`)
      },
    },
  ],
  build: {
    outDir: 'dist-domiciliario',
    emptyOutDir: true,
    rollupOptions: { input: 'app-domiciliario.html' },
  },
})
