import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, it } from 'vitest';
import { API, passOn } from '../proxy.mjs';

const servers: Server[] = [];
const listen = async (server: Server) => {
  servers.push(server);
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  return new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
};
const textOf = async (request: IncomingMessage) => {
  let text = '';
  for await (const part of request) text += String(part);
  return text;
};

afterEach(() => servers.splice(0).forEach(server => server.close()));

it('passes on what the game needs and nothing else', async () => {
  const heard: { url?: string; body: string; headers: IncomingMessage['headers'] }[] = [];
  const api = await listen(
    createServer((request, response) => {
      void textOf(request).then(body => {
        heard.push({ url: request.url!, body, headers: request.headers });
        response.writeHead(401, { 'Content-Type': 'application/json', 'Set-Cookie': 'a=b; HttpOnly', 'X-Secret': 'inside' }).end('{"error":{}}');
      });
    })
  );
  const page = await listen(createServer((request, response) => passOn(api, request, response)));
  const answer = await fetch(new URL(`${API}auth/login?x=1`, page), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Token-Store': 'cookie', 'X-Forwarded-For': '1.2.3.4' },
    body: '{"a":1}'
  });
  expect([answer.status, await answer.text()]).toEqual([401, '{"error":{}}']);
  expect(answer.headers.get('set-cookie')).toBe('a=b; HttpOnly');
  expect(answer.headers.get('x-secret')).toBeNull();
  expect(heard[0]).toMatchObject({ url: '/api/v1/auth/login?x=1', body: '{"a":1}', headers: { 'x-token-store': 'cookie' } });
  expect(heard[0]!.headers).not.toHaveProperty('x-forwarded-for');
});

it('gives up the call when the player has left', async () => {
  const left = new Promise<void>(done => {
    void listen(createServer(request => request.on('close', done))).then(async api => {
      const page = await listen(createServer((request, response) => passOn(api, request, response)));
      const gone = new AbortController();
      const answer = fetch(new URL(`${API}me`, page), { signal: gone.signal }).catch(() => undefined);
      setTimeout(() => gone.abort(), 200);
      await answer;
    });
  });
  await left;
}, 3000);

it('says so when the server is away or the method is not for the game', async () => {
  const gone = await listen(createServer());
  servers.pop()!.close();
  const page = await listen(createServer((request, response) => passOn(gone, request, response)));
  expect((await fetch(new URL(`${API}me`, page))).status).toBe(502);
  expect((await fetch(new URL(`${API}me`, page), { method: 'PUT' })).status).toBe(405);
});
