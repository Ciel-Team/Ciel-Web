// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { activeMiniLyric, MiniPlayerPanelView } from './miniPlayerPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('mini player panels', () => {
  it('highlights the lyric at the adjusted playback position', () => {
    const lines = [{ timeMs: 1000, text: 'One' }, { timeMs: 3000, text: 'Two' }];
    expect(activeMiniLyric(lines, 0, 0)).toBe(-1);
    expect(activeMiniLyric(lines, 3.5, 1000)).toBe(0);
    expect(activeMiniLyric(lines, 4, 1000)).toBe(1);
  });

  it('plays a selected queue entry', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const jump = vi.fn();
    act(() => root.render(<MiniPlayerPanelView panel="queue" position={0} onJump={jump} onSeek={() => {}}
      data={{ kind: 'queue', items: [{ index: 4, title: 'Next song', artist: 'Artist', current: false }] }} />));
    act(() => host.querySelector('button')?.click());
    expect(jump).toHaveBeenCalledWith(4);
    act(() => root.unmount());
    host.remove();
  });

  it('seeks to synchronized lyrics with the configured offset', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const seek = vi.fn();
    act(() => root.render(<MiniPlayerPanelView panel="lyrics" position={2} onJump={() => {}} onSeek={seek}
      data={{ kind: 'lyrics', status: 'ready', synced: true, offsetMs: 500, lines: [{ timeMs: 1000, text: 'One' }] }} />));
    act(() => host.querySelector('button')?.click());
    expect(seek).toHaveBeenCalledWith(1.5);
    act(() => root.unmount());
    host.remove();
  });
});
