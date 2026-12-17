import { parseCielBackup } from '@ciel/shared/replay';

const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

/** Read a portable backup, bounding both the file and its decompressed contents. */
export async function readPortableBackup(file: Blob) {
  if (file.size > MAX_BACKUP_BYTES) throw new Error('That backup is too large.');
  const header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const gzip = header[0] === 0x1f && header[1] === 0x8b;
  if (gzip && typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read gzip backups.');
  const stream = gzip ? file.stream().pipeThrough(new DecompressionStream('gzip')) : file.stream();
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let json = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BACKUP_BYTES) throw new Error('That backup expands beyond 100 MB.');
      json += decoder.decode(value, { stream: true });
    }
    json += decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (error instanceof Error && error.message.includes('100 MB')) throw error;
    throw new Error('That backup is damaged or incomplete.');
  } finally {
    reader.releaseLock();
  }
  let value: unknown;
  try { value = JSON.parse(json); }
  catch { throw new Error('That file is not a JSON backup.'); }
  const parsed = parseCielBackup(value);
  if (!Object.keys(parsed.file.settings).length) throw new Error('This backup has no settings to import.');
  return parsed.file.settings;
}
