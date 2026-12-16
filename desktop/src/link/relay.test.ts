import { createServer } from 'node:http';
import { once } from 'node:events';
import { WebSocketServer } from 'ws';
import { describe, expect, it } from 'vitest';
import { LinkRelay } from './relay';

describe('Link relay', () => {
  it('forwards authenticated messages and calls over the relay protocol', async () => {
    const server = createServer((req, res) => {
      expect(req.url).toBe('/r/phone');
      expect(req.headers['x-ciel-auth']).toBe('signed');
      expect(req.headers['x-method']).toBe('GET');
      expect(req.headers['x-target']).toBe('/now');
      res.writeHead(200, { 'content-type': 'application/json' }).end('{"playing":true}');
    });
    const sockets = new WebSocketServer({ noServer: true });
    server.on('upgrade', (req, socket, head) => {
      expect(req.url).toBe('/ws?id=desktop');
      expect(req.headers['x-relay-secret']).toBe('secret');
      sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws, req));
    });
    const received = new Promise<unknown>((resolve) => sockets.once('connection', (ws) => {
      ws.once('message', (data) => resolve(JSON.parse(data.toString())));
      ws.send(JSON.stringify({ id: 'call', method: 'POST', target: '/control',
        headers: { 'x-ciel-auth': 'signed' }, body: Buffer.from('{"action":"next"}').toString('base64') }));
    }));
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No port');
    const relay = new LinkRelay(async (method, target, auth, body) => {
      expect([method, target, auth, body.toString()]).toEqual(['POST', '/control', 'signed', '{"action":"next"}']);
      return { code: 200, text: '{}' };
    }, 'http://127.0.0.1:' + address.port);
    try {
      relay.start('desktop', 'secret');
      expect(await received).toEqual({ id: 'call', code: 200, text: '{}' });
      expect(await relay.call('phone', 'GET', '/now', 'signed', Buffer.alloc(0))).toEqual({ playing: true });
    } finally {
      relay.stop();
      sockets.close();
      server.close();
    }
  });
});
