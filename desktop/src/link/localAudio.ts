import { app, protocol, safeStorage } from 'electron';
import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { Readable } from 'node:stream';

export const LOCAL_SCHEME = 'ciel-local';
export const localAudioScheme = { scheme: LOCAL_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } };
interface Entry { id: string; path: string; name: string }
let entries: Entry[] | null = null;
const file = () => join(app.getPath('userData'), 'shared-audio.bin');
function load(): Entry[] {
  if (entries) return entries;
  entries = [];
  try {
    if (safeStorage.isEncryptionAvailable() && existsSync(file())) {
      const saved: unknown = JSON.parse(safeStorage.decryptString(readFileSync(file())));
      if (Array.isArray(saved)) entries = saved.filter((e): e is Entry =>
        !!e && typeof e.id === 'string' && typeof e.path === 'string' && typeof e.name === 'string').slice(0, 500);
    }
  } catch { /* An unreadable index cannot grant file access. */ }
  return entries;
}
function save() {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is unavailable.');
  writeFileSync(file() + '.tmp', safeStorage.encryptString(JSON.stringify(load())), { mode: 0o600 });
  renameSync(file() + '.tmp', file());
}
export function registerAudio(path: string) {
  if (!/^\.(mp3|m4a|aac|flac|wav|ogg|opus|alac|aiff|aif)$/i.test(extname(path)) || !statSync(path).isFile())
    throw new Error('Choose a supported audio file.');
  const all = load();
  const item = { id: randomUUID(), path, name: basename(path) };
  const old = [...all];
  entries = [item, ...all.filter((e) => e.path !== path)].slice(0, 500);
  try { save(); } catch { entries = old; }
}
export function listAudio() {
  return load().filter((e) => { try { return statSync(e.path).isFile(); } catch { return false; } })
    .map(({ id, name }) => ({ id, name }));
}
export function forgetAudio(id: string) {
  const old = load();
  entries = old.filter((e) => e.id !== id);
  try { save(); } catch (e) { entries = old; throw e; }
  return listAudio();
}
export function serveLocalAudio(pageOrigin: string) {
  protocol.handle(LOCAL_SCHEME, (req) => {
    const origin = req.headers.get('origin');
    if (origin && origin !== pageOrigin) return new Response(null, { status: 403 });
    const url = new URL(req.url);
    const id = url.pathname.slice(1);
    const item = url.hostname === 'audio' && /^[\da-f-]{36}$/i.test(id) ? load().find((e) => e.id === id) : null;
    if (!item || !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return new Response(null, { status: 404 });
    const cors = { 'Access-Control-Allow-Origin': pageOrigin, 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const size = statSync(item.path).size;
      const range = req.headers.get('range');
      const match = range?.match(/^bytes=(\d+)-(\d*)$/);
      const start = match ? Number(match[1]) : 0;
      const end = match?.[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
      if (size < 1 || (range && !match) || start > end || start >= size)
        return new Response(null, { status: 416, headers: { ...cors, 'Content-Range': `bytes */${size}` } });
      const types: Record<string, string> = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
        '.flac': 'audio/flac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.alac': 'audio/mp4',
        '.aif': 'audio/aiff', '.aiff': 'audio/aiff' };
      const headers = { ...cors, 'Content-Type': types[extname(item.path).toLowerCase()] ?? 'application/octet-stream',
        'Accept-Ranges': 'bytes', 'Content-Length': String(end - start + 1),
        ...(range && { 'Content-Range': `bytes ${start}-${end}/${size}` }) };
      const body = req.method === 'HEAD' ? null : Readable.toWeb(createReadStream(item.path, { start, end }));
      return new Response(body as ReadableStream<Uint8Array> | null, { status: range ? 206 : 200, headers });
    } catch { return new Response(null, { status: 404, headers: cors }); }
  });
}
