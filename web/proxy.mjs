// Passes the calls of the game on to its server, so that page and server share one address. The browser
// then treats the sign-in cookie as the game's own, and the server needs to allow no other origin.
import { request } from 'node:http';

export const API = '/api/v1/';

const METHODS = ['GET', 'POST', 'PATCH', 'DELETE'];
const ASKED = ['accept', 'authorization', 'content-length', 'content-type', 'cookie', 'x-token-store'];
const ANSWERED = ['content-length', 'content-type', 'retry-after', 'set-cookie', 'www-authenticate', 'x-request-id'];
const TIMEOUT = 15000;

const only = (names, headers) => Object.fromEntries(names.filter(name => headers[name] !== undefined).map(name => [name, headers[name]]));

/** The path is used as it is and never read as an address, so nobody can point it at another computer. */
export function passOn(server, incoming, outgoing) {
  if (!METHODS.includes(incoming.method)) {
    outgoing.writeHead(405, { Allow: METHODS.join(', ') }).end();
    return;
  }
  const { hostname, port } = server;
  const call = request(
    { hostname, port, path: incoming.url, method: incoming.method, headers: only(ASKED, incoming.headers), timeout: TIMEOUT },
    answer => {
      outgoing.writeHead(answer.statusCode, { ...only(ANSWERED, answer.headers), 'Cache-Control': 'no-store' });
      answer.pipe(outgoing);
      answer.on('error', () => outgoing.destroy());
    }
  );
  call.on('timeout', () => call.destroy(new Error('no answer')));
  call.on('error', () => {
    if (outgoing.headersSent || outgoing.destroyed) outgoing.destroy();
    // Not in the form of the server, so the game knows that nobody has decided anything.
    else outgoing.writeHead(502, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('The game server does not answer');
  });
  // Nobody waits for the answer any more.
  outgoing.on('close', () => outgoing.writableFinished || call.destroy());
  incoming.pipe(call);
}
