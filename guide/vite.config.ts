import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    lib: {
      entry: 'src/entry.ts',
      formats: ['es'],
      fileName: () => 'entry.js'
    },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false
  }
})
