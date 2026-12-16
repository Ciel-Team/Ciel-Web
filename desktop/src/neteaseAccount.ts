import { app, safeStorage } from 'electron';
import { createReadStream, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, extname, join } from 'node:path';
import { neteaseRequest, parseSongs, streamNetease, weapi, type NeteaseSong } from './netease';

const KEPT = new Set(['MUSIC_U', '__csrf', 'NMTID', 'MUSIC_A_T', 'MUSIC_R_T']);
type Cookies = Record<string, string>;
export interface NeteaseProfile { nickname: string; vip: boolean }
export function rotateCookies(previous: Cookies, lines: string[]): Cookies {
  const next = { ...previous };
  for (const line of lines) {
    const [pair, ...attributes] = line.split(';').map((s) => s.trim());
    if (!pair) continue;
    const at = pair.indexOf('=');
    if (at < 1) continue;
    const key = pair.slice(0, at), value = pair.slice(at + 1);
    if (!KEPT.has(key)) continue;
    if (!value || attributes.some((a) => /^max-age=0$/i.test(a))) delete next[key];
    else next[key] = value;
  }
  return next;
}
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};

export class NeteaseAccount {
  private cookies: Cookies = {};
  private profile: NeteaseProfile | null = null;
  private attempt: { key: string; cookies: Cookies; expires: number } | null = null;
  private loaded = false;
  private file() { return join(app.getPath('userData'), 'netease-session.bin'); }
  private load() {
    if (this.loaded) return;
    this.loaded = true;
    if (!safeStorage.isEncryptionAvailable() || !existsSync(this.file())) return;
    try {
      const stored = JSON.parse(safeStorage.decryptString(readFileSync(this.file()))) as { cookies: Cookies; profile: NeteaseProfile };
      this.cookies = rotateCookies({}, Object.entries(stored.cookies).map(([k, v]) => k + '=' + v));
      if (this.cookies.MUSIC_U && typeof stored.profile?.nickname === 'string') this.profile = stored.profile;
    } catch { this.cookies = {}; this.profile = null; }
  }
  private header(cookies: Cookies = this.cookies) {
    return Object.entries({ ...cookies, os: 'pc', appver: '3.1.17.204416' }).map(([k, v]) => k + '=' + v).join('; ');
  }
  private save() {
    if (!this.secure()) throw new Error('Secure storage is unavailable.');
    if (!this.cookies.MUSIC_U) { rmSync(this.file(), { force: true }); return; }
    writeFileSync(this.file(), safeStorage.encryptString(JSON.stringify({ cookies: this.cookies, profile: this.profile })), { mode: 0o600 });
  }
  private secure() {
    return safeStorage.isEncryptionAvailable() &&
      (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
  }
  status() { this.load(); return { signedIn: !!this.cookies.MUSIC_U, profile: this.profile, available: this.secure() }; }
  private async request(path: string, data: Record<string, unknown>, cookies: Cookies) {
    return neteaseRequest('https://music.163.com/weapi' + path,
      weapi(JSON.stringify({ ...data, csrf_token: cookies.__csrf ?? '' })), this.header(cookies));
  }
  async start() {
    this.load();
    if (!this.secure()) throw new Error('Secure storage is unavailable.');
    const reply = await this.request('/login/qrcode/unikey', { type: 1 }, {});
    const result = obj(reply.result);
    if (result.code !== 200 || typeof result.unikey !== 'string' || !/^[\w-]{8,128}$/.test(result.unikey))
      throw new Error('Could not create a NetEase sign-in code.');
    this.attempt = { key: result.unikey, cookies: rotateCookies({}, reply.cookies), expires: Date.now() + 180_000 };
    return 'https://music.163.com/login?codekey=' + encodeURIComponent(result.unikey);
  }
  async poll(): Promise<'waiting' | 'scanned' | 'expired' | 'signed-in'> {
    const attempt = this.attempt;
    if (!attempt || attempt.expires < Date.now()) { this.attempt = null; return 'expired'; }
    const reply = await this.request('/login/qrcode/client/login', { key: attempt.key, type: 1 }, attempt.cookies);
    if (this.attempt !== attempt) return 'expired';
    attempt.cookies = rotateCookies(attempt.cookies, reply.cookies);
    const code = obj(reply.result).code;
    if (code === 801) return 'waiting';
    if (code === 802) return 'scanned';
    if (code === 800) { this.attempt = null; return 'expired'; }
    if (code !== 803 || !attempt.cookies.MUSIC_U) throw new Error('NetEase sign-in could not be completed.');
    const profileReply = await this.request('/w/nuser/account/get', {}, attempt.cookies);
    if (this.attempt !== attempt) return 'expired';
    attempt.cookies = rotateCookies(attempt.cookies, profileReply.cookies);
    const profile = obj(obj(profileReply.result).profile);
    if (!profile.userId || typeof profile.nickname !== 'string') throw new Error('Could not verify the NetEase account.');
    this.cookies = attempt.cookies;
    this.profile = { nickname: profile.nickname.slice(0, 100), vip: Number(profile.vipType) > 0 };
    this.save();
    this.attempt = null;
    return 'signed-in';
  }
  cancel() { this.attempt = null; }
  async signOut() {
    this.load();
    if (this.cookies.MUSIC_U) await this.request('/logout', {}, this.cookies).catch(() => undefined);
    this.cookies = {}; this.profile = null; this.attempt = null;
    this.save();
  }
  async daily(): Promise<NeteaseSong[]> {
    this.load();
    if (!this.cookies.MUSIC_U) return [];
    const reply = await this.request('/v3/discovery/recommend/songs', {}, this.cookies);
    this.cookies = rotateCookies(this.cookies, reply.cookies);
    this.save();
    const result = obj(reply.result);
    if (result.code !== 200) throw new Error('NetEase recommendations are unavailable.');
    return parseSongs({ result: { songs: obj(result.data).dailySongs } });
  }
  async stream(id: unknown) {
    this.load();
    return streamNetease(id, this.header());
  }
  /** Upload a file explicitly selected in the native file picker to this account's cloud drive. */
  async upload(file: string) {
    this.load();
    if (!this.cookies.MUSIC_U) throw new Error('Sign in to NetEase first.');
    const info = await stat(file);
    const name = basename(file), ext = extname(file).slice(1).toLowerCase();
    if (!info.isFile() || info.size < 1 || info.size > 1024 ** 3 ||
        !['mp3', 'flac', 'm4a', 'aac', 'wav', 'ogg', 'alac'].includes(ext))
      throw new Error('Choose a supported audio file smaller than 1 GB.');
    const hash = createHash('md5');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    const md5 = hash.digest('hex');
    const request = async (path: string, data: Record<string, unknown>) => {
      const reply = await this.request(path, data, this.cookies);
      this.cookies = rotateCookies(this.cookies, reply.cookies); this.save();
      const result = obj(reply.result);
      if (result.code !== 200) throw new Error('NetEase upload request failed.');
      return result;
    };
    const check = await request('/cloud/upload/check', { bitrate: '999000', ext: '', length: info.size, md5, songId: '0', version: 1 });
    const bucket = 'jd-musicrep-privatecloud-audio-public';
    const allocate = async (bucketName: string) => obj((await request('/nos/token/alloc', {
      bucket: bucketName, ext, filename: name.slice(0, -(ext.length + 1)).replace(/\s/g, '').replace(/\./g, '_'),
      local: false, nos_product: 3, type: 'audio', md5,
    })).result);
    const resource = await allocate('');
    if (typeof resource.resourceId !== 'string') throw new Error('NetEase could not allocate the upload.');
    if (String(check.needUpload) === 'true') {
      const token = await allocate(bucket);
      const hosts = await fetch('https://wanproxy.127.net/lbs?version=1.0&bucketname=' + bucket,
        { redirect: 'error', signal: AbortSignal.timeout(15000) }).then((r) => r.json()) as { upload?: unknown[] };
      const host = hosts.upload?.flatMap((value) => {
        try {
          const url = new URL(String(value));
          return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && !url.port && url.hostname.endsWith('.127.net') ? [url.hostname] : [];
        } catch { return []; }
      })[0];
      if (!host || typeof token.token !== 'string' || typeof token.objectKey !== 'string' ||
          !/^[\w./-]+$/.test(token.objectKey) || token.objectKey.includes('..'))
        throw new Error('NetEase returned an invalid upload destination.');
      const url = 'https://' + host + '/' + bucket + '/' + token.objectKey + '?offset=0&complete=true&version=1.0';
      const response = await fetch(url, { method: 'POST', redirect: 'error',
        headers: { 'x-nos-token': token.token, 'Content-MD5': md5, 'Content-Type': 'application/octet-stream',
          'Content-Length': String(info.size) },
        body: createReadStream(file) as unknown as BodyInit, duplex: 'half',
        signal: AbortSignal.timeout(600000) } as RequestInit & { duplex: 'half' });
      if (!response.ok) throw new Error('NetEase file upload failed.');
    }
    const title = name.slice(0, -(ext.length + 1));
    const result = await request('/upload/cloud/info/v2', { md5, songid: String(check.songId ?? '0'), filename: name,
      song: title, album: '', artist: '', bitrate: '999000', resourceId: resource.resourceId });
    if (result.songId == null) throw new Error('NetEase did not confirm the upload.');
    await request('/cloud/pub/v2', { songid: String(result.songId) });
  }
  async scrobble(id: unknown, seconds: unknown) {
    this.load();
    if (!this.cookies.MUSIC_U || typeof id !== 'string' || !/^[1-9]\d{0,15}$/.test(id) ||
        typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 30 || seconds > 86400) return;
    const logs = JSON.stringify([{ action: 'play', json: { download: 0, end: 'playend', id: Number(id),
      sourceId: '0', time: Math.floor(seconds), type: 'song', wifi: 0, source: 'list' } }]);
    const reply = await this.request('/feedback/weblog', { logs }, this.cookies);
    this.cookies = rotateCookies(this.cookies, reply.cookies); this.save();
  }
}
