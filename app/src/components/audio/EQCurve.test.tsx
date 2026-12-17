// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudioLab } from '@/state/audioLab';
import { EQCurve } from './EQCurve';
import { EQ_HEIGHT, EQ_WIDTH } from './EQCurveGeometry';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  useAudioLab.getState().reset();
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove(); useAudioLab.getState().reset(); vi.restoreAllMocks();
});

describe('interactive equalizer curve', () => {
  it('drags a band vertically and updates the audio settings', () => {
    act(() => root.render(<EQCurve disabled={false} />));
    const svg = host.querySelector('svg')!;
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: EQ_WIDTH, height: EQ_HEIGHT } as DOMRect);
    vi.spyOn(svg, 'setPointerCapture').mockImplementation(() => {});
    vi.spyOn(svg, 'hasPointerCapture').mockReturnValue(false);
    const handle = host.querySelectorAll('[role="slider"]')[1]!;
    act(() => {
      handle.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, button: 0, clientY: 80, bubbles: true }));
      svg.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientY: 64, bubbles: true }));
      svg.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientY: 64, bubbles: true }));
    });
    expect(useAudioLab.getState().bands).toEqual([0, 3, 0, 0, 0]);
    expect(handle.getAttribute('aria-valuenow')).toBe('3');
  });

  it('applies presets, supports keyboard edits and resets', () => {
    act(() => root.render(<EQCurve disabled={false} />));
    const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === label)!;
    act(() => button('Bass Boost').click());
    expect(useAudioLab.getState().bands).toEqual([6, 4, 0, 0, 1]);
    act(() => host.querySelector('[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
    expect(useAudioLab.getState().bands[0]).toBe(7);
    expect(host.textContent).toContain('Custom');
    act(() => button('Reset EQ to flat').click());
    expect(useAudioLab.getState().bands).toEqual([0, 0, 0, 0, 0]);
  });

  it('prevents edits when disabled', () => {
    act(() => root.render(<EQCurve disabled />));
    act(() => host.querySelector('[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
    expect(useAudioLab.getState().bands[0]).toBe(0);
  });
});
