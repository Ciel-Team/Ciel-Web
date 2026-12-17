// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CielBackdrop } from './CielBackdrop';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => vi.restoreAllMocks());

describe('Ciel video background', () => {
  it('loops muted video and respects reduced motion', () => {
    const motion = {
      matches: false,
      addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
      removeEventListener: vi.fn(),
    };
    vi.spyOn(window, 'matchMedia').mockReturnValue(motion as unknown as MediaQueryList);
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const host = document.createElement('div');
    const root = createRoot(host);
    act(() => root.render(<CielBackdrop welcome />));
    const video = host.querySelector('video')!;
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(play).toHaveBeenCalled();
    motion.matches = true;
    const sync = motion.addEventListener.mock.calls[0]?.[1] as (() => void) | undefined;
    act(() => sync?.());
    expect(pause).toHaveBeenCalled();
    act(() => root.unmount());
  });
});
