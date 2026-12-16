import { describe, expect, it } from 'vitest';
import { AuthVerifier, authHeader, canonical, newPair, sharedKey } from './crypto';

describe('Android Link v2 wire protocol', () => {
  it('derives the same P-256 key from either side using the Android SPKI format', () => {
    const a = newPair(); const b = newPair();
    a.ecdh.setPrivateKey(Buffer.from('01', 'hex'));
    b.ecdh.setPrivateKey(Buffer.from('02', 'hex'));
    const spki = Buffer.from('3059301306072a8648ce3d020106082a8648ce3d030107034200', 'hex');
    a.pub = Buffer.concat([spki, a.ecdh.getPublicKey()]).toString('base64');
    b.pub = Buffer.concat([spki, b.ecdh.getPublicKey()]).toString('base64');
    const expected = 'a78d9869e7caee34e6350edfbb28605ccd9e4a570762f00a882f4cb21d1e566b';
    expect(sharedKey(a, b.pub, ' 123456 ', ['beta', 'alpha'])).toBe(expected);
    expect(sharedKey(b, a.pub, '123456', ['alpha', 'beta'])).toBe(expected);
    expect(() => sharedKey(a, 'AA==', '123456', [])).toThrow();
  });

  it('signs the sorted decoded query and rejects tampering, expiry and replay', () => {
    const body = Buffer.from('{"action":"next"}');
    const target = '/control?z=2&d=peer&a=hello+world&e=1&s=2';
    const time = 1700000000000; const nonce = '00112233445566778899aabb';
    expect(canonical('post', '/control', new URL(target, 'http://link').searchParams, time, nonce, body)).toBe(
      'POST\n/control\na=hello world&z=2\n1700000000000\n00112233445566778899aabb\n282c6f52c450254aa3d4a831f1aa199bd994919d2bb8ec7d6f7e9f24930740dc');
    const header = authHeader('phone', 'abcdef123456', 'POST', target, body, time, nonce);
    expect(header).toBe('v2 phone 1700000000000 00112233445566778899aabb c110b041926dde65800fce6b79026beb1df869416ae58f436aa393dca89ab345');
    const verifier = new AuthVerifier(); const key = (id: string) => id === 'phone' ? 'abcdef123456' : undefined;
    expect(verifier.verify('POST', target, header, Buffer.from('{}'), key, time)).toBeNull();
    expect(verifier.verify('POST', target, header, body, key, time + 600001)).toBeNull();
    expect(verifier.verify('POST', target, header, body, key, time)).toBe('phone');
    expect(verifier.verify('POST', target, header, body, key, time)).toBeNull();
  });
});
