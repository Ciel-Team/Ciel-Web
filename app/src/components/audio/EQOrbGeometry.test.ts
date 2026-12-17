import { describe, expect, it } from 'vitest';
import { bandCurve, bandPoint, gainFromDrag, ORB_BASE, ORB_CENTER, ORB_RANGE } from './EQOrbGeometry';

describe('equalizer orb', () => {
  it('maps each band gain to its radius and closes the curve', () => {
    const p = bandPoint(0, 12);
    expect(p.x).toBeCloseTo(ORB_CENTER);
    expect(p.y).toBeCloseTo(ORB_CENTER - ORB_BASE - ORB_RANGE);
    expect(bandCurve([0, 0, 0, 0, 0])).toMatch(/ Z$/);
  });
  it('changes gain in half-decibel steps and clamps at the filter limits', () => {
    expect(gainFromDrag(0, 99, 115)).toBe(6);
    expect(gainFromDrag(0, 99, 83)).toBe(-6);
    expect(gainFromDrag(10, 99, 150)).toBe(12);
    expect(gainFromDrag(-10, 99, 0)).toBe(-12);
  });
});
