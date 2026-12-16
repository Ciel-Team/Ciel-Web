import { describe, expect, it } from 'vitest';
import { DEFAULT_EFFECTS, normalizeEffects, effectsActive } from './settings';

describe('audio effects settings', () => {
  it('starts bypassed and clamps imported controls', () => {
    expect(effectsActive(DEFAULT_EFFECTS)).toBe(false);
    const settings = normalizeEffects({ eq: [99, -99, NaN], orbitDepth: 4, reverbMix: -1, spatial: true });
    expect(settings.eq).toEqual([12, -12, 0, 0, 0, 0, 0]);
    expect(settings.orbitDepth).toBe(1);
    expect(settings.reverbMix).toBe(0);
    expect(effectsActive(settings)).toBe(true);
  });
});
