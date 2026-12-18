// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAudioLab } from '@/state/audioLab';
import { DynamicToneBar } from './DynamicToneBar';
import { moveTone, toneGainAt, toneHandleAt, toneShape } from './toneCurve';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => useAudioLab.getState().reset());

describe('Android dynamic tone', () => {
  it('maps the ends to opposing shelves and the middle to contour', () => {
    expect(moveTone('low', 3, 0, 2)).toEqual([-3, 2]);
    expect(moveTone('high', 4, 0, 2)).toEqual([4, 2]);
    expect(moveTone('mid', -3, 2, 0)).toEqual([2, -3]);
    expect(toneHandleAt(.1)).toBe('low');
    expect(toneHandleAt(.5)).toBe('mid');
    expect(toneHandleAt(.9)).toBe('high');
    expect(toneGainAt(0)).toBe(5);
    expect(toneGainAt(1)).toBe(-5);
    expect(toneShape(0, 3, 0)).toBeCloseTo(-.6);
    expect(toneShape(.5, 0, 3)).toBeCloseTo(.6);
    expect(toneShape(1, 3, 0)).toBeCloseTo(.6);
  });
  it('updates the shared settings through keyboard controls and respects disabled state', () => {
    const host = document.createElement('div'); document.body.append(host);
    const root = createRoot(host);
    try {
      act(() => root.render(<DynamicToneBar disabled={false} />));
      act(() => host.querySelector('[aria-label="Bass tilt"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
      expect(useAudioLab.getState().toneX).toBe(-1);
      act(() => root.render(<DynamicToneBar disabled />));
      act(() => host.querySelector('[aria-label="Midrange contour"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
      expect(useAudioLab.getState().toneY).toBe(0);
    } finally { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); }
  });
});
