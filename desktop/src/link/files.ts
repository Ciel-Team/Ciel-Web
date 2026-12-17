import { createDecipheriv, createHash, randomUUID } from 'node:crypto';
import { closeSync, openSync, renameSync, unlinkSync, writeSync } from 'node:fs';
import { basename } from 'node:path';

export const MAX_SHARED_BYTES = 1024 * 1024 * 1024;
export const FILE_CHUNK_BYTES = 128 * 1024;
const TTL = 120_000;
const extensions = /\.(mp3|m4a|aac|flac|wav|ogg|opus|alac|aiff|aif)$/i;

export function safeFileName(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 180 || !extensions.test(value) ||
      /[<>:"/\\|?*\x00-\x1f]/.test(value) || value !== basename(value) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value) || value.startsWith('.')) return null;
  return value;
}

/** The wire format is IV (12 bytes), ciphertext, then the 16-byte GCM tag. */
export function decryptChunk(data: unknown, key: string): Buffer | null {
  if (typeof data !== 'string' || data.length > Math.ceil((FILE_CHUNK_BYTES + 28) / 3) * 4 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) return null;
  try {
    const bytes = Buffer.from(data, 'base64');
    if (bytes.length <= 28 || bytes.length > FILE_CHUNK_BYTES + 28) return null;
    const secret = createHash('sha256').update('ciel-link-file-v1:' + key).digest();
    const cipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(0, 12));
    cipher.setAuthTag(bytes.subarray(-16));
    return Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]);
  } catch { return null; }
}

interface Transfer { owner: string; file: string; temporary: string; fd: number; size: number; written: number; index: number; timer: ReturnType<typeof setTimeout> }

/** Receives only authenticated, direct LAN requests. The caller supplies the native save dialog. */
export class LocalFileReceiver {
  private transfers = new Map<string, Transfer>();
  constructor(private choose: (name: string) => Promise<string | null>, private received: (path: string) => void = () => {}) {}
  private discard(id: string) {
    const t = this.transfers.get(id);
    if (!t) return;
    this.transfers.delete(id);
    clearTimeout(t.timer);
    try { closeSync(t.fd); } catch { /* Already closed. */ }
    try { unlinkSync(t.temporary); } catch { /* Already removed. */ }
  }
  close() { for (const id of this.transfers.keys()) this.discard(id); }
  private timeout(id: string) {
    const timer = setTimeout(() => this.discard(id), TTL);
    timer.unref();
    return timer;
  }
  async handle(path: string, owner: string, key: string, body: Record<string, unknown>): Promise<unknown> {
    if (path === '/files/start') {
      const name = safeFileName(body.name);
      const size = body.size;
      if (!name || typeof size !== 'number' || !Number.isSafeInteger(size) || size < 1 || size > MAX_SHARED_BYTES ||
          this.transfers.size >= 4) throw new Error('Invalid file or transfer limit reached.');
      const file = await this.choose(name);
      if (!file) throw new Error('File sharing was declined.');
      const id = randomUUID();
      const temporary = file + '.' + id + '.partial';
      const fd = openSync(temporary, 'wx', 0o600);
      this.transfers.set(id, { owner, file, temporary, fd, size, written: 0, index: 0, timer: this.timeout(id) });
      return { id };
    }
    const id = typeof body.id === 'string' ? body.id : '';
    const t = this.transfers.get(id);
    if (!t || t.owner !== owner) throw new Error('Transfer unavailable.');
    try {
      if (path === '/files/chunk') {
        const chunk = decryptChunk(body.data, key);
        if (!chunk || body.index !== t.index || t.written + chunk.length > t.size) throw new Error('Invalid file chunk.');
        let offset = 0;
        while (offset < chunk.length) offset += writeSync(t.fd, chunk, offset, chunk.length - offset);
        t.written += chunk.length;
        t.index++;
        clearTimeout(t.timer);
        t.timer = this.timeout(id);
        return {};
      }
      if (path === '/files/finish' && t.written === t.size) {
        closeSync(t.fd);
        renameSync(t.temporary, t.file);
        clearTimeout(t.timer);
        this.transfers.delete(id);
        this.received(t.file);
        return {};
      }
      throw new Error('Incomplete transfer.');
    } catch (e) { this.discard(id); throw e; }
  }
}
