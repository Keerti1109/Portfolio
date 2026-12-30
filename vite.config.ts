import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5186,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/tmp/**', '**/kirti.png'] },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2300,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('rapier3d-compat')) return 'rapier'
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
