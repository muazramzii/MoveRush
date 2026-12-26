import { defineConfig } from 'vite';
import { version } from './package.json';
import { headers } from './headers.mjs';

// The same way to the server as in the container.
const proxy = { '/api/v1/': process.env.API_URL ?? 'http://127.0.0.1:8420' };

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5180, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 5180, strictPort: true, headers, proxy }
});
