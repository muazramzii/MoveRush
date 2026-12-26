import type { IncomingMessage, ServerResponse } from 'node:http';

export const API: string;
export function passOn(server: URL, incoming: IncomingMessage, outgoing: ServerResponse): void;
