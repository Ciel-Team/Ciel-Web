import { createECDH, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const SPKI = Buffer.from('3059301306072a8648ce3d020106082a8648ce3d030107034200', 'hex');
export function newPair() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { ecdh, pub: Buffer.concat([SPKI, ecdh.getPublicKey()]).toString('base64') };
}
export function sharedKey(pair: ReturnType<typeof newPair>, other: string, code: string, ids: string[]): string {
  const der = Buffer.from(other.trim(), 'base64');
  const point = der.subarray(der.length - 65);
  if (point.length !== 65 || point[0] !== 4) throw new Error('Invalid pairing key');
  const secret = pair.ecdh.computeSecret(point);
  return createHash('sha256').update('ciel-link-v2').update(secret).update(code.trim()).update(ids.slice().sort().join('')).digest('hex');
}
export function canonical(method: string, path: string, query: URLSearchParams, time: number, nonce: string, body: Buffer): string {
  const fields = Object.fromEntries(query);
  for (const k of ['d', 'e', 's']) delete fields[k];
  const sorted = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('&');
  return [method.toUpperCase(), path, sorted, String(time), nonce, createHash('sha256').update(body).digest('hex')].join('\n');
}
const mac = (key: string, value: string) => createHmac('sha256', key).update(value).digest('hex');
export function authHeader(id: string, key: string, method: string, target: string, body: Buffer, time = Date.now(), nonce = randomBytes(12).toString('hex')): string {
  const url = new URL(target, 'http://link');
  const signature = mac(key, canonical(method, decodeURIComponent(url.pathname), url.searchParams, time, nonce, body));
  return `v2 ${id} ${time} ${nonce} ${signature}`;
}
export function equal(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export class AuthVerifier {
  private seen = new Set<string>();
  verify(method: string, target: string, header: string | undefined, body: Buffer, keyOf: (id: string) => string | undefined, now = Date.now()): string | null {
    const parts = header?.split(' ');
    if (!parts || parts.length !== 5 || parts[0] !== 'v2') return null;
    const [, id, rawTime, nonce, signature] = parts;
    if (!id || !rawTime || !nonce || !signature || !/^\d+$/.test(rawTime) || Math.abs(now - Number(rawTime)) > 600_000) return null;
    const key = keyOf(id);
    if (!key) return null;
    try {
      const url = new URL(target, 'http://link');
      const expected = mac(key, canonical(method, decodeURIComponent(url.pathname), url.searchParams, Number(rawTime), nonce, body));
      const replay = `${id}:${nonce}`;
      if (!equal(expected, signature) || this.seen.has(replay)) return null;
      this.seen.add(replay);
      if (this.seen.size > 2048) this.seen.delete(this.seen.values().next().value!);
      return id;
    } catch { return null; }
  }
}
