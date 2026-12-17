import { once } from 'node:events';
import { WebSocketServer } from 'ws';
import { describe, expect, it, vi } from 'vitest';
import { Channel, proof, transcript } from './channel';
import { SocketLinks } from './socket';

vi.mock('bonjour-service', () => ({ default: class {
  find() { return { on() {}, stop() {} }; }
  destroy() {}
} }));

describe('local Connect session', () => {
  it('authenticates a phone and exchanges encrypted requests in both directions', async () => {
    const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No local port');
    let inbound = '';
    server.on('connection', (socket) => {
      let channel: Channel | undefined;
      let script = '';
      socket.on('message', (data, binary) => {
        if (!binary) {
          const msg = JSON.parse(data.toString()) as { t: string; id: string; nonce: string; proof: string };
          if (msg.t === 'hello') {
            const nonce = 'b'.repeat(32);
            script = transcript(msg.id, 'phone', msg.nonce, nonce);
            socket.send(JSON.stringify({ t: 'hello', id: 'phone', nonce, proof: proof('key', 'server', script) }));
          } else {
            expect(msg.proof).toBe(proof('key', 'client', script));
            channel = new Channel('key', script, false);
            socket.send(channel.seal(Buffer.from(JSON.stringify({ t: 'req', id: 'phone-request',
              method: 'GET', path: '/now', auth: 'test', body: '' }))));
          }
          return;
        }
        const plain = channel?.open(Buffer.from(data as Buffer));
        if (!plain || !channel) throw new Error('Invalid encrypted frame');
        const msg = JSON.parse(plain.toString()) as { t: string; id: string; text?: string };
        if (msg.t === 'res') inbound = msg.text ?? '';
        if (msg.t === 'req') socket.send(channel.seal(Buffer.from(JSON.stringify({
          t: 'res', id: msg.id, status: 200, text: '{"playing":true}',
        }))));
      });
    });
    const links = new SocketLinks(() => 'desktop', () => [{ id: 'phone', key: 'key', kind: 'phone', host: '127.0.0.1' }],
      (host) => host === '127.0.0.1', async () => ({ code: 200, text: '{"desktop":true}' }), address.port);
    try {
      links.start();
      for (let i = 0; i < 100 && (!links.connected('phone') || !inbound); i++) await new Promise((r) => setTimeout(r, 20));
      expect(links.connected('phone')).toBe(true);
      expect(inbound).toBe('{"desktop":true}');
      expect(await links.request('phone', 'GET', '/now', 'test', Buffer.alloc(0))).toBe('{"playing":true}');
    } finally { links.stop(); server.close(); }
  });
});
