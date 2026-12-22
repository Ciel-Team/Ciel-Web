import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: {}, nativeImage: {}, shell: {} }));
vi.mock('./configStore', () => ({ configGet: () => ({}), configSet: () => {} }));

const { icoFromPng } = await import('./brandIcon');

describe('icoFromPng', () => {
  it('wraps the PNG as the one 256-pixel picture of an icon', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const ico = icoFromPng(png);
    expect([...ico.subarray(0, 6)]).toEqual([0, 0, 1, 0, 1, 0]);
    expect(ico[6]).toBe(0); // width 256
    expect(ico.readUInt16LE(12)).toBe(32);
    expect(ico.readUInt32LE(14)).toBe(png.length);
    expect(ico.readUInt32LE(18)).toBe(22);
    expect(ico.subarray(22)).toEqual(png);
  });
});
