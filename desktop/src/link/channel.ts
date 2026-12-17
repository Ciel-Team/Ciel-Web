import { createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto';

export const noncePattern = /^[a-f0-9]{32}$/;
const mac = (key: string, value: string) => createHmac('sha256', key).update(value).digest();
export const transcript = (client: string, server: string, cn: string, sn: string) =>
  `ciel-connect-v1|${client}|${server}|${cn}|${sn}`;
export const proof = (key: string, role: 'client' | 'server', script: string) => mac(key, role + '|' + script).toString('hex');
export function validProof(a: unknown, b: string) {
  if (typeof a !== 'string' || !/^[a-f0-9]{64}$/.test(a)) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
export class Channel {
  private sent = 0n;
  private received = 0n;
  private readonly sendKey: Buffer;
  private readonly receiveKey: Buffer;
  constructor(key: string, script: string, client: boolean) {
    this.sendKey = mac(key, (client ? 'c2s|' : 's2c|') + script);
    this.receiveKey = mac(key, (client ? 's2c|' : 'c2s|') + script);
  }
  seal(plain: Buffer): Buffer {
    const head = Buffer.alloc(8);
    head.writeBigUInt64BE(++this.sent);
    const iv = Buffer.concat([Buffer.alloc(4), head]);
    const cipher = createCipheriv('aes-256-gcm', this.sendKey, iv);
    return Buffer.concat([head, cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  }
  open(frame: Buffer): Buffer | null {
    if (frame.length < 24) return null;
    const head = frame.subarray(0, 8), counter = head.readBigUInt64BE();
    if (counter <= this.received) return null;
    try {
      const cipher = createDecipheriv('aes-256-gcm', this.receiveKey, Buffer.concat([Buffer.alloc(4), head]));
      cipher.setAuthTag(frame.subarray(-16));
      const out = Buffer.concat([cipher.update(frame.subarray(8, -16)), cipher.final()]);
      this.received = counter;
      return out;
    } catch { return null; }
  }
}
