import { app, dialog, safeStorage } from 'electron';
import Bonjour from 'bonjour-service';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { isIPv4 } from 'node:net';
import { networkInterfaces, hostname } from 'node:os';
import { basename, join } from 'node:path';
import { AuthVerifier, authHeader, equal, newPair, sharedKey } from './crypto';
import { LinkRelay } from './relay';
import { LocalFileReceiver, safeFileName } from './files';
import { listAudio, registerAudio } from './localAudio';
import { SocketLinks } from './socket';

interface Device { id: string; name: string; kind: string; key: string; host: string | null; port: number; at: number }
interface Stored { id: string; devices: Device[]; sharing: boolean; fileSharing?: boolean; relay?: boolean; relaySecret?: string }
export interface Nearby { id: string; name: string; host: string; port: number; kind: string }
type RendererCall = (path: string, body: unknown) => Promise<unknown>;
const PAIR_PORT = 47802;
const REMOTE_PORT = 47801;
const allowed = new Set(['/hello', '/now', '/control', '/play', '/queue', '/next', '/library.json', '/library']);
const readRoutes = new Set(['/hello', '/now', '/library.json']);

export function privateAddress(host: string): boolean {
  if (!isIPv4(host)) return false;
  const [a, b] = host.split('.').map(Number);
  return a === 10 || a === 192 && b === 168 || a === 172 && b! >= 16 && b! <= 31 || a === 127;
}
function localHost(): string | null {
  return Object.values(networkInterfaces()).flat().find((i) => i && !i.internal && i.family === 'IPv4' && privateAddress(i.address))?.address ?? null;
}
function validPort(port: unknown): port is number { return typeof port === 'number' && Number.isInteger(port) && port > 0 && port <= 65535; }
function localPeer(req: IncomingMessage): boolean {
  return privateAddress(req.socket.remoteAddress?.replace(/^::ffff:/, '') ?? '');
}
function json(res: ServerResponse, status: number, body: unknown) {
  if (res.destroyed) return;
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function bodyOf(req: IncomingMessage, max: number): Promise<Buffer> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk as Uint8Array);
    size += bytes.length;
    if (size > max) throw new Error('Request too large');
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}
function listen(server: Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const error = (e: NodeJS.ErrnoException) => {
      if (e.code === 'EADDRINUSE' && port !== 0) { void listen(server, 0).then(resolve, reject); return; }
      reject(e);
    };
    server.once('error', error);
    server.listen(port, '0.0.0.0', () => {
      server.removeListener('error', error);
      const address = server.address();
      if (!address || typeof address === 'string') reject(new Error('Could not open Link port'));
      else resolve(address.port);
    });
  });
}

