import { defineConfig } from 'vitest/config'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('rapier3d-compat')) return 'physics'
          if (id.includes('/three/')) return 'render'
        },
      },
    },
    chunkSizeWarningLimit: 2250,
  },
  test: { include: ['tests/**/*.test.ts'] },
})
