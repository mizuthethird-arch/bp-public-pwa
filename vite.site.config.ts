import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Builds the island bundle and the stylesheet of the prerendered site into dist/p. The pages come from scripts/prerender.ts. */
export default defineConfig({
  plugins: [react()],
  base: '/p/',
  publicDir: 'public',
  build: {
    outDir: 'dist/p',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      input: 'src/site/islands-entry.ts',
      output: {
        entryFileNames: 'assets/islands.js',
        assetFileNames: (info) =>
          info.names.some((name) => name.endsWith('.css'))
            ? 'assets/site.css'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
