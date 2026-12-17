import { describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { readPortableBackup } from './readBackup';

const backup = JSON.stringify({ app: 'daze', version: 1, settings: { autoplay: { type: 'bool', value: 'false' } } });
describe('portable backup files', () => {
  it('reads compatible JSON and gzip backups', async () => {
    const expected = { autoplay: { type: 'bool', value: 'false' } };
    expect(await readPortableBackup(new Blob([backup]))).toEqual(expected);
    expect(await readPortableBackup(new Blob([Uint8Array.from(gzipSync(backup))]))).toEqual(expected);
  });
  it('rejects damaged, unrelated and empty backups before applying settings', async () => {
    await expect(readPortableBackup(new Blob([Uint8Array.of(0x1f, 0x8b, 0)]))).rejects.toThrow('damaged');
    await expect(readPortableBackup(new Blob([JSON.stringify({ app: 'other', settings: {} })]))).rejects.toThrow('unsupported app');
    await expect(readPortableBackup(new Blob([JSON.stringify({ app: 'ciel', settings: {} })]))).rejects.toThrow('no settings');
    await expect(readPortableBackup({ size: 100 * 1024 * 1024 + 1 } as Blob)).rejects.toThrow('too large');
  });
});
