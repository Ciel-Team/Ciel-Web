import { describe, expect, it } from 'vitest';
import { EQ_FREQUENCIES } from '@/state/audioLab';
import { EQ_PRESETS, matchingPreset } from './EQPresets';

describe('EQ presets', () => {
  it('contains distinct, valid five-band curves', () => {
    const names = new Set<string>();
    for (const preset of EQ_PRESETS) {
      expect(names.has(preset.name)).toBe(false);
      names.add(preset.name);
      expect(preset.bands).toHaveLength(EQ_FREQUENCIES.length);
      expect(preset.bands.every((gain) => gain >= -12 && gain <= 12)).toBe(true);
      expect(matchingPreset(preset.bands)).toBe(preset.name);
    }
  });
  it('recognizes custom curves', () => {
    expect(matchingPreset([.5, 0, 0, 0, 0])).toBeNull();
  });
});
