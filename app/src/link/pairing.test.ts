import { describe, expect, it } from 'vitest';
import { isLocalHost, pairingUrl, parsePairingInvite } from './pairing';

describe('local pairing invites', () => {
  it('round trips Android-compatible invites', () => {
    const invite = { host: '192.168.1.12', port: 47802, code: '123456' };
    expect(parsePairingInvite(pairingUrl(invite, 'My PC'))).toEqual(invite);
  });
  it('rejects public hosts, malformed codes and foreign links', () => {
    expect(isLocalHost('172.31.0.1')).toBe(true);
    expect(isLocalHost('172.32.0.1')).toBe(false);
    expect(isLocalHost('192.168.1.999')).toBe(false);
    expect(parsePairingInvite('https://evil.example/pair?h=192.168.1.2&p=47802&c=123456')).toBeNull();
    expect(parsePairingInvite('https://ciel.party/pair?h=8.8.8.8&p=47802&c=123456')).toBeNull();
    expect(parsePairingInvite('https://ciel.party/pair?h=10.0.0.1&p=0&c=123456')).toBeNull();
    expect(parsePairingInvite('https://ciel.party/pair?h=10.0.0.1&p=47802&c=123')).toBeNull();
  });
});
