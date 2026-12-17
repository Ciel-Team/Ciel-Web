import { describe, expect, it } from 'vitest';
import { decryptChunk, safeFileName, MAX_SHARED_BYTES, LocalFileReceiver } from './files';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('local file sharing', () => {
  it('rejects unsafe names and unsupported files', () => {
    expect(safeFileName('../../song.mp3')).toBeNull();
    expect(safeFileName('C:\\song.mp3')).toBeNull();
    expect(safeFileName('script.exe')).toBeNull();
    expect(safeFileName('Song.mp3')).toBe('Song.mp3');
    expect(MAX_SHARED_BYTES).toBeGreaterThan(0);
  });
  it('authenticates each encrypted chunk with the paired key', () => {
    const key = 'pair-key';
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', createHash('sha256').update('ciel-link-file-v1:' + key).digest(), iv);
    const encrypted = Buffer.concat([cipher.update('audio'), cipher.final(), cipher.getAuthTag()]);
    const data = Buffer.concat([iv, encrypted]).toString('base64');
    expect(decryptChunk(data, key)?.toString()).toBe('audio');
    expect(decryptChunk(data, 'wrong')).toBeNull();
  });
  it('writes only complete, ordered transfers from the paired owner', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ciel-file-test-'));
    const path = join(dir, 'song.mp3');
    const receiver = new LocalFileReceiver(async () => path);
    const key = 'pair-key';
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', createHash('sha256').update('ciel-link-file-v1:' + key).digest(), iv);
    const data = Buffer.concat([iv, cipher.update('audio'), cipher.final(), cipher.getAuthTag()]).toString('base64');
    try {
      const { id } = await receiver.handle('/files/start', 'phone', key, { name: 'song.mp3', size: 5 }) as { id: string };
      await expect(receiver.handle('/files/chunk', 'other', key, { id, index: 0, data })).rejects.toThrow();
      await receiver.handle('/files/chunk', 'phone', key, { id, index: 0, data });
      await receiver.handle('/files/finish', 'phone', key, { id });
      expect(readFileSync(path, 'utf8')).toBe('audio');
    } finally {
      receiver.close();
      try { unlinkSync(path); } catch { /* No completed file. */ }
      rmdirSync(dir);
    }
  });
});
