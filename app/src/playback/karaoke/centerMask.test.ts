import { describe, expect, it } from 'vitest';
import { vocalMask, VOCAL_SR } from './centerMask';
import { BINS, FFT } from './dsp';

describe('stereo center mask', () => {
  const tone = Float32Array.from({ length: 8192 }, (_, i) => Math.sin(2 * Math.PI * 1000 * i / VOCAL_SR));
  const bin = Math.round(1000 * FFT / VOCAL_SR);

  it('marks centered voice-range energy in both channels', () => {
    const mask = vocalMask(tone, tone)!;
    expect(mask.values[bin * mask.frames + 3]).toBeGreaterThan(240);
    expect(mask.values[(BINS + bin) * mask.frames + 3]).toBeGreaterThan(240);
  });

  it('preserves side-only audio and rejects mismatched channels', () => {
    const mask = vocalMask(tone, Float32Array.from(tone, x => -x))!;
    expect(mask.values[bin * mask.frames + 3]).toBe(0);
    expect(vocalMask(tone, tone.subarray(1))).toBeNull();
  });
});
