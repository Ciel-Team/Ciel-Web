import WebSocket from 'ws';

const BASE = 'https://link.ciel.party';
type Reply = { code: number; text: string };
type Handler = (method: string, target: string, auth: string | undefined, body: Buffer) => Promise<Reply>;

/** The Android Link relay forwards authenticated requests to an opted-in device. */
export class LinkRelay {
  private socket: WebSocket | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private enabled = false;
  constructor(private readonly handle: Handler, private readonly base = BASE) {}

  start(id: string, secret: string) {
    this.stop();
    this.enabled = true;
    const connect = () => {
      if (!this.enabled) return;
      const url = new URL('/ws', this.base);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.searchParams.set('id', id);
      const ws = new WebSocket(url, { headers: { 'x-relay-secret': secret }, maxPayload: 6_000_000 });
      this.socket = ws;
      ws.on('message', (raw) => {
        void (async () => {
          let message: Record<string, unknown>;
          try { message = JSON.parse(raw.toString()) as Record<string, unknown>; } catch { return; }
          if (!message || typeof message.id !== 'string' || message.id.length > 200 ||
              typeof message.method !== 'string' || typeof message.target !== 'string' ||
              (message.body !== undefined && typeof message.body !== 'string')) return;
          const headers = message.headers as Record<string, unknown> | undefined;
          const auth = typeof headers?.['x-ciel-auth'] === 'string' ? headers['x-ciel-auth'] : undefined;
          const body = Buffer.from(typeof message.body === 'string' ? message.body : '', 'base64');
          if (body.length > 4_000_000) return;
          const reply = await this.handle(message.method, message.target, auth, body)
            .catch(() => ({ code: 500, text: 'error' }));
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ id: message.id, ...reply }));
        })().catch(() => undefined);
      });
      ws.on('error', () => { /* close schedules the retry */ });
      ws.on('close', () => {
        if (this.socket !== ws) return;
        this.socket = null;
        if (this.enabled) {
          this.retry = setTimeout(connect, 30_000);
          this.retry.unref();
        }
      });
    };
    connect();
  }
  stop() {
    this.enabled = false;
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    const ws = this.socket;
    this.socket = null;
    if (ws) ws.terminate();
  }
  async call(id: string, method: string, path: string, auth: string, body: Buffer): Promise<unknown> {
    const response = await fetch(this.base + '/r/' + encodeURIComponent(id), {
      method: 'POST', headers: { 'x-ciel-auth': auth, 'x-method': method, 'x-target': path },
      ...(body.length && { body: body.toString() }), signal: AbortSignal.timeout(20_000), redirect: 'error',
    });
    if (!response.ok) throw new Error('Relay returned HTTP ' + response.status + '.');
    return response.json();
  }
}
