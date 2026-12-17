import Bonjour from 'bonjour-service';
import WebSocket, { type RawData } from 'ws';
import { randomBytes, randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { Channel, noncePattern, proof, transcript, validProof } from './channel';

interface Peer { id: string; key: string; kind: string; host: string | null }
type Route = (method: string, path: string, auth: string | undefined, body: Buffer) => Promise<{ code: number; text: string }>;
type Pending = { resolve: (value: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };
interface Connection { socket: WebSocket; channel?: Channel; pending: Map<string, Pending> }
const bytes = (raw: RawData) => Array.isArray(raw) ? Buffer.concat(raw) : Buffer.isBuffer(raw) ? raw : Buffer.from(raw);

/** Discover the phone's listener and reconnect paired devices on the local network. */
export class SocketLinks {
  private bonjour: InstanceType<typeof Bonjour> | null = null;
  private browser: Bonjour.Browser | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly discovered = new Map<string, { host: string; port: number }>();
  private readonly connections = new Map<string, Connection>();
  constructor(
    private readonly self: () => string,
    private readonly peers: () => Peer[],
    private readonly local: (host: string) => boolean,
    private readonly route: Route,
    private readonly port = 47803,
  ) {}
  start() {
    if (this.timer) { this.refresh(); return; }
    if (!this.peers().some((p) => p.kind !== 'desktop')) return;
    try {
      this.bonjour = new Bonjour({}, () => undefined);
      this.browser = this.bonjour.find({ type: 'cielconnect', protocol: 'tcp' });
      this.browser.on('up', (s: Bonjour.Service) => {
        const id = typeof s.txt?.id === 'string' ? s.txt.id : '';
        const host = s.addresses?.find(this.local);
        if (id && host && Number.isInteger(s.port) && s.port > 0 && s.port <= 65535) {
          this.discovered.set(id, { host, port: s.port });
          this.refresh();
        }
      });
      this.browser.on('down', (s: Bonjour.Service) => {
        if (typeof s.txt?.id === 'string') this.discovered.delete(s.txt.id);
      });
    } catch { this.bonjour?.destroy(); this.bonjour = null; }
    this.timer = setInterval(() => this.refresh(), 12_000);
    this.timer.unref();
    this.refresh();
  }
  connected(id: string) { return !!this.connections.get(id)?.channel; }
  refresh() {
    const peers = this.peers().filter((p) => p.kind !== 'desktop');
    for (const [id, c] of this.connections) {
      if (!peers.some((p) => p.id === id)) c.socket.close();
    }
    for (const peer of peers) {
      if (this.connections.has(peer.id)) continue;
      const found = this.discovered.get(peer.id);
      const hosts = new Set<string>();
      const candidates: { host: string; port: number }[] = [];
      const add = (host: string | null, port: number) => {
        if (host && this.local(host) && !hosts.has(host + ':' + port)) {
          hosts.add(host + ':' + port); candidates.push({ host, port });
        }
      };
      if (found) add(found.host, found.port);
      add(peer.host, this.port);
      // A phone acting as a hotspot commonly has the subnet's .1 address.
      for (const list of Object.values(networkInterfaces())) for (const i of list ?? []) {
        if (!i.internal && i.family === 'IPv4' && this.local(i.address))
          add(i.address.replace(/\d+$/, '1'), this.port);
      }
      this.connect(peer, candidates, 0);
    }
  }
  private connect(peer: Peer, candidates: { host: string; port: number }[], index: number) {
    const address = candidates[index];
    if (!address || this.connections.has(peer.id)) return;
    const socket = new WebSocket('ws://' + address.host + ':' + address.port + '/connect',
      { handshakeTimeout: 3500, maxPayload: 6_000_000 });
    const connection: Connection = { socket, pending: new Map() };
    this.connections.set(peer.id, connection);
    const cn = randomBytes(16).toString('hex');
    const timeout = setTimeout(() => socket.terminate(), 6000);
    timeout.unref();
    socket.on('open', () => socket.send(JSON.stringify({ t: 'hello', id: this.self(), nonce: cn })));
    socket.on('message', (raw, binary) => {
      try {
        if (!binary && !connection.channel) {
          const msg = JSON.parse(bytes(raw).toString()) as Record<string, unknown>;
          if (msg.t !== 'hello' || msg.id !== peer.id || typeof msg.nonce !== 'string' || !noncePattern.test(msg.nonce)) throw new Error();
          const script = transcript(this.self(), peer.id, cn, msg.nonce);
          if (!validProof(msg.proof, proof(peer.key, 'server', script))) throw new Error();
          socket.send(JSON.stringify({ t: 'ready', proof: proof(peer.key, 'client', script) }));
          connection.channel = new Channel(peer.key, script, true);
          clearTimeout(timeout);
          return;
        }
        if (!binary || !connection.channel) throw new Error();
        const plain = connection.channel.open(bytes(raw));
        if (!plain) throw new Error();
        const msg = JSON.parse(plain.toString()) as Record<string, unknown>;
        if (typeof msg.id !== 'string' || msg.id.length > 100) throw new Error();
        if (msg.t === 'res') {
          const p = connection.pending.get(msg.id);
          if (!p) return;
          connection.pending.delete(msg.id); clearTimeout(p.timer);
          if (typeof msg.status === 'number' && msg.status >= 200 && msg.status < 300) p.resolve(String(msg.text ?? '{}'));
          else p.reject(new Error(String(msg.text ?? 'Device request failed').slice(0, 200)));
        } else if (msg.t === 'req' && typeof msg.method === 'string' && typeof msg.path === 'string' &&
          typeof msg.auth === 'string' && typeof msg.body === 'string') {
          const id = msg.id;
          const body = Buffer.from(msg.body, 'base64');
          if (body.length > 4_000_000) throw new Error();
          void this.route(msg.method, msg.path, msg.auth, body).then(
            (reply) => this.send(connection, { t: 'res', id, status: reply.code, text: reply.text }),
            () => this.send(connection, { t: 'res', id, status: 500, text: 'Request failed' }),
          );
        } else throw new Error();
      } catch { socket.close(1008, 'Invalid connection'); }
    });
    socket.on('error', () => undefined);
    socket.on('close', () => {
      clearTimeout(timeout);
      for (const p of connection.pending.values()) { clearTimeout(p.timer); p.reject(new Error('Device disconnected.')); }
      connection.pending.clear();
      if (this.connections.get(peer.id) === connection) this.connections.delete(peer.id);
      if (!connection.channel && this.timer && this.peers().some((p) => p.id === peer.id))
        this.connect(peer, candidates, index + 1);
    });
  }
  private send(c: Connection, message: unknown) {
    if (!c.channel || c.socket.readyState !== WebSocket.OPEN) return;
    try { c.socket.send(c.channel.seal(Buffer.from(JSON.stringify(message)))); } catch { c.socket.close(); }
  }
  request(id: string, method: string, path: string, auth: string, body: Buffer): Promise<string> {
    const c = this.connections.get(id);
    if (!c?.channel || c.socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Device disconnected.'));
    return new Promise((resolve, reject) => {
      const requestId = randomUUID();
      const timer = setTimeout(() => {
        c.pending.delete(requestId); reject(new Error('Device did not respond.'));
      }, 35_000);
      c.pending.set(requestId, { resolve, reject, timer });
      this.send(c, { t: 'req', id: requestId, method, path, auth, body: body.toString('base64') });
    });
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.browser?.stop(); this.browser = null;
    this.bonjour?.destroy(); this.bonjour = null;
    this.discovered.clear();
    for (const c of this.connections.values()) c.socket.terminate();
    this.connections.clear();
  }
}
