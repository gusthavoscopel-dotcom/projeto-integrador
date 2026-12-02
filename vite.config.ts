/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath, URL } from 'node:url';

// `npm run build:demo` gera um único index.html autocontido (usado para a demo online).
// O build normal (`npm run build`) gera a saída padrão do Vite em /dist.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'demo' ? [viteSingleFile()] : [])],

  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },

  // Conexão com o back-end Python (Flask).
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:5000',
    },
  },

  build: mode === 'demo' ? { outDir: 'dist-demo', assetsInlineLimit: 100_000_000 } : undefined,

  test: { environment: 'node' },
}));