/** Android Link v2. Pairing is available only while the user has opened it. */
export class LinkManager {
  private readonly files = new LocalFileReceiver(async (name) => {
    if (!this.stored.fileSharing) return null;
    const result = await dialog.showSaveDialog({ title: 'Receive audio from a paired device', defaultPath: name });
    return !result.canceled && this.stored.fileSharing && result.filePath && safeFileName(basename(result.filePath))
      ? result.filePath : null;
  }, registerAudio);
  private stored: Stored = { id: randomUUID(), devices: [], sharing: false };
  private readonly sockets = new SocketLinks(() => this.stored.id, () => this.stored.devices, privateAddress,
    (method, path, auth, body) => this.routeRemote(method, path, auth, body));
  private pairing: { code: string; port: number; host: string | null } | null = null;
  private pairServer: Server | null = null;
  private remoteServer: Server | null = null;
  private remotePort = REMOTE_PORT;
  private bonjour: InstanceType<typeof Bonjour> | null = null;
  private published: Bonjour.Service | null = null;
  private browser: Bonjour.Browser | null = null;
  private nearby = new Map<string, Nearby>();
  private verifier = new AuthVerifier();
  private readonly relay = new LinkRelay((method, target, auth, body) => this.routeRemote(method, target, auth, body));
  private expiry: ReturnType<typeof setTimeout> | null = null;
  private wrong = 0;
  private starting: Promise<void> | null = null;
  private readonly name = hostname().replace(/\.local$/i, '').slice(0, 60) || 'Ciel desktop';
  constructor(private readonly renderer: RendererCall) {}
  private file() { return join(app.getPath('userData'), 'ciel-link.bin'); }
  start() {
    if (safeStorage.isEncryptionAvailable() && existsSync(this.file())) {
      try {
        const data = JSON.parse(safeStorage.decryptString(readFileSync(this.file()))) as Stored;
        if (typeof data.id === 'string' && Array.isArray(data.devices)) this.stored = data;
      } catch { /* An unreadable keychain entry cannot authorize a device. */ }
    }
    if (this.stored.devices.length) void this.ensureRemote().catch(() => undefined);
    this.sockets.start();
    if (this.stored.relay && this.stored.relaySecret) this.relay.start(this.stored.id, this.stored.relaySecret);
  }
  private save() {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is unavailable on this computer.');
    mkdirSync(app.getPath('userData'), { recursive: true });
    const file = this.file();
    writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(this.stored)), { mode: 0o600 });
    renameSync(file + '.tmp', file);
  }
  snapshot() {
    return { id: this.stored.id, name: this.name, sharing: this.stored.sharing, fileSharing: this.stored.fileSharing ?? false, audio: listAudio(), relay: this.stored.relay ?? false, pairing: this.pairing,
      devices: this.stored.devices.map(({ key: _key, ...d }) => ({ ...d, connected: this.sockets.connected(d.id) })), nearby: [...this.nearby.values()] };
  }
  private saveDevice(device: Device) {
    if (!this.stored.devices.some((d) => d.id === device.id) && this.stored.devices.length >= 10) throw new Error('Device limit reached');
    const old = this.stored.devices;
    this.stored.devices = [...old.filter((d) => d.id !== device.id), device];
    try { this.save(); } catch (e) { this.stored.devices = old; throw e; }
    this.sockets.start();
  }
  setSharing(value: boolean) {
    const old = this.stored.sharing; this.stored.sharing = value;
    try { this.save(); } catch (e) { this.stored.sharing = old; throw e; }
    return this.snapshot();
  }
  setFileSharing(value: boolean) {
    const old = this.stored.fileSharing; this.stored.fileSharing = value;
    try { this.save(); } catch (e) { this.stored.fileSharing = old; throw e; }
    if (!value) this.files.close();
    return this.snapshot();
  }
  setRelay(value: boolean) {
    const old = { relay: this.stored.relay, relaySecret: this.stored.relaySecret };
    this.stored.relay = value;
    if (value && !this.stored.relaySecret) this.stored.relaySecret = randomUUID() + randomUUID();
    try { this.save(); } catch (e) { Object.assign(this.stored, old); throw e; }
    if (value) this.relay.start(this.stored.id, this.stored.relaySecret!);
    else this.relay.stop();
    return this.snapshot();
  }
  forget(id: string) {
    const old = this.stored.devices; this.stored.devices = old.filter((d) => d.id !== id);
    try { this.save(); } catch (e) { this.stored.devices = old; throw e; }
    if (!this.stored.devices.length) this.sockets.stop();
    else this.sockets.refresh();
    if (!this.stored.devices.length) { this.remoteServer?.close(); this.remoteServer = null; }
    return this.snapshot();
  }
  private discovery() {
    if (this.bonjour) return;
    try {
      this.bonjour = new Bonjour({}, () => undefined);
      this.browser = this.bonjour.find({ type: 'cieldev', protocol: 'tcp' });
      this.browser.on('up', (s: Bonjour.Service) => {
        const id = typeof s.txt?.id === 'string' ? s.txt.id : '';
        const host = s.addresses?.find(privateAddress);
        if (!id || id === this.stored.id || !host || !validPort(s.port)) return;
        this.nearby.set(id, { id, host, port: s.port, name: String(s.txt?.n ?? s.name), kind: String(s.txt?.k ?? 'phone') });
      });
      this.browser.on('down', (s: Bonjour.Service) => {
        const id = typeof s.txt?.id === 'string' ? s.txt.id : '';
        if (id) this.nearby.delete(id);
      });
    } catch { this.bonjour?.destroy(); this.bonjour = null; }
  }
  scan() { this.discovery(); return this.snapshot(); }
  stop() {
    this.sockets.stop();
    this.files.close();
    this.relay.stop();
    this.stopDiscovery();
    this.remoteServer?.close(); this.remoteServer = null;
  }
  stopDiscovery() {
    this.closePairing();
    this.browser?.stop(); this.browser = null;
    this.bonjour?.destroy(); this.bonjour = null;
    this.nearby.clear();
  }
  async openPairing() {
    if (this.pairing) return this.snapshot();
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is unavailable on this computer.');
    const server = createServer((req, res) => void this.servePair(req, res));
    const port = await listen(server, PAIR_PORT);
    this.pairServer = server;
    this.pairing = { code: String(randomInt(100000, 1000000)), port, host: localHost() };
    this.wrong = 0;
    this.discovery();
    try {
      this.published = this.bonjour?.publish({ name: this.name, type: 'cieldev', protocol: 'tcp', port,
        txt: { id: this.stored.id, n: this.name, k: 'desktop' } }) ?? null;
    } catch { /* Manual address pairing remains available. */ }
    this.expiry = setTimeout(() => this.closePairing(), 5 * 60_000);
    return this.snapshot();
  }
  closePairing() {
    if (this.expiry) clearTimeout(this.expiry);
    this.expiry = null;
    this.pairing = null;
    this.pairServer?.close(); this.pairServer = null;
    this.published?.stop(); this.published = null;
    return this.snapshot();
  }
  private async ensureRemote(): Promise<void> {
    if (this.remoteServer) return;
    if (this.starting) return this.starting;
    this.starting = (async () => {
      const server = createServer((req, res) => void this.serveRemote(req, res));
      this.remotePort = await listen(server, REMOTE_PORT);
      this.remoteServer = server;
    })().finally(() => { this.starting = null; });
    return this.starting;
  }
  private async servePair(req: IncomingMessage, res: ServerResponse) {
    try {
      if (!localPeer(req)) return json(res, 403, 'Local network only');
      if (!this.pairing) return json(res, 409, 'Not pairing');
      if (req.method === 'GET' && req.url === '/pair/hello') return json(res, 200, { id: this.stored.id, name: this.name, kind: 'desktop', protocol: 2 });
      if (req.method !== 'POST' || req.url !== '/pair') return json(res, 404, '');
      const data = JSON.parse((await bodyOf(req, 16384)).toString()) as Record<string, unknown>;
      const pairing = this.pairing;
      if (!pairing) return json(res, 409, 'Not pairing');
      if (typeof data.code !== 'string' || !equal(data.code.trim(), pairing.code)) {
        if (++this.wrong >= 5) this.closePairing();
        return json(res, 403, 'Wrong code');
      }
      if (typeof data.phoneId !== 'string' || !data.phoneId || data.phoneId.length > 100 ||
          typeof data.pub !== 'string' || !validPort(data.port)) return json(res, 400, '');
      const pair = newPair();
      const key = sharedKey(pair, data.pub, pairing.code, [this.stored.id, data.phoneId]);
      await this.ensureRemote();
      const host = req.socket.remoteAddress?.replace(/^::ffff:/, '') ?? '';
      this.saveDevice({ id: data.phoneId, name: typeof data.phoneName === 'string' ? data.phoneName.slice(0, 60) : 'Device',
        kind: typeof data.kind === 'string' ? data.kind.slice(0, 20) : 'phone', key,
        host: privateAddress(host) ? host : null, port: data.port, at: Date.now() });
      this.closePairing();
      return json(res, 200, { tvId: this.stored.id, tvName: this.name, kind: 'desktop', port: this.remotePort, pub: pair.pub });
    } catch { json(res, 400, 'Pairing failed'); }
  }
  async pair(host: string, port: number, code: string) {
    if (!privateAddress(host) || !validPort(port) || !/^\d{6}$/.test(code.trim())) throw new Error('Enter a local IPv4 address, port and six-digit code.');
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is unavailable on this computer.');
    const pair = newPair();
    await this.ensureRemote();
    try {
      const response = await fetch(`http://${host}:${port}/pair`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), phoneId: this.stored.id, phoneName: this.name, kind: 'desktop', port: this.remotePort, pub: pair.pub, protocol: 2 }),
        signal: AbortSignal.timeout(8000), redirect: 'error' });
      if (!response.ok) throw new Error(response.status === 403 ? 'The code did not match.' : `Pairing failed (HTTP ${response.status}).`);
      const reply = await response.json() as Record<string, unknown>;
      if (typeof reply.tvId !== 'string' || !reply.tvId || typeof reply.pub !== 'string' || !validPort(reply.port)) throw new Error('Invalid pairing response.');
      const key = sharedKey(pair, reply.pub, code, [this.stored.id, reply.tvId]);
      this.saveDevice({ id: reply.tvId, name: String(reply.tvName ?? 'Device').slice(0, 60), kind: String(reply.kind ?? 'phone').slice(0, 20),
        key, host, port: reply.port, at: Date.now() });
      return this.snapshot();
    } catch (error) {
      if (!this.stored.devices.length) { this.remoteServer?.close(); this.remoteServer = null; }
      throw error;
    }
  }
  private async routeRemote(method: string, target: string, auth: string | undefined, body: Buffer) {
    const reply = (code: number, value: unknown) => ({ code, text: JSON.stringify(value) ?? '{}' });
    const path = target.split('?')[0]!;
    if (!allowed.has(path)) return reply(404, '');
    if (method !== (readRoutes.has(path) ? 'GET' : 'POST')) return reply(405, '');
    const caller = this.verifier.verify(method, target, auth, body,
      (id) => this.stored.devices.find((d) => d.id === id)?.key);
    if (!caller) return reply(401, 'unknown');
    if (path === '/hello') return reply(200, { id: this.stored.id, name: this.name, kind: 'desktop', protocol: 2 });
    if ((path === '/library' || path === '/library.json') && !this.stored.sharing) return reply(403, 'library sharing is off');
    try {
      const data: unknown = body.length ? JSON.parse(body.toString()) : null;
      return reply(200, await this.renderer(path, data));
    } catch (e) { return reply(409, e instanceof Error ? e.message : 'Link request failed'); }
  }
  private async serveRemote(req: IncomingMessage, res: ServerResponse) {
    try {
      if (!localPeer(req)) return json(res, 403, 'Local network only');
      const target = req.url ?? '/';
      if (['/files/start', '/files/chunk', '/files/finish'].includes(target)) {
        if (req.method !== 'POST' || !this.stored.fileSharing) return json(res, 403, 'Local file sharing is off');
        const body = await bodyOf(req, 180_000);
        const owner = this.verifier.verify('POST', target, req.headers['x-ciel-auth'] as string | undefined, body,
          (id) => this.stored.devices.find((d) => d.id === id)?.key);
        const key = this.stored.devices.find((d) => d.id === owner)?.key;
        if (!owner || !key) return json(res, 401, 'Unknown device');
        try {
          const value = await this.files.handle(target, owner, key, JSON.parse(body.toString()) as Record<string, unknown>);
          return json(res, 200, value);
        } catch (e) { return json(res, 409, e instanceof Error ? e.message : 'Transfer failed'); }
      }
      const body = await bodyOf(req, 4_000_000);
      const reply = await this.routeRemote(req.method ?? '', req.url ?? '/', req.headers['x-ciel-auth'] as string | undefined, body);
      if (!res.destroyed) {
        res.writeHead(reply.code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(reply.text);
      }
    } catch { json(res, 400, 'Invalid request'); }
  }
  async call(id: string, method: string, path: string, data?: unknown): Promise<unknown> {
    const device = this.stored.devices.find((d) => d.id === id);
    if (!device || !allowed.has(path) || method !== (readRoutes.has(path) ? 'GET' : 'POST'))
      throw new Error('Device is unavailable.');
    const body = data === undefined ? Buffer.alloc(0) : Buffer.from(JSON.stringify(data));
    const auth = authHeader(this.stored.id, device.key, method, path, body);
    if (this.sockets.connected(id)) {
      const text = await this.sockets.request(id, method, path, auth, body);
      return JSON.parse(text) as unknown;
    }
    try {
      if (!device.host || !privateAddress(device.host) || !validPort(device.port)) throw new Error('No local address.');
      const response = await fetch('http://' + device.host + ':' + device.port + path, { method,
        headers: { 'x-ciel-auth': auth, 'content-type': 'application/json' },
        ...(body.length && { body: body.toString() }), signal: AbortSignal.timeout(7000), redirect: 'error' });
      if (!response.ok) throw new Error('Device returned HTTP ' + response.status + '.');
      return await response.json();
    } catch (error) {
      if (!this.stored.relay) throw error;
      return this.relay.call(id, method, path, auth, body);
    }
  }
}
