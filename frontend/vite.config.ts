import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(() => ({
  root: '.',
  publicDir: 'public',
  plugins: [react()],
  // base '/' por padrão (Render, Vercel, domínio próprio).
  // No GitHub Pages, defina VITE_BASE=/Sistema-de-Escalas-para-Equipes-de-Volunt-rios/
  base: process.env.VITE_BASE || '/',
  server: {
    port: 5173,
    host: '0.0.0.0',
    strictPort: false,
    // permite o preview remoto (e2b) e qualquer host em desenvolvimento
    allowedHosts: true as const,
    cors: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        // separa o SDK do Supabase para não inflar o chunk principal
        manualChunks: {
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
}))
