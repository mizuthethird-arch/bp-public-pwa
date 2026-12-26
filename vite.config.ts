import { relative, sep } from 'node:path'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Every watched file is read again on each round, over the slow Windows mount. Only what the
// page is built from is watched, so page requests do not wait behind docs or stray folders.
const WATCHED = /^(src|public|index\.html|vite\.config\.ts|package\.json|tsconfig.*\.json|\.env.*)$/

function isUnwatched(path: string) {
  const [top] = relative(import.meta.dirname, path).split(sep)
  return top !== '' && top !== '..' && !WATCHED.test(top)
}

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/main.tsx',
        'src/site/islands-entry.ts',
        'src/test-setup.ts',
      ],
      reporter: ['text', 'html'],
      thresholds: { statements: 98, branches: 98, functions: 98, lines: 98 },
    },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts: ['pedir.bp.localhost'],
    hmr: { clientPort: 443, protocol: 'wss', host: 'pedir.bp.localhost' },
    watch: { usePolling: true, interval: 2000, binaryInterval: 2000, ignored: isUnwatched },
  },
})
