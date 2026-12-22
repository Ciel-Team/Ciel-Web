// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { ribbonTint } from './RibbonGlow';

describe('ribbonTint', () => {
  it("keeps Android's violet for Ciel's own accent and takes a chosen colour", () => {
    expect(ribbonTint('neutral').map((c) => Math.round(c * 255))).toEqual([0x7b, 0x61, 0xff]);
    expect(ribbonTint('#2b45d8').map((c) => Math.round(c * 255))).toEqual([0x2b, 0x45, 0xd8]);
  });
});
