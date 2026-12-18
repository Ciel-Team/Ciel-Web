import { net } from 'electron';
import { createDecipheriv } from 'node:crypto';
import type { JioSaavnTrack } from '@ciel/shared/bridge';

type Raw = Record<string, any>;
const object = (v: unknown): Raw => v && typeof v === 'object' && !Array.isArray(v) ? v as Raw : {};
const string = (v: unknown): string => typeof v === 'string' || typeof v === 'number' ? String(v) : '';

/** The same catalogue response used by Ciel Android. */
export function mapSaavnTrack(raw: unknown): JioSaavnTrack | null {
  const r = object(raw), info = object(r.more_info), artists = object(info.artistMap).primary_artists;
  const id = string(r.id), title = string(r.title);
  if (!id || !title) return null;
  const duration = Number(info.duration);
  return { id, title, artist: Array.isArray(artists) ? artists.map(a => string(object(a).name)).filter(Boolean).join(', ') : '',
    album: string(info.album) || null, artwork: string(r.image).replace(/150x150|50x50/g, '500x500').replace(/^http:/, 'https:') || null,
    durationSec: Number.isFinite(duration) && duration > 0 ? duration : null,
    explicit: r.explicit_content === true || string(r.explicit_content) === '1' || string(r.explicit_content).toLowerCase() === 'true' };
}

export function decryptSaavnStream(encrypted: string, supports320: boolean): { url: string; kbps: number | null } {
  const key = Buffer.from('38346591');
  const cipher = createDecipheriv('des-ede3', Buffer.concat([key, key, key]), null);
  const url = Buffer.concat([cipher.update(Buffer.from(encrypted, 'base64')), cipher.final()]).toString('utf8').trim();
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Invalid JioSaavn stream');
  const rendition = /_(48|96|160|320)\.(mp4|aac|mp3)(?=[?#]|$)/i.exec(url);
  const kbps = rendition ? Number(rendition[1]) : null;
  if (!supports320 && kbps !== null && kbps <= 96) throw new Error('JioSaavn has no usable stream');
  return { url: rendition && supports320 ? url.replace(rendition[0], '_320.' + rendition[2]) : url,
    kbps: rendition && supports320 ? 320 : kbps };
}

async function call(parameters: Record<string, string>): Promise<Raw> {
  const url = new URL('https://www.jiosaavn.com/api.php');
  for (const [key, value] of Object.entries({ _format: 'json', _marker: '0', api_version: '4', ctx: 'android', ...parameters }))
    url.searchParams.set(key, value);
  const response = await net.fetch(url.toString(), { credentials: 'omit', signal: AbortSignal.timeout(15000),
    headers: { Accept: 'application/json', 'Accept-Language': 'en-IN,en;q=0.9',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36',
      Cookie: 'explicit_content=1' } });
  if (!response.ok) throw new Error('JioSaavn returned HTTP ' + response.status);
  return object(await response.json());
}

export async function searchSaavn(query: string): Promise<JioSaavnTrack[]> {
  if (!query.trim() || query.length > 300) return [];
  const result = await call({ __call: 'search.getResults', q: query, p: '1', n: '20' });
  if (!Array.isArray(result.results)) throw new Error('JioSaavn returned an invalid search response');
  return result.results.map(mapSaavnTrack).filter((track): track is JioSaavnTrack => !!track)
    .sort((a, b) => Number(b.explicit) - Number(a.explicit));
}

export async function streamSaavn(id: string): Promise<{ url: string; kbps: number | null }> {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) throw new Error('Invalid JioSaavn track');
  const result = await call({ __call: 'song.getDetails', pids: id });
  const song = object(Array.isArray(result.songs) ? result.songs[0] : result[id] ?? Object.values(result).find(v => v && typeof v === 'object'));
  const info = object(song.more_info);
  return decryptSaavnStream(string(info.encrypted_media_url), String(info['320kbps']).toLowerCase() === 'true');
}
