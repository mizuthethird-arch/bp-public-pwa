import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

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
    watch: { usePolling: true, interval: 300 },
  },
})
