import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export default defineConfig({
  plugins: [react()],
  // Read the single root .env. Only variables prefixed with VITE_ are exposed to
  // browser code, so server secrets (MONGODB_URI, JWT_SECRET, CLOUDINARY_*) never
  // reach the bundle.
  envDir: rootDir,
  envPrefix: 'VITE_',
  server: {
    port: 5173,
    // Fallback: if VITE_API_URL is unset the client calls /api and Vite proxies it.
    proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: true } },
  },
  preview: { port: 4173 },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
        },
      },
    },
  },
});
