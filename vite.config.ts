import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 3200 },
  optimizeDeps: { include: ['@dimforge/rapier3d-compat', 'three'] },
})
