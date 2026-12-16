// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { readMotionBackground, writeMotionBackground } from './motionBackground';

describe('motion background preference', () => {
  it('defaults to off and accepts only the explicit enabled value', () => {
    localStorage.removeItem('ciel:motion-background');
    expect(readMotionBackground()).toBe(false);
    localStorage.setItem('ciel:motion-background', 'yes');
    expect(readMotionBackground()).toBe(false);
    writeMotionBackground(true);
    expect(readMotionBackground()).toBe(true);
    writeMotionBackground(false);
    expect(readMotionBackground()).toBe(false);
  });
});
