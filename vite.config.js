import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { prerenderContent } from './scripts/prerenderContent.js'

// index.html → única app · http://localhost:5173/
// https://vite.dev/config/
export default defineConfig({
  // prerenderContent solo actúa en `build`: mete en el HTML servido un resumen
  // del contenido real, para que quien no ejecute JavaScript (rastreadores
  // incluidos) no reciba una página vacía.
  plugins: [react(), prerenderContent()],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
      },
      output: {
        // React y su runtime van en su propio trozo. No es por tamaño —el
        // total es el mismo— sino por caché: React no cambia entre despliegues
        // y el código de la app sí, así que separarlos evita que quien ya ha
        // entrado antes se vuelva a bajar React en cada actualización.
        //
        // Supabase (useAuth) y Leaflet (CircuitMap) ya salen aparte solos,
        // porque solo los importan pantallas cargadas con lazy().
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return "vendor-react";
          }
        },
      },
    },
    // El aviso por defecto salta a 500 kB y ningún trozo llega; bajarlo a 350
    // hace que un import pesado nuevo se note en el build en vez de colarse.
    chunkSizeWarningLimit: 350,
  },
})
