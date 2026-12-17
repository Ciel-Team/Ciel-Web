// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAudioLab } from '@/state/audioLab';
import { EQOrb } from './EQOrb';

vi.mock('@/state/player', () => ({ usePlayer: (selector: (state: { status: string }) => unknown) => selector({ status: 'paused' }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  useAudioLab.getState().reset();
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove(); useAudioLab.getState().reset();
});

describe('interactive EQ orb', () => {
  it('edits the real band settings with the keyboard and resets them', () => {
    act(() => root.render(<EQOrb disabled={false} />));
    const handle = host.querySelector('[role="slider"]')!;
    act(() => { handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); });
    expect(useAudioLab.getState().bands[0]).toBe(1);
    expect(handle.getAttribute('aria-valuenow')).toBe('1');
    const reset = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Reset EQ to flat')!;
    act(() => reset.click());
    expect(useAudioLab.getState().bands).toEqual([0, 0, 0, 0, 0]);
  });
  it('applies presets to the audio bands and marks manual edits as custom', () => {
    act(() => root.render(<EQOrb disabled={false} />));
    const bass = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Bass Boost')!;
    act(() => bass.click());
    expect(useAudioLab.getState().bands).toEqual([6, 4, 0, 0, 1]);
    expect(bass.getAttribute('aria-pressed')).toBe('true');
    act(() => { host.querySelector('[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); });
    expect(useAudioLab.getState().bands[0]).toBe(7);
    expect(bass.getAttribute('aria-pressed')).toBe('false');
    expect(host.textContent).toContain('Custom');
  });
  it('prevents edits when audio processing is disabled', () => {
    act(() => root.render(<EQOrb disabled />));
    act(() => { host.querySelector('[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); });
    expect(useAudioLab.getState().bands[0]).toBe(0);
  });
});
