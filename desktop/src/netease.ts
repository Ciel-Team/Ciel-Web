import { createCipheriv, createHash, randomInt } from 'node:crypto';

/** Anonymous NetEase requests. Encoding follows NeteaseCloudMusicApiEnhanced (MIT). */
const MODULUS = BigInt('0x00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7');
const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function aes(text: string, key: string, iv: string | null, encoding: 'base64' | 'hex') {
  const cipher = createCipheriv(iv ? 'aes-128-cbc' : 'aes-128-ecb', key, iv);
  return Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]).toString(encoding);
}

function modPow(base: bigint, exp: bigint, mod: bigint) {
  let result = 1n;
  for (base %= mod; exp > 0n; exp >>= 1n, base = base * base % mod) {
    if (exp & 1n) result = result * base % mod;
  }
  return result;
}

export function weapi(json: string, key = Array.from({ length: 16 }, () => CHARS[randomInt(CHARS.length)]).join('')) {
  const once = aes(json, '0CoJUm6Qyw8W8jud', '0102030405060708', 'base64');
  const reversed = Buffer.from([...key].reverse().join('')).toString('hex');
  return {
    params: aes(once, key, '0102030405060708', 'base64'),
    encSecKey: modPow(BigInt(`0x${reversed}`), 65537n, MODULUS).toString(16).padStart(256, '0'),
  };
}

export function eapi(path: string, json: string) {
  const digest = createHash('md5').update(`nobody${path}use${json}md5forencrypt`).digest('hex');
  return { params: aes(`${path}-36cd479b6b5-${json}-36cd479b6b5-${digest}`, 'e82ckenh8dichen8', null, 'hex').toUpperCase() };
}

type ObjectValue = Record<string, unknown>;
const object = (v: unknown): ObjectValue => v && typeof v === 'object' && !Array.isArray(v) ? v as ObjectValue : {};
const string = (v: unknown) => typeof v === 'string' ? v : '';
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : 0;

export interface NeteaseSong { id: string; title: string; artists: string[]; album: string; artwork: string | null; durationSec: number | null }
export interface NeteaseStream { url: string; codec: string | null; kbps: number | null }

export function parseSongs(value: unknown): NeteaseSong[] {
  const songs = object(object(value).result).songs;
  if (!Array.isArray(songs)) return [];
  return songs.flatMap((item: unknown) => {
    const song = object(item), album = object(song.al ?? song.album), id = number(song.id), title = string(song.name);
    if (!Number.isSafeInteger(id) || id <= 0 || !title) return [];
    const artistRows = song.ar ?? song.artists;
    const artists = Array.isArray(artistRows) ? artistRows.map((a: unknown) => string(object(a).name)).filter(Boolean) : [];
    const art = string(album.picUrl).replace(/^http:\/\//i, 'https://');
    return [{ id: String(id), title, artists, album: string(album.name), artwork: /^https:\/\//i.test(art) ? art : null,
      durationSec: number(song.dt ?? song.duration) > 0 ? number(song.dt ?? song.duration) / 1000 : null }];
  });
}

/** Only NetEase CDN URLs can leave the provider boundary. */
export function parseStream(value: unknown): NeteaseStream | null {
  const data = object(value).data;
  const row = object(Array.isArray(data) ? data[0] : null);
  if (row.freeTrialInfo != null) return null;
  let url: URL;
  try { url = new URL(string(row.url).replace(/^http:\/\//i, 'https://')); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/(^|\.)(126\.net|163\.com|netease\.com)$/i.test(url.hostname)) return null;
  const type = string(row.type).toLowerCase();
  const codec = ['flac', 'mp3', 'aac', 'm4a', 'wav'].includes(type) ? type : null;
  return { url: url.href, codec, kbps: number(row.br) > 0 ? Math.round(number(row.br) / 1000) : null };
}

/** Requests are restricted to the provider endpoints chosen by the caller. */
export async function neteaseRequest(url: string, form: Record<string, string>, cookie = '') {
  const response = await fetch(url, {
    method: 'POST', body: new URLSearchParams(form), redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'User-Agent': UA, Referer: 'https://music.163.com/', ...(cookie && { Cookie: cookie }) },
  });
  if (!response.ok) throw new Error('NetEase returned HTTP ' + response.status);
  const result: unknown = await response.json();
  return { result, cookies: response.headers.getSetCookie?.() ?? [] };
}

async function post(url: string, form: Record<string, string>, cookie = ''): Promise<unknown> {
  const { result } = await neteaseRequest(url, form, cookie);
  const code = number(object(result).code);
  if (code !== 200) throw new Error('NetEase request failed (' + (code || 'unknown') + ')');
  return result;
}

export async function searchNetease(query: unknown): Promise<NeteaseSong[]> {
  if (typeof query !== 'string' || !query.trim() || query.length > 200) return [];
  const body = JSON.stringify({ s: query.trim(), type: 1, limit: 25, offset: 0, csrf_token: '' });
  // The anonymous search endpoint returns album IDs without cover URLs.
  const songs = parseSongs(await post('https://music.163.com/weapi/search/get', weapi(body)));
  if (!songs.length) return songs;
  try {
    const detail = JSON.stringify({ c: JSON.stringify(songs.map((s) => ({ id: Number(s.id) }))), csrf_token: '' });
    const response = object(await post('https://music.163.com/weapi/v3/song/detail', weapi(detail)));
    const details = parseSongs({ result: { songs: response.songs } });
    const byId = new Map(details.map((s) => [s.id, s]));
    return songs.map((s) => ({ ...s, artwork: byId.get(s.id)?.artwork ?? s.artwork }));
  } catch {
    // A failed cover lookup should not discard the search results.
    return songs;
  }
}

export async function streamNetease(id: unknown, cookie = ''): Promise<NeteaseStream | null> {
  if (typeof id !== 'string' || !/^[1-9]\d{0,15}$/.test(id)) return null;
  const path = '/api/song/enhance/player/url/v1';
  const body = JSON.stringify({ ids: `[${id}]`, level: 'standard', encodeType: 'flac',
    header: { os: 'pc', appver: '3.1.17.204416', requestId: String(Date.now()) } });
  return parseStream(await post('https://interface.music.163.com/eapi/song/enhance/player/url/v1', eapi(path, body), cookie));
}
