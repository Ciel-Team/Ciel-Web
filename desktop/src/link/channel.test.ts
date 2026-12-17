import { describe, expect, it } from 'vitest';
import { Channel, proof, transcript, validProof } from './channel';

describe('paired connection channel', () => {
  it('authenticates both roles and rejects tampering and replay', () => {
    const script = transcript('desktop', 'phone', 'a'.repeat(32), 'b'.repeat(32));
    expect(validProof(proof('key', 'server', script), proof('key', 'client', script))).toBe(false);
    const client = new Channel('key', script, true), server = new Channel('key', script, false);
    const packet = client.seal(Buffer.from('play'));
    expect(proof('key', 'server', script)).toBe('dc7e2d349689685d95e68b2d3bdfdd9e60b5e3d46712e92a870c91f30b27db35');
    expect(packet.toString('hex')).toBe('00000000000000013a4b35ec2c2d1684362abd92349ad2b5e9201d3c');
    const damaged = Buffer.from(packet); damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
    expect(server.open(damaged)).toBeNull();
    expect(server.open(packet)?.toString()).toBe('play');
    expect(server.open(packet)).toBeNull();
    expect(client.open(server.seal(Buffer.from('ok')))?.toString()).toBe('ok');
  });
});
