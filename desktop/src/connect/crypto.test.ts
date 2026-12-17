import { describe, expect, it } from 'vitest';
import { agree, Channel, generateKeyPair, pairingCode, pairingKey, sessionKeys, transcript } from './crypto';

/** Fixed vectors for the Ciel Connect protocol. */
const hex = (s: string) => Buffer.from(s, 'hex');

describe('Connect crypto', () => {
  it('matches the Ciel protocol vector', () => {
    const client = generateKeyPair(hex('11'.repeat(32)));
    const server = generateKeyPair(hex('22'.repeat(32)));
    const clientNonce = hex('000102030405060708090a0b0c0d0e0f');
    const serverNonce = hex('101112131415161718191a1b1c1d1e1f');
    expect(client.pub.toString('hex')).toBe(
      '040217e617f0b6443928278f96999e69a23a4f2c152bdf6d6cdf66e5b80282d4ed194a7debcb97712d2dda3ca85aa8765a56f45fc758599652f2897c65306e5794',
    );
    const shared = agree(client.ecdh, server.pub);
    expect(shared.equals(agree(server.ecdh, client.pub))).toBe(true);
    expect(shared.toString('hex')).toBe('ccfc261f58193c98ca4ad4a53bbac6f0ee29bc4d48438090446908622ca79af6');

    const script = transcript('pc-1', 'phone-1', clientNonce, serverNonce, client.pub, server.pub);
    expect(script.toString('hex')).toBe('b21783ebc206df52827386f85a677e1884f4bedb9cd0ff9b5aa77d20eb95064d');
    expect(pairingCode(shared, script)).toBe('129673');

    const key = pairingKey(shared, script);
    expect(key.toString('hex')).toBe('f5eeef228cfb96dbb1270bbbb27018d9e7b120831f7385ebc30337fc6df74cc5');
    const [c2s, s2c] = sessionKeys(key, clientNonce, serverNonce);
    expect(c2s.toString('hex')).toBe('dcca354d5535394d31c8b56e63c44eb2c20468fb294021d21c5a498dad558f05');
    expect(s2c.toString('hex')).toBe('6a8e6d6d1ef03c78a884dc88aaa49e75203ae2c7ccfcefe16a998c1a67e10a8e');

    const frame = new Channel(c2s, s2c).seal(Buffer.from('{"t":"ready"}'));
    expect(frame.toString('hex')).toBe('00000000000000015bfffbff70e9a0c6d0278c867f9b3386e38f41f9621f2759d981c18f62');
    const phone = new Channel(s2c, c2s);
    expect(phone.open(frame)?.toString()).toBe('{"t":"ready"}');
    expect(phone.open(frame)).toBeNull();
  });
});
