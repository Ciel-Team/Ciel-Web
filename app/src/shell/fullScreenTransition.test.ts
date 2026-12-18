import { expect, it } from 'vitest';
import { motionProgress } from './fullScreenTransition';

it('accelerates and decelerates symmetrically for player transitions', () => {
  expect(motionProgress(-1)).toBe(0);
  expect(motionProgress(0.5)).toBe(0.5);
  expect(motionProgress(2)).toBe(1);
  expect(motionProgress(0.1)).toBeCloseTo(1 - motionProgress(0.9));
  expect(motionProgress(0.1)).toBeLessThan(0.1);
  expect(motionProgress(0.6) - motionProgress(0.4)).toBeGreaterThan(motionProgress(0.2) - motionProgress(0));
});
