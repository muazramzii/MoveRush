// Serves the built game. Only files that were there at the start can be asked for, by their exact names.
import { createServer } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { headers } from './headers.mjs';
import { API, passOn } from './proxy.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8'
};
const SMALL_ENOUGH = 20_000_000;
const root = fileURLToPath(new URL('./dist', import.meta.url));

const files = new Map(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => {
      const path = join(entry.parentPath, entry.name);
      const address = path.slice(root.length).replaceAll('\\', '/');
      const body = readFileSync(path);
      const type = TYPES[extname(path)] ?? 'application/octet-stream';
      const zipped = /text|svg|wasm|json/.test(type) && body.length < SMALL_ENOUGH ? gzipSync(body) : null;
      // Names under /assets contain a hash of their content.
      const cache = address.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
      return [address, { body, zipped, type, cache }];
    })
);
files.set('/', files.get('/index.html'));

// Without an address the game runs alone, and its ranked runs say that there is no server.
const api = process.env.API_URL ? new URL(process.env.API_URL) : null;

const server = createServer((request, response) => {
  for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
  const address = (request.url ?? '/').split('?')[0];
  if (api && address.startsWith(API)) {
    passOn(api, request, response);
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = address === '/health' ? { body: Buffer.from('ok'), zipped: null, type: 'text/plain', cache: 'no-store' } : files.get(address);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  const isZipped = file.zipped && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
  const body = isZipped ? file.zipped : file.body;
  response.writeHead(200, {
    'Content-Type': file.type,
    'Content-Length': body.length,
    'Cache-Control': file.cache,
    ...(file.zipped ? { Vary: 'Accept-Encoding' } : {}),
    ...(isZipped ? { 'Content-Encoding': 'gzip' } : {})
  });
  response.end(request.method === 'HEAD' ? undefined : body);
});

const port = Number(process.env.PORT ?? 8080);
server.on('error', error => {
  const isTaken = error.code === 'EADDRINUSE';
  console.error(isTaken ? `Port ${port} is in use. Set another one in the variable PORT and start again.` : error);
  process.exit(1);
});
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`MoveRush on port ${port}, ${files.size} files`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
