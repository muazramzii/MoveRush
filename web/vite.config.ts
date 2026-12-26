import { defineConfig } from 'vite';
import { headers } from './headers.mjs';

export default defineConfig({
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
  preview: { host: '127.0.0.1', port: 5180, strictPort: true, headers }
});
