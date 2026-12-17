import { createDecipheriv } from 'node:crypto';

export interface SaavnSong { id: string; title: string; artists: string[]; album: string; artwork: string | null; durationSec: number | null }
export interface SaavnStream { url: string; kbps: number | null }
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown): string => typeof v === 'string' ? v : '';
const entities = (s: string) => s.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (m) => {
  const known: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' };
  if (known[m.toLowerCase()]) return known[m.toLowerCase()]!;
  const n = m[2]?.toLowerCase() === 'x' ? parseInt(m.slice(3, -1), 16) : Number(m.slice(2, -1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
});
export function parseSaavnSongs(value: unknown): SaavnSong[] {
  const rows = obj(value).results;
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, 25).flatMap((row: unknown) => {
    const r = obj(row), info = obj(r.more_info), map = obj(info.artistMap);
    const id = str(r.id), title = entities(str(r.title));
    if (!/^[a-zA-Z0-9]{1,32}$/.test(id) || !title) return [];
    const artists = Array.isArray(map.primary_artists) ? map.primary_artists.map((a: unknown) => entities(str(obj(a).name))).filter(Boolean) : [];
    const art = str(r.image).replace(/150x150|50x50/g, '500x500').replace(/^http:/i, 'https:');
    const duration = Number(info.duration);
    return [{ id, title, artists, album: entities(str(info.album)), artwork: /^https:\/\//i.test(art) ? art : null,
      durationSec: Number.isFinite(duration) && duration > 0 ? duration : null }];
  });
}
export function decodeSaavnUrl(encrypted: unknown, supports320: boolean): SaavnStream | null {
  if (typeof encrypted !== 'string' || encrypted.length > 4096) return null;
  try {
    // EDE with the same key three times is equivalent to the provider's DES ECB.
    const cipher = createDecipheriv('des-ede3', Buffer.from('38346591'.repeat(3)), null);
    const raw = Buffer.concat([cipher.update(Buffer.from(encrypted, 'base64')), cipher.final()]).toString('utf8').trim();
    const url = new URL(raw.replace(/^http:/i, 'https:'));
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/(^|\.)(saavncdn\.com|jiosaavn\.com)$/i.test(url.hostname)) return null;
    const rendition = /_(48|96|160|320)\.(mp4|aac|mp3)(?=[?#]|$)/i;
    const match = url.href.match(rendition);
    return { url: supports320 && match ? url.href.replace(rendition, `_320.${match[2]}`) : url.href,
      kbps: supports320 && match ? 320 : match ? Number(match[1]) : null };
  } catch { return null; }
}
async function request(params: Record<string, string>): Promise<unknown> {
  const url = new URL('https://www.jiosaavn.com/api.php');
  for (const [key, value] of Object.entries({ _format: 'json', _marker: '0', api_version: '4', ctx: 'android', ...params }))
    url.searchParams.set(key, value);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en-IN,en;q=0.9' } });
  if (!response.ok) throw new Error('JioSaavn returned HTTP ' + response.status);
  return await response.json();
}
export async function searchSaavn(query: unknown): Promise<SaavnSong[]> {
  if (typeof query !== 'string' || !query.trim() || query.length > 200) return [];
  return parseSaavnSongs(await request({ __call: 'search.getResults', q: query.trim(), p: '1', n: '20' }));
}
export async function streamSaavn(id: unknown): Promise<SaavnStream | null> {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9]{1,32}$/.test(id)) return null;
  const root = obj(await request({ __call: 'song.getDetails', pids: id }));
  const song = obj(Array.isArray(root.songs) ? root.songs[0] : root[id]);
  const info = obj(song.more_info);
  return decodeSaavnUrl(info.encrypted_media_url, String(info['320kbps']).toLowerCase() === 'true');
}
