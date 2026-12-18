import { describe, expect, it } from 'vitest';
import { shelfCoefficients } from './toneShelves';

function magnitude(b: number[], a: number[], hz: number, rate: number) {
  const w = 2 * Math.PI * hz / rate;
  const evalAt = (v: number[]) => Math.hypot(v.reduce((s, n, i) => s + n * Math.cos(w * i), 0),
    v.reduce((s, n, i) => s - n * Math.sin(w * i), 0));
  return 20 * Math.log10(evalAt(b) / evalAt(a));
}
describe('tone shelves', () => {
  it('boosts the intended end and changes the transition with focus', () => {
    const low = shelfCoefficients('low', 250, 6, .5, 44100);
    const high = shelfCoefficients('high', 4000, 6, .5, 44100);
    expect(magnitude(low.feedforward, low.feedback, 20, 44100)).toBeCloseTo(6, 1);
    expect(magnitude(high.feedforward, high.feedback, 20000, 44100)).toBeCloseTo(6, 1);
    expect(shelfCoefficients('low', 250, 6, .9, 44100)).not.toEqual(low);
    expect(shelfCoefficients('low', 250, 0, .9, 44100).feedforward).toEqual([1, 0, 0]);
  });
});
