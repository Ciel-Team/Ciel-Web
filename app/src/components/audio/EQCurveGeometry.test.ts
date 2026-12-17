import { describe, expect, it } from 'vitest';
import { bandPoint, curvePath, gainFromDrag, EQ_TOP, EQ_BOTTOM } from './EQCurveGeometry';

describe('equalizer curve geometry', () => {
  it('maps gain to a vertical position and orders bands left to right', () => {
    expect(bandPoint(0, 12).y).toBe(EQ_TOP);
    expect(bandPoint(4, -12).y).toBe(EQ_BOTTOM);
    expect(bandPoint(0, 0).x).toBeLessThan(bandPoint(4, 0).x);
  });

  it('turns upward drags into boosts and clamps to half-decibel steps', () => {
    expect(gainFromDrag(0, 80, 64)).toBe(3);
    expect(gainFromDrag(0, 80, 96)).toBe(-3);
    expect(gainFromDrag(10, 80, 0)).toBe(12);
    expect(gainFromDrag(-10, 80, 160)).toBe(-12);
  });

  it('draws an open curve through every band', () => {
    const path = curvePath([0, 6, 0, -6, 0]);
    expect(path).toMatch(/^M /);
    expect(path.match(/ C /g)).toHaveLength(4);
    expect(path).not.toContain('Z');
    for (let i = 0; i < 5; i++) {
      const { x, y } = bandPoint(i, [0, 6, 0, -6, 0][i]!);
      expect(path).toContain(`${x} ${y}`);
    }
  });
});